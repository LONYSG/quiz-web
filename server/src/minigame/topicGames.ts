// =============================================================================
// ★★★ R080 — 미니게임 1차 (D-330 · D-337): 많이 말하기 · 겹치면 무효(주제 세트) — ★★★ R141 객관식 5연속 지움
//
// ★ 많이 말하기(many): 주제 하나 · MANY_PLAY_SEC(30 · ★ R102 세트의 timeSec 은 안 씀) 동안 글 입력(Enter 마다) · 서버 판정 즉시 **본인에게만** ✓ / ✗ / 이미 말함
//   (남의 답 · 남의 개수 안 보임 — countProvisional 없음 · 제출 수 줄도 화면이 숨긴다) · 끝나면 전원 목록 · 나만 말한 답 · 못 말한 것 공개.
//   점수 = 맞힌 수 → 판 순위 점수(rankRound · 동점 공동). 0개는 값 없음(0점).
// ★ 겹치면 무효(unique): 판마다 다른 주제(3판) · 15초 · ★ R099 여러 답 · 남과 겹친 항목은 전원 0 · 판 점수 = 안 겹친 정답 수(옛: 답 하나 · 혼자만 1).
// ★ 주제 고르기: kind closed · 항목 20 이상 · 이 게임에서 쓴 주제 제외(usedTopics) · 참가자 중 그 세트를 본 사람이 적은 순(전원 본 세트는 뒤로).
//   경험 기록 = minigame_item_experiences(키 many/unique · item_key 'topic:<slug>').
// =============================================================================

import {
  MANY_PLAY_SEC,
  MANY_MAX_TRIES,
  MANY_REVEAL_MS,
  MANY_WRONG_KEEP,
  ORDER_ROUNDS,
  TOPIC_TEXT_MAX,
  UNIQUE_PLAY_MS,
  UNIQUE_REVEAL_MS,
  UNIQUE_ROUNDS,
  manyReveal,
  matchTopic,
  minigameInfo,
  normalizeAnswer,
  seededRandom,
  uniqueCount,
} from '@quiz/shared';
import { ambiguousHint, topicsForKey, type TopicSet } from '../db/topics.js';
import type { BuildCtx, MinigameDef, RoundSpec } from './defs.js';

export const TOPIC_KEYS = new Set(['many', 'unique', 'order']);
/** ★ R081 — 주제 세트 게임이 한 판에 쓰는 세트 수 */
export const TOPIC_NEED: Readonly<Record<string, number>> = { many: 1, unique: UNIQUE_ROUNDS, order: ORDER_ROUNDS };
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

function shuffle<T>(arr: T[], rnd: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rnd() * (i + 1));
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
  return arr;
}

/** ★ 주제 n 개 — 쓴 주제 제외 · 본 사람 적은 순(같으면 시드 순) · 모자라면 null */
export function pickTopicSets(
  sets: readonly TopicSet[],
  n: number,
  seed: number,
  participants: readonly string[],
  experienced: ReadonlyMap<string, ReadonlySet<string>>,
  used: ReadonlySet<string>,
): TopicSet[] | null {
  const rnd = seededRandom((seed ^ 0x70b1c) >>> 0);
  // ★ R081 — 네 게임(많이 말하기 · 겹치면 무효 · 순서대로 · 빙고) 어느 것으로 봤어도 본 것
  const seen = (s: TopicSet) => participants.filter((a) => [...TOPIC_KEYS].some((k) => experienced.get(a)?.has(`${k}|topic:${s.topic}`))).length;
  // ★★ R090 (D-347 · 0035) — 같은 group 의 세트들은 **한 자리**(지하철 13 세트가 추첨을 독차지하지 않게) · 자리가 뽑히면 그 안에서 하나(본 사람 적은 것 중 균등)
  //   group 없는 세트는 한 세트 = 한 자리(전과 같음) · 자리가 n 보다 모자라면 남은 group 세트로 채운다
  const free = sets.filter((s) => !used.has(s.topic));
  const slots = new Map<string, TopicSet[]>();
  for (const s of free) {
    const key = s.group ? `g:${s.group}` : `t:${s.topic}`;
    (slots.get(key) ?? slots.set(key, []).get(key)!).push(s);
  }
  const chosen: TopicSet[] = [];
  const rest: TopicSet[] = [];
  for (const members of slots.values()) {
    const ranked = shuffle([...members], rnd).map((s) => ({ s, k: seen(s) }));
    const best = Math.min(...ranked.map((x) => x.k));
    const one = ranked.find((x) => x.k === best)!.s;
    chosen.push(one);
    for (const x of ranked) if (x.s !== one) rest.push(x.s);
  }
  const order = (list: TopicSet[]) =>
    shuffle(list, rnd)
      .map((s, i) => ({ s, k: seen(s), i }))
      .sort((a, b) => a.k - b.k || a.i - b.i)
      .map((x) => x.s);
  const pool = [...order(chosen), ...order(rest)];
  return pool.length >= n ? pool.slice(0, n) : null;
}

export function topicsFor(n: number, seed: number, ctx: BuildCtx, key = 'many'): TopicSet[] | null {
  const q = ctx.quiz;
  if (!q) return null;
  const used = (q.usedTopics ??= new Set<string>());
  // ★ R081 — usedTopics 는 네 게임이 같이 쓴다(한 판 안 같은 주제가 두 게임에 안 나옴 — D-330 ⑸)
  const pick = pickTopicSets(topicsForKey(key, q.topics), n, seed, ctx.participants, q.experienced, used);
  if (pick) for (const s of pick) used.add(s.topic);
  return pick;
}

const objOf = (raw: unknown) => (raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null);
const textOf = (raw: unknown): string | null => {
  const t = objOf(raw)?.text;
  if (typeof t !== 'string') return null;
  const s = [...t.trim()].slice(0, TOPIC_TEXT_MAX).join('');
  return s ? s : null;
};
// ★ R088 — ambiguous: 겹치는 이름 → 안내 글(서구 · 고성군 …) · 오답이지만 본인에게 "앞 동네를 붙여 주세요"
type Secret = { matcher: Map<string, string>; items: { id: string; label: string }[]; ambiguous?: Map<string, string> };
const secretOf = (spec: RoundSpec) => spec.secret as unknown as Secret;

// ─────────────────────────────────────────────────────────────────────────────
// 많이 말하기
// ─────────────────────────────────────────────────────────────────────────────
export const many: MinigameDef = {
  key: 'many',
  info: minigameInfo('many'),
  buildRounds(seed, ctx) {
    const sets = topicsFor(1, seed, ctx);
    if (!sets) return null;
    const s = sets[0]!;
    return [
      {
        itemKey: `topic:${s.topic}`,
        params: { topic: s.topic, nameKo: s.nameKo, ...(s.scope ? { scope: s.scope } : {}), timeSec: MANY_PLAY_SEC, total: s.items.length },
        secret: { matcher: s.matcher, items: s.items.map((x) => ({ id: x.id, label: x.label })), ambiguous: s.ambiguous } as unknown as Record<string, unknown>,
        playMs: MANY_PLAY_SEC * 1000, // ★ R102 (#130) — 세트의 timeSec(60 · 90)이 설명 줄 30초를 덮었다
        readyMs: 1_500,
        resultMs: MANY_REVEAL_MS,
        seed,
      },
    ];
  },
  parseInput(raw, spec, ctx) {
    const text = textOf(raw);
    if (text === null) return null;
    const ex = ctx.prev?.extra ?? {};
    const found = [...((ex.found as string[] | undefined) ?? [])];
    const wrong = [...((ex.wrong as string[] | undefined) ?? [])];
    const tries = Number(ex.tries ?? 0) + 1;
    if (tries > MANY_MAX_TRIES) return null;
    const sec = secretOf(spec);
    const id = matchTopic(sec.matcher, text);
    const label = id ? (sec.items.find((x) => x.id === id)?.label ?? text) : null;
    let feedback: Record<string, unknown>;
    if (id && found.includes(id)) feedback = { result: 'dup', label, text, count: found.length };
    else if (id) {
      found.push(id);
      feedback = { result: 'ok', label, text, id, count: found.length };
    } else {
      const n = normalizeAnswer(text);
      if (!wrong.some((w) => normalizeAnswer(w) === n)) wrong.push(text);
      if (wrong.length > MANY_WRONG_KEEP) wrong.shift();
      const hint = ambiguousHint(sec.ambiguous, text);
      feedback = { result: 'wrong', text, count: found.length, ...(hint ? { hint } : {}) };
    }
    return {
      input: { last: text, tries },
      value: found.length > 0 ? found.length : null,
      error: null,
      elapsedMs: null,
      submitted: found.length > 0,
      extra: { found, wrong, count: found.length, tries },
      provisional: true,
      feedback,
    };
  },
  finalizeRound(spec, subs) {
    const sec = secretOf(spec);
    const found = new Map([...subs.entries()].map(([a, s]) => [a, (s.extra?.found as string[] | undefined) ?? []] as const));
    const r = manyReveal(found, sec.items.map((x) => x.id));
    const labelOf = new Map(sec.items.map((x) => [x.id, x.label]));
    const values = new Map<string, { value: number | null; extra?: Record<string, unknown> }>();
    for (const [a, ids] of found) values.set(a, { value: ids.length > 0 ? ids.length : null, extra: { only: r.only.get(a) ?? [] } });
    const shown = new Set([...found.values()].flat());
    return {
      values,
      reveal: {
        nameKo: spec.params.nameKo,
        total: sec.items.length,
        labels: Object.fromEntries([...shown].map((id) => [id, labelOf.get(id) ?? id])),
        missed: r.missed.map((id) => labelOf.get(id) ?? id),
      },
    };
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// 겹치면 무효
// ★★★ R099 (찬종 #126 · 2026-11-12 폼 "여러 답 · 안 겹친 정답 수로 순위") — 판(15초) 동안 **여러 답**(Enter 마다 하나) ·
//   같은 사람의 같은 항목 · 같은 오답은 하나로 · 주제 목록 밖은 0(벌점 없음) · 남과 하나라도 겹친 항목은 그 항목이 전원 0 ·
//   판 점수 = 안 겹친 정답 수(scoring 'value') → 3판 합산 → 최종 순위(동점 공동) → 기존 순위 → 포인트 표.
//   옛 규칙(R080): 판마다 답 하나(마지막 것) · 혼자만 낸 정답 1.
//   기록: minigame_results.input = { texts: [...] }(낸 글 그대로 · 중복 뺀 것) · value = 안 겹친 정답 수(0 이면 null)
// ─────────────────────────────────────────────────────────────────────────────
export const unique: MinigameDef = {
  key: 'unique',
  info: minigameInfo('unique'),
  buildRounds(seed, ctx) {
    const sets = topicsFor(UNIQUE_ROUNDS, seed, ctx, 'unique');
    if (!sets) return null;
    return sets.map((s, i) => ({
      itemKey: `topic:${s.topic}`,
      params: { topic: s.topic, nameKo: s.nameKo, ...(s.scope ? { scope: s.scope } : {}) },
      secret: { matcher: s.matcher, items: s.items.map((x) => ({ id: x.id, label: x.label })), ambiguous: s.ambiguous } as unknown as Record<string, unknown>,
      playMs: UNIQUE_PLAY_MS,
      readyMs: 1_500,
      resultMs: UNIQUE_REVEAL_MS,
      seed: seed + i,
    }));
  },
  countProvisional: true,
  parseInput(raw, spec, ctx) {
    const text = textOf(raw);
    if (text === null) return null;
    const ex = ctx.prev?.extra ?? {};
    const found = [...((ex.found as string[] | undefined) ?? [])];
    const wrong = [...((ex.wrong as string[] | undefined) ?? [])];
    const texts = [...((ex.texts as string[] | undefined) ?? [])];
    const tries = Number(ex.tries ?? 0) + 1;
    if (tries > MANY_MAX_TRIES) return null;
    const sec = secretOf(spec);
    const id = matchTopic(sec.matcher, text);
    const label = id ? (sec.items.find((x) => x.id === id)?.label ?? text) : null;
    let feedback: Record<string, unknown>;
    if (id && found.includes(id)) feedback = { result: 'dup', label, text, count: found.length };
    else if (id) {
      found.push(id);
      texts.push(text);
      feedback = { result: 'ok', label, text, id, count: found.length };
    } else {
      const n = normalizeAnswer(text);
      const again = wrong.some((w) => normalizeAnswer(w) === n);
      if (!again && wrong.length < MANY_WRONG_KEEP) {
        wrong.push(text);
        texts.push(text);
      }
      const hint = ambiguousHint(sec.ambiguous, text);
      feedback = { result: again ? 'dupWrong' : 'wrong', text, count: found.length, ...(hint ? { hint } : {}) };
    }
    const labels = Object.fromEntries(found.map((x) => [x, sec.items.find((it) => it.id === x)?.label ?? x]));
    return {
      input: { texts },
      value: null,
      error: null,
      elapsedMs: num(objOf(raw)?.elapsedMs),
      submitted: texts.length > 0,
      extra: { found, wrong, texts, labels, tries },
      provisional: true,
      feedback,
    };
  },
  finalizeRound(spec, subs) {
    const sec = secretOf(spec);
    const found = new Map([...subs.entries()].map(([a, s]) => [a, (s.extra?.found as string[] | undefined) ?? []] as const));
    const r = uniqueCount(found);
    const labelOf = new Map(sec.items.map((x) => [x.id, x.label]));
    const values = new Map<string, { value: number | null; extra?: Record<string, unknown> }>();
    for (const [a, v] of r) values.set(a, { value: v.only.length > 0 ? v.only.length : null, extra: { only: v.only, dup: v.dup } });
    const shown = new Set([...found.values()].flat());
    return { values, reveal: { nameKo: spec.params.nameKo, labels: Object.fromEntries([...shown].map((id) => [id, labelOf.get(id) ?? id])) } };
  },
};
