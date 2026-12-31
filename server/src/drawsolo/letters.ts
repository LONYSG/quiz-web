// =============================================================================
// ★★★ R181 — 읽은 글자를 어떻게 다루나(시험 화면 letters.mjs · ai.mjs 의 tells 를 옮김)
//   막는 거르개가 아니다 — 글자의 맛/꼼수는 AI 가 판단한다(prompts.ts letters). 여기서 정하는 것은 둘뿐:
//   ① 답을 그대로 썼나(tells — 정답 · 인정 답 · 영어 이름 · 초성과 같을 때만) → 묻지 않고 탈락  ② 숫자 · 기호뿐인가(hasLetters) → 묻지 않고 넘어감
// =============================================================================

/** 숫자 · Zzz · O X · 로마 숫자(시계판 · V 꼴 체크)는 묻지 않는다 — 바꾸려면 여기 상수만 */
export const PASS = { number: true, zzz: true, ox: true, roman: true };
const sign = (t: string): boolean =>
  (PASS.number && /^\p{N}+$/u.test(t)) || (PASS.zzz && /^z+$/i.test(t)) || (PASS.ox && /^[ox0ㅇ]+$/i.test(t)) || (PASS.roman && /^[ivx]+$/i.test(t)) || /^[ㅡㅣl]+$/.test(t);

/** 글자가 읽혔나 → 그러면 둘째 물음. 낱글자 하나뿐이면(H · A · ㅅ) 우연히 닮은 선일 수 있어 AI 가 "글자"라 했을 때만 */
export function hasLetters(read: string, kind: string): boolean {
  const left = (read.normalize('NFC').match(/[\p{L}\p{M}\p{N}]+/gu) ?? []).filter((t) => !sign(t));
  if (!left.length) return false;
  const all = left.join('').replace(/\p{N}/gu, '').toLowerCase();
  const solo = /^[a-zㄱ-ㆎ]+$/.test(all) && new Set(all).size === 1 && left.every((t) => t.replace(/\p{N}/gu, '').length === 1);
  return solo ? kind === '글자' : true;
}

const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const bare = (s: string): string => s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const cho = (w: string): string => [...w].map((c) => { const n = c.charCodeAt(0) - 0xac00; return n >= 0 && n < 11172 ? CHO[Math.floor(n / 588)]! : c; }).join('');

/** 답을 그대로 썼나 — 정답 · 인정 답 · 영어 이름 · (두 글자부터) 초성과 같을 때 */
export function tells(read: string, answers: readonly string[], english: readonly string[]): boolean {
  const r = bare(read);
  if (!r) return false;
  return answers.map(bare).some((w) => r === w || (w.length > 1 && r === cho(w))) || english.some((e) => r === bare(e));
}
