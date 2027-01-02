// ★★★ R178 — 봇 자리: 넣기 거절 까닭 · 방장 바뀜 · 방식 · 끄기 · 정원 · 색 · 설정 고장
import { beforeEach, describe, expect, it, vi } from 'vitest';

const sent: { to: string; event: string; payload: any }[] = [];
const lines: string[] = [];
vi.mock('./emit.js', async (orig) => ({
  ...(await orig<typeof import('./emit.js')>()),
  emitRoom: () => undefined,
  emitToPlayer: (p: any, event: string, payload: any) => { sent.push({ to: p.accountId, event, payload }); },
}));
vi.mock('./systemChat.js', () => ({ broadcastSystem: (_r: any, t: string) => { lines.push(t); } }));
vi.mock('../db/rooms.js', () => ({ updateRoomHost: async () => undefined }));
const query = vi.fn();
vi.mock('../db/pool.js', () => ({ query: (...a: unknown[]) => query(...a) }));

const { DEFAULT_BOT_SETTINGS } = await import('@quiz/shared');
const reg = await import('./registry.js');
const bot = await import('./bot.js');
const set = await import('../bot/settings.js');
const { transferHost } = await import('./host.js');
const { setBotBrain } = await import('../bot/brain.js');
const { fakeBrain } = await import('../bot/fake.js');
const { buildSnapshot } = await import('./snapshot.js');
const { listItemOf } = await import('../gongbang/index.js');

const join = (r: any, id: string, o: { friend?: boolean; guest?: boolean } = {}) =>
  reg.addPlayer(r, id, `이름${id}`, `s${id}`, null, { isGuest: o.guest === true, guestColor: null }, o.friend !== false);
/** 캐치마인드 방 · 방장 '1'(지인) + 사람 n-1 */
function room(n = 2, max?: number): any {
  const r: any = reg.createRoomObject(reg.generateRoomId(), '방', '1');
  r.settings.mode = 'draw';
  if (max) r.maxPlayers = max;
  reg.registerRoom(r);
  for (let i = 1; i <= n; i += 1) join(r, String(i));
  return r;
}

const { setMoneyForTest } = await import('../bot/money.js');
beforeEach(() => {
  reg.resetRegistryForTest();
  set.setBotSettingsForTest({ open: 'friends' });
  setBotBrain(fakeBrain); // ★ R179 — 머리가 있어야 부를 수 있다
  setMoneyForTest({ spent: 0, shut: null }); // ★ R180 — 이번 달 쓴 돈을 센 뒤라야 부를 수 있다
  sent.length = 0;
  lines.length = 0;
  query.mockReset();
});

describe('넣기', () => {
  it('지인 방장 — 앉고 · 한 줄 · 방장에게만 단추', () => {
    const r = room();
    expect(bot.addBot(r, '1')).toBeNull();
    expect(r.bot.name).toBe('도담');
    expect(lines).toEqual(['AI 도담 님이 입장했습니다.']);
    const last = (id: string) => sent.filter((s) => s.to === id && s.event === 'room.bot').at(-1)!.payload;
    expect(last('1')).toMatchObject({ canAdd: true, seat: { name: '도담' } });
    expect(last('2')).toMatchObject({ canAdd: false, seat: { name: '도담' } });
    expect(r.players.size).toBe(2);
  });
  const cases: [string, string, (r: any) => string | void][] = [
    ['방장 아님', 'not_host', () => '2'],
    ['지인 아님', 'closed', (r) => { r.players.get('1').isFriend = false; }],
    ['손님', 'closed', (r) => { r.players.get('1').isGuest = true; }],
    ['머리 없음(켜져 있어도)', 'closed', () => setBotBrain(null)],
    ['꺼짐', 'closed', () => set.setBotSettingsForTest({ open: 'off' })],
    ['나만인데 다른 계정', 'closed', () => set.setBotSettingsForTest({ open: 'owner', ownerId: '99' })],
    ['다른 방식', 'mode', (r) => { r.settings.mode = 'quiz'; }],
    ['게임 중', 'state', (r) => { r.state = 'DRAW'; }],
    ['카운트다운', 'state', (r) => { r.state = 'COUNTDOWN'; }],
    ['시작 처리 중', 'state', (r) => { r.startingGame = true; }],
    ['이미 있음', 'already', (r) => { bot.addBot(r, '1'); }],
    ['꽉 참', 'full', (r) => { r.maxPlayers = 2; }],
  ];
  it.each(cases)('거절 — %s', (_n, why, arrange) => {
    const r = room();
    const who = arrange(r) ?? '1';
    const before = r.bot;
    expect(bot.addBot(r, who)).toBe(why);
    expect(r.bot).toBe(before);
  });
  it('나만 — 정한 계정이면 된다', () => {
    set.setBotSettingsForTest({ open: 'owner', ownerId: '1' });
    expect(bot.addBot(room(), '1')).toBeNull();
  });
  it('빼기 — 방장 · 로비만', () => {
    const r = room();
    bot.addBot(r, '1');
    expect(bot.removeBot(r, '2')).toBe('not_host');
    r.state = 'DRAW';
    expect(bot.removeBot(r, '1')).toBe('state');
    r.state = 'LOBBY';
    expect(bot.removeBot(r, '1')).toBeNull();
    expect(r.bot).toBeNull();
  });
});

describe('정원 · 색 · 목록', () => {
  it('봇 때문에 꽉 차면 사람도 못 들어온다 · 다시 붙는 사람은 된다', () => {
    const r = room(2, 3);
    bot.addBot(r, '1');
    expect(join(r, '3')).toEqual({ ok: false, reason: 'room_full' });
    expect(join(r, '2').ok).toBe(true);
    bot.removeBot(r, '1');
    expect(join(r, '3').ok).toBe(true);
  });
  it('10명 방(사람 9 + 봇) — 색이 모두 다르고 뒤에 온 사람도 봇 색을 안 받는다', () => {
    const r = room(3);
    bot.addBot(r, '1');
    for (let i = 4; i <= 9; i += 1) join(r, String(i));
    const colors = [...r.players.values()].map((p: any) => p.colorIndex).concat(r.bot.colorIndex);
    expect(new Set(colors).size).toBe(10);
    expect(join(r, '10').ok).toBe(false);
  });
  it('목록 — 찬 자리에 셈 · AI 표시 · 봇이 없으면 전과 같은 칸', () => {
    const r = room(2, 8);
    expect(listItemOf(r)).not.toHaveProperty('ai');
    bot.addBot(r, '1');
    expect(listItemOf(r)).toMatchObject({ players: 3, ai: 1, max: 8 });
  });
});

describe('방장 · 방식 · 설정이 바뀜', () => {
  it('방장 후보 · 접속 수 · 빈 방 셈에 봇이 없다', () => {
    const r = room(1);
    bot.addBot(r, '1');
    expect(reg.nextHostCandidate(r, '1')).toBeNull();
    expect(reg.activeCount(r)).toBe(1);
    reg.removePlayer(r, '1');
    expect(r.players.size).toBe(0);
    expect(r.emptySince).not.toBeNull();
  });
  it('새 방장이 지인 — 남고 단추가 옮겨 간다', () => {
    const r = room();
    bot.addBot(r, '1');
    transferHost(r, r.players.get('2'), 'handover');
    expect(r.bot).not.toBeNull();
    expect(bot.botViewFor(r, '1')!.canAdd).toBe(false);
    expect(bot.botViewFor(r, '2')!.canAdd).toBe(true);
  });
  it('새 방장이 지인 아님 — 로비면 바로 한 줄로 나간다', () => {
    const r = room();
    bot.addBot(r, '1');
    r.players.get('2').isFriend = false;
    lines.length = 0;
    transferHost(r, r.players.get('2'), 'left');
    expect(r.bot).toBeNull();
    expect(lines).toEqual(['이름2 님이 방장이 되었습니다.', 'AI 도담 님이 나갔습니다.']);
  });
  it('새 방장이 지인 아님 — 게임 중에는 남고 로비로 돌아오면 나간다', () => {
    const r = room();
    bot.addBot(r, '1');
    r.players.get('2').isFriend = false;
    for (const s of ['COUNTDOWN', 'DRAW', 'PAUSED', 'GAME_RESULT']) {
      r.state = s;
      if (s === 'DRAW') transferHost(r, r.players.get('2'), 'left');
      bot.settleBot(r);
      expect(r.bot).not.toBeNull();
    }
    r.state = 'LOBBY';
    bot.settleBot(r);
    bot.settleBot(r);
    expect(r.bot).toBeNull();
    expect(lines.filter((l) => l.includes('나갔'))).toHaveLength(1);
  });
  it('방식을 바꾸면 나간다', () => {
    const r = room();
    bot.addBot(r, '1');
    r.settings.mode = 'liar';
    bot.settleBot(r);
    expect(r.bot).toBeNull();
  });
  it('끄면 — 로비의 봇은 나가고 게임 중 방은 끝까지 · 새로 못 넣는다', () => {
    const [a, b] = [room(), reg.createRoomObject(reg.generateRoomId(), '둘', '11') as any];
    b.settings.mode = 'draw';
    reg.registerRoom(b);
    join(b, '11');
    bot.addBot(a, '1');
    bot.addBot(b, '11');
    b.state = 'DRAW';
    set.setBotSettingsForTest({ open: 'off' });
    expect(a.bot).toBeNull();
    expect(b.bot).not.toBeNull();
    expect(bot.addBot(a, '1')).toBe('closed');
  });
});

describe('방 상태(스냅샷)', () => {
  it('다시 붙은 사람 · 늦게 온 사람에게 같은 자리', () => {
    const r = room();
    bot.addBot(r, '1');
    join(r, '3');
    const seat = buildSnapshot(r, '1', 'reconnect', 0).bot!.seat;
    expect(buildSnapshot(r, '3', 'join', 0).bot!.seat).toEqual(seat);
    expect(buildSnapshot(r, '3', 'join', 0).players).toHaveLength(3);
  });
  it('꺼짐 — bot 칸 자체가 없다(방장도)', () => {
    set.setBotSettingsForTest({ open: 'off' });
    expect(buildSnapshot(room(), '1', 'join', 0)).not.toHaveProperty('bot');
  });
});

describe('설정 읽기', () => {
  it('못 읽음 · 줄 없음 · 깨진 값 = 꺼짐 · 바른 값 = 그대로', async () => {
    query.mockResolvedValueOnce({ rows: [{ value: { ...DEFAULT_BOT_SETTINGS, open: 'friends' } }] });
    expect((await set.reloadBotSettings()).open).toBe('friends');
    query.mockRejectedValueOnce(new Error('끊김'));
    expect((await set.reloadBotSettings()).open).toBe('off');
    set.setBotSettingsForTest({ open: 'friends' });
    query.mockResolvedValueOnce({ rows: [] });
    expect((await set.reloadBotSettings()).open).toBe('off');
    set.setBotSettingsForTest({ open: 'friends' });
    query.mockResolvedValueOnce({ rows: [{ value: { ...DEFAULT_BOT_SETTINGS, open: 'friends', price: -5 } }] });
    expect((await set.reloadBotSettings()).open).toBe('off');
  });
  it('먼저 시작한 읽기가 늦게 끝나도 새 값을 덮지 않는다', async () => {
    let late!: (v: unknown) => void;
    query.mockReturnValueOnce(new Promise((r) => { late = r; }));
    const old = set.reloadBotSettings();
    query.mockResolvedValueOnce({ rows: [{ value: { ...DEFAULT_BOT_SETTINGS, open: 'friends' } }] });
    await set.reloadBotSettings();
    late({ rows: [] });
    await old;
    expect(set.botSettings().open).toBe('friends');
  });
});

// ★★★ R180 — 막힘(한도 · 크레딧 · 열쇠) · 특별 주문 · 값
describe('막힘 · 주문 · 값', () => {
  it('막히면 단추는 그대로 · 누르면 정한 글만', async () => {
    const r = room();
    for (const shut of ['credit', 'key', 'model'] as const) {
      setMoneyForTest({ spent: 0, shut });
      expect(bot.botViewFor(r, '1')!.canAdd).toBe(true);
      expect(bot.addBot(r, '1')).toBe('dev');
    }
    setMoneyForTest({ spent: 100, shut: null });
    expect(bot.addBot(r, '1')).toBe('dev');
    const { BOT_REFUSE_TEXT } = await import('@quiz/shared');
    expect(BOT_REFUSE_TEXT.dev).toBe('현재 개발중인 모드입니다');
  });
  it('주문 — 쓴 방장에게만 보이고 · 켜고 끄기 · 방장이 바뀌면 안 쓴다 · 관리 설정으로 칸을 끈다', () => {
    const r = room();
    bot.addBot(r, '1');
    expect(bot.setBotOrder(r, '2', { text: 'x', on: true })).toBe('not_host');
    expect(bot.setBotOrder(r, '1', { text: `  할머니\n말투 ${'가'.repeat(300)}`, on: true })).toBeNull();
    expect(bot.botOrderOf(r)).toMatch(/^할머니 말투 가+$/);
    expect(bot.botOrderOf(r)!.length).toBe(200);
    expect(bot.botViewFor(r, '1')!.order).toMatchObject({ on: true });
    expect(JSON.stringify(bot.botViewFor(r, '2'))).not.toContain('할머니');
    bot.setBotOrder(r, '1', { text: '할머니', on: false });
    expect(bot.botOrderOf(r)).toBeNull();
    expect(bot.botViewFor(r, '1')!.order).toEqual({ text: '할머니', on: false });
    bot.setBotOrder(r, '1', { text: '할머니', on: true });
    r.state = 'DRAW';
    expect(bot.setBotOrder(r, '1', { text: '바꿈', on: true })).toBe('state');
    r.state = 'LOBBY';
    r.hostAccountId = '2';
    r.players.get('2').isFriend = true;
    expect(bot.botOrderOf(r)).toBeNull();
    expect(bot.botViewFor(r, '2')!.order).toEqual({ text: '', on: false });
    r.hostAccountId = '1';
    set.setBotSettingsForTest({ open: 'friends', orders: false });
    expect(bot.botOrderOf(r)).toBeNull();
    expect(bot.botViewFor(r, '1')!.order).toBeNull();
  });
});

// ★★★ R183 — 라이어 방: 여는 범위 · 값 · 머리가 방식마다 따로
describe('라이어', () => {
  const liarRoom = () => { const r = room(3); r.settings.mode = 'liar'; return r; };
  const open = (draw: any, liar: any) => set.setBotSettingsForTest({ open: draw, ownerId: '1', liar: { open: liar, price: 9, priceUnit: 'question', orderPrice: 2, voice: 'A', deep: false } });
  it.each([
    ['friends', 'off', null, 'mode'],
    ['off', 'friends', 'mode', null],
    ['friends', 'friends', null, null],
    ['off', 'off', 'closed', 'closed'],
    ['off', 'owner', 'mode', null],
  ])('캐치마인드 %s · 라이어 %s', (d, l, draw, liar) => {
    setBotBrain({ ...fakeBrain }, 'liar');
    open(d, l);
    expect([bot.botAddBlock(room(), '1'), bot.botAddBlock(liarRoom(), '1')]).toEqual([draw, liar]);
    setBotBrain(null, 'liar');
  });
  it('머리가 없으면 켜도 못 부른다(지금의 실 서버) · 단추도 없다 · 거절 글은 되는 방식만 말한다', () => {
    open('friends', 'friends');
    const r = liarRoom();
    expect(bot.addBot(r, '1')).toBe('mode');
    expect(bot.botRefuseText(r, '1', 'mode')).toBe('도담은 캐치마인드 방에만 들어와요.');
    expect(bot.botViewFor(r, '1')).toBeNull();
  });
  it('둘 다 열렸을 때 방식을 바꾸면 자리 · 주문은 그대로 · 값은 새 방식 것 / 닫힌 방식이면 나간다', () => {
    setBotBrain({ ...fakeBrain }, 'liar');
    open('friends', 'friends');
    const r = room(3);
    bot.addBot(r, '1');
    bot.setBotOrder(r, '1', { text: '할머니', on: true });
    const seat = r.bot;
    r.settings.mode = 'liar';
    sent.length = 0;
    bot.botModeChanged(r);
    expect(r.bot).toBe(seat);
    expect(sent.find((s) => s.to === '1')!.payload).toMatchObject({ price: { price: 9, orderPrice: 2 }, order: { text: '할머니', on: true } });
    set.setBotSettingsForTest({ open: 'friends' });
    expect(r.bot).toBeNull();
    setBotBrain(null, 'liar');
  });
});
