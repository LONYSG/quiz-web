// =============================================================================
// ★★★ R177 — 제보 채택 → 포인트 검사 (먼저 npm run build)
//   node scripts/r177-check.mjs --only=A   빈 임시 DB(quizweb_r177)를 만들어 스크립트 · 동시 채택 · 관리 역할 권한 · 백필 → 지움
//   node scripts/r177-check.mjs --only=B   개발 DB(quizweb_dev) + 서버(3177): 제보 → 채택 → 로그인 토스트(브라우저) → 잔액 → 되돌리기 → 만든 것 지움
// =============================================================================
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import pg from 'pg';
import { DEV_DATABASE_URL } from './test-db.mjs';

const ONLY = process.argv.find((a) => a.startsWith('--only='))?.slice(7) ?? null;
const R = await import('../shared/dist/reportAdopt.js');
const TMP = 'quizweb_r177', urlOf = (d) => DEV_DATABASE_URL.replace(/[^/]+$/, d);
let pass = 0, fail = 0;
const ok = (name, cond, d = '') => { cond ? (pass += 1) : (fail += 1); console.log(`  ${cond ? 'OK  ' : 'FAIL'}  ${name}${cond || d === '' ? '' : `  — ${(typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 400)}`}`); };
const node = (url, args) => new Promise((res) => {
  const p = spawn(process.execPath, args, { env: { ...process.env, DATABASE_URL: url } });
  let out = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d));
  p.on('close', (code) => res({ code, out }));
});
const open = async (url) => { const c = new pg.Client({ connectionString: url }); await c.connect(); return c; };
const tag = Date.now().toString(36);

async function partA() {
  console.log('\n[A] 빈 임시 DB');
  const url = urlOf(TMP), root = await open(urlOf('postgres'));
  await root.query(`DROP DATABASE IF EXISTS ${TMP}`); await root.query(`CREATE DATABASE ${TMP}`);
  let c, c2;
  try {
    const m = await node(url, ['scripts/migrate.mjs']);
    ok('빈 DB 에 마이그레이션 전부(0054 까지)', m.code === 0, m.out.slice(-400));
    c = await open(url); c2 = await open(url);
    const one = async (s, p) => (await c.query(s, p)).rows[0];
    const acc = async (k, ex = null, id = null) => (await one(`INSERT INTO accounts (id, login_id, password_hash, nickname, stat_exclude) VALUES (coalesce($3::bigint, nextval('accounts_id_seq')), $1, 'x', $1, $2) RETURNING id::text`, [k, ex, id])).id;
    const rep = async (a, id = null) => (await one(`INSERT INTO app_reports (id, account_id, kind, text, screen) VALUES (coalesce($2::bigint, nextval('app_reports_id_seq')), $1, 'bug', '시험', 'lobby') RETURNING id::text`, [a, id])).id;
    const st = (id) => one(`SELECT r.handled_at, r.note, r.adopted_at, r.adopted_grant_id::text gid, (SELECT count(*)::int FROM point_grants WHERE ref_type='app_report' AND ref_id=r.id) n FROM app_reports r WHERE id=$1`, [id]);
    const run = (...a) => node(url, ['scripts/reports-handle.mjs', ...a]);
    const [u, bot] = [await acc('user1'), await acc('bot1', 'bot')];
    const [r1, r2, anon, rb] = [await rep(u), await rep(u), await rep(null), await rep(bot)];
    const list = [r1, r2, anon, rb].join(',');

    const dry = await run('--id', list, '--adopt', '--note', '시험');
    ok('--yes 없음 = 계정별 2건 10P 만 찍고 쓰기 0', dry.code === 2 && /user1\(user1\) 2건 10P/.test(dry.out) && !(await st(r1)).handled_at, dry.out);
    const go = await run('--id', list, '--adopt', '--note', '시험', '--yes');
    const [s1, s3, s4] = [await st(r1), await st(anon), await st(rb)];
    ok('섞인 목록 — 둘 지급 · 봇 거부라 exit 1', go.code === 1 && s1.n === 1 && s1.gid && s1.handled_at && s1.note === '시험', go.out);
    ok('비로그인 = 처리만 · "포인트 없음"', s3.handled_at && !s3.adopted_at && s3.n === 0 && /포인트 없음/.test(go.out), go.out);
    ok('봇 = 손대지 않음', !s4.handled_at && !s4.adopted_at && s4.n === 0, s4);
    const twice = await run('--id', r1, '--adopt', '--note', '또', '--yes');
    ok('두 번 채택 거부(지급 그대로 1줄 · 메모 그대로)', twice.code === 1 && /이미 채택/.test(twice.out) && (await st(r1)).n === 1 && (await st(r1)).note === '시험', twice.out);
    const dup = await c.query(`INSERT INTO point_grants (account_id, amount, reason, ref_type, ref_id) VALUES ($1, 5, 'feedback_adopted', 'app_report', $2)`, [u, r1]).then(() => 'ok', (e) => e.code);
    ok('DB 유일 색인이 두 번째 지급을 막음(23505)', dup === '23505', dup);
    const r5 = await rep(u);
    const plain = await run('--id', r5, '--note', '이미 고침', '--yes');
    ok('채택이 아닌 처리 = 포인트 없음', plain.code === 0 && (await st(r5)).handled_at && (await st(r5)).n === 0, plain.out);

    // 두 연결이 같은 제보를 같이 채택
    const r6 = await rep(u);
    const tx = async (cl) => { await cl.query('BEGIN'); try { const p = await R.adoptReports(cl, [r6], '동시'); await sleep(200); await cl.query('COMMIT'); return p.points; } catch (e) { await cl.query('ROLLBACK'); return e.code; } };
    const both = await Promise.all([tx(c), tx(c2)]);
    ok('동시에 둘이 채택 — 한쪽만 5P', both.slice().sort().join() === '0,5' && (await st(r6)).n === 1, both);

    // 되돌리기
    await c.query(`INSERT INTO point_spends (account_id, amount, reason) VALUES ($1, 11, 'draw')`, [u]).catch(async () => c.query(`INSERT INTO point_spends (account_id, amount, reason) SELECT $1, 11, 'emoji'`, [u]));
    const no = await run('--id', `${r1},${r2}`, '--undo', '--yes');
    ok('잔액 4P(15 받음 · 11 씀)에서 10P 되돌리기 거부 · 바꾼 것 없음', no.code === 1 && /잔액 4P < 10P/.test(no.out) && (await st(r1)).n === 1 && (await st(r1)).handled_at, no.out);
    await c.query(`DELETE FROM point_spends WHERE account_id = $1`, [u]);
    const un = await run('--id', `${r1},${anon}`, '--undo', '--yes');
    const z = await st(r1);
    ok('되돌리기 = 지급 줄 · 채택 · 처리 모두 지움', un.code === 0 && z.n === 0 && !z.adopted_at && !z.gid && !z.handled_at && !z.note, un.out);
    ok('되돌린 뒤 다시 채택됨', (await run('--id', r1, '--adopt', '--note', '다시', '--yes')).code === 0 && (await st(r1)).n === 1);

    // 관리 역할(quiz_admin) 권한 — admin-role.sql 을 다시 깐 뒤에도 되는가
    if ((await one(`SELECT 1 x FROM pg_roles WHERE rolname='quiz_admin'`))) {
      const pv = await one(`SELECT has_column_privilege('quiz_admin','app_reports','adopted_at','UPDATE') a, has_column_privilege('quiz_admin','app_reports','adopted_grant_id','UPDATE') b, has_function_privilege('quiz_admin','report_adopt_revoke(bigint[])','EXECUTE') f`);
      ok('마이그레이션만으로 관리 역할 새 권한이 들어감(11-admin.sh 다시 안 깔아도 됨)', pv.a && pv.b && pv.f, pv);
      const { readFileSync } = await import('node:fs');
      const sql = readFileSync('ops/server/admin-role.sql', 'utf8').split('\n').filter((l) => !l.startsWith('--') && !l.includes('\\gexec') && !l.includes(":'pw'")).join('\n').replaceAll(':"db"', TMP).replaceAll(':"owner"', 'quiz');
      await c.query(sql);
      const r7 = await rep(u);
      await c.query('SET ROLE quiz_admin');
      const as = async (fn) => { await c.query('BEGIN'); try { const x = await fn(); await c.query('COMMIT'); return x; } catch (e) { await c.query('ROLLBACK'); return e.message; } };
      const a1 = await as(() => R.adoptReports(c, [r7], '관리'));
      const a2 = await as(() => R.undoReports(c, [r7]));
      const del = await as(() => c.query(`DELETE FROM point_grants WHERE ref_id = $1`, [r2]));
      await c.query('RESET ROLE');
      ok('관리 역할로 채택 · 되돌리기 됨', a1.points === 5 && a2.points === 5 && (await st(r7)).n === 0, [a1, a2]);
      ok('관리 역할은 지급 줄을 바로 못 지움', /permission denied/.test(String(del)), del);
    } else ok('quiz_admin 역할이 이 PC 에 없어 권한 검사를 못 함', false);

    // 백필
    const k = await acc('kaiji', 'exception', '4477');
    const back = (...a) => node(url, ['scripts/r177-adopt-backfill.mjs', ...a]);
    ok('백필 — 지급 #543 이 없으면 멈춤', (await back('--yes')).code === 1);
    for (const id of ['131', ...Array.from({ length: 82 }, (_, i) => String(136 + i))]) await rep(k, id);
    await c.query(`INSERT INTO point_grants (id, account_id, amount, reason, note) VALUES (543, $1, 415, 'admin', '시험')`, [k]);
    const extra = await rep(k, '218');
    ok('백필 --yes 없음 = 쓰기 0', (await back()).code === 2 && !(await st('131')).adopted_at);
    const b1 = await back('--yes'), b2 = await back('--yes');
    const cnt = (await one(`SELECT count(*)::int n, count(handled_at)::int h FROM app_reports WHERE adopted_grant_id = 543`));
    ok('백필 83건 · 처리 표시 안 건드림 · 두 번 돌려도 같음', /✔ 83건/.test(b1.out) && /✔ 0건/.test(b2.out) && cnt.n === 83 && cnt.h === 0, [b1.out, b2.out, cnt]);
    const mix = await run('--id', `217,${extra}`, '--adopt', '--note', 'x', '--yes');
    const total = (await one(`SELECT sum(amount)::int s FROM point_grants WHERE account_id = $1`, [k])).s;
    ok('백필한 것은 다시 안 주고 새 제보만 5P(415 → 420)', mix.code === 1 && total === 420, [mix.out, total]);
    const ub = await run('--id', '217', '--undo', '--yes');
    ok('묶음 지급의 제보를 되돌려도 415P 와 채택은 그대로', ub.code === 0 && (await st('217')).gid === '543' && (await one(`SELECT amount FROM point_grants WHERE id = 543`)).amount === 415, ub.out);
  } catch (e) { ok('A 오류', false, e.stack); } finally {
    await c?.end(); await c2?.end();
    await root.query(`DROP DATABASE IF EXISTS ${TMP}`); await root.end();
  }
}

async function partB() {
  console.log('\n[B] 개발 DB 한 바퀴');
  const PORT = 3177, BASE = `http://localhost:${PORT}`, login = `r177${tag}`;
  const c = await open(DEV_DATABASE_URL);
  let srv, browser, id = null, out = '';
  try {
    srv = spawn(process.execPath, ['server/dist/index.js'], { env: { ...process.env, DATABASE_URL: DEV_DATABASE_URL, QUIZ_TEST_SERVER: '1', PORT: String(PORT), GONGBANG: '1', SOLO: '1', BELT: '1', SESSION_SECRET: 'r177-check-secret-0123456789abcdef' } });
    srv.stdout.on('data', (d) => (out += d)); srv.stderr.on('data', (d) => (out += d));
    for (let i = 0; i < 80 && !(await fetch(`${BASE}/healthz`).then((r) => r.ok).catch(() => false)); i += 1) await sleep(250);
    const su = await fetch(`${BASE}/api/auth/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId: login, password: 'uic1234', nickname: `칠${tag}`.slice(0, 10) }) });
    const cookie = /qw_session=([^;]*)/.exec(su.headers.get('set-cookie') ?? '')?.[1];
    id = (await c.query(`UPDATE accounts SET stat_exclude = NULL WHERE login_id = $1 RETURNING id::text`, [login])).rows[0]?.id;
    ok('가입', !!cookie && !!id, `${su.status} ${out.slice(-300)}`);
    const api = async (m, p, b) => (await fetch(`${BASE}${p}`, { method: m, headers: { 'content-type': 'application/json', cookie: `qw_session=${cookie}` }, body: b && JSON.stringify(b) })).json();
    await api('POST', '/api/me/grants/claim');
    const p0 = (await api('GET', '/api/me/points')).balance;
    const q = (await c.query(`SELECT id::text, question_text t FROM questions WHERE is_active AND char_length(question_text) > 40 ORDER BY id LIMIT 1`)).rows[0];
    const mk = async (kind, qid) => (await c.query(`INSERT INTO app_reports (account_id, kind, text, screen, question_id) VALUES ($1, $2, '시험', 'lobby', $3) RETURNING id::text`, [id, kind, qid])).rows[0].id;
    // 전반 제보에 문항 번호가 붙어 있어도(글의 #번호) 질문은 비운다
    const [rq, rg] = [await mk('question', q.id), await mk('bug', q.id)];
    const ad = (r, ...x) => node(DEV_DATABASE_URL, ['scripts/reports-handle.mjs', '--id', r, ...x, '--yes']);
    ok('전반 제보 채택', (await ad(rg, '--adopt', '--note', 'R177 시험')).code === 0);
    const g1 = (await api('POST', '/api/me/grants/claim')).grants;
    ok('전반 제보 알림 = 질문 비움 · 5P', g1.length === 1 && g1[0].question === null && g1[0].amount === 5 && !('ref_id' in g1[0]) && !g1[0].note, g1);
    ok('문항 제보 채택', (await ad(rq, '--adopt', '--note', 'R177 시험')).code === 0);
    const { chromium } = await import('playwright');
    browser = await chromium.launch();
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addCookies([{ name: 'qw_session', value: cookie, url: BASE }]);
    const page = await ctx.newPage();
    await page.goto(BASE);
    const text = await page.locator('.grant-toast').innerText({ timeout: 15000 }).catch((e) => e.message);
    await page.screenshot({ path: 'tmp/r177/toast.png' });
    ok('로그인 토스트 = "제보가 채택됐어요 +5P" + 질문 앞 30자', text.includes('제보가 채택됐어요 +5P') && text.includes([...q.t].slice(0, 30).join('').trim()), text);
    ok('잔액 +10', (await api('GET', '/api/me/points')).balance - p0 === 10);
    ok('되돌리기 → 잔액 +5', (await ad(rq, '--undo')).code === 0 && (await api('GET', '/api/me/points')).balance - p0 === 5);
  } catch (e) { ok('B 오류', false, `${e.stack} ${out.slice(-300)}`); } finally {
    await browser?.close(); srv?.kill();
    if (id) {
      await c.query(`DELETE FROM app_reports WHERE account_id = $1`, [id]);
      await c.query(`UPDATE auth_events SET account_id = NULL WHERE account_id = $1`, [id]).catch(() => {});
      await c.query(`DELETE FROM accounts WHERE id = $1`, [id]).catch((e) => console.log('  치우기:', e.message));
    }
    await c.end();
  }
}
if (!ONLY || ONLY === 'A') await partA();
if (!ONLY || ONLY === 'B') await partB();
console.log(`\n통과 ${pass} · 실패 ${fail}`);
process.exit(fail ? 1 : 0);
