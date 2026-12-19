// ★★★ R161 3-2 · 덧 1 — 결과 알림(verdict): "{닉} 님은 라이어였습니다 / 시민이었습니다 / 살았습니다" · "라이어를 찾지 못했습니다" · 재투표 또 동점 = "또 동점! …"
//   읽을 시간(VERDICT_MS) 뒤 다음 단계 · 다음 단계 시간은 줄지 않음 · 채팅 시스템 줄 한 번
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LIAR } from '@quiz/shared';

const sys = vi.hoisted(() => ({ lines: [] as string[] }));
vi.mock('../rooms/systemChat.js', () => ({ broadcastSystem: (_room: unknown, text: string) => { sys.lines.push(text); } }));
vi.mock('../rooms/emit.js', () => ({ emitRoomPerPlayer: () => undefined }));
vi.mock('../game/question.js', () => ({ broadcastPlayers: () => undefined, finishGame: (room: any, reason: string, note: string | null) => { room.finished = { reason, note }; room.state = 'RESULT'; } }));
const dbm = vi.hoisted(() => ({ rounds: [] as any[] }));
vi.mock('../db/liar.js', () => ({ insertLiarRound: vi.fn(async (r: any) => { dbm.rounds.push(r); }), recordLiarExperience: vi.fn(async () => undefined) }));

const { makeTopicSet } = await vi.importActual<typeof import('../db/topics.js')>('../db/topics.js');
const eng = await import('./engine.js');

const SET = makeTopicSet({ topic: 'food', nameKo: '음식', kind: 'open', liar: true }, [
  { id: 'f1', name: '떡볶이', liar: true, fool: ['라볶이'] },
  { id: 'f2', name: '돈가스', liar: true, fool: ['치킨까스'] },
  { id: 'f3', name: '김밥', liar: true, fool: ['유부초밥'] },
  { id: 'f4', name: '냉면', liar: true, fool: ['밀면'] },
]);
const STORE = { sets: [SET], loadedAt: 0 };

type Opts = { n?: number; laps?: number; mode?: 'basic' | 'fool'; rounds?: number; liar?: string };
function room(n: number, o: Opts) {
  const players = new Map<string, any>();
  for (let i = 0; i < n; i += 1) players.set(`p${i}`, { accountId: `p${i}`, nickname: `p${i}`, connected: true, score: 0, joinOrder: i });
  return { id: 'R', state: 'LIAR', hostAccountId: 'p0', players, settings: { liarMode: o.mode ?? 'basic', minigameRounds: o.rounds ?? 2, liarLaps: o.laps ?? 1 }, game: { gameId: '1', liar: null } } as any;
}
const cur = (r: any) => r.game.liar.cur;
const step = (r: any, ms: number) => { vi.setSystemTime(Date.now() + ms); eng.checkLiar(r, Date.now()); };
function begin(o: Opts = {}) {
  const r = room(o.n ?? 4, o);
  expect(eng.startLiarGame(r, STORE, new Map())).toBe(true);
  if (o.liar) cur(r).liar = o.liar;
  step(r, LIAR.ASSIGN_MS + 1);
  expect(cur(r).phase).toBe('describe');
  return r;
}
/** 지금 차례 사람이 설명을 낸다 → spotlight → 다음 차례 */
function sayOne(r: any, text = '맛있어요') {
  const a = cur(r).order[cur(r).turn];
  expect(eng.liarChatGate(r, a, `${text}-${a}`)).toEqual({ ok: true, consumed: true });
  expect(cur(r).phase).toBe('spotlight');
  step(r, LIAR.SPOTLIGHT_MS + 1);
}
const sayAll = (r: any) => { const lap = cur(r).lap; while (cur(r).phase === 'describe' && cur(r).lap === lap) sayOne(r); };
/** 투표: 모두 target 을 찍는다(target 본인은 다른 사람을 — 첫 사람 아닌 이) */
function voteAll(r: any, target: string) {
  const ps: string[] = cur(r).participants;
  for (const a of ps) eng.liarVote(r, a, a === target ? ps.find((x) => x !== a)! : target);
}
const finalAll = (r: any, yes: boolean) => { for (const a of cur(r).participants) if (a !== cur(r).accused) eng.liarFinal(r, a, yes); };


describe('R161 3-2 라이어 결과 알림', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    sys.lines.length = 0;
  });
  const toFinal = (r: any, target: string) => {
    sayAll(r);
    step(r, LIAR.DISCUSS_MS + 1);
    voteAll(r, target);
    expect(cur(r).phase).toBe('defense');
    step(r, LIAR.DEFENSE_MS + 1);
    expect(cur(r).phase).toBe('final');
  };
  it('라이어를 죽임 → "… 님은 라이어였습니다" → 맞히기(시간 그대로)', () => {
    const r = begin({ n: 4, liar: 'p3' });
    toFinal(r, 'p3');
    finalAll(r, true);
    expect(cur(r).phase).toBe('verdict');
    expect(cur(r).phaseEndsAt - cur(r).phaseStartedAt).toBe(LIAR.VERDICT_MS);
    expect(sys.lines.at(-1)).toBe('p3 님은 라이어였습니다');
    const v = eng.liarView(r, 'p1')!;
    expect(v.phase).toBe('verdict');
    expect(v.verdict).toEqual({ kind: 'liar', who: 'p3', next: 'guess', from: 'final' });
    expect(eng.liarFinal(r, 'p1', false)).toBe('not_now'); // 늦은 표는 안 받음
    step(r, LIAR.VERDICT_MS + 1);
    expect(cur(r).phase).toBe('guess');
    expect(cur(r).phaseEndsAt - cur(r).phaseStartedAt).toBe(LIAR.GUESS_MS);
    expect(eng.liarView(r, 'p1')!.verdict).toBeNull();
  });
  it('시민을 죽임 → "… 님은 시민이었습니다"', () => {
    const r = begin({ n: 4, liar: 'p3' });
    toFinal(r, 'p1');
    finalAll(r, true);
    expect(cur(r).verdict).toMatchObject({ kind: 'citizen', who: 'p1' });
    expect(sys.lines.at(-1)).toBe('p1 님은 시민이었습니다');
    expect(cur(r).outcome).toBe('escaped');
  });
  it('살림 → "… 님이 살았습니다" → 다시 토론(2번째 투표) · 마지막 바퀴 살림 → "라이어를 찾지 못했습니다" → 맞히기', () => {
    const r = begin({ n: 4, liar: 'p3' });
    toFinal(r, 'p1');
    finalAll(r, false);
    expect(cur(r).verdict).toMatchObject({ kind: 'alive', who: 'p1', next: 'discuss' });
    expect(sys.lines.at(-1)).toBe('p1 님이 살았습니다');
    step(r, LIAR.VERDICT_MS + 1);
    expect([cur(r).phase, cur(r).bout]).toEqual(['discuss', 2]);
    expect(cur(r).phaseEndsAt - cur(r).phaseStartedAt).toBe(LIAR.REDISCUSS_MS);
    for (let b = 2; b <= LIAR.VOTE_BOUTS; b += 1) {
      step(r, LIAR.REDISCUSS_MS + 1);
      voteAll(r, 'p2');
      step(r, LIAR.DEFENSE_MS + 1);
      finalAll(r, false);
      expect(cur(r).verdict).toMatchObject({ kind: 'alive', who: 'p2' });
      step(r, LIAR.VERDICT_MS + 1);
    }
    // 마지막 바퀴: 살림 다음에 "라이어를 찾지 못했습니다"
    expect(cur(r).phase).toBe('verdict');
    expect(cur(r).verdict).toEqual({ kind: 'notfound', who: null, next: 'guess', from: 'final' });
    expect(sys.lines.at(-1)).toBe('라이어를 찾지 못했습니다');
    step(r, LIAR.VERDICT_MS + 1);
    expect([cur(r).phase, cur(r).outcome]).toEqual(['guess', 'notfound']);
  });
  it('재투표도 동점 → "또 동점! 라이어를 찾지 못했습니다" → 맞히기', () => {
    const r = begin({ n: 4, liar: 'p3' });
    sayAll(r);
    step(r, LIAR.DISCUSS_MS + 1);
    step(r, LIAR.VOTE_MS + 1);
    expect(cur(r).phase).toBe('tie');
    step(r, LIAR.TIE_MS + 1);
    step(r, LIAR.REVOTE_MS + 1);
    expect(cur(r).verdict).toEqual({ kind: 'notfound', who: null, next: 'guess', from: 'revote' });
    expect(sys.lines.at(-1)).toBe('또 동점! 라이어를 찾지 못했습니다');
    expect(eng.liarHostVote(r, 'p0')).toBe('not_now');
    step(r, LIAR.VERDICT_MS + 1);
    expect([cur(r).phase, cur(r).outcome]).toEqual(['guess', 'notfound']);
  });
});
