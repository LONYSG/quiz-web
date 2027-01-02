import { describe, expect, it } from 'vitest';
import { DEFAULT_BOT_SETTINGS as D, botCost, botHostOk, checkBotSettings } from './bot.js';
import { canEnter, rankQuickJoin, quickJoinTier, DEFAULT_QUICK_JOIN_OPTS, type RoomListItem } from './gongbang.js';

describe('R178 봇 설정 검사', () => {
  it('기본값 = 꺼짐 · 문제당 5P · 주문 0P · 100달러 · 그대로 통과', () => {
    expect(D).toMatchObject({ open: 'off', price: 5, priceUnit: 'question', orderPrice: 0, monthlyUsd: 100 });
    expect(checkBotSettings(JSON.parse(JSON.stringify(D)))).toEqual({ ok: true, value: D });
  });
  it.each([
    ['음수 값', { price: -1 }], ['소수 값', { price: 1.5 }], ['글자 값', { price: '5' }], ['빈 값', { price: null }], ['너무 큼', { orderPrice: 1001 }],
    ['음수 한도', { monthlyUsd: -1 }], ['한도 NaN', { monthlyUsd: NaN }], ['모르는 단위', { priceUnit: 'day' }], ['모르는 범위', { open: 'all' }],
    ['빈 모델', { models: { ...D.models, talk: '' } }], ['모델 빠짐', { models: { talk: 'a-b' } }], ['모델에 빈칸', { models: { ...D.models, listen: 'a b' } }],
    ['나만인데 계정 없음', { open: 'owner', ownerId: null }], ['계정 꼴', { ownerId: 'abc' }],
  ])('거절 — %s', (_n, patch) => expect(checkBotSettings({ ...D, ...patch }).ok).toBe(false));
  it.each([null, undefined, 'x', [], {}])('꼴이 아니면 거절 — %j', (v) => expect(checkBotSettings(v).ok).toBe(false));
});

describe('R178 누가 부를 수 있나 · 값', () => {
  const host = { accountId: '7', isFriend: true, isGuest: false };
  it('꺼짐 · 나만 · 지인', () => {
    expect(botHostOk({ open: 'off', ownerId: '7' }, host)).toBe(false);
    expect(botHostOk({ open: 'owner', ownerId: '7' }, host)).toBe(true);
    expect(botHostOk({ open: 'owner', ownerId: '8' }, host)).toBe(false);
    expect(botHostOk({ open: 'friends', ownerId: null }, host)).toBe(true);
    for (const open of ['owner', 'friends'] as const) {
      expect(botHostOk({ open, ownerId: '7' }, { ...host, isFriend: false })).toBe(false);
      expect(botHostOk({ open, ownerId: '7' }, { ...host, isGuest: true })).toBe(false);
    }
  });
  it('문제당 · 게임당 · 주문 · 0문제', () => {
    expect(botCost(D, { questions: 10, order: true })).toBe(50);
    expect(botCost({ ...D, orderPrice: 2 }, { questions: 10, order: true })).toBe(70);
    expect(botCost({ ...D, orderPrice: 2 }, { questions: 10, order: false })).toBe(50);
    expect(botCost({ price: 20, priceUnit: 'game', orderPrice: 5 }, { questions: 10, order: true })).toBe(25);
    expect(botCost({ price: 20, priceUnit: 'game', orderPrice: 5 }, { questions: 0, order: true })).toBe(0);
  });
});

describe('R178 방 목록 — 봇 자리는 정원에만', () => {
  const it0 = (p: Partial<RoomListItem>): RoomListItem => ({ code: '1', title: 't', kind: 'draw', tag: null, players: 2, max: 8, locked: false, phase: 'waiting', paused: false, progress: null, minigames: false, level: null, ...p });
  it('봇 때문에 찬 방은 못 들어간다 · 북적임은 사람만', () => {
    expect(canEnter(it0({ players: 8, ai: 1 }))).toBe(false);
    expect(quickJoinTier(it0({ players: 2, ai: 1 }))).toBe(1);
    expect(quickJoinTier(it0({ players: 2 }))).toBe(0);
    expect(rankQuickJoin([it0({ code: 'a', players: 3, ai: 1 }), it0({ code: 'b', players: 3 })], DEFAULT_QUICK_JOIN_OPTS)[0]!.item.code).toBe('b');
  });
});

describe('R180 — 달 · 새 칸', () => {
  it('한 달은 정한 날 0시(한국)부터', async () => {
    const { botCycleStart } = await import('./bot.js');
    const kst = (s: string) => Date.parse(`${s}+09:00`);
    expect(botCycleStart(1, kst('2026-12-31T23:59:00'))).toBe(kst('2026-12-01T00:00:00'));
    expect(botCycleStart(1, kst('2027-01-01T00:00:00'))).toBe(kst('2027-01-01T00:00:00'));
    expect(botCycleStart(28, kst('2027-01-27T23:59:59'))).toBe(kst('2026-12-28T00:00:00'));
    expect(botCycleStart(28, kst('2027-01-28T00:00:00'))).toBe(kst('2027-01-28T00:00:00'));
  });
  it('전에 저장한 줄(새 칸 없음)은 기본값 · 틀린 값은 거절', async () => {
    const { checkBotSettings, DEFAULT_BOT_SETTINGS } = await import('./bot.js');
    const { cycleDay: _c, orders: _o, ...old } = DEFAULT_BOT_SETTINGS;
    expect(checkBotSettings(old)).toMatchObject({ ok: true, value: { cycleDay: 1, orders: true } });
    for (const bad of [{ cycleDay: 0 }, { cycleDay: 29 }, { cycleDay: 1.5 }, { cycleDay: '3' }, { orders: 'yes' }]) expect(checkBotSettings({ ...DEFAULT_BOT_SETTINGS, ...bad }).ok).toBe(false);
  });
});

describe('R183 라이어 설정', () => {
  it('옛 줄(라이어 묶음 없음)은 꺼짐으로 읽는다 · 틀린 값은 거절 · 나만은 계정이 있어야', async () => {
    const { botSettingsFor } = await import('./bot.js');
    const { liar: _l, ...old } = D;
    expect(checkBotSettings(old)).toMatchObject({ ok: true, value: { liar: { open: 'off' } } });
    for (const bad of [null, [], { ...D.liar, open: 'all' }, { ...D.liar, price: -1 }, { ...D.liar, priceUnit: 'x' }, { ...D.liar, orderPrice: 1.5 }, { ...D.liar, open: 'owner' }]) expect(checkBotSettings({ ...D, liar: bad }).ok).toBe(false);
    const s = { ...D, open: 'friends' as const, liar: { ...D.liar, price: 9 } };
    expect([botSettingsFor(s, 'draw').open, botSettingsFor(s, 'liar').open, botSettingsFor(s, 'liar').price, botSettingsFor(s, 'quiz').open]).toEqual(['friends', 'off', 9, 'off']);
  });
});
