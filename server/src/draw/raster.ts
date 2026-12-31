// =============================================================================
// ★★★ R179 — 그림판(획 · 채우기)을 서버에서 그림으로 — 순수 함수(실에서는 rasterWorker 안에서 돈다 → draw/picture.ts)
//   사람 화면(client DrawStage strokePath · applyOp)과 같은 규칙: 흰 1000×1000 격자 · 점 사이 2차 곡선(중점법) · 둥근 끝 · 채우기 = shared floodFill
// =============================================================================

import { deflateSync } from 'node:zlib';
import { DRAW, DRAW_FILL_TOL, drawThumbDecode, floodFill, hexToRgb, type DrawThumbOp } from '@quiz/shared';
import { bend } from '../bot/hand.js';

const G = DRAW.SIZE;
export interface RasterOp {
  kind?: 'stroke' | 'fill';
  color: string;
  width: number;
  pts: number[];
  x?: number;
  y?: number;
}
/** 손이 그림 전체를 튼 만큼(hand.newHand 의 값) — 사진을 머리가 생각한 좌표로 도로 편다 */
export interface Warp {
  warp: number[][];
  loose: number;
  wobble: number;
  lean: number;
  wide: number;
  skew: number;
}

/** 투표용 작은 그림 → 원래 격자 */
export function thumbToOps(ops: readonly DrawThumbOp[], grid: number = DRAW.KING_GRID): RasterOp[] {
  const k = G / grid;
  return ops.map((o) => (o.kind === 'fill' ? { kind: 'fill', color: o.color, width: 0, pts: [], x: Math.round((o.x + 0.5) * k), y: Math.round((o.y + 0.5) * k) } : { color: o.color, width: o.width * k, pts: drawThumbDecode(o.p).map((v) => v * k) }));
}

/** 선 하나를 짧은 토막 점들로 */
function flatten(p: readonly number[]): number[] {
  const out = [p[0]!, p[1]!];
  const line = (x: number, y: number) => {
    const x0 = out[out.length - 2]!, y0 = out[out.length - 1]!;
    const n = Math.max(1, Math.ceil(Math.hypot(x - x0, y - y0) / 12));
    for (let i = 1; i <= n; i += 1) out.push(x0 + ((x - x0) * i) / n, y0 + ((y - y0) * i) / n);
  };
  const n = p.length / 2;
  for (let i = 1; i < n - 1; i += 1) {
    const cx = p[i * 2]!, cy = p[i * 2 + 1]!, ex = (cx + p[i * 2 + 2]!) / 2, ey = (cy + p[i * 2 + 3]!) / 2;
    const sx = out[out.length - 2]!, sy = out[out.length - 1]!;
    const m = Math.max(1, Math.ceil((Math.hypot(cx - sx, cy - sy) + Math.hypot(ex - cx, ey - cy)) / 4));
    // 거의 곧으면 토막 하나로(촘촘한 점이 대부분이다)
    if (m <= 1) line(ex, ey);
    else for (let j = 1; j <= m; j += 1) { const t = j / m, u = 1 - t; out.push(u * u * sx + 2 * u * t * cx + t * t * ex, u * u * sy + 2 * u * t * cy + t * t * ey); }
  }
  if (n > 1) line(p[p.length - 2]!, p[p.length - 1]!);
  return out;
}

const mask = new Uint8Array(G * G);
function strokeOn(d: Uint8ClampedArray, op: RasterOp): void {
  if (op.pts.length < 2) return;
  const p = flatten(op.pts);
  if (p.length === 2) p.push(p[0]! + 0.01, p[1]!);
  const r = op.width / 2, far = r + 0.5;
  let X0: number = G, X1 = -1, Y0: number = G, Y1 = -1;
  for (let i = 2; i < p.length; i += 2) {
    const ax = p[i - 2]!, ay = p[i - 1]!, dx = p[i]! - ax, dy = p[i + 1]! - ay, len2 = dx * dx + dy * dy || 1e-9;
    const x0 = Math.max(0, Math.floor(Math.min(ax, ax + dx) - far)), x1 = Math.min(G - 1, Math.ceil(Math.max(ax, ax + dx) + far));
    const y0 = Math.max(0, Math.floor(Math.min(ay, ay + dy) - far)), y1 = Math.min(G - 1, Math.ceil(Math.max(ay, ay + dy) + far));
    if (x0 < X0) X0 = x0;
    if (x1 > X1) X1 = x1;
    if (y0 < Y0) Y0 = y0;
    if (y1 > Y1) Y1 = y1;
    for (let y = y0; y <= y1; y += 1) {
      const py = y + 0.5 - ay, row = y * G;
      for (let x = x0; x <= x1; x += 1) {
        if (mask[row + x] === 255) continue;
        const px = x + 0.5 - ax;
        const t = Math.max(0, Math.min(1, (px * dx + py * dy) / len2)), ex = px - t * dx, ey = py - t * dy, d2 = ex * ex + ey * ey;
        if (d2 >= far * far) continue;
        const c = Math.min(255, Math.round((far - Math.sqrt(d2)) * 255));
        if (c > mask[row + x]!) mask[row + x] = c;
      }
    }
  }
  const [R, Gr, B] = hexToRgb(op.color);
  for (let y = Y0; y <= Y1; y += 1)
    for (let x = X0; x <= X1; x += 1) {
      const m = mask[y * G + x]!;
      if (!m) continue;
      mask[y * G + x] = 0;
      const i = (y * G + x) * 4, a = m / 255;
      d[i] = d[i]! + (R - d[i]!) * a;
      d[i + 1] = d[i + 1]! + (Gr - d[i + 1]!) * a;
      d[i + 2] = d[i + 2]! + (B - d[i + 2]!) * a;
    }
}

const board = new Uint8ClampedArray(G * G * 4);
/** 격자(RGBA)에 전부 그린다 — ★ 돌려주는 것은 같이 쓰는 한 장이다(다음 부름에 덮인다) */
export function rasterize(ops: readonly RasterOp[]): Uint8ClampedArray {
  board.fill(255);
  for (const op of ops) {
    if (op.kind === 'fill') floodFill(board, G, G, op.x ?? 0, op.y ?? 0, hexToRgb(op.color));
    else strokeOn(board, op);
  }
  return board;
}

/** ★ R181 — 보이는 것이 하나도 없나 */
export const isBlank = (ops: readonly RasterOp[]): boolean => !rasterize(ops).some((v, i) => i % 4 < 3 && v < 250);

/** 줄이기(칸 평균) · warp 가 있으면 편 좌표로 */
function shrink(d: Uint8ClampedArray, n: number, warp?: Warp): Buffer {
  const out = Buffer.alloc((n * 3 + 1) * n);
  const z = G / n;
  let o = 0;
  for (let y = 0; y < n; y += 1) {
    out[o++] = 0; // 줄 거르개 없음
    for (let x = 0; x < n; x += 1) {
      let r = 0, g = 0, b = 0, k = 0;
      if (warp) {
        const [u, v] = bend([(x + 0.5) * z, (y + 0.5) * z], warp) as [number, number];
        for (let dy = -1; dy <= 1; dy += 1)
          for (let dx = -1; dx <= 1; dx += 1) {
            const X = Math.round(u + (dx * z) / 3), Y = Math.round(v + (dy * z) / 3);
            k += 1;
            if (X < 0 || Y < 0 || X >= G || Y >= G) { r += 255; g += 255; b += 255; continue; }
            const i = (Y * G + X) * 4;
            r += d[i]!; g += d[i + 1]!; b += d[i + 2]!;
          }
      } else {
        const x1 = Math.max(Math.floor(x * z) + 1, Math.floor((x + 1) * z)), y1 = Math.max(Math.floor(y * z) + 1, Math.floor((y + 1) * z));
        for (let Y = Math.floor(y * z); Y < y1; Y += 1)
          for (let X = Math.floor(x * z); X < x1; X += 1) { const i = (Y * G + X) * 4; r += d[i]!; g += d[i + 1]!; b += d[i + 2]!; k += 1; }
      }
      out[o++] = r / k;
      out[o++] = g / k;
      out[o++] = b / k;
    }
  }
  return out;
}

const CRC = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function chunk(type: string, body: Buffer): Buffer {
  const b = Buffer.concat([Buffer.alloc(4), Buffer.from(type, 'latin1'), body, Buffer.alloc(4)]);
  b.writeUInt32BE(body.length, 0);
  let c = 0xffffffff;
  for (let i = 4; i < b.length - 4; i += 1) c = CRC[(c ^ b[i]!) & 255]! ^ (c >>> 8);
  b.writeUInt32BE((c ^ 0xffffffff) >>> 0, b.length - 4);
  return b;
}
/** 그림 → PNG(n × n) */
export function drawPng(ops: readonly RasterOp[], n: number, warp?: Warp): Buffer {
  const head = Buffer.alloc(13);
  head.writeUInt32BE(n, 0);
  head.writeUInt32BE(n, 4);
  head[8] = 8;
  head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(shrink(rasterize(ops), n, warp), { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}

/**
 * 닫힌 모양(윤곽 pts) 안의 빈 곳을 채우려면 페인트통을 어디에 대야 하나(많아야 넷 — 가운데로 다른 선이 지나가면 여러 칸).
 *   하나라도 모양 밖으로 새면 빈 목록 = 칠하지 않는다. 시험판 화면의 fill 과 같은 규칙(색 오차만 게임 페인트통의 값).
 */
export function fillSeeds(ops: readonly RasterOp[], pts: readonly (readonly [number, number])[]): [number, number][] {
  const d = rasterize(ops);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), pad = 12;
  const inside = (x: number, y: number) => {
    let k = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [a, e] = pts[i]!, [f, h] = pts[j]!; if (e > y !== h > y && x < ((f - a) * (y - e)) / (h - e) + a) k = !k; }
    return k;
  };
  const seen = new Uint8Array(G * G);
  const out: [number, number][] = [];
  for (let y = Math.floor(y0 + 8); y < y1 && out.length < 4; y += 14)
    for (let x = Math.floor(x0 + 8); x < x1 && out.length < 4; x += 14) {
      if (x < 0 || y < 0 || x >= G || y >= G) continue;
      const s = y * G + x, i0 = s * 4;
      if (seen[s] || d[i0]! < 235 || d[i0 + 1]! < 235 || d[i0 + 2]! < 235 || !inside(x, y)) continue;
      const near = (p: number) => { const i = p * 4; return Math.abs(d[i]! - d[i0]!) <= DRAW_FILL_TOL && Math.abs(d[i + 1]! - d[i0 + 1]!) <= DRAW_FILL_TOL && Math.abs(d[i + 2]! - d[i0 + 2]!) <= DRAW_FILL_TOL; };
      const st = [s];
      seen[s] = 1;
      let n = 0;
      while (st.length) {
        const p = st.pop()!, px = p % G, py = (p / G) | 0;
        n += 1;
        if (px < x0 - pad || px > x1 + pad || py < y0 - pad || py > y1 + pad) return [];
        for (const q of [px ? p - 1 : -1, px < G - 1 ? p + 1 : -1, p - G, p + G]) if (q >= 0 && q < G * G && !seen[q] && near(q)) { seen[q] = 1; st.push(q); }
      }
      if (n > 300) out.push([x, y]);
    }
  return out;
}

export type PictureAsk = { what: 'png'; ops: readonly RasterOp[]; size: number; warp?: Warp } | { what: 'seeds'; ops: readonly RasterOp[]; outline: [number, number][] } | { what: 'sheet'; ops: readonly RasterOp[]; size: number };
/** picture.ts 가 시키는 일 하나(워커와 vitest 가 같이 쓴다) */
export const paint = (m: PictureAsk): unknown => (m.what === 'png' ? drawPng(m.ops, m.size, m.warp) : m.what === 'seeds' ? fillSeeds(m.ops, m.outline) : { png: drawPng(m.ops, m.size), blank: isBlank(m.ops) });
