import { describe, expect, it } from 'vitest';
import { flexAnswerSet, flexMatch } from './answerFlex.js';
import { looseAnswerSet, readNumber } from './answerLoose.js';
import { normalizeAnswer } from './normalize.js';
import { answerTags, makeSoloSure, openSoloSure } from './soloSure.js';

const sets = (answers: string[]) => {
  const norms = new Set(answers.map(normalizeAnswer));
  const flex = flexAnswerSet(answers, norms);
  return { norms, flex, loose: looseAnswerSet(answers, norms, flex) };
};
const judge = (answers: string[], sub: string) => {
  const s = sets(answers);
  return s.norms.has(normalizeAnswer(sub)) || flexMatch(sub, s.norms, new Set([...s.flex, ...s.loose]));
};

describe('R168 너그러운 판정', () => {
  it.each([
    // 실 오답 기록(12-22 까지)에 있던 것
    [['제4의 아웃', '네 번째 아웃'], '제4아웃'],
    [['제4의 아웃'], '4번째 아웃'],
    [['제4의 아웃'], '네번째 아웃'],
    [['항공의 자유'], '항공자유'],
    [['성 요한 찬가', '요한 찬가'], '요한의찬가'],
    [['무궁화 1호'], '무궁화일호'],
  ])('%j ← %s', (a, sub) => expect(judge(a, sub)).toBe(true));

  it.each([
    // 정답의 일부만 · 오타 · 다른 것은 그대로 틀림(데이터가 한다)
    [['에어 조던'], '조던'],
    [['트래블링'], '트래블'],
    [['용원성 생활사', '용원 주기'], '용원성'],
    [['무궁화 1호'], '무궁화 2호'],
    [['제4의 아웃'], '제3의 아웃'],
    [['혈압계'], '혈압기'],
    // 꼬리말을 바꾼 이름은 문항마다 확인해 인정 답으로(코드로 받지 않는다)
    [['호손 효과'], '호손 현상'],
    [['미란다 원칙'], '미란다 법칙'],
    [['4·19 혁명'], '사일구혁명'],
    [['7'], '칠'],
    [['회의'], '회'],
    [['나비 효과'], '나비'],
  ])('%j ✗ %s', (a, sub) => expect(judge(a, sub)).toBe(false));

  it('서수는 낱말 앞에서만 — "스물다섯 번째 밤"에서 "다섯 번째"를 떼지 않는다', () => {
    expect([...sets(['스물다섯 번째 밤']).loose].some((x) => x.includes('5'))).toBe(false);
  });
  it('숫자 읽기', () => {
    expect([1, 10, 11, 105, 386, 1987, 2001].map(readNumber)).toEqual(['일', '십', '십일', '백오', '삼백팔십육', '천구백팔십칠', '이천일']);
    expect(readNumber(0)).toBe('');
  });
  it('혼자 하기 지문도 같은 집합 — 너그러운 답으로 상자가 열린다', () => {
    const s = sets(['제4의 아웃']);
    const sure = makeSoloSure(answerTags(s.norms, new Set([...s.flex, ...s.loose])), { answer: '제4의 아웃', explanation: null }, (n) => new Uint8Array(n).fill(7));
    expect(openSoloSure(sure, '제4아웃')?.answer).toBe('제4의 아웃');
    expect(openSoloSure(sure, '아웃')).toBeNull();
  });
});
