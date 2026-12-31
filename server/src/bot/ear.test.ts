// ★ R185 — 도담의 귀만 따로: 이어 친 말 · 4.5초 틈 · 못 들은 말 · 돌려놓기
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BotHeard, BotLine } from './brain.js';
import { answeredAll, answeredBy, Ear } from './ear.js';

let given: string[][], hear: (x: string[]) => BotHeard | Error, ms: number, ear: Ear;
const t0 = 1_800_000_000_000, now = () => Date.now() - t0;
const line = (who: string, x: string, o: Partial<BotLine> = {}): BotLine => ({ who, x, ...o });
const mind: any = {
  listen: async (e: any, first: any) => {
    const x = e.lines.filter((l: BotLine) => l.who && !l.own).map((l: BotLine) => `${l.who}: ${l.x}`);
    given.push(x);
    await new Promise((r) => setTimeout(r, ms));
    const h = hear(x);
    if (h instanceof Error) throw h;
    first(h);
    return { heart: '', itch: 0 };
  },
};
const go = async (n: number) => { for (let t = 0; t < n; t += 100) { ear.tick(Date.now(), { word: null, drawer: '' }); await vi.advanceTimersByTimeAsync(100); } };
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(t0);
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  given = []; ms = 1300; hear = () => ({ me: [], all: [] });
  ear = new Ear('r', mind, () => undefined);
});
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

describe('이어 친 말', () => {
  it('첫 줄은 바로 듣고 · 이어진 줄이 오면 앞줄과 함께 다시 가린다(앞 판단을 고친다)', async () => {
    hear = (x) => (x[0]!.includes('롯데월드') ? { me: [1], all: [] } : { me: [], all: [1] });
    ear.note(line('준호', '뭐'));
    await go(1500);
    expect(given).toEqual([['준호: 뭐']]);
    expect(ear.mail).toEqual([]);
    ear.note(line('준호', '롯데월드'));
    await go(1600);
    expect(given[1]).toEqual(['준호: 뭐 / 롯데월드']);
    expect(ear.mail.map((l) => l.x)).toEqual(['뭐', '롯데월드']);
    await go(5000);
    expect(ear.take(Date.now()).room).toEqual([]); // 방에 던진 말로 남아 있지 않다
  });
  it('이미 건넨 앞줄은 다시 건네지 않는다', async () => {
    hear = () => ({ me: [1], all: [] });
    ear.note(line('준호', 'ai라서'));
    await go(1500);
    expect(ear.take(Date.now()).mail).toHaveLength(1);
    ear.note(line('준호', '답 본거 아님?'));
    await go(1600);
    expect(ear.mail.map((l) => l.x)).toEqual(['답 본거 아님?']);
  });
  it('사이에 다른 말이 끼거나 4초가 지나면 딴 말이다', async () => {
    ear.note(line('준호', '가'));
    ear.note(line('서연', '나'));
    ear.note(line('준호', '다'));
    ear.note(line('도담', '라', { own: true }));
    ear.note(line('준호', '마'));
    await go(1500);
    expect(given[0]).toEqual(['준호: 가', '서연: 나', '준호: 다', '준호: 마']);
    await go(3000);
    ear.note(line('준호', '바'));
    await go(1500);
    expect(given[1]).toEqual(['준호: 바']);
  });
});
describe('때', () => {
  it('방에 던진 말의 4.5초는 말이 온 때부터', async () => {
    hear = () => ({ me: [], all: [1] });
    ear.note(line('태민', '모르겠제'));
    await go(4400);
    expect(ear.wants(Date.now())).toBeNull();
    await go(200);
    expect([ear.wants(Date.now()), now() <= 4700]).toEqual(['room', true]);
  });
  it('아직 못 들은 말이 언제 왔는지 안다', async () => {
    expect(ear.unheard).toBeNull();
    ear.note(line('태민', 'ㅈㅅ'));
    expect(ear.unheard).toBe(t0);
    await go(600);
    expect(ear.unheard).toBe(t0);
    await go(1000);
    expect(ear.unheard).toBeNull();
  });
});
describe('★ R186', () => {
  it('방에 던진 말에는 그 뒤로 지나간 친구들 말의 수가 붙는다(이어 친 제 말 · 도담의 말은 안 센다)', async () => {
    hear = (x) => ({ me: [], all: x[0]!.includes('사양') ? [1] : [] });
    ear.note(line('성호', '난 사양'));
    await go(1500);
    ear.note(line('성호', 'ㅋㅋ'));
    ear.note(line('도담', '응', { own: true }));
    vi.advanceTimersByTime(5);
    ear.note(line('은재', '나?'));
    ear.note(line('보리', '그래'));
    await go(6000);
    expect(ear.take(Date.now()).room.map((l) => [l.x, l.passed])).toEqual([['난 사양', 2], ['ㅋㅋ', 2]]);
  });
  it('사람 말이 없어도 부르면 한 번 듣는다', async () => {
    ear.note(line('', '결과가 나왔다'));
    await go(1000);
    expect(given).toHaveLength(0);
    ear.stir();
    await go(4000);
    expect(given).toEqual([[]]);
    expect(ear.unheard).toBeNull();
  });
});
describe('잃지 않는다', () => {
  it('듣기가 안 되면 — 부른 말은 바로 · 나머지는 한 번만 다시 듣는다', async () => {
    hear = () => new Error('끊김');
    ear.note(line('서연', '도담 뭐해'));
    ear.note(line('준호', '누구 같음?'));
    await go(1500);
    expect(ear.mail.map((l) => l.x)).toEqual(['도담 뭐해']);
    hear = () => ({ me: [1], all: [] });
    await go(5000);
    expect(ear.mail.map((l) => l.x)).toEqual(['도담 뭐해', '누구 같음?']);
    hear = () => new Error('끊김');
    ear.mail = [];
    ear.note(line('준호', '왜'));
    await go(12_000);
    expect(given).toHaveLength(4);
  });
  it('거둔 말은 몇 번이든 돌아오고 · 답이 없던 말은 한 번만', () => {
    const l = line('서연', '왜 풀린거임');
    ear.mail = [l];
    for (let i = 0; i < 3; i += 1) { expect(ear.takeMail()).toEqual([l]); ear.back([l]); }
    ear.takeMail();
    ear.again([l]);
    expect(ear.take(Date.now())).toMatchObject({ mail: [l], again: [l] });
    ear.again([l]);
    expect(ear.mail).toEqual([]);
  });
  it('다시 가려 보니 도담에게 한 말이 아니면 돌려놓아도 받지 않는다', async () => {
    hear = (x) => ({ me: x[0]!.includes('롯데월드') ? [] : [1], all: [] });
    ear.note(line('준호', '뭐'));
    await go(1500);
    const mail = ear.takeMail();
    expect(mail).toHaveLength(1);
    ear.note(line('준호', '롯데월드'));
    await go(1600);
    ear.back(mail);
    ear.again(mail);
    expect(ear.mail).toEqual([]);
  });
  it('이미 보고 답한 앞줄은 뒤늦게 가려져도 또 건네지 않는다', async () => {
    hear = () => ({ me: [1], all: [] });
    ear.note(line('준호', '지어낸거겠지'));
    await go(1400);
    ear.note(line('준호', 'ai라서')); // 이 줄까지 보고 답한다
    await go(100);
    const t = Date.now(), mail = ear.takeMail();
    await go(1000);
    ear.answered(mail, t);
    ear.note(line('준호', '답 본거 아님?'));
    await go(3500);
    expect(ear.mail.map((l) => l.x)).toEqual(['답 본거 아님?']);
  });
  it('★ R186 — 화면을 보고 먼저 답한 사람의 말은 뒤늦게 가려져도 건네지 않는다 · 그 뒤에 한 말은 건넨다', async () => {
    hear = (x) => ({ me: x.map((_, i) => i + 1), all: [] });
    ear.note(line('준', '내 거랑 뭐가 달라'));
    await go(1500);
    const t = Date.now();
    await go(300);
    ear.note(line('보리', '도담아'));
    ear.note(line('준', '왜 말이 없어'));
    expect(ear.addressed('준', t)).toBe(true);
    await go(1500);
    expect(ear.mail.map((l) => l.x)).toEqual(['도담아', '왜 말이 없어']);
  });
  it('★ R186 — 한 줄로 여럿에게', () => {
    const l = [line('가', '1'), line('나', '2'), line('다', '3')];
    expect([answeredAll('가, 나', l), answeredAll('나', l), answeredAll(undefined, l), answeredAll('라', l), answeredAll(undefined, l.slice(2))]).toEqual([['가', '나'], ['나'], [], [], ['다']]);
  });
  it('누구의 말을 받은 답인가', () => {
    const two = [line('가', '1'), line('나', '2')];
    expect([answeredBy('나', two), answeredBy(undefined, two), answeredBy('다', two), answeredBy(undefined, two.slice(1)), answeredBy('다', two.slice(1))]).toEqual(['나', null, null, '나', null]);
  });
});
