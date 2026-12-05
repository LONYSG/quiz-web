// ★★★ R139 2-C — 캐치마인드 규칙(찬종 12-05): 점수 = 맞힌 사람만 +1 · 다른 제시어 언제나(무료 → 3P · 4P …) · 바꾸면 그림 · 힌트 지움 · 시간 그대로 ·
//   차례 = 바퀴마다 무작위(잇따라 그리지 않음 · 중간에 온 사람은 다음 바퀴) · 정답 알림에 다음 차례 · 그림왕 투표(자기 그림 못 고름 · 건너뛰기 · 동률 풀이)
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DRAW, drawKingPick, drawLapOrder, drawRerollCost, drawThumb, drawThumbDecode, drawThumbEncode } from '@quiz/shared';

vi.mock('../rooms/systemChat.js', () => ({ broadcastSystem: () => undefined }));
vi.mock('../rooms/emit.js', () => ({ emitRoomPerPlayer: () => undefined, emitRoom: () => undefined }));
vi.mock('../game/question.js', () => ({ broadcastPlayers: () => undefined, finishGame: (room: any) => { room.finished = true; } }));
const recordDrawKing = vi.fn(async () => undefined);
vi.mock('../db/draw.js', () => ({ insertDrawRound: vi.fn(async () => undefined), recordDrawExperience: vi.fn(async () => undefined), recordDrawKing: (...a: unknown[]) => recordDrawKing(...(a as [])) }));

const { makeTopicSet } = await vi.importActual<typeof import('../db/topics.js')>('../db/topics.js');
const eng = await import('./engine.js');

const items = Array.from({ length: 40 }, (_, i) => ({ id: `d${i}`, name: `낱말${String.fromCharCode(0xac00 + i * 37)}${i}`, draw: true }));
const SET = makeTopicSet({ topic: 'thing', nameKo: '사물', kind: 'open', draw: true }, items);

function room(n: number, rounds = 4) {
  const players = new Map<string, any>();
  for (let i = 0; i < n; i += 1) players.set(`p${i}`, { accountId: `p${i}`, nickname: `p${i}`, connected: true, score: 0, joinOrder: i });
  return { id: 'R', state: 'DRAW', players, settings: { minigameRounds: rounds }, game: { gameId: '9', draw: null } } as any;
}
const cur = (r: any) => r.game.draw.cur;
const run = (r: any) => r.game.draw;
const begin = (n = 4, rounds = 4) => {
  const r = room(n, rounds);
  expect(eng.startDrawGame(r, { sets: [SET], loadedAt: 0 } as any, new Map())).toBe(true);
  return r;
};
const solve = (r: any) => {
  const c = cur(r);
  const who = c.participants.find((a: string) => a !== c.drawer);
  expect(eng.drawChatGate(r, who, c.keyword)).toEqual({ ok: true, consumed: true });
  return who as string;
};
const nextRound = (r: any) => {
  vi.setSystemTime(Date.now() + DRAW.REVEAL_MS + 1);
  eng.checkDraw(r, Date.now());
};
const line = (r: any, id = 's1') => eng.drawStroke(r, cur(r).drawer, { id, color: '#111111', width: 6, pts: [10, 10, 500, 500] });

describe('R139 2-C 캐치마인드 규칙', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1_700_000_000_000);
    recordDrawKing.mockClear();
  });

  it('점수 — 맞힌 사람만 +1 · 그린 사람 0 · 포기 = 아무도 없음', () => {
    const r = begin(3);
    const drawer = cur(r).drawer;
    const who = solve(r);
    expect(cur(r).scores).toEqual({ [who]: 1 });
    expect(r.players.get(who).score).toBe(1);
    expect(r.players.get(drawer).score).toBe(0);
    nextRound(r);
    expect(eng.drawGiveUp(r, cur(r).drawer)).toBe('ok');
    expect(cur(r).scores).toEqual({});
  });

  it('다른 제시어 값 계단 — 무료 · 3 · 4 · 5 · 6 … (횟수 제한 없음 · 차례가 바뀌면 다시 무료)', () => {
    expect([0, 1, 2, 3, 4, 10].map(drawRerollCost)).toEqual([0, 3, 4, 5, 6, 12]);
    const r = begin(3);
    const d = cur(r).drawer;
    const costs: number[] = [];
    for (let i = 0; i < 6; i += 1) {
      costs.push(eng.rerollCostNow(r, d)!);
      expect(eng.drawReroll(r, d)).toBe('ok');
    }
    expect(costs).toEqual([0, 3, 4, 5, 6, 7]);
    expect(eng.rerollCostNow(r, [...r.players.keys()].find((a) => a !== d)!)).toBeNull(); // 그리는 사람만
    solve(r);
    expect(eng.rerollCostNow(r, d)).toBeNull(); // 정답 알림 중에는 못 바꿈
    nextRound(r);
    expect(eng.rerollCostNow(r, cur(r).drawer)).toBe(0);
  });

  it('바꾸면 그림 · 힌트를 지우고(되돌리기로 못 살림 · 늦게 온 옛 선 조각 거부) 남은 시간은 그대로 · 그림이 있어도 바꿈', () => {
    const r = begin(3);
    const d = cur(r).drawer;
    const ends = cur(r).phaseEndsAt;
    vi.setSystemTime(Date.now() + 40_000);
    expect(line(r)).toBe('ok');
    expect(eng.drawHint(r, d, 'initial')).toBe('ok');
    const kw = cur(r).keyword;
    expect(eng.drawReroll(r, d)).toBe('ok');
    expect(cur(r).keyword).not.toBe(kw);
    expect(cur(r).strokes).toEqual([]);
    expect(cur(r).hints).toEqual({});
    expect(cur(r).hist).toEqual([]);
    expect(eng.drawUndo(r, d)).toBe('bad');
    expect(line(r, 's1')).toBe('bad'); // 옛 선 id 의 늦은 조각
    expect(cur(r).phaseEndsAt).toBe(ends);
  });

  it('차례 순서 — 바퀴 안에서는 모두 한 번씩 · 바퀴가 바뀔 때 잇따라 그리지 않음(1,000바퀴)', () => {
    const people = ['a', 'b', 'c', 'd', 'e'];
    let last: string | null = null;
    const firsts = new Map<string, number>();
    for (let lap = 0; lap < 1000; lap += 1) {
      const o = drawLapOrder(people, last, (n) => Math.floor(Math.random() * n));
      expect([...o].sort()).toEqual(people);
      expect(o[0]).not.toBe(last);
      firsts.set(o[0]!, (firsts.get(o[0]!) ?? 0) + 1);
      last = o[o.length - 1]!;
    }
    // 무작위 — 다섯 사람 모두 첫 차례를 여러 번 받는다
    expect(firsts.size).toBe(5);
    for (const v of firsts.values()) expect(v).toBeGreaterThan(100);
    expect(drawLapOrder(['solo'], 'solo', () => 0)).toEqual(['solo']);
  });

  it('엔진 — 한 판 2바퀴(4명 · 8그림): 바퀴마다 모두 한 번 · 잇따라 그리지 않음 · 정답 알림의 다음 차례 = 실제 다음 차례', () => {
    const r = begin(4, 8);
    const drawers: string[] = [];
    for (let i = 0; i < 8; i += 1) {
      drawers.push(cur(r).drawer);
      solve(r);
      const next = cur(r).nextDrawer;
      if (i < 7) {
        expect(next).not.toBeNull();
        nextRound(r);
        expect(cur(r).drawer).toBe(next);
      } else expect(next).toBeNull();
    }
    expect([...drawers.slice(0, 4)].sort()).toEqual(['p0', 'p1', 'p2', 'p3']);
    expect([...drawers.slice(4)].sort()).toEqual(['p0', 'p1', 'p2', 'p3']);
    for (let i = 1; i < 8; i += 1) expect(drawers[i]).not.toBe(drawers[i - 1]);
  });

  it('중간에 들어온 사람 — 이번 바퀴는 맞히기만 · 다음 바퀴부터 그린다', () => {
    const r = begin(3, 8);
    const lap1: string[] = [cur(r).drawer];
    r.players.set('late', { accountId: 'late', nickname: 'late', connected: true, score: 0, joinOrder: 9 });
    for (let i = 0; i < 2; i += 1) {
      solve(r);
      nextRound(r);
      lap1.push(cur(r).drawer);
    }
    expect(lap1).not.toContain('late');
    expect(cur(r).participants).toContain('late'); // 맞히기는 함
    expect(eng.drawChatGate(r, 'late', cur(r).keyword)).toEqual({ ok: true, consumed: true });
    const lap2: string[] = [];
    for (let i = 0; i < 4; i += 1) {
      nextRound(r);
      lap2.push(cur(r).drawer);
      solve(r);
    }
    expect([...lap2].sort()).toEqual(['late', 'p0', 'p1', 'p2']);
  });

  it('그림왕 풀이 — 표 많은 그림 · 동률이면 빨리 맞혀진 그림(못 맞힌 = 가장 느림) · 또 같으면 먼저 그린 그림 · 표 없으면 없음', () => {
    const d = [
      { no: 1, drawer: 'a', solvedMs: 30_000 },
      { no: 2, drawer: 'b', solvedMs: 9_000 },
      { no: 3, drawer: 'c', solvedMs: null },
      { no: 4, drawer: 'd', solvedMs: 9_000 },
    ];
    expect(drawKingPick(d, [1, 1, 2])).toEqual({ no: 1, drawer: 'a', votes: 2 });
    expect(drawKingPick(d, [1, 2])).toEqual({ no: 2, drawer: 'b', votes: 1 });
    expect(drawKingPick(d, [3, 1])).toEqual({ no: 1, drawer: 'a', votes: 1 });
    expect(drawKingPick(d, [4, 2])).toEqual({ no: 2, drawer: 'b', votes: 1 });
    expect(drawKingPick(d, [null, null])).toBeNull();
    expect(drawKingPick(d, [])).toBeNull();
  });

  it('그림왕 투표 — 판 끝에 시작 · 자기 그림 못 고름 · 끝나기 전 바꿈 · 모두 내면 바로 끝 · 기록(표 · 그림왕) · 결과에 그림왕', () => {
    const r = begin(3, 3);
    for (let i = 0; i < 3; i += 1) {
      line(r, `s${i}`);
      solve(r);
      nextRound(r);
    }
    expect(eng.drawView(r, 'p0')!.phase).toBe('king');
    const k = run(r).king;
    expect(k.voters.sort()).toEqual(['p0', 'p1', 'p2']);
    expect(k.thumbs.map((t: any) => t.no)).toEqual([1, 2, 3]);
    const g = run(r).gallery;
    const mine = (a: string) => g.find((x: any) => x.drawer === a)!.no;
    const other = (a: string) => g.find((x: any) => x.drawer !== a)!.no;
    expect(eng.drawKingVote(r, 'p0', mine('p0'))).toBe('bad');
    expect(eng.drawKingVote(r, 'p0', 99)).toBe('bad');
    expect(eng.drawKingVote(r, 'p0', other('p0'))).toBe('ok');
    expect(eng.drawKingVote(r, 'p0', null)).toBe('ok'); // 끝나기 전에는 바꿈(건너뛰기로)
    expect(eng.drawView(r, 'p0')!.king!.myVote).toBeNull();
    expect(eng.drawKingVote(r, 'p0', other('p0'))).toBe('ok');
    expect(eng.drawView(r, 'p0')!.king!.myVote).toBe(other('p0'));
    expect(eng.drawView(r, 'p1')!.king!.canVote).toBe(true);
    expect(eng.drawKingVote(r, 'p1', null)).toBe('ok');
    expect(r.finished).toBeUndefined();
    expect(eng.drawKingVote(r, 'p2', other('p0') === mine('p2') ? null : other('p0'))).toBe('ok');
    expect(r.finished).toBe(true);
    expect(run(r).kingResult).toMatchObject({ round: other('p0'), accountId: g.find((x: any) => x.no === other('p0'))!.drawer });
    expect(recordDrawKing).toHaveBeenCalledTimes(1);
  });

  it('그림왕 투표 — 20초가 지나면 낸 표로 끝 · 표가 없으면 그림왕 없음(기록도 없음)', () => {
    const r = begin(3, 3);
    for (let i = 0; i < 3; i += 1) {
      solve(r);
      nextRound(r);
    }
    expect(run(r).king).not.toBeNull();
    vi.setSystemTime(Date.now() + DRAW.KING_MS + 1);
    eng.checkDraw(r, Date.now());
    expect(r.finished).toBe(true);
    expect(run(r).kingResult).toBeNull();
    expect(recordDrawKing).not.toHaveBeenCalled();
  });

  it('그림 크기 — 작은 그림(drawThumb)으로 20장 보내는 양을 잰다(보고 2-C)', () => {
    // 보통 그림: 선 60개 · 선마다 점 120개(50ms 조각 · 6초쯤) · 흔들리는 손
    const rnd = (() => { let x = 7; return () => ((x = (x * 1103515245 + 12345) % 2 ** 31) / 2 ** 31); })();
    const drawing = (strokes: number, pts: number) =>
      Array.from({ length: strokes }, (_, i) => {
        let x = 200 + rnd() * 600;
        let y = 200 + rnd() * 600;
        const p: number[] = [];
        for (let j = 0; j < pts; j += 1) {
          x = Math.max(0, Math.min(1000, x + (rnd() - 0.5) * 12));
          y = Math.max(0, Math.min(1000, y + (rnd() - 0.5) * 12));
          p.push(Math.round(x), Math.round(y));
        }
        return { id: `s${i}`, color: '#111111', width: 6, pts: p };
      });
    const size = (v: unknown) => Buffer.byteLength(JSON.stringify(v));
    const normal = drawing(60, 120);
    const heavy = drawing(DRAW.MAX_STROKES, DRAW.MAX_POINTS / 2);
    const raw20 = size(Array.from({ length: 20 }, () => normal));
    const thumb20 = size(Array.from({ length: 20 }, () => drawThumb(normal)));
    const rawHeavy = size(heavy);
    const thumbHeavy = size(drawThumb(heavy));
    console.log(`[R139 2-C 그림 크기] 보통 한 장 ${size(normal)}B → ${size(drawThumb(normal))}B · 20장 ${raw20}B → ${thumb20}B · 가장 큰 한 장(선 ${DRAW.MAX_STROKES} × 점 ${DRAW.MAX_POINTS / 2}) ${rawHeavy}B → ${thumbHeavy}B`);
    expect(thumb20).toBeLessThan(raw20 / 2);
    // 모양은 격자 한 칸 안에서 같다: 줄인 점은 모두 원래 점을 줄인 것 가운데 하나
    const t0 = drawThumb(normal)[0]!;
    if (t0.kind === 'fill') throw new Error('선이어야');
    const t = { pts: drawThumbDecode(t0.p) };
    // 글자 ↔ 점 왕복(큰 차이 · 0 · 끝 값)
    for (const pts of [[0, 0, 200, 200, 169, 31, 170, 0], [5, 5, 36, 36, 4, 67]]) expect(drawThumbDecode(drawThumbEncode(pts))).toEqual(pts);
    const k = DRAW.KING_GRID / DRAW.SIZE;
    const orig = new Set<string>();
    for (let i = 0; i < normal[0]!.pts.length; i += 2) orig.add(`${Math.round(normal[0]!.pts[i]! * k)},${Math.round(normal[0]!.pts[i + 1]! * k)}`);
    for (let i = 0; i < t.pts.length; i += 2) expect(orig.has(`${t.pts[i]},${t.pts[i + 1]}`)).toBe(true);
  });
});
