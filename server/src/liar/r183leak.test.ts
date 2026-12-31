// ★★★ R183 — 공개 전 정체가 셈으로 새지 않는다: 숨은 라이어만 바꾼 두 판에서 남에게 가는 보기가 같다(한 명이 끊긴 때도)
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../rooms/systemChat.js', () => ({ broadcastSystem: () => undefined }));
vi.mock('../rooms/emit.js', () => ({ emitRoomPerPlayer: () => undefined }));
vi.mock('../game/question.js', () => ({ broadcastPlayers: () => undefined, finishGame: () => undefined }));
vi.mock('../db/liar.js', () => ({ insertLiarRound: vi.fn(async () => undefined), recordLiarExperience: vi.fn(async () => undefined) }));
const { makeTopicSet } = await vi.importActual<typeof import('../db/topics.js')>('../db/topics.js');
const eng = await import('./engine.js');
const SET = makeTopicSet({ topic: 'food', nameKo: '음식', kind: 'open', liar: true }, [{ id: 'f1', name: '떡볶이', liar: true, fool: ['라볶이'] }] as any);

/** 보는 사람 p0 · 끊긴 사람 p1 · 라이어만 다르다 */
function look(liar: string, mode: string, phase: string) {
  const players = new Map<string, any>();
  for (let i = 0; i < 4; i += 1) players.set(`p${i}`, { accountId: `p${i}`, nickname: `p${i}`, connected: true, score: 0, joinOrder: i });
  const r: any = { id: 'R', state: 'LIAR', players, settings: { liarMode: mode, minigameRounds: 2 }, game: { gameId: '1', liar: null } };
  eng.startLiarGame(r, { sets: [SET], loadedAt: 0 } as any, new Map());
  const c = r.game.liar.cur;
  Object.assign(c, { liar, order: ['p0', 'p1', 'p2', 'p3'], phase, accused: ['defense', 'final'].includes(phase) ? 'p2' : null });
  players.get('p1').connected = false;
  return eng.liarView(r, 'p0');
}

describe('R183 공개 전 보기', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(1_700_000_000_000); });
  for (const mode of ['basic', 'fool'])
    for (const phase of ['assign', 'describe', 'spotlight', 'discuss', 'vote', 'tie', 'revote', 'defense', 'final'])
      it(`${mode} · ${phase} — 끊긴 사람이 라이어든 시민이든 같다`, () => expect(look('p1', mode, phase)).toEqual(look('p3', mode, phase)));
  it('이의제기 투표에서는 낼 수 있는 수가 그대로 나온다', () => expect(look('p3', 'basic', 'appealVote')!.appealEligible).toBe(2));
});
