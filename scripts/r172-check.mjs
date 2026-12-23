// =============================================================================
// ★★★ R172 — 약한 힌트 셈 · 제보에 낸 답 (검사 DB quizweb_test · 실 서버 · dev DB 를 건드리지 않는다)
//   node scripts/r172-check.mjs [--only=A|B]     (먼저 npm run build)
//   A. 셈 — 가짜 기록을 한 트랜잭션에 넣고 세어 본 뒤 되돌린다(ROLLBACK): 네 수 · 초성 먼저 · 풀다 나감 · 빼는 계정(봇 · 예외 · 손님) · 힌트를 고치면 새로 셈 · 같이 하기
//   B. 검사 서버(포트 3172) — 혼자 하기: 힌트 → 틀린 답 → 초성 → 포기 → DB 줄(차례 · 판 · 지문) · 낸 답 목록 · 제보 · 남의 목록 안 보임 · 서버를 다시 켠 뒤 / 같이 하기: 채팅 답 · 잡담 빠짐 · 제보
// =============================================================================
import { spawn, execFileSync } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import pg from 'pg';
import { io } from 'socket.io-client';
import { useTestDb } from './test-db.mjs';

const ONLY = process.argv.find((a) => a.startsWith('--only='))?.slice(7) ?? null;
await useTestDb('r172-check');
const { hintCardsSql, hintVersionsSql } = await import('../shared/dist/index.js');
let pass = 0, fail = 0;
const ok = (name, cond, d = '') => { cond ? (pass += 1) : (fail += 1); console.log(`  ${cond ? 'OK  ' : 'FAIL'}  ${name}${d === '' ? '' : `  — ${(typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 260)}`}`); };
const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
await c.connect();
const tag = Date.now().toString(36);
const one = async (sql, p) => (await c.query(sql, p)).rows[0];

if (!ONLY || ONLY === 'A') {
  console.log('\n[A] 셈');
  await c.query('BEGIN');
  try {
    const qs = (await c.query(`SELECT id::text FROM questions WHERE is_active AND general_hint IS NOT NULL ORDER BY id LIMIT 3`)).rows.map((r) => r.id);
    await c.query(`UPDATE questions SET general_hint = '첫 힌트', general_hint_version = 'r172-a' WHERE id = ANY($1::bigint[])`, [qs]);
    const hashOf = async (q) => (await one(`SELECT left(md5(btrim(general_hint)), 12) h FROM questions WHERE id = $1`, [q])).h;
    const h1 = await hashOf(qs[0]);
    const mk = async (k, ex = null, guest = false) => (await one(`INSERT INTO accounts (login_id, password_hash, nickname, stat_exclude, is_guest) VALUES ($1, $2, $3, $4, $5) RETURNING id::text`, [guest ? null : `r172${k}${tag}`, guest ? null : 'x', `r2${k}${tag}`.slice(0, 10), ex, guest])).id;
    const acc = { me: await mk('m'), me2: await mk('n'), bot: await mk('b', 'bot'), exc: await mk('e', 'exception'), guest: await mk('g', null, true) };
    const runs = {};
    for (const [k, id] of Object.entries(acc)) runs[k] = (await one(`INSERT INTO solo_runs (account_id, ramp_version, is_bot, flags) VALUES ($1, 1, false, '{}') RETURNING id::text`, [id])).id;
    let n = 0;
    const sa = (who, q, items, end, hash = h1, ver = 'r172-a') => c.query(`INSERT INTO solo_answers (run_id, n, question_id, grade, text_hash, shown_at, limit_ms, correct, "end", items, hint_version, hint_hash) VALUES ($1, $2, $3, 1, 'x', now() - interval '1 minute', 20000, $4, $5, $6, $7, $8)`, [runs[who], (n += 1), q, end === 'correct', end, items, ver, hash]);
    await sa('me', qs[0], ['hint'], 'correct');
    await sa('me', qs[0], ['hint', 'initial'], 'correct');
    await sa('me2', qs[0], ['hint', 'initial'], 'timeout');
    await sa('me2', qs[0], ['hint'], 'timeout');
    await sa('me2', qs[0], ['hint', 'skip'], 'skip');
    await sa('me', qs[1], ['hint'], 'correct');
    // 세지 않는 것
    await sa('me', qs[0], ['initial', 'hint'], 'correct');
    await sa('me', qs[0], ['initial'], 'correct');
    await sa('me', qs[0], null, 'correct');
    for (const e of ['away', 'quit', 'disconnect']) await sa('me', qs[0], ['hint'], e);
    for (const w of ['bot', 'exc', 'guest']) await sa(w, qs[0], ['hint', 'initial'], 'timeout');
    const R = [new Date(Date.now() - 3600_000), new Date(Date.now() + 3600_000)];
    const cards = async (src, min = 1, old = false) => (await c.query(hintCardsSql(src), [...R, min, 1000, old])).rows.filter((r) => qs.includes(r.id));
    const four = (r) => r && [r.seen, r.direct, r.initial, r.miss].join();
    let l = await cards('solo');
    ok('네 수 = 본 5 · 바로 1 · 초성까지 2 · 못 맞힘 3(초성 먼저 · 풀다 나감 · 봇 · 예외 · 손님은 안 셈)', four(l.find((r) => r.id === qs[0])) === '5,1,2,3', l.map((r) => [r.id, four(r)]));
    ok('초성까지 간 비율이 높은 카드가 위', l[0]?.id === qs[0] && l[1]?.id === qs[1]);
    ok('본 횟수 하한 2 → 한 번 본 카드는 빠짐', (await cards('solo', 2)).length === 1);
    const v = (await c.query(hintVersionsSql('solo'), R)).rows.find((r) => r.version === 'r172-a');
    ok('판별 줄 = 본 6 · 바로 2 · 초성 2 · 못 3', four(v) === '6,2,2,3', v);
    // 힌트를 고침(판 이름은 그대로 두고 글만) → 새로 셈
    await c.query(`UPDATE questions SET general_hint = '고친 힌트' WHERE id = $1`, [qs[0]]);
    ok('힌트 글을 고치면 0 부터(카드 표에서 빠짐)', !(await cards('solo')).some((r) => r.id === qs[0]));
    await sa('me', qs[0], ['hint', 'initial'], 'correct', await hashOf(qs[0]), 'r172-b');
    l = await cards('solo');
    ok('고친 힌트의 줄만 셈 = 1 · 0 · 1 · 0 · 판 이름도 새것', four(l.find((r) => r.id === qs[0])) === '1,0,1,0' && l.find((r) => r.id === qs[0]).version === 'r172-b');
    const old = (await cards('solo', 1, true)).filter((r) => r.id === qs[0]);
    ok('--old 면 옛 힌트 줄도 따로(지금 것 하나 · 옛것 하나)', old.length === 2 && old.filter((r) => r.current).length === 1, old.map((r) => [r.current, four(r)]));
    // 같이 하기
    const g = (await one(`INSERT INTO games (room_id, setting_question_count, setting_start_mode, planned_question_count, mode) SELECT room_id, 5, setting_start_mode, 5, 'quiz' FROM games LIMIT 1 RETURNING id::text`).catch(async (e) => { throw new Error(`games 넣기: ${e.message}`); })).id;
    const pe = (i, who, o) => c.query(`INSERT INTO play_events (game_id, question_index, question_id, account_id, is_bot, experienced, connected, won, hints_shown, has_general_hint, resolution, hint_version, hint_hash) VALUES ($1, $2, $3, $4, false, $5, true, $6, $7, true, $8, 'r172-c', $9)`, [g, i, qs[2], acc[who], o.exp ?? false, o.won ?? false, o.stage, o.res, h1]);
    await pe(1, 'me', { stage: 1, res: 'correct', won: true }); await pe(1, 'me2', { stage: 1, res: 'correct' });
    await pe(2, 'me', { stage: 2, res: 'correct' }); await pe(2, 'me2', { stage: 2, res: 'correct', won: true });
    await pe(3, 'me', { stage: 2, res: 'timeout' }); await pe(3, 'bot', { stage: 2, res: 'timeout' });
    await pe(4, 'me', { stage: 0, res: 'correct', won: true });
    await pe(5, 'me', { stage: 1, res: 'correct' }); await pe(5, 'bot', { stage: 1, res: 'correct', won: true });
    await pe(6, 'bot', { stage: 2, res: 'timeout' }); await pe(6, 'guest', { stage: 2, res: 'timeout' });
    await pe(7, 'me', { stage: 2, res: 'timeout', exp: true });
    l = await cards('room');
    ok('같이 하기 = 문제에 한 번씩 본 3 · 바로 1 · 초성 2 · 못 1(힌트 전 맞힘 · 봇이 맞힘 · 봇과 손님만 · 이미 본 사람만 있는 문제는 안 셈)', four(l.find((r) => r.id === qs[2])) === '3,1,2,1', l.map((r) => [r.id, four(r)]));
  } catch (e) { ok('A 오류', false, e.message); } finally { await c.query('ROLLBACK'); }
}

if (!ONLY || ONLY === 'B') {
  console.log('\n[B] 검사 서버');
  const PORT = Number(process.env.R172_PORT ?? 3172), BASE = `http://localhost:${PORT}`;
  let srv = null, out = '';
  const boot = async () => {
    srv = spawn(process.execPath, ['server/dist/index.js'], { env: { ...process.env, PORT: String(PORT), GONGBANG: '1', SOLO: '1', BELT: '1', SOLO_TEST_NEXT_MS: '300', CHAT_RATE_MAX: '1000', SESSION_SECRET: 'r172-check-secret-0123456789abcdef' }, stdio: ['ignore', 'pipe', 'pipe'] });
    srv.stdout.on('data', (d) => (out += d)); srv.stderr.on('data', (d) => (out += d));
    for (let i = 0; i < 80; i += 1) { if (await fetch(`${BASE}/healthz`).then((r) => r.ok).catch(() => false)) return; await sleep(250); }
    throw new Error(`검사 서버가 안 뜸 ${out.slice(-600)}`);
  };
  const user = async (k) => {
    const u = { login: `bot172${k}${tag}`.slice(0, 20), ev: [] };
    const r = await fetch(`${BASE}/api/auth/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId: u.login, password: 'uic1234', nickname: `이${k}${tag}`.slice(0, 10) }) });
    u.cookie = /qw_session=[^;]*/.exec(r.headers.get('set-cookie') ?? '')?.[0] ?? '';
    u.id = (await one(`SELECT id::text FROM accounts WHERE login_id = $1`, [u.login]))?.id;
    u.api = async (m, p, body) => { const x = await fetch(`${BASE}${p}`, { method: m, headers: { 'content-type': 'application/json', cookie: u.cookie }, body: body && JSON.stringify(body) }); return { status: x.status, json: await x.json().catch(() => null) }; };
    u.sock = () => new Promise((res, rej) => { const s = io(BASE, { transports: ['websocket'], extraHeaders: { cookie: u.cookie }, reconnection: false, forceNew: true }); s.onAny((e, p) => u.ev.push([e, p])); s.once('connect', () => { u.s = s; res(s); }); s.once('connect_error', rej); });
    u.wait = async (e, f = () => true, ms = 12000) => { for (const t = Date.now(); Date.now() - t < ms; await sleep(30)) { const i = u.ev.findIndex(([n, p]) => n === e && f(p)); if (i >= 0) return u.ev.splice(i, 1)[0][1]; } throw new Error(`${e} 안 옴 (${[...new Set(u.ev.map((x) => x[0]))].join(',')})`); };
    return u;
  };
  const made = [];
  try {
    await boot();
    const a = await user('a'), b = await user('b');
    made.push(a.id, b.id);
    const q = await one(`SELECT q.id::text, q.general_hint_version v, left(md5(btrim(q.general_hint)), 12) h, q.display_answer a FROM questions q WHERE q.is_active AND q.status = 'approved' AND q.general_hint IS NOT NULL AND q.display_answer ~ '^[가-힣]{3,6}$' AND q.question_type = 'short_answer' ORDER BY id LIMIT 1`);
    await c.query(`INSERT INTO point_grants (account_id, amount, reason) VALUES ($1, 100, 'admin')`, [a.id]);
    await a.sock();
    await fetch(`${BASE}/debug/solo-next`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ accountId: a.id, ids: [q.id] }) });
    a.s.emit('solo.start', { items: { hint: 1, initial: 1, skip: 0 } });
    const sq = await a.wait('solo.question');
    ok('문제 중에는 문항 번호를 주지 않는다', !JSON.stringify(sq).includes(`"questionId"`));
    a.s.emit('solo.item', { n: sq.n, kind: 'hint' }); await a.wait('solo.item');
    for (const t of ['엉뚱한 답', '또 다른답', 'ㅋㅋㅋ']) { a.s.emit('solo.answer', { n: sq.n, text: t }); await a.wait('solo.wrong'); }
    a.s.emit('solo.item', { n: sq.n, kind: 'initial' }); await a.wait('solo.item');
    const mid = await a.api('GET', `/api/reports/my-answers?q=${q.id}&solo=1`);
    ok('낸 답 목록 = 새것부터 둘(자음뿐인 글 빠짐)', mid.json?.answers?.join('|') === '또 다른답|엉뚱한 답', mid.json);
    ok('남의 계정 · 로그인 전에는 안 보인다', (await b.api('GET', `/api/reports/my-answers?q=${q.id}&solo=1`)).json?.answers?.length === 0 && (await fetch(`${BASE}/api/reports/my-answers?q=${q.id}&solo=1`)).status === 401);
    a.s.emit('solo.giveup', { n: sq.n });
    const res = await a.wait('solo.result');
    ok('끝난 뒤 결과에 문항 번호', res.questionId === q.id);
    a.s.emit('solo.pause', { n: sq.n, why: 'button' }); await sleep(700);
    const row = await one(`SELECT array_to_string(sa.items, '>') i, sa.hint_version v, sa.hint_hash h FROM solo_answers sa JOIN solo_runs sr ON sr.id = sa.run_id WHERE sr.account_id = $1 AND sa.question_id = $2 ORDER BY sa.shown_at DESC LIMIT 1`, [a.id, q.id]);
    ok('DB 줄 = hint>initial · 그 힌트의 판 · 지문', row?.i === 'hint>initial' && row.v === q.v && row.h === q.h, row);
    const rep = await a.api('POST', '/api/reports', { kind: 'question', reasons: ['my_answer'], text: '', screen: 'solo:play', questionId: q.id, questionIndex: sq.n, solo: true, answers: ['엉뚱한 답', '손으로 적은 답'], device: {} });
    const rr = await one(`SELECT reasons, game_id, room_id, screen, question_id::text q, submitted_answers s, text FROM app_reports WHERE id = $1`, [rep.json?.id]);
    ok('제보 저장 = 서버가 본 답 · 직접 적은 답을 가름 · 고르지 않은 답은 없음 · 판 번호 없음', rr && JSON.stringify(rr.s) === JSON.stringify([{ t: '엉뚱한 답', sent: true }, { t: '손으로 적은 답', sent: false }]) && rr.game_id === null && rr.q === q.id && !JSON.stringify(rr).includes('또 다른답'), rr);
    const txt = execFileSync(process.execPath, ['scripts/reports-report.mjs'], { env: process.env, encoding: 'utf8' });
    ok('reports:report 표 = 카드 · 대표 정답 · 낸 답', txt.includes(`#${q.id} · ${q.a} · 엉뚱한 답 · #${rep.json.id}`) && txt.includes(`손으로 적은 답 (직접 적음)`));
    // 같이 하기
    await b.sock();
    b.s.emit('room.create', { title: 'r172', kind: 'quiz', maxPlayers: 4 });
    await b.wait('room.state', (p) => p?.room);
    b.s.emit('lobby.updateSettings', { mode: 'quiz', minigameOnly: false, minigames: false, questionCount: 5 }); await sleep(300);
    b.s.emit('game.start', {});
    const st = await b.wait('question.started', () => true, 25000).catch(async () => (await b.wait('question.show', () => true, 1000)));
    const epoch = st.epoch ?? st.question?.epoch;
    for (const t of ['틀린답하나', 'ㅎㅎ', '이건 답이 아니라 그냥 길게 늘어놓은 잡담이라서 마흔 글자를 훌쩍 넘어가는 채팅입니다 정말로요', '틀린답둘']) { b.s.emit('chat.send', { text: t, epoch }); await sleep(120); }
    b.s.emit('host.forceSkip', { epoch }); await b.wait('question.resolved');
    const gq = await one(`SELECT gq.question_id::text q, gq.game_id::text g FROM game_questions gq JOIN game_players gp ON gp.game_id = gq.game_id WHERE gp.account_id = $1 ORDER BY gq.started_at DESC LIMIT 1`, [b.id]);
    const ml = await b.api('GET', `/api/reports/my-answers?q=${gq.q}`);
    ok('같이 하기 낸 답 = 둘(자음뿐 · 긴 잡담 빠짐)', ml.json?.answers?.join('|') === '틀린답둘|틀린답하나', ml.json);
    const rep2 = await b.api('POST', '/api/reports', { kind: 'question', reasons: ['my_answer'], text: '', screen: 'game:reveal', questionId: gq.q, answers: ['틀린답둘'], at: new Date().toISOString(), device: {} });
    const r2 = await one(`SELECT game_id::text g, submitted_answers s FROM app_reports WHERE id = $1`, [rep2.json?.id]);
    ok('같이 하기 제보 = 그 판 · 고른 답 하나', r2?.g === gq.g && r2.s.length === 1 && r2.s[0].sent, r2);
    let pe = null;
    for (let i = 0; i < 20 && !pe; i += 1) { pe = await one(`SELECT pe.hint_version v, pe.hint_hash h, left(md5(btrim(q.general_hint)), 12) want, q.general_hint_version wv FROM play_events pe JOIN questions q ON q.id = pe.question_id WHERE pe.account_id = $1 LIMIT 1`, [b.id]); if (!pe) await sleep(250); }
    ok('play_events 에도 힌트 판 · 지문', pe && pe.h === pe.want && (pe.h ? pe.v === pe.wv : pe.v === null), pe);
    // 서버를 다시 켜면 기억은 비고 → 남은 기록에서(혼자 하기 = 띄어쓰기 뺀 글)
    a.s.close(); b.s.close(); srv.kill(); await sleep(600); await boot();
    const again = await a.api('GET', `/api/reports/my-answers?q=${q.id}&solo=1`);
    ok('서버를 다시 켠 뒤 = 답 줄에서(새것부터)', again.json?.answers?.join('|') === '또다른답|엉뚱한답', again.json);
  } catch (e) { ok('B 오류', false, `${e.message} ${out.slice(-300)}`); } finally {
    srv?.kill();
    await sleep(300);
    await c.query(`DELETE FROM app_reports WHERE account_id = ANY($1::bigint[])`, [made]).catch(() => {});
    for (const t of ['play_events', 'near_misses', 'solo_runs', 'point_spends', 'point_grants', 'sessions']) await c.query(`DELETE FROM ${t} WHERE account_id = ANY($1::bigint[])`, [made]).catch((e) => console.log(`  (정리 ${t}: ${e.message})`));
  }
}
await c.end();
console.log(`\n[결과] ${pass} 통과 · ${fail} 걸림`);
process.exit(fail ? 1 : 0);
