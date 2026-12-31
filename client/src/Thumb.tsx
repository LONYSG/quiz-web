// =============================================================================
// ★ 작은 그림 한 장(그림왕 투표 · 결과 · 솔로 그림왕 끝 화면 · 관리 페이지 제보) — R181 에 DrawKing.tsx 에서 옮김
// =============================================================================
import { useEffect, useRef } from 'react';
import { DRAW, DRAW_ERASE_HEX, drawThumbDecode, floodFill, hexToRgb, type DrawThumbOp } from '@quiz/shared';

const GRID = DRAW.KING_GRID;
/** 그리는 바탕 한 변의 바닥 · 상한 — 크게 볼 때도 선이 또렷하게 나오는 크기로 바로 그린다(상한 = 칠하기가 느려지지 않게) */
const PAINT_MIN = 200;
const PAINT_MAX = 1000;

/** 작은 그림 op 목록을 정사각 캔버스(px)에 — 선은 2차 곡선 · 채우기는 격자(GRID)에서 영역 채우기 */
export function paintThumb(c: HTMLCanvasElement, ops: readonly DrawThumbOp[], px: number, grid: number = GRID) {
  const side = Math.round(Math.max(PAINT_MIN, Math.min(PAINT_MAX, px)));
  const k = side / grid;
  const g = document.createElement('canvas');
  g.width = side;
  g.height = side;
  const x = g.getContext('2d', { willReadFrequently: true })!;
  x.fillStyle = '#ffffff';
  x.fillRect(0, 0, side, side);
  for (const op of ops) {
    if (op.kind === 'fill') {
      const img = x.getImageData(0, 0, side, side);
      floodFill(img.data, side, side, Math.min(side - 1, Math.round((op.x + 0.5) * k)), Math.min(side - 1, Math.round((op.y + 0.5) * k)), hexToRgb(op.color === 'erase' ? DRAW_ERASE_HEX : op.color));
      x.putImageData(img, 0, 0);
      continue;
    }
    const p = drawThumbDecode(op.p).map((v) => v * k);
    if (p.length < 2) continue;
    x.strokeStyle = op.color === 'erase' ? DRAW_ERASE_HEX : op.color;
    // 작은 칸(결과 줄 32px 등)에서도 선이 사라지지 않게 — 나오는 크기에서 1.2px 아래로는 가늘어지지 않는다
    x.lineWidth = Math.max(op.width * k, (side / Math.max(1, px)) * 1.2);
    x.lineCap = 'round';
    x.lineJoin = 'round';
    x.beginPath();
    x.moveTo(p[0]!, p[1]!);
    const n = p.length / 2;
    if (n === 1) x.lineTo(p[0]! + 0.01, p[1]!);
    for (let i = 1; i < n; i += 1) x.lineTo(p[i * 2]!, p[i * 2 + 1]!);
    x.stroke();
  }
  c.width = px;
  c.height = px;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(g, 0, 0, px, px);
}

export function Thumb({ ops, size, grid }: { ops: readonly DrawThumbOp[]; size: number; grid?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current && size > 0) paintThumb(ref.current, ops, Math.round(size * (window.devicePixelRatio || 1)), grid);
  }, [ops, size, grid]);
  return <canvas ref={ref} className="king-thumb" style={{ width: size, height: size }} />;
}
