// ★★★ R169 — 서버가 꺼질 때 방 판 순위 남기기 · 맨손 띠 판정 · 저장된 10칸 거르기
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BELT_STARTS, NO_SOLO_ITEMS, beltIsBare, soloRunBare } from '@quiz/shared';

const query = vi.fn(async (_sql: string, _p?: unknown[]) => ({ rows: [] as unknown[], rowCount: 0 }));
vi.mock('../db/pool.js', () => ({ query: (s: string, p?: unknown[]) => query(s, p), getPool: vi.fn(), getDbActiveMs: () => 0, closePool: vi.fn() }));
const { closeGamesForRestart } = await import('./question.js');
const { loadEmojiCatalog, ownedSlotsOnly } = await import('../http/emojiRoutes.js');

const room = (scores: number[], extra: Record<string, unknown> = {}) =>
  ({ id: 'R', result: null, players: new Map(scores.map((s, i) => [`${i + 1}`, { accountId: `${i + 1}`, nickname: `p${i}`, colorIndex: i, score: s, connected: i !== 2 }])), game: { gameId: '77', endedQuestionCount: 4 }, ...extra }) as never;

describe('R169 꺼질 때 도는 방 판', () => {
  beforeEach(() => query.mockClear());
  it('지금 점수로 순위(동점 공동) · 판은 server_restart', async () => {
    expect(closeGamesForRestart([room([2, 5, 2])])).toBe(1);
    await vi.waitFor(() => expect(query).toHaveBeenCalledTimes(2));
    const fin = query.mock.calls.find((c) => /final_score/.test(c[0]))![1]!;
    expect(fin).toEqual(['77', ['2', '1', '3'], [5, 2, 2], [1, 2, 2], [true, true, false]]);
    expect(query.mock.calls.find((c) => /end_reason/.test(c[0]))![1]).toEqual(['77', 'server_restart', 4]);
  });
  it('★ R183 — 라이어의 도담도 그 자리에서 정산한다(도는 문제는 무효)', () => {
    const end = vi.fn();
    closeGamesForRestart([room([2, 5, 2], { game: { gameId: '77', endedQuestionCount: 0, liar: { bot: { alive: true, end } } } })]);
    expect(end).toHaveBeenCalledWith('서버 다시 켜기');
  });
  it('이미 끝난 판 · 판이 없는 방은 건드리지 않는다', () => {
    expect(closeGamesForRestart([room([1], { result: {} }), room([1], { game: null }), room([1], { game: { gameId: null } })])).toBe(0);
    expect(query).not.toHaveBeenCalled();
  });
});

describe('R169 맨손 띠', () => {
  it('쓴 것만 센다(산 것은 아님) · 왕도로 건너뛰면 아니다', () => {
    expect(soloRunBare(NO_SOLO_ITEMS)).toBe(true);
    expect(soloRunBare(null)).toBe(true);
    for (const k of ['hint', 'initial', 'skip'] as const) expect(soloRunBare({ ...NO_SOLO_ITEMS, [k]: 1 })).toBe(false);
    expect(soloRunBare(NO_SOLO_ITEMS, 15)).toBe(false);
  });
  it('지금 칸 이상을 맨손으로 넘겼을 때만 · 띠 없음 · 기록 없음은 아니다', () => {
    expect(beltIsBare(5, 5)).toBe(true);
    expect(beltIsBare(5, 7)).toBe(true);
    expect(beltIsBare(5, 4)).toBe(false);
    expect(beltIsBare(0, 0)).toBe(true);
    expect(beltIsBare(0, null)).toBe(false);
    expect(beltIsBare(null, 3)).toBe(false);
    expect(BELT_STARTS).toHaveLength(25);
  });
});

describe('R169 저장된 10칸 — 갖지 않은 특별은 기본으로', () => {
  const emo = [1, 2, 3].map((id, i) => ({ id, kind: 'standard', code: ['1f44d', '1f602', '1f62e'][i], char: null, name_ko: '', tags: [], category: 'smileys', theme_id: null }));
  beforeEach(async () => {
    query.mockImplementation(async (sql: string) => (/FROM emojis/.test(sql) ? { rows: [...emo, { id: 90, kind: 'custom', code: null, char: null, name_ko: '', tags: [], category: 'special', theme_id: 1 }, { id: 91, kind: 'custom', code: null, char: null, name_ko: '', tags: [], category: 'special', theme_id: 1 }], rowCount: 5 } : { rows: [], rowCount: 0 }));
    await loadEmojiCatalog();
  });
  it('가진 것은 두고 아닌 것만 그 자리 기본값', async () => {
    query.mockImplementation(async () => ({ rows: [{ emoji_id: 91 }], rowCount: 1 }));
    expect(await ownedSlotsOnly('1', [90, 91, 3])).toEqual([1, 91, 3]);
  });
  it('가진 것을 못 읽으면 그대로(멀쩡한 칸을 지우지 않는다)', async () => {
    query.mockImplementation(async () => { throw new Error('끊김'); });
    expect(await ownedSlotsOnly('1', [90, 2])).toEqual([90, 2]);
  });
});
