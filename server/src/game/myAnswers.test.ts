// ★★★ R172 — 제보 창의 "내가 낸 답" 기억 · 제보 입력 검사
import { describe, expect, it } from 'vitest';
import { REPORT_ANSWERS_MAX, REPORT_ANSWERS_SHOWN, parseReportInput } from '@quiz/shared';
import { answerLike, markSent, noteMyAnswer, rememberedAnswers } from './myAnswers.js';
import { pastTarget } from '../http/reportRoutes.js';

const T = 1_700_000_000_000;

describe('R172 내가 낸 답', () => {
  it('답 같은 글만 — 자음뿐 · 기호뿐 · 40자 넘는 글은 뺀다', () => {
    expect(answerLike('  나이키   조던 ')).toBe('나이키 조던');
    for (const x of ['ㅋㅋㅋ', 'ㅠㅠ ㅠ', '???', '', '   ', '가'.repeat(41)]) expect(answerLike(x)).toBeNull();
    expect(answerLike('가'.repeat(40))).toHaveLength(40);
    expect(answerLike('42')).toBe('42');
  });

  it('새것이 먼저 · 같은 답은 한 번 · 6개까지 · 사람 · 문제 · 같이/혼자가 섞이지 않는다', () => {
    for (const x of ['하나', '둘', '하 나', '셋', '넷', '다섯', '여섯', '일곱']) noteMyAnswer('u1', 'solo', '7', x, T);
    const l = rememberedAnswers('u1', 'solo', '7', T);
    expect(l).toHaveLength(REPORT_ANSWERS_SHOWN);
    expect(l).toEqual(['일곱', '여섯', '다섯', '넷', '셋', '하 나']);
    expect(rememberedAnswers('u1', 'room', '7', T)).toEqual([]);
    expect(rememberedAnswers('u2', 'solo', '7', T)).toEqual([]);
    expect(rememberedAnswers('u1', 'solo', '8', T)).toEqual([]);
  });

  it('12시간이 지나면 잊는다 · 사람마다 문제 200개까지', () => {
    noteMyAnswer('u3', 'room', '1', '답', T);
    expect(rememberedAnswers('u3', 'room', '1', T + 11 * 3600_000)).toEqual(['답']);
    expect(rememberedAnswers('u3', 'room', '1', T + 13 * 3600_000)).toEqual([]);
    for (let i = 0; i < 205; i += 1) noteMyAnswer('u4', 'room', String(i), '답', T + i);
    expect(rememberedAnswers('u4', 'room', '4', T + 300)).toEqual([]);
    expect(rememberedAnswers('u4', 'room', '5', T + 300)).toEqual(['답']);
  });

  it('서버가 본 답과 직접 적은 답을 가른다(띄어쓰기는 같은 답)', () => {
    expect(markSent(['나이키조던', '에어'], ['나이키 조던'])).toEqual([{ t: '나이키조던', sent: true }, { t: '에어', sent: false }]);
  });
});

describe('R172 제보 입력', () => {
  const base = { kind: 'question', screen: 'solo:play', questionId: '7' };
  it('낸 답 — 다듬고 · 겹치면 하나 · 7개까지 · 사유가 저절로 붙는다', () => {
    const r = parseReportInput({ ...base, solo: true, answers: [' 나이키  조던 ', '나이키 조던', 3, '', '가'.repeat(50), ...'abcdefgh'] });
    expect(r.ok && r.value.answers).toEqual(['나이키 조던', '가'.repeat(40), 'a', 'b', 'c', 'd', 'e']);
    expect(r.ok && r.value.answers.length).toBe(REPORT_ANSWERS_MAX);
    expect(r.ok && r.value.reasons).toEqual(['my_answer']);
    expect(r.ok && r.value.solo).toBe(true);
  });
  it('일반 제보에는 낸 답 · 혼자 하기 표시가 붙지 않는다', () => {
    const r = parseReportInput({ kind: 'bug', text: 'x', screen: 'lobby', answers: ['a'], solo: true });
    expect(r.ok && [r.value.answers, r.value.solo]).toEqual([[], false]);
  });
  it('혼자 하기 문제 — 전에 같이 푼 판이 있어도 그 판을 붙이지 않는다', async () => {
    const ctx = { roomId: 'r', gameId: '9', questionId: '7', questionIndex: 3, minigameKey: null, minigameRunId: null, minigameItem: null };
    const find = { gameOfQuestion: async () => '1234', runOfMinigame: async () => null };
    const input = { questionId: '7', minigameKey: null, minigameItem: null, at: new Date().toISOString() };
    expect(await pastTarget(ctx, 'u1', { ...input, solo: true }, find)).toMatchObject({ roomId: null, gameId: null, questionId: '7', questionIndex: 3 });
    expect(await pastTarget(ctx, 'u1', { ...input, solo: false }, find)).toMatchObject({ gameId: '1234' });
  });
});
