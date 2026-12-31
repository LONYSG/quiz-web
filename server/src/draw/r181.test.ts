// ★★★ R181 — 사람이 제시어를 바꾸면(drawReroll) 도담도 새 그림으로 시작한다: 알아챔 · 앞 오답 · 기다리던 추측 · 혼자 남음
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const lines: string[] = [], chats: any[] = [];
vi.mock('../rooms/emit.js', () => ({ emitRoom: () => undefined, emitRoomPerPlayer: () => undefined, emitToPlayer: () => undefined }));
vi.mock('../rooms/systemChat.js', () => ({ broadcastSystem: (_r: any, t: string) => void lines.push(t) }));
vi.mock('../game/question.js', () => ({ broadcastPlayers: () => undefined, finishGame: (room: any, reason: string) => { if (room.finished) return; room.finished = reason; room.state = 'GAME_RESULT'; room.game.draw.bot?.end(); } }));
vi.mock('../db/draw.js', () => ({ insertDrawRound: async () => undefined, recordDrawExperience: async () => undefined, recordDrawKing: async () => undefined, insertBotRound: async () => undefined }));
vi.mock('../chatlog/log.js', () => ({ chatContext: () => ({}), noteBotChat: (_c: any, x: string, kind: string) => void chats.push([kind, x]) }));

const { makeTopicSet } = await vi.importActual<typeof import('../db/topics.js')>('../db/topics.js');
const reg = await import('../rooms/registry.js');
const { setBotBrain } = await import('../bot/brain.js');
const draw = await import('./engine.js');
const { BOT_PLAY } = await import('./bot.js');

const STORE = { sets: ['가', '나'].map((t) => makeTopicSet({ topic: t, nameKo: `주제${t}`, kind: 'open', draw: true }, Array.from({ length: 30 }, (_, i) => ({ id: `${t}${i}`, name: `낱말${String.fromCharCode(0xac00 + i * 37)}${t}말`, draw: true })) as any)), loadedAt: 0 } as any;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let looks: any[], say: (look: any, act: (a: any) => void) => void;
const brain = {
  name: 'r181',
  open: () => ({
    think: async (look: any, act: any) => { looks.push({ ...look, at: Date.now() }); await sleep(300); say(look, act); },
    listen: async (_e: any, first: any) => { first({ me: [], all: [] }); return { heart: '', itch: 0 }; },
    close: () => undefined,
  }),
};
let seq = 0;
function start(people: number): any {
  const id = `R${(seq += 1)}`;
  const r: any = { id, state: 'LOBBY', players: new Map(), chat: [], settings: { minigameRounds: 4, mode: 'draw' }, bot: { name: '도담', colorIndex: 5, joinOrder: 50 }, game: { gameId: id, draw: null } };
  for (let i = 1; i <= people; i += 1) r.players.set(String(i), { accountId: String(i), nickname: `사람${i}`, connected: true, score: 0, joinOrder: i });
  reg.registerRoom(r);
  draw.startDrawGame(r, STORE, new Map());
  const g = r.game.draw;
  if (g.cur.drawer !== '1') { draw.drawTestNextDrawer(r, '1'); g.cur.phase = 'reveal'; g.cur.phaseEndsAt = 0; draw.checkDraw(r, Date.now()); }
  expect(g.cur.drawer).toBe('1');
  lines.length = chats.length = 0;
  looks = [];
  return r;
}
const run = async (r: any, ms: number) => { for (let t = 0; t < ms; t += 100) { await vi.advanceTimersByTimeAsync(100); draw.checkDraw(r, Date.now()); } };
let sid = 0;
const line = (r: any) => draw.drawStroke(r, '1', { id: `s${(sid += 1)}`, color: '#111111', width: 6, pts: [1, 1, 500, 100 + sid] });
const said = (r: any) => r.chat.map((c: any) => c.rawNfc);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1_800_000_000_000);
  vi.spyOn(Math, 'random').mockReturnValue(0.5);
  reg.resetRegistryForTest();
  setBotBrain(brain as any);
  looks = [];
  say = () => undefined;
});
afterEach(() => { vi.restoreAllMocks(); vi.clearAllTimers(); vi.useRealTimers(); setBotBrain(null); });

describe('사람이 제시어를 바꾼 뒤의 도담', () => {
  it('① 알아챈 뒤 바꾸면 새 답을 다시 추측한다', async () => {
    const r = start(3), g = r.game.draw;
    say = (l, act) => l.kind === 'draw.guess' && act({ t: 'guess', x: g.cur.keyword });
    line(r);
    await run(r, 7_000);
    expect(lines.filter((l) => l.includes('알아챘다')).length).toBe(1);
    expect(draw.drawReroll(r, '1')).toBe('ok');
    expect(draw.drawView(r, '2')!.botNoticed).toBe(false);
    line(r);
    await run(r, 12_000);
    expect(lines.filter((l) => l.includes('알아챘다')).length).toBe(2);
  });
  it('② 오답 여럿 뒤 바꾸면 앞 오답에 묶이지 않는다', async () => {
    const r = start(3);
    const words = ['우산', '모자', '버섯'];
    say = (l, act) => l.kind === 'draw.guess' && words.length && act({ t: 'guess', x: words.shift() });
    for (let i = 0; i < 4; i += 1) { line(r); await run(r, 6_500); }
    expect(said(r)).toEqual(expect.arrayContaining(['우산', '모자']));
    draw.drawReroll(r, '1');
    looks = [];
    say = (l, act) => l.kind === 'draw.guess' && act({ t: 'guess', x: '우산' });
    const n = said(r).filter((x: string) => x === '우산').length;
    line(r);
    await run(r, 12_000);
    expect(looks.find((l) => l.kind === 'draw.guess').misses).toEqual([]);
    expect(looks.some((l) => l.kind === 'draw.fresh')).toBe(false);
    expect(said(r).filter((x: string) => x === '우산').length).toBe(n + 1);
  });
  it('③ 추측이 기다리는 중에 바꾸면 옛 추측은 나오지 않는다', async () => {
    const r = start(3);
    say = (l, act) => { if (l.kind === 'draw.guess') { act({ t: 'guess', x: '우산' }); act({ t: 'guess', x: '모자' }); } };
    line(r);
    while (!said(r).includes('우산')) await run(r, 100);
    expect(said(r)).not.toContain('모자');
    say = () => undefined;
    draw.drawReroll(r, '1');
    line(r);
    await run(r, 10_000);
    expect(said(r)).not.toContain('모자');
  });
  it('★ R182 — 바꿔도 한 차례에 부르는 상한은 다시 차지 않는다(다음 차례에는 찬다)', async () => {
    const r = start(3), bot = r.game.draw.bot as any;
    line(r);
    await run(r, 7_000);
    const n = bot.calls;
    expect(n).toBeGreaterThan(0);
    bot.eyes.n = 2;
    draw.drawReroll(r, '1');
    expect([bot.calls, bot.eyes.n]).toEqual([n, 2]);
    bot.calls = BOT_PLAY.CALLS;
    looks = [];
    line(r);
    await run(r, 12_000);
    expect(looks.length).toBe(0);
    bot.begin(r.game.draw.cur, null);
    expect(bot.eyes.n).toBe(0);
    expect(bot.calls).toBeLessThan(2);
  });
  it('④ 알아챈 뒤 바꾸고 맞힐 사람이 나가면 새 그림을 보지도 않고 끝내지 않는다', async () => {
    const r = start(2), g = r.game.draw;
    say = (l, act) => l.kind === 'draw.guess' && act({ t: 'guess', x: g.cur.keyword });
    line(r);
    await run(r, 7_000);
    expect(lines.some((l) => l.includes('알아챘다'))).toBe(true);
    draw.drawReroll(r, '1');
    say = () => undefined;
    r.players.get('2').connected = false;
    await run(r, BOT_PLAY.ALONE_MS + 3_000);
    expect(g.cur.phase).toBe('draw');
    expect(g.cur.botSolvedMs).toBeUndefined();
  });
});
