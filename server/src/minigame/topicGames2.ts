// =============================================================================
// ★★★ R081 — 미니게임 2차 (D-330 ⑹ ⑽ · D-338): 순서대로(order) — 주제 세트 위(D-337 꼴) · ★★★ R141 빙고 지움
//
// ★ 순서대로: 3판 · 판마다 세트 하나(연도 있는 closed · ORDER_EXCLUDE 아님) · 서로 다른 연도 5장(이름만 · 섞어서) ·
//   20초 동안 차례로 누른다(바꿀 수 있음 — 마지막 상태 · 5장 다 눌러야 낸 것) · 점수 = 10쌍 중 앞뒤가 맞은 쌍 → 판 순위 점수 · 3판 합.
// =============================================================================

import {
  ORDER_BASIS,
  ORDER_CARDS,
  ORDER_PLAY_MS,
  ORDER_REVEAL_MS,
  ORDER_ROUNDS,
  minigameInfo,
  orderPairs,
  seededRandom,
} from '@quiz/shared';
import type { TopicSet } from '../db/topics.js';
import type { MinigameDef, RoundSpec } from './defs.js';
import { topicsFor } from './topicGames.js';

function shuffle<T>(arr: T[], rnd: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rnd() * (i + 1));
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
  return arr;
}
const objOf = (raw: unknown) => (raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null);

// ─────────────────────────────────────────────────────────────────────────────
// 순서대로
// ─────────────────────────────────────────────────────────────────────────────
/** 서로 다른 연도 n 장 — 없으면 null */
export function pickOrderCards(set: Pick<TopicSet, 'items'>, n: number, rnd: () => number): { id: string; label: string; year: number }[] | null {
  const withYear = shuffle(set.items.filter((x) => x.year !== null) as { id: string; label: string; year: number }[], rnd);
  const out: { id: string; label: string; year: number }[] = [];
  const years = new Set<number>();
  for (const it of withYear) {
    if (years.has(it.year)) continue;
    years.add(it.year);
    out.push({ id: it.id, label: it.label, year: it.year });
    if (out.length >= n) break;
  }
  return out.length >= n ? out : null;
}

export const order: MinigameDef = {
  key: 'order',
  info: minigameInfo('order'),
  buildRounds(seed, ctx) {
    const sets = topicsFor(ORDER_ROUNDS, seed, ctx, 'order');
    if (!sets || sets.length < ORDER_ROUNDS) return null;
    const rnd = seededRandom((seed ^ 0x0dde5) >>> 0);
    const rounds: RoundSpec[] = [];
    for (const [i, s] of sets.slice(0, ORDER_ROUNDS).entries()) {
      const cards = pickOrderCards(s, ORDER_CARDS, rnd);
      if (!cards) return null;
      const shown = shuffle([...cards], rnd);
      const answer = [...cards].sort((a, b) => a.year - b.year);
      rounds.push({
        itemKey: `topic:${s.topic}`,
        params: { topic: s.topic, nameKo: s.nameKo, ...(s.scope ? { scope: s.scope } : {}), basis: ORDER_BASIS[s.topic] ?? '연도', cards: shown.map((c) => ({ id: c.id, label: c.label })) },
        reveal: { answer: answer.map((c) => ({ id: c.id, label: c.label, year: c.year })) },
        secret: { years: Object.fromEntries(cards.map((c) => [c.id, c.year])) },
        playMs: ORDER_PLAY_MS,
        readyMs: 1_500,
        resultMs: ORDER_REVEAL_MS,
        seed: seed + i,
      });
    }
    return rounds;
  },
  countProvisional: true,
  parseInput(raw, spec) {
    const o = objOf(raw)?.order;
    if (!Array.isArray(o) || o.length > ORDER_CARDS) return null;
    const years = (spec.secret?.years ?? {}) as Record<string, number>;
    const ids = o.filter((x): x is string => typeof x === 'string');
    if (ids.length !== o.length || new Set(ids).size !== ids.length || ids.some((x) => !(x in years))) return null;
    const done = ids.length === ORDER_CARDS;
    const pairs = done ? orderPairs(ids, (id) => years[id]!) : null;
    return { input: { order: ids }, value: pairs, error: null, elapsedMs: null, submitted: done, extra: { order: ids, pairs }, provisional: true };
  },
};
