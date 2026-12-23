// ★★★ R174 — 미니게임 도중 입장: 낸 것은 not_participant(본인 안내 신호) · 그 미니게임 내내 구경 · 점수 안 섞임
import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../rooms/emit.js', () => ({ emitRoomPerPlayer: () => undefined, emitRoom: () => undefined }));
vi.mock('../game/question.js', () => ({ broadcastPlayers: () => undefined, finishGame: () => undefined, beginQuestion: () => true }));
vi.mock('../db/minigames.js', () => ({ insertRun: vi.fn(async () => '1'), insertRunPlayers: vi.fn(async () => undefined), insertRound: vi.fn(async () => undefined), insertResults: vi.fn(async () => undefined), insertRewards: vi.fn(async () => 0), finishRun: vi.fn(async () => undefined), recordItemExperiences: vi.fn(async () => undefined) }));
const eng = await import('./engine.js');

describe('R174 미니게임 도중 입장', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(1_700_000_000_000); });
  it('모든 판에서 구경 · 제출 거절 · 최종 순위에 없음', () => {
    const p = (id: string, joinOrder: number) => ({ accountId: id, nickname: id, colorIndex: joinOrder, connected: true, score: 0, joinOrder });
    const room: any = { id: 'R', state: 'QUESTION_RESOLVED', players: new Map([['a', p('a', 0)], ['b', p('b', 1)]]), settings: { minigameKeys: ['tap'] }, game: null, minigame: null };
    expect(eng.startMinigame(room, 'tap', { afterQuestionIndex: 3 })).toBe(true);
    room.players.set('x', p('x', 2));
    let plays = 0;
    for (let i = 0; i < 60 && room.minigame && room.minigame.phase !== 'final'; i += 1) {
      const run = room.minigame;
      expect(eng.minigameView(room, 'x')!.spectating).toBe(true);
      expect(eng.minigameView(room, 'a')!.spectating).toBe(false);
      if (run.phase === 'play') {
        plays += 1;
        expect(eng.submitMinigame(room, 'x', { token: run.token, roundIndex: run.roundIndex, input: { count: 5 } })).toBe('not_participant');
        expect(run.submissions[run.roundIndex].has('x')).toBe(false);
      }
      vi.setSystemTime(run.phaseEndsAt + 1);
      eng.checkMinigame(room, Date.now());
    }
    expect(plays).toBeGreaterThan(0);
    expect(room.minigame.final.map((f: any) => f.accountId).sort()).toEqual(['a', 'b']);
  });
});
