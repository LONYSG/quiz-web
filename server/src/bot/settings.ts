// =============================================================================
// ★★★ R178 — 봇 설정(game_settings 'bot')의 메모리 사본
//
//   · 켤 때 한 번 읽고 · 관리 페이지가 바꾸면 안쪽 API 로 알려 준다(/internal/admin/bot-settings) → 다시 읽는다.
//   · 알림이 못 온 경우를 위해: 봇을 넣을 때는 늘 DB 를 새로 읽고, 방에 들어올 때 사본이 1분 넘었으면 뒤에서 다시 읽는다(타이머로 DB 를 깨우지 않는다 — docs/02).
//   · ★ 줄이 없거나 · 못 읽거나 · 꼴이 틀리면 꺼짐.
// =============================================================================

import { BOT_SETTINGS_KEY, DEFAULT_BOT_SETTINGS, botSettingsFor, checkBotSettings, type BotSettings, type RoomMode } from '@quiz/shared';
import { query } from '../db/pool.js';
import { logError, logLine } from '../log.js';

const STALE_MS = 60_000;
const OFF: BotSettings = { ...DEFAULT_BOT_SETTINGS, open: 'off' };

let current: BotSettings = OFF;
let readAt = 0;
let changed: () => void = () => undefined;

/** 지금 설정(동기 — 판정에 쓴다) */
export const botSettings = (): BotSettings => current;
/** ★ R183 — 이 방식의 여는 범위 · 값 */
export const botSettingsOf = (mode: RoomMode | undefined): ReturnType<typeof botSettingsFor> => botSettingsFor(current, mode);

/** 여는 범위가 바뀌었을 때 부를 곳(rooms/bot.ts — 순환 import 를 피한다) */
export function onBotSettingsChanged(fn: () => void): void {
  changed = fn;
}

function apply(next: BotSettings): BotSettings {
  const before = current;
  current = next;
  readAt = Date.now();
  if (before.open !== next.open || before.liar.open !== next.liar.open || before.ownerId !== next.ownerId) logLine('bot', '여는 범위 바뀜', { from: `${before.open}/${before.liar.open}`, to: `${next.open}/${next.liar.open}` });
  // ★ R180 — 값 · 주문 칸이 바뀌어도 방장 화면을 새로
  if ((['open', 'ownerId', 'price', 'priceUnit', 'orderPrice', 'orders'] as const).some((k) => before[k] !== next[k]) || JSON.stringify(before.liar) !== JSON.stringify(next.liar)) changed();
  return next;
}

/** 읽기마다 번호 — 먼저 보낸 읽기의 답이 늦게 와도 뒤에 읽은 값을 덮지 않는다(저장 직전에 시작한 읽기) */
let asked = 0;
let answered = 0;

/** DB 에서 다시 읽는다 — 던지지 않는다(못 읽으면 꺼짐) */
export async function reloadBotSettings(): Promise<BotSettings> {
  const n = (asked += 1);
  let next = OFF;
  try {
    const raw = (await query<{ value: unknown }>(`SELECT value FROM game_settings WHERE key = $1`, [BOT_SETTINGS_KEY])).rows[0]?.value;
    if (raw !== undefined) {
      const c = checkBotSettings(raw);
      if (c.ok) next = c.value;
      else logError('bot', '설정 꼴이 틀려 꺼짐으로 본다', new Error(c.message));
    }
  } catch (err) {
    logError('bot', '설정을 못 읽어 꺼짐으로 본다', err);
  }
  if (n < answered) return current;
  answered = n;
  return apply(next);
}

/** 사본이 오래됐으면 뒤에서 다시 읽는다(기다리지 않는다) */
export function refreshBotSettingsIfStale(now = Date.now()): void {
  if (now - readAt > STALE_MS) void reloadBotSettings();
}

/** 시험 전용 */
export function setBotSettingsForTest(s: Partial<BotSettings>): void {
  apply({ ...DEFAULT_BOT_SETTINGS, ...s });
}
