// ★ R179 — 그림을 사진으로 만드는 일을 게임 스레드 밖에서(draw/picture.ts 가 띄운다)
import { parentPort } from 'node:worker_threads';
import { drawPng, fillSeeds } from './raster.js';
import type { PictureAsk } from './picture.js';

parentPort?.on('message', (m: { id: number } & PictureAsk) => {
  try {
    parentPort!.postMessage({ id: m.id, out: m.what === 'png' ? drawPng(m.ops, m.size, m.warp) : fillSeeds(m.ops, m.outline) });
  } catch (err) {
    parentPort!.postMessage({ id: m.id, err: String((err as Error)?.message ?? err) });
  }
});
