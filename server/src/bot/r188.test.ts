// ★★★ R188 — 아껴 부르기(설정 lean) · 곳마다의 말 모델(talkBy) · 꺼져 있으면 전과 같다
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { botTalkModel, checkBotSettings, DEFAULT_BOT_SETTINGS as D } from '@quiz/shared';

vi.mock('../db/pool.js', () => ({ query: async () => ({ rows: [{}] }), getPool: () => { throw new Error('안 씀'); } }));
// @ts-expect-error — mjs(형 없음)
const { fakeClaude } = await import('../../../scripts/fake-claude.mjs');
const { makeApi } = await import('./claude.js');
const { makeDodam } = await import('./dodam.js');
const { Ear } = await import('./ear.js');
const { withLounge } = await import('./loungeMind.js');
const { makeLiarDodam } = await import('../liar/mind.js');
const { setMoneyForTest } = await import('./money.js');
const { setBotSettingsForTest } = await import('./settings.js');
const { settlePersists } = await import('../db/retry.js');

const O = D.models.talk, N = D.models.sketch, never = new AbortController().signal, nop = () => undefined;
let api: any, usage: any;
beforeEach(async () => {
  setBotSettingsForTest({});
  setMoneyForTest({ spent: 0, shut: null });
  usage = { input_tokens: 100, output_tokens: 20 };
  api = await fakeClaude(() => ({ lines: [{ t: 'say', x: '음' }], usage }));
});
afterEach(async () => { await settlePersists(2_000); await api.close(); });
const call = { why: 'mail', mail: [], again: [], room: [], heart: '궁금', cheer: false, spokeAgo: null, guessAgo: null };
const look = (no: number, o: object = {}): any => ({ kind: 'draw.guess', no, total: 20, leftMs: 90_000, people: ['준'], lines: [], drawer: '준', hints: {}, misses: [], noticed: false, picture: async () => Buffer.from('p'), call, ...o });
const open = () => makeDodam(makeApi('k', api.url)).open({ roomId: 'r', gameId: null, mode: 'draw', people: ['준'] });
const textOf = (b: any) => b.messages.at(-1).content.map((x: any) => x.text ?? '').join('');

describe('설정', () => {
  it('R188 전에 저장한 줄 = 모두 빈칸 · 끔', () => {
    const { talkBy: _t, lean: _l, ...old } = D;
    expect(checkBotSettings(old)).toMatchObject({ ok: true, value: { talkBy: { draw: '', liar: '', lounge: '', eye: '' }, lean: false } });
  });
  it.each([['모델에 빈칸', { talkBy: { draw: 'a b' } }], ['꼴', { talkBy: [] }], ['켬끔', { lean: 1 }]])('거절 — %s', (_n, p) => expect(checkBotSettings({ ...D, ...p }).ok).toBe(false));
  it('빈칸이면 같이 쓰는 모델', () => {
    expect(botTalkModel(D, 'draw')).toBe(O);
    expect(botTalkModel(D, 'eye')).toBe(N);
    expect(botTalkModel({ ...D, talkBy: { ...D.talkBy, liar: N } }, 'liar')).toBe(N);
  });
  it('곳마다 제 모델로 부른다', async () => {
    setBotSettingsForTest({ talkBy: { draw: 'm-draw', liar: 'm-liar', lounge: 'm-lounge', eye: '' } });
    const a = makeApi('k', api.url), info = { roomId: 'r', gameId: null, people: ['준'] };
    await open().think(look(1), nop, never);
    const now = { round: 1, rounds: 3, mode: 'basic', topic: '과일', phase: 'discuss', bout: 1, bouts: 3, laps: 1, lap: 1, leftMs: 9000, seats: [], order: [], says: [], defenses: [], amLiar: false, word: '배' };
    await makeLiarDodam(a).open({ ...info, mode: 'liar' }).think({ kind: 'liar.idle', now } as any, nop, never);
    await withLounge(a, makeLiarDodam(a), 'liar').lounge!({ ...info, onSpend: nop }).think({ kind: 'lounge.talk', scene: '로비', no: 1, call: { mail: [], again: [], room: [], play: [], heart: null } } as any, nop, never);
    expect(api.calls.map((c: any) => c.body.model)).toEqual(['m-draw', 'm-liar', 'm-lounge']);
  });
});

describe('일찍 접기', () => {
  const run = async (lean: boolean) => {
    setBotSettingsForTest({ lean });
    const m = open();
    const say = (x: string) => ({ who: '준', x }), asked = say('도담아 벌칙은 네가 정해');
    await m.think(look(1, { call: { ...call, mail: [asked] }, lines: [asked, say('약속은 콜라'), { who: '도담', x: '기린', own: true, tried: 'eye' }, { who: '', x: '준 정답. 답은 "배"' }, ...Array.from({ length: 300 }, () => say('아무 말이나 길게 한다'))] }), nop, never);
    usage = { input_tokens: 15_000, output_tokens: 20 };
    await m.think(look(2), nop, never);
    await m.think(look(2, { lines: [say('도중')] }), nop, never);
    await m.think(look(3, { lines: [say('새 문제')] }), nop, never);
    return api.calls.map((c: any) => c.body);
  };
  it('켜면 문제가 바뀔 때 새로 열고 · 결과 줄은 남고 · 오래된 말은 빠지고 · 사진을 다시 보낸다', async () => {
    const b = await run(true);
    expect(b.map((x: any) => x.messages.length)).toEqual([1, 3, 5, 1]);
    const t = textOf(b[3]);
    expect(t).toContain('답은 "배"');
    expect(t).toContain('도담아 벌칙은 네가 정해'); // 도담이 주고받은 말은 오래돼도 남는다
    expect(t).not.toContain('약속은 콜라');
    expect(t).not.toContain('기린');
    expect(textOf(b[0])).toContain('도담: 기린  ← 네가 찍은 답');
    expect(t).toContain('도중');
    expect(t.match(/새 문제/g)).toHaveLength(1);
    expect(t.length).toBeLessThan(4_500);
    expect(b[3].messages[0].content[0].type).toBe('image');
  });
  it('끄면 그대로 이어진다', async () => expect((await run(false)).map((x: any) => x.messages.length)).toEqual([1, 3, 5, 7]));
  it('문제 도중에는 넘쳐도 안 연다(그 문제의 답 · 금지한 말을 잃는다)', async () => {
    setBotSettingsForTest({ lean: true });
    usage = { input_tokens: 19_000, output_tokens: 20 };
    const m = open();
    await m.think(look(1), nop, never);
    await m.think(look(1), nop, never);
    expect(api.calls.map((c: any) => c.body.messages.length)).toEqual([1, 3]);
  });
});

describe('맞힌 뒤', () => {
  const ear = async (lean: boolean, solved?: true) => {
    setBotSettingsForTest({ lean });
    api.calls.length = 0;
    await open().listen!({ word: null, drawer: '준', lines: [{ who: '민', x: '기차역' }], ...(solved ? { solved } : {}) }, nop, never).catch(nop);
    return textOf(api.calls[0].body);
  };
  it('듣는 머리가 안다 — 친구가 찍는 답을 제게 온 말로 듣지 않게', async () => {
    expect(await ear(true)).toContain('도담은 맞히는 중');
    const t = await ear(true, true);
    expect(t).toContain('도담은 벌써 맞혀서');
    expect(t).not.toContain('도담은 맞히는 중');
  });
  it.each([[true, 1], [false, 0]])('말 머리도 — 아껴 부르기 %s', async (lean, n) => {
    setBotSettingsForTest({ lean });
    await open().think(look(1, { noticed: true }), nop, never);
    expect(textOf(api.calls[0].body).split('친구들은 아직 답을 찾고 있다').length - 1).toBe(n);
  });
});

describe('듣기를 일찍 접기', () => {
  it('켜면 방금까지의 말을 앞에 붙여 새로 연다 · 번호는 새 말만', async () => {
    setBotSettingsForTest({ lean: true });
    usage = { input_tokens: 8_000, output_tokens: 20 };
    api.close();
    api = await fakeClaude(() => ({ lines: [{ me: [], all: [] }, { heart: '', itch: 0 }], usage }));
    const m = open(), ear = (x: string): any => ({ word: null, drawer: '준', lines: [{ who: '준', x }] });
    await m.listen!(ear('하나'), nop, never);
    await m.listen!(ear('둘'), nop, never);
    const b = api.calls.map((c: any) => c.body);
    expect(b.map((x: any) => x.messages.length)).toEqual([1, 1]);
    expect(textOf(b[1])).toMatch(/앞에서 오간 말[^]*\n준: 하나\n[^]*\n1\) 준: 둘\n/);
  });
});

describe('못 읽을 듣기 답', () => {
  it.each(['draw', 'liar'])('대화에 안 남긴다 — 다음 답이 그 꼴을 따라 하지 않게 · 로그에는 꼴만(%s)', async (k) => {
    let bad = true;
    api.close();
    api = await fakeClaude(() => ({ lines: bad ? [{ 온말: [1], heart: '비밀 사과' }] : [{ me: [1], all: [] }, { heart: '', itch: 0 }], usage }));
    const m = k === 'draw' ? open() : makeLiarDodam(makeApi('k', api.url)).open({ roomId: 'r', gameId: null, mode: 'liar', people: ['준'] });
    const ear = (x: string): any => ({ word: null, drawer: '준', lines: [{ who: '준', x }] });
    const err = await m.listen!(ear('하나'), nop, never).catch((e: Error) => e.message);
    expect(err).toContain('"heart":');
    expect(err).not.toMatch(/비밀|사과|온말/);
    bad = false;
    const got: number[] = [];
    await m.listen!(ear('둘'), (h) => void got.push(...h.me), never);
    expect(got).toEqual([1]);
    expect(api.calls.at(-1).body.messages).toHaveLength(1);
  });
});

describe('눈', () => {
  it('두 모델이 번갈아 · 열린 힌트를 같이 본다', async () => {
    setBotSettingsForTest({ lean: true, talkBy: { draw: '', liar: '', lounge: '', eye: O } });
    const m = open(), eye = (misses: string[], hints = {}): any => ({ kind: 'draw.fresh', misses, hints, picture: async () => Buffer.from('p') });
    await m.think(eye([]), nop, never);
    await m.think({ ...eye(['감'], { length: '두 글자' }), talk: [{ who: '준', x: '귤' }] }, nop, never);
    expect(api.calls.map((c: any) => c.body.model)).toEqual([O, N]);
    expect(textOf(api.calls[0].body)).toBe('지금까지 그린 그림이다.');
    expect(textOf(api.calls[1].body)).toBe('아닌 것으로 밝혀진 답: 감\n[게임 힌트] 글자 수 두 글자\n친구들이 한 말(답으로 찍은 말은 틀린 답이다):\n<채팅>\n준: 귤\n</채팅>');
  });
});

describe('이름 부른 말은 듣기를 안 기다린다', () => {
  const ears = (lean: boolean) => {
    const heard: string[] = [];
    const e = new Ear('r', { lean, think: async () => undefined, close: nop, listen: async (x, first) => { heard.push(...x.lines.map((l) => l.x)); await new Promise((r) => setTimeout(r, 30)); first({ me: x.lines.map((_, i) => i + 1), all: [] }); return null; } }, nop);
    return { e, heard };
  };
  it.each([[true, '도담아 밥은 먹었어?', 1], [true, '도담 넌', 0], [true, '도담아', 0], [true, '도담 네가', 0], [true, '도담 하이', 1], [true, '도담아 느리다', 1], [true, '나 도담이 좋아', 0], [false, '도담아 밥은 먹었어?', 0]])('아껴 부르기 %s · %s → 바로 %i', (lean, x, n) => {
    const { e } = ears(lean);
    e.note({ who: '준', x });
    expect(e.mail.length).toBe(n);
  });
  it('건넨 뒤에 듣기가 끝나도 다시 안 건넨다', async () => {
    const { e, heard } = ears(true);
    e.note({ who: '준', x: '도담아 밥은 먹었어?' });
    expect(e.take(Date.now()).mail).toHaveLength(1);
    e.tick(Date.now() + 1_000, { word: null, drawer: '' });
    await new Promise((r) => setTimeout(r, 80));
    expect(heard).toHaveLength(1);
    expect(e.mail).toHaveLength(0);
  });
});
