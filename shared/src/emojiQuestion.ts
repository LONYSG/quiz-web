// =============================================================================
// ★★★ R138 K (찬종 12-03 "이모지 퀴즈는 … 일반 문제랑 같은 빈도로 뜨게 하지 말자. 가끔 떠야 재미있는건데" → 20문항에 1개 꼴)
//   이모지 문항을 가르는 곳은 이미 하나 있다 — shared/src/solo.ts isEmojiQuestion(R124 · 질문 속 그림 이모지 묶음 2개 이상 ·
//   12-03 dev 사본: 이 기준 = "이모지가 나타내는" 문항 1,207 과 같다). DB 에 종류 칸이 없어 질문 글 모양으로 가른다.
//   같이 하기 · 공방: 판을 시작할 때 이모지 자리를 정한다(planEmojiSlots) — 기대 비율 5% · 첫 문제 빼고 · 연달아 둘 없음.
//   혼자 하기: R124(찬종 11-28 "이모지 문제는 빼")로 솔로 풀에서 이미 뺐다 — 그대로(R138 보고 ①).
// =============================================================================

/** 기대 비율(20문항에 1개) */
export const EMOJI_QUESTION_RATE = 1 / 20;

/**
 * 판 하나의 이모지 자리(문항 번호 1부터) — 개수 = floor(N/20) + (N mod 20)/20 확률로 하나 더.
 *   자리는 2..N 에서 무작위 · 연달아 두 자리는 없다. rnd = [0, 1).
 */
export function planEmojiSlots(n: number, rnd: () => number = Math.random): Set<number> {
  const out = new Set<number>();
  if (n < 2) return out;
  let count = Math.floor(n / 20) + (rnd() < (n % 20) / 20 ? 1 : 0);
  const cand = Array.from({ length: n - 1 }, (_, i) => i + 2);
  for (let i = cand.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rnd() * (i + 1));
    [cand[i], cand[j]] = [cand[j]!, cand[i]!];
  }
  for (const k of cand) {
    if (count <= 0) break;
    if (out.has(k - 1) || out.has(k + 1)) continue;
    out.add(k);
    count -= 1;
  }
  return out;
}
