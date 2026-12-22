// =============================================================================
// ★★★ R168 — 정답 판정 한 겹 더 너그럽게(찬종 12-22 "좀 널널하게 복수정답 처리 하자") · 퀴즈(같이 하기 · 혼자 하기) 판정에만
//
//   인정 답을 아무리 늘려도 표기 갈래의 곱하기 꼴은 다 못 채운다("제4의 아웃 · 네 번째 아웃"은 있는데 "제4아웃"이 없음).
//   ★ 제출은 건드리지 않는다 — **인정 답 쪽에서 같은 뜻의 다른 꼴을 더 만들어** 한 집합(answersLoose)으로 두고, 견줌은 지금 flexMatch 그대로.
//     그래서 혼자 하기 지문(soloSure)도 열쇠가 몇 개 늘 뿐이고, 마스킹 · 힌트 · 저장 열쇠(answer_norm)는 그대로다.
//   같은 이름의 **표기 갈래**만이다(docs/27 12-22 밤 "인정 답은 엄밀하게").
//   규칙 셋(전부 실 오답 기록에 나온 꼴 · 실 활성 전 문항으로 잰 충돌 0 — scripts/r168-loose-check.mjs):
//     ① 의     낱말 사이의 '의'가 있거나 없거나 — "제4의 아웃" = "제4아웃" · "요한 찬가" = "요한의 찬가"
//     ② 서수   "제4" = "4번째" = "네 번째" (뒤에 말이 이어질 때)
//     ③ 숫자   숫자와 한글이 섞인 이름의 숫자를 한글로 읽은 꼴 — "무궁화 1호" = "무궁화 일호"
//   ★ 꼬리말 바꾸기(효과 = 현상 · 법칙 = 원칙)는 재 보고 뺐다 — "호손 현상"처럼 아무도 확인하지 않은 이름까지 받게 된다(문항마다 확인해 데이터로).
//   ★ 하지 않는 것: 오타 · 비슷한 소리 · 정답의 일부만 쓴 것(조던 · 트래블) — 인정 답(데이터)이 한다.
// =============================================================================

import { flexCanon } from './answerFlex.js';

export type LooseRule = 'ui' | 'ordinal' | 'number';
export const LOOSE_ENABLED: readonly LooseRule[] = ['ui', 'ordinal', 'number'];

/** 한 정답에서 만드는 꼴의 상한(낱말이 아주 많은 정답이 집합을 키우지 않게) */
const MAX_FORMS = 64;
/** 만든 꼴의 최소 글자 — 짧은 꼴은 다른 말과 겹치기 쉽다 */
const MIN_LEN = 3;

const ORD_NATIVE = ['', '첫', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
const DIGIT = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];

/** 1~9999 를 한글로(1987 → 천구백팔십칠) */
export function readNumber(n: number): string {
  if (!Number.isInteger(n) || n < 1 || n > 9999) return '';
  let out = '';
  const s = String(n);
  for (let i = 0; i < s.length; i += 1) {
    const d = Number(s[i]);
    const unit = ['', '십', '백', '천'][s.length - 1 - i]!;
    if (d === 0) continue;
    out += (d === 1 && unit ? '' : DIGIT[d]!) + unit;
  }
  return out;
}

type Step = (s: string) => string[];

/** ① 낱말 사이 '의' — 낱말 끝 '의'를 빼거나(앞 낱말이 1자 이상 남을 때) · '의'가 없는 낱말 사이에 넣거나 (한 곳씩) */
const uiForms: Step = (s) => {
  const w = s.trim().split(/\s+/);
  const out: string[] = [];
  for (let i = 0; i < w.length - 1; i += 1) {
    const x = w[i]!;
    const y = /[가-힣0-9a-z]의$/i.test(x) ? x.slice(0, -1) : /[가-힣0-9]$/.test(x) ? `${x}의` : null;
    if (y) out.push([...w.slice(0, i), y, ...w.slice(i + 1)].join(' '));
  }
  return out;
};

/** ② 서수 — 제N(의) · N번째 · 네 번째 */
const ordinalForms: Step = (s) => {
  // 앞이 글의 처음이거나 띄어 쓴 자리일 때만("스물다섯 번째"의 "다섯"을 떼어 읽지 않게)
  const m = /^(|.*?\s)(?:제\s?(\d{1,2})(의)?(?=\s)|(\d{1,2})\s?번째|(첫|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\s?번째)\s*(\S.*)$/.exec(s.trim());
  if (!m) return [];
  const n = m[2] ? Number(m[2]) : m[4] ? Number(m[4]) : ORD_NATIVE.indexOf(m[5]!);
  if (n < 1) return [];
  const forms = [`제${n}`, `${n}번째`, ...(ORD_NATIVE[n] ? [`${ORD_NATIVE[n]}번째`] : [])];
  return forms.map((f) => `${m[1]}${f} ${m[6]}`);
};

/** ③ 숫자 읽기 — 한글이 섞인 이름만(수만인 정답은 두지 않는다) · 소수 · 날짜 꼴(4.19)은 뺀다 */
const numberForms: Step = (s) => {
  if (!/[가-힣]/.test(s) || !/\d/.test(s) || /\d[.,·・/:-]\d/.test(s)) return [];
  const t = s.replace(/\d+/g, (d) => (d.startsWith('0') ? d : readNumber(Number(d)) || d));
  return t !== s ? [t] : [];
};

const STEPS: Record<LooseRule, Step> = { ui: uiForms, ordinal: ordinalForms, number: numberForms };

/** 정답 하나의 다른 꼴(원문 꼴) — 규칙을 겹쳐서(서수 → 의 → 숫자) */
export function looseForms(raw: string, enabled: readonly LooseRule[] = LOOSE_ENABLED): string[] {
  let all = new Set<string>([raw.normalize('NFC')]);
  for (const r of ['ordinal', 'ui', 'number'] as const) {
    if (!enabled.includes(r)) continue;
    const next = new Set(all);
    for (const s of all) for (const f of STEPS[r](s)) if (next.size < MAX_FORMS) next.add(f);
    all = next;
  }
  all.delete(raw.normalize('NFC'));
  return [...all];
}

/** 문제 하나의 너그러운 정답 집합(정규화 · 표준형에 이미 있는 것은 뺌) — 문제 시작 때 한 번 */
export function looseAnswerSet(answersRaw: readonly string[], answersNorm: ReadonlySet<string>, answersFlex: ReadonlySet<string>, enabled: readonly LooseRule[] = LOOSE_ENABLED): Set<string> {
  const out = new Set<string>();
  for (const a of answersRaw) {
    for (const f of looseForms(a, enabled)) {
      const c = flexCanon(f);
      if ([...c].length >= MIN_LEN && !answersNorm.has(c) && !answersFlex.has(c)) out.add(c);
    }
  }
  return out;
}
