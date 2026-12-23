// ★★★ R176 — 캐치마인드 · 라이어: 도중 입장자의 본 제시어까지 합쳐 "모두 안 본 것 먼저" · 공개 때 본 사람 기록
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../rooms/systemChat.js', () => ({ broadcastSystem: () => undefined }));
vi.mock('../rooms/emit.js', () => ({ emitRoomPerPlayer: () => undefined, emitRoom: () => undefined }));
vi.mock('../game/question.js', () => ({ broadcastPlayers: () => undefined, finishGame: (room: any) => { room.finished = true; } }));
const recordDrawExperience = vi.fn(async (_a: any, _i: any) => undefined);
const recordLiarExperience = vi.fn(async (_a: any, _i: any) => undefined);
const insertLiarRound = vi.fn(async (_r: any) => undefined);
vi.mock('../db/draw.js', () => ({ insertDrawRound: vi.fn(async () => undefined), recordDrawExperience, recordDrawKing: vi.fn(async () => undefined) }));
vi.mock('../db/liar.js', () => ({ insertLiarRound, recordLiarExperience }));

const { makeTopicSet } = await vi.importActual<typeof import('../db/topics.js')>('../db/topics.js');
const draw = await import('./engine.js');
const liar = await import('../liar/engine.js');

const N = 12;
const set = (topic: string) => makeTopicSet({ topic, nameKo: topic, kind: 'open', draw: true, liar: true }, Array.from({ length: N }, (_, i) => ({ id: `${topic}${i}`, name: `${topic}낱말${String.fromCharCode(0xac00 + i * 37)}`, draw: true, liar: true, fool: ['딴말'] })) as any);
const STORE = { sets: [set('a'), set('b')], loadedAt: 0 } as any;
const ALL = ['a', 'b'].flatMap((t) => Array.from({ length: N }, (_, i) => `${t}${i}`));
const seenAllBut = (kind: string, fresh: string[]) => new Set(ALL.filter((id) => !fresh.includes(id)).map((id) => `${kind}|${id}`));
const player = (id: string, n: number) => ({ accountId: id, nickname: id, connected: true, score: 0, joinOrder: n });
function room(kind: 'draw' | 'liar', rounds = 6): any {
  const r: any = { id: 'R', state: 'LOBBY', players: new Map(), settings: { minigameRounds: rounds, liarMode: 'basic' }, game: { gameId: '9', draw: null, liar: null } };
  for (let i = 0; i < 3; i += 1) r.players.set(`p${i}`, player(`p${i}`, i));
  expect(kind === 'draw' ? draw.startDrawGame(r, STORE, new Map()) : liar.startLiarGame(r, STORE, new Map())).toBe(true);
  return r;
}
/** 도중 입장 — socket onMidgameJoin 이 불러온 기록을 판의 목록에 합친 뒤와 같은 상태 */
const enter = (r: any, kind: 'draw' | 'liar', seen: Set<string>) => {
  r.players.set('x', player('x', 9));
  draw.drawJoin(r, 'x');
  r.game[kind].experienced.set('x', seen);
};
const endLiar = (r: any) => { const c = r.game.liar.cur; c.phase = 'guess'; c.phaseEndsAt = Date.now(); liar.checkLiar(r, Date.now()); };
const nextOf = (r: any, kind: 'draw' | 'liar') => { r.game[kind].cur.phaseEndsAt = Date.now(); (kind === 'draw' ? draw.checkDraw : liar.checkLiar)(r, Date.now()); };

describe('R176 도중 입장 뒤 제시어 고르기', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(1_700_000_000_000); vi.clearAllMocks(); });

  // 안 본 것이 한 주제에 몰려 있어도(바로 앞 주제여도) 그것부터 — 여러 번 돌려 우연을 뺀다
  it('캐치 — 다음 그림부터 도중 입장자까지 모두 안 본 것', () => {
    for (let k = 0; k < 40; k += 1) {
      const r = room('draw');
      const first = r.game.draw.cur.itemId;
      const fresh = ALL.filter((id) => id !== first && id.startsWith('a')).slice(0, 3);
      enter(r, 'draw', seenAllBut('draw', fresh));
      expect(r.game.draw.cur.itemId).toBe(first);
      const got: string[] = [];
      for (let i = 0; i < 3; i += 1) { draw.drawGiveUp(r, r.game.draw.cur.drawer); nextOf(r, 'draw'); got.push(r.game.draw.cur.itemId); }
      expect(got.sort()).toEqual([...fresh].sort());
    }
  });

  it('캐치 — 들어온 그림에서 [다른 제시어]를 눌러도 합친 기록으로 고른다', () => {
    for (let k = 0; k < 20; k += 1) {
      const r = room('draw');
      const fresh = ALL.filter((id) => id !== r.game.draw.cur.itemId).slice(0, 1);
      enter(r, 'draw', seenAllBut('draw', fresh));
      expect(draw.drawReroll(r, r.game.draw.cur.drawer)).toBe('ok');
      expect(r.game.draw.cur.itemId).toBe(fresh[0]);
    }
  });

  it('라이어 — 지금 판은 그대로 · 다음 판부터 도중 입장자까지 모두 안 본 것', () => {
    for (let k = 0; k < 40; k += 1) {
      const r = room('liar');
      const first = r.game.liar.cur.itemId;
      const fresh = ALL.filter((id) => id !== first && id.startsWith('b')).slice(0, 3);
      enter(r, 'liar', seenAllBut('liar', fresh));
      expect(r.game.liar.cur.itemId).toBe(first);
      const got: string[] = [];
      for (let i = 0; i < 3; i += 1) { endLiar(r); nextOf(r, 'liar'); got.push(r.game.liar.cur.itemId); }
      expect(got.sort()).toEqual([...fresh].sort());
    }
  });

  it('모두 안 본 것이 없으면 본 사람이 적은 것 · 안 본 것이 양쪽에 있으면 바로 앞 주제는 피한다', () => {
    const ps = ['p', 'q'];
    const exp = new Map([['p', seenAllBut('liar', [])], ['q', seenAllBut('liar', ['b3'])]]);
    expect(liar.pickLiarWord(STORE, ps, exp, 'b', new Set())!.item.id).toBe('b3');
    for (let i = 0; i < 50; i += 1) {
      expect(liar.pickLiarWord(STORE, ps, new Map(), 'a', new Set())!.set.topic).toBe('b');
      expect(draw.pickDrawWord(STORE, ps, new Map(), 'b', new Set())!.set.topic).toBe('a');
    }
    expect(liar.pickLiarWord(STORE, ps, new Map(), null, new Set(ALL))).toBeNull();
    expect(draw.pickDrawWord(STORE, ps, new Map(), null, new Set(ALL))).toBeNull();
  });
});

describe('R176 공개 때 본 제시어', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(1_700_000_000_000); vi.clearAllMocks(); });

  it('라이어 — 구경하던 도중 입장자도 본 것으로 남고 · 판 기록의 참가자에는 안 든다', () => {
    const r = room('liar');
    enter(r, 'liar', new Set());
    const id = r.game.liar.cur.itemId;
    endLiar(r);
    expect(r.game.liar.cur.phase).toBe('reveal');
    expect(recordLiarExperience).toHaveBeenCalledWith(expect.arrayContaining(['p0', 'p1', 'p2', 'x']), id);
    expect(insertLiarRound.mock.calls[0]![0].participants).not.toContain('x');
    expect(r.game.liar.experienced.get('x').has(`liar|${id}`)).toBe(true);
  });

  it('공개 중에 들어온 사람 = 한 번만 기록 · 공개 전에는 기록 없음', () => {
    const d = room('draw');
    draw.drawWitness(d, 'x');
    expect(recordDrawExperience).not.toHaveBeenCalled();
    draw.drawGiveUp(d, d.game.draw.cur.drawer);
    recordDrawExperience.mockClear();
    draw.drawWitness(d, 'x');
    draw.drawWitness(d, 'x');
    draw.drawWitness(d, 'p0');
    expect(recordDrawExperience.mock.calls).toEqual([[['x'], d.game.draw.cur.itemId]]);

    const l = room('liar');
    liar.liarWitness(l, 'x');
    expect(recordLiarExperience).not.toHaveBeenCalled();
    endLiar(l);
    recordLiarExperience.mockClear();
    liar.liarWitness(l, 'x');
    liar.liarWitness(l, 'x');
    expect(recordLiarExperience.mock.calls).toEqual([[['x'], l.game.liar.cur.itemId]]);
  });
});
