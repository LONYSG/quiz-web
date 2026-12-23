// ★★★ R174 — 캐치마인드 도중 입장(찬종 12-23): 들어온 순간부터 지금 그림을 맞히고 점수도 같다 · 정답 알림 중 입장은 다음 그림부터 · 나간 사람 · 그림왕 투표 수가 어긋나지 않는다
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DRAW } from '@quiz/shared';

vi.mock('../rooms/systemChat.js', () => ({ broadcastSystem: () => undefined }));
vi.mock('../rooms/emit.js', () => ({ emitRoomPerPlayer: () => undefined, emitRoom: () => undefined }));
vi.mock('../game/question.js', () => ({ broadcastPlayers: () => undefined, finishGame: (room: any) => { room.finished = true; } }));
const insertDrawRound = vi.fn(async (_r: any) => undefined);
const recordDrawExperience = vi.fn(async (_a: any, _i: any) => undefined);
vi.mock('../db/draw.js', () => ({ insertDrawRound, recordDrawExperience, recordDrawKing: vi.fn(async () => undefined) }));

const { makeTopicSet } = await vi.importActual<typeof import('../db/topics.js')>('../db/topics.js');
const eng = await import('./engine.js');
const SET = makeTopicSet({ topic: 'thing', nameKo: '사물', kind: 'open', draw: true }, Array.from({ length: 30 }, (_, i) => ({ id: `d${i}`, name: `낱말${String.fromCharCode(0xac00 + i * 37)}${i}`, draw: true })));

let joins = 0;
const join = (r: any, id: string) => { r.players.set(id, { accountId: id, nickname: id, connected: true, score: 0, joinOrder: joins++ }); return eng.drawJoin(r, id); };
const cur = (r: any) => r.game.draw.cur;
function begin(n: number, rounds: number) {
  joins = 0;
  const r: any = { id: 'R', state: 'LOBBY', players: new Map(), settings: { minigameRounds: rounds }, game: { gameId: '9', draw: null } };
  for (let i = 0; i < n; i += 1) join(r, `p${i}`);
  expect(eng.startDrawGame(r, { sets: [SET], loadedAt: 0 } as any, new Map())).toBe(true);
  return r;
}
const go = (r: any) => { vi.setSystemTime(Date.now() + DRAW.REVEAL_MS + 1); eng.checkDraw(r, Date.now()); };

describe('R174 캐치마인드 도중 입장', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(1_700_000_000_000); insertDrawRound.mockClear(); recordDrawExperience.mockClear(); });

  it('그리는 중에 들어온 사람의 정답 = 점수 · 그림 끝 · 기록 · 경험에도 든다', () => {
    const r = begin(3, 4);
    expect(join(r, 'x')).toBe(true);
    expect(eng.drawView(r, 'x')!.spectating).toBe(false);
    expect(eng.drawChatGate(r, 'x', cur(r).keyword)).toEqual({ ok: true, consumed: true });
    expect(cur(r).phase).toBe('reveal');
    expect(cur(r).scores).toEqual({ x: 1 });
    expect(r.players.get('x').score).toBe(1);
    expect(insertDrawRound.mock.calls[0]![0].participants).toContain('x');
    expect(recordDrawExperience.mock.calls[0]![0]).toContain('x');
  });

  it('들어온 사람 화면에 지금까지 그린 선이 다 있다 · 답은 없다', () => {
    const r = begin(2, 4);
    eng.drawStroke(r, cur(r).drawer, { id: 's1', color: '#2b2b2b', width: 8, pts: [1, 2, 3, 4] });
    const before = cur(r).strokes.length;
    join(r, 'x');
    const v = eng.drawView(r, 'x')!;
    expect(v.strokes).toHaveLength(before);
    expect(v.keyword).toBeNull();
  });

  it('두 번 불러도 한 번 · 처음부터 있던 사람 · 방에 없는 사람은 그대로', () => {
    const r = begin(2, 4);
    expect(eng.drawJoin(r, 'p0')).toBe(false);
    expect(eng.drawJoin(r, '없음')).toBe(false);
    join(r, 'x');
    expect(eng.drawJoin(r, 'x')).toBe(false);
    expect(cur(r).participants.filter((a: string) => a === 'x')).toHaveLength(1);
  });

  it('차례 시작 때 끊겨 있던 사람도 돌아오면 바로 맞힌다', () => {
    const r = begin(3, 4);
    const back = [...r.players.keys()].find((a) => a !== cur(r).drawer && a !== cur(r).nextDrawer)!;
    r.players.get(back).connected = false;
    eng.drawGiveUp(r, cur(r).drawer);
    go(r);
    expect(cur(r).participants).not.toContain(back);
    r.players.get(back).connected = true;
    expect(eng.drawJoin(r, back)).toBe(true);
    expect(eng.drawChatGate(r, back, cur(r).keyword)).toEqual({ ok: true, consumed: true });
    expect(r.players.get(back).score).toBe(1);
  });

  it('정답 알림 중에 들어오면 그 그림에는 안 들고 다음 그림부터 저절로 든다', () => {
    const r = begin(3, 4);
    eng.drawGiveUp(r, cur(r).drawer);
    expect(join(r, 'x')).toBe(false);
    expect(cur(r).participants).not.toContain('x');
    go(r);
    expect(cur(r).participants).toContain('x');
  });

  it('도중 입장자가 안 맞혀도 · 나가도 그림은 정상으로 끝나고 그림왕 투표는 남은 사람 수로', () => {
    const r = begin(2, 1);
    join(r, 'x');
    join(r, 'y');
    r.players.delete('y');
    const solver = ['p0', 'p1'].find((a) => a !== cur(r).drawer)!;
    expect(eng.drawChatGate(r, solver, cur(r).keyword)).toEqual({ ok: true, consumed: true });
    go(r);
    const k = r.game.draw.king;
    expect([...k.voters].sort()).toEqual([solver, 'x'].sort()); // 자기 그림뿐인 사람은 고를 것이 없다
    expect(eng.drawKingVote(r, solver, 1)).toBe('ok');
    expect(r.finished).toBeUndefined();
    expect(eng.drawKingVote(r, 'x', 1)).toBe('ok');
    expect(r.finished).toBe(true);
  });
});
