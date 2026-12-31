// ★★★ R179 — 도담이 캐치마인드 한 판을 하는 규칙: 차례 · 접기 · 알아챔 · 혼자 하기 · 투표 · 늦은 답 · 누출
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const sent: { event: string; payload: any }[] = [];
const recs: any[] = [];
const rounds: any[] = [];
const kings: any[] = [];
const exper: any[] = [];
const lines: string[] = [];
const chats: any[] = [];
vi.mock('../rooms/emit.js', () => ({
  emitRoom: (_r: any, event: string, payload: any) => { sent.push({ event, payload: structuredClone(payload) }); },
  emitRoomPerPlayer: (room: any, event: string, base: any, f: any) => { for (const p of room.players.values()) sent.push({ event, payload: structuredClone({ ...base, ...f(p) }) }); },
  emitToPlayer: () => undefined,
}));
vi.mock('../rooms/systemChat.js', () => ({ broadcastSystem: (_r: any, t: string) => { lines.push(t); sent.push({ event: 'chat.message', payload: { text: t } }); } }));
vi.mock('../game/question.js', () => ({ broadcastPlayers: () => undefined, finishGame: (room: any, reason: string, note: any) => { if (room.finished) return; room.finished = [reason, note]; room.state = 'GAME_RESULT'; room.game.draw.bot?.end(); } }));
vi.mock('../db/draw.js', () => ({ insertDrawRound: async (r: any) => void rounds.push(r), recordDrawExperience: async (a: any, i: any) => void exper.push([a, i]), recordDrawKing: async (...a: any[]) => void kings.push(a), insertBotRound: async (r: any) => void recs.push(r) }));
vi.mock('../chatlog/log.js', () => ({ chatContext: () => ({}), noteBotChat: (_c: any, x: string, kind: string) => void chats.push([kind, x]) }));

const { BOT_ID } = await import('@quiz/shared');
const { makeTopicSet } = await vi.importActual<typeof import('../db/topics.js')>('../db/topics.js');
const reg = await import('../rooms/registry.js');
const { setBotBrain } = await import('../bot/brain.js');
const { fakeBrain, fakeSeen, setFakeMode, useFakeBrainIfTest } = await import('../bot/fake.js');
const draw = await import('./engine.js');
const { BOT_PLAY } = await import('./bot.js');

const set = (t: string) => makeTopicSet({ topic: t, nameKo: `주제${t}`, kind: 'open', draw: true }, Array.from({ length: 30 }, (_, i) => ({ id: `${t}${i}`, name: `낱말${String.fromCharCode(0xac00 + i * 37)}${t}말`, draw: true })) as any);
const STORE = { sets: [set('가'), set('나')], loadedAt: 0 } as any;

let seq = 0;
function game(people = 2, o: { rounds?: number; bot?: boolean } = {}): any {
  const id = `T${(seq += 1)}`;
  const r: any = { id, state: 'LOBBY', players: new Map(), chat: [], settings: { minigameRounds: o.rounds ?? 4, mode: 'draw' }, bot: o.bot === false ? null : { name: '도담', colorIndex: 5, joinOrder: 50 }, game: { gameId: id, draw: null } };
  for (let i = 1; i <= people; i += 1) r.players.set(String(i), { accountId: String(i), nickname: `사람${i}`, connected: true, score: 0, joinOrder: i });
  reg.registerRoom(r);
  return r;
}
/** 다음 차례를 정해 두고 시작 */
function start(r: any, first: string): any {
  const real = Math.random;
  draw.startDrawGame(r, STORE, new Map());
  const run = r.game.draw;
  if (run.cur.drawer !== first) {
    // 첫 차례가 다르면 검사 길로 한 번 넘긴다
    draw.drawTestNextDrawer(r, first);
    run.done -= 0;
    run.cur.phase = 'reveal';
    run.cur.phaseEndsAt = 0;
    draw.checkDraw(r, Date.now());
  }
  Math.random = real;
  expect(run.cur.drawer).toBe(first);
  sent.length = lines.length = chats.length = recs.length = rounds.length = 0;
  return run;
}
const run = async (r: any, ms: number) => { for (let t = 0; t < ms; t += 100) { await vi.advanceTimersByTimeAsync(100); draw.checkDraw(r, Date.now()); } };
const strokes = () => sent.filter((s) => s.event === 'draw.stroke');

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1_800_000_000_000);
  reg.resetRegistryForTest();
  setBotBrain(fakeBrain);
  for (const a of [sent, recs, rounds, kings, exper, lines, chats]) a.length = 0;
});
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

describe('가짜 머리', () => {
  it('검사 서버에서만 켜진다', () => {
    setBotBrain(null);
    expect(useFakeBrainIfTest({ BOT_BRAIN: 'fake' })).toBe(false);
    expect(useFakeBrainIfTest({ BOT_BRAIN: 'fake', QUIZ_TEST_SERVER: '1', NODE_ENV: 'production' })).toBe(false);
    expect(useFakeBrainIfTest({ QUIZ_TEST_SERVER: '1' })).toBe(false);
    expect(useFakeBrainIfTest({ BOT_BRAIN: 'fake', QUIZ_TEST_SERVER: '1' })).toBe(true);
  });
  it('머리가 없으면 앉아 있어도 판에 끼지 않는다', () => {
    setBotBrain(null);
    const r = game(2);
    draw.startDrawGame(r, STORE, new Map());
    expect(r.game.draw.bot).toBeNull();
    expect(r.game.draw.order.map((o: any) => o.id).sort()).toEqual(['1', '2']);
    expect(draw.drawView(r, '1')).not.toHaveProperty('botNoticed');
  });
});

describe('도담이 그리는 차례', () => {
  it('획이 조각조각 나오고 · 사람이 맞히면 1점 · 기록의 출제자는 빈칸 · 그림이 남는다', async () => {
    const r = game(2);
    const g = start(r, BOT_ID);
    await run(r, 15_000);
    expect(strokes().length).toBeGreaterThan(20);
    expect(strokes().every((s) => s.payload.pts.every((v: number) => Number.isInteger(v) && v >= 0 && v <= 1000))).toBe(true);
    // 첫 획은 나머지 모양을 다 받기 전에도 나올 수 있다 — 여러 획으로 나뉘어 온다
    expect(new Set(strokes().map((s) => s.payload.id)).size).toBeGreaterThan(2);
    const word = g.cur.keyword;
    for (const s of sent.filter((x) => x.event === 'draw.state')) expect(JSON.stringify(s.payload)).not.toContain(word);
    expect(draw.drawChatGate(r, '1', word)).toMatchObject({ consumed: true });
    expect(r.players.get('1').score).toBe(1);
    expect(rounds[0]).toMatchObject({ drawer: null, participants: ['1', '2'], solved: [{ accountId: '1' }] });
    expect(exper.at(-1)![0]).toEqual(['1', '2']);
    await run(r, 3_000);
    expect(recs[0]).toMatchObject({ drew: true, played: true, round: 1, noticedMs: null });
    expect(JSON.parse(recs[0].ops).ops.length).toBeGreaterThan(2);
  });
  it('첫 획 전이면 둘째 제시어로 바꿀 수 있다', async () => {
    const r = game(2);
    setFakeMode(r.id, { delayMs: 500, say: [{ t: 'word', use: 2 }, { t: 'draw', k: 'oval', o: [500, 500, 200, 200] }] });
    const g = start(r, BOT_ID);
    const words = JSON.parse(fakeSeen(r.id).at(-1) ?? 'null')?.words ?? null;
    await run(r, 1_000);
    const w = JSON.parse(fakeSeen(r.id).at(-1)!).words;
    expect(words === null || w.length === 2).toBe(true);
    expect(g.cur.keyword).toBe(w[1].word);
    expect(g.cur.rerolled).toBe(true);
  });
  it.each([['침묵', { silent: true }], ['오류', { fail: true }], ['엉뚱한 값만', { junk: true, silent: false, say: [{ t: 'none' }] }]])('%s — 접고 다음 사람 · 문제 수에 안 셈 · played=false', async (_n, mode) => {
    const r = game(2);
    const g = start(r, BOT_ID);
    // 이미 시작한 생각을 고장 난 것으로 — 새 판에서 다시
    const r2 = game(2);
    setFakeMode(r2.id, mode as any);
    const g2 = start(r2, BOT_ID);
    void g;
    const no = g2.cur.no, done = g2.done;
    await run(r2, 1_500);
    expect(g2.cur.drawer).not.toBe(BOT_ID);
    expect([g2.cur.no, g2.done, g2.folds]).toEqual([no, done, 1]);
    expect(rounds).toEqual([]);
    expect(recs.at(-1)).toMatchObject({ played: false, drew: true });
    expect(g2.gallery.length).toBe(0);
  });
  it('느린 머리 — FIRST_MS 에 접고 · 그 뒤 온(신호를 무시한) 답은 버린다', async () => {
    const r = game(2);
    setFakeMode(r.id, { delayMs: BOT_PLAY.FIRST_MS + 3_000, deaf: true });
    const g = start(r, BOT_ID);
    await run(r, BOT_PLAY.FIRST_MS - 500);
    expect(g.cur.drawer).toBe(BOT_ID);
    await run(r, 1_000);
    expect(g.cur.drawer).not.toBe(BOT_ID);
    await run(r, 6_000);
    expect(strokes()).toEqual([]);
    expect(g.cur.strokes).toEqual([]);
  });
  it('연달아 두 번 못 그리면 그 판에서 빠지고 사람끼리 이어 간다', async () => {
    const r = game(2, { rounds: 6 });
    setFakeMode(r.id, { silent: true, only: 'draw.start' });
    const g = start(r, BOT_ID);
    for (let i = 0; i < 6 && g.bot.alive; i += 1) {
      await run(r, 1_000);
      if (g.cur.drawer !== BOT_ID) { draw.drawGiveUp(r, g.cur.drawer); await run(r, 5_300); }
    }
    expect(g.bot.alive).toBe(false);
    expect(g.folds).toBe(2);
    expect(r.finished).toBeUndefined();
    const who = [];
    while (!r.finished && g.cur.phase === 'draw') { who.push(g.cur.drawer); draw.drawGiveUp(r, g.cur.drawer); await run(r, 5_300); if (g.king) break; }
    expect(who).not.toContain(BOT_ID);
    expect(g.gallery.length).toBe(6);
  });
  it('그리는 도담도 제시어 · 글자 수 · 초성은 못 말한다', async () => {
    const r = game(2);
    const g = start(r, BOT_ID);
    await run(r, 4_000);
    const k = g.cur.keyword;
    setFakeMode(r.id, { say: [{ t: 'say', x: `정답은 ${k}` }, { t: 'say', x: '세 글자야' }, { t: 'say', x: 'ㄴㅁㄱㅁ ㄴㅁ' }, { t: 'say', x: '힘내' }] });
    g.bot.hear('사람1', '힌트 좀');
    await run(r, 6_000);
    expect(chats.filter((c) => c[0] === 'reject').length).toBeGreaterThanOrEqual(2);
    expect(r.chat.map((c: any) => c.rawNfc)).toContain('힘내');
    expect(JSON.stringify(r.chat)).not.toContain(k);
  });
  it('모두 끊기면 잠깐 기다린 뒤 끝낸다', async () => {
    const r = game(2);
    const g = start(r, BOT_ID);
    await run(r, 3_000);
    for (const p of r.players.values()) p.connected = false;
    await run(r, BOT_PLAY.EMPTY_MS - 1_000);
    expect(g.cur.phase).toBe('draw');
    await run(r, 1_500);
    expect(g.cur.phase).toBe('reveal');
    await run(r, 6_000);
    expect(r.finished).toBeTruthy();
  });
});

describe('도담이 맞히는 차례', () => {
  const guess = async (r: any, g: any, x: string, t = 'guess') => { setFakeMode(r.id, { say: [{ t, x }] }); g.bot.hear('사람2', '음'); await run(r, 1_800); };

  it('오답은 채팅에 · 정답은 알아챔 한 줄뿐 — 사람이 맞힐 때까지 이어지고 답이 어디에도 없다', async () => {
    const r = game(3);
    setFakeMode(r.id, { quiet: true });
    const g = start(r, '1');
    const word = g.cur.keyword;
    draw.drawStroke(r, '1', { id: 'a', color: '#111111', width: 6, pts: [1, 1, 500, 500] });
    await guess(r, g, '우산');
    expect(r.chat.at(-1)).toMatchObject({ rawNfc: '우산', accountId: BOT_ID });
    // 말 속에 든 답도 알아챔이 된다
    const from = sent.length;
    await guess(r, g, `혹시 ${word} 아니야?`, 'say');
    expect(lines.filter((l) => /알아챘다/.test(l))).toHaveLength(1);
    expect(g.cur.phase).toBe('draw');
    expect(g.cur.solved).toEqual([]);
    await guess(r, g, word);
    await guess(r, g, `${word}인 거 다 안다`, 'say');
    await guess(r, g, '난 알지', 'say');
    expect(lines.filter((l) => /알아챘다/.test(l))).toHaveLength(1);
    expect(r.chat.at(-1).rawNfc).toBe('난 알지');
    // ★ 누출: 맞히는 사람이 받는 것 · 다시 붙을 때의 보기 · 채팅 기록 (그리는 사람의 보기에는 원래 있다)
    const got = sent.slice(from).filter((s) => !(s.event === 'draw.state' && s.payload.draw?.amDrawer));
    expect(got.length).toBeGreaterThan(2);
    expect(JSON.stringify([got, draw.drawView(r, '2'), draw.drawView(r, '3'), r.chat, lines])).not.toContain(word);
    expect(draw.drawView(r, '2')).toMatchObject({ botNoticed: true, botSolved: false, solved: [] });
    // 사람이 맞힘
    expect(draw.drawChatGate(r, '3', word)).toMatchObject({ consumed: true });
    expect(g.cur.scores).toEqual({ 3: 1 });
    expect(rounds[0]).toMatchObject({ outcome: 'some', solved: [{ accountId: '3' }] });
    await run(r, 3_000);
    expect(recs[0]).toMatchObject({ drew: false, played: true, solvedMs: null });
    expect(recs[0].noticedMs).toBeGreaterThan(0);
  });
  it('머리가 받는 것에 제시어가 없다(사람이 그릴 때)', async () => {
    const r = game(3);
    const g = start(r, '1');
    const word = g.cur.keyword;
    draw.drawStroke(r, '1', { id: 'a', color: '#111111', width: 6, pts: [1, 1, 500, 500] });
    g.bot.hear('사람2', '뭐지');
    await run(r, 6_000);
    draw.drawStroke(r, '1', { id: 'b', color: '#111111', width: 6, pts: [500, 1, 1, 500] }); // 그림이 바뀌면 말이 없어도 다시 본다
    await run(r, 8_000);
    const seen = fakeSeen(r.id).filter((s) => s.includes('draw.guess'));
    expect(seen.length).toBeGreaterThan(1);
    expect(seen.join()).not.toContain(word);
    expect(seen.join()).not.toContain(g.cur.nameKo);
  });
  it('알아챈 뒤 시간이 끝나면 아무도 못 맞힌 그림', async () => {
    const r = game(2);
    setFakeMode(r.id, { quiet: true });
    const g = start(r, '1');
    await guess(r, g, g.cur.keyword);
    g.cur.phaseEndsAt = Date.now();
    await run(r, 200);
    expect(rounds[0]).toMatchObject({ outcome: 'none', solved: [], scores: {} });
    expect(g.gallery[0].solvedMs).toBeNull();
  });
  it('사람이 먼저 맞히면 뒤에 온 도담 답은 버린다', async () => {
    const r = game(3);
    setFakeMode(r.id, { quiet: true });
    const g = start(r, '1');
    setFakeMode(r.id, { delayMs: 1_000, deaf: true, say: [{ t: 'guess', x: g.cur.keyword }] });
    g.bot.hear('사람2', '음');
    await run(r, 300);
    draw.drawChatGate(r, '2', g.cur.keyword);
    await run(r, 2_000);
    expect(lines.some((l) => /알아챘다|도담 님 정답/.test(l))).toBe(false);
  });
  it('제시어를 바꾸면 그 전에 시작한 생각의 답은 버린다', async () => {
    const r = game(3);
    setFakeMode(r.id, { quiet: true });
    const g = start(r, '1');
    setFakeMode(r.id, { delayMs: 1_000, deaf: true, say: [{ t: 'guess', x: '옛그림답' }] });
    g.bot.hear('사람2', '음');
    await run(r, 300);
    expect(draw.drawReroll(r, '1')).toBe('ok');
    setFakeMode(r.id, { delayMs: 0 });
    await run(r, 2_000);
    expect(JSON.stringify(r.chat)).not.toContain('옛그림답');
  });
  it('맞힐 사람이 모두 끊겨 있으면 도담 정답으로 끝 · 점수 · 사람 정답에 안 들어감', async () => {
    const r = game(2);
    setFakeMode(r.id, { quiet: true });
    const g = start(r, '1');
    r.players.get('2').connected = false;
    await guess(r, g, g.cur.keyword);
    expect(g.cur.phase).toBe('reveal');
    expect(draw.drawView(r, '1')).toMatchObject({ botSolved: true, solved: [] });
    expect(g.bot.solved).toBe(1);
    expect(rounds[0]).toMatchObject({ outcome: 'none', solved: [], scores: {} });
  });
  it('알아챈 뒤 맞힐 사람이 나가 버리면 도담 정답으로 넘긴다', async () => {
    const r = game(2);
    setFakeMode(r.id, { quiet: true });
    const g = start(r, '1');
    await guess(r, g, g.cur.keyword);
    r.players.get('2').connected = false;
    await run(r, BOT_PLAY.ALONE_MS + 300);
    expect(g.cur.botSolvedMs).toBeGreaterThan(0);
  });
  it('도중에 들어온 사람은 알아챈 뒤에도 맞힌다', async () => {
    const r = game(2);
    setFakeMode(r.id, { quiet: true });
    const g = start(r, '1');
    await guess(r, g, g.cur.keyword);
    r.players.set('9', { accountId: '9', nickname: '새', connected: true, score: 0, joinOrder: 99 });
    draw.drawJoin(r, '9');
    expect(draw.drawChatGate(r, '9', g.cur.keyword)).toMatchObject({ consumed: true });
  });
  it('연달아 오류면 판에서 빠지고 사람들은 이어 간다', async () => {
    const r = game(2);
    const g = start(r, '1');
    setFakeMode(r.id, { fail: true });
    for (let i = 0; i < 4; i += 1) { g.bot.hear('사람2', '음'); await run(r, 3_500); }
    expect(g.bot.alive).toBe(false);
    expect(r.finished).toBeUndefined();
    expect(g.cur.phase).toBe('draw');
  });
});

describe('판 끝', () => {
  /** 사람 그림마다 획 하나 · 바로 포기 — 끝까지 */
  async function toEnd(r: any, g: any) {
    for (let i = 0; i < 400 && !g.king && !r.finished; i += 1) {
      const c = g.cur;
      if (c.phase === 'draw' && c.drawer !== BOT_ID) { draw.drawStroke(r, c.drawer, { id: `s${c.turn}`, color: '#111111', width: 6, pts: [10, 10, 600, 600] }); draw.drawGiveUp(r, c.drawer); }
      else if (c.phase === 'draw' && c.strokes.length > 3) c.phaseEndsAt = Date.now();
      await run(r, 300);
    }
  }
  it('그림왕 — 도담 그림은 못 고르고 · 도담 한 표가 들고 · 낸 사람 수에는 안 보인다 · 머리에 그린 사람이 없다', async () => {
    const r = game(2, { rounds: 3 });
    const g = start(r, BOT_ID);
    await toEnd(r, g);
    expect(g.king).toBeTruthy();
    const botNo = g.gallery.find((d: any) => d.drawer === BOT_ID).no;
    const [a, b] = g.gallery.filter((d: any) => d.drawer !== BOT_ID);
    expect(draw.drawKingVote(r, '1', botNo)).toBe('bad');
    const look = JSON.parse(fakeSeen(r.id).find((s) => s.includes('draw.king'))!);
    expect(look.drawings.map((d: any) => Object.keys(d).sort())).toEqual([['keyword', 'no'], ['keyword', 'no']]);
    expect(look.drawings.some((d: any) => d.no === botNo)).toBe(false);
    draw.drawKingVote(r, a.drawer, null);
    expect(sent.at(-1)!.payload).toEqual({ voted: 1, voters: 2 });
    draw.drawKingVote(r, b.drawer, null);
    expect(r.finished).toEqual(['completed', null]);
    expect(kings[0][1]).toEqual({ [b.no]: 1 });
    expect(g.kingResult).toMatchObject({ accountId: b.drawer, votes: 1 });
  });
  it('그림왕 — 머리가 늦으면 기권 · 투표가 길어지지 않는다', async () => {
    const r = game(2, { rounds: 3 });
    setFakeMode(r.id, { delayMs: 60_000, only: 'draw.king' });
    const g = start(r, BOT_ID);
    await toEnd(r, g);
    draw.drawKingVote(r, '1', null);
    draw.drawKingVote(r, '2', null);
    expect(r.finished).toEqual(['completed', null]);
    expect(g.kingResult).toBeNull();
  });
  it('혼자 하기 — 번갈아 그리고 · 도담이 맞히면 끝 · 투표 없이 한마디', async () => {
    const r = game(1, { rounds: 4 });
    setFakeMode(r.id, { quiet: true });
    const g = start(r, '1');
    const who: string[] = [];
    for (let i = 0; i < 4 && !r.finished; i += 1) {
      const c = g.cur;
      who.push(c.drawer);
      if (c.drawer === BOT_ID) { await run(r, 5_000); draw.drawChatGate(r, '1', c.keyword); }
      else {
        draw.drawStroke(r, '1', { id: `x${i}`, color: '#111111', width: 6, pts: [10, 10, 600, 600] });
        setFakeMode(r.id, { say: [{ t: 'guess', x: c.keyword }] });
        g.bot.hear('사람1', '맞혀 봐');
        await run(r, 1_800);
        expect(c.botSolvedMs).toBeGreaterThan(0);
      }
      await run(r, 5_300);
    }
    expect(who).toEqual(['1', BOT_ID, '1', BOT_ID]);
    expect(r.finished).toEqual(['completed', null]);
    expect(g.king).toBeNull();
    expect(g.bot.solved).toBe(2);
    expect(g.bot.pickNow()).toMatchObject({ text: expect.any(String), no: 3 });
  });
  it('둘이 하다 한 명이 나가면 도담과 이어 가고 · 도담이 멎으면 지금처럼 끝난다', async () => {
    const r = game(2);
    setFakeMode(r.id, { quiet: true });
    const g = start(r, '1');
    r.players.delete('2');
    await run(r, 500);
    expect(r.finished).toBeUndefined();
    setFakeMode(r.id, { fail: true, quiet: false });
    for (let i = 0; i < 4 && !r.finished; i += 1) { g.bot.hear('사람1', '음'); await run(r, 3_500); }
    expect(r.finished?.[1]).toMatch(/사람이 모자라/);
  });
  it('판이 중간에 끝나면 손이 멈추고 · 그리던 그림은 played=false', async () => {
    const r = game(2);
    const g = start(r, BOT_ID);
    await run(r, 3_000);
    g.bot.end();
    const n = strokes().length;
    await run(r, 3_000);
    expect(strokes().length).toBe(n);
    expect(recs.at(-1)).toMatchObject({ played: false, why: '판 끝' });
  });
  it('방이 닫히면(명단에서 빠지면) 생각도 손도 멈춘다', async () => {
    const r = game(2);
    start(r, BOT_ID);
    await run(r, 2_000);
    reg.unregisterRoom(r.id);
    const n = strokes().length;
    await vi.advanceTimersByTimeAsync(3_000);
    expect(strokes().length).toBe(n);
  });
  it('두 방이 섞이지 않는다', async () => {
    const a = game(2), b = game(2);
    start(a, BOT_ID);
    draw.startDrawGame(b, STORE, new Map());
    setFakeMode(a.id, { say: [{ t: 'say', x: '가방 말' }] });
    a.game.draw.bot.hear('x', 'y');
    await run(a, 4_000);
    expect(JSON.stringify(b.chat)).not.toContain('가방 말');
    expect(a.game.draw.bot).not.toBe(b.game.draw.bot);
  });
});
