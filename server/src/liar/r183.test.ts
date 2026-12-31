// ★★★ R183 — 도담이 라이어 판에 앉는다(가짜 머리): 보는 것 · 늦은 답 · 자격 · 무효 · 기억 · 점수와 기록
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BOT_ID, LIAR } from '@quiz/shared';

const sys: string[] = [], chat: { who: string; x: string }[] = [], rounds: any[] = [], rows: any[] = [], seenBy: any[] = [];
vi.mock('../rooms/systemChat.js', () => ({ broadcastSystem: (_r: unknown, t: string) => { sys.push(t); } }));
vi.mock('../rooms/emit.js', async (o) => ({ ...(await o<any>()), emitRoomPerPlayer: () => undefined, emitRoom: () => undefined, emitToPlayer: () => undefined }));
vi.mock('../rooms/post.js', () => ({ postChat: (_r: unknown, who: any, x: string) => { chat.push({ who: who.accountId, x }); } }));
vi.mock('../game/question.js', () => ({ broadcastPlayers: () => undefined, finishGame: (room: any, reason: string) => { room.finished = reason; room.game.liar.bot?.end(); room.state = 'GAME_RESULT'; } }));
vi.mock('../db/pool.js', () => ({ query: async () => ({ rows: [] }) }));
vi.mock('../db/liar.js', () => ({
  insertLiarRound: async (r: any) => { rounds.push(r); },
  recordLiarExperience: async (ids: string[]) => { seenBy.push(ids); },
  insertBotLiarRound: async (r: any) => { rows.push(r); },
}));
const { makeTopicSet } = await vi.importActual<typeof import('../db/topics.js')>('../db/topics.js');
const eng = await import('./engine.js');
const reg = await import('../rooms/registry.js');
const { setBotBrain } = await import('../bot/brain.js');
const { fakeLiar, fakeSeen, setFakeMode } = await import('../bot/fake.js');

const NAMES = ['떡볶이', '돈가스', '김밥', '냉면', '만두', '피자', '라면', '초밥'], FOOLS = ['라볶이', '치킨까스', '유부초밥', '밀면', '찐빵', '파스타', '우동', '회덮밥'];
const SET = makeTopicSet({ topic: 'food', nameKo: '음식', kind: 'open', liar: true }, NAMES.map((name, i) => ({ id: `f${i}`, name, liar: true, fool: [FOOLS[i]] })) as any);
const cur = (r: any) => r.game.liar.cur;
const looks = (r: any): any[] => fakeSeen(r.id).map((x) => JSON.parse(x));
let paid: number[] = [], n = 0;
interface O { people?: number; mode?: 'basic' | 'fool'; laps?: number; rounds?: number; liar?: string; first?: string; fake?: Parameters<typeof setFakeMode>[1]; word?: number }
function begin(o: O = {}): any {
  const r: any = reg.createRoomObject(`R${(n += 1)}`, '방', 'p0');
  r.settings = { ...r.settings, mode: 'liar', liarMode: o.mode ?? 'basic', liarLaps: o.laps ?? 1, minigameRounds: o.rounds ?? 1 };
  for (let i = 0; i < (o.people ?? 3); i += 1) reg.addPlayer(r, `p${i}`, `사람${i}`, `s${i}`, null, { isGuest: false, guestColor: null }, true);
  r.bot = { name: '도담', colorIndex: 7, joinOrder: 99 };
  reg.registerRoom(r);
  r.state = 'LIAR';
  r.game = { gameId: '1', liar: null, draw: null, botEnd: (x: number) => paid.push(x) };
  setFakeMode(r.id, { delayMs: 50, silent: false, fail: false, deaf: false, junk: false, stop: false, quiet: false, only: undefined, say: undefined, liar: undefined, ...o.fake });
  const store = { sets: [o.word === undefined ? SET : { ...SET, items: [SET.items[o.word]!] }], loadedAt: 0 } as any;
  expect(eng.startLiarGame(r, store, new Map())).toBe(true);
  if (o.liar) cur(r).liar = o.liar;
  if (o.first) cur(r).order = [o.first, ...cur(r).order.filter((a: string) => a !== o.first)];
  return r;
}
const go = async (r: any, ms: number) => { for (let t = 0; t < ms; t += 100) { eng.checkLiar(r, Date.now()); await vi.advanceTimersByTimeAsync(100); } };
const until = async (r: any, f: () => boolean, ms = 200_000) => { for (let t = 0; t < ms; t += 100) { if (f()) return; await go(r, 100); } throw new Error(`안 옴 — ${cur(r)?.phase}`); };
const phase = (r: any, ...ph: string[]) => until(r, () => ph.includes(cur(r).phase) || r.finished);
/** 사람들: 설명 · 토론 끝 · 투표 · 찬반을 바로 낸다 */
async function people(r: any, o: { vote?: string; kill?: boolean; stop?: () => boolean } = {}) {
  for (let i = 0; i < 4000 && !r.finished && !o.stop?.(); i += 1) {
    const c = cur(r), ps = c.participants.filter((a: string) => a !== BOT_ID && r.players.get(a)?.connected);
    if (c.phase === 'describe' && c.order[c.turn] !== BOT_ID) eng.liarChatGate(r, c.order[c.turn], `설명 ${c.lap}`);
    else if (c.phase === 'discuss') for (const a of ps) if (cur(r) === c && c.phase === 'discuss' && !c.discussDone.has(a)) eng.liarDiscussEnd(r, a);
    if (c.phase === 'vote' || c.phase === 'revote') for (const a of ps) { const t = o.vote ?? c.liar; if (c.phase.includes('vote') && !c.votes.has(a)) eng.liarVote(r, a, a === t ? BOT_ID : t); }
    if (c.phase === 'final') for (const a of ps) if (c.phase === 'final' && a !== c.accused && !c.finalVotes.has(a)) eng.liarFinal(r, a, o.kill ?? true);
    await go(r, 100);
  }
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1_700_000_000_000);
  reg.resetRegistryForTest();
  setBotBrain(fakeLiar, 'liar');
  for (const a of [sys, chat, rounds, rows, seenBy]) a.length = 0;
  paid = [];
});
afterEach(() => { setBotBrain(null, 'liar'); vi.clearAllTimers(); vi.useRealTimers(); });

describe('도담이 보는 것 = 그 자리의 사람이 보는 것', () => {
  for (const mode of ['basic', 'fool'] as const)
    for (const off of [false, true])
      it(`${mode} · ${off ? '한 명 끊김' : '모두 접속'} — 숨은 라이어만 바꾸면 공개 전 머리에 간 것이 글자까지 같다`, async () => {
        const run = async (liar: string) => {
          vi.setSystemTime(1_700_000_000_000);
          const r = begin({ people: 4, mode, liar, word: 0 });
          cur(r).order = ['p0', BOT_ID, 'p1', 'p2', 'p3'];
          if (off) { await go(r, 500); r.players.get('p1').connected = false; }
          await people(r, { vote: 'p3', stop: () => cur(r).phase === 'verdict' });
          return fakeSeen(r.id);
        };
        const a = await run('p1'), b = await run('p2');
        expect(a.length).toBeGreaterThan(3);
        expect(a).toEqual(b);
      });
  it('바보형 라이어 — 맞히기 전까지 자기가 라이어인 줄도 · 진짜 키워드도 모른다 · 맞히기에서도 키워드는 숨김', async () => {
    const r = begin({ mode: 'fool', liar: BOT_ID, word: 0 });
    await people(r);
    const before = looks(r).filter((l) => !['verdict', 'guess', 'appeal', 'appealVote', 'reveal'].includes(l.now.phase));
    expect(before.length).toBeGreaterThan(2);
    for (const l of before) expect(l.now).toMatchObject({ amLiar: false, word: '라볶이', liar: null, foolWord: null });
    const g = looks(r).find((l) => l.kind === 'liar.guess');
    expect(g.now).toMatchObject({ amLiar: true, word: null, foolWord: '라볶이' });
    for (const l of looks(r).filter((x) => x.now.phase !== 'reveal' && !x.now.phase.startsWith('appeal'))) expect(JSON.stringify(l)).not.toContain('떡볶이');
  });
  it('투표가 끝나기 전 남의 표 — 수만 알고 누가 누구를 찍었는지는 결과 뒤에도 없다', async () => {
    const r = begin({ liar: 'p0', fake: { liar: { vote: '사람1' } } });
    await phase(r, 'vote');
    eng.liarVote(r, 'p0', 'p2');
    await go(r, 500);
    const v = looks(r).find((l) => l.kind === 'liar.vote');
    expect(v.now.voted).toEqual({ n: 1, of: 4 });
    expect(v.now.mine.vote).toBeNull();
    await people(r);
    expect(JSON.stringify([looks(r), rows])).not.toMatch(/p0|p1|p2|"votes":\{/); // 계정 번호 · 표 묶음이 어디에도 없다
  });
  it('건넨 것은 얼린 복사본 — 나중에 판이 바뀌어도 그대로 · 고칠 수 없다', async () => {
    const got: any[] = [];
    setBotBrain({ name: 't', open: () => ({ think: async (l: any) => { got.push([l, JSON.stringify(l)]); }, close: () => undefined }) }, 'liar');
    const r = begin({ rounds: 2 });
    await people(r);
    expect(got.length).toBeGreaterThan(4);
    for (const [l, was] of got) expect(JSON.stringify(l)).toBe(was);
    expect(() => got[0][0].now.says.push(1)).toThrow();
  });
});

describe('한 게임', () => {
  for (const mode of ['basic', 'fool'] as const)
    for (const laps of [1, 2])
      for (const liar of [BOT_ID, 'p0'])
        it(`${mode} · ${laps}바퀴 · 라이어 = ${liar === BOT_ID ? '도담' : '사람'} — 끝까지`, async () => {
          const r = begin({ mode, laps, liar, fake: { liar: { vote: '사람0' } } });
          await people(r);
          expect(r.finished).toBe('completed');
          expect(rounds[0].says.filter((s: any) => s.accountId === BOT_ID && s.kind === 'say' && !s.missing)).toHaveLength(laps);
          expect(rounds[0]).toMatchObject({ liar: liar === BOT_ID ? null : 'p0', bot: true, botLiar: liar === BOT_ID, outcome: 'caught' });
          expect(seenBy).toEqual([['p0', 'p1', 'p2']]);
          expect(rows).toHaveLength(1);
          expect(rows[0]).toMatchObject({ played: true, liar: liar === BOT_ID, attempt: 1, round: 1 });
          expect(paid).toEqual([1]);
          expect(sys.some((t) => t === `${liar === BOT_ID ? '도담' : '사람0'} 님은 라이어였습니다`)).toBe(true);
          // 점수: 라이어를 찍은 시민 2점 — 도담은 자리에만
          expect(r.bot.score).toBe(liar === BOT_ID ? 0 : 2);
          expect(r.players.get('p1').score).toBe(2);
        });
  it('라이어 뽑기 — 도담도 남들과 같은 확률', () => {
    let hit = 0;
    const N = 3000;
    for (let i = 0; i < N; i += 1) if (cur(begin()).liar === BOT_ID) hit += 1;
    expect(Math.abs(hit - N / 4)).toBeLessThan(6 * Math.sqrt(N * 0.25 * 0.75));
  });
  it('이의제기 — 라이어인 도담이 누르고 사람만 투표(도담을 안 기다림) · 사람이 라이어면 도담도 한 표', async () => {
    const r = begin({ liar: BOT_ID, fake: { liar: { appeal: true, guess: '빵' } } });
    await people(r, { stop: () => cur(r).phase === 'appealVote' });
    expect(eng.liarView(r, 'p0')!.voteEligible).toBe(3);
    for (const a of ['p0', 'p1', 'p2']) eng.liarAppealVote(r, a, true);
    expect(cur(r)).toMatchObject({ phase: 'reveal', guessOk: true });
    const q = begin({ liar: 'p0' });
    await people(q, { stop: () => cur(q).phase === 'guess' });
    eng.liarChatGate(q, 'p0', '빵');
    eng.liarAppeal(q, 'p0');
    for (const a of ['p1', 'p2']) eng.liarAppealVote(q, a, false);
    expect(cur(q).phase).toBe('appealVote');
    await phase(q, 'reveal');
    expect(cur(q).appeal).toMatchObject({ yes: 1, no: 2 });
  });
  it('사람이 다 내도 도담을 기다린다 — 끝은 그 단계의 시간까지 · 지목된 도담의 최종 표는 안 기다린다', async () => {
    const r = begin({ liar: 'p0', fake: { only: 'liar.vote', silent: true } });
    await phase(r, 'vote');
    const at = Date.now();
    for (const [a, t] of [['p0', BOT_ID], ['p1', BOT_ID], ['p2', BOT_ID]] as const) eng.liarVote(r, a, t);
    expect(cur(r).phase).toBe('vote');
    await phase(r, 'defense');
    expect(Date.now() - at).toBeGreaterThanOrEqual(LIAR.VOTE_MS - 100);
    expect(cur(r).accused).toBe(BOT_ID);
    await phase(r, 'final');
    expect(cur(r).says.filter((s: any) => s.kind === 'defense' && s.accountId === BOT_ID)).toHaveLength(1);
    expect(chat.some((c) => c.who === BOT_ID && c.x === '저 진짜 아니에요')).toBe(true); // 변론은 채팅에도
    for (const a of ['p0', 'p1', 'p2']) eng.liarFinal(r, a, false);
    expect(cur(r).phase).toBe('verdict');
  });
  it('자유 채팅은 설명 · 답이 되지 않는다', async () => {
    setBotBrain({ name: 't', open: () => ({ think: async (_l: any, act: any) => act({ t: 'chat', x: '먼저 할까요' }), close: () => undefined }) }, 'liar');
    const r = begin({ liar: BOT_ID, first: BOT_ID });
    await phase(r, 'describe');
    await go(r, 300);
    expect(cur(r).phase).toBe('describe');
    expect(chat[0]).toEqual({ who: BOT_ID, x: '먼저 할까요' });
    expect(cur(r).says.every((s: any) => s.text !== '먼저 할까요')).toBe(true);
  });
  it('틀린 꼴 · 침묵 — 안 낸 것처럼 지나가고 멎지 않는다', async () => {
    for (const fake of [{ junk: true }, { silent: true }]) {
      const r = begin({ liar: 'p0', fake });
      await people(r);
      expect(r.finished).toBe('completed');
      expect(cur(r).says.find((s: any) => s.accountId === BOT_ID).missing).toBe(true);
      expect(r.game.liar.attempts).toBe(1);
      expect(cur(r).accuseVotes.has(BOT_ID)).toBe(false);
    }
  });
  it('키워드가 든 말은 사람처럼 막히고 · 막힌 것만 돌려받는다', async () => {
    const r = begin({ liar: 'p0', first: BOT_ID, word: 0, fake: { liar: { say: '떡볶이 좋아요' } } });
    await until(r, () => looks(r).some((l) => l.lines.some((x: any) => x.blocked)));
    expect(looks(r).at(-1).lines).toContainEqual({ who: '', x: '떡볶이 좋아요', blocked: true });
    expect(cur(r).says).toHaveLength(0);
  });
});

describe('늦은 답은 없던 일', () => {
  it('첫 바퀴의 늦은 설명이 둘째 바퀴 내 차례에 닿아도 버린다', async () => {
    const r = begin({ laps: 2, first: BOT_ID, liar: 'p0', fake: { only: 'liar.say', deaf: true, delayMs: 38_000, liar: { say: '늦은 첫 말' } } });
    await people(r, { stop: () => cur(r).lap === 2 });
    expect(cur(r).order[cur(r).turn]).toBe(BOT_ID);
    setFakeMode(r.id, { delayMs: 5_000, liar: { say: '둘째 말' } }); // 첫 바퀴의 것이 이 5초 사이에 닿는다
    await people(r, { stop: () => cur(r).turn > 0 });
    await go(r, 40_000);
    expect(cur(r).says.filter((s: any) => s.accountId === BOT_ID && s.kind === 'say').map((s: any) => s.text)).toEqual(['', '둘째 말']);
  });
  it('투표 세 바퀴 + 방장 바로 투표 — 앞 바퀴의 늦은 표 · 오류가 반영되지도 무효로 만들지도 않는다', async () => {
    const late: (() => void)[] = [];
    setBotBrain({ name: 't', open: () => ({ think: (l: any, act: any) => (l.kind === 'liar.vote' ? new Promise<void>((ok, no) => { const k = late.length; late.push(() => { act({ t: 'vote', who: 1 }); k % 2 ? no(new Error('늦은 오류')) : ok(); }); }) : Promise.resolve()), close: () => undefined }) }, 'liar');
    const r = begin({ liar: 'p0' });
    await phase(r, 'describe');
    eng.liarHostVote(r, 'p0');
    for (let b = 1; b <= 3; b += 1) {
      await phase(r, 'vote');
      expect(cur(r).bout).toBe(b);
      await go(r, 300);
      for (const f of late.slice(0, -1)) f(); // 앞 바퀴들의 것이 지금 닿는다
      await go(r, 300);
      expect(cur(r).votes.has(BOT_ID)).toBe(false);
      for (const a of ['p0', 'p1', 'p2']) eng.liarVote(r, a, a === 'p1' ? 'p2' : 'p1');
      await phase(r, 'final');
      for (const a of ['p0', 'p2']) eng.liarFinal(r, a, false);
      await until(r, () => cur(r).phase !== 'final' && cur(r).phase !== 'verdict');
      if (cur(r).phase === 'discuss') eng.liarHostVote(r, 'p0');
    }
    for (const f of late) f();
    await go(r, 1000);
    expect(r.game.liar).toMatchObject({ attempts: 1 });
    expect(r.game.liar.bot.alive).toBe(true);
    expect(sys.some((t) => /무효/.test(t))).toBe(false);
  });
  it('앞 단계에서 늦게 온 멈춤(BotStop)도 지금 문제를 무효로 만들지 않는다', async () => {
    const { BotStop } = await import('../bot/brain.js');
    let boom: (() => void) | null = null;
    setBotBrain({ name: 't', open: () => ({ think: () => new Promise((_ok, no) => { boom ??= () => no(new BotStop('늦음')); }), close: () => undefined }) }, 'liar');
    const r = begin({ first: BOT_ID });
    await phase(r, 'describe');
    await go(r, 200);
    eng.liarHostVote(r, 'p0');
    boom!();
    await go(r, 100);
    expect(r.game.liar.bot.alive).toBe(true);
    expect(cur(r).attempt).toBe(1);
  });
});

describe('멎음 · 무효', () => {
  it('결과 전 고장 — 무효(점수 · 경험 · 기록 없음) · 같은 문제 번호로 새 제시어 · 정한 문제 수를 사람끼리 채운다', async () => {
    const r = begin({ rounds: 3, liar: 'p0', fake: { quiet: true } });
    await people(r, { stop: () => r.game.liar.done === 2 && cur(r).phase === 'describe' });
    expect(rounds).toHaveLength(2);
    const word = cur(r).itemId;
    setFakeMode(r.id, { fail: true });
    const before = [...r.players.values()].map((p: any) => p.score);
    await people(r, { stop: () => cur(r).attempt === 4 });
    expect(cur(r)).toMatchObject({ no: 3, bot: false, redo: true, phase: 'assign' });
    expect(cur(r).itemId).not.toBe(word);
    expect(cur(r).participants).toEqual(['p0', 'p1', 'p2']);
    expect([...r.players.values()].map((p: any) => p.score)).toEqual(before);
    expect(rounds).toHaveLength(2);
    expect(seenBy).toHaveLength(2);
    expect(rows.at(-1)).toMatchObject({ played: false, attempt: 3, round: 3, why: '연달아 실패' });
    await people(r);
    expect(r.finished).toBe('completed');
    expect(rounds.map((x) => [x.round, x.bot])).toEqual([[1, true], [2, true], [3, false]]);
    expect(paid).toEqual([2]);
  });
  it('막힘(한도) — 바로 멎는다', async () => {
    const r = begin({ first: BOT_ID, fake: { stop: true } }); // 도담이 맨 앞(뒤쪽이면 앞사람들의 30초씩을 다 기다린다)
    await until(r, () => cur(r).attempt === 2, 60_000);
    expect(sys).toContain('도담이 더 움직이지 못해 이번 판은 무효예요. 새 제시어로 다시 해요.');
    await people(r);
    expect(paid).toEqual([0]);
  });
  it('승패가 정해진 뒤의 고장은 취소하지 않는다(라이어인 도담이 맞히기에서 멎으면 안 낸 것)', async () => {
    const r = begin({ liar: BOT_ID, rounds: 2, fake: { only: 'liar.guess', fail: true } });
    await people(r, { stop: () => cur(r).phase === 'reveal' });
    expect(cur(r)).toMatchObject({ attempt: 1, outcome: 'caught', guess: null });
    expect(rounds).toHaveLength(1);
    expect(rows[0].played).toBe(true);
    await people(r);
    expect(r.game.liar.attempts).toBe(2);
    expect(rounds[1].bot).toBe(false);
  });
  it('방에 접속한 사람이 없으면 부르지 않는다', async () => {
    const r = begin();
    for (const p of r.players.values()) p.connected = false;
    await go(r, 60_000);
    expect(looks(r)).toHaveLength(0);
  });
  it('사람이 셋 아래로 — 도담이 있어도 끝난다', async () => {
    const r = begin();
    r.players.delete('p2');
    await go(r, 200);
    expect(r.finished).toBe('no_questions');
    expect(paid).toEqual([0]);
  });
});

describe('기억', () => {
  it('보인 것과 자기 행동만 — 거절된 채팅 · 남의 표 · 공개 전 답이 다음 문제의 머리에 안 간다', async () => {
    const r = begin({ rounds: 2, liar: 'p0', word: undefined, fake: { liar: { vote: '사람0' } } });
    const key = cur(r).keyword, hear = (who: string, x: string) => { if (eng.liarChatGate(r, who, x).ok) r.game.liar.bot.hear(r.players.get(who).nickname, x); };
    hear('p1', '안녕하세요');
    hear('p1', `혹시 ${key} 아님`);
    await people(r, { stop: () => cur(r).phase === 'guess' });
    const n0 = looks(r).length;
    expect(JSON.stringify(looks(r).filter((l) => l.now.phase === 'guess'))).not.toContain('빵이다');
    eng.liarChatGate(r, 'p0', '빵이다');
    await people(r, { stop: () => r.game.liar.done === 1 && cur(r).no === 2 && looks(r).at(-1)?.now.round === 2 });
    expect(looks(r).length).toBeGreaterThan(n0);
    const past = looks(r).at(-1).past;
    expect(past).toHaveLength(1);
    const m = past[0];
    expect(m.chat.map((c: any) => c.x)).toContain('안녕하세요');
    expect(JSON.stringify(m)).not.toContain('아님');
    expect(m.says.map((s: any) => s.name).sort()).toEqual(['도담', '사람0', '사람1', '사람2']);
    expect(m.events.map((e: any) => e.t)).toEqual(['accused', 'final', 'verdict', 'reveal']);
    expect(m.events.at(-1)).toMatchObject({ liar: '사람0', keyword: key, guess: '빵이다' });
    expect(m.mine.map((x: any) => x.act)).toEqual(expect.arrayContaining(['say', 'done', 'vote', 'final']));
    expect(JSON.stringify(m)).not.toMatch(/accountId|"p\d"/);
  });
});
