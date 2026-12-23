// ★★★ R170 — 캐치마인드 제시어 변경(찬종 12-23): 한 차례에 최대 3번 · 무료 → 5P → 10P · 손님은 무료 한 번 · 차례가 바뀌면 다시 3/3 · 같은 표로 두 번 치르지 않음
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DRAW, DRAW_REROLL_STEPS, drawRerollCost, drawRerollMax } from '@quiz/shared';

vi.mock('../rooms/systemChat.js', () => ({ broadcastSystem: () => undefined }));
vi.mock('../rooms/emit.js', () => ({ emitRoomPerPlayer: () => undefined, emitRoom: () => undefined }));
vi.mock('../game/question.js', () => ({ broadcastPlayers: () => undefined, finishGame: () => undefined }));
vi.mock('../db/draw.js', () => ({ insertDrawRound: vi.fn(async () => undefined), recordDrawExperience: vi.fn(async () => undefined), recordDrawKing: vi.fn(async () => undefined) }));

const { makeTopicSet } = await vi.importActual<typeof import('../db/topics.js')>('../db/topics.js');
const eng = await import('./engine.js');
const items = Array.from({ length: 40 }, (_, i) => ({ id: `d${i}`, name: `낱말${String.fromCharCode(0xac00 + i * 37)}${i}`, draw: true }));
const SET = makeTopicSet({ topic: 'thing', nameKo: '사물', kind: 'open', draw: true }, items);

const begin = (guest = false) => {
  const players = new Map<string, any>();
  for (let i = 0; i < 3; i += 1) players.set(`p${i}`, { accountId: `p${i}`, nickname: `p${i}`, connected: true, score: 0, joinOrder: i, isGuest: guest });
  const r = { id: 'R', state: 'DRAW', players, settings: { minigameRounds: 4 }, game: { gameId: '9', draw: null } } as any;
  expect(eng.startDrawGame(r, { sets: [SET], loadedAt: 0 } as any, new Map())).toBe(true);
  return r;
};
const cur = (r: any) => r.game.draw.cur;
const see = (r: any, who = cur(r).drawer) => {
  const v = eng.drawView(r, who)!;
  return [v.rerollLeft, v.rerollMax, v.rerollCost, v.canReroll];
};

describe('R170 제시어 변경 — 최대 3번 · 0 · 5 · 10', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1_700_000_000_000);
  });

  it('값 표 · 설명 한 줄', () => {
    expect([0, 1, 2, 3, 4].map((n) => drawRerollCost(n))).toEqual([0, 5, 10, null, null]);
    expect([0, 1].map((n) => drawRerollCost(n, true))).toEqual([0, null]);
    expect([drawRerollMax(), drawRerollMax(true)]).toEqual([3, 1]);
    expect(DRAW_REROLL_STEPS).toBe('첫 번째 무료 · 두 번째 5P · 세 번째 10P');
  });

  it('3/3 무료 → 2/3 5P → 1/3 10P → 0/3 · 네 번째 거절 · 차례가 바뀌면 다시 3/3', () => {
    const r = begin();
    const d = cur(r).drawer;
    const seen = [see(r)];
    for (let i = 0; i < 3; i += 1) {
      expect(eng.rerollUsedUp(r, d)).toBe(false);
      expect(eng.drawReroll(r, d)).toBe('ok');
      seen.push(see(r));
    }
    expect(seen).toEqual([[3, 3, 0, true], [2, 3, 5, true], [1, 3, 10, true], [0, 3, 0, false]]);
    const kw = cur(r).keyword;
    expect(eng.rerollCostNow(r, d)).toBeNull();
    expect(eng.rerollUsedUp(r, d)).toBe(true);
    expect(eng.drawReroll(r, d)).toBe('bad');
    expect([cur(r).keyword, cur(r).rerolls]).toEqual([kw, 3]);
    // 그리는 사람이 아니면 값 · 횟수가 없다
    const other = [...r.players.keys()].find((a: string) => a !== d)!;
    expect(see(r, other)).toEqual([0, 0, 0, false]);
    expect(eng.rerollUsedUp(r, other)).toBe(false);
    // 다음 차례
    expect(eng.drawGiveUp(r, d)).toBe('ok');
    expect(eng.rerollCostNow(r, d)).toBeNull(); // 정답 알림 중에는 못 바꿈
    expect(eng.rerollUsedUp(r, d)).toBe(false);
    vi.setSystemTime(Date.now() + DRAW.REVEAL_MS + 1);
    eng.checkDraw(r, Date.now());
    expect(cur(r).drawer).not.toBe(d);
    expect(see(r)).toEqual([3, 3, 0, true]);
  });

  it('손님 — 1/1 무료 → 0/1 · 두 번째 거절', () => {
    const r = begin(true);
    const d = cur(r).drawer;
    expect(see(r)).toEqual([1, 1, 0, true]);
    expect(eng.drawReroll(r, d)).toBe('ok');
    expect(see(r)).toEqual([0, 1, 0, false]);
    expect(eng.drawReroll(r, d)).toBe('bad');
  });

  it('같은 표로 두 번 치르지 않는다 — 한 번 바뀌면 앞서 받은 표 · 값은 못 쓴다', () => {
    const r = begin();
    const d = cur(r).drawer;
    eng.drawReroll(r, d);
    const [t1, t2] = [eng.rerollTicket(r), eng.rerollTicket(r)]; // 거의 같이 누른 두 번
    const cost = eng.rerollCostNow(r, d);
    const ok = (t: string | null) => eng.rerollTicket(r) === t && eng.rerollCostNow(r, d) === cost; // socket 의 stillOk 와 같은 식
    expect(ok(t1)).toBe(true);
    eng.drawReroll(r, d);
    expect(ok(t2)).toBe(false);
    expect(cur(r).rerolls).toBe(2);
  });
});
