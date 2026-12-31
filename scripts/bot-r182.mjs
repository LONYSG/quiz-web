// =============================================================================
// ★★★ R182 — 솔로 그림왕의 겹치는 순간 여섯을 실제 서버로(먼저 npm run build): 가짜 API(돈 0) · 검사 DB 사본 · 서버를 여러 번 갑자기 죽인다
//   node scripts/bot-r182.mjs      ⑤ 도담과 그림왕이 같이 부르는 것은 단위 시험(server/src/bot/claude.test.ts) — 여기서는 그림왕 둘
// =============================================================================
import { spawn } from 'node:child_process';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import pg from 'pg';
import { io } from 'socket.io-client';
import { DEFAULT_BOT_SETTINGS, DEFAULT_DRAW_SOLO } from '../shared/dist/index.js';
import { adoptReports } from '../shared/dist/reportAdopt.js';
import { TEST_DATABASE_URL } from './test-db.mjs';
import { claimParallel } from './ui-check-parallel.mjs';
import { fakeClaude } from './fake-claude.mjs';

const SECRET = 'r181-internal-secret-0123456789abcdef';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? (pass += 1) : (fail += 1); console.log(`  ${c ? 'OK  ' : 'FAIL'}  ${n}${c || d === '' ? '' : `  — ${(typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 600)}`}`); };
const until = async (f, ms, what) => { const t = Date.now() + ms; while (Date.now() < t) { const v = await f(); if (v) return v; await sleep(25); } throw new Error(`기다리다 끝남: ${what}`); };
const slot = await claimParallel({ ROOT: path.resolve('.'), candidates: [3101, 3301, 4101, 5101, 6101], templateUrl: TEST_DATABASE_URL, tag: 'r182' });
const BASE = `http://localhost:${slot.port}`;
const db = new pg.Client({ connectionString: slot.dbUrl });
await db.connect();
const one = async (q, a = []) => (await db.query(q, a)).rows[0];
const put = (key, v) => db.query(`INSERT INTO game_settings (key, value) VALUES ($1, $2::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [key, JSON.stringify(v)]);
const inner = (p) => fetch(`${BASE}/internal/admin/${p}`, { method: 'POST', headers: { 'x-admin-internal': SECRET, 'content-type': 'application/json' }, body: '{}' });
const set = async (o = {}, bot = {}) => { await put('drawsolo', { ...DEFAULT_DRAW_SOLO, open: 'friends', ...o }); await put('bot', { ...DEFAULT_BOT_SETTINGS, ...bot }); await inner('drawsolo-settings').catch(() => 0); await inner('bot-settings').catch(() => 0); await sleep(150); };

/** 다음 답들 — 함수(지금 제시어) → { guess, read, kind } | 'fail' | 'junk' · 없으면 정답 */
let word = '', plan = [], letters = [], slow = 0;
const api = await fakeClaude((body) => {
  if (String(body.system?.[0]?.text).includes('심판')) return { lines: [letters.shift() ?? { why: '', is: '맛' }], usage: { input_tokens: 200, output_tokens: 20 } };
  const p = plan.shift();
  const a = typeof p === 'function' ? p(word) : p;
  if (a === 'fail') return { status: 400, type: 'invalid_request_error', message: 'bad' };
  if (a === 'junk') return { lines: ['그림이 참 멋지네요'] };
  if (a === 'credit') return { status: 400, type: 'invalid_request_error', message: 'Your credit balance is too low' };
  return { lines: [a ?? { guess: ['돌멩이', word, '그림자'], read: '', kind: '' }], usage: { input_tokens: 700, output_tokens: 60 }, firstMs: 60 + slow };
});
const looks = () => api.calls.filter((c) => !String(c.body.system[0].text).includes('심판'));
const WRONG = { guess: ['돌멩이', '먼지', '그림자'], read: '', kind: '' };

let srv, log = '';
const boot = async () => {
  srv = spawn(process.execPath, ['server/dist/index.js'], { env: { ...process.env, DATABASE_URL: slot.dbUrl, QUIZ_TEST_SERVER: '1', PORT: String(slot.port), GONGBANG: '1', SOLO: '1', BELT: '1', SESSION_SECRET: 'r181-session-0123456789abcdef', ADMIN_INTERNAL_SECRET: SECRET, BOT_BRAIN: 'claude', BOT_API_URL: api.url } });
  for (const s of [srv.stdout, srv.stderr]) s.on('data', (d) => (log += d));
  await until(() => fetch(`${BASE}/healthz`).then((r) => r.ok).catch(() => false), 20_000, '서버');
};
const health = async () => (await (await fetch(`${BASE}/healthz`)).json()).solo;
const sockOf = async (cookie) => {
  const s = io(BASE, { transports: ['websocket'], reconnection: false, extraHeaders: { cookie: `qw_session=${cookie}` } });
  const c = { s, v: null, none: 0, err: [], ev: [] };
  s.onAny((e, p) => c.ev.push([e, p]));
  s.on('drawsolo.state', (v) => { c.v = v; word = v.word; });
  s.on('drawsolo.none', () => (c.none += 1));
  s.on('error', (e) => c.err.push(e.message));
  s.on('drawsolo.reported', (r) => (c.reported = r));
  s.on('points.changed', (p) => (c.points = p.balance));
  await new Promise((r) => s.on('connect', r));
  return c;
};
let seq = 0;
/** 요청에 붙이는 판 · 장 · 변경 횟수(★ R182) */
const at = (c) => ({ run: c.v.run, n: c.v.n, rr: c.v.rerolls });
const stroke = (c, pts = [200, 200, 800, 300, 500, 800]) => { const id = `k${(seq += 1)}`; c.s.emit('drawsolo.stroke', { id, color: '#111111', width: 8, pts, ...at(c) }); return id; };
const phase = (c, p, ms = 8000) => until(() => c.v?.phase === p, ms, `${p}(지금 ${c.v?.phase})`);
const pic = async (c, a, draw = true) => { if (a !== undefined) plan.push(a); if (draw) stroke(c); c.s.emit('drawsolo.submit', at(c)); await phase(c, 'result'); return c.v.result; };
const next = async (c) => { const n = c.v.n; c.s.emit('drawsolo.next', at(c)); await until(() => c.v.n > n || c.v.phase === 'end', 5000, '다음'); };
const start = async (c) => { c.s.emit('drawsolo.start'); await until(() => c.v?.phase === 'draw' || c.err.length, 5000, '시작'); };
try {
  await set();
  await boot();
  const mk = async (i) => {
    const r = await fetch(`${BASE}/api/auth/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId: `r182b${i}`, password: 'uic1234', nickname: `그림${i}` }) });
    return /qw_session=([^;]*)/.exec(r.headers.get('set-cookie') ?? '')?.[1];
  };
  const C = [await mk(0), await mk(1)];
  await db.query(`UPDATE accounts SET is_friend = true WHERE login_id LIKE 'r182b%'`);
  const me = (await one(`SELECT id::text FROM accounts WHERE login_id = 'r182b0'`)).id;
  const bal = async () => (await (await fetch(`${BASE}/api/me/points`, { headers: { cookie: `qw_session=${C[0]}` } })).json()).balance;
  await db.query(`DELETE FROM point_grants WHERE account_id = $1`, [me]);
  await db.query(`INSERT INTO point_grants (account_id, amount, reason, note) VALUES ($1, 1000, 'admin', 'r182')`, [me]);
  const die = async () => { const x = new Promise((r) => srv.once('exit', r)); srv.kill('SIGKILL'); await x; };
  const spends = async () => (await one(`SELECT count(*)::int AS n FROM point_spends WHERE account_id = $1 AND reason = 'drawsolo-item'`, [me])).n;
  const runRow = () => one(`SELECT id::text, score, state, shown FROM drawsolo_runs WHERE account_id = $1 AND ended_at IS NULL`, [me]);
  /** 판의 줄을 잡아 둔다 — 그 사이 서버의 저장 · 구매 · 판정 기록은 기다린다 → 그때 죽이면 "반만 적힌" 것이 있는지 드러난다 */
  const lock = async () => { const l = new pg.Client({ connectionString: slot.dbUrl }); await l.connect(); await l.query('BEGIN'); await l.query(`SELECT 1 FROM drawsolo_runs WHERE account_id = $1 AND ended_at IS NULL FOR UPDATE`, [me]); return async () => { await l.query('ROLLBACK'); await l.end(); await sleep(150); }; };
  const back = async () => { await boot(); c = await sockOf(C[0]); await until(() => c.v, 5000, '다시 붙음'); };
  const resume = async () => { c.s.emit('drawsolo.resume', at(c)); await phase(c, 'draw'); };

  let c = await sockOf(C[0]);
  await start(c);

  console.log('── ① 제출과 시간 추가가 동시에');
  stroke(c);
  c.s.emit('drawsolo.item', { ...at(c), kind: 'time', left: 3 });
  c.s.emit('drawsolo.submit', at(c));
  await phase(c, 'result');
  ok('구매가 먼저 — 5P · 통과 1점(보너스 없음)', c.v.result.points === 1 && !c.v.result.bonus && (await bal()) === 995 && c.v.items.time.left === 2, [c.v.result, await bal()]);
  await next(c);
  stroke(c);
  c.s.emit('drawsolo.submit', at(c));
  c.s.emit('drawsolo.item', { ...at(c), kind: 'time', left: 2 });
  await phase(c, 'result');
  await sleep(200);
  ok('제출이 먼저 — 구매 거절 · 보너스 그대로', c.v.result.points === 2 && (await bal()) === 995 && c.v.items.time.left === 2, [c.v.result, await bal()]);
  await next(c);
  const old = at(c), w0 = c.v.word;
  stroke(c);
  c.s.emit('drawsolo.item', { ...old, kind: 'change', left: 3 });
  for (const e of ['undo', 'clear', 'submit']) c.s.emit(`drawsolo.${e}`, old);
  c.s.emit('drawsolo.fill', { ...old, id: 'late', x: 5, y: 5, color: '#111111' });
  await until(() => c.v.rerolls === 1, 3000, '변경');
  c.s.emit('drawsolo.fill', { ...old, id: 'late2', x: 5, y: 5, color: '#111111' });
  await sleep(200);
  c.s.emit('drawsolo.sync', {});
  await sleep(100);
  ok('변경 앞에 보낸 제출 · 채우기가 새 낱말에 안 들어간다', c.v.phase === 'draw' && c.v.word !== w0 && c.v.strokes.length === 0, c.v);
  c.err.length = 0;
  c.s.emit('drawsolo.submit', { n: c.v.n });
  await until(() => c.err.length, 2000, '옛 화면');
  ok('판 번호가 없는 옛 화면 — 새로고침을 권하고 아무 일도 없다', /새로고침/.test(c.err[0]) && c.v.phase === 'draw', c.err);

  console.log('── ② 구매 직후 서버가 죽음');
  stroke(c);
  await sleep(3300);
  let n0 = await spends(), left0 = c.v.items.time.left;
  let free = await lock();
  c.s.emit('drawsolo.item', { ...at(c), kind: 'time', left: left0 });
  await sleep(500);
  await die();
  await free();
  await back();
  ok('값을 치르다 죽음 — 값도 효과도 없다', (await spends()) === n0 && c.v.items.time.left === left0 && c.v.endsAt - c.v.startedAt === 45_000, [await spends(), n0, c.v.items]);
  await resume();
  let both = 0;
  for (let i = 0; i < 2; i += 1) {
    n0 = await spends();
    left0 = c.v.items.time.left;
    const t0 = c.v.endsAt - c.v.startedAt;
    c.s.emit('drawsolo.item', { ...at(c), kind: 'time', left: left0 });
    while ((await spends()) === n0) await sleep(1);
    await die(); // 값이 나간 것이 보이자마자
    await back();
    if (c.v.items.time.left === left0 - 1 && c.v.endsAt - c.v.startedAt === t0 + 20_000 && c.v.bonusUntil === null) both += 1;
    await resume();
  }
  ok('값이 나가자마자 죽음(두 번) — 효과가 남아 있다', both === 2, c.v);

  console.log('── ③ 판정 호출 직후 서버가 죽음');
  const scoreBefore = c.v.score, n3 = c.v.n;
  let calls = looks().length;
  slow = 3000;
  c.s.emit('drawsolo.submit', at(c));
  await until(() => looks().length > calls, 5000, '부름');
  await die();
  slow = 0;
  await back();
  await phase(c, 'result');
  const rows3 = async (n) => (await one(`SELECT count(*)::int AS n FROM drawsolo_pics p JOIN drawsolo_runs r ON r.id = p.run_id WHERE r.account_id = $1 AND p.n = $2`, [me, n])).n;
  await sleep(200);
  ok('같은 그림으로 한 번 더만 묻고 · 점수와 그림은 한 번', looks().length === calls + 2 && c.v.score === scoreBefore + 1 && (await rows3(n3)) === 1 && c.v.strokes.length === 1, [looks().length - calls, c.v.score, scoreBefore]);
  await next(c);
  stroke(c);
  await sleep(3300);
  calls = looks().length;
  c.s.emit('drawsolo.submit', at(c));
  await until(() => looks().length > calls, 5000, '부름');
  free = await lock(); // 답은 왔는데 적지 못한다
  await sleep(600);
  await die();
  await free();
  const r3 = await runRow(), p3 = await rows3(c.v.n);
  ok('답을 적다 죽음 — 그림 줄과 점수가 같이 있거나 같이 없다', (p3 === 1) === (r3.score > scoreBefore + 1), [p3, r3.score, scoreBefore]);
  await back();
  await phase(c, 'result');
  await sleep(200);
  ok('켜진 뒤 — 점수 한 번', (await rows3(c.v.n)) === 1 && c.v.score === scoreBefore + 3 && (await runRow()).score === c.v.score, [c.v.score, scoreBefore]);

  console.log('── ④ 두 기기가 같이 냄');
  await next(c);
  stroke(c);
  await sleep(100);
  calls = looks().length;
  const s4 = c.v.score, p4 = at(c);
  const two = sockOf(C[0]);
  c.s.emit('drawsolo.submit', p4);
  const d = await two;
  for (let i = 0; i < 3; i += 1) { c.s.emit('drawsolo.submit', p4); d.s.emit('drawsolo.submit', p4); }
  await phase(d, 'result');
  await sleep(200);
  ok('판정 한 번 · 점수 한 번 · 먼저 있던 기기는 끊긴다', looks().length === calls + 1 && d.v.score === s4 + 2 && (await rows3(p4.n)) === 1 && !c.s.connected, [looks().length - calls, d.v.score, s4]);
  c = d;
  c.s.emit('drawsolo.quit', {});
  await phase(c, 'end');
  c.s.emit('drawsolo.close', {});
  await sleep(100);

  console.log('── ⑤ 월 한도 직전에 둘이 같이 부름');
  const o = await sockOf(C[1]);
  c.v = null;
  await start(c);
  await start(o);
  stroke(c);
  stroke(o);
  await sleep(500);
  const used = (await one(`SELECT coalesce(sum(usd), 0)::float AS n FROM bot_usage`)).n;
  await set({}, { monthlyUsd: Math.ceil((used + 0.026) * 10_000) / 10_000 }); // 한 번은 되고 둘은 안 되는 만큼
  calls = looks().length;
  slow = 400;
  const guessBoth = (b) => ({ guess: ['가', '나', '다'], read: '', kind: '' });
  plan.push(guessBoth, guessBoth);
  c.s.emit('drawsolo.submit', at(c));
  o.s.emit('drawsolo.submit', at(o));
  await until(() => [c, o].every((x) => ['result', 'end'].includes(x.v.phase)), 8000, '둘 다');
  slow = 0;
  plan.length = 0;
  const shut = [c, o].filter((x) => x.v.phase === 'end');
  ok('하나만 나가고 다른 하나는 기록을 지키고 끝 · 목숨 그대로', looks().length === calls + 1 && shut.length === 1 && shut[0].v.end.reason === 'closed' && shut[0].v.lives === 3, [looks().length - calls, c.v.phase, o.v.phase]);
  await set();
  for (const x of [c, o]) { x.s.emit('drawsolo.quit', {}); await phase(x, 'end'); x.s.emit('drawsolo.close', {}); }
  o.s.close();

  console.log('── ⑥ 5단계 낱말 20개를 다 씀');
  await set({ need: 1, changePrice: 0, changeMax: 9 });
  await sleep(100);
  c.v = null;
  await start(c);
  while (c.v.stage < 5) { await pic(c); await next(c); }
  const seen = [c.v.word];
  for (let i = 0; i < 27; i += 1) {
    if (i % 5 === 4 && c.v.items.change.left > 0) { const k = c.v.rerolls; c.s.emit('drawsolo.item', { ...at(c), kind: 'change', left: c.v.items.change.left }); await until(() => c.v.rerolls > k, 3000, '변경'); }
    else { await pic(c); await next(c); }
    seen.push(c.v.word);
  }
  ok('한 바퀴 동안 안 겹침(바꿔 버린 것도 본 것) · 그 뒤는 최근 10개를 빼고', new Set(seen.slice(0, 20)).size === 20 && seen.slice(20).every((w, i) => !seen.slice(10 + i, 20 + i).includes(w)), seen);
  await sleep(200);
  const shown = (await runRow()).shown;
  ok('보여 준 낱말이 판에 남는다', shown.length === seen.length + 4, shown.length);

  console.log('── 제보의 보상');
  await pic(c, WRONG);
  c.s.emit('drawsolo.report', { run: c.v.run, n: c.v.n, text: '억울', device: {} });
  await until(() => c.reported, 3000, '제보');
  c.s.emit('drawsolo.report', { run: c.v.run, n: c.v.n, text: '또', device: {} });
  await sleep(300);
  const reps = (await db.query(`SELECT id::text FROM app_reports WHERE account_id = $1`, [me])).rows.map((r) => r.id), b0 = await bal();
  await db.query('BEGIN');
  const plan7 = await adoptReports(db, reps, 'r182');
  await db.query('COMMIT');
  const h7 = await one(`SELECT handled_at IS NOT NULL AS handled, adopted_at IS NULL AS plain FROM app_reports WHERE id = $1`, [reps[0]]);
  ok('그림 하나에 제보 하나 · 채택해도 처리만(포인트 0)', reps.length === 1 && plan7.points === 0 && h7.handled && h7.plain && (await bal()) === b0, [reps, plan7, h7]);

  console.log('── 90일 지난 그림');
  const total = (await one(`SELECT count(*)::int AS n FROM drawsolo_pics`)).n;
  await db.query(`UPDATE drawsolo_pics SET at = now() - interval '91 days' WHERE id IN (SELECT p.id FROM drawsolo_pics p LEFT JOIN app_reports r ON r.drawsolo_pic_id = p.id WHERE p.ops IS NOT NULL ORDER BY r.id NULLS LAST LIMIT 2)`);
  const daily = spawn(process.execPath, ['--input-type=module', '-e', `const d = await import('./server/dist/chatlog/daily.js'); await d.runChatDaily(); process.exit(0)`], { env: { ...process.env, DATABASE_URL: slot.dbUrl } });
  await new Promise((r) => daily.once('exit', r));
  const p90 = await one(`SELECT count(*)::int AS n, count(*) FILTER (WHERE at < now() - interval '90 days' AND ops IS NULL)::int AS gone, count(*) FILTER (WHERE at < now() - interval '90 days' AND ops IS NOT NULL)::int AS kept, bool_or(ops IS NULL AND id = (SELECT drawsolo_pic_id FROM app_reports WHERE drawsolo_pic_id IS NOT NULL LIMIT 1)) AS rep FROM drawsolo_pics`);
  ok('그림만 비우고 줄은 남는다 · 제보한 그림도', p90.n === total && p90.gone === 2 && p90.kept === 0 && p90.rep, p90);
} catch (err) {
  ok('흐름', false, err.stack);
  console.log(log.slice(-1500));
} finally {
  srv?.kill();
  await sleep(300);
  await db.end().catch(() => 0);
  await api.close();
  await slot.release();
}
console.log(`\nr182 ${pass}/${pass + fail}`);
process.exit(fail ? 1 : 0);
