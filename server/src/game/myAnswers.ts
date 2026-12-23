// =============================================================================
// ★★★ R172 — "이 문제에 내가 낸 답"(틀린 것) — 제보 창이 고르게 보여 주는 목록(찬종 12-23)
//
//   지난 제보는 "○○라고 냈는데 오답"을 사람이 글로 적었다 → 낸 답을 서버가 기억했다가 그 사람에게만 돌려준다.
//   ★ 메모리에만 둔다(12시간 · 사람마다 문제 200개 · 문제마다 새것 6개). DB 에 남는 것은 제보한 사람이 직접 고른 답뿐 — 채팅 원문은 여전히 남기지 않는다.
//   ★ 판정이 끝난 뒤 부른다(동기 · DB 없음 · 던지지 않는다). 같이 하기의 답 칸은 채팅 칸이라 잡담도 섞인다 → 긴 글 · 자음뿐인 글은 뺀다.
//   ★ 서버를 다시 켜서 비었으면 이미 남는 기록에서: 혼자 하기 solo_answers.wrong_texts · 같이 하기 near_misses(정답에 가까운 것만) — 둘 다 띄어쓰기를 뺀 글.
// =============================================================================

import { REPORT_ANSWER_MAX, REPORT_ANSWERS_SHOWN, normalizeAnswer } from '@quiz/shared';
import { query } from '../db/pool.js';

export type AnswerPlace = 'room' | 'solo';

const KEEP_MS = 12 * 3600_000;
const MAX_QUESTIONS = 200;
const SWEEP_MS = 10 * 60_000;

interface Kept {
  at: number;
  texts: string[];
}
const byAccount = new Map<string, Map<string, Kept>>();
let sweptAt = 0;

const keyOf = (place: AnswerPlace, questionId: string) => `${place}:${questionId}`;

/** 답으로 볼 만한 글인가 — 한 줄로 다듬은 글 · 아니면 null */
export function answerLike(raw: string): string | null {
  const t = raw.normalize('NFC').replace(/\s+/g, ' ').trim();
  if (!t || [...t].length > REPORT_ANSWER_MAX) return null;
  if (!/[\p{L}\p{N}]/u.test(t) || /^[ㄱ-ㅎㅏ-ㅣ\s\p{P}\p{S}]+$/u.test(t)) return null;
  return t;
}

const sameAnswer = (a: string, b: string): boolean => (normalizeAnswer(a) || a) === (normalizeAnswer(b) || b);

export function noteMyAnswer(accountId: string, place: AnswerPlace, questionId: string, raw: string, now = Date.now()): void {
  const t = answerLike(raw);
  if (!t) return;
  if (now - sweptAt > SWEEP_MS) {
    sweptAt = now;
    for (const [acc, qs] of byAccount) {
      for (const [k, v] of qs) if (now - v.at > KEEP_MS) qs.delete(k);
      if (qs.size === 0) byAccount.delete(acc);
    }
  }
  let qs = byAccount.get(accountId);
  if (!qs) byAccount.set(accountId, (qs = new Map()));
  const k = keyOf(place, questionId);
  const old = qs.get(k)?.texts ?? [];
  qs.delete(k); // 새것이 뒤로(오래된 문제부터 지운다)
  qs.set(k, { at: now, texts: [...old.filter((x) => !sameAnswer(x, t)), t].slice(-REPORT_ANSWERS_SHOWN) });
  while (qs.size > MAX_QUESTIONS) qs.delete(qs.keys().next().value!);
}

/** 기억한 답(새것이 먼저) — 없으면 빈 목록 */
export function rememberedAnswers(accountId: string, place: AnswerPlace, questionId: string, now = Date.now()): string[] {
  const v = byAccount.get(accountId)?.get(keyOf(place, questionId));
  return v && now - v.at <= KEEP_MS ? [...v.texts].reverse() : [];
}

/** 이 사람이 이 문제에 낸 틀린 답(새것이 먼저) — 기억에 없으면 남은 기록에서 */
export async function myAnswers(accountId: string, place: AnswerPlace, questionId: string): Promise<string[]> {
  const mem = rememberedAnswers(accountId, place, questionId);
  if (mem.length) return mem;
  const r =
    place === 'solo'
      ? await query<{ t: string[] | null }>(
          `SELECT sa.wrong_texts AS t FROM solo_answers sa JOIN solo_runs sr ON sr.id = sa.run_id
            WHERE sr.account_id = $1 AND sa.question_id = $2 AND sa.shown_at > now() - interval '2 days' ORDER BY sa.shown_at DESC LIMIT 1`,
          [accountId, questionId],
        )
      : await query<{ t: string[] | null }>(
          `SELECT array_agg(normalized ORDER BY id) AS t FROM near_misses WHERE account_id = $1 AND question_id = $2 AND created_at > now() - interval '2 days'`,
          [accountId, questionId],
        );
  const out: string[] = [];
  for (const x of [...(r.rows[0]?.t ?? [])].reverse()) if (answerLike(x) && !out.some((o) => sameAnswer(o, x))) out.push(x);
  return out.slice(0, REPORT_ANSWERS_SHOWN);
}

/** 제보에 담을 꼴 — sent = 서버가 본 답인가(아니면 직접 적은 것) */
export function markSent(picked: readonly string[], known: readonly string[]): { t: string; sent: boolean }[] {
  return picked.map((t) => ({ t, sent: known.some((k) => sameAnswer(k, t)) }));
}
