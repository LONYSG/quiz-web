// =============================================================================
// ★★★ R184 — 도담의 머리들이 같이 쓰는 것(그림 bot/dodam.ts · 라이어 liar/mind.ts): 남이 쓴 글 씻기 · 짧게 한 번 묻기 · 방장 주문 풀기(속사정 · 호칭)
//   ★ 주문 풀이는 미리(카운트다운) 해 두고 게임을 열 때 다시 쓴다 — 열쇠 = 게임 방식 · 글 판본 · 모델 · 주문(글이 다르면 풀이도 다르다)
// =============================================================================
import { botSettings } from './settings.js';
import type { BotAct } from './brain.js';
import { ask, type Answer, type Api } from './claude.js';

/** 남이 쓴 글 — 꺾쇠 · 줄바꿈 없음 */
export const safe = (s: string): string => s.replace(/[<>\u0000-\u001f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim();
export const safeName = (s: string): string => safe(s).replace(/[:()[\]{}"]/g, ' ').trim() || '이름없음';
export const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
/**
 * ★★★ R185 — 모델은 가끔 숫자 · 참거짓을 따옴표에 넣는다({"me":["1"]}). 한 번 그러면 제 말을 따라 그 게임 내내 그런다.
 *   숫자만 받던 때는 그 게임의 듣기가 통째로 버려져 도담이 부른 말밖에 못 들었다(같은 대화 24판 가운데 4판) → 줄을 읽는 이 자리에서 풀어 준다.
 *   글(x · n · to · who …)은 건드리지 않는다("2" 라고 답할 수도 있다).
 */
const PLAIN = new Set(['me', 'play', 'all', 'itch', 'gab', 'yes', 'ok', 'no', 'use', 'shake', 'speed', 'skill']);
export function unquote(j: BotAct): BotAct {
  const one = (v: unknown): unknown => (typeof v !== 'string' ? v : /^\s*-?\d+(\.\d+)?\s*$/.test(v) ? Number(v) : /^(true|false)$/i.test(v.trim()) ? v.trim().toLowerCase() === 'true' : v);
  for (const k of Object.keys(j)) if (PLAIN.has(k)) j[k] = Array.isArray(j[k]) ? (j[k] as unknown[]).map(one) : one(j[k]);
  return j;
}
/** 줄 → JSON(못 읽는 줄은 버린다) */
export const lines = (on: (j: BotAct) => void) => (line: string): void => {
  let j: unknown;
  try {
    j = JSON.parse(line);
  } catch {
    return;
  }
  if (j && typeof j === 'object' && !Array.isArray(j)) on(unquote(j as BotAct));
};
/** ★ R188 — 듣기가 못 읽을 답을 냈을 때 로그에 남기는 꼴(글은 가리고 괄호 · 숫자 · 칸 이름만 — 채팅과 제시어가 들어 있다) */
export const shapeOf = (s: string): string => s.slice(0, 160).replace(/\b(me|play|all|open|heart|itch|json)\b|[{}[\]",:`\d\s]|./gu, (c, k: string | undefined) => (k ? c : /[{}[\]",:`\d\s]/.test(c) ? c : '·')).replace(/\s+/g, ' ').replace(/·+/g, '·');
/** ★ R185 — 듣기에 알리는 줄의 꼴: 이어 친 줄은 한 말로 묶여 온다(bot/ear.ts) */
export const JOINED = ' / 로 이은 줄은 한 사람이 끊어 친 한 말이다. 앞에서 본 말이 뒤에 더 이어져 다시 오면 이어진 말 전체로 새로 가린다';
/** ★ R185 — 이만큼 넘게 기다린 말은 얼마나 됐는지 붙인다(때를 놓친 답을 그대로 내지 않게) */
export const agoOf = (l: { at?: number }, now = Date.now()): string => (l.at !== undefined && now - l.at >= 8_000 ? ` (${Math.round((now - l.at) / 1000)}초 전)` : '');
/** ★ R186 — 방에 던진 말에 붙이는 것: 얼마나 됐고 그 뒤로 친구들 말이 몇 줄 지나갔나 */
export const sinceOf = (l: { at?: number; passed?: number }, now = Date.now()): string => {
  const s = [agoOf(l, now).slice(2, -1), l.passed ? `그 뒤로 친구들 말 ${l.passed}줄` : ''].filter(Boolean).join(' · ');
  return s && ` (${s})`;
};
/** ★★ R186 — 듣기에 알린다: 도담이 지금 답하는 중인 말. 이것이 없으면 도담의 답이 뜨기 전에 이어 물은 말("아까 준한테 맞춘 거 아냐 그거")을 도담에게 한 말로 못 알아듣는다(같은 대화 32번에 4번 → 25번 · scripts/r186-ear.mjs) */
export const answeringOf = (l: readonly { who: string; x: string }[] | undefined): string => (l?.length ? `\n<채팅>\n도담이 지금 답하고 있는 말 — ${l.map((x) => `${safeName(x.who)}: ${safe(x.x)}`).join(' / ')}\n</채팅>` : '');
/** ★ R188 — 듣기 대화를 새로 열 때 앞에 붙이는 방금까지의 말(다시 가릴 것은 아니다) */
export const beforeOf = (l: readonly string[]): string => (l.length ? `앞에서 오간 말(가릴 것은 아니다):\n<채팅>\n${l.join('\n')}\n</채팅>\n` : '');
/** 속사정 목록에 붙이는 글자 */
export const MARK = '가나다라마바';
const CARD_MS = 9_000;

export interface Card {
  order: string;
  secret: string[];
  /** 친구들이 그 인물을 부를 호칭(선장님 · 할머니) */
  call: string[];
}
export type Once = (kind: string, model: string, system: string, text: string, onJson: (j: BotAct) => void, o: { gameId: string | null; signal: AbortSignal; maxTokens: number; imgs?: { label: string; png: Buffer }[] }) => Promise<Answer>;

/** 짧게 한 번 묻고 JSON 줄을 받는다 */
export const onceWith = (api: Api, onSpend?: (usd: number) => void): Once => (kind, model, system, text, onJson, o) =>
  ask(api, {
    kind,
    model,
    system,
    gameId: o.gameId,
    maxTokens: o.maxTokens,
    signal: o.signal,
    onSpend,
    onLine: lines(onJson),
    messages: [
      {
        role: 'user',
        content: [
          ...(o.imgs ?? []).flatMap((i) => [
            ...(i.label ? [{ type: 'text' as const, text: i.label }] : []),
            { type: 'image' as const, source: { type: 'base64' as const, media_type: 'image/png' as const, data: i.png.toString('base64') } },
          ]),
          { type: 'text' as const, text },
        ],
      },
    ],
  });

/** 호칭 칸이 없는 글(그림 · 라이어 A)에는 그 칸만 더한다 — 글 B 의 문장 그대로 */
const CALL = 'call 에는 친구들이 그 인물을 부를 호칭을 두세 개 적는다. 사장님, 할머니처럼 직업이나 나이로 부르는 말만, 없으면 비운다.';
export const withCall = (text: string): string => (text.includes('"call"') ? text : text.replace('"secret":[]}', '"secret":[],"call":[]}').replace('\nsecret 에는', `\n${CALL} secret 에는`));

const CARDS = new Map<string, Promise<Card | null>>();
/** 주문에서 묻기 전에는 티 낼 까닭이 없는 속사정만 떼어 둔다. 뗄 것이 없거나 실패하면 주문을 그대로 쓴다 */
export function cardOf(once: Once, o: { /** 게임 방식 · 글 판본 */ kind: string; label: string; rules: string }, order: string | null | undefined): Promise<Card | null> {
  if (!order) return Promise.resolve(null);
  const model = botSettings().models.sketch, key = JSON.stringify([o.kind, model, order]);
  let c = CARDS.get(key);
  if (!c) {
    let got: Card | null = null;
    c = once(o.label, model, withCall(o.rules), `<방장의 주문>${safe(order)}</방장의 주문>`, (j) => {
      if (!Array.isArray(j.secret)) return;
      const secret = j.secret.slice(0, 6).map((l) => safe(String(l)).slice(0, 80)).filter(Boolean), rest = safe(String(j.order ?? '')).slice(0, 220);
      // 두 글자부터 · 속사정에 있는 말은 호칭이 아니다(호칭은 듣기가 늘 알고 있다)
      const call = [...new Set((Array.isArray(j.call) ? j.call : []).map((x) => safeName(String(x)).slice(0, 12)))].filter((x) => x.length > 1 && x !== '이름없음' && !secret.some((s) => s.includes(x))).slice(0, 4);
      got = secret.length && rest ? { order: rest, secret, call } : { order: safe(order), secret: [], call };
    }, { gameId: null, signal: AbortSignal.timeout(CARD_MS), maxTokens: 2_000 })
      .then(() => got)
      .catch(() => null);
    CARDS.set(key, c);
    void c.then((v) => !v && CARDS.delete(key));
    if (CARDS.size > 100) CARDS.delete(CARDS.keys().next().value!);
  }
  return c;
}
