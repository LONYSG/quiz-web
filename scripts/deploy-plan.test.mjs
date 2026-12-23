// ★★★ R175 — 새벽 예약(ops/server/deploy-plan.mjs)을 가짜 시계 · 가짜 서버로: 서버 PC 를 건드리지 않고 갈래마다
import { describe, expect, it } from 'vitest';
import { kst, makePlan, nextDue, parseDeploy } from '../ops/server/deploy-plan.mjs';

const T = (s) => Date.parse(`${s}:00+09:00`);
const D = '2026-12-24';

function rig(over = {}) {
  const w = {
    now: T('2026-12-23 22:00'), plan: null, last: null, timer: false, notice: [], calls: [], log: [], rec: [],
    rooms: 1, noticeUp: true, backup: true, prepareMs: 3 * 60_000, planned: { state: 'ok', cutSec: 3 }, prepareOk: true, onPrepare: null, sha: 'aaaaaaa1', reboot: null, ...over,
  };
  const copy = (v) => (v ? JSON.parse(JSON.stringify(v)) : null); // 파일처럼 — 같은 객체를 나눠 갖지 않는다
  const io = {
    now: () => w.now, time: () => w.time ?? '05:00', log: (s) => w.log.push(s), record: (s) => w.rec.push(s),
    loadPlan: () => copy(w.plan), savePlan: (p) => (w.plan = copy(p)), loadLast: () => copy(w.last), saveLast: (l) => (w.last = copy(l)),
    timer: (on) => (w.timer = on), stopLegacy: () => w.calls.push('legacy'), resolve: () => w.sha,
    backupOk: () => w.backup, moveReboot: () => w.reboot, busy: async () => w.rooms > 0,
    notice: async (at, postponed) => { w.notice.push(at ? `on ${kst(at).slice(11)}` : postponed ? 'postponed' : 'off'); return w.noticeUp; },
    deploy: (args) => {
      w.calls.push(`${args[0]} ${args[1]}@${kst(w.now).slice(11)}`);
      if (args[0] === '--prepare') { w.now += w.prepareMs; w.onPrepare?.(); return { ok: w.prepareOk, dir: w.prepareOk ? '/rel/x' : null, tail: '빌드 결과 없음' }; }
      w.dir = args[2];
      return { ok: w.planned.state === 'ok', mig: false, tail: '마지막 줄', cutSec: null, ...w.planned };
    },
  };
  const p = makePlan(io);
  /** 타이머처럼 1분마다 — 켜져 있을 때만 · 조립이 도는 동안은 건너뜀 */
  const until = async (hm, off = []) => {
    for (const end = T(hm); ; ) {
      const next = Math.floor(w.now / 60_000) * 60_000 + 60_000;
      if (next > end) return;
      w.now = next;
      if (w.timer && !off.some(([a, b]) => w.now >= T(a) && w.now < T(b))) await p.tick();
    }
  };
  return { w, p, until, io };
}

describe('시각', () => {
  it('공지 1시간을 지킬 수 있는 첫 05:00', () => {
    expect(kst(nextDue(T('2026-12-23 22:00'), '05:00'))).toBe(`${D} 05:00`);
    expect(kst(nextDue(T(`${D} 03:59`), '05:00'))).toBe(`${D} 05:00`);
    expect(kst(nextDue(T(`${D} 04:01`), '05:00'))).toBe('2026-12-25 05:00');
    expect(kst(nextDue(T('2026-12-31 23:00'), '05:20'))).toBe('2027-01-01 05:20');
  });
});

describe('잘 되는 길', () => {
  it('04:00 공지 · 04:50 조립 · 05:00 한 번 · 방이 있어도 올림 · 결과 한 줄', async () => {
    const { w, p, until } = rig();
    expect(await p.set('main')).toBe(0);
    expect(w.timer).toBe(true);
    await until(`${D} 03:59`);
    expect(w.notice).toEqual([]);
    await until(`${D} 04:00`);
    expect(w.notice).toEqual(['on 05:00']);
    await until(`${D} 04:59`);
    expect(w.calls).toEqual(['legacy', '--prepare aaaaaaa1@04:50']);
    await until(`${D} 06:00`);
    expect(w.calls.slice(2)).toEqual(['--planned aaaaaaa1@05:00']);
    expect(w.dir).toBe('/rel/x');
    expect(w.last).toMatchObject({ result: 'done', cutSec: 3, rolledBack: false });
    expect(w.plan).toBe(null);
    expect(w.timer).toBe(false);
    expect(w.notice).not.toContain('postponed');
    expect(w.rec).toEqual([`예정 ${D} 05:00 · aaaaaaa1 · 끊김 3초 · 성공 · 되돌림 아니요`]);
  });
  it('시각 설정 한 곳(05:20)', async () => {
    const { w, p, until } = rig({ time: '05:20' });
    await p.set('main');
    await until(`${D} 06:00`);
    expect(w.notice[0]).toBe('on 05:20');
    expect(w.calls.slice(1)).toEqual(['--prepare aaaaaaa1@05:10', '--planned aaaaaaa1@05:20']);
  });
});

describe('걸기 · 바꾸기 · 취소', () => {
  it('고정 전에 다시 걸면 커밋만 바뀜(예약은 하나)', async () => {
    const { w, p, until } = rig();
    await p.set('main');
    w.sha = 'bbbbbbb2';
    await p.set('main');
    expect(w.plan).toMatchObject({ sha: 'bbbbbbb2', due: T(`${D} 05:00`) });
    await until(`${D} 05:01`);
    expect(w.calls.filter((c) => c.startsWith('--planned'))).toEqual(['--planned bbbbbbb2@05:00']);
  });
  it('04:00 뒤에는 바꾸지 못함 — 공지한 커밋 그대로', async () => {
    const { w, p, until } = rig();
    await p.set('main');
    await until(`${D} 04:20`);
    w.sha = 'bbbbbbb2';
    expect(await p.set('main')).toBe(2);
    expect(w.plan.sha).toBe('aaaaaaa1');
  });
  it('04:00 을 넘겨 처음 걸면 다음 날', async () => {
    const { w, p, until } = rig({ now: T(`${D} 04:20`) });
    await p.set('main');
    await until(`${D} 06:00`);
    expect(w.notice).toEqual([]);
    expect(w.plan.due).toBe(T('2026-12-25 05:00'));
  });
  it('공지 전 취소 = 조용히 · 공지 뒤 취소 = "미뤄졌어요" 한 번', async () => {
    const a = rig();
    await a.p.set('main');
    await a.p.cancel();
    expect([a.w.notice, a.w.timer, a.w.plan, a.w.last.result]).toEqual([[], false, null, 'cancelled']);
    const b = rig();
    await b.p.set('main');
    await b.until(`${D} 04:30`);
    await b.p.cancel();
    await b.until(`${D} 06:00`);
    expect(b.w.notice.filter((n) => n === 'postponed')).toHaveLength(1);
    expect(b.w.notice.at(-1)).toBe('postponed');
    expect(b.w.calls).toEqual(['legacy']);
  });
  it('조립하는 사이 취소하면 05:00 에 올리지 않음(되살아나지 않음)', async () => {
    const { w, p, until } = rig();
    await p.set('main');
    w.onPrepare = () => void p.cancel();
    await until(`${D} 06:00`);
    expect(w.plan).toBe(null);
    expect(w.calls.some((c) => c.startsWith('--planned'))).toBe(false);
  });
  it('방이 비어도 05:00 까지 기다림', async () => {
    const { w, p, until } = rig({ rooms: 0 });
    await p.set('main');
    await until(`${D} 04:59`);
    expect(w.calls.some((c) => c.startsWith('--planned'))).toBe(false);
  });
  it('못 찾는 커밋은 안 걸림', async () => {
    const { w, p } = rig({ sha: null });
    expect(await p.set('nope')).toBe(1);
    expect(w.plan).toBe(null);
  });
});

describe('그날은 취소 — 서버 그대로 · 미뤄졌어요 한 번 · 다시 안 함', () => {
  const cases = {
    '새벽 백업이 없음': [{ backup: false }, /백업/],
    '조립 · 마이그레이션 확인 실패': [{ prepareOk: false }, /준비 실패: 빌드/],
    '조립이 05:00 을 많이 넘김': [{ prepareMs: 15 * 60_000 }, /늦게/],
  };
  for (const [name, [over, re]] of Object.entries(cases))
    it(name, async () => {
      const { w, p, until } = rig(over);
      await p.set('main');
      await until('2026-12-25 06:00');
      expect(w.last).toMatchObject({ result: 'cancelled', cutSec: null });
      expect(w.last.reason).toMatch(re);
      expect(w.notice.filter((n) => n === 'postponed')).toHaveLength(1);
      expect(w.calls.some((c) => c.startsWith('--planned'))).toBe(false);
      expect(w.timer).toBe(false);
    });
  it('조립이 05:00 을 조금 넘겨 끝나면 그 자리에서 한 번', async () => {
    const { w, p, until } = rig({ prepareMs: 10.5 * 60_000 });
    await p.set('main');
    await until(`${D} 06:00`);
    expect(w.calls.filter((c) => c.startsWith('--planned'))).toHaveLength(1);
    expect(w.last.result).toBe('done');
  });
  it('공지를 못 띄웠고 사람이 있으면 취소 · 아무도 없으면 올림', async () => {
    const a = rig({ noticeUp: false });
    await a.p.set('main');
    await a.until(`${D} 06:00`);
    expect(a.w.last.reason).toMatch(/공지/);
    const b = rig({ noticeUp: false, rooms: 0 });
    await b.p.set('main');
    await b.until(`${D} 06:00`);
    expect(b.w.last.result).toBe('done');
  });
});

describe('서버가 꺼졌다 켜짐', () => {
  it('05:00 을 지나 켜지면 실행하지 않고 취소로 적음', async () => {
    const { w, p, until } = rig();
    await p.set('main');
    await until(`${D} 07:00`, [[`${D} 04:55`, `${D} 06:30`]]);
    expect(w.last).toMatchObject({ result: 'cancelled' });
    expect(w.last.reason).toMatch(/지남/);
    expect(w.calls.some((c) => c.startsWith('--planned'))).toBe(false);
  });
  it('조립 · 올리는 도중 꺼지면 다시 하지 않음', async () => {
    for (const [state, result] of [['preparing', 'cancelled'], ['running', 'failed']]) {
      const { w, p } = rig();
      await p.set('main');
      Object.assign(w.plan, { state, pinnedAt: 1 });
      w.now = T(`${D} 04:58`);
      await p.tick();
      expect(w.last.result).toBe(result);
      expect(w.calls).toEqual(['legacy']);
    }
  });
});

describe('올린 뒤', () => {
  it('새 코드가 안 떠서 되돌림 = 실패 · 되돌림 예 · 미뤄졌어요', async () => {
    const { w, p, until } = rig({ planned: { state: 'rolled', cutSec: 44 } });
    await p.set('main');
    await until('2026-12-25 06:00');
    expect(w.last).toMatchObject({ result: 'failed', rolledBack: true, cutSec: 44 });
    expect(w.notice.at(-1)).toBe('postponed');
    expect(w.calls.filter((c) => c.startsWith('--planned'))).toHaveLength(1);
  });
  it('마이그레이션 적용 뒤 안 뜸 = 실패 · 되돌림 아니요', async () => {
    const { w, p, until } = rig({ planned: { state: 'down', cutSec: 40, mig: true } });
    await p.set('main');
    await until(`${D} 06:00`);
    expect(w.last).toMatchObject({ result: 'failed', rolledBack: false, mig: true });
    expect(w.last.reason).toMatch(/★/);
  });
});

it('RESULT 줄 읽기', () => {
  expect(parseDeploy('[deploy] 끝\nRESULT state=ok cut=3 mig=1 dir=/a/b\n', 0)).toEqual({ ok: true, state: 'ok', cutSec: 3, mig: true, dir: '/a/b', tail: '[deploy] 끝' });
  expect(parseDeploy('★ 멈춤\nRESULT state=same cut= mig=0 dir=\n', 1)).toMatchObject({ ok: false, state: 'same', cutSec: null, dir: null, tail: '★ 멈춤' });
  expect(parseDeploy('', null)).toMatchObject({ ok: false, state: null });
});
