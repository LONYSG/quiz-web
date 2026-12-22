// ★★★ R139 1-A — 혼자 하기 포기: 시간 초과 길 그대로(목숨 −1 · 틀린 문제 목록 · solo_answers end = 'timeout') · 화면 글만 giveup
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PoolQuestion } from '../db/questionPool.js';

const sent: { event: string; payload: any }[] = [];
const answers: any[] = [];
let finished: any = null;

const Q = (i: number, grade: number): PoolQuestion => ({
  id: String(1000 + i),
  text: `문제 ${i}`,
  categoryName: '상식',
  displayAnswer: `정답${i}`,
  hintAnswer: null,
  generalHint: null,
  explanation: '해설',
  answersNorm: [`정답${i}`],
  answersRaw: [`정답${i}`],
  grade,
  worth: 2,
});
const byGrade = new Map<number, PoolQuestion[]>([1, 2, 3, 4, 5].map((g) => [g, Array.from({ length: 20 }, (_, i) => Q(g * 100 + i, g))]));

vi.mock('../db/questionPool.js', () => ({ loadSoloPool: vi.fn(async () => byGrade) }));
vi.mock('../rooms/emit.js', () => ({ ioServer: () => ({ to: () => ({ emit: (event: string, payload: unknown) => sent.push({ event, payload }) }) }) }));
vi.mock('../rooms/registry.js', () => ({ deviceOf: () => 'pc' }));
vi.mock('./belts.js', () => ({ setBelt: () => undefined }));
vi.mock('../db/points.js', () => ({ setSpendAmount: vi.fn(async () => undefined), setSpendRef: vi.fn(async () => undefined), spendPoints: vi.fn(async () => ({ ok: true, spendId: 's' })) }));
vi.mock('../db/videos.js', () => ({ airedVideoOf: () => null, videoRevealView: () => null }));
vi.mock('./db.js', () => ({
  insertSoloRun: vi.fn(async () => 'run1'),
  insertSoloAnswer: vi.fn(async (row: unknown) => void answers.push(row)),
  finishSoloRun: vi.fn(async (a: any) => {
    finished = a;
    return { best: a.correct, bestBefore: 0, beltBefore: null, beltAfter: null, points: 0, soloPoints: 0, videoPoints: 0 };
  }),
  readSoloMe: vi.fn(async () => null),
  recentSoloQuestionIds: vi.fn(async () => new Set<string>()),

  savePausedRun: vi.fn(async () => undefined),
  clearPausedRun: vi.fn(async () => undefined),
  readPausedRun: vi.fn(async () => null),
}));

const last = (event: string) => [...sent].reverse().find((e) => e.event === event)?.payload;

describe('R139 1-A 혼자 하기 포기', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    sent.length = 0;
    answers.length = 0;
    finished = null;
  });
  afterEach(async () => {
    const { stopAllSolo } = await import('./engine.js');
    stopAllSolo();
    vi.useRealTimers();
  });

  async function begin(acc: string) {
    const eng = await import('./engine.js');
    const sock = { id: `sock-${acc}`, emit: (event: string, payload: unknown) => sent.push({ event, payload }) } as any;
    const fail = await eng.startSolo(sock, acc, null);
    expect(fail).toBeNull();
    await vi.advanceTimersByTimeAsync(4000); // 시작 카운트다운 → 첫 문제
    return eng;
  }

  it('포기 = 시간 초과 길: 목숨 −1 · 정답 + 해설 · end timeout · giveup 표시 · 틀린 문제 목록', async () => {
    const eng = await begin('a1');
    const q = last('solo.question');
    expect(q.n).toBe(1);
    expect(eng.soloGiveup('a1', 1)).toBe('ok');
    const r = last('solo.result');
    expect(r).toMatchObject({ n: 1, ok: false, end: 'timeout', giveup: true, lives: 2, answer: q ? expect.any(String) : '' });
    expect(r.nextAt).not.toBeNull();
    await vi.advanceTimersByTimeAsync(0); // ★ R168 — 답 줄은 판마다 한 줄로 서서 쓴다
    expect(answers.at(-1)).toMatchObject({ n: 1, end: 'timeout', correct: false });
    // 같은 문제 두 번 · 다른 n 은 버린다
    expect(eng.soloGiveup('a1', 1)).toBe('bad');
    expect(eng.soloGiveup('a1', 2)).toBe('bad');
  });

  it('목숨 3 → 2 → 1 → 판 끝(마지막 목숨에서도 같은 길) · flags.giveups = 3 · 틀린 문제 셋', async () => {
    const eng = await begin('a2');
    for (let i = 1; i <= 3; i += 1) {
      const q = last('solo.question');
      expect(q.n).toBe(i);
      expect(eng.soloGiveup('a2', q.n)).toBe('ok');
      expect(last('solo.result').lives).toBe(3 - i);
      if (i < 3) await vi.advanceTimersByTimeAsync(20_000); // 해설 + 점 셋 → 다음 문제
    }
    expect(last('solo.result').nextAt).toBeNull();
    await vi.advanceTimersByTimeAsync(10);
    const end = last('solo.end');
    expect(end).toMatchObject({ reason: 'lives', correct: 0 });
    expect(end.wrongs).toHaveLength(3);
    expect(end.wrongs.every((w: any) => w.end === 'timeout')).toBe(true);
    expect(finished.flags.giveups).toBe(3);
  });

  it('시간이 끝난 뒤(마감 + 여유)에는 포기가 먹지 않는다 · 넘기기 아이템과 따로(넘기기는 목숨 그대로)', async () => {
    const eng = await begin('a3');
    const q = last('solo.question');
    await vi.advanceTimersByTimeAsync(q.limitMs + 400);
    expect(last('solo.result')).toMatchObject({ n: q.n, end: 'timeout', lives: 2 });
    expect(last('solo.result').giveup).toBeUndefined();
    expect(eng.soloGiveup('a3', q.n)).toBe('bad');
  });
});
