// ★★★ R181 — 솔로 그림왕 한 판: 통과 · 탈락 · 글자 · 빈 그림 · 시간 끝 · AI 실패 · 단계 · 보너스 경계 · 아이템 · 한도 · 끊김 · 서버 다시 켜기 · 누가 · 제보
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** 가짜 DB */
const db = { runs: new Map<string, any>(), pics: [] as any[], reports: [] as any[], spends: new Map<string, number>(), balance: 100, me: { isFriend: true, isGuest: false }, seq: 0, down: false, dieAt: '' };
const put = (id: string, s: any) => { const r = db.runs.get(id); if (r.ended || !(s.state.seq > (r.state?.seq ?? -1))) return; const { state, ...sum } = structuredClone(s); Object.assign(r, { state, shown: state.used, ...sum }); };
const settings: { v: any } = { v: null };
vi.mock('./db.js', () => ({
  whoIs: async (accountId: string) => ({ accountId, ...db.me }),
  insertRun: async (a: any) => { if ([...db.runs.values()].some((r) => r.accountId === a.accountId && !r.ended)) return null; const id = String((db.seq += 1)); db.runs.set(id, { ...a, id, state: null, ended: false, score: 0 }); return id; },
  saveState: async (id: string, s: any) => void put(id, s),
  saveStateIn: async (c: any, id: string, s: any) => { const r = db.runs.get(id); if (r.ended || !(s.state.seq > (r.state?.seq ?? -1))) throw new Error('판을 못 적음'); c.later.push(() => put(id, s)); },
  finishRun: async (id: string, accountId: string, reason: string, sum: any) => { Object.assign(db.runs.get(id), { ...sum, reason, ended: true, state: null }); const before = Math.max(0, ...[...db.runs.values()].filter((r) => r.accountId === accountId && r.ended && r.id !== id).map((r) => r.score)); return { before, best: Math.max(before, sum.score) }; },
  readOpenRun: async (accountId: string) => { const r = [...db.runs.values()].find((x) => x.accountId === accountId && !x.ended); return r ? { id: r.id, state: structuredClone(r.state) } : null; },
  insertPic: async (p: any, s: any, back: string[]) => { if (db.down) return new Promise(() => undefined); if (!db.pics.some((x) => x.runId === p.runId && x.n === p.n)) db.pics.push(p); put(p.runId, s); for (const id of back) { db.balance += db.spends.get(id) ?? 0; db.spends.delete(id); } },
  readPics: async (id: string) => db.pics.filter((p) => p.runId === id).map((p) => ({ ...p, ops: p.ops && JSON.parse(p.ops), read: p.why === 'letters' ? p.letters.read : null, reported: null })),
  seenWords: async (accountId: string) => { const m = new Map<string, number>(); for (const r of db.runs.values()) if (r.accountId === accountId) for (const w of r.shown ?? []) m.set(w, (m.get(w) ?? 0) + 1); return m; },
  reportPic: async (a: any) => { const p = db.pics.find((x) => x.runId === a.runId && x.n === a.n && !x.pass); if (p) db.reports.push(a); return !!p; },
}));
vi.mock('./settings.js', () => ({ reloadDrawSolo: async () => settings.v, drawSoloSettings: () => settings.v }));
vi.mock('../db/points.js', () => ({
  // 한 거래: also 가 적은 것(later)은 값이 빠질 때 같이 들어간다
  spendPoints: async (_a: string, amount: number, _r: string, ref: string, ok: () => boolean, also?: any) => { await new Promise((r) => setTimeout(r, 20)); if (db.balance < amount) return { ok: false, reason: 'insufficient', balance: db.balance }; const c = { later: [] as (() => void)[] }; if (also) await also(c, ref); if (!ok()) return { ok: false, reason: 'stale', balance: db.balance }; if (db.dieAt === 'before') return new Promise(() => undefined); db.balance -= amount; for (const f of c.later) f(); if (db.dieAt === 'after') { db.spends.set(ref, amount); return new Promise(() => undefined); } db.spends.set(ref, amount); return { ok: true, balance: db.balance, spendId: ref }; },
  setSpendAmount: async (id: string, n: number) => { db.balance += (db.spends.get(id) ?? 0) - n; db.spends.set(id, n); },
}));
vi.mock('../db/pool.js', () => ({ query: async () => ({ rows: [] }) }));
const sent: { event: string; p: any }[] = [];
vi.mock('../rooms/emit.js', () => ({ ioServer: () => ({ to: () => ({ emit: (event: string, p: any) => void sent.push({ event, p: structuredClone(p) }) }) }), emitToPlayer: () => undefined, emitRoom: () => undefined }));

const { DEFAULT_DRAW_SOLO, DRAW_SOLO_CLOSED, checkDrawSolo, drawSoloAllowed } = await import('@quiz/shared');
const { BotStop } = await import('../bot/brain.js');
const { setMoneyForTest, shutFor } = await import('../bot/money.js');
const { setBotSettingsForTest } = await import('../bot/settings.js');
const { setDrawJudge } = await import('./judge.js');
const E = await import('./engine.js');

const A = '7';
const sock = (id = 's1', connected = true): any => ({ id, connected });
const run = () => E.drawSoloRunForTest(A)!;
const view = () => sent.filter((s) => s.event === 'drawsolo.state').at(-1)?.p;
const wait = (ms = 60) => vi.advanceTimersByTimeAsync(ms);
let sid = 0;
const at = (o: any = {}) => ({ run: run().id, n: run().n, rr: run().rerolls, ...o });
const item = (kind: any, left?: number) => E.drawSoloItem(A, at(), kind, left);
const submit = (auto = false) => E.drawSoloSubmit(A, at(), auto);
const line = (pts = [100, 100, 800, 700], { rr, ...extra }: any = {}) => E.drawSoloStroke(A, at(rr === undefined ? {} : { rr }), { id: `k${(sid += 1)}`, color: '#111111', width: 8, pts, ...extra });

/** 판정기: 다음 답들(함수면 부른다 · 없으면 정답) */
let looks: any[], second: any[], asked: { look: number; letters: any[] };
const right = () => ({ guess: ['돌멩이', run().word.word, '그림자'], read: '', kind: '' });
const wrong = { guess: ['돌멩이', '먼지', '그림자'], read: '', kind: '' };
const take = async (q: any[], d: any) => { await new Promise((r) => setTimeout(r, 30)); const x = q.length ? q.shift() : d; const v = typeof x === 'function' ? x() : x; if (v instanceof Error) throw v; return v; };

const start = async () => { const no = await E.startDrawSolo(sock(), A, null); expect(no).toBeNull(); };
/** 한 장 내기(ms 만큼 그린 뒤) */
async function draw(answer: any = right, ms = 1_000) {
  looks.push(answer);
  line();
  await wait(ms);
  submit();
  await wait(80);
  return run().result!;
}
const next = async () => { await Promise.all([E.drawSoloNext(A, run().id, run().n), wait(20)]); };

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1_800_000_000_000);
  E.resetDrawSoloForTest();
  Object.assign(db, { balance: 100, me: { isFriend: true, isGuest: false }, pics: [], reports: [], down: false, dieAt: '' });
  db.runs.clear();
  db.spends.clear();
  sent.length = 0;
  settings.v = { ...DEFAULT_DRAW_SOLO, open: 'friends' };
  setBotSettingsForTest({ monthlyUsd: 80 });
  setMoneyForTest({ spent: 0, shut: null });
  looks = []; second = []; asked = { look: 0, letters: [] };
  setDrawJudge({
    look: async (_png, _m, cost) => { asked.look += 1; cost.calls += 1; cost.usd += 0.002; return take(looks, right); },
    letters: async (word, read) => { asked.letters.push([word, read]); return take(second, { is: '맛', why: '' }); },
  });
});
afterEach(() => { E.resetDrawSoloForTest(); vi.clearAllTimers(); vi.useRealTimers(); setDrawJudge(null); });

describe('누가 열 수 있나', () => {
  it.each([
    ['꺼짐', { open: 'off' }, {}, false], ['지인', {}, {}, true], ['지인 아님', {}, { isFriend: false }, false], ['손님', { open: 'all' }, { isGuest: true }, false],
    ['나만 — 나', { open: 'owner', ownerId: A }, {}, true], ['나만 — 남', { open: 'owner', ownerId: '8' }, {}, false], ['모두 — 일반 회원', { open: 'all' }, { isFriend: false }, true],
  ])('%s', async (_n, set, who, ok) => {
    Object.assign(settings.v, set);
    Object.assign(db.me, who);
    expect(await E.startDrawSolo(sock(), A, null)).toBe(ok ? null : DRAW_SOLO_CLOSED);
    expect(db.runs.size).toBe(ok ? 1 : 0);
  });
  it('판정기(열쇠)가 없거나 한 장 값이 안 남았으면 못 연다', async () => {
    setMoneyForTest({ spent: 79.995 });
    expect(await E.startDrawSolo(sock(), A, null)).toBe(DRAW_SOLO_CLOSED);
    setMoneyForTest({ spent: 0, shut: null });
    setDrawJudge(null);
    expect(await E.startDrawSolo(sock(), A, null)).toBe(DRAW_SOLO_CLOSED);
  });
  it('설정 검사 — 이상한 값은 거절', () => {
    expect(checkDrawSolo(DEFAULT_DRAW_SOLO).ok).toBe(true);
    for (const bad of [{ lives: 0 }, { lives: 1.5 }, { seconds: [45, 45] }, { seconds: [45, 45, 60, 60, 5] }, { open: 'x' }, { open: 'owner' }, { changePrice: -1 }, { bonusPct: 100 }, { model: '' }, { timeSec: '20' }]) expect([bad, checkDrawSolo({ ...DEFAULT_DRAW_SOLO, ...bad }).ok]).toEqual([bad, false]);
    expect(drawSoloAllowed({ open: 'friends', ownerId: null }, { accountId: '1', isFriend: true, isGuest: true })).toBe(false);
  });
});

describe('판정', () => {
  it('통과 — 셋 안에 정답이 있으면 1점 · 보너스 1점 · 화면에 보이는 그림 = 서버가 받은 획', async () => {
    await start();
    expect(view()).toMatchObject({ phase: 'draw', n: 1, stage: 1, win: 0, need: 3, lives: 3, score: 0 });
    const r = await draw();
    expect(r).toMatchObject({ pass: true, why: null, bonus: true, points: 2, read: null });
    expect(r.guesses.map((g) => g.ok)).toEqual([false, true, false]);
    expect(view()).toMatchObject({ phase: 'result', score: 2, win: 1, lives: 3 });
    expect(view().strokes).toEqual([{ id: expect.any(String), color: '#111111', width: 8, pts: [100, 100, 800, 700] }]);
    expect(db.pics[0]).toMatchObject({ n: 1, pass: true, why: null, how: 'button', strokes: 1, usd: 0.002, limitMs: 45_000 });
    expect(JSON.parse(db.pics[0].ops).ops.length).toBe(1);
  });
  it('탈락 — 목숨 하나 · 같은 단계의 다른 낱말 · 세 번이면 끝 · 기록', async () => {
    await start();
    await draw();
    await next();
    const seen = new Set([run().word.id]);
    for (let i = 0; i < 3; i += 1) {
      seen.add(run().word.id);
      const r = await draw(wrong);
      expect(r).toMatchObject({ pass: false, why: 'miss', points: 0 });
      expect(view().lives).toBe(2 - i);
      if (i < 2) await next();
    }
    expect(seen.size).toBe(3);
    expect(view()).toMatchObject({ phase: 'result', over: true });
    // 결과를 보는 동안 이미 기록돼 있다
    expect([...db.runs.values()][0]).toMatchObject({ ended: true, reason: 'lives', score: 2, passed: 1, stage: 1, state: null });
    await next();
    expect(view()).toMatchObject({ phase: 'end', end: { score: 2, passed: 1, stage: 1, best: 2, record: true, reason: 'lives' } });
    expect(view().end.pics.map((p: any) => p.pass)).toEqual([true, false, false, false]);
  });
  it('넓은 답 · 문장 속 정답은 인정하지 않는다', async () => {
    await start();
    expect(await draw(() => ({ guess: ['물건', `${run().word.word} 그림`, `큰 ${run().word.word}`], read: '', kind: '' }))).toMatchObject({ pass: false, why: 'miss' });
  });
  it.each([
    ['기호 — 묻지 않고 통과', 'O X', '기호', null, true, 0], ['맛', 'STOP', '글자', { is: '맛', why: '' }, true, 1], ['꼼수', '부릉부릉', '글자', { is: '꼼수', why: '소리' }, false, 1], ['정답을 씀 — 묻지 않고 탈락', 'W', '글자', null, false, 0],
  ])('글자: %s', async (_n, read, kind, l, pass, calls) => {
    await start();
    if (l) second.push(l);
    const r = await draw(() => ({ ...right(), read: read === 'W' ? run().word.word : read, kind }));
    expect(r).toMatchObject(pass ? { pass, why: null, read: null } : { pass, why: 'letters', read: read === 'W' ? run().word.word : read });
    if (!pass) expect(r.guesses.every((g) => !g.ok)).toBe(true);
    expect(asked.letters.length).toBe(calls);
    expect(db.pics[0].letters).toMatchObject({ out: !pass });
  });
  it('그림만으로 탈락이면 글자를 묻지 않는다', async () => {
    await start();
    expect(await draw({ ...wrong, read: '야옹', kind: '글자' })).toMatchObject({ why: 'miss', read: null });
    expect(asked.letters).toEqual([]);
  });
  it('빈 그림(흰 선뿐이어도) — AI 를 부르지 않고 탈락', async () => {
    await start();
    line([1, 1, 900, 900], { color: 'erase' });
    submit();
    await wait(100);
    expect(run().result).toMatchObject({ pass: false, why: 'blank', guesses: [] });
    expect([asked.look, run().lives]).toEqual([0, 2]);
  });
  it('시간 끝 — 긋던 선은 그때까지 · 틈 안에 온 조각은 받고 그 뒤는 안 받음 · 보너스 없음', async () => {
    await start();
    line([1, 1, 500, 500], { id: 'last' });
    await wait(44_990);
    expect(view().phase).toBe('draw');
    await wait(200);
    expect(line([510, 510], { id: 'last' })).toBe(true);
    await wait(500);
    expect(line([900, 900], { id: 'last' })).toBe(false);
    await wait(100);
    expect(run().result).toMatchObject({ pass: true, bonus: false, points: 1 });
    expect(view().strokes[0].pts).toEqual([1, 1, 500, 500, 510, 510]);
    expect(db.pics[0]).toMatchObject({ how: 'time', drawMs: 45_000 });
  });
  it('AI 실패 한 번 — 같은 그림으로 다시 · 목숨 그대로 / 두 번 — 없던 그림 · 다른 낱말 · 쓴 아이템 돌려줌', async () => {
    await start();
    looks.push(new Error('끊김'));
    line();
    submit();
    await wait(100);
    expect(view()).toMatchObject({ phase: 'judge', again: true, lives: 3 });
    await wait(1_300);
    expect(run().result).toMatchObject({ pass: true });
    await next();
    await Promise.all([item('time'), wait(50)]);
    expect(db.balance).toBe(95);
    const w = run().word.id;
    looks.push(null, null); // 깨진 답
    line();
    submit();
    await wait(1_500);
    expect(run().result).toMatchObject({ pass: false, why: 'void' });
    expect(view()).toMatchObject({ lives: 3, stage: 1, win: 1, over: false });
    expect([db.balance, view().items.time.left]).toEqual([100, 3]);
    await next();
    expect(run().word.id).not.toBe(w);
    expect(run().pics.length).toBe(1);
    expect(db.pics.at(-1)).toMatchObject({ why: 'void', items: [{ kind: 'time' }] });
  });
  it('둘째 물음만 실패하면 첫 답은 다시 묻지 않는다', async () => {
    await start();
    second.push(null, { is: '꼼수', why: '' });
    looks.push(() => ({ ...right(), read: '야옹', kind: '글자' }));
    line();
    submit();
    await wait(1_500);
    expect(run().result!.why).toBe('letters');
    expect([asked.look, asked.letters.length]).toEqual([1, 2]);
  });
});

describe('단계 · 보너스 · 아이템', () => {
  it('세 장 통과하면 다음 단계 · 목숨은 안 돌아옴 · 시간 45/45/60/60/75 · 5단계는 계속', async () => {
    await start();
    await draw(wrong);
    await next();
    const secs: string[] = [];
    for (let i = 0; i < 16; i += 1) {
      secs.push(`${run().stage}:${(run().endsAt - run().startedAt) / 1000}`);
      const r = await draw(right, 100);
      if (i % 3 === 2 && i < 12) expect(r.up).toBe(run().stage);
      else expect(r.up).toBeNull();
      await next();
    }
    expect([...new Set(secs)]).toEqual(['1:45', '2:45', '3:60', '4:60', '5:75']);
    expect(view()).toMatchObject({ stage: 5, need: null, win: 4, lives: 2 });
  });
  it('보너스 경계 — 절반을 "넘게" 남겨야 한다', async () => {
    await start();
    expect(view().bonusUntil).toBe(run().startedAt + 22_500);
    expect(await draw(right, 22_499)).toMatchObject({ bonus: true, points: 2 });
    await next();
    expect(await draw(right, 22_500)).toMatchObject({ bonus: false, points: 1 });
  });
  it('시간 추가 — 5P · +20초 · 그 그림은 보너스 없음', async () => {
    await start();
    const [r] = await Promise.all([item('time'), wait(50)]);
    expect(r).toEqual({ balance: 95 });
    expect(view()).toMatchObject({ bonusUntil: null, items: { time: { left: 2, price: 5 } } });
    expect(run().endsAt - run().startedAt).toBe(65_000);
    expect(await draw()).toMatchObject({ pass: true, bonus: false, points: 1 });
    expect(db.pics[0]).toMatchObject({ limitMs: 65_000, items: [{ kind: 'time' }] });
  });
  it('제시어 변경 — 10P · 같은 단계의 다른 낱말 · 시간 처음부터 · 그림 지움(늦은 옛 선도 안 섞임) · 보너스 다시 됨', async () => {
    await start();
    line([1, 1, 2, 2], { id: 'old' });
    await wait(30_000);
    await Promise.all([item('time'), wait(50)]);
    const w = run().word;
    await Promise.all([item('change'), wait(50)]);
    expect(db.balance).toBe(85);
    expect(run().word.id).not.toBe(w.id);
    expect(run().word.stage).toBe(1);
    expect(view()).toMatchObject({ n: 1, rerolls: 1, strokes: [] });
    expect(run().endsAt - run().startedAt).toBe(45_000);
    expect(sent.some((s) => s.event === 'draw.clear' && s.p.fresh)).toBe(true);
    expect(line([3, 3], { id: 'old', rr: 0 })).toBe(false);
    expect(await draw()).toMatchObject({ bonus: true });
    expect(db.pics[0].items).toMatchObject([{ kind: 'time' }, { kind: 'change', from: w.word }]);
  });
  it('판당 세 번 · 포인트 부족 · 두 번 눌러도 한 번', async () => {
    await start();
    const buy = async (k: any) => (await Promise.all([item(k), wait(50)]))[0];
    const twice = await Promise.all([item('change'), item('change'), wait(50)]);
    expect(twice.slice(0, 2)).toEqual([{ balance: 90 }, { error: '' }]);
    await buy('change');
    await buy('change');
    expect(await buy('change')).toEqual({ error: '이 판에서는 다 썼어요' });
    expect([db.balance, view().items.change.left]).toEqual([70, 0]);
    db.balance = 4;
    expect(await buy('time')).toEqual({ error: '포인트가 모자라요' });
    expect(view().items.time.left).toBe(3);
  });
  it('값을 치르는 사이 그림이 끝나면 돈이 안 나간다', async () => {
    await start();
    await wait(44_990);
    const [r] = await Promise.all([item('time'), wait(50)]);
    expect([r, db.balance]).toEqual([{ error: '' }, 100]);
  });
});

describe('돈', () => {
  it('도는 판은 한도에 닿으면 그 자리에서 기록을 지키고 끝(목숨 그대로)', async () => {
    await start();
    await draw();
    setMoneyForTest({ spent: 79.995 });
    await next();
    expect(view()).toMatchObject({ phase: 'end', lives: 3, end: { reason: 'closed', score: 2 } });
    expect([...db.runs.values()][0]).toMatchObject({ ended: true, reason: 'closed', score: 2 });
  });
  it('AI 가 "더 못 부름"(크레딧 · 열쇠)이면 그리던 그림은 세지 않고 끝 · 쓴 아이템은 돌려줌', async () => {
    await start();
    await Promise.all([item('time'), wait(50)]);
    looks.push(new BotStop('credit'));
    line();
    submit();
    await wait(100);
    expect(view()).toMatchObject({ phase: 'end', lives: 3, end: { reason: 'closed', pics: [] } });
    expect(db.balance).toBe(100);
  });
  it('도는 판마다 한 장 값을 잡아 둔다(도담 게임이 그 돈까지 쓰지 않게)', async () => {
    setMoneyForTest({ spent: 79.975 });
    expect(shutFor(0.012)).toBeNull();
    await start();
    expect(shutFor(0.012)).toBe('cap');
  });
});

describe('끊김 · 서버 다시 켜기', () => {
  it('새 소켓이 이어받는다 · 판정 중에 끊겨도 돌아오면 그 결과', async () => {
    await start();
    line();
    E.drawSoloDisconnected(A, 's1');
    await E.attachDrawSolo(sock('s2'), A);
    expect(view()).toMatchObject({ phase: 'draw', n: 1 });
    expect(view().strokes.length).toBe(1);
    looks.push(wrong);
    submit();
    E.drawSoloDisconnected(A, 's2');
    await wait(100);
    expect(E.drawSoloRunning(A)).toBe(false);
    await wait(3_600_000);
    sent.length = 0;
    expect(await E.attachDrawSolo(sock('s3'), A)).toBe(true);
    expect(view()).toMatchObject({ phase: 'result', lives: 2, result: { why: 'miss' } });
  });
  it('끊긴 채 시간이 끝나면 받은 데까지로 판정하고 기다린다', async () => {
    await start();
    line();
    E.drawSoloDisconnected(A, 's1');
    await wait(46_000);
    expect(run()).toMatchObject({ phase: 'result', n: 1 });
    await wait(600_000);
    expect(run().n).toBe(1);
  });
  it('서버를 다시 켜면 그리던 그림 · 남은 시간 · 점수 · 앞 그림이 그대로 — [이어 하기] 뒤에 시계가 간다', async () => {
    await start();
    await draw();
    await next();
    await Promise.all([item('time'), wait(50)]);
    line([5, 5, 600, 600]);
    await wait(10_000);
    const w = run().word.word, spent = Date.now() - run().startedAt;
    const [d] = await Promise.all([E.drainDrawSolo(1_000), wait(100)]);
    expect(d).toEqual({ held: 1, left: 0 });
    expect(view().phase).toBe('held');
    expect(await E.startDrawSolo(sock(), A, null)).toMatch(/다시 켜는 중/);
    E.resetDrawSoloForTest(); // 프로세스가 새로 켜짐
    await wait(120_000);
    sent.length = 0;
    expect(await E.attachDrawSolo(sock('s9'), A)).toBe(true);
    expect(view()).toMatchObject({ phase: 'held', n: 2, word: w, score: 2, lives: 3, hist: { undo: 1 }, items: { time: { left: 2 } } });
    expect(line()).toBe(false);
    await wait(30_000);
    E.drawSoloResume(A, run().id);
    expect(run().endsAt - Date.now()).toBe(65_000 - spent);
    expect(await draw(wrong)).toMatchObject({ why: 'miss' });
    expect(run().pics.length).toBe(2);
    expect(db.runs.size).toBe(1);
  });
  it('판정 중에 갑자기 죽었으면 켜진 뒤 같은 그림으로 다시 묻는다', async () => {
    await start();
    line([7, 7, 70, 70]);
    looks.push(() => new Promise(() => undefined));
    submit();
    await wait(50);
    E.resetDrawSoloForTest();
    expect(await E.attachDrawSolo(sock('s9'), A)).toBe(true);
    await wait(100);
    expect(run().result).toMatchObject({ pass: true });
    expect(view().strokes[0].pts).toEqual([7, 7, 70, 70]);
  });
  it('갑자기 죽으면 몇 초 전 저장부터', async () => {
    await start();
    line([1, 1, 9, 9], { id: 'a' });
    await wait(3_100);
    line([2, 2, 9, 9], { id: 'b' });
    E.resetDrawSoloForTest();
    await E.attachDrawSolo(sock('s9'), A);
    expect(view()).toMatchObject({ phase: 'held' });
    expect(view().strokes.map((s: any) => s.id)).toEqual(['a']);
  });
  it('도는 판 수 — 그리는 중 · 결과를 보는 중은 세고 · 떠난 판 · 끝난 판은 안 센다', async () => {
    expect(E.drawSoloActive()).toBe(0);
    await start();
    expect(E.drawSoloActive()).toBe(1);
    await draw();
    expect(E.drawSoloActive()).toBe(1);
    E.drawSoloDisconnected(A, 's1');
    expect(E.drawSoloActive()).toBe(0);
    await E.attachDrawSolo(sock('s2'), A);
    expect(E.drawSoloActive()).toBe(1);
    await wait(E.TUNE.IDLE_MS + 1);
    expect(E.drawSoloActive()).toBe(0);
    await Promise.all([E.drawSoloQuit(A), wait(50)]);
    expect(E.drawSoloActive()).toBe(0);
    expect(view().end).toMatchObject({ reason: 'quit', score: 2 });
  });
  it('이미 도는 판이 있으면 새 판 대신 그 판', async () => {
    await start();
    await start();
    expect(db.runs.size).toBe(1);
    await Promise.all([E.drawSoloQuit(A), wait(50)]);
    await start();
    expect(db.runs.size).toBe(2);
    expect(run().score).toBe(0);
  });
});

describe('제보', () => {
  it('탈락한 그림만 · 결과 화면과 끝 화면에서 · 목숨은 그대로', async () => {
    await start();
    await draw();
    expect(await E.drawSoloReport(A, run().id, 1, '', {})).toMatch(/없어요/);
    await next();
    await draw(wrong);
    expect(await E.drawSoloReport(A, run().id, 2, '누가 봐도 맞는데', { ua: 'x' })).toBeNull();
    expect(view()).toMatchObject({ phase: 'result', lives: 2, result: { reported: '누가 봐도 맞는데' } });
    await Promise.all([E.drawSoloQuit(A), wait(50)]);
    expect(await E.drawSoloReport(A, run().id, 2, '', {})).toBeNull();
    expect(view().end.pics[1].reported).toBe('');
    expect(db.reports.length).toBe(2);
    E.drawSoloClose(A);
    expect(E.drawSoloRunForTest(A)).toBeUndefined();
  });
});

describe('★ R182 — 겹치는 순간', () => {
  const crash = async () => { E.resetDrawSoloForTest(); db.dieAt = ''; db.down = false; expect(await E.attachDrawSolo(sock('s9'), A)).toBe(true); };
  it('① 시간 추가와 제출이 같이 — 먼저 온 구매를 치른 뒤 낸다(보너스는 없다 · 그 사이 선은 안 받는다)', async () => {
    await start();
    line();
    await wait(1_000);
    const buy = item('time');
    submit();
    expect(run().phase).toBe('draw');
    expect(line()).toBe(false);
    await Promise.all([buy, wait(100)]);
    expect(run().result).toMatchObject({ pass: true, bonus: false, points: 1 });
    expect(db.balance).toBe(95);
    expect(db.pics[0]).toMatchObject({ limitMs: 65_000, drawMs: 1_000, strokes: 1, items: [{ kind: 'time' }] });
  });
  it('① 제출이 먼저면 구매는 거절 · 돈이 안 나간다', async () => {
    await start();
    line();
    submit();
    const [r] = await Promise.all([item('time'), wait(100)]);
    expect([r, db.balance]).toEqual([{ error: '' }, 100]);
    expect(run().result).toMatchObject({ bonus: true, points: 2 });
  });
  it('① 제시어 변경 뒤에 온 옛 그림의 제출은 버린다 · 새 낱말은 그대로 그린다', async () => {
    await start();
    line();
    const buy = item('change');
    submit();
    await Promise.all([buy, wait(100)]);
    expect(run()).toMatchObject({ phase: 'draw', rerolls: 1, handed: false });
    expect(line()).toBe(true);
  });
  it('① 마감에 걸친 구매가 안 되면(포인트 부족) 그대로 시간 끝으로 판정한다', async () => {
    E.TUNE.GRACE_MS = 5;
    try {
      await start();
      line();
      await wait(44_990);
      db.balance = 4;
      await Promise.all([item('time'), wait(60)]);
      expect(run().phase).not.toBe('draw');
      expect(db.balance).toBe(4);
    } finally { E.TUNE.GRACE_MS = 500; }
  });
  it.each([['값이 나간 직후', 'after', 95, 2, 65], ['값이 나가기 직전', 'before', 100, 3, 45]])('② 구매 %s 서버가 죽음 — 값과 효과가 늘 같이 있거나 같이 없다(시간)', async (_n, when, bal, left, sec) => {
    await start();
    line();
    db.dieAt = when;
    void item('time');
    await wait(50);
    await crash();
    expect(db.balance).toBe(bal);
    expect(view()).toMatchObject({ phase: 'held', items: { time: { left } } });
    expect(view().endsAt - view().startedAt).toBe(sec * 1000);
    expect(view().bonusUntil === null).toBe(when === 'after');
  });
  it('② 구매 직후 서버가 죽음(제시어 변경) — 새 낱말 · 빈 그림판 · 처음부터의 시간', async () => {
    await start();
    line();
    const w = run().word.id;
    db.dieAt = 'after';
    void item('change');
    await wait(50);
    await crash();
    expect(db.balance).toBe(90);
    expect(run().word.id).not.toBe(w);
    expect(view()).toMatchObject({ rerolls: 1, strokes: [], items: { change: { left: 2 } } });
    E.drawSoloResume(A, run().id);
    expect(45_000 - (run().endsAt - Date.now())).toBeLessThan(50); // 값을 치른 몇 밀리초만큼만 갔다
  });
  it('② 값을 치르는 사이의 저장이 아이템을 지우지 못한다', async () => {
    await start();
    line();
    await wait(2_990); // 곧 저장할 때
    const buy = item('time');
    await Promise.all([buy, wait(30)]);
    await wait(10);
    await crash();
    expect(view().items.time.left).toBe(2);
  });
  it('③ 판정을 부른 직후 서버가 죽음 — 켜진 뒤 한 번 더만 묻고 · 점수와 그림은 한 번', async () => {
    await start();
    looks.push(() => new Promise(() => undefined));
    line();
    submit();
    await wait(50);
    expect([...db.runs.values()][0].state).toMatchObject({ phase: 'judge', tries: 1 });
    await crash();
    await wait(100);
    expect(run()).toMatchObject({ phase: 'result', score: 2, win: 1 });
    expect([asked.look, db.pics.length, run().pics.length]).toEqual([2, 1, 1]);
  });
  it('③ 두 번째 물음 중에도 죽으면 더 묻지 않고 없던 그림', async () => {
    await start();
    for (let i = 0; i < 2; i += 1) looks.push(() => new Promise(() => undefined));
    line();
    submit();
    await wait(50);
    await crash();
    await wait(50);
    await crash();
    await wait(50);
    expect(run().result).toMatchObject({ why: 'void' });
    expect([asked.look, run().lives]).toEqual([2, 3]);
  });
  it('③ 판정을 적은 뒤 죽으면 다시 묻지 않는다 · 적기 전에 죽으면 점수도 그림도 없다(반만 적힌 것이 없다)', async () => {
    await start();
    db.down = true; // 판정 결과를 적는 문장이 끝나지 않는다
    await draw();
    expect([db.pics.length, [...db.runs.values()][0].score]).toEqual([0, 0]);
    await crash();
    await wait(100);
    expect([db.pics.length, [...db.runs.values()][0].score, run().score, run().pics.length]).toEqual([1, 2, 2, 1]);
    const n = asked.look;
    await crash();
    await wait(100);
    expect([asked.look, view().phase, view().score]).toEqual([n, 'result', 2]);
  });
  it('③ 마지막 목숨의 판정 뒤 끝 기록 전에 죽어도 그 판은 끝난 판', async () => {
    await start();
    for (let i = 0; i < 3; i += 1) { await draw(wrong); if (i < 2) await next(); }
    const r = [...db.runs.values()][0];
    Object.assign(r, { ended: false, state: { v: 1, seq: 99, tries: 1, voids: 0, model: 'm', phase: 'result', n: 3, wordId: run().word.id, rerolls: 0, used: run().used, stage: 1, win: 0, lives: 0, score: 0, passed: 0, rules: run().rules, count: run().count, here: [], strokes: [], pointsIn: 0, baseMs: 45_000, addMs: 0, spentMs: 0, how: 'button', drawMs: 1, result: run().result } });
    await crash();
    await wait(50);
    expect(view()).toMatchObject({ phase: 'result', over: true });
    expect(r).toMatchObject({ ended: true, reason: 'lives' });
  });
  it('④ 두 기기가 같이 냄 — 판정 한 번 · 점수 한 번 / 같이 시작해도 판 하나', async () => {
    await Promise.all([E.startDrawSolo(sock('a'), A, null), E.startDrawSolo(sock('b'), A, null), wait(20)]);
    expect(db.runs.size).toBe(1);
    line();
    const p = at();
    E.drawSoloSubmit(A, p, false);
    E.drawSoloSubmit(A, p, false);
    await wait(100);
    E.drawSoloSubmit(A, p, false);
    expect([asked.look, db.pics.length, run().score, run().phase]).toEqual([1, 1, 2, 'result']);
    await Promise.all([E.drawSoloNext(A, p.run, 1), E.drawSoloNext(A, p.run, 1), wait(20)]);
    expect(run().n).toBe(2);
    E.drawSoloSubmit(A, p, false); // 앞 그림의 제출이 늦게 왔다
    expect(run().phase).toBe('draw');
  });
  it('⑥ 5단계 낱말 20개를 다 쓰면 — 최근 것을 빼고 다시 · 바꿔 버린 것도 본 것', async () => {
    settings.v = { ...settings.v, need: 1, changeMax: 9, changePrice: 0 };
    await start();
    while (run().stage < 5) { await draw(right, 10); await next(); }
    const seen = [run().word.id];
    const more = async (i: number) => { if (i % 4 === 3 && run().count.change < 9) { await Promise.all([item('change'), wait(20)]); } else { await draw(right, 10); await next(); } seen.push(run().word.id); };
    for (let i = 0; i < 19; i += 1) await more(i);
    expect(new Set(seen).size).toBe(20);
    expect(run().count.change).toBeGreaterThan(3);
    for (let i = 19; i < 39; i += 1) { await more(i); expect(seen.slice(-11, -1)).not.toContain(seen.at(-1)); }
    expect(run().word.stage).toBe(5);
    expect(new Set(seen.slice(20)).size).toBeGreaterThan(15); // 적게 본 것부터 고르게
  });
});

describe('★ R182 — 막은 길', () => {
  it('요청마다 판 · 장 · 변경 횟수 — 하나라도 다르면 되돌리기 · 채우기 · 지우기 · 구매 · 제출이 안 먹는다', async () => {
    await start();
    line();
    const fill = { id: 'f', x: 5, y: 5, color: '#111111' };
    for (const bad of [{ run: '999' }, { run: null }, { n: 2 }, { rr: 1 }, { rr: null }]) {
      for (const w of ['undo', 'redo', 'clear', fill] as any[]) expect(E.drawSoloSheet(A, at(bad), w)).toBe(false);
      expect(await E.drawSoloItem(A, at(bad), 'time')).toEqual({ error: '' });
      E.drawSoloSubmit(A, at(bad), false);
    }
    expect([run().strokes.length, run().phase, db.balance]).toEqual([1, 'draw', 100]);
    expect(E.drawSoloSheet(A, at(), 'undo')).toBe(true);
  });
  it('같은 구매가 다시 와도 한 번(남은 횟수가 다르다)', async () => {
    await start();
    await Promise.all([item('time', 3), wait(50)]);
    const [r] = await Promise.all([item('time', 3), wait(50)]);
    expect([r, db.balance]).toEqual([{ error: '' }, 95]);
  });
  it('둘째 물음이 두 번 깨지면 "맛"이 아니라 그 장 무효 · 목숨 그대로', async () => {
    await start();
    second.push(null, null);
    looks.push(() => ({ ...right(), read: '야옹', kind: '글자' }));
    line();
    submit();
    await wait(1_500);
    expect(run().result).toMatchObject({ pass: false, why: 'void', points: 0 });
    expect(run().lives).toBe(3);
  });
  it('답이 셋보다 적으면 판정이 아니다', async () => {
    const { parseLook } = await import('./judge.js');
    expect(parseLook('{"guess":["사과","배","감"],"read":"","kind":""}')).toMatchObject({ guess: ['사과', '배', '감'] });
    for (const g of ['["사과"]', '["사과","배",""]', '[]']) expect(parseLook(`{"guess":${g},"read":"사과","kind":"글자"}`)).toBeNull();
    expect(parseLook('{"guess":["사과","배"')).toBeNull();
  });
  it('판정을 세 번 내리 못 받으면 기록을 지키고 끝 · 몇 분 쉰다', async () => {
    await start();
    await draw();
    await next();
    for (let i = 0; i < 3; i += 1) {
      looks.push(null, null);
      line();
      submit();
      await wait(1_500);
      expect(run().result!.why).toBe('void');
      await next();
    }
    expect(view()).toMatchObject({ phase: 'end', lives: 3, end: { reason: 'closed', score: 2 } });
    expect(await E.startDrawSolo(sock(), A, null)).toMatch(/몇 분 뒤/);
    await wait(E.TUNE.COOL_MS);
    await start();
  });
  it('첫 낱말만 보고 새 판 — 본 낱말은 다음 판에 다시 안 나온다(같은 단계를 한 바퀴 돌 때까지)', async () => {
    const seen = [];
    for (let i = 0; i < 20; i += 1) { await start(); seen.push(run().word.id); await Promise.all([E.drawSoloQuit(A), wait(20)]); }
    expect(new Set(seen).size).toBe(20);
  });
  it('한 시간 40판 · 그림 300장까지 — 넘으면 기록을 지키고 끝', async () => {
    for (let i = 0; i < E.TUNE.RUNS_PER_HOUR; i += 1) { await start(); if (i < E.TUNE.RUNS_PER_HOUR - 1) await Promise.all([E.drawSoloQuit(A), wait(20)]); }
    let n = E.TUNE.RUNS_PER_HOUR;
    for (; run().phase !== 'end' && n < 400; n += 1) { looks.push(right); line(); submit(); await wait(80); await next(); }
    expect([n, view().end.reason, view().lives]).toEqual([E.TUNE.PICS_PER_HOUR + 1, 'closed', 3]);
    expect(await E.startDrawSolo(sock(), A, null)).toMatch(/40판까지/);
  });
  it('시간을 산 그림은 새로고침 · 서버 다시 켜기 뒤에도 보너스가 없다', async () => {
    await start();
    line();
    await Promise.all([item('time'), wait(50)]);
    await E.attachDrawSolo(sock('s2'), A);
    expect(view().bonusUntil).toBeNull();
    E.resetDrawSoloForTest();
    await E.attachDrawSolo(sock('s3'), A);
    E.drawSoloResume(A, run().id);
    expect(view().bonusUntil).toBeNull();
    expect(await draw()).toMatchObject({ pass: true, bonus: false });
  });
});
