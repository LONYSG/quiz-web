// ★★★ R187 — 글 S(장면을 보여 주는 B) · 차례마다 다른 생각 세기(설정 liar.deep) · 둘 다 꺼져 있으면 부르는 글이 전과 같다
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { checkBotSettings, DEFAULT_BOT_SETTINGS } from '@quiz/shared';

vi.mock('../db/pool.js', () => ({ query: async () => ({ rows: [{}] }), getPool: () => { throw new Error('안 씀'); } }));
// @ts-expect-error — mjs(형 없음)
const { fakeClaude } = await import('../../../scripts/fake-claude.mjs');
const { Convo, makeApi } = await import('../bot/claude.js');
const { makeLiarDodam } = await import('./mind.js');
const { LIAR_SHOW } = await import('../bot/liarPrompts.js');
const { setMoneyForTest } = await import('../bot/money.js');
const { setBotSettingsForTest } = await import('../bot/settings.js');
const { settlePersists } = await import('../db/retry.js');

const BETA = 'mid-conversation-output-config-2026-07-01';
let api: any, reply: (b: any, n: number) => any;
const never = new AbortController().signal, nop = () => undefined;
const use = (liar: object = {}) => setBotSettingsForTest({ liar: { ...DEFAULT_BOT_SETTINGS.liar, ...liar } });
beforeEach(async () => {
  use();
  setMoneyForTest({ spent: 0, shut: null });
  reply = () => ({ lines: [{ t: 'none' }] });
  api = await fakeClaude((b: any, n: number) => reply(b, n));
});
afterEach(async () => { await settlePersists(2_000); await api.close(); });
const bodies = () => api.calls.map((c: any) => c.body), roles = (b: any): string => b.messages.map((m: any) => (m.role === 'system' ? m.output_config.effort : m.role[0])).join(' ');
const convo = () => new Convo(makeApi('k', api.url), { kind: '말', gameId: null, model: 'claude-sonnet-5-6', maxTokens: 500 }, '규칙');

describe('차례마다 다른 생각 세기', () => {
  it('올릴 때와 내릴 때만 한 줄씩 · 맨 위 값은 늘 low · 앞은 그대로(캐시)', async () => {
    const c = convo();
    for (const e of ['low', 'medium', 'medium', 'low', 'low'] as const) await c.ask('x', null, nop, never, { effort: e });
    const b = bodies();
    expect(roles(b.at(-1))).toBe('u a medium u a u a low u a u');
    for (const [i, x] of b.entries()) {
      expect(x.output_config).toEqual({ effort: 'low' });
      if (i) expect(x.messages.slice(0, b[i - 1].messages.length)).toEqual(b[i - 1].messages);
    }
    expect(c.turns).toBe(5);
  });
  it('세기 줄이 든 대화만 베타 길로 간다', async () => {
    const c = convo();
    await c.ask('x', null, nop, never);
    await c.ask('x', null, nop, never, { effort: 'medium' });
    await c.ask('x', null, nop, never);
    expect(api.calls.map((x: any) => x.beta)).toEqual([undefined, BETA, BETA]);
  });
  it('거둔 차례의 세기 줄은 같이 없던 일이 된다', async () => {
    const c = convo();
    await c.ask('하나', null, nop, never);
    await c.ask('둘', null, nop, never, { effort: 'medium', keep: () => false });
    const m = c.mark();
    await c.ask('셋', null, nop, never, { effort: 'medium' });
    c.back(m);
    await c.ask('넷', null, nop, never);
    expect(roles(bodies().at(-1))).toBe('u a u');
  });
});

const seats = ['가람', '도담', '나무'].map((name, i) => ({ no: i + 1, name, ...(name === '도담' ? { me: true } : {}) }));
const now = (o: object) => ({ round: 1, rounds: 2, leftMs: 30_000, mode: 'basic', topic: '음식', word: null, amLiar: true, foolWord: null, seats, order: [1, 2, 3], turn: null, lap: 1, laps: 1, says: [], defenses: [], bout: 1, bouts: 3, accused: null, liar: null, guess: null, phase: 'discuss', ...o });
const mindOf = (voice: 'A' | 'B' | 'S') => makeLiarDodam(makeApi('k', api.url)).open({ roomId: 'x', gameId: null, mode: 'liar', people: ['가람', '나무'], voice });
const turns = async (voice: 'A' | 'B' | 'S') => {
  const m = mindOf(voice);
  for (const [kind, phase] of [['liar.say', 'describe'], ['liar.talk', 'discuss'], ['liar.vote', 'vote'], ['liar.defense', 'defense'], ['liar.final', 'final'], ['liar.guess', 'guess'], ['liar.appeal', 'appeal']]) await m.think({ kind, now: now({ phase }), lines: [], past: [] } as any, nop, never);
  m.close();
};

describe('설정', () => {
  it('deep 이 꺼져 있으면 베타도 세기 줄도 없다 · 켜면 설명 · 변론 · 추측만', async () => {
    await turns('B');
    expect(roles(bodies().at(-1))).not.toMatch(/medium|low/);
    expect(api.calls.every((c: any) => c.beta === undefined)).toBe(true);
    api.calls.length = 0;
    use({ deep: true });
    await turns('B');
    expect(roles(bodies().at(-1))).toBe('medium u a low u a u a medium u a low u a medium u a low u');
  });
  it('글 S = B 의 규칙 글 + 장면들 · A · B 에는 장면이 없다', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.4);
    for (const v of ['A', 'B', 'S'] as const) await turns(v);
    vi.restoreAllMocks();
    const [a, b, s] = [0, 7, 14].map((i) => bodies()[i].system[0].text as string);
    expect(a).not.toContain('<본보기>');
    expect(b).not.toContain('<본보기>');
    expect(s!.replace(`${LIAR_SHOW}\n`, '')).toBe(b);
    expect(bodies()[14].messages).toEqual(bodies()[7].messages);
  });
  it('옛 줄은 꺼짐 · 참거짓이 아니면 거절 · S 를 받는다', () => {
    const { deep: _d, ...old } = DEFAULT_BOT_SETTINGS.liar, check = (liar: object) => checkBotSettings({ ...DEFAULT_BOT_SETTINGS, liar });
    expect(check(old)).toMatchObject({ ok: true, value: { liar: { deep: false, voice: 'A' } } });
    expect(check({ ...old, deep: true, voice: 'S' })).toMatchObject({ ok: true, value: { liar: { deep: true, voice: 'S' } } });
    expect(check({ ...old, deep: 'yes' }).ok).toBe(false);
    expect(DEFAULT_BOT_SETTINGS).toMatchObject({ models: { talk: 'claude-opus-5-6' }, liar: { voice: 'A', deep: false } });
  });
});
