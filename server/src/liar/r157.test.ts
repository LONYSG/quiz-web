// ★★★ R157 — 라이어 방장 [바로 투표](찬종 12-16 안 1): 방장만 · 설명(describe · spotlight) · 토론(discuss)에서만 → 보통 지목 투표
//   방장/비방장 × 단계 13 · 한/두 바퀴 × 차례 자리 · 3 · 4 · 10명 · 기본형/바보형 · 방장 = 시민/라이어/구경꾼 · 연타 · 겹침 · 한 판 끝까지 · 점수
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LIAR, SHORT_HANDED_NOTE, liarRoundScores, type LiarPhase } from '@quiz/shared';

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

/** 단계 13 가지로 가는 길(한 바퀴 판 · 4명 기본) */
function toPhase(r: any, ph: LiarPhase) {
  const liar = cur(r).liar;
  const other = cur(r).participants.find((a: string) => a !== liar)!;
  if (ph === 'describe') return;
  if (ph === 'spotlight') { eng.liarChatGate(r, cur(r).order[0], '설명'); return; }
  sayAll(r);
  if (ph === 'discuss') return;
  step(r, LIAR.DISCUSS_MS + 1);
  expect(cur(r).phase).toBe('vote');
  if (ph === 'vote') return;
  if (ph === 'tie' || ph === 'revote') {
    // 둘로 나뉜 표 → 동점
    const ps: string[] = cur(r).participants;
    ps.forEach((a, i) => eng.liarVote(r, a, i % 2 ? ps.find((x) => x !== a && x === ps[0]) ?? ps[1]! : ps.find((x) => x !== a && x === ps[1]) ?? ps[0]!));
    if (cur(r).phase !== 'tie') step(r, LIAR.VOTE_MS + 1);
    expect(cur(r).phase).toBe('tie');
    if (ph === 'tie') return;
    step(r, LIAR.TIE_MS + 1);
    expect(cur(r).phase).toBe('revote');
    return;
  }
  voteAll(r, liar);
  expect(cur(r).phase).toBe('defense');
  if (ph === 'defense') return;
  step(r, LIAR.DEFENSE_MS + 1);
  expect(cur(r).phase).toBe('final');
  if (ph === 'final') return;
  finalAll(r, true);
  expect(cur(r).phase).toBe('verdict'); // ★★★ R161 3-2 — 결과 알림
  if (ph === 'verdict') return;
  step(r, LIAR.VERDICT_MS + 1);
  expect(cur(r).phase).toBe('guess');
  if (ph === 'guess') return;
  if (ph === 'reveal') { step(r, LIAR.GUESS_MS + 1); expect(cur(r).phase).toBe('reveal'); return; }
  eng.liarChatGate(r, liar, '틀린답이요');
  expect(cur(r).phase).toBe('appeal');
  if (ph === 'appeal') return;
  expect(eng.liarAppeal(r, liar)).toBe('ok');
  expect(cur(r).phase).toBe('appealVote');
  void other;
}

const PHASES: LiarPhase[] = ['assign', 'describe', 'spotlight', 'discuss', 'vote', 'tie', 'revote', 'defense', 'final', 'verdict', 'guess', 'appeal', 'appealVote', 'reveal'];
const OK_PHASES = new Set<LiarPhase>(['describe', 'spotlight', 'discuss']);

/** 상태 사진(바뀌었는지 견줌 — 시간 값 빼고) */
const snap = (r: any) => {
  const c = cur(r);
  return JSON.stringify({ phase: c.phase, turn: c.turn, lap: c.lap, bout: c.bout, says: c.says, votes: [...c.votes], voteLog: c.voteLog, accused: c.accused, ends: c.phaseEndsAt, spot: c.spot });
};

describe('R157 방장 바로 투표', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1_700_000_000_000);
    sys.lines.length = 0;
    dbm.rounds.length = 0;
  });

  // ── 방장/비방장 × 13 단계 — 받는 것은 describe · spotlight · discuss 뿐
  for (const ph of PHASES) {
    it(`단계 ${ph}: 방장 ${OK_PHASES.has(ph) ? '→ 투표' : '무시'} · 비방장 무시`, () => {
      const r = room(4, {});
      expect(eng.startLiarGame(r, STORE, new Map())).toBe(true);
      if (ph !== 'assign') { step(r, LIAR.ASSIGN_MS + 1); toPhase(r, ph); }
      expect(cur(r).phase).toBe(ph);
      // 비방장(참가자 셋 모두) — 상태 그대로 · 안내 없음
      const before = snap(r);
      for (const a of ['p1', 'p2', 'p3']) expect(eng.liarHostVote(r, a)).toBe('bad');
      expect(eng.liarHostVote(r, 'nobody')).toBe('bad');
      expect(snap(r)).toBe(before);
      expect(sys.lines).not.toContain(eng.HOST_VOTE_NOTE);
      const res = eng.liarHostVote(r, 'p0');
      if (OK_PHASES.has(ph)) {
        expect(res).toBe('ok');
        expect(cur(r).phase).toBe('vote');
        expect(cur(r).votes.size).toBe(0);
        expect(cur(r).phaseEndsAt - Date.now()).toBe(LIAR.VOTE_MS);
        expect(sys.lines.filter((l) => l === eng.HOST_VOTE_NOTE)).toHaveLength(1);
        expect(cur(r).voteLog.at(-1)).toMatchObject({ stage: 'hostVote', from: ph, bout: 1, votes: {}, result: null });
        expect(eng.liarView(r, 'p1')).toMatchObject({ phase: 'vote', turn: null, spot: null, revote: false });
      } else {
        expect(res).toBe('not_now');
        expect(snap(r)).toBe(before);
        expect(sys.lines).not.toContain(eng.HOST_VOTE_NOTE);
      }
    });
  }

  it('방이 LIAR 가 아니면(판 끝 · 대기실) 무시', () => {
    const r = begin();
    r.state = 'RESULT';
    expect(eng.liarHostVote(r, 'p0')).toBe('not_now');
    r.state = 'LIAR';
    r.game.liar = null;
    expect(eng.liarHostVote(r, 'p0')).toBe('not_now');
  });

  // ── 한/두 바퀴 × 차례 자리 × 3 · 4 · 10명 × 기본/바보
  for (const n of [3, 4, 10]) for (const laps of [1, 2]) for (const mode of ['basic', 'fool'] as const) {
    const spots = laps === 1 ? ['첫', '가운데', '마지막'] : ['첫', '가운데', '마지막', '2바퀴 첫', '2바퀴 마지막'];
    for (const where of spots) {
      it(`${n}명 · ${laps}바퀴 · ${mode} · ${where} 차례에서 → 투표 · 남은 차례 빈칸 · 치던 글 없음`, () => {
        const r = begin({ n, laps, mode });
        expect(cur(r).mode).toBe(mode);
        if (where.startsWith('2바퀴')) sayAll(r);
        const idx = where.endsWith('첫') ? 0 : where.endsWith('마지막') ? n - 1 : Math.floor(n / 2);
        for (let i = 0; i < idx; i += 1) sayOne(r);
        expect(cur(r).phase).toBe('describe');
        expect(cur(r).turn).toBe(idx);
        const saysBefore = cur(r).says.length;
        expect(eng.liarHostVote(r, 'p0')).toBe('ok');
        expect(cur(r).phase).toBe('vote');
        // 남은 차례는 설명 줄이 없다(빈칸) — [미제출](missing) 을 넣지 않는다
        expect(cur(r).says).toHaveLength(saysBefore);
        expect(cur(r).says.some((s: any) => s.missing)).toBe(false);
        // 설명 중이던 사람이 이제 보내는 글은 설명이 아니다(보통 채팅)
        const speaker = cur(r).order[idx];
        expect(eng.liarChatGate(r, speaker, '늦은 설명')).toEqual({ ok: true });
        expect(cur(r).says).toHaveLength(saysBefore);
        // 시간이 흘러도 설명 차례로 돌아가지 않는다(투표 → 집계)
        step(r, LIAR.VOTE_MS + 1);
        expect(['tie', 'defense']).toContain(cur(r).phase);
      });
    }
    it(`${n}명 · ${laps}바퀴 · ${mode} · spotlight(설명 직후 창) · 토론에서 → 투표`, () => {
      const r = begin({ n, laps, mode });
      eng.liarChatGate(r, cur(r).order[0], '설명');
      expect(cur(r).phase).toBe('spotlight');
      expect(eng.liarHostVote(r, 'p0')).toBe('ok');
      expect(cur(r).phase).toBe('vote');
      expect(cur(r).spot).toBeNull();
      expect(cur(r).says.filter((s: any) => s.kind === 'say')).toHaveLength(1);
      const r2 = begin({ n, laps, mode });
      for (let l = 0; l < laps; l += 1) sayAll(r2);
      expect(cur(r2).phase).toBe('discuss');
      eng.liarDiscussEnd(r2, 'p1');
      expect(eng.liarHostVote(r2, 'p0')).toBe('ok');
      expect(cur(r2).phase).toBe('vote');
      expect(cur(r2).says.filter((s: any) => s.kind === 'say')).toHaveLength(n * laps);
    });
  }

  // ── 방장 = 시민 / 라이어 / 구경꾼 · 방장이 바뀜
  it('방장이 라이어여도 된다(투표는 전원 · 안내 줄 남음)', () => {
    const r = begin({ liar: 'p0' });
    expect(cur(r).liar).toBe('p0');
    expect(eng.liarHostVote(r, 'p0')).toBe('ok');
    expect(cur(r).phase).toBe('vote');
    expect(sys.lines).toContain(eng.HOST_VOTE_NOTE);
    expect(eng.liarView(r, 'p0')?.voteEligible).toBe(4);
  });
  it('방장이 구경꾼(판에 안 낀 방장)이어도 된다 · 구경꾼은 표를 못 낸다', () => {
    const r = begin();
    r.players.set('s9', { accountId: 's9', nickname: 's9', connected: true, score: 0, joinOrder: 9 });
    r.hostAccountId = 's9';
    expect(cur(r).participants).not.toContain('s9');
    expect(eng.liarHostVote(r, 'p0')).toBe('bad');
    expect(eng.liarHostVote(r, 's9')).toBe('ok');
    expect(cur(r).phase).toBe('vote');
    expect(eng.liarVote(r, 's9', 'p1')).toBe('spectator');
  });
  it('방장이 나가 넘어가면 새 방장만 된다(옛 방장 무시)', () => {
    const r = begin({ n: 5 });
    r.players.delete('p0');
    r.hostAccountId = 'p1';
    eng.checkLiar(r, Date.now());
    expect(eng.liarHostVote(r, 'p0')).toBe('bad');
    expect(cur(r).phase).toBe('describe');
    expect(eng.liarHostVote(r, 'p1')).toBe('ok');
    expect(cur(r).phase).toBe('vote');
  });

  // ── 연타 · 겹침
  it('연타 — 한 번만 넘어간다(안내 한 줄 · 기록 한 줄 · 투표 시간 그대로)', () => {
    const r = begin();
    expect(eng.liarHostVote(r, 'p0')).toBe('ok');
    const ends = cur(r).phaseEndsAt;
    for (let i = 0; i < 5; i += 1) expect(eng.liarHostVote(r, 'p0')).toBe('not_now');
    expect(cur(r).phaseEndsAt).toBe(ends);
    expect(sys.lines.filter((l) => l === eng.HOST_VOTE_NOTE)).toHaveLength(1);
    expect(cur(r).voteLog.filter((v: any) => v.stage === 'hostVote')).toHaveLength(1);
  });
  it('겹침 — 차례 시간이 끝난 같은 순간: 먼저 온 쪽 하나만(단계 한 번)', () => {
    // ① 시간 끝이 먼저(tick) → 다음 차례 describe → 바로 투표는 그 차례에서 한 번
    const r = begin();
    vi.setSystemTime(Date.now() + LIAR.SAY_MS + 1);
    eng.checkLiar(r, Date.now());
    expect(cur(r).phase).toBe('describe');
    expect(cur(r).turn).toBe(1);
    expect(eng.liarHostVote(r, 'p0')).toBe('ok');
    expect(cur(r).phase).toBe('vote');
    eng.checkLiar(r, Date.now());
    expect(cur(r).phase).toBe('vote');
    // ② 바로 투표가 먼저 → 같은 순간 tick 은 투표 시간 안이라 아무것도 안 한다
    const r2 = begin();
    vi.setSystemTime(Date.now() + LIAR.SAY_MS + 1);
    expect(eng.liarHostVote(r2, 'p0')).toBe('ok');
    eng.checkLiar(r2, Date.now());
    expect(cur(r2).phase).toBe('vote');
    expect(cur(r2).says).toHaveLength(0);
  });
  it('겹침 — 마지막 차례 시간 끝(→ 토론)과 같은 순간 · 토론 시간 끝(→ 투표)과 같은 순간', () => {
    const r = begin({ n: 3 });
    sayOne(r); sayOne(r);
    vi.setSystemTime(Date.now() + LIAR.SAY_MS + 1);
    eng.checkLiar(r, Date.now());
    expect(cur(r).phase).toBe('discuss');
    expect(eng.liarHostVote(r, 'p0')).toBe('ok');
    eng.checkLiar(r, Date.now());
    expect(cur(r).phase).toBe('vote');
    expect(cur(r).voteLog.filter((v: any) => v.stage === 'hostVote')).toHaveLength(1);
    // 토론 시간 끝이 먼저 → 이미 vote → 바로 투표 무시
    const r2 = begin({ n: 3 });
    sayAll(r2);
    vi.setSystemTime(Date.now() + LIAR.DISCUSS_MS + 1);
    eng.checkLiar(r2, Date.now());
    expect(cur(r2).phase).toBe('vote');
    const ends = cur(r2).phaseEndsAt;
    expect(eng.liarHostVote(r2, 'p0')).toBe('not_now');
    expect(cur(r2).phaseEndsAt).toBe(ends);
  });
  it('겹침 — 전원 [토론 끝]과 같은 순간(어느 쪽이 먼저든 투표 한 번)', () => {
    const r = begin({ n: 3 });
    sayAll(r);
    for (const a of ['p0', 'p1', 'p2']) eng.liarDiscussEnd(r, a);
    expect(cur(r).phase).toBe('vote');
    const ends = cur(r).phaseEndsAt;
    expect(eng.liarHostVote(r, 'p0')).toBe('not_now');
    expect(cur(r).phaseEndsAt).toBe(ends);
    const r2 = begin({ n: 3 });
    sayAll(r2);
    eng.liarDiscussEnd(r2, 'p1');
    eng.liarDiscussEnd(r2, 'p2');
    expect(eng.liarHostVote(r2, 'p0')).toBe('ok');
    expect(eng.liarDiscussEnd(r2, 'p0')).toBe('not_now');
    expect(cur(r2).phase).toBe('vote');
    expect(cur(r2).votes.size).toBe(0);
  });
  it('겹침 — 사람이 나가 3명 미만(즉시 끝)과 같은 순간', () => {
    const r = begin({ n: 3 });
    r.players.delete('p2');
    eng.checkLiar(r, Date.now());
    expect(r.finished).toEqual({ reason: 'no_questions', note: SHORT_HANDED_NOTE });
    expect(eng.liarHostVote(r, 'p0')).toBe('not_now');
    // 바로 투표가 먼저 → 그다음 나감 → 끝(투표 단계에서도 같은 규칙)
    const r2 = begin({ n: 3 });
    expect(eng.liarHostVote(r2, 'p0')).toBe('ok');
    r2.players.delete('p2');
    eng.checkLiar(r2, Date.now());
    expect(r2.finished).toEqual({ reason: 'no_questions', note: SHORT_HANDED_NOTE });
  });
  it('설명 차례인 사람이 끊긴 순간 — 바로 투표가 먼저면 [미제출]이 생기지 않는다', () => {
    const r = begin();
    const sp = cur(r).order[0];
    r.players.get(sp).connected = false;
    eng.liarSkipGone(r);
    expect(eng.liarHostVote(r, 'p0')).toBe('ok');
    eng.checkLiar(r, Date.now());
    expect(cur(r).phase).toBe('vote');
    expect(cur(r).says).toHaveLength(0);
  });

  // ── 넘어간 뒤 투표 → 동점 → 재투표 → 변론 → 최종(살림) → 다음 바퀴 토론(바로 투표 다시 됨) → 최종(죽임) → 공개 → 키워드 → 이의제기 → 다음 판
  it('한 판 끝까지: 동점 · 재투표 · 변론 · 살림 · 짧은 토론에서 다시 바로 투표 · 죽임 · 맞히기 오답 · 이의제기 · 공개 · 다음 판', () => {
    const r = begin({ n: 4, laps: 2, rounds: 2 });
    const liar = cur(r).liar;
    const ps: string[] = cur(r).participants;
    const cit = ps.filter((a) => a !== liar);
    sayOne(r);
    expect(eng.liarHostVote(r, 'p0')).toBe('ok');
    // 동점(둘로 나뉨)
    eng.liarVote(r, ps[0]!, ps[1]!); eng.liarVote(r, ps[1]!, ps[0]!); eng.liarVote(r, ps[2]!, ps[0]!); eng.liarVote(r, ps[3]!, ps[1]!);
    expect(cur(r).phase).toBe('tie');
    expect(eng.liarHostVote(r, 'p0')).toBe('not_now');
    step(r, LIAR.TIE_MS + 1);
    expect(cur(r).phase).toBe('revote');
    // 재투표 → 시민 하나 지목 → 변론 → 살림
    voteAll(r, cit[0]!);
    expect(cur(r).phase).toBe('defense');
    expect(eng.liarHostVote(r, 'p0')).toBe('not_now');
    eng.liarChatGate(r, cit[0]!, '저 아니에요');
    step(r, LIAR.DEFENSE_MS + 1);
    expect(cur(r).phase).toBe('final');
    finalAll(r, false);
    expect(cur(r).phase).toBe('verdict');
    expect(cur(r).verdict).toMatchObject({ kind: 'alive', who: cit[0], next: 'discuss' });
    expect(eng.liarHostVote(r, 'p0')).toBe('not_now');
    step(r, LIAR.VERDICT_MS + 1);
    expect(cur(r).phase).toBe('discuss');
    expect(cur(r).bout).toBe(2);
    // 짧은 토론(다음 바퀴)에서도 바로 투표
    expect(eng.liarHostVote(r, 'p0')).toBe('ok');
    expect(cur(r).phase).toBe('vote');
    expect(cur(r).voteLog.filter((v: any) => v.stage === 'hostVote').map((v: any) => v.bout)).toEqual([1, 2]);
    voteAll(r, liar);
    step(r, LIAR.DEFENSE_MS + 1);
    finalAll(r, true);
    expect(cur(r).phase).toBe('verdict');
    step(r, LIAR.VERDICT_MS + 1);
    expect(cur(r).phase).toBe('guess');
    expect(cur(r).outcome).toBe('caught');
    expect(eng.liarHostVote(r, 'p0')).toBe('not_now');
    eng.liarChatGate(r, liar, '틀린답이요');
    expect(cur(r).phase).toBe('appeal');
    eng.liarAppeal(r, liar);
    for (const a of cit) eng.liarAppealVote(r, a, false);
    expect(cur(r).phase).toBe('reveal');
    expect(eng.liarHostVote(r, 'p0')).toBe('not_now');
    // 점수 = 보통 판과 같은 규칙(확정된 지목 투표에서 라이어를 찍은 시민 +1 더)
    const want = Object.fromEntries(liarRoundScores({ outcome: 'caught', liar, guessOk: false, hitters: cit, participants: ps }));
    expect(cur(r).scores).toEqual(want);
    for (const a of cit) expect(r.players.get(a).score).toBe(2);
    expect(dbm.rounds).toHaveLength(1);
    expect(dbm.rounds[0].votes.filter((v: any) => v.stage === 'hostVote')).toHaveLength(2);
    // 다음 판 — 다시 설명부터(바로 투표 흔적 없음)
    step(r, LIAR.REVEAL_MS + 1);
    expect(cur(r).no).toBe(2);
    step(r, LIAR.ASSIGN_MS + 1);
    expect(cur(r).phase).toBe('describe');
    expect(cur(r).says).toHaveLength(0);
    expect(cur(r).voteLog).toHaveLength(0);
    expect(eng.liarHostVote(r, 'p0')).toBe('ok');
    voteAll(r, cur(r).participants.find((a: string) => a !== cur(r).liar)!);
    step(r, LIAR.DEFENSE_MS + 1);
    finalAll(r, true);
    expect(cur(r).outcome).toBe('escaped');
    expect(cur(r).verdict).toMatchObject({ kind: 'citizen' }); // ★★★ R161 3-2 — "… 님은 시민이었습니다"
    step(r, LIAR.VERDICT_MS + 1);
    step(r, LIAR.GUESS_MS + 1);
    expect(cur(r).phase).toBe('reveal');
    step(r, LIAR.REVEAL_MS + 1);
    expect(r.finished).toEqual({ reason: 'completed', note: null });
  });

  it('점수 — 바로 투표 판과 보통 판이 같은 표면 같은 점수', () => {
    const play = (skip: boolean) => {
      const r = begin({ n: 4, liar: 'p3' });
      if (skip) eng.liarHostVote(r, 'p0');
      else { sayAll(r); step(r, LIAR.DISCUSS_MS + 1); }
      expect(cur(r).phase).toBe('vote');
      eng.liarVote(r, 'p0', 'p3'); eng.liarVote(r, 'p1', 'p3'); eng.liarVote(r, 'p2', 'p1'); eng.liarVote(r, 'p3', 'p1');
      expect(cur(r).phase).toBe('tie');
      step(r, LIAR.TIE_MS + 1);
      expect(cur(r).phase).toBe('revote');
      eng.liarVote(r, 'p0', 'p3'); eng.liarVote(r, 'p1', 'p3'); eng.liarVote(r, 'p2', 'p3'); eng.liarVote(r, 'p3', 'p1');
      expect(cur(r).phase).toBe('defense');
      step(r, LIAR.DEFENSE_MS + 1);
      finalAll(r, true);
      expect(cur(r).outcome).toBe('caught');
      step(r, LIAR.VERDICT_MS + 1);
      eng.liarChatGate(r, 'p3', cur(r).keyword);
      expect(cur(r).phase).toBe('reveal');
      return { scores: cur(r).scores, outcome: cur(r).outcome, guessOk: cur(r).guessOk, total: [...r.players.values()].map((p: any) => p.score) };
    };
    expect(play(true)).toEqual(play(false));
  });
});
