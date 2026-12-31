// ★★★ R185 — 게임 밖의 도담: 불린 직후 인사 · 로비에서 답 · 게임으로 넘기고 이어받기 · 값의 뚜껑 · 부르지 않는 때
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const chat: string[] = [];
vi.mock('./emit.js', async (o) => ({ ...(await o<any>()), emitRoom: (_r: any, e: string, p: any) => { if (e === 'chat.message') chat.push(`${p.nickname}: ${p.text}`); }, emitRoomPerPlayer: () => undefined, emitToPlayer: () => undefined }));
vi.mock('../chatlog/log.js', () => ({ chatContext: () => ({}), noteBotChat: () => undefined }));
const reg = await import('./registry.js');
const { setBotBrain, BotStop } = await import('../bot/brain.js');
const { postChat } = await import('./post.js');
const { tickLounge, LOUNGE, purseLeft, refillPurse } = await import('./lounge.js');
const { setBotSettingsForTest } = await import('../bot/settings.js');

let opened: any[], looks: any[], notes: string[], say: (l: any) => any[] | Error, me: (x: string) => number[], cost: number, closed: number, undone: number;
const brain: any = {
  name: 'x', open: () => null,
  lounge: (info: any) => {
    opened.push(info);
    return {
      note: (l: any) => void notes.push(l.who ? `${l.who}: ${l.x}` : `[${l.x}]`),
      undo: () => void (undone += 1),
      close: () => void (closed += 1),
      listen: async (e: any, first: any) => { await new Promise((r) => setTimeout(r, 1000)); info.onSpend(cost / 20); first({ me: e.lines.filter((l: any) => l.who && !l.own).flatMap((l: any, i: number) => (me(l.x).length ? [i + 1] : [])), all: [] }); return { heart: '', itch: 0 }; },
      think: async (l: any, act: any) => { looks.push(l); await new Promise((r) => setTimeout(r, 1500)); info.onSpend(cost); const a = say(l); if (a instanceof Error) throw a; a.forEach(act); },
    };
  },
};
let r: any, n = 0;
const go = async (ms: number) => { for (let t = 0; t < ms; t += 100) { tickLounge(r, Date.now()); await vi.advanceTimersByTimeAsync(100); } };
const talk = (i: number, x: string) => postChat(r, r.players.get(`p${i}`), x);
const seat = () => { r.bot = { name: '도담', colorIndex: 5, joinOrder: 9 }; };
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1_800_000_000_000);
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  reg.resetRegistryForTest();
  setBotSettingsForTest({});
  setBotBrain(brain);
  chat.length = 0;
  opened = []; looks = []; notes = []; cost = 0.004; closed = undone = 0;
  say = (l) => (l.kind === 'lounge.greet' ? [{ t: 'chat', x: '나 왔다' }] : l.call.mail.length ? [{ t: 'chat', to: l.call.mail[0].who, x: `${l.call.mail[0].who} 답` }] : [{ t: 'none' }]);
  me = (x) => (x.includes('도담') ? [1] : []);
  r = reg.createRoomObject(`L${(n += 1)}`, '방', 'p0');
  r.settings = { ...r.settings, mode: 'draw', minigameRounds: 5 };
  for (let i = 0; i < 2; i += 1) reg.addPlayer(r, `p${i}`, `사람${i}`, `s${i}`);
  reg.registerRoom(r);
  refillPurse('p0');
});
afterEach(() => { setBotBrain(null); r.lounge?.close(); vi.clearAllTimers(); vi.restoreAllMocks(); vi.useRealTimers(); });

it('앉자마자 한 번 인사한다 — 앞서 나눈 말과 방에 보이는 것을 알고', async () => {
  talk(1, '오늘 뭐 하지');
  await go(500);
  expect(opened).toHaveLength(0);
  seat();
  await go(2_000);
  expect(chat).toEqual(['사람1: 오늘 뭐 하지', '도담: 나 왔다']);
  expect(notes[0]).toBe('사람1: 오늘 뭐 하지');
  expect(looks[0].scene).toBe('로비 · 고른 게임 캐치마인드 5문제 · 방 이름 "방" · 방에 있는 사람 사람0, 사람1 · 방장 사람0');
  await go(30_000);
  expect(looks).toHaveLength(1); // 조용한 로비는 부르지 않는다
});
it('로비에서 부른 말에 답한다 · 두 사람이 물으면 둘 다', async () => {
  seat();
  await go(2_500);
  talk(0, '도담아 몇 살이야');
  talk(1, '도담 넌 그림 잘 그려?');
  await go(6_000);
  expect(chat.slice(-2)).toEqual(['도담: 사람0 답', '도담: 사람1 답']);
});
it('게임이 시작되면 하던 것을 거두고 앞 얘기와 못 답한 말을 넘긴다 · 게임 중에는 부르지 않고 듣기만 · 끝나면 이어서', async () => {
  seat();
  await go(2_500);
  talk(0, '도담아 준비됐어?');
  await go(1_500);
  expect(looks).toHaveLength(2);
  const got = r.lounge.leave();
  expect(undone).toBe(1);
  expect(got.mail.map((l: any) => l.x)).toEqual(['도담아 준비됐어?']);
  expect(got.lines.map((l: any) => l.x)).toEqual(['게임을 시작하기 전에 방에서 나눈 말', '나 왔다', '도담아 준비됐어?', '이제 게임이 시작됐다']);
  r.state = 'DRAW';
  talk(1, '도담 뭐 그려');
  await go(5_000);
  expect(looks).toHaveLength(2);
  r.state = 'GAME_RESULT';
  r.result = { endReason: 'completed', ranking: [{ nickname: '사람1', score: 3 }, { nickname: '사람0', score: 1 }] };
  r.lounge.back([{ who: '사람1', x: '도담 개트롤', at: Date.now() }]);
  await go(3_000);
  expect(chat.at(-1)).toBe('도담: 사람1 답');
  expect(looks.at(-1).scene).toContain('점수 사람1 3, 사람0 1');
  expect(notes).toContain('사람1: 도담 뭐 그려');
});
it('값의 뚜껑 — 다 쓰면 조용해지고 · 뺐다 다시 불러도 같은 지갑 · 게임을 끝내면 가득 찬다', async () => {
  cost = LOUNGE.USD / 4;
  seat();
  for (let i = 0; i < 12; i += 1) { talk(0, `도담아 ${i}`); await go(4_500); }
  const at = looks.length;
  expect(at).toBeLessThanOrEqual(6);
  expect(purseLeft('p0')).toBeGreaterThan(-LOUNGE.USD / 2);
  seat(); // 새 자리
  talk(0, '도담아 또 왔네');
  await go(8_000);
  expect(looks.length).toBe(at);
  r.state = 'DRAW'; await go(200);
  r.state = 'GAME_RESULT'; r.result = { endReason: 'completed', ranking: [] };
  await go(200);
  talk(0, '도담아 재밌었다');
  await go(5_000);
  expect(looks.length).toBeGreaterThan(at);
});
it('사람이 모두 끊긴 방 · 도담이 빠진 방에서는 부르지 않는다', async () => {
  seat();
  for (const p of r.players.values()) p.connected = false;
  await go(5_000);
  expect(looks).toHaveLength(0);
  for (const p of r.players.values()) p.connected = true;
  await go(500);
  expect(looks).toHaveLength(1);
  r.bot = null;
  await go(3_000);
  expect([r.lounge, closed, chat]).toEqual([undefined, 1, []]);
});
it('주문을 바꾸면 그 배역으로 다시 열고 인사는 되풀이하지 않는다', async () => {
  seat();
  await go(2_500);
  r.botOrder = { text: '늙은 선장', on: true, by: 'p0' };
  talk(1, '도담아 안녕');
  await go(4_000);
  expect(opened.map((o) => o.order)).toEqual([null, '늙은 선장']);
  expect(looks.map((l) => l.kind)).toEqual(['lounge.greet', 'lounge.talk']);
  expect(chat.at(-1)).toBe('도담: 사람1 답');
});
it('막히거나 잇달아 실패하면 쉰다 — 방은 그대로', async () => {
  say = () => new BotStop('cap');
  seat();
  await go(20_000);
  expect(looks).toHaveLength(1);
  say = () => [{ t: 'chat', x: '왔다' }];
  talk(0, '도담아');
  await go(50_000);
  expect(looks.length).toBeGreaterThan(1);
});
it('★ R186 — 인사를 쓰는 사이 반기면 그 말까지 보고 한 번만 인사한다', async () => {
  say = (l) => (l.kind === 'lounge.greet' ? [{ t: 'chat', x: l.call.mail.length ? '나 왔다ㅋㅋ 반갑' : '나 왔다', ...(l.call.mail.length ? { to: '사람1' } : {}) }] : [{ t: 'chat', to: '사람1', x: '또 인사' }]);
  seat();
  await go(900);
  talk(1, '오 도담 왔네');
  await go(12_000);
  expect(chat).toEqual(['사람1: 오 도담 왔네', '도담: 나 왔다ㅋㅋ 반갑']);
  expect([looks.map((l) => l.kind), undone]).toEqual([['lounge.greet', 'lounge.greet'], 1]);
});
it('★ R186 — 방에 던진 말에 끼려던 말: 그사이 친구가 받았으면 거두고 다시 본다', async () => {
  seat();
  await go(4_000);
  me = () => [];
  const mind = r.lounge.ear;
  talk(0, '이 방 이름 누가 지음');
  await go(200);
  mind.heart = '궁금해서';
  say = (l) => (l.call.heart ? [{ t: 'chat', x: '내가 지었나' }] : [{ t: 'none' }]);
  await go(600);
  talk(1, '내가');
  await go(1_500);
  expect(undone).toBe(1);
  say = () => [{ t: 'none' }];
  await go(6_000);
  expect(chat.filter((x) => x.startsWith('도담'))).toEqual(['도담: 나 왔다']);
});
