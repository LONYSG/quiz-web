// ★★★ R180 — 듣는 머리(진짜 도담의 꼴)로 한 판: 언제 부르나 · 말과 밑그림이 겹쳐 돔 · 막힌 말 · 맞힌 뒤 · 멈춤 · 값을 받을 문제 수
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const recs: any[] = [], lines: string[] = [], chats: any[] = [], sent: any[] = [];
vi.mock('../rooms/emit.js', () => ({ emitRoom: (_r: any, event: string, payload: any) => void sent.push([event, payload]), emitRoomPerPlayer: () => undefined, emitToPlayer: () => undefined }));
vi.mock('../rooms/systemChat.js', () => ({ broadcastSystem: (_r: any, t: string) => void lines.push(t) }));
vi.mock('../game/question.js', () => ({ broadcastPlayers: () => undefined, finishGame: (room: any, reason: string, note: any) => { if (room.finished) return; room.finished = [reason, note]; room.state = 'GAME_RESULT'; room.game.draw.bot?.end(); } }));
vi.mock('../db/draw.js', () => ({ insertDrawRound: async () => undefined, recordDrawExperience: async () => undefined, recordDrawKing: async () => undefined, insertBotRound: async (r: any) => void recs.push(r) }));
vi.mock('../chatlog/log.js', () => ({ chatContext: () => ({}), noteBotChat: (_c: any, x: string, kind: string) => void chats.push([kind, x]) }));

const { BOT_ID, DRAW } = await import('@quiz/shared');
const { makeTopicSet } = await vi.importActual<typeof import('../db/topics.js')>('../db/topics.js');
const reg = await import('../rooms/registry.js');
const { BotStop, setBotBrain } = await import('../bot/brain.js');
const draw = await import('./engine.js');
const { drawLeak } = await import('./botLeak.js');

const STORE = { sets: ['가', '나'].map((t) => makeTopicSet({ topic: t, nameKo: `주제${t}`, kind: 'open', draw: true }, Array.from({ length: 30 }, (_, i) => ({ id: `${t}${i}`, name: `낱말${String.fromCharCode(0xac00 + i * 37)}${t}말`, draw: true })) as any)), loadedAt: 0 } as any;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 부른 것을 적고 시킨 대로 답하는 머리 */
let looks: any[], ears: any[], say: (look: any, act: (a: any) => void) => Promise<void> | void, hear: (e: any) => any, opened: any;
const SHAPE = { t: 'draw', n: '몸', k: 'oval', o: [500, 500, 260, 240] };
const brain = {
  name: 'ear',
  open: (info: any) => {
    opened = info;
    return {
      think: async (look: any, act: any) => { looks.push(look); await sleep(300); await say(look, act); },
      listen: async (e: any, first: any) => { ears.push(e); await sleep(200); const h = hear(e); if (h instanceof Error) throw h; first({ me: h.me ?? [], all: h.all ?? [] }); return { heart: h.heart ?? '', itch: h.itch ?? 0 }; },
      close: () => undefined,
    };
  },
};
let seq = 0;
function game(people = 3, rounds = 4): any {
  const id = `E${(seq += 1)}`;
  const r: any = { id, state: 'LOBBY', players: new Map(), chat: [], settings: { minigameRounds: rounds, mode: 'draw' }, bot: { name: '도담', colorIndex: 5, joinOrder: 50 }, game: { gameId: id, draw: null, botOrder: '할머니', botEnd: (n: number) => (r.paid = [...(r.paid ?? []), n]) } };
  for (let i = 1; i <= people; i += 1) r.players.set(String(i), { accountId: String(i), nickname: `사람${i}`, connected: true, score: 0, joinOrder: i });
  reg.registerRoom(r);
  return r;
}
function start(r: any, first: string): any {
  draw.startDrawGame(r, STORE, new Map());
  const run = r.game.draw;
  if (run.cur.drawer !== first) { draw.drawTestNextDrawer(r, first); run.cur.phase = 'reveal'; run.cur.phaseEndsAt = 0; draw.checkDraw(r, Date.now()); }
  expect(run.cur.drawer).toBe(first);
  for (const a of [recs, lines, chats, sent]) a.length = 0;
  looks = looks.slice(-1);
  return run;
}
const run = async (r: any, ms: number) => { for (let t = 0; t < ms; t += 100) { await vi.advanceTimersByTimeAsync(100); draw.checkDraw(r, Date.now()); } };
const said = (r: any) => r.chat.map((c: any) => c.rawNfc);
const line = (id = 'a') => ({ id, color: '#111111', width: 6, pts: [1, 1, 500, 500] });

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1_800_000_000_000);
  vi.spyOn(Math, 'random').mockReturnValue(0.5);
  reg.resetRegistryForTest();
  setBotBrain(brain as any);
  looks = []; ears = [];
  say = (look, act) => { if (look.kind === 'draw.start') { act({ t: 'word', use: 1, clue: ['멍멍이'] }); act(SHAPE); } };
  hear = () => ({});
});
afterEach(() => { vi.restoreAllMocks(); vi.clearAllTimers(); vi.useRealTimers(); setBotBrain(null); });

describe('언제 부르나', () => {
  it('온 말이면 바로 · 저희끼리 말이면 큰 머리를 안 부른다 · 던진 말은 4.5초 뒤 · 끼고 싶으면', async () => {
    const first = say;
    say = (look, act) => { if (look.call?.mail.length) act({ t: 'say', to: look.call.mail[0].who, x: '응' }); else return first(look, act); };
    const r = game();
    const g = start(r, BOT_ID);
    await run(r, 6_000);
    const n = () => looks.filter((l) => l.kind === 'draw.more').length;
    expect(n()).toBe(0);
    g.bot.hear('사람1', '점심 뭐 먹었어');
    await run(r, 1_500);
    expect([ears.length, n()]).toEqual([1, 0]);
    hear = () => ({ me: [1] });
    g.bot.hear('사람2', '힌트 좀');
    await run(r, 1_000);
    expect(looks.at(-1)).toMatchObject({ kind: 'draw.more', word: g.cur.keyword, call: { why: 'mail', mail: [{ who: '사람2', x: '힌트 좀' }] } });
    hear = () => ({ all: [1] });
    const m = n();
    g.bot.hear('사람3', '나 오늘 생일이야');
    await run(r, 3_500);
    expect(n()).toBe(m);
    await run(r, 2_500);
    expect(looks.at(-1).call).toMatchObject({ why: 'room', room: [{ x: '나 오늘 생일이야' }] });
    hear = () => ({ heart: '웃겨서', itch: 10 });
    g.bot.hear('사람3', 'ㅋㅋㅋ');
    await run(r, 3_000);
    expect(looks.some((l) => l.call?.heart === '웃겨서')).toBe(true);
  });
  it('답을 못 받은 말은 한 번만 다시 부른다', async () => {
    const r = game();
    const g = start(r, BOT_ID);
    await run(r, 5_000);
    hear = () => ({ me: [1] });
    g.bot.hear('사람2', '도담아');
    await run(r, 5_000);
    const mails = looks.filter((l) => l.call?.why === 'mail');
    expect(mails.map((l) => l.call.again.length)).toEqual([0, 1]);
  });
  it('밑그림을 받는 동안에도 온 말에 답한다 — 낱말을 정한 뒤부터', async () => {
    say = async (look, act) => {
      if (look.kind === 'draw.start') { await sleep(1_500); act({ t: 'word', use: 1 }); act(SHAPE); await sleep(6_000); act({ ...SHAPE, n: '끝' }); }
      else act({ t: 'say', to: '사람2', x: '기다려 봐' });
    };
    hear = () => ({ me: [1] });
    const r = game();
    const g = start(r, BOT_ID);
    g.bot.hear('사람2', '도담아 뭐 그려');
    await run(r, 1_200);
    expect(ears.length).toBe(0);
    await run(r, 2_300);
    expect(said(r)).toContain('기다려 봐');
    expect(g.cur.drawer).toBe(BOT_ID);
  });
  it('★ R185 — 답이 공개된 5초에도 듣고 답한다 · 다음 그림까지 묵지 않는다', async () => {
    say = (look, act) => { if (look.call?.mail.length) act({ t: 'say', to: look.call.mail[0].who, x: '아깝다' }); };
    hear = () => ({ me: [1] });
    const r = game();
    const g = start(r, '1');
    await run(r, 1_000);
    g.cur.phaseEndsAt = Date.now();
    await run(r, 300);
    expect(g.cur.phase).toBe('reveal');
    g.bot.hear('사람2', '도담아 넌 뭔지 알았어?');
    await run(r, 1_500);
    expect(g.cur.phase).toBe('reveal');
    expect(looks.at(-1)).toMatchObject({ kind: 'draw.table', word: g.cur.keyword, king: false });
    expect(said(r)).toEqual(['아깝다']);
  });
  it('★ R185 — 공개 끝에 온 말의 답은 다음 그림이 열려도 나간다 · 다음이 도담 차례여도', async () => {
    const first = say;
    say = async (look, act) => { if (look.kind === 'draw.table') { await sleep(2_500); act({ t: 'say', to: '사람2', x: '난 몰랐어' }); } else if (look.kind === 'draw.start') { await sleep(6_000); return first(look, act); } };
    hear = () => ({ me: [1] });
    const r = game();
    const g = start(r, '1');
    draw.drawTestNextDrawer(r, BOT_ID);
    await run(r, 500);
    g.cur.phaseEndsAt = Date.now();
    await run(r, 3_500);
    expect(g.cur.phase).toBe('reveal');
    g.bot.hear('사람2', '도담아 넌 뭔지 알았어?');
    await run(r, 1_800);
    expect([g.cur.phase, g.cur.drawer]).toEqual(['draw', BOT_ID]);
    await run(r, 2_200);
    expect(said(r)).toEqual(['난 몰랐어']);
    expect(looks.filter((l) => l.kind === 'draw.table')).toHaveLength(1);
  });
  it('★ R185 — 방금 한 말에 든 답을 또 찍지 않는다', async () => {
    say = (look, act) => { if (look.call?.mail.length) { act({ t: 'say', to: '사람2', x: '갈비! 침 고였어' }); act({ t: 'guess', x: '갈비' }); } };
    hear = () => ({ me: [1] });
    const r = game();
    const g = start(r, '1');
    draw.drawStroke(r, '1', line());
    g.bot.hear('사람2', '도담아 뭐 같아');
    await run(r, 3_000);
    expect(said(r)).toEqual(['갈비! 침 고였어']);
  });
  it('★ R185 — 그림을 보고 꺼내려던 혼잣말보다 온 말이 먼저다', async () => {
    let undone = 0;
    const open = brain.open;
    setBotBrain({ ...brain, open: (i: any) => ({ ...open(i), undo: () => { undone += 1; } }) } as any);
    say = async (look, act) => {
      if (look.call?.mail.length) act({ t: 'say', to: '사람2', x: '응 보고 있어' });
      else if (look.kind === 'draw.guess') { await sleep(3_000); act({ t: 'say', x: '저 선은 뭐야' }); }
    };
    const r = game();
    const g = start(r, '1');
    draw.drawStroke(r, '1', line());
    await run(r, 5_300);
    expect(looks.at(-1).call.why).toBe('look');
    hear = () => ({ me: [1] });
    g.bot.hear('사람2', '도담아 보고 있어?');
    await run(r, 1_500);
    expect([undone, said(r)]).toEqual([1, ['응 보고 있어']]);
    await run(r, 3_000);
    expect(said(r)).not.toContain('저 선은 뭐야');
  });
  it('★ R185 — 두 사람이 물었는데 한 사람에게만 답했으면 다른 사람의 말을 다시 챙긴다', async () => {
    say = (look, act) => { if (look.call?.mail.length) act({ t: 'say', to: look.call.mail[0].who, x: `${look.call.mail[0].who} 답` }); };
    hear = () => ({ me: [1, 2] });
    const r = game();
    const g = start(r, '1');
    g.bot.hear('사람2', '도담아 뭐 같아');
    g.bot.hear('사람3', '도담 넌 어디 살아');
    await run(r, 4_000);
    expect(said(r)).toEqual(['사람2 답', '사람3 답']);
  });
  it('듣기가 안 되면 이름을 부른 말만 챙긴다', async () => {
    hear = () => new Error('고장');
    const r = game();
    const g = start(r, BOT_ID);
    await run(r, 4_000);
    g.bot.hear('사람1', '배고파');
    g.bot.hear('사람2', '도담 어디 갔어');
    await run(r, 1_500);
    expect(looks.at(-1).call.mail.map((l: any) => l.who)).toEqual(['사람2']);
    expect(g.bot.alive).toBe(true);
  });
  it('들어오고 나간 사람을 소식으로 · 명단은 시작할 때 것', async () => {
    const r = game();
    start(r, BOT_ID);
    expect(opened).toMatchObject({ people: ['사람1', '사람2', '사람3'], order: '할머니' });
    await run(r, 4_000);
    r.players.delete('3');
    r.players.set('4', { accountId: '4', nickname: '새사람', connected: true, score: 0, joinOrder: 9 });
    hear = () => ({ me: [1] });
    await run(r, 200);
    r.game.draw.bot.hear('새사람', '도담 안녕');
    await run(r, 1_000);
    expect(looks.find((l) => l.kind === 'draw.more').lines.map((l: any) => l.x)).toEqual(expect.arrayContaining(['새사람 님이 들어왔다', '사람3 님이 나갔다']));
  });
});

describe('말', () => {
  it('답이 비친 말 · 단서 낱말은 막고 다시 받아치게 한다(까닭을 알려 준다)', async () => {
    let k = 0;
    say = (look, act) => {
      if (look.kind === 'draw.start') { act({ t: 'word', use: 1, clue: ['멍멍이'] }); act(SHAPE); } else act({ t: 'say', to: '사람2', x: ['이건 멍멍이 비슷해', '멀리 있는 거야'][k++] ?? '음' });
    };
    const r = game();
    const g = start(r, BOT_ID);
    await run(r, 4_000);
    hear = () => ({ me: [1] });
    g.bot.hear('사람2', '힌트');
    await run(r, 4_000);
    expect(chats[0]).toEqual(['reject', '이건 멍멍이 비슷해']);
    expect(said(r)).toEqual(['멀리 있는 거야']);
    expect(looks.at(-1).lines).toEqual(expect.arrayContaining([expect.objectContaining({ blocked: true, to: '사람2' })]));
  });
  it('추측은 띄엄띄엄 · 맞히면 승리의 한마디로 한 번 부르고 · 그 뒤 추측은 없다', async () => {
    const r = game();
    let g: any;
    say = (look, act) => {
      if (look.kind !== 'draw.guess') return;
      if (look.noticed) { act({ t: 'say', x: '이겼다' }); act({ t: 'guess', x: '또' }); } else for (const x of ['하나', '둘', g.cur.keyword]) act({ t: 'guess', x });
    };
    g = start(r, '1');
    draw.drawStroke(r, '1', line());
    await run(r, 5_700);
    expect(said(r)).toEqual(['하나']);
    await run(r, 6_500);
    expect(lines.filter((l) => /알아챘다/.test(l))).toHaveLength(1);
    await run(r, 1_500);
    expect(looks.at(-1)).toMatchObject({ noticed: true, call: { cheer: true } });
    expect(said(r)).toEqual(['하나', '이겼다']);
    await run(r, 8_000);
    expect(said(r)).not.toContain('또');
    expect(looks.filter((l) => l.call?.cheer)).toHaveLength(1);
  });
  it('두 번 틀리고 그림이 달라지면 새 눈으로 다시 본다', async () => {
    say = (look, act) => { if (look.kind === 'draw.guess' && looks.length < 4) act({ t: 'guess', x: `오답${looks.length}` }); if (look.kind === 'draw.fresh') act({ t: 'guess', x: '새 눈의 답' }); };
    const r = game();
    start(r, '1');
    for (let i = 0; i < 5; i += 1) { draw.drawStroke(r, '1', line(`s${i}`)); await run(r, 6_000); }
    const f = looks.filter((l) => l.kind === 'draw.fresh');
    expect(f.length).toBeGreaterThan(0);
    expect(f[0].misses.length).toBeGreaterThanOrEqual(2);
    expect(Object.keys(f[0]).sort()).toEqual(['kind', 'misses', 'picture']);
    expect(said(r)).toContain('새 눈의 답');
  });
  it('답이 새는 말 가르기', () => {
    const leak = (x: string, word = '돌하르방', o: any = {}) => drawLeak(x, { word, topic: '사물', said: '', clue: [], ...o });
    for (const x of ['돌하르방이야', '돌 하르 방', 'ㄷㅎㄹㅂ', '네 글자야', '4글자', '첫 글자가 궁금해?', '하르?', '"돌"', '돌… 까지만', '방']) expect([x, leak(x)]).toEqual([x, true]);
    for (const x of ['제주도에서 봤어', '세 글자야', '돌… 도 아니고', '코가 크다', '방금 봤잖아 코']) expect([x, leak(x)]).toEqual([x, false]);
    expect(leak('하르 뭐라고?', '돌하르방', { said: '하르방인가' })).toBe(false);
    expect(leak('제주 할아버지', '돌하르방', { clue: ['제주할아버지'] })).toBe(true);
  });
});

describe('시계 · 멈춤 · 값', () => {
  it('도담 차례의 120초는 첫 획부터', async () => {
    say = async (look, act) => { if (look.kind === 'draw.start') { await sleep(8_000); act({ t: 'word', use: 1 }); act(SHAPE); } };
    const r = game();
    const g = start(r, BOT_ID);
    const t0 = Date.now();
    expect(draw.drawView(r, '1')!.botHold).toBe(true);
    await run(r, 11_000);
    expect(draw.drawView(r, '1')!.botHold).toBe(false);
    expect(g.cur.botFirstMs).toBeGreaterThan(8_000);
    expect(g.cur.phaseEndsAt).toBe(t0 + g.cur.botFirstMs + DRAW.ROUND_MS);
    g.cur.phaseEndsAt = Date.now();
    await run(r, 3_000);
    expect(recs[0]).toMatchObject({ played: true, firstMs: g.gallery.length ? expect.any(Number) : null });
  });
  it.each([['말', 'think'], ['듣기', 'listen']])('막히면(%s) 그 자리에서 멈추고 · 남은 그림은 진행됨이 아니다 · 정산은 한 번', async (_n, where) => {
    const r = game(2, 4);
    const g = start(r, BOT_ID);
    await run(r, 4_000);
    g.cur.phaseEndsAt = Date.now();
    await run(r, 5_400); // 한 문제 끝 → 사람 차례
    expect(g.bot.played).toBe(1);
    if (where === 'think') { say = () => { throw new BotStop('cap'); }; hear = () => ({ me: [1] }); } else hear = () => new BotStop('cap');
    g.bot.hear('사람1', '도담아');
    await run(r, 1_500);
    expect(g.bot.alive).toBe(false);
    const n = looks.length + ears.length;
    for (let i = 0; i < 60 && !r.finished && !g.king; i += 1) { if (g.cur.phase === 'draw') draw.drawGiveUp(r, g.cur.drawer); g.bot.hear('사람1', '도담아'); await run(r, 500); }
    expect(looks.length + ears.length).toBe(n);
    g.bot.end();
    g.bot.end();
    expect(r.paid).toEqual([1]);
    expect(recs.filter((x) => x.played).length).toBe(1);
    expect(recs.at(-1)).toMatchObject({ played: false, why: '도담이 멎음' });
  });
  it('머리가 한 번도 제대로 못 답했으면 한 문제도 안 받는다', async () => {
    say = () => { throw new Error('고장'); };
    const r = game(2, 2);
    const g = start(r, '1');
    draw.drawGiveUp(r, '1');
    await run(r, 5_300);
    g.bot.end();
    expect(r.paid).toEqual([0]);
  });
});

// ★★★ R188 — 아껴 부르기: 그림만 바뀐 것은 눈이 · 말 머리는 말을 걸었거나 오래 조용할 때만
describe('아껴 부르기', () => {
  const lean = { ...brain, open: (info: any) => ({ ...brain.open(info), lean: true }) };
  const play = async (b: any) => {
    setBotBrain(b);
    say = (look, act) => { if (look.kind === 'draw.fresh') act({ t: 'guess', x: `찍기${looks.length}` }); };
    const r = game();
    start(r, '1');
    for (let i = 0; i < 6; i += 1) { draw.drawStroke(r, '1', { ...line(`s${i}`), round: r.game.draw.cur.no }); await run(r, 5_000); }
    return { r, kinds: looks.map((l) => (l.kind === 'draw.guess' ? l.call.why : l.kind)) };
  };
  it('그림이 바뀌면 눈만 부르고 · 혼잣말은 뜸하게', async () => {
    const { r, kinds } = await play(lean);
    expect(kinds.filter((k) => k === 'draw.fresh').length).toBeGreaterThanOrEqual(5);
    expect(kinds).not.toContain('look');
    const idle = kinds.filter((k) => k === 'idle').length;
    expect(idle).toBeGreaterThanOrEqual(1);
    expect(idle).toBeLessThanOrEqual(2);
    expect(said(r).some((x: string) => x.startsWith('찍기'))).toBe(true);
  });
  it('거의 안 바뀐 그림은 펜이 멎은 뒤에 한 번만 다시 본다 · 온 말이 있으면 말 머리가 먼저', async () => {
    setBotBrain(lean);
    say = () => undefined;
    const r = game();
    start(r, '1');
    const no = r.game.draw.cur.no, n = () => looks.filter((l) => l.kind === 'draw.fresh').length;
    draw.drawStroke(r, '1', { ...line('a'), round: no });
    await run(r, 2_000);
    expect(n()).toBe(0); // 첫 획만 보고 찍지 않는다
    await run(r, 1_000);
    expect(n()).toBe(1);
    for (let i = 0; i < 7; i += 1) { draw.drawStroke(r, '1', { ...line(`b${i}`), pts: [1, 1, 3, 3], round: no }); await run(r, 1_000); }
    expect(n()).toBe(1);
    await run(r, 4_000);
    expect(n()).toBe(2);
    await run(r, 9_000);
    expect(n()).toBe(3); // 못 맞힌 채 멎은 그림은 새 눈으로 다시
    await run(r, 60_000);
    expect(n()).toBe(6); // 네 번까지
  });
  it('끄면 전처럼 말 머리가 본다', async () => expect((await play(brain)).kinds).toContain('look'));
});
