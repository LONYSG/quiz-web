// ★ R180 — 검사 서버에서만: 도담이 무엇을 듣고 · 왜 불렸고 · 무엇을 냈나를 한 줄씩 파일로(BOT_TRACE=경로 · 실 서버에서는 켜지지 않는다). 읽는 곳 scripts/r180-live.mjs
import { appendFileSync } from 'node:fs';
import { isTestServer } from '../db/testGuard.js';

const file = isTestServer() && process.env.NODE_ENV !== 'production' ? process.env.BOT_TRACE : undefined;
export function trace(room: string, what: string, data: Record<string, unknown> = {}): void {
  if (file) appendFileSync(file, `${JSON.stringify({ at: Date.now(), room, what, ...data })}\n`);
}
