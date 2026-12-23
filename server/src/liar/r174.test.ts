// ★★★ R174 — 라이어 뽑기 = 그 판 참가자 전원 중 같은 확률(찬종 12-23 "무조건 계속 랜덤이야") · 도중 입장 = 지금 판만 구경
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LIAR } from '@quiz/shared';

vi.mock('../rooms/systemChat.js', () => ({ broadcastSystem: () => undefined }));
vi.mock('../rooms/emit.js', () => ({ emitRoomPerPlayer: () => undefined }));
vi.mock('../game/question.js', () => ({ broadcastPlayers: () => undefined, finishGame: (room: any) => { room.finished = true; } }));
vi.mock('../db/liar.js', () => ({ insertLiarRound: vi.fn(async () => undefined), recordLiarExperience: vi.fn(async () => undefined) }));

const { makeTopicSet } = await vi.importActual<typeof import('../db/topics.js')>('../db/topics.js');
const eng = await import('./engine.js');
const ROUNDS = 3000;
const SET = makeTopicSet({ topic: 'food', nameKo: '음식', kind: 'open', liar: true }, Array.from({ length: 20 }, (_, i) => ({ id: `f${i}`, name: `낱말${String.fromCharCode(0xac00 + i * 37)}${i}`, liar: true, fool: ['딴말'] })) as any);
const cur = (r: any) => r.game.liar.cur;
function begin(n: number, mode = 'basic') {
  const players = new Map<string, any>();
  for (let i = 0; i < n; i += 1) players.set(`p${i}`, { accountId: `p${i}`, nickname: `p${i}`, connected: true, score: 0, joinOrder: i });
  const r: any = { id: 'R', state: 'LIAR', players, settings: { liarMode: mode, minigameRounds: ROUNDS }, game: { gameId: '1', liar: null } };
  expect(eng.startLiarGame(r, { sets: [SET], loadedAt: 0 } as any, new Map())).toBe(true);
  return r;
}
/** 엔진의 판 시작 길 그대로 다음 판을 연다(공개 단계를 끝낸다) */
function nextRound(r: any) {
  r.game.liar.usedItems.clear();
  r.game.liar.done += 1;
  cur(r).phase = 'reveal';
  cur(r).phaseEndsAt = Date.now();
  eng.checkLiar(r, Date.now() + 1);
}
const spread = (counts: Map<string, number>, n: number, total: number) => {
  // 고른 분포에서 6 표준편차 안(거짓 실패 1억 번에 한 번 꼴)
  const p = 1 / n;
  const tol = 6 * Math.sqrt(total * p * (1 - p));
  for (const v of counts.values()) expect(Math.abs(v - total * p)).toBeLessThan(tol);
  expect(counts.size).toBe(n);
};

describe('R174 라이어 뽑기 = 완전 무작위', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(1_700_000_000_000); });

  it('5명 5만 번 — 고르게', () => {
    const ps = ['a', 'b', 'c', 'd', 'e'];
    const c = new Map<string, number>();
    for (let i = 0; i < 50_000; i += 1) { const l = eng.pickLiar(ps); c.set(l, (c.get(l) ?? 0) + 1); }
    spread(c, 5, 50_000);
  });

  for (const mode of ['basic', 'fool']) {
    it(`한 게임 안에서도(${mode}) 고르고 · 앞 판 라이어가 또 될 확률이 남들과 같다`, () => {
      const r = begin(4, mode);
      const c = new Map<string, number>();
      let again = 0, last = '', n = 0;
      for (; n < ROUNDS - 1; n += 1) {
        const l = cur(r).liar;
        expect(cur(r).mode).toBe(mode);
        c.set(l, (c.get(l) ?? 0) + 1);
        if (l === last) again += 1;
        last = l;
        nextRound(r);
      }
      expect(r.finished).toBeUndefined();
      spread(c, 4, n);
      expect(Math.abs(again - n / 4)).toBeLessThan(6 * Math.sqrt(n * 0.25 * 0.75));
    });
  }

  it('도중 입장자는 지금 판 구경 · 다음 판 참가 · 다음 판 라이어로 정해지지 않는다(다른 사람과 같은 확률)', () => {
    let hit = 0;
    const N = 2000;
    for (let i = 0; i < N; i += 1) {
      const r = begin(3);
      r.players.set('x', { accountId: 'x', nickname: 'x', connected: true, score: 0, joinOrder: 9 });
      expect(eng.liarView(r, 'x')!.spectating).toBe(true);
      nextRound(r);
      expect(eng.liarView(r, 'x')!.spectating).toBe(false);
      if (cur(r).liar === 'x') hit += 1;
    }
    expect(Math.abs(hit - N / 4)).toBeLessThan(6 * Math.sqrt(N * 0.25 * 0.75));
  });

  it('구경 중인 사람이 내면 spectator(본인에게 안내) · 참가자의 잘못된 표는 그대로 bad', () => {
    const r = begin(3);
    r.players.set('x', { accountId: 'x', nickname: 'x', connected: true, score: 0, joinOrder: 9 });
    vi.setSystemTime(Date.now() + LIAR.ASSIGN_MS + 1);
    cur(r).phase = 'discuss';
    expect(eng.liarDiscussEnd(r, 'x')).toBe('spectator');
    cur(r).phase = 'vote';
    expect(eng.liarVote(r, 'x', 'p0')).toBe('spectator');
    expect(eng.liarVote(r, 'p0', 'p0')).toBe('bad');
    cur(r).phase = 'final';
    expect(eng.liarFinal(r, 'x', true)).toBe('spectator');
    cur(r).phase = 'appealVote';
    expect(eng.liarAppealVote(r, 'x', true)).toBe('spectator');
  });
});
