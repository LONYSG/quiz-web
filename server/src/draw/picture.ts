// =============================================================================
// ★★★ R179 — 그림판 → PNG · 칠할 자리 찾기. 워커 스레드 하나가 차례로 한다(처음 쓸 때 켠다 · 1분 놀면 끈다) → 게임(소켓 · tick)은 멈추지 않는다.
//   워커를 못 띄우는 곳(vitest — .ts 그대로 돈다)에서는 그 자리에서 한다.
// =============================================================================

import { Worker } from 'node:worker_threads';
import { paint, type PictureAsk, type RasterOp, type Warp } from './raster.js';
import { logError } from '../log.js';

const IDLE_MS = 60_000;
const LIMIT_MS = 8_000;
const inline = import.meta.url.endsWith('.ts');
let worker: Worker | null = null;
let idle: NodeJS.Timeout | null = null;
let seq = 0;
const waiting = new Map<number, { ok: (v: unknown) => void; no: (e: Error) => void; timer: NodeJS.Timeout }>();

function drop(w: Worker, why: Error): void {
  if (worker !== w) return;
  worker = null;
  void w.terminate();
  for (const [, x] of waiting) {
    clearTimeout(x.timer);
    x.no(why);
  }
  waiting.clear();
}

function start(): Worker {
  const w = new Worker(new URL('./rasterWorker.js', import.meta.url));
  w.unref();
  w.on('message', (m: { id: number; out?: unknown; err?: string }) => {
    const x = waiting.get(m.id);
    if (!x) return;
    waiting.delete(m.id);
    clearTimeout(x.timer);
    if (m.err === undefined) x.ok(m.out);
    else x.no(new Error(m.err));
  });
  w.on('error', (err) => {
    logError('draw', '그림 워커 오류', err);
    drop(w, err as Error);
  });
  w.on('exit', () => drop(w, new Error('그림 워커가 꺼짐')));
  return w;
}

function ask(m: PictureAsk): Promise<unknown> {
  if (inline) return Promise.resolve().then(() => paint(m));
  return new Promise((ok, no) => {
    const w = (worker ??= start());
    const id = (seq += 1);
    const timer = setTimeout(() => drop(w, new Error('그림 만들기가 너무 오래 걸림')), LIMIT_MS);
    timer.unref();
    waiting.set(id, { ok, no, timer });
    w.postMessage({ id, ...m });
    if (idle) clearTimeout(idle);
    idle = setTimeout(() => worker && waiting.size === 0 && drop(worker, new Error('쉼')), IDLE_MS);
    idle.unref();
  });
}

/** 지금 그림 → PNG(size × size) */
export const drawPicture = async (ops: readonly RasterOp[], size: number, warp?: Warp): Promise<Buffer> => Buffer.from((await ask({ what: 'png', ops, size, warp })) as Uint8Array);
/** 닫힌 모양을 칠할 자리(없으면 칠하지 않는다) */
export const paintSeeds = async (ops: readonly RasterOp[], outline: [number, number][]): Promise<[number, number][]> => (await ask({ what: 'seeds', ops, outline })) as [number, number][];
/** ★ R181 — 사진과 "아무것도 안 그렸나"(흰 바탕에 흰 선뿐이어도 빈 그림) */
export const sheetPicture = async (ops: readonly RasterOp[], size: number): Promise<{ png: Buffer; blank: boolean }> => {
  const r = (await ask({ what: 'sheet', ops, size })) as { png: Uint8Array; blank: boolean };
  return { png: Buffer.from(r.png), blank: r.blank };
};
