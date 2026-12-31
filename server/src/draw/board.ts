// =============================================================================
// ★★★ R181 — 그림판 하나의 셈: 획 · 채우기 · 되돌리기 · 다시 실행 · 모두 지우기 (engine.ts 에서 옮김 — 같이 하기와 솔로 그림왕이 같이 쓴다)
//   누가 · 언제 그릴 수 있는지는 부르는 쪽이 본다. 여기는 그림과 되돌리기 스택만. 화면에 알릴 것은 send 로 낸다(draw.stroke · draw.fill · draw.undo · draw.redo · draw.ops · draw.clear · draw.hist).
// =============================================================================

import { DRAW, drawPointsOk, isDrawColor, type DrawColor } from '@quiz/shared';

/**
 * ★★ R089 (D-346) — 그림 = op 목록(순서 그대로 · 모든 화면이 공용 1000×1000 격자에 같은 순서로 그린다)
 *   stroke = 선(색 · 굵기 · 점 — 조각으로 이어 붙음 · 'erase' = 흰색 선) · fill = 페인트통(x · y · 색 — 각 화면이 격자에서 영역 채우기)
 *   ★ 이름은 옛 그대로 DrawStroke · 칸 strokes(스냅샷 · 늦게 온 사람) — 옛 선(kind 없음)은 stroke.
 */
export interface DrawStroke {
  id: string;
  kind?: 'stroke' | 'fill';
  color: DrawColor;
  width: number;
  pts: number[];
  /** fill 의 점(격자 좌표) */
  x?: number;
  y?: number;
}
/** ★ R090 — 되돌리기 칸: op(보이는 목록 끝의 id) · clear(지우기 전 목록) */
export type DrawHistEntry = { t: 'op'; id: string } | { t: 'clear'; ops: DrawStroke[] };
/** ★ R090 — 다시 실행 칸: op(되돌린 op 통째) · clear(다시 지우기) */
export type DrawRedoEntry = { t: 'op'; op: DrawStroke } | { t: 'clear' };

export interface Sheet {
  strokes: DrawStroke[];
  /** ★★★ R171 — 이번 그림에 받은 점 수(지운 것까지 — DRAW.MAX_POINTS_ROUND) */
  pointsIn: number;
  /** ★ R089 — 되돌린 op id(늦게 온 조각이 같은 id 로 다시 생기지 않게 · 다시 실행돼도 남김 — 조각은 더 안 받는다) */
  undone: Set<string>;
  /** ★ R090 (D-347) — 되돌리기 스택(op 하나 · 전체 지우기 = 그때 목록 통째) · 다시 실행 스택 — 서버에만(늦게 온 사람은 보이는 op 만) */
  hist: DrawHistEntry[];
  redo: DrawRedoEntry[];
}
export type SheetSend = (event: string, payload: Record<string, unknown>) => void;
export const newSheet = (): Sheet => ({ strokes: [], pointsIn: 0, undone: new Set(), hist: [], redo: [] });

/** 보관 op 합(지우기 보관분 + 다시 실행 대기 op) — 넘으면 가장 오래된 되돌리기 칸부터 버린다 */
function trim(b: Sheet): void {
  const kept = () => b.hist.reduce((n, e) => n + (e.t === 'clear' ? e.ops.length : 0), 0) + b.redo.filter((e) => e.t === 'op').length;
  while (b.hist.length && kept() > DRAW.HISTORY_MAX_OPS) b.hist.shift();
}
const tellHist = (b: Sheet, send: SheetSend): void => send('draw.hist', { undo: b.hist.length, redo: b.redo.length });
/** 새 op(선 · 채우기 · 지우기)가 들어오면 다시 실행 스택을 비운다 */
function push(b: Sheet, send: SheetSend, e: DrawHistEntry): void {
  b.hist.push(e);
  b.redo = [];
  trim(b);
  tellHist(b, send);
}

/** 선 조각 — 같은 id 면 이어 붙이고 새 id 면 새 선. tail = 끝난 그림의 마지막 선만(되돌리기 칸을 만들지 않는다) */
export function sheetStroke(b: Sheet, send: SheetSend, p: { id: string; color: unknown; width: unknown; pts: unknown }, tail = false): boolean {
  if (!drawPointsOk(p.pts) || !isDrawColor(p.color) || typeof p.width !== 'number' || p.width < 1 || p.width > 60) return false;
  if (b.undone.has(p.id)) return false;
  let s = b.strokes.find((x) => x.id === p.id);
  if (s && s.kind === 'fill') return false;
  if (s && tail && s !== b.strokes[b.strokes.length - 1]) return false;
  if (b.pointsIn + p.pts.length / 2 > DRAW.MAX_POINTS_ROUND) return false;
  if (!s) {
    if (b.strokes.length >= DRAW.MAX_STROKES) return false;
    s = { id: p.id, color: p.color, width: Math.round(p.width), pts: [] };
    b.strokes.push(s);
    if (!tail) push(b, send, { t: 'op', id: s.id });
  }
  b.pointsIn += p.pts.length / 2;
  s.pts.push(...p.pts);
  send('draw.stroke', { id: s.id, color: s.color, width: s.width, pts: p.pts });
  return true;
}

/** ★ R089 (D-346) — 페인트통: op 하나(x · y · 색) */
export function sheetFill(b: Sheet, send: SheetSend, p: { id: string; x: unknown; y: unknown; color: unknown }): boolean {
  const okXY = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < DRAW.SIZE;
  if (!okXY(p.x) || !okXY(p.y) || !isDrawColor(p.color) || b.undone.has(p.id) || b.strokes.some((x) => x.id === p.id)) return false;
  if (b.strokes.length >= DRAW.MAX_STROKES) return false;
  b.strokes.push({ id: p.id, kind: 'fill', color: p.color, width: 0, pts: [], x: p.x, y: p.y });
  send('draw.fill', { id: p.id, x: p.x, y: p.y, color: p.color });
  push(b, send, { t: 'op', id: p.id });
  return true;
}

/**
 * ★ R089 (D-346 · 찬종 "한붓그리기 단위로 · 여러 번") → ★ R090 (D-347 · 찬종 "모든 작업에 대해 redo") — 되돌리기: 마지막 작업 하나
 *   op(선 · 채우기) = 목록 끝에서 뺌(draw.undo) · 전체 지우기 = 지우기 전 목록을 되살림(draw.ops — 목록 통째)
 */
export function sheetUndo(b: Sheet, send: SheetSend): boolean {
  const e = b.hist.pop();
  if (!e) return false;
  if (e.t === 'op') {
    const op = b.strokes[b.strokes.length - 1];
    if (!op || op.id !== e.id) {
      // 방어 — 목록과 스택이 어긋나면 스택을 버린다(되돌리기 못 함)
      b.hist = [];
      b.redo = [];
      tellHist(b, send);
      return false;
    }
    b.strokes.pop();
    b.undone.add(op.id);
    b.redo.push({ t: 'op', op });
    send('draw.undo', { id: op.id });
  } else {
    b.strokes = e.ops;
    b.redo.push({ t: 'clear' });
    send('draw.ops', { ops: b.strokes });
  }
  trim(b);
  tellHist(b, send);
  return true;
}

/** ★ R090 — 다시 실행: 되돌린 작업 하나를 다시(op = 목록 끝에 다시 · 지우기 = 다시 지움) · 새 작업이 오면 비워진다 */
export function sheetRedo(b: Sheet, send: SheetSend): boolean {
  const e = b.redo[b.redo.length - 1];
  if (!e) return false;
  if (e.t === 'op') {
    if (b.strokes.length >= DRAW.MAX_STROKES) return false;
    b.redo.pop();
    b.strokes.push(e.op);
    b.hist.push({ t: 'op', id: e.op.id });
    send('draw.redo', { op: e.op });
  } else {
    b.redo.pop();
    b.hist.push({ t: 'clear', ops: b.strokes });
    b.strokes = [];
    send('draw.clear', {});
  }
  trim(b);
  tellHist(b, send);
  return true;
}

/** ★ R090 — 전체 지우기도 작업 하나(되돌리면 되살아남) · 빈 그림이면 아무것도 안 함 */
export function sheetClear(b: Sheet, send: SheetSend): void {
  if (b.strokes.length === 0) return;
  const prev = b.strokes;
  b.strokes = [];
  send('draw.clear', {});
  push(b, send, { t: 'clear', ops: prev });
}

/** 새 제시어 — 그림 · 되돌리기를 모두 버린다(되돌려도 안 살아나고 · 늦게 온 옛 조각도 안 받는다). 화면은 누르고 있던 선을 놓는다(fresh) */
export function sheetFresh(b: Sheet, send: SheetSend): void {
  for (const op of b.strokes) b.undone.add(op.id);
  b.strokes = [];
  b.hist = [];
  b.redo = [];
  send('draw.clear', { fresh: true });
  tellHist(b, send); // 되돌리기 단추도 흐려진다(옛: 바꾼 뒤에도 눌리는 채로 남았다)
}
