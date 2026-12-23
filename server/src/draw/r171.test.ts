// ★★★ R171 — 캐치마인드: 손을 떼지 않고 긋던 선이 최종 그림에 들어간다(찬종 12-23) — 차례 끝 뒤 도착한 마지막 선의 유예(DRAW.TAIL_MS) · 섞임 막기 · 긴 선
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DRAW, drawThumb } from '@quiz/shared';

const sent: { ev: string; p: any }[] = [];
vi.mock('../rooms/systemChat.js', () => ({ broadcastSystem: () => undefined }));
vi.mock('../rooms/emit.js', () => ({ emitRoomPerPlayer: () => undefined, emitRoom: (_r: unknown, ev: string, p: unknown) => void sent.push({ ev, p }) }));
vi.mock('../game/question.js', () => ({ broadcastPlayers: () => undefined, finishGame: () => undefined }));
vi.mock('../db/draw.js', () => ({ insertDrawRound: vi.fn(async () => undefined), recordDrawExperience: vi.fn(async () => undefined), recordDrawKing: vi.fn(async () => undefined) }));

const { makeTopicSet } = await vi.importActual<typeof import('../db/topics.js')>('../db/topics.js');
const eng = await import('./engine.js');
const items = Array.from({ length: 40 }, (_, i) => ({ id: `d${i}`, name: `낱말${String.fromCharCode(0xac00 + i * 37)}${i}`, draw: true }));
const SET = makeTopicSet({ topic: 'thing', nameKo: '사물', kind: 'open', draw: true }, items);

const begin = () => {
  const players = new Map<string, any>();
  for (let i = 0; i < 3; i += 1) players.set(`p${i}`, { accountId: `p${i}`, nickname: `p${i}`, connected: true, score: 0, joinOrder: i });
  const r = { id: 'R', state: 'DRAW', players, settings: { minigameRounds: 4 }, game: { gameId: '9', draw: null } } as any;
  expect(eng.startDrawGame(r, { sets: [SET], loadedAt: 0 } as any, new Map())).toBe(true);
  return r;
};
const cur = (r: any) => r.game.draw.cur;
const pass = (ms: number) => vi.setSystemTime(Date.now() + ms);
const put = (r: any, id: string, pts: number[], x: any = {}) => eng.drawStroke(r, x.who ?? cur(r).drawer, { id, color: '#111111', width: 6, pts, round: x.round === undefined ? cur(r).no : x.round, t0: x.t0 === undefined ? Date.now() : x.t0, rr: x.rr });
const solve = (r: any) => eng.drawChatGate(r, cur(r).participants.find((a: string) => a !== cur(r).drawer), cur(r).keyword);
const ENDS: [string, (r: any) => void][] = [
  ['맞힘', solve],
  ['시간 끝', (r) => { vi.setSystemTime(cur(r).phaseEndsAt); eng.checkDraw(r, Date.now()); }],
  ['포기', (r) => void eng.drawGiveUp(r, cur(r).drawer)],
];

describe('R171 누른 채 긋던 마지막 선', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1_700_000_000_000);
    sent.length = 0;
  });

  it.each(ENDS)('%s — 끝난 뒤 온 남은 점을 받아 서버 그림 · 그림왕 작은 그림 · 전원에게 같이 넣는다', (_n, end) => {
    const r = begin();
    const t0 = Date.now();
    expect(put(r, 'a', [10, 10, 200, 200], { t0 })).toBe('ok');
    pass(300);
    end(r);
    expect(cur(r).phase).toBe('reveal');
    pass(150);
    expect(put(r, 'a', [600, 300, 800, 700], { t0 })).toBe('ok');
    expect(cur(r).strokes).toHaveLength(1);
    expect(cur(r).strokes[0].pts).toEqual([10, 10, 200, 200, 600, 300, 800, 700]);
    expect(r.game.draw.gallery[0].ops).toEqual(drawThumb(cur(r).strokes));
    expect(sent.at(-1)).toMatchObject({ ev: 'draw.stroke', p: { id: 'a', pts: [600, 300, 800, 700] } });
  });

  it('첫 조각이 아직 안 왔던 선(끝나기 전에 시작)도 받는다 · 이어지는 조각도', () => {
    const r = begin();
    pass(1000);
    const t0 = Date.now();
    pass(30);
    solve(r);
    pass(100);
    expect(put(r, 'b', [10, 10], { t0 })).toBe('ok');
    expect(put(r, 'b', [50, 50], { t0 })).toBe('ok');
    expect(cur(r).strokes[0].pts).toEqual([10, 10, 50, 50]);
    expect(r.game.draw.gallery[0].ops).toHaveLength(1);
  });

  it('거절 — 끝난 뒤 시작한 선 · 유예 밖 · 차례 번호 없음 · 다른 차례 번호 · 남의 선 · 마지막이 아닌 선', () => {
    const r = begin();
    const t0 = Date.now();
    put(r, 'a', [10, 10], { t0 });
    put(r, 'b', [20, 20], { t0 });
    solve(r);
    const before = JSON.stringify(cur(r).strokes);
    pass(DRAW.TAIL_SLACK_MS + 1);
    expect(put(r, 'c', [1, 1])).toBe('not_now');
    expect(put(r, 'b', [1, 1], { t0, round: null })).toBe('not_now');
    expect(put(r, 'b', [1, 1], { t0: null })).toBe('not_now');
    expect(put(r, 'b', [1, 1], { t0, round: 2 })).toBe('not_now');
    expect(put(r, 'b', [1, 1], { t0, who: cur(r).participants.find((a: string) => a !== cur(r).drawer) })).toBe('bad');
    expect(put(r, 'a', [1, 1], { t0 })).toBe('bad');
    pass(DRAW.TAIL_MS);
    expect(put(r, 'b', [1, 1], { t0 })).toBe('not_now');
    expect(JSON.stringify(cur(r).strokes)).toBe(before);
  });

  it('다음 차례 그림에 섞이지 않는다 — 앞 차례 번호의 조각 거절', () => {
    const r = begin();
    const t0 = Date.now();
    put(r, 'a', [10, 10], { t0 });
    solve(r);
    pass(DRAW.REVEAL_MS + 1);
    eng.checkDraw(r, Date.now());
    expect(cur(r).no).toBe(2);
    expect(put(r, 'a', [20, 20], { round: 1, t0 })).toBe('not_now');
    expect(cur(r).strokes).toEqual([]);
  });

  it('되돌린 선의 늦은 조각은 끝난 뒤에도 안 받는다', () => {
    const r = begin();
    const t0 = Date.now();
    put(r, 'a', [10, 10], { t0 });
    expect(eng.drawUndo(r, cur(r).drawer)).toBe('ok');
    solve(r);
    expect(put(r, 'a', [20, 20], { t0 })).toBe('bad');
    expect(cur(r).strokes).toEqual([]);
  });

  it('제시어 변경 — 그 전에 긋기 시작한 선은 새 그림에 안 들어가고 새로 그은 선은 들어간다', () => {
    const r = begin();
    pass(1000);
    const t0 = Date.now();
    put(r, 'a', [10, 10], { t0 });
    pass(100);
    expect(eng.drawReroll(r, cur(r).drawer)).toBe('ok');
    expect(sent.find((x) => x.ev === 'draw.clear')?.p.fresh).toBe(true);
    pass(50);
    expect(put(r, 'a', [20, 20], { t0 })).toBe('bad');
    expect(put(r, 'late', [20, 20], { t0, rr: 0 })).toBe('bad');
    expect(put(r, 'n', [30, 30], { rr: 1 })).toBe('ok');
    expect(cur(r).strokes.map((s: any) => s.id)).toEqual(['n']);
  });

  it('한 선이 2,000점을 넘어도 끝까지 받는다 · 한 차례에 받는 점 상한에서 멈춘다', () => {
    const r = begin();
    const t0 = Date.now();
    const chunk = Array.from({ length: 800 }, (_, i) => i % 1000);
    for (let i = 0; i < DRAW.MAX_POINTS_ROUND / 400; i += 1) expect(put(r, 'a', chunk, { t0 })).toBe('ok');
    expect(cur(r).strokes[0].pts.length / 2).toBe(DRAW.MAX_POINTS_ROUND);
    expect(put(r, 'a', [1, 1], { t0 })).toBe('bad');
  });
});
