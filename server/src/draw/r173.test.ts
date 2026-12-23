// ★★★ R173 — 그리는 순서(찬종 12-23): 시작할 때 한 번 섞고 끝까지 같은 순서 · 중간에 온 사람은 맨 끝(이번 바퀴 끝에 바로) · 한 바퀴에 같은 계정 두 번 없음
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DRAW } from '@quiz/shared';

vi.mock('../rooms/systemChat.js', () => ({ broadcastSystem: () => undefined }));
vi.mock('../rooms/emit.js', () => ({ emitRoomPerPlayer: () => undefined, emitRoom: () => undefined }));
vi.mock('../game/question.js', () => ({ broadcastPlayers: () => undefined, finishGame: (room: any) => { room.finished = true; } }));
vi.mock('../db/draw.js', () => ({ insertDrawRound: vi.fn(async () => undefined), recordDrawExperience: vi.fn(async () => undefined), recordDrawKing: vi.fn(async () => undefined) }));

type DrawMember = import('./engine.js').DrawMember;
type DrawTurnState = import('./engine.js').DrawTurnState;
const { makeTopicSet } = await vi.importActual<typeof import('../db/topics.js')>('../db/topics.js');
const eng = await import('./engine.js');

const SET = makeTopicSet({ topic: 'thing', nameKo: '사물', kind: 'open', draw: true }, Array.from({ length: 60 }, (_, i) => ({ id: `d${i}`, name: `낱말${String.fromCharCode(0xac00 + i * 37)}${i}`, draw: true })));

let joins = 0;
const join = (r: any, id: string) => r.players.set(id, { accountId: id, nickname: id, connected: true, score: 0, joinOrder: joins++ });
const leave = (r: any, id: string) => r.players.delete(id);
const link = (r: any, id: string, on: boolean) => { r.players.get(id).connected = on; };
const cur = (r: any) => r.game.draw.cur;
/** 방을 만들고 시작 — order = 섞인 순서(이름은 섞인 뒤에 붙는 것이 아니라 그대로) */
function begin(n: number, rounds = 40) {
  joins = 0;
  const r: any = { id: 'R', state: 'DRAW', players: new Map(), settings: { minigameRounds: rounds }, game: { gameId: '9', draw: null } };
  for (let i = 0; i < n; i += 1) join(r, `p${i}`);
  expect(eng.startDrawGame(r, { sets: [SET], loadedAt: 0 } as any, new Map())).toBe(true);
  return { r, o: r.game.draw.order.map((x: any) => x.id) as string[] };
}
/** 지금 그림을 포기로 끝낸다(정답 알림) */
const end = (r: any) => expect(eng.drawGiveUp(r, cur(r).drawer)).toBe('ok');
const go = (r: any) => { vi.setSystemTime(Date.now() + DRAW.REVEAL_MS + 1); eng.checkDraw(r, Date.now()); };
/** 다음 그림으로 — 알린 다음 차례와 같은지도 본다 */
const next = (r: any): string => { end(r); const told = cur(r).nextDrawer; go(r); expect(cur(r).drawer).toBe(told); return cur(r).drawer; };
const many = (r: any, n: number) => Array.from({ length: n }, () => next(r));

describe('R173 캐치마인드 그리는 순서', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(1_700_000_000_000); });

  it('3바퀴 동안 같은 순서', () => {
    const { r, o } = begin(4);
    expect([cur(r).drawer, ...many(r, 11)]).toEqual([...o, ...o, ...o]);
  });

  it('시작할 때는 고르게 섞는다 — 4명 24가지 순서가 모두 고르게', () => {
    const people = [0, 1, 2, 3].map((i) => ({ accountId: `${i}`, joinOrder: i, connected: true }));
    const seen = new Map<string, number>();
    for (let i = 0; i < 24_000; i += 1) { const k = eng.drawFirstOrder(people).map((x) => x.id).join(''); seen.set(k, (seen.get(k) ?? 0) + 1); }
    expect(seen.size).toBe(24);
    for (const v of seen.values()) { expect(v).toBeGreaterThan(800); expect(v).toBeLessThan(1200); }
  });

  it('중간 입장 = 이번 바퀴 맨 끝에 바로 · 그 뒤로도 맨 끝 · 둘이면 들어온 차례', () => {
    const { r, o } = begin(3);
    join(r, 'x');
    const a = [cur(r).drawer, next(r)];
    join(r, 'y');
    expect([...a, ...many(r, 8)]).toEqual([...o, 'x', 'y', ...o, 'x', 'y']);
  });

  it('바퀴의 마지막 사람이 그리는 중에 들어와도 이번 바퀴에 그린다', () => {
    const { r, o } = begin(3);
    many(r, 2);
    join(r, 'x');
    expect(many(r, 4)).toEqual(['x', ...o]);
  });

  it('바퀴 마지막 정답 알림 사이에 들어오면 알린 사람은 그대로 · 새 바퀴의 맨 끝', () => {
    const { r, o } = begin(3);
    many(r, 2);
    end(r);
    expect(cur(r).nextDrawer).toBe(o[0]);
    join(r, 'x');
    go(r);
    expect([cur(r).drawer, ...many(r, 4)]).toEqual([...o, 'x', o[0]]);
  });

  it('그리고 나갔다 다시 들어옴 = 이 바퀴에는 또 안 그림 · 다음 바퀴부터 맨 끝', () => {
    const { r, o } = begin(4);
    next(r);
    leave(r, o[0]!);
    next(r);
    join(r, o[0]!);
    const nu = [o[1], o[2], o[3], o[0]];
    expect(many(r, 9)).toEqual([o[3], ...nu, ...nu]);
  });

  it('한 그림 안에서 나갔다 바로 다시 들어와도 맨 끝(안 그렸으면 이 바퀴 끝에 그린다)', () => {
    const { r, o } = begin(4);
    leave(r, o[1]!);
    join(r, o[1]!);
    expect(many(r, 7)).toEqual([o[2], o[3], o[1], o[0], o[2], o[3], o[1]]);
  });

  it('나감 = 그 자리만 빠지고 나머지 순서는 그대로', () => {
    const { r, o } = begin(4);
    leave(r, o[2]!);
    expect(many(r, 5)).toEqual([o[1], o[3], o[0], o[1], o[3]]);
  });

  it('재접속 = 제자리 — 차례 전에 돌아오면 그대로 · 차례를 놓치면 다음 바퀴에 제자리', () => {
    const { r, o } = begin(4);
    link(r, o[2]!, false);
    next(r);
    link(r, o[2]!, true);
    expect(next(r)).toBe(o[2]);
    link(r, o[3]!, false);
    expect(next(r)).toBe(o[0]);
    link(r, o[3]!, true);
    expect(many(r, 3)).toEqual([o[1], o[2], o[3]]);
  });

  it('시작할 때 끊겨 있던 사람도 자리가 있다(돌아오면 그 자리)', () => {
    const run = { order: [{ id: 'a', join: 0 }, { id: 'b', join: 1 }, { id: 'c', join: 2 }], lapDone: new Set<string>(), lapMissed: new Set<string>() };
    const m = (b: boolean) => [{ accountId: 'a', joinOrder: 0, connected: true }, { accountId: 'b', joinOrder: 1, connected: b }, { accountId: 'c', joinOrder: 2, connected: true }];
    expect([false, true, true, true].map((b) => eng.drawTurn(run, m(b), true))).toEqual(['a', 'b', 'c', 'a']);
    expect(eng.drawTurn(run, [], true)).toBeNull();
    expect(eng.drawTurn({ ...run, order: [] }, m(true).map((x) => ({ ...x, connected: false })), true)).toBeNull();
  });

  it('그리는 중 나감 → 그 그림은 끝 · 다음 사람으로 · 알린 사람이 나가면 그다음 사람', () => {
    const { r, o } = begin(4);
    leave(r, o[0]!);
    eng.checkDraw(r, Date.now());
    expect(cur(r).phase).toBe('reveal');
    expect(cur(r).nextDrawer).toBe(o[1]);
    leave(r, o[1]!);
    go(r);
    expect(cur(r).drawer).toBe(o[2]);
  });

  it('문제 수가 바퀴 중간에 끝나면 거기서 끝 — 마지막 그림에는 다음 차례가 없다', () => {
    const { r, o } = begin(4, 6);
    expect(many(r, 5)).toEqual([o[1], o[2], o[3], o[0], o[1]]);
    end(r);
    expect(cur(r).nextDrawer).toBeNull();
    go(r);
    expect(r.game.draw.king).not.toBeNull();
    expect(r.game.draw.done).toBe(6);
  });

  it('들고 남 · 끊김이 마구 섞여도(300판) 한 바퀴에 같은 계정 두 번 없음 · 늘 접속한 사람', () => {
    let seed = 173;
    const rnd = (n: number) => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 16) % n; };
    const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
    for (let g = 0; g < 300; g += 1) {
      let jo = 0;
      const mem = new Map<string, DrawMember>();
      for (const id of ids.slice(0, 4)) mem.set(id, { accountId: id, joinOrder: jo++, connected: true });
      const run: DrawTurnState = { order: eng.drawFirstOrder(mem.values(), rnd), lapDone: new Set(), lapMissed: new Set() };
      let lap = new Set<string>();
      for (let t = 0; t < 40; t += 1) {
        const id = ids[rnd(6)]!;
        const p = mem.get(id);
        if (!p) mem.set(id, { accountId: id, joinOrder: jo++, connected: true });
        else if (rnd(2)) p.connected = !p.connected;
        else mem.delete(id);
        if (![...mem.values()].some((x) => x.connected)) { expect(eng.drawTurn(run, mem.values(), true)).toBeNull(); continue; }
        const before = run.lapDone.size;
        const told = eng.drawTurn(run, mem.values(), false);
        if (run.lapDone.size < before) lap = new Set();
        const who = eng.drawTurn(run, mem.values(), true)!;
        expect(who).toBe(told);
        expect(mem.get(who)!.connected).toBe(true);
        expect(lap.has(who)).toBe(false);
        lap.add(who);
        expect(run.order.length).toBe(mem.size);
      }
    }
  });
});
