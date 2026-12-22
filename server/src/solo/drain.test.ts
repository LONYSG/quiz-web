// ★★★ R168 — 서버가 꺼질 때: 도는 판을 멈춰 저장 → (새 프로세스) 되살림 → 풀던 그 문제부터
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const sent: { event: string; payload: any }[] = [];
const saved = new Map<string, { at: number; state: any }>();
const answers: any[] = [];
let failFinish = 0;
const finished: any[] = [];
const Q = (i: number, grade: number) => ({ id: String(i), text: `문제 ${i}`, categoryName: '상식', displayAnswer: `정답${i}`, hintAnswer: null, generalHint: '힌트글', explanation: '해설', answersNorm: [`정답${i}`], answersRaw: [`정답${i}`], grade, worth: 2 });
const byGrade = new Map([1, 2, 3, 4, 5].map((g) => [g, Array.from({ length: 20 }, (_, i) => Q(g * 100 + i, g))]));

vi.mock('../db/questionPool.js', () => ({ loadSoloPool: vi.fn(async () => byGrade) }));
vi.mock('../rooms/emit.js', () => ({ ioServer: () => ({ to: () => ({ emit: (event: string, payload: unknown) => sent.push({ event, payload }) }) }) }));
vi.mock('../rooms/registry.js', () => ({ deviceOf: () => 'pc' }));
vi.mock('./belts.js', () => ({ setBelt: () => undefined }));
vi.mock('../db/points.js', () => ({ setSpendAmount: vi.fn(async () => undefined), setSpendRef: vi.fn(async () => undefined), spendPoints: vi.fn(async () => ({ ok: true, spendId: 's' })) }));
vi.mock('../db/videos.js', () => ({ airedVideoOf: () => null, videoRevealView: () => null }));
vi.mock('./db.js', () => ({
  insertSoloRun: vi.fn(async (a: any) => `run-${a.accountId}`),
  insertSoloAnswer: vi.fn(async (row: unknown) => void answers.push(row)),
  finishSoloRun: vi.fn(async (a: any) => {
    if (failFinish > 0) {
      failFinish -= 1;
      throw Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' });
    }
    finished.push(a);
    return { best: a.correct, bestBefore: 0, beltBefore: null, beltAfter: null, points: 0, soloPoints: 0, videoPoints: 0 };
  }),
  readSoloMe: vi.fn(async () => null),
  recentSoloQuestionIds: vi.fn(async () => new Set<string>()),
  savePausedRun: vi.fn(async (id: string, state: any, at: number) => void saved.set(id, { at, state })),
  clearPausedRun: vi.fn(async (id: string) => void saved.delete(id)),
  readPausedRun: vi.fn(async (acc: string) => {
    const s = saved.get(`run-${acc}`);
    return s ? { runId: `run-${acc}`, pausedAt: s.at, state: s.state } : null;
  }),
}));

const last = (event: string) => [...sent].reverse().find((e) => e.event === event)?.payload;
const sock = (acc: string) => ({ id: `sock-${acc}`, emit: (event: string, payload: unknown) => sent.push({ event, payload }) }) as any;

describe('R168 서버 다시 켜기', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    sent.length = answers.length = finished.length = 0;
    saved.clear();
    failFinish = 0;
  });
  afterEach(async () => {
    (await import('./engine.js')).stopAllSolo();
    vi.useRealTimers();
  });
  async function begin(acc: string) {
    const eng = await import('./engine.js');
    expect(await eng.startSolo(sock(acc), acc, null, { hint: 1, initial: 0, skip: 0 })).toBeNull();
    await vi.advanceTimersByTimeAsync(4000);
    return eng;
  }
  async function restart(eng: typeof import('./engine.js')) {
    const p = eng.drainSolo(5000);
    await vi.advanceTimersByTimeAsync(200);
    const r = await p;
    eng.stopAllSolo(); // 새 프로세스 흉내(메모리 비움)
    return r;
  }

  it('문제 푸는 중 → 그 문제부터(같은 번호 · 같은 글 · 온전한 시간 · 연 힌트 · 남은 아이템) · 목숨 · 맞힌 수 그대로', async () => {
    const eng = await begin('b1');
    const q1 = last('solo.question');
    eng.soloAnswer('b1', 1, `정답${q1.text.slice(3)}`);
    eng.soloNext('b1', 1, Date.now(), true);
    const q2 = last('solo.question');
    expect(q2).toMatchObject({ n: 2, correct: 1 });
    expect(eng.soloItem('b1', 2, 'hint')).toBe('ok');
    await vi.advanceTimersByTimeAsync(5000);
    expect(await restart(eng)).toEqual({ held: 1, left: 0 });
    expect(answers).toHaveLength(1); // 풀던 문제는 줄로 남지 않는다
    expect(last('solo.state')).toMatchObject({ question: null, last: null, heldN: 2, pausedWhy: 'restart' });
    sent.length = 0;
    expect(await eng.attachSoloOrPaused(sock('b1'), 'b1')).toBe(true);
    expect(last('solo.state')).toMatchObject({ lives: 3, correct: 1, heldN: 2, pausedWhy: 'restart', question: null });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(last('solo.question')).toBeUndefined(); // 누를 때까지 안 나온다
    expect(eng.soloResume('b1')).toBe(true);
    await vi.advanceTimersByTimeAsync(3100);
    const again = last('solo.question');
    expect(again).toMatchObject({ n: 2, text: q2.text, correct: 1, lives: 3, hint: '힌트글', usedHere: ['hint'], items: { hint: 0 } });
    expect(again.endsAt - Date.now()).toBeGreaterThan(again.limitMs - 500);
    await vi.advanceTimersByTimeAsync(0);
    expect(saved.size).toBe(0);
  });

  it('해설 보는 중 → 그 해설 화면 그대로 멈춤 · 이어 하면 다음 문제', async () => {
    const eng = await begin('b2');
    eng.soloGiveup('b2', 1);
    await restart(eng);
    await eng.attachSoloOrPaused(sock('b2'), 'b2');
    expect(last('solo.state')).toMatchObject({ lives: 2, heldN: null, pausedWhy: 'restart', question: { n: 1 }, last: { n: 1, giveup: true } });
    eng.soloResume('b2');
    await vi.advanceTimersByTimeAsync(3100);
    expect(last('solo.question')).toMatchObject({ n: 2, lives: 2 });
  });

  it('시작 카운트다운 중 → 첫 문제부터 · 꺼지는 중에는 새 판을 안 받는다', async () => {
    const eng = await import('./engine.js');
    await eng.startSolo(sock('b3'), 'b3', null);
    const p = eng.drainSolo(5000);
    expect((await eng.startSolo(sock('zz'), 'zz', null))?.code).toBe('BUSY');
    await vi.advanceTimersByTimeAsync(100);
    await p;
    eng.stopAllSolo();
    await eng.attachSoloOrPaused(sock('b3'), 'b3');
    expect(last('solo.state')).toMatchObject({ heldN: 1, correct: 0, lives: 3 });
    // 되살리는 동안 여러 곳이 같이 물어도 같은 판(옛날엔 둘째가 "판 없음")
    expect(await Promise.all([eng.attachSoloOrPaused(sock('b3'), 'b3'), eng.attachSoloOrPaused(sock('b3'), 'b3')])).toEqual([true, true]);
  });

  it('판이 끝날 때 DB 가 끊겨 있으면 뒤에서 다시 쓴다(기록을 버리지 않는다)', async () => {
    const eng = await begin('b4');
    failFinish = 3;
    eng.soloQuit('b4');
    await vi.advanceTimersByTimeAsync(10);
    expect(last('solo.end')).toBeTruthy();
    expect(finished).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(finished).toHaveLength(1);
  });
});
