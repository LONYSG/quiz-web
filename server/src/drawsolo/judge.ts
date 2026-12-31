// =============================================================================
// ★★★ R181 — 그림을 보고 답 셋을 내는 판정기(한 장에 한 번 · 글자가 읽혔을 때만 짧은 둘째 물음)
//   길은 도담과 하나(bot/claude.ts ask — 장부 · 한도 · 열쇠 · 끊김 다루기). 장부의 갈래 = "그림왕".
//   ★ 그림 속 글은 남이 쓴 글이다: 첫 물음에는 답을 고를 실마리(제시어)가 아예 없고 · 둘째 물음에는 짧게 자른 글자만 따옴표 안에 자료로 간다 · 답은 정한 꼴만 받는다.
// =============================================================================

import type Anthropic from '@anthropic-ai/sdk';
import { ask, type Api } from '../bot/claude.js';
import { JUDGE } from './prompts.js';

export interface Look {
  guess: string[];
  read: string;
  kind: '글자' | '기호' | '';
}
export interface Letters {
  is: '맛' | '꼼수';
  why: string;
}
/** 부른 값을 한 그림에 모은다 */
export interface Cost {
  usd: number;
  calls: number;
  input: number;
  output: number;
  write: number;
  read: number;
}
export const noCost = (): Cost => ({ usd: 0, calls: 0, input: 0, output: 0, write: 0, read: 0 });
/** 던지면 = 못 받음(BotStop = 더 부르면 안 됨) · null = 답의 꼴이 다름 */
export interface DrawJudge {
  look(png: Buffer, model: string, cost: Cost): Promise<Look | null>;
  letters(word: string, read: string, model: string, cost: Cost): Promise<Letters | null>;
}

const LIMIT_MS = 15_000;
const json = (t: string): Record<string, unknown> | null => {
  try {
    const v = JSON.parse(/\{[\s\S]*\}/.exec(t)?.[0] ?? '') as unknown;
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
};
export function parseLook(t: string): Look | null {
  const j = json(t);
  if (!j || !Array.isArray(j.guess)) return null;
  const guess = j.guess.filter((x): x is string => typeof x === 'string' && x.trim() !== '').map((x) => x.normalize('NFC').replace(/\s+/g, ' ').trim().slice(0, 40)).slice(0, 3);
  const read = (typeof j.read === 'string' ? j.read : '').normalize('NFC').replace(/[\s"]+/g, ' ').trim().slice(0, 30);
  // ★ R182 — 셋이 다 있어야 답이다(덜 온 답으로 통과 · 탈락을 정하지 않는다)
  return guess.length === 3 ? { guess, read, kind: read ? (j.kind === '글자' ? '글자' : '기호') : '' } : null;
}
export function parseLetters(t: string): Letters | null {
  const j = json(t);
  return j && (j.is === '맛' || j.is === '꼼수') ? { is: j.is, why: (typeof j.why === 'string' ? j.why : '').slice(0, 60) } : null;
}

export function makeJudge(api: Api): DrawJudge {
  const call = async (system: string, content: Anthropic.ContentBlockParam[], model: string, cost: Cost): Promise<string> => {
    const a = await ask(api, { kind: '그림왕', gameId: null, model, system, messages: [{ role: 'user', content }], maxTokens: 2_000, onLine: () => undefined, signal: AbortSignal.timeout(LIMIT_MS) });
    cost.calls += 1;
    cost.usd += a.usd;
    for (const k of ['input', 'output', 'write', 'read'] as const) cost[k] += a.tokens[k];
    if (a.end === 'abort') throw new Error('AI 시간 끝');
    return a.end === 'done' ? a.content.map((b) => (b.type === 'text' ? b.text : '')).join('') : '';
  };
  return {
    look: async (png, model, cost) =>
      parseLook(await call(JUDGE.system, [{ type: 'image', source: { type: 'base64', media_type: 'image/png', data: png.toString('base64') } }, { type: 'text', text: JUDGE.look }], model, cost)),
    letters: async (word, read, model, cost) => parseLetters(await call(JUDGE.lettersSystem, [{ type: 'text', text: JUDGE.letters(word, read) }], model, cost)),
  };
}

let judge: DrawJudge | null = null;
/** 판정기가 없으면(열쇠 없음) 판을 열 수 없다 */
export const drawJudge = (): DrawJudge | null => judge;
export function setDrawJudge(j: DrawJudge | null): void {
  judge = j;
}
