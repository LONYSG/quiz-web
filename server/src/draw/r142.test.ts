// ★★★ R142 E — 캐치마인드: 초성 뒤 글자 수 힌트 거부(글자 수 먼저면 초성은 됨) · 정답이 든 글 거부 문구 · 게임 중 혼자가 되면 즉시 끝(그림왕 건너뜀)
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DRAW, SHORT_HANDED_NOTE } from '@quiz/shared';

vi.mock('../rooms/systemChat.js', () => ({ broadcastSystem: () => undefined }));
vi.mock('../rooms/emit.js', () => ({ emitRoomPerPlayer: () => undefined, emitRoom: () => undefined }));
vi.mock('../game/question.js', () => ({ broadcastPlayers: () => undefined, finishGame: (room: any, reason: string, note: string | null) => { room.finished = { reason, note }; } }));
vi.mock('../db/draw.js', () => ({ insertDrawRound: vi.fn(async () => undefined), recordDrawExperience: vi.fn(async () => undefined), recordDrawKing: vi.fn(async () => undefined) }));

const { makeTopicSet } = await vi.importActual<typeof import('../db/topics.js')>('../db/topics.js');
const eng = await import('./engine.js');

const items = Array.from({ length: 20 }, (_, i) => ({ id: `d${i}`, name: `낱말${String.fromCharCode(0xac00 + i * 37)}${i}`, draw: true }));
const SET = makeTopicSet({ topic: 'thing', nameKo: '사물', kind: 'open', draw: true }, items);
function room(n: number, rounds = 4) {
  const players = new Map<string, any>();
  for (let i = 0; i < n; i += 1) players.set(`p${i}`, { accountId: `p${i}`, nickname: `p${i}`, connected: true, score: 0, joinOrder: i });
  return { id: 'R', state: 'DRAW', players, settings: { minigameRounds: rounds }, game: { gameId: '9', draw: null } } as any;
}
const cur = (r: any) => r.game.draw.cur;
const begin = (n = 3) => {
  const r = room(n);
  expect(eng.startDrawGame(r, { sets: [SET], loadedAt: 0 } as any, new Map())).toBe(true);
  return r;
};

describe('R142 E 캐치마인드', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1_700_000_000_000);
  });

  it('E2 초성을 공개하면 글자 수는 거부 · 그리는 사람 보기의 남은 힌트에서도 빠짐', () => {
    const r = begin(3);
    const d = cur(r).drawer;
    expect(eng.drawHint(r, d, 'initial')).toBe('ok');
    expect(eng.drawView(r, d)!.hintsLeft).toEqual(['topic']);
    expect(eng.drawHint(r, d, 'length')).toBe('bad');
    expect(cur(r).hints.length).toBeUndefined();
  });

  it('E2 글자 수를 먼저 공개하면 초성은 그대로 된다', () => {
    const r = begin(3);
    const d = cur(r).drawer;
    expect(eng.drawHint(r, d, 'length')).toBe('ok');
    expect(eng.drawView(r, d)!.hintsLeft).toEqual(['initial', 'topic']);
    expect(eng.drawHint(r, d, 'initial')).toBe('ok');
  });

  it('E3 그리는 사람 · 이미 맞힌 사람의 정답이 든 글 = 안내 문구', () => {
    const r = begin(3);
    const c = cur(r);
    expect(eng.drawChatGate(r, c.drawer, `이건 ${c.keyword}`)).toMatchObject({ ok: false, reason: 'keyword', message: '정답이 들어간 말은 보낼 수 없어요' });
  });

  it('E6 방을 나가 혼자가 되면 즉시 끝(그림왕 없음) · 끊기기만 한 사람은 세지 않음', () => {
    const r = begin(3);
    r.players.delete('p1');
    eng.checkDraw(r, Date.now());
    expect(r.finished).toBeUndefined();
    r.players.get('p2').connected = false;
    eng.checkDraw(r, Date.now());
    expect(r.finished).toBeUndefined();
    r.players.delete('p2');
    eng.checkDraw(r, Date.now());
    expect(r.finished?.note).toBe(SHORT_HANDED_NOTE); // 끊긴 사람이 그리던 사람이면 그 그림이 끝나 done 1 → completed
    expect(r.game.draw.king ?? null).toBeNull();
    expect(DRAW.MIN_PLAYERS).toBe(2);
  });
});
