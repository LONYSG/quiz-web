// ★★★ R168 — 갑자기 죽은 뒤 답 줄로 판을 다시 세기
import { describe, expect, it, vi } from 'vitest';
vi.mock('../db/pool.js', () => ({ query: vi.fn(), getPool: vi.fn() }));
vi.mock('../auth/guest.js', () => ({ grantBeltNow: vi.fn() }));
const { rebuildSoloRun } = await import('./recover.js');

const A = (n: number, end: string, x: Record<string, unknown> = {}) => ({ n, questionId: String(100 + n), end, ms: end === 'correct' ? 3000 : null, items: null, videoId: null, text: `문제${n}`, answer: `답${n}`, explanation: null, ...x });
const run = (x: Record<string, unknown> = {}) => ({ id: '1', accountId: '9', flags: { pays: 1 }, items: null, ...x });

describe('R168 rebuildSoloRun', () => {
  it('190문제 연속 정답(#114) → 목숨 3 · 맞힘 190 · 이어 하기', () => {
    const r = rebuildSoloRun(run(), Array.from({ length: 190 }, (_, i) => A(i + 1, 'correct')), true);
    expect(r).toMatchObject({ kind: 'resume', state: { lives: 3, correct: 190, n: 190, why: 'restart', cur: null, held: null } });
    if (r.kind === 'resume') expect(r.state.usedIds).toHaveLength(190);
  });
  it('목숨 · 넘기기 · 왕도 · 기출 · 남은 아이템 · 틀린 문제', () => {
    const r = rebuildSoloRun(
      run({ flags: { pays: 1, skipped: 15 }, items: { bought: { hint: 2, initial: 1, skip: 1 }, spendId: '7', spent: 17, royal: { from: 15, price: 5 } } }),
      [A(1, 'correct', { items: ['hint'], videoId: 3 }), A(2, 'timeout'), A(3, 'skip', { items: ['skip'] }), A(4, 'away')],
      true,
    );
    expect(r).toMatchObject({ kind: 'resume', state: { lives: 1, correct: 16, n: 4, videoCorrect: 1, items: { left: { hint: 1, initial: 1, skip: 0 }, used: { hint: 1, skip: 1 }, spendId: '7', royal: { from: 15 } } } });
    if (r.kind === 'resume') expect(r.state.wrongs.map((w) => w.n)).toEqual([2, 4]);
  });
  it('답 줄이 없으면(첫 문제 전) 첫 문제부터', () => expect(rebuildSoloRun(run(), [], true)).toMatchObject({ kind: 'resume', state: { lives: 3, correct: 0, n: 0 } }));
  it('목숨을 다 썼으면 끝 — 맞힌 수 그대로 · 이을 수 없으면 server_restart', () => {
    const rows = [A(1, 'correct'), A(2, 'timeout'), A(3, 'timeout'), A(4, 'away')];
    expect(rebuildSoloRun(run(), rows, true)).toEqual({ kind: 'finish', reason: 'lives', correct: 1, asked: 4, skipped: 0, videoCorrect: 0, bare: true });
    expect(rebuildSoloRun(run(), rows.slice(0, 2), false)).toMatchObject({ kind: 'finish', reason: 'server_restart', correct: 1 });
    expect(rebuildSoloRun(run(), [A(1, 'correct'), A(2, 'quit')], true)).toMatchObject({ kind: 'finish', reason: 'quit', correct: 1 });
    // ★★★ R169 — 맨손: 아이템을 쓴 줄이 있거나 왕도로 시작했으면 아니다
    expect(rebuildSoloRun(run(), [A(1, 'correct', { items: ['hint'] }), A(2, 'quit')], true)).toMatchObject({ kind: 'finish', bare: false });
    expect(rebuildSoloRun(run({ flags: { pays: 1, skipped: 15 } }), [A(1, 'quit')], true)).toMatchObject({ kind: 'finish', bare: false });
  });
});
