// ★★★ R174 — 노래 도중 입장: 들어온 뒤 고르는 곡부터 그 사람이 들은 곡은 뒤로 · 판 참가자 기록(시작 명단 → 도중 입장 → 최종 순위 차례)
import { describe, expect, it, vi } from 'vitest';
const calls: string[] = [];
let open: (id: string) => void = () => undefined;
vi.mock('../db/minigames.js', () => ({
  insertRun: vi.fn(() => new Promise<string>((r) => { open = r; })),
  insertRunPlayers: vi.fn(async (id: string, ps: any[]) => { calls.push(`players ${id} ${ps.map((p) => p.accountId).join()}`); if (ps[0].accountId === 'bad') throw new Error('일부러'); }),
  finishRun: vi.fn(async (id: string, _r: string, f: any[]) => { calls.push(`finish ${id} ${f.map((x) => `${x.accountId}:${x.rank}`).join()}`); }),
  insertResults: vi.fn(), insertRound: vi.fn(), recordItemExperiences: vi.fn(async () => undefined),
}));
const m = await import('./mode.js');
const flush = async () => { for (let i = 0; i < 30; i += 1) await Promise.resolve(); };
const pool = Array.from({ length: 10 }, (_, i) => ({ id: `song-${i}`, category: 'kr', genre: '발라드', year: 2010, legend: false }) as any);
const run = (): any => ({ pool, used: new Set(), runId: null, rounds: new Map() });

describe('R174 노래 도중 입장', () => {
  it('들어온 뒤 고르는 곡은 도중 입장자까지 모두 안 들어 본 곡 먼저 · 모자라면 들은 사람이 적은 곡', () => {
    const r = run();
    const exp = new Map([['a', new Set(['song|song-0', 'song|song-1'])]]);
    expect(['song-0', 'song-1']).not.toContain(m.pickNextSong(r, ['a'], exp)!.entry.id);
    // x 가 들어온다 — 2~8 을 이미 들었다 → 모두 안 들어 본 곡은 9 하나
    exp.set('x', new Set([0, 2, 3, 4, 5, 6, 7, 8].map((i) => `song|song-${i}`)));
    for (let i = 0; i < 50; i += 1) expect(m.pickNextSong(r, ['a', 'x'], exp)!.entry.id).toBe('song-9');
    r.used.add('song-9');
    // 다음은 한 사람만 들은 곡(둘 다 들은 0 은 맨 뒤)
    for (let i = 0; i < 50; i += 1) expect(m.pickNextSong(r, ['a', 'x'], exp)!.entry.id).not.toBe('song-0');
  });

  it('판 번호를 만드는 중에 들어와도 · 기록이 한 번 실패해도 최종 순위는 맨 뒤에 남는다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const r = run();
    r.opened = m.openSongRun('9', 'R', [{ accountId: 'a', device: null, colorIndex: 0 }]).then((id) => (r.runId = id));
    m.joinSongRun(r, { accountId: 'x', device: 'pc', colorIndex: 1 });
    m.joinSongRun(r, { accountId: 'bad', device: 'pc', colorIndex: 2 });
    m.closeSongRun(r, 'completed', [{ accountId: 'x', rank: 1, total: 3 }, { accountId: 'a', rank: 2, total: 1 }]);
    await flush();
    expect(calls).toEqual([]);
    open('77');
    await flush();
    expect(calls).toEqual(['players 77 a', 'players 77 x', 'players 77 bad', 'finish 77 x:1,a:2']);
  });
});
