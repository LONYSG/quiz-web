// =============================================================================
// ★★★ R183 — 라이어 도담(가짜 머리)을 실제 서버로(먼저 npm run build): 검사 DB 사본 · 여러 방을 나란히 · 끝에 서버를 갑자기 죽였다 켠다 (약 1분 · AI 돈 0)
//   node scripts/bot-r183.mjs
// =============================================================================
import { spawn } from 'node:child_process';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import pg from 'pg';
import { io } from 'socket.io-client';
import { BOT_ID, DEFAULT_BOT_SETTINGS } from '../shared/dist/index.js';
import { TEST_DATABASE_URL } from './test-db.mjs';
import { claimParallel } from './ui-check-parallel.mjs';
import { fakeClaude } from './fake-claude.mjs';

const SECRET = 'r183-internal-secret-0123456789abcdef';
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? (pass += 1) : (fail += 1); console.log(`  ${c ? 'OK  ' : 'FAIL'}  ${n}${c || d === '' ? '' : `  — ${(typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 900)}`}`); };
const until = async (f, ms, what) => { const t = Date.now() + ms; while (Date.now() < t) { const v = await f(); if (v) return v; await sleep(25); } throw new Error(`기다리다 끝남: ${what}`); };
const slot = await claimParallel({ ROOT: path.resolve('.'), candidates: [3101, 3301, 4101, 5101, 6101], templateUrl: TEST_DATABASE_URL, tag: 'r183' });
const BASE = `http://localhost:${slot.port}`;
const db = new pg.Client({ connectionString: slot.dbUrl });
await db.connect();
const rowsOf = async (q, a = []) => (await db.query(q, a)).rows;
const setBot = async (draw, liar, o = {}) => {
  await db.query(`INSERT INTO game_settings (key, value) VALUES ('bot', $1::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [JSON.stringify({ ...DEFAULT_BOT_SETTINGS, price: 7, ...o, open: draw, liar: { ...DEFAULT_BOT_SETTINGS.liar, open: liar, price: 5 } })]);
  await fetch(`${BASE}/internal/admin/bot-settings`, { method: 'POST', headers: { 'x-admin-internal': SECRET, 'content-type': 'application/json' }, body: '{}' }).catch(() => 0);
  await sleep(150);
};
const api = await fakeClaude(() => ({ lines: [{ t: 'none' }] }));
let srv, log = '';
const boot = async (env = { BOT_BRAIN: 'fake' }) => {
  srv = spawn(process.execPath, ['server/dist/index.js'], { env: { ...process.env, DATABASE_URL: slot.dbUrl, QUIZ_TEST_SERVER: '1', PORT: String(slot.port), GONGBANG: '1', SESSION_SECRET: 'r183-session-0123456789abcdef', ADMIN_INTERNAL_SECRET: SECRET, MINIGAME_TEST_STEP: '1', LIAR_SCALE: '0.08', BOT_LIAR_THINK_MS: '800', BOT_GAP_MS: '100', BOT_RETRY_MS: '120', BOT_IDLE_MS: '900', ...env } });
  for (const s of [srv.stdout, srv.stderr]) s.on('data', (d) => (log += d));
  await until(() => fetch(`${BASE}/healthz`).then((r) => r.ok).catch(() => false), 20_000, '서버');
};
const die = async () => { const x = new Promise((r) => srv.once('exit', r)); srv.kill('SIGKILL'); await x; };

let made = 0;
/** 사람 하나 — 라이어 판을 스스로 한다(plan 으로 바꾼다) */
async function person(points = 1000) {
  const login = `r183b${(made += 1)}`;
  const r = await fetch(`${BASE}/api/auth/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId: login, password: 'uic1234', nickname: `사람${made}` }) });
  const p = { cookie: /qw_session=([^;]*)/.exec(r.headers.get('set-cookie') ?? '')?.[1], login, plan: {}, did: new Set() };
  p.id = (await rowsOf(`UPDATE accounts SET is_friend = true WHERE login_id = $1 RETURNING id::text`, [login]))[0].id;
  await db.query(`DELETE FROM point_grants WHERE account_id = $1`, [p.id]);
  await db.query(`INSERT INTO point_grants (account_id, amount, reason, note) VALUES ($1, $2, 'admin', 'r183')`, [p.id, points]);
  await connect(p);
  return p;
}
async function connect(p) {
  const s = io(BASE, { transports: ['websocket'], reconnection: false, extraHeaders: { cookie: `qw_session=${p.cookie}` } });
  Object.assign(p, { s, v: null, bot: null, room: null, err: [], chat: [], result: null, points: null, seen: null, views: [], rejected: [] });
  s.on('room.state', (x) => { p.room = x.room; p.state = x.room.state; p.bot = x.bot ?? null; if (x.liar) onView(p, x.liar); if (x.result) p.result = x.result; });
  s.on('liar.state', (x) => x.liar && onView(p, x.liar));
  s.on('room.bot', (x) => (p.bot = x));
  s.on('error', (e) => p.err.push(e.message));
  s.on('game.result', (x) => (p.result = x));
  s.on('game.botPoints', (x) => (p.points = x.points));
  s.on('chat.message', (x) => p.chat.push(x));
  s.on('liar.chatRejected', (x) => p.rejected.push(x.reason));
  s.on('draw.testBotSeen', (x) => (p.seen = x.seen.map((l) => JSON.parse(l))));
  s.on('game.started', () => { p.result = p.points = null; });
  await new Promise((r) => s.on('connect', r));
}
const say = (p, text) => p.s.emit('chat.send', { text, epoch: null });
function onView(p, v) {
  p.v = v;
  p.views.push(v);
  const key = `${v.attempt}:${v.phase}:${v.bout}:${v.lap}:${v.turn}:${v.phaseStartedAt}`;
  if (p.did.has(key) || v.spectating || p.plan.off) return;
  p.did.add(key);
  const me = p.id, L = p.plan, later = (f) => setTimeout(f, 40 + Math.random() * 60);
  if (v.phase === 'describe' && v.turn === me) later(() => say(p, `설명 ${v.round}-${v.lap}`));
  else if (v.phase === 'discuss' && L.done !== false) later(() => p.s.emit('liar.discussEnd', { on: true }));
  else if (v.phase === 'vote' || v.phase === 'revote') { const t = (L.vote ?? (() => null))(v, me); if (t && t !== me) later(() => p.s.emit('liar.vote', { target: t })); }
  else if (v.phase === 'defense' && v.accused === me) later(() => say(p, '저 아니에요'));
  else if (v.phase === 'final' && v.accused !== me) later(() => p.s.emit('liar.final', { yes: L.kill ?? true }));
  else if (v.phase === 'guess' && v.amLiar) later(() => say(p, L.guess ?? '모르겠다'));
  else if (v.phase === 'appeal' && v.amLiar && L.appeal) later(() => p.s.emit('liar.appeal', {}));
  else if (v.phase === 'appealVote' && !v.amLiar) later(() => p.s.emit('liar.appealVote', { yes: L.appealYes ?? true }));
}
const fake = (h, m) => h.s.emit('draw.testBot', m);
const seenOf = async (h) => { h.seen = null; h.s.emit('draw.testBotSeen', {}); return until(() => h.seen, 3000, '머리가 받은 것'); };
async function open(ps, o = {}) {
  const [h] = ps;
  h.room = null;
  h.s.emit('room.create', { title: `R183 ${h.login}`, kind: o.mode ?? 'liar', maxPlayers: o.max ?? 8 });
  const id = (await until(() => h.room, 5000, '방')).id;
  h.s.emit('lobby.updateSettings', { questionCount: 5, mode: o.mode ?? 'liar', minigameRounds: o.rounds ?? 3, liarMode: o.liarMode ?? 'basic', liarLaps: o.laps ?? 1 });
  for (const p of ps.slice(1)) { p.s.emit('room.join', { roomId: id }); await until(() => p.room?.id === id, 5000, '입장'); }
  await sleep(200);
  return id;
}
const call = async (h) => { const n = h.err.length; h.s.emit('room.botAdd', {}); await until(() => h.bot?.seat || h.err.length > n, 4000, '부르기'); return h.err[n] ?? null; };
const start = async (h) => { const n = h.err.length; h.v = null; h.s.emit('game.start', {}); await until(() => h.v || h.err.length > n || (h.state === 'DRAW'), 12_000, '시작').catch(() => 0); return h.err[n] ?? null; };
const gameOf = async (id) => (await rowsOf(`SELECT id::text FROM games WHERE room_id = $1 ORDER BY id DESC LIMIT 1`, [id]))[0].id;
const spent = async (p) => Number((await rowsOf(`SELECT coalesce(sum(amount), 0) AS n FROM point_spends WHERE account_id = $1`, [p.id]))[0].n);
const roundIs = (h, n, ...ph) => until(() => (h.v?.round === n && (!ph.length || ph.includes(h.v.phase))) || h.result, 40_000, `${n}번째 ${ph}(지금 ${h.v?.round} ${h.v?.phase})`);
/** 숨은 라이어를 아는 것은 공개 뒤뿐이라, 시험은 "다음 라이어"를 정해 두고 투표 계획을 맞춘다 */
const nextLiar = (h, id) => h.s.emit('liar.testNextLiar', { target: id });
const OPENED = ['guess', 'appeal', 'appealVote', 'reveal'];

/** 완주 — r1 그냥 · r2 라이어 = 도담(이의제기) · r3 라이어 = 사람 · r4 두 번 동점 · r5 방장 바로 투표 */
async function full(name, n, liarMode, laps) {
  const ps = [];
  for (let i = 0; i < n; i += 1) ps.push(await person());
  const [h, a] = ps, rounds = 5, id = await open(ps, { liarMode, laps, rounds });
  ok(`${name} — 부르기 · 값은 라이어 것(5P)`, (await call(h)) === null && h.bot.price.price === 5 && !ps[1].bot.price, [h.err, h.bot]);
  let want = null; // 이번 문제에서 모두가 찍을 사람(null = 돌려 찍기)
  for (const p of ps) p.plan = { vote: (v, me) => { const t = want?.(v); return t && t !== me ? t : t ? v.participants.find((x) => x !== me) : v.participants[(v.participants.indexOf(me) + 1) % v.participants.length]; } };
  want = () => BOT_ID;
  fake(h, { liar: { vote: 2, guess: '틀린답', appeal: true } });
  ok(`${name} — 시작`, (await start(h)) === null, h.err);
  const gid = await gameOf(id);
  const score = {};
  const note = async (r) => { await roundIs(h, r, 'reveal'); for (const [k, v] of Object.entries(h.v.scores ?? {})) score[k] = (score[k] ?? 0) + v; await sleep(80); };
  nextLiar(h, BOT_ID);
  await roundIs(h, 1, 'describe');
  say(a, '안녕 도담아');
  await note(1);
  await roundIs(h, 2); // 다음 라이어는 그 앞 문제가 도는 동안 정한다(일찍 정하면 앞의 지정을 덮는다)
  nextLiar(h, a.id);
  await roundIs(h, 2, 'appealVote');
  ok(`${name} — 라이어인 도담: 이의제기 투표는 사람 수만`, h.v.voteEligible === n && h.v.liar === BOT_ID && h.v.appealEligible === n, h.v);
  await note(2);
  ok(`${name} — 이의제기 인정 → 도담 점수가 자리에`, h.v.appeal?.passed && ps[1].bot.seat.score === (score[BOT_ID] ?? 0), [h.v.appeal, ps[1].bot, score]);
  want = () => a.id;
  fake(h, { liar: { vote: h.v.participants.indexOf(a.id) + 1, guess: '틀린답', appeal: true } });
  await roundIs(h, 3);
  nextLiar(h, h.id);
  await note(3);
  ok(`${name} — 사람이 라이어: 도담도 찍어 맞힌 점수(2점)`, h.v.outcome === 'caught' && h.v.scores[BOT_ID] === 2, h.v);
  want = null;
  fake(h, { liar: { vote: 1 } }); // 도담은 맨 끝 자리 → 첫 사람 = 돌려 찍기
  await roundIs(h, 4, 'tie');
  ok(`${name} — 동점`, h.v.tie.top.length === n + 1, h.v.tie);
  await roundIs(h, 4, 'verdict');
  ok(`${name} — 재투표도 동점 → 못 찾음`, h.v.verdict.kind === 'notfound' && h.v.verdict.from === 'revote', h.v.verdict);
  await note(4);
  await roundIs(h, 5, 'describe');
  want = () => h.id;
  h.s.emit('liar.hostVote', {});
  await roundIs(h, 5, 'vote');
  // 재접속 — 도담 점수가 되살아난다
  ps[2].s.disconnect();
  await sleep(120);
  await connect(ps[2]);
  await until(() => ps[2].v, 4000, '재접속');
  ok(`${name} — 재접속: 도담의 누적 점수`, ps[2].bot?.seat?.score === (score[BOT_ID] ?? 0), [ps[2].bot, score]);
  await note(5);
  await until(() => h.result && h.points, 20_000, `${name} 결과`);
  await sleep(500);
  const seen = await seenOf(h);
  const leaks = [];
  for (const p of ps) for (const v of p.views) if (!OPENED.includes(v.phase) && (v.liar !== null || v.appealEligible !== 0 || v.scores || v.outcome || (v.amLiar && v.mode === 'fool'))) leaks.push([p.login, v.phase]);
  for (const l of seen) if (!OPENED.includes(l.now.phase) && l.now.phase !== 'verdict' && (l.now.liar !== null || l.now.outcome || (l.now.amLiar && l.now.mode === 'fool'))) leaks.push(['도담', l.now.phase]);
  ok(`★ ${name} — ${rounds}문제 완주 · 공개 전에 새는 것 없음(사람 보기 · 도담의 머리)`, h.result.endReason === 'completed' && leaks.length === 0 && seen.length > 10, { end: h.result.endReason, leaks: leaks.slice(0, 5), seen: seen.length });
  ok(`${name} — 머리가 받은 것에 계정 번호가 없다`, !ps.some((p) => JSON.stringify(seen).includes(`"${p.id}"`)));
  ok(`${name} — 순위는 사람만 · 사람 1등이 있다`, h.result.ranking.length === n && h.result.ranking.some((r) => r.rank === 1) && ps.every((p) => h.result.ranking.find((r) => r.accountId === p.id).score === (score[p.id] ?? 0)), [h.result.ranking, score]);
  const lr = await rowsOf(`SELECT round, liar_account_id::text l, bot, bot_liar, outcome, mode FROM liar_rounds WHERE game_id = $1 ORDER BY round`, [gid]);
  ok(`${name} — 기록: 도담이 라이어인 문제는 계정 빈칸 + 표시`, lr.length === rounds && lr.every((x) => x.bot && (x.l === null) === x.bot_liar && x.mode === liarMode) && lr[1].bot_liar && lr[2].l === a.id && lr[3].l === h.id, lr);
  const br = await rowsOf(`SELECT attempt, played, liar, memory FROM bot_liar_rounds WHERE game_id = $1 ORDER BY attempt`, [gid]);
  ok(`${name} — 도담 문제 줄 ${rounds} · 모두 값 받음 · 기억에 설명과 결과`, br.length === rounds && br.every((x) => x.played && x.memory.events.at(-1).t === 'reveal' && (x.attempt === 5 || x.memory.says.length === (n + 1) * laps)) /* 5번은 방장이 바로 투표로 넘김 */ && br[0].memory.chat.some((c) => c.x === '안녕 도담아'), [br.map((x) => [x.attempt, x.played, x.memory?.events?.at(-1)?.t, x.memory?.says?.length]), br[0]?.memory?.chat, br[0]?.memory?.says]);
  ok(`${name} — 값 25P 그대로`, h.points.charged === 25 && h.points.refunded === 0 && (await spent(h)) === 25, h.points);
  const ex = await rowsOf(`SELECT count(DISTINCT account_id)::int a, count(DISTINCT item_key)::int i FROM minigame_item_experiences WHERE minigame_key = 'liar' AND account_id = ANY($1::bigint[])`, [ps.map((p) => p.id)]);
  ok(`${name} — 경험은 사람 모두에게`, ex[0].a === n && ex[0].i === rounds, ex);
  h.s.emit('game.toLobby', {});
  await until(() => h.bot?.seat && h.bot.seat.score === undefined, 3000, '로비').catch(() => 0);
  ok(`${name} — 로비로 오면 도담 점수 칸이 사라진다`, h.bot.seat && !('score' in h.bot.seat), h.bot);
  for (const p of ps) p.s.emit('room.leave', {});
}

/** 유효 둘 뒤 셋째에서 고장 → 무효 → 사람끼리 넷째까지 */
async function broken() {
  const ps = [await person(), await person(), await person()], [h] = ps;
  const id = await open(ps, { rounds: 4 });
  await call(h);
  for (const p of ps) p.plan = { vote: (v, me) => v.participants.find((x) => x !== me) };
  await start(h);
  const gid = await gameOf(id);
  await roundIs(h, 2, 'reveal');
  fake(h, { fail: true });
  nextLiar(h, BOT_ID);
  await until(() => h.v.round === 3 && h.v.attempt === 4, 30_000, '무효');
  ok('고장 — 무효 · 같은 번호로 다시 · 도담 없이 · 알림 한 줄', h.v.redo && !h.v.participants.includes(BOT_ID) && h.chat.filter((c) => /이번 판은 무효/.test(c.text)).length === 1, h.v);
  await until(() => h.result && h.points, 60_000, '사람끼리 완주');
  await sleep(500);
  const lr = await rowsOf(`SELECT round, bot FROM liar_rounds WHERE game_id = $1 ORDER BY round`, [gid]);
  const br = await rowsOf(`SELECT attempt, round, played, liar, why FROM bot_liar_rounds WHERE game_id = $1 ORDER BY attempt`, [gid]);
  ok('고장 — 정한 네 문제를 채움 · 무효는 기록에 없음 · 도담 줄은 셋(마지막은 무효)', h.result.endReason === 'completed' && JSON.stringify(lr.map((x) => [x.round, x.bot])) === '[[1,true],[2,true],[3,false],[4,false]]' && br.length === 3 && !br[2].played && br[2].liar && br[2].round === 3, { lr, br });
  ok('고장 — 두 문제 값만(10P) · 나머지 환불', h.points.charged === 10 && h.points.refunded === 10 && (await spent(h)) === 10, h.points);
  for (const p of ps) p.s.emit('room.leave', {});
}

/** 침묵 · 틀린 꼴 · 도중 입장 · 방장 나감 · 셋 아래 */
async function crowd() {
  const ps = [await person(), await person(), await person(), await person()], [h, a, b, c] = ps, x = await person();
  const id = await open(ps, { rounds: 5 });
  await call(h);
  for (const p of [...ps, x]) p.plan = { vote: (v, me) => v.participants.find((y) => y !== me && y !== BOT_ID) };
  fake(h, { silent: true });
  await start(h);
  await roundIs(h, 1, 'describe');
  x.s.emit('room.join', { roomId: id });
  await until(() => x.v, 4000, '도중 입장');
  ok('도중 입장 — 이번 판 구경 · 도담 칸이 보인다', x.v.spectating && x.bot?.seat && x.v.participants.includes(BOT_ID), x.v);
  const t0 = Date.now();
  await roundIs(h, 1, 'reveal');
  ok('침묵 — 설명은 미제출로 지나가고 무효가 아니다', h.v.says.some((s) => s.accountId === BOT_ID && s.missing) && h.v.attempt === 1, { ms: Date.now() - t0, says: h.v.says });
  fake(h, { silent: false, junk: true });
  await roundIs(h, 2, 'reveal');
  ok('틀린 꼴 — 안 낸 것처럼 · 도중 입장자는 참가', h.v.attempt === 2 && h.v.participants.includes(x.id) && h.v.says.some((s) => s.accountId === BOT_ID && s.missing), h.v);
  fake(h, { junk: false });
  await roundIs(h, 3, 'describe', 'spotlight');
  h.s.emit('room.leave', {});
  await roundIs(a, 3, 'reveal');
  ok('방장이 나가도 도담과 이어 간다', a.v.participants.includes(BOT_ID) && a.bot?.seat && !a.result);
  await roundIs(a, 4, 'describe', 'spotlight');
  b.s.emit('room.leave', {});
  c.s.emit('room.leave', {});
  await until(() => a.result, 6000, '셋 아래');
  await sleep(600);
  ok('사람이 셋 아래 — 도담이 있어도 끝 · 끝난 셋만 값(15P)', (await spent(h)) === 15, await spent(h));
  a.s.emit('room.leave', {});
  x.s.emit('room.leave', {});
}

/** 한도에 막힘 → 무효 · 게임 끝내기 · 방 닫힘 */
async function stops() {
  const ps = [await person(), await person(), await person()], [h] = ps;
  const id = await open(ps, { rounds: 3 });
  await call(h);
  fake(h, { stop: true });
  await start(h);
  await until(() => h.v.attempt === 2, 20_000, '막힘');
  h.s.emit('host.forceEnd', {});
  await until(() => h.points, 5000, '정산');
  ok('막힘 → 무효 · 게임 끝내기 = 전액 환불', h.points.charged === 0 && h.points.refunded === 15 && (await spent(h)) === 0, h.points);
  h.s.emit('game.toLobby', {});
  await until(() => h.state === 'LOBBY' || true, 1000, '');
  await sleep(400);
  fake(h, { stop: false });
  await start(h);
  await roundIs(h, 1, 'describe', 'spotlight');
  const paid = await spent(h);
  for (const p of ps) p.s.emit('room.leave', {});
  await until(async () => (await spent(h)) === 0, 6000, '방 닫힘 환불');
  ok('방이 닫힘 — 한 문제도 안 끝났으니 전액', paid === 15);
  void id;
}

/** 두 방식의 설정 네 가지 · 방식 바꾸기 · 사람 수 · 한도를 같이 씀(먼저 혼자 돈다 — 설정이 모두에게 먹는다) */
async function settings() {
  const ps = [await person(), await person(), await person()], [h] = ps, q = [await person(), await person(), await person()];
  await setBot('friends', 'off');
  await open(ps, { rounds: 3 });
  ok('그림만 켬 — 라이어 방은 "캐치마인드 방에만" · 단추 없음', /캐치마인드 방에만/.test(await call(h)) && !h.bot, [h.err, h.bot]);
  await setBot('off', 'friends');
  ok('라이어만 켬 — 라이어 방에 앉는다', (await call(h)) === null && h.bot.seat, h.err);
  h.s.emit('room.botOrder', { text: '할머니', on: true });
  await setBot('friends', 'friends');
  const seat = h.bot.seat;
  h.s.emit('lobby.updateSettings', { questionCount: 5, mode: 'draw', minigameRounds: 3 });
  await until(() => h.bot.price?.price === 7, 3000, '값 바뀜');
  ok('둘 다 켬 — 방식을 바꾸면 자리 · 주문 그대로 · 값은 새 방식 것', JSON.stringify(h.bot.seat) === JSON.stringify(seat) && h.bot.order.text === '할머니', h.bot);
  await setBot('off', 'friends');
  ok('그림을 끄면 — 그림 방의 도담은 나간다 · "라이어 게임 방에만"', !h.bot?.seat && /라이어 게임 방에만/.test(await call(h)), [h.bot, h.err]);
  await setBot('off', 'off');
  ok('둘 다 끔', /부를 수 없어요/.test(await call(h)), h.err);
  // 사람 둘 + 도담 = 시작 못 함
  await setBot('friends', 'friends', { monthlyUsd: 0.5 });
  h.s.emit('lobby.updateSettings', { questionCount: 5, mode: 'liar', minigameRounds: 3 });
  await sleep(200);
  await call(h);
  ps[2].s.emit('room.leave', {});
  await sleep(250);
  ok('사람 둘 + 도담 — 시작 못 함(사람 3명부터)', /사람 3명부터/.test(await start(h)), h.err);
  ps[2].s.emit('room.join', { roomId: h.room.id });
  await sleep(300);
  // 한도 0.5달러 = 문제 넷 — 그림 셋과 라이어 셋이 같이 시작하면 하나만
  await open(q, { mode: 'draw', rounds: 3 });
  await call(q[0]);
  const both = await Promise.all([start(h), start(q[0])]);
  ok('월 한도는 하나 — 그림 방과 라이어 방이 같이 시작하면 하나만', both.filter((e) => e === '현재 개발중인 모드입니다').length === 1 && both.filter((e) => e === null).length === 1, both);
  for (const p of [...ps, ...q]) p.s.emit('room.leave', {});
  await sleep(300);
}

/** 게임 도중 서버가 죽음 → 켤 때 정산 */
async function crash() {
  const ps = [await person(), await person(), await person()], [h] = ps;
  await open(ps, { rounds: 4 });
  await call(h);
  for (const p of ps) p.plan = { vote: (v, me) => v.participants.find((x) => x !== me) };
  await start(h);
  await roundIs(h, 3, 'describe', 'spotlight');
  await sleep(300);
  const before = await spent(h);
  await die();
  await boot();
  ok('서버가 갑자기 죽음 — 켤 때 끝난 두 문제만 받는다', before === 20 && (await spent(h)) === 10, [before, await spent(h)]);
}

/** 진짜 머리 길로 켠 서버(실 서버와 같은 꼴 · 가짜 API) — 라이어를 꺼 두면 못 부르고 AI 호출 0 · ★ R184 부터는 켜면 앉는다 */
async function real() {
  await die();
  await boot({ BOT_BRAIN: 'claude', BOT_API_URL: api.url });
  await setBot('friends', 'off');
  const ps = [await person(), await person(), await person()], [h] = ps;
  await open(ps, { rounds: 2 });
  const why = await call(h);
  ok('라이어를 꺼 둔 서버 — 못 부른다 · AI 호출 0', /캐치마인드 방에만/.test(why) && api.calls.length === 0, { why, calls: api.calls.length });
  await setBot('friends', 'friends');
  const now = await call(h);
  h.s.emit('room.botOrder', { text: '할머니', on: true });
  await start(h);
  await roundIs(h, 1, 'describe', 'spotlight');
  await sleep(500);
  ok('★ 켜면 진짜 머리가 앉는다 — 주문은 시작할 때 푼다', now === null && h.v.participants.includes(BOT_ID) && api.calls.some((c) => /맡길 인물을 주문/.test(c.body.system[0].text)), { now, calls: api.calls.length });
}

const t0 = Date.now();
try {
  await setBot('friends', 'friends');
  await boot();
  await settings();
  await setBot('friends', 'friends');
  const safe = (k, j) => j.catch((e) => ok(`${k} — 끝까지`, false, String(e.stack ?? e)));
  const jobs = { '3명 기본형 두 바퀴': full('3명 기본형 두 바퀴', 3, 'basic', 2), '5명 바보형': full('5명 바보형', 5, 'fool', 1), 고장: broken(), 사람들: crowd(), 막힘: stops() };
  await Promise.all(Object.entries(jobs).map(([k, j]) => safe(k, j)));
  await crash();
  await real();
  ok('서버 기록에 처리 못 한 오류가 없다', !/처리 중 오류|기록 실패|정산 실패|Unhandled/.test(log), log.split('\n').filter((l) => /오류|실패|Unhandled/.test(l)).slice(0, 5));
} catch (e) {
  ok('시험이 끝까지', false, `${e.stack ?? e}\n${log.slice(-600)}`);
} finally {
  srv?.kill('SIGKILL');
  await api.close();
  await db.end();
  await slot.release();
}
console.log(`\n[r183] ${pass}/${pass + fail} · ${Math.round((Date.now() - t0) / 1000)}초`);
process.exit(fail ? 1 : 0);
