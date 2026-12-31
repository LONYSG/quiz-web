// =============================================================================
// ★★★ R180 — 도담이 쓰는 돈: 값표 · 장부(bot_usage) · 월 한도 · 막힘 상태
//   ★ 막는 것은 두 겹: 새 게임(botShut — 남은 돈 < 그 게임의 어림값 + 지금 도는 게임들의 남은 몫) · 도는 게임(spentOut — 한도에 실제로 닿음).
//   ★ 이번 달 쓴 돈은 메모리에 들고 부를 때마다 더한다(켤 때 · 달이 바뀔 때 장부에서 다시 센다). 아직 못 셌으면 열지 않는다.
//   ★ 막힌 까닭은 game_settings 'bot_state' 에 적는다 → 관리 페이지가 보이고 알린다(admin/src/alerts.ts). 방에는 "현재 개발중인 모드입니다"뿐.
// =============================================================================

import { BOT_MODES, botCycleStart, botModeOk, type BotMode, type RoomMode } from '@quiz/shared';
import { query } from '../db/pool.js';
import { trackPersist, withDbRetry } from '../db/retry.js';
import { allRooms } from '../rooms/registry.js';
import type { Room } from '../rooms/types.js';
import { logError, logLine } from '../log.js';
import { botSettings } from './settings.js';

// ── 값표(달러 / 100만 토큰 · 5분 캐시) — platform.claude.com/docs/en/about-claude/pricing 2026-12-31 확인
interface Price { in: number; out: number; write: number; read: number }
const p = (i: number, out: number, write: number, read: number): Price => ({ in: i, out, write, read });
export const PRICES: Record<string, Price & { long?: Price }> = {
  'claude-fable-5-2': p(8, 40, 10, 0.2),
  'claude-fable-5-1': p(10, 50, 12.5, 0.25),
  'claude-fable-5': p(10, 50, 12.5, 1),
  'claude-opus-5-6': p(4, 20, 5, 0.2),
  'claude-opus-5-5': p(4, 20, 5, 0.2),
  'claude-opus-5': p(5, 25, 6.25, 0.5),
  'claude-opus-4-8': p(5, 25, 6.25, 0.5),
  'claude-sonnet-5-6': p(2, 10, 2.5, 0.1),
  'claude-sonnet-5-5': p(2, 10, 2.5, 0.1),
  'claude-sonnet-5': p(2, 10, 2.5, 0.2),
  'claude-sonnet-4-6': p(3, 15, 3.75, 0.3),
  /** 넣은 것이 10만 토큰을 넘으면 비싸진다 */
  'claude-haiku-5-5': { ...p(0.1, 0.5, 0.125, 0.01), long: p(0.5, 2.5, 0.625, 0.05) },
  'claude-haiku-4-5': p(1, 5, 1.25, 0.1),
};
/** 모르는 모델 = 칸마다 가장 비싼 값 */
const DEAREST: Price = (['in', 'out', 'write', 'read'] as const).reduce<Price>((o, k) => ({ ...o, [k]: Math.max(...Object.values(PRICES).map((x) => (x as Price)[k])) }), {} as Price);

export interface Tokens { input: number; output: number; write: number; read: number }
export function usdOf(model: string, t: Tokens): number {
  const row: Price & { long?: Price } = Object.hasOwn(PRICES, model) ? PRICES[model]! : DEAREST;
  const c: Price = row.long && t.input + t.write + t.read > 100_000 ? row.long : row;
  return (t.input * c.in + t.output * c.out + t.write * c.write + t.read * c.read) / 1e6;
}

// ── 이번 달
/** 어림값의 처음 값(문제당 달러 — 기록이 쌓이면 최근 게임의 실제 값) · 바닥 */
export const GUESS = { FIRST: 0.12, FLOOR: 0.03, GAMES: 20 };
const HEAL_MS = 10 * 60_000;
export type ShutWhy = 'cap' | 'credit' | 'key' | 'model';

let cycle = 0;
let spent: number | null = null;
/** ★ R183 — 방식마다(라이어 한 문제와 그림 한 장은 쓰는 돈이 다르다) */
const perQuestion: Record<BotMode, number> = { draw: GUESS.FIRST, liar: GUESS.FIRST };
const guessOf = (mode: RoomMode | undefined): number => perQuestion[botModeOk(mode) ? mode : 'draw'];
let shut: { why: ShutWhy; at: number } | null = null;
let loading: Promise<void> | null = null;

/** 장부에서 다시 센다(켤 때 · 달이 바뀔 때 · 시작하는 날을 바꿨을 때) */
export function loadMoney(): Promise<void> {
  return (loading ??= (async () => {
    const start = botCycleStart(botSettings().cycleDay);
    try {
      await flushing; // 쓰고 있던 줄을 먼저 끝낸다 — 세는 동안 새로 쓴 것은 mark 뒤로 센다
      const mark = total;
      const n = Number((await query<{ usd: string }>(`SELECT coalesce(sum(usd), 0)::text AS usd FROM bot_usage WHERE at >= to_timestamp($1 / 1000.0)`, [start])).rows[0]!.usd);
      cycle = start;
      spent = n + lost + (total - mark);
      await learnPrice();
    } catch (err) {
      logError('bot', '장부를 못 읽음', err);
    }
  })().finally(() => (loading = null)));
}
/** 최근 게임들의 문제당 실제 값 */
export async function learnPrice(): Promise<void> {
  for (const mode of BOT_MODES) {
    const r = await query<{ usd: string | null; n: string | null }>(
      `SELECT sum(u.usd)::text AS usd, sum(g.played)::text AS n FROM (SELECT game_id, played FROM bot_games WHERE played > 0 AND mode = $2 ORDER BY at DESC LIMIT $1) g
         JOIN (SELECT game_id, sum(usd) AS usd FROM bot_usage WHERE game_id IS NOT NULL GROUP BY 1) u ON u.game_id = g.game_id`,
      [GUESS.GAMES, mode],
    );
    const usd = Number(r.rows[0]?.usd ?? 0), n = Number(r.rows[0]?.n ?? 0);
    // 적은 표본은 처음 값과 섞는다(문제 열 개만큼의 무게)
    if (usd > 0) perQuestion[mode] = Math.max(GUESS.FLOOR, (usd + GUESS.FIRST * 10) / (n + 10));
  }
}

const freshCycle = (now = Date.now()): boolean => spent !== null && cycle === botCycleStart(botSettings().cycleDay, now);

/** ★ R181 — 방이 아닌 곳(솔로 그림왕)이 곧 쓸 몫 — 판을 직접 세는 함수를 걸어 둔다 */
let elsewhere: () => number = () => 0;
export function onPromised(fn: () => number): void {
  elsewhere = fn;
}
/** 도는 게임(카운트다운 포함)들이 앞으로 더 쓸 몫 — 방을 직접 세므로 풀어 줄 일이 없다 */
function promised(except?: Room): number {
  let sum = elsewhere();
  for (const r of allRooms()) {
    if (r === except || !r.bot || r.state === 'LOBBY' || r.state === 'GAME_RESULT') continue;
    const run = r.game?.draw ?? r.game?.liar;
    if (r.game && !run?.bot?.alive) continue;
    sum += guessOf(r.settings.mode) * Math.max(0, (run?.roundsTotal ?? r.settings.minigameRounds) - (run?.done ?? 0));
  }
  return sum;
}

/** 새 게임을 막는 까닭(null = 열 수 있다) — questions = 그 게임의 문제 수 */
export function botShut(questions: number, except?: Room, now = Date.now()): ShutWhy | 'wait' | null {
  return shutFor(guessOf(except?.settings.mode) * questions, except, now);
}
/** ★ R181 — 이만큼(달러) 더 쓸 새 일을 막는 까닭 */
export function shutFor(usd: number, except?: Room, now = Date.now()): ShutWhy | 'wait' | null {
  if (shut && shut.why !== 'cap' && now - shut.at < HEAL_MS) return shut.why;
  if (!freshCycle(now)) {
    void loadMoney();
    return 'wait';
  }
  if (spent! + promised(except) + usd > botSettings().monthlyUsd) {
    note('cap', now);
    return 'cap';
  }
  if (shut?.why === 'cap') retryMoney(); // 달이 바뀌었거나 한도를 올렸다
  return null;
}
/**
 * ★ R182 — 지금 부르고 있는 것들의 어림값. 답이 와야 장부에 적히므로, 그 사이 다른 곳(도담 · 그림왕)이 같은 돈을 또 쓰지 않게 잡아 둔다.
 *   잡을 수 있으면 놓는 함수를, 한도에 안 들어가면 까닭을 돌려준다(보고 잡는 사이에 틈이 없다).
 */
let held = 0;
export function holdMoney(usd: number): { why: ShutWhy } | { release: () => void } {
  const why = spentOut(Date.now(), usd);
  if (why) return { why };
  held += usd;
  let done = false;
  return {
    release: () => {
      if (done) return;
      done = true;
      held = Math.max(0, held - usd);
    },
  };
}
/** 도는 게임도 더 부르지 않는다 · ★ R181 next = 곧 쓸 값(그만큼도 안 남았으면 막는다) */
export function spentOut(now = Date.now(), next = 0): ShutWhy | null {
  if (shut && shut.why !== 'cap' && now - shut.at < HEAL_MS) return shut.why;
  if (spent !== null && !freshCycle(now)) void loadMoney();
  if (spent !== null && freshCycle(now) && (next > 0 ? spent + held + next > botSettings().monthlyUsd : spent >= botSettings().monthlyUsd)) {
    note('cap', now);
    return 'cap';
  }
  return null;
}

// ── 막힘 상태(관리 페이지가 읽는다)
let told = '';
function tell(why: ShutWhy | null, since: number): void {
  const key = why ? `${why}:${since}` : '';
  if (key === told) return;
  told = key;
  logLine('bot', why ? '★ 도담이 막힘' : '도담이 다시 됨', { why });
  void trackPersist(
    withDbRetry(() => query(`INSERT INTO game_settings (key, value) VALUES ('bot_state', $1::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`, [JSON.stringify({ why, since })]).then(() => undefined)).catch((err) => logError('bot', '막힘 상태를 못 적음', err)),
  );
}
export function note(why: ShutWhy, now = Date.now()): void {
  // 한도는 한 달에 한 번 · 나머지는 막힌 동안 한 번(10분마다 다시 해 보고 또 막혀도 같은 일)
  const since = why === 'cap' ? cycle : shut?.why === why ? firstAt : (firstAt = now);
  shut = { why, at: now };
  tell(why, since);
}
let firstAt = 0;
/** 한 번 되면(진짜 답이 옴) 풀린다 */
export function healed(): void {
  if (!shut || shut.why === 'cap') return;
  shut = null;
  tell(null, 0);
}
/** 관리 페이지가 설정을 저장했다 — 열쇠 · 크레딧을 고쳤을 수 있으니 바로 다시 해 본다 */
export function retryMoney(): void {
  if (shut) {
    shut = null;
    tell(null, 0);
  }
  if (!freshCycle()) void loadMoney();
}

// ── 장부
export interface Spend extends Tokens {
  gameId: string | null;
  kind: string;
  model: string;
  ms: number;
  firstMs: number | null;
  est: boolean;
  why: string | null;
}
let queue: (Spend & { at: number; usd: number })[] = [];
let flushing: Promise<void> = Promise.resolve();
/** 켜 있는 동안 쓴 달러의 합 · 끝내 장부에 못 적은 것(한도에는 센다) */
let total = 0;
let lost = 0;
export function spend(s: Spend): number {
  const usd = usdOf(s.model, s);
  total += usd;
  if (spent !== null) spent += usd;
  queue.push({ ...s, at: Date.now(), usd });
  if (queue.length === 1) flushing = trackPersist(flushing.then(() => new Promise<void>((r) => setTimeout(r, 200))).then(write));
  return usd;
}
async function write(): Promise<void> {
  const rows = queue;
  queue = [];
  const usd = rows.reduce((n, r) => n + r.usd, 0);
  try {
    await withDbRetry(() =>
      query(
        `INSERT INTO bot_usage (at, game_id, kind, model, input, output, cache_write, cache_read, usd, ms, first_ms, est, why)
         SELECT to_timestamp(x.at / 1000.0), x."gameId", x.kind, x.model, x.input, x.output, x.write, x.read, x.usd, x.ms, x."firstMs", x.est, x.why
           FROM jsonb_to_recordset($1::jsonb) AS x(at double precision, "gameId" bigint, kind text, model text, input int, output int, write int, read int, usd numeric, ms int, "firstMs" int, est boolean, why text)`,
        [JSON.stringify(rows)],
      ).then(() => undefined),
    );
  } catch (err) {
    lost += usd;
    logError('bot', '★ 장부를 못 적음(한도에는 셈)', err, { rows: rows.length, usd });
  }
}

/** 시험 전용 */
export function setMoneyForTest(o: { spent?: number | null; perQuestion?: number; shut?: ShutWhy | null }): void {
  cycle = botCycleStart(botSettings().cycleDay);
  if (o.spent !== undefined) spent = o.spent;
  if (o.perQuestion !== undefined) for (const m of BOT_MODES) perQuestion[m] = o.perQuestion;
  if (o.shut !== undefined) shut = o.shut ? { why: o.shut, at: Date.now() } : null;
}
export const moneyNow = (): { spent: number | null; perQuestion: number; shut: ShutWhy | null } => ({ spent, perQuestion: perQuestion.draw, shut: shut?.why ?? null });
