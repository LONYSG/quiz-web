// ★★★ R169 — 서버 쪽 검사: node scripts/r169-check.mjs (먼저 npm run build · 검사 DB · 자기 서버 3169 — 다른 검사 서버와 같이 돌리지 않는다: 켤 때 부팅 정리가 남의 판을 닫는다)
//   A 맨손 띠: finishSoloRun(아이템 0 · 씀 · 왕도) · 손님 → 가입 · 마이그레이션 채우기 = 판마다 센 값
//   B 방: 이미 본 사람이 친 너그러운 표기 가림 · "곧 다시 켜져요" 알림(방 사람에게만 · 비밀값 없으면 404) · 꺼질 때 순위 남김 · 업적 1위로 안 셈
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { io as ioc } from 'socket.io-client';
import { useTestDb } from './test-db.mjs';
import { TEST_DATABASE_URL } from './test-db.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
await useTestDb('r169-check');
process.env.DATABASE_URL = TEST_DATABASE_URL;
process.env.BELT = '1';
const shared = await import('../shared/dist/index.js');
const { finishSoloRun, insertSoloRun, readSoloMe, readBeltCard } = await import('../server/dist/solo/db.js');
const { convertGuest, insertGuest } = await import('../server/dist/auth/guest.js');
const { closePool } = await import('../server/dist/db/pool.js');
const c = new pg.Client({ connectionString: TEST_DATABASE_URL });
await c.connect();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const st = Date.now().toString(36).slice(-5);
let fail = 0, n = 0;
const ok = (name, good, d = '') => { n += 1; if (!good) fail += 1; console.log(`  ${good ? 'OK  ' : 'FAIL'}  ${name}${good ? '' : ' — ' + (typeof d === 'string' ? d : JSON.stringify(d))}`); };
const made = [];
const acc = async (k) => { const id = (await c.query(`INSERT INTO accounts (login_id, password_hash, nickname) VALUES ($1, 'x', $2) RETURNING id::text AS id`, [`r169${k}${st}`, `맨손${k}${st}`])).rows[0].id; made.push(id); return id; };
const NO = { hint: 0, initial: 0, skip: 0 };
const play = async (id, correct, { used = NO, skipped = 0, bought = null } = {}) => {
  const items = bought || skipped ? { bought: bought ?? NO, used, spent: 1, refunded: 0, ...(skipped ? { royal: { from: skipped, price: 5 } } : {}) } : null;
  const run = await insertSoloRun({ accountId: id, device: null, site: null, belt: true, skipped, items });
  return finishSoloRun({ runId: run, accountId: id, correct, asked: correct + 3, reason: 'lives', flags: {}, belt: true, items, skipped, bare: shared.soloRunBare(used, skipped) });
};
let srv = null;
try {
  // ── A
  const a = await acc('a');
  let f = await play(a, 7);
  ok('A1 아이템 없이 7개 → 칸 2 · 맨손 칸 2', f.beltAfter === 2 && f.bareStep === 2, f);
  f = await play(a, 16, { used: { hint: 1, initial: 0, skip: 0 }, bought: { hint: 1, initial: 0, skip: 0 } });
  ok('A2 힌트 하나 쓰고 16개 → 칸 5 · 맨손 칸은 2 그대로 = 맨손 아님', f.beltAfter === 5 && f.bareStep === 2 && !shared.beltIsBare(f.beltAfter, f.bareStep), f);
  f = await play(a, 17, { skipped: 15 });
  ok('A3 "왕도는 있다"로 15에서 시작해 17개 → 맨손 아님', f.bareStep === 2, f);
  f = await play(a, 15, { bought: { hint: 3, initial: 0, skip: 0 } });
  const me = await readSoloMe(a), card = await readBeltCard(a);
  ok('A4 샀지만 안 쓰고 15개 → 띠는 그대로 · 이제 맨손', f.beltAfter === 5 && f.bareStep === 5 && me.bareStep === 5 && card.bare === true, { f, me, card });
  const g = await insertGuest({ nickname: `손님${st}`, color: 1, shared: false }); made.push(g);
  f = await play(g, 9);
  const conv = await convertGuest(g, `r169g${st}`, 'x', `가입${st}`);
  ok('A5 손님 때 맨손 9개 → 가입하면 칸 3 · 맨손', f.beltAfter === null && f.bareStep === 3 && conv.ok && conv.beltAfter === 3 && conv.beltBareStep === 3, conv);
  // 채우기 SQL(0052 의 UPDATE)을 그대로 다시 — 서버가 적은 값과 같아야 한다
  const sql = readFileSync(path.join(ROOT, 'migrations', '0052_belt_bare.sql'), 'utf8');
  const fill = sql.slice(sql.indexOf('WITH bare AS'));
  const arr = /ARRAY\[([^\]]+)\]/.exec(fill)[1].split(',').map(Number);
  ok('A6 채우기의 칸 기준 = shared BELT_STARTS', JSON.stringify(arr) === JSON.stringify(shared.BELT_STARTS));
  const before = (await c.query(`SELECT id::text, belt_bare_step AS s FROM accounts WHERE id = ANY($1::bigint[]) ORDER BY id`, [[a, g]])).rows;
  await c.query('BEGIN');
  await c.query(`UPDATE accounts SET belt_bare_step = NULL WHERE id = ANY($1::bigint[])`, [[a, g]]);
  await c.query(fill);
  const after = (await c.query(`SELECT id::text, belt_bare_step AS s FROM accounts WHERE id = ANY($1::bigint[]) ORDER BY id`, [[a, g]])).rows;
  await c.query('ROLLBACK');
  ok('A7 마이그레이션 채우기 = 판 끝에 적은 값', JSON.stringify(before) === JSON.stringify(after), { before, after });

  // ── B
  const PORT = 3169, BASE = `http://localhost:${PORT}`, SECRET = 'r169-test-secret-r169-test-secret-0';
  srv = spawn(process.execPath, [path.join(ROOT, 'server', 'dist', 'index.js')], { cwd: ROOT, stdio: 'ignore', env: { ...process.env, PORT: String(PORT), GONGBANG: '1', SOLO: '1', BELT: '1', ADMIN_INTERNAL_SECRET: SECRET, QUESTION_TIME_MS: '30000' } });
  for (let i = 0; i < 60 && !(await fetch(`${BASE}/healthz`).then((r) => r.ok).catch(() => false)); i += 1) await sleep(250);
  const bot = async (k) => {
    const r = await fetch(`${BASE}/api/auth/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId: `r169${k}${st}`, password: 'uic1234', nickname: `방${k}${st}` }) });
    if (r.status !== 200) throw new Error(`가입 ${k} ${r.status}`);
    const s = ioc(BASE, { transports: ['websocket'], extraHeaders: { cookie: r.headers.getSetCookie().map((x) => x.split(';')[0]).join('; ') }, reconnection: false });
    s.log = [];
    s.onAny((e, p) => s.log.push([e, p]));
    await new Promise((res) => s.once('connect', res));
    s.id2 = (await c.query(`SELECT id::text AS id FROM accounts WHERE login_id = $1`, [`r169${k}${st}`])).rows[0].id;
    made.push(s.id2);
    s.last = (e) => s.log.filter((x) => x[0] === e).at(-1)?.[1];
    return s;
  };
  const until = async (fn, ms = 15000, what = '') => { for (const t = Date.now(); Date.now() - t < ms; await sleep(60)) if (fn()) return true; throw new Error(`시간 넘김: ${what}`); };
  const [h, p1, p2, out] = [await bot('h'), await bot('p'), await bot('q'), await bot('o')];
  h.emit('room.create', { title: `R169 ${st}`, kind: 'quiz', maxPlayers: 10 });
  await until(() => h.last('room.state'), 5000, '방');
  const room = h.last('room.state').room;
  for (const p of [p1, p2]) p.emit('room.join', { roomId: room.code });
  await until(() => p1.last('room.state') && p2.last('room.state'), 5000, '들어옴');
  // 너그러운 표기가 있는 문항(가장 긴 것부터)
  const qs = (await c.query(`SELECT q.id::text, q.question_text AS text, q.display_answer AS ans, array_agg(a.answer_text) AS raw FROM questions q JOIN question_answers a ON a.question_id = q.id WHERE q.status = 'approved' GROUP BY q.id`)).rows;
  let loose = null;
  for (const q of qs) {
    const norms = new Set(q.raw.map(shared.normalizeAnswer));
    const s = [...shared.looseAnswerSet(q.raw, norms, shared.flexAnswerSet(q.raw, norms))].sort((x, y) => y.length - x.length)[0];
    if (s && s.length >= 4 && (!loose || s.length > loose.s.length)) loose = { ...q, s };
  }
  const plain = qs.filter((q) => q.id !== loose.id).slice(0, 5);
  await fetch(`${BASE}/debug/next-questions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ roomId: room.id, ids: [plain[0].id, loose.id, ...plain.slice(1).map((q) => q.id)] }) });
  await c.query(`INSERT INTO question_experiences (account_id, question_id) VALUES ($1, $2)`, [p2.id2, loose.id]);
  h.emit('lobby.updateSettings', { questionCount: 5 });
  await sleep(300);
  h.emit('game.start', {});
  await until(() => p1.last('question.started'), 20000, '첫 문제');
  const q1 = p1.last('question.started');
  const ansOf = (t) => qs.find((q) => q.text === t)?.ans;
  p1.emit('chat.send', { text: ansOf(q1.text), epoch: q1.epoch });
  await until(() => p1.log.filter((x) => x[0] === 'question.started').length >= 2, 30000, '둘째 문제');
  const q2 = p1.last('question.started');
  ok('B1 준비 — 둘째 문제 = 너그러운 표기가 있는 문항', q2.text === loose.text, { got: q2.text, want: loose.text });
  const mark = h.log.length;
  p2.emit('chat.send', { text: `이거 ${loose.s} 아님?`, epoch: q2.epoch });
  await sleep(600);
  const seen = h.log.slice(mark).filter((x) => /^chat/.test(x[0])).map((x) => JSON.stringify(x[1])).join(' ');
  ok(`B2 이미 본 사람이 친 새 표기("${loose.s}" · 정답 ${loose.ans})가 남에게 가려짐`, seen.length > 0 && !shared.normalizeAnswer(seen).includes(loose.s), seen.slice(0, 300));
  // 알림
  const call = (headers) => fetch(`${BASE}/internal/admin/restarting`, { method: 'POST', headers });
  ok('B3 비밀값 없으면 404', (await call({})).status === 404);
  const r = await (await call({ 'x-admin-internal': SECRET })).json();
  await sleep(300);
  const msg = p1.last('site.notice');
  ok('B4 "곧 다시 켜져요" — 방 사람 셋에게만', r.ok && r.people === 3 && /곧 다시 켜져요/.test(msg?.text ?? '') && !!h.last('site.notice') && !out.last('site.notice'), { r, msg, out: out.last('site.notice') });
  const gid = (await c.query(`SELECT id::text FROM games WHERE room_id = $1 ORDER BY id DESC LIMIT 1`, [room.id])).rows[0].id;
  const gone = new Promise((res) => srv.once('exit', res));
  await fetch(`${BASE}/debug/shutdown`, { method: 'POST' });
  await gone; srv = null;
  const game = (await c.query(`SELECT end_reason, ended_question_count FROM games WHERE id = $1`, [gid])).rows[0];
  const ps = (await c.query(`SELECT account_id::text AS a, final_score AS s, final_rank AS r FROM game_players WHERE game_id = $1`, [gid])).rows;
  const of = (id) => ps.find((x) => x.a === id);
  ok('B5 꺼진 판 — server_restart · 그때까지 점수 · 순위(맞힌 사람 1위 · 나머지 공동 2위)', game.end_reason === 'server_restart' && of(p1.id2).s >= 1 && of(p1.id2).r === 1 && of(h.id2).r === 2 && of(p2.id2).r === 2, { game, ps });
  const { AWARD_SQL } = await import('../server/dist/db/achievementsSql.js');
  ok('B6 끊긴 판의 1위는 업적 "1위"로 안 셈(SQL 두 곳)', readFileSync(path.join(ROOT, 'server', 'src', 'db', 'achievementsSql.ts'), 'utf8').split("IS DISTINCT FROM 'server_restart'").length === 3 && !!AWARD_SQL);
  for (const s of [h, p1, p2, out]) s.close();
} catch (e) { fail += 1; console.error('★ 오류', e); } finally {
  srv?.kill();
  for (const t of ['question_experiences', 'solo_runs', 'point_grants', 'sessions']) await c.query(`DELETE FROM ${t} WHERE account_id = ANY($1::bigint[])`, [made]).catch(() => {});
  await c.end(); await closePool();
}
console.log(`\n[결과] ${n - fail}/${n} · 실패 ${fail}`);
process.exit(fail ? 1 : 0);
