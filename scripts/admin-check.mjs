#!/usr/bin/env node
// =============================================================================
// ★★★ R147 2부 끝 점검 — 관리 페이지(admin.quizdojang.com) 시험 서버 · 시험 DB 에서
//   node scripts/admin-check.mjs [--part=sec,num,game,shots,speed] [--keep]
//   ① 시험 DB 사본 quizweb_admintest(= quizweb_test 템플릿 + 마이그레이션 0049 + 관리 DB 역할 quiz_admin + 가짜 자료)
//   ② 게임 시험 서버(포트 3601 · HOST 0.0.0.0 — "루프백 아님" 검사용) + 관리 프로그램(같은 프로세스 · 4141 · 명령 = 가짜 층 · DB 역할 quiz_admin)
//   ③ sec   = 보안 표(요청 → 기대 → 실제) tmp/r147/admin-sec.md
//      num   = 숫자 맞춤(accounts-list · reports-report · activity-report ↔ 화면 API) tmp/r147/admin-num.md
//      game  = 2-4 게임 쪽(정지 로그인 · 접속 끊김 · 방 닫기 봇 셋 · 공지 소켓) tmp/r147/admin-game.md
//      shots = 관리 화면 전부 × 5크기 × 파스텔 · 밤 — 화면 스크롤 0 · 뜻한 칸만 칸 안 스크롤 · 넘침 · 겹침 → tmp/r147/admin-shots.md · docs/design/r147/admin/
//      speed = 느리기(개발 DB quizweb_dev 읽기만 — 목록 한 쪽 · 통계 90일) tmp/r147/admin-speed.md
//   ★ 실 자료를 사진에 넣지 않는다(저장소 공개) — 화면 사진은 시험 DB 의 가짜 계정 · 가짜 IP 만
// =============================================================================
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const PARTS = (args.find((a) => a.startsWith('--part='))?.slice(7) ?? 'sec,num,game,shots,speed').split(',');
const OUT = path.join(ROOT, 'tmp', 'r147');
const SHOTS = path.join(ROOT, 'docs', 'design', 'r147', 'admin');
mkdirSync(OUT, { recursive: true });
mkdirSync(SHOTS, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const BASEURL = 'postgresql://quiz:quizlocal@localhost:5434';
const DBN = 'quizweb_admintest';
const GAME_PORT = 3601;
const ADMIN_PORT = 4141;
const SECRET = 'r147-internal-' + 'k'.repeat(40);
const ADMIN_PW = 'r147-admin-pass-1';
const QA_PW = 'qa-role-' + Math.random().toString(36).slice(2);

// ── DB 사본
async function pgq(db, sql, params) {
  const c = new pg.Client({ connectionString: `${BASEURL}/${db}` });
  await c.connect();
  try {
    return await c.query(sql, params);
  } finally {
    await c.end();
  }
}
async function setupDb() {
  await pgq('postgres', `DROP DATABASE IF EXISTS ${DBN} WITH (FORCE)`);
  // 템플릿 = quizweb_test(끝 점검) · 다른 일이 quizweb_test 를 쓰는 동안은 ADMIN_CHECK_TEMPLATE=template0(빈 DB + 마이그레이션 전부)
  await pgq('postgres', `CREATE DATABASE ${DBN} TEMPLATE ${process.env.ADMIN_CHECK_TEMPLATE ?? 'quizweb_test'}`);
  execFileSync(process.execPath, ['scripts/migrate.mjs'], { cwd: ROOT, env: { ...process.env, DATABASE_URL: `${BASEURL}/${DBN}` }, stdio: 'pipe' });
  // 관리 DB 역할(설치 스크립트와 같은 파일 — psql 변수만 여기서 바꿔 넣는다)
  const sql = readFileSync(path.join(ROOT, 'ops', 'server', 'admin-role.sql'), 'utf8')
    .split('\n')
    .filter((l) => !l.startsWith('--') && !l.includes('\\gexec'))
    .join('\n')
    .replaceAll(":'pw'", `'${QA_PW}'`)
    .replaceAll(':"db"', DBN)
    .replaceAll(':"owner"', 'quiz');
  await pgq(DBN, `DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'quiz_admin') THEN CREATE ROLE quiz_admin LOGIN PASSWORD '${QA_PW}'; END IF; END $$`);
  await pgq(DBN, sql);
  await seed();
}

// 가짜 자료 — 계정 200(닉네임 10칸 · 딱지 고루) · 지급 · 제보(가장 긴 글 500자) · 로그인 기록(가짜 IP)
async function seed() {
  const c = new pg.Client({ connectionString: `${BASEURL}/${DBN}` });
  await c.connect();
  try {
    await c.query(`DELETE FROM accounts WHERE login_id LIKE 'qa%'`);
    const nicks = ['가나다라마바사아자차', '하늘별바다꽃나무숲', '퀴즈도장열글자닉넴', '김철수', '이영희', 'abcdefghij', '푸른고래와흰구름들'];
    for (let i = 0; i < 200; i += 1) {
      const tag = i % 17 === 0 ? 'bot' : i % 23 === 0 ? 'exception' : null;
      const r = await c.query(
        `INSERT INTO accounts (login_id, password_hash, nickname, is_friend, stat_exclude, stat_exclude_note, created_at, solo_best, belt_step)
         VALUES ($1, '$argon2id$v=19$m=19456,t=2,p=1$c2FsdHNhbHQ$aGFzaGhhc2hoYXNoaGFzaGhhc2g', $2, $3, $4, $5, now() - ($6 || ' days')::interval, $7, $8) RETURNING id`,
        [`qa${String(i).padStart(3, '0')}`, `${nicks[i % nicks.length].slice(0, 10 - String(i).length)}${i}`, i % 5 === 0, tag, tag ? '시험 딱지' : null, String(i % 90), i % 40, i % 7 === 0 ? null : i % 6],
      );
      const id = r.rows[0].id;
      if (i % 3 === 0) await c.query(`INSERT INTO point_grants (account_id, amount, reason, note) VALUES ($1, $2, 'admin', '시험 지급')`, [id, (i % 9) + 1]);
      if (i % 4 === 0) await c.query(`INSERT INTO auth_events (kind, account_id, login_id, ip, user_agent, at) VALUES ('login', $1, NULL, $2, 'Mozilla/5.0 (시험 기기)', now() - ($3 || ' hours')::interval)`, [id, `203.0.113.${i % 250}`, String(i % 200)]);
      if (i % 50 === 1) await c.query(`INSERT INTO app_reports (account_id, kind, text, screen, device) VALUES ($1, $2, $3, 'room', '{}')`, [id, i % 100 === 1 ? 'bug' : 'idea', i === 1 ? '가'.repeat(500) : `시험 제보 ${i} — 화면이 조금 이상해요`]);
    }
    const q = await c.query(`SELECT id FROM questions WHERE status = 'approved' AND is_active ORDER BY id LIMIT 1`);
    const someone = await c.query(`SELECT id FROM accounts WHERE login_id = 'qa002'`);
    if (q.rows[0]) await c.query(`INSERT INTO app_reports (account_id, kind, text, screen, device, question_id) VALUES ($1, 'question', '정답이 두 개인 것 같아요', 'room', '{}', $2)`, [someone.rows[0].id, q.rows[0].id]);
  } finally {
    await c.end();
  }
}

// ── 서버 둘
let game = null;
let gameLog = '';
async function startGame() {
  game = spawn(process.execPath, ['server/dist/index.js'], {
    cwd: ROOT,
    env: {
      ...process.env,
      QUIZ_TEST_SERVER: '1',
      PORT: String(GAME_PORT),
      HOST: '0.0.0.0',
      DATABASE_URL: `${BASEURL}/${DBN}`,
      ADMIN_INTERNAL_SECRET: SECRET,
      ADMIN_HOSTNAME: 'admin.quizdojang.com',
      GONGBANG: '1',
      SOLO: '1',
      BELT: '1',
      MINIGAME_TEST_STEP: '1',
      CHAT_RATE_MAX: '1000',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  game.stdout.on('data', (d) => { log += d; gameLog += d; });
  game.stderr.on('data', (d) => { log += d; gameLog += d; });
  for (let i = 0; i < 60; i += 1) {
    await sleep(500);
    if (await httpReq({ port: GAME_PORT, path: '/healthz' }).then((r) => r.status === 200).catch(() => false)) return;
  }
  throw new Error(`게임 시험 서버가 안 뜸\n${log.slice(-1500)}`);
}
let adminServer = null;
let adminMod = null;
async function startAdmin() {
  const app = await import('../admin/dist/app.js');
  const { makeDb } = await import('../admin/dist/db.js');
  const { makeGame } = await import('../admin/dist/game.js');
  const cmds = await import('../admin/dist/commands.js');
  adminMod = { ...app, cmds };
  const dataDir = path.join(OUT, 'admin-data');
  rmSync(dataDir, { recursive: true, force: true });
  mkdirSync(dataDir, { recursive: true });
  const cfg = {
    port: ADMIN_PORT,
    host: '127.0.0.1',
    databaseUrl: `postgresql://quiz_admin:${QA_PW}@localhost:5434/${DBN}`,
    hosts: ['localhost', 'admin.quizdojang.com'],
    gameUrl: `http://127.0.0.1:${GAME_PORT}`,
    internalSecret: SECRET,
    sessionSecret: 's'.repeat(48),
    cookieSecure: false,
    dataDir,
    cmdMode: 'fake',
    desktopMac: '74:56:3c:ca:6c:7e',
    webDir: path.join(ROOT, 'admin', 'dist', 'web'),
    failDelayMs: 0,
  };
  // 가짜 명령 결과(실 서버 꼴과 같은 JSON) — 로그 줄 300자 · 비밀 꼴 섞음(가림 검사)
  const now = Date.now();
  cmds.fakeOut.status = { ok: true, code: 0, err: '', out: JSON.stringify({ uptimeSec: 352000, release: 'a10a4255', releaseAt: new Date(now - 86400_000).toISOString(), memTotal: 16e9, memUsed: 5.2e9, diskTotal: 4.8e11, diskUsed: 1.2e11, autoRestarts: 2, rebootRequired: false, services: { postgresql: 'active', quizdojang: 'active', cloudflared: 'active', 'quizdojang-admin': 'active' }, offsite: { ok: true, at: new Date(now - 7200_000).toISOString() } }) };
  cmds.fakeOut.backups = { ok: true, code: 0, err: '', out: JSON.stringify(Array.from({ length: 14 }, (_, i) => ({ file: `quizweb-202612${String(10 - Math.floor(i / 2)).padStart(2, '0')}-0430${i % 2 ? '-predeploy' : ''}.dump`, at: new Date(now - i * 43200_000 - 3600_000).toISOString(), bytes: 180e6 + i * 1e6, kind: i % 2 ? 'deploy' : 'daily' }))) };
  cmds.fakeOut.backupState = { ok: false, code: 3, err: '', out: 'inactive\n' };
  const longLine = (i) => `2026-12-10T0${i % 10}:00:00+0900 quizdojang node[123]: [room] ${'가'.repeat(80)} 방 ABC${i} ${i % 7 === 0 ? 'error 시험 오류' : 'ok'} session=AAAABBBBCCCCDDDDEEEEFFFFGGGGHHHH1234 password=hunter2 ${'x'.repeat(120)}`;
  for (const n of ['logGame', 'logTunnel', 'logAdmin']) cmds.fakeOut[n] = { ok: true, code: 0, err: '', out: Array.from({ length: 200 }, (_, i) => longLine(i)).join('\n') };
  const db = makeDb(cfg.databaseUrl, 3);
  const a = app.makeApp({ cfg, db, game: makeGame(cfg.gameUrl, cfg.internalSecret), run: cmds.makeRunner('fake') });
  adminServer = await new Promise((r) => {
    const s = a.listen(ADMIN_PORT, '127.0.0.1', () => r(s));
  });
  adminMod.db = db;
  adminMod.cfg = cfg;
}

// ── HTTP(Host 머리를 마음대로 — fetch 는 Host 를 못 바꾼다)
function httpReq({ port = ADMIN_PORT, host = '127.0.0.1', path: p = '/', method = 'GET', headers = {}, body = null, hostHeader = null }) {
  return new Promise((resolve, reject) => {
    const data = body === null ? null : typeof body === 'string' ? body : JSON.stringify(body);
    const req = http.request({ host, port, path: p, method, headers: { ...(hostHeader ? { host: hostHeader } : {}), ...(data !== null ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(data) } : {}), ...headers } }, (res) => {
      let b = '';
      res.on('data', (d) => (b += d));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: b }));
    });
    req.on('error', reject);
    if (data !== null) req.write(data);
    req.end();
  });
}
const A = (o) => httpReq({ hostHeader: `localhost:${ADMIN_PORT}`, ...o });
const ORIGIN = `http://localhost:${ADMIN_PORT}`;
let sess = { cookie: '', csrf: '' };
async function loginAdmin() {
  const r = await A({ path: '/api/auth/login', method: 'POST', headers: { origin: ORIGIN }, body: { password: ADMIN_PW } });
  if (r.status !== 200) throw new Error(`관리 로그인 실패 ${r.status} ${r.body}`);
  sess = { cookie: String(r.headers['set-cookie']?.[0] ?? '').split(';')[0], csrf: JSON.parse(r.body).csrf };
  return r;
}
const AS = (o) => A({ ...o, headers: { cookie: sess.cookie, ...(o.method && o.method !== 'GET' ? { origin: ORIGIN, 'x-csrf': sess.csrf } : {}), ...(o.headers ?? {}) } });

const table = (rows) => ['| # | 요청 | 기대 | 실제 | 판정 |', '|---|---|---|---|---|', ...rows.map((r, i) => `| ${i + 1} | ${r[0]} | ${r[1]} | ${r[2]} | ${r[3] ? '통과' : '✗'} |`)];

// ── ③ 보안 표
async function partSec() {
  const rows = [];
  const add = (req, want, got, ok) => rows.push([req, want, String(got).replace(/\|/g, '/').slice(0, 160), ok]);
  const { makeSetupToken } = await import('../admin/dist/auth.js');
  // 설정 주소
  const tok = await makeSetupToken(adminMod.db);
  let r = await A({ path: '/api/auth/setup', method: 'POST', body: { token: tok, password: ADMIN_PW, password2: ADMIN_PW } });
  add('설정 주소로 암호 정하기 — Origin 없음', '403', r.status, r.status === 403);
  r = await A({ path: '/api/auth/setup', method: 'POST', headers: { origin: ORIGIN }, body: { token: tok, password: 'short', password2: 'short' } });
  add('설정 — 8자 아래 암호', '400', r.status, r.status === 400);
  r = await A({ path: '/api/auth/setup', method: 'POST', headers: { origin: ORIGIN }, body: { token: tok, password: ADMIN_PW, password2: ADMIN_PW } });
  add('설정 주소 첫 사용', '200', r.status, r.status === 200);
  r = await A({ path: '/api/auth/setup', method: 'POST', headers: { origin: ORIGIN }, body: { token: tok, password: ADMIN_PW, password2: ADMIN_PW } });
  add('설정 주소 두 번째 사용', '410 거절', r.status, r.status === 410);
  const tok2 = await makeSetupToken(adminMod.db);
  await pgq(DBN, `UPDATE admin_auth SET setup_expires_at = now() - interval '1 minute'`);
  r = await A({ path: '/api/auth/setup', method: 'POST', headers: { origin: ORIGIN }, body: { token: tok2, password: ADMIN_PW, password2: ADMIN_PW } });
  add('설정 주소 30분 지남', '410 거절', r.status, r.status === 410);
  // 로그인 없이 — 코드의 API 목록 전부(express 길 표에서 뽑음)
  const routes = [];
  const walk = (stack) => {
    for (const l of stack) {
      if (l.route) for (const m of Object.keys(l.route.methods)) routes.push([m.toUpperCase(), l.route.path]);
    }
  };
  // 길 표를 얻으려고 같은 설정으로 앱 하나 더(듣지 않음)
  const probe = adminMod.makeApp({ cfg: adminMod.cfg, db: adminMod.db, game: { live: async () => null }, run: async () => ({ ok: false }) });
  walk(probe._router.stack);
  const api = routes.filter(([, p]) => typeof p === 'string' && p.startsWith('/api/') && !['/api/auth/login', '/api/auth/setup', '/api/auth/state'].includes(p));
  let bad401 = [];
  for (const [m, p] of api) {
    const url = p.replace(':id', '1').replace(':code', 'ABCD').replace(':which', 'game');
    const x = await A({ path: url, method: m, headers: m !== 'GET' ? { origin: ORIGIN } : {}, body: m !== 'GET' ? {} : null });
    if (x.status !== 401) bad401.push(`${m} ${p}=${x.status}`);
  }
  add(`로그인 없이 API 전부(${api.length}길 — 코드의 길 표에서 뽑음)`, '전부 401', bad401.length ? bad401.join(', ') : `${api.length}/${api.length} 401`, !bad401.length);
  // 잠금
  for (let i = 0; i < 5; i += 1) await A({ path: '/api/auth/login', method: 'POST', headers: { origin: ORIGIN }, body: { password: 'wrong-' + i } });
  r = await A({ path: '/api/auth/login', method: 'POST', headers: { origin: ORIGIN }, body: { password: ADMIN_PW } });
  add('틀린 암호 5번 뒤 맞는 암호', '423 잠김(맞는 암호도 거절)', `${r.status} ${JSON.parse(r.body).error ?? ''}`, r.status === 423);
  const lu = (await pgq(DBN, `SELECT extract(epoch FROM locked_until - now())::int AS s, lock_level FROM admin_auth`)).rows[0];
  add('첫 잠금 길이', '약 5분(300초)', `${lu.s}초 · 단계 ${lu.lock_level}`, lu.s > 280 && lu.s <= 300);
  await pgq(DBN, `UPDATE admin_auth SET locked_until = now() - interval '1 second'`);
  r = await A({ path: '/api/auth/login', method: 'POST', headers: { origin: ORIGIN }, body: { password: 'wrong-again' } });
  const lu2 = (await pgq(DBN, `SELECT extract(epoch FROM locked_until - now())::int AS s FROM admin_auth`)).rows[0];
  add('잠금 풀린 뒤 또 틀림', '바로 다시 잠김 · 두 배(약 10분)', `${r.status} · ${lu2.s}초`, r.status === 423 && lu2.s > 580 && lu2.s <= 600);
  await pgq(DBN, `UPDATE admin_auth SET locked_until = now() - interval '1 second'`);
  r = await loginAdmin();
  add('잠금이 풀리는 시각 뒤 맞는 암호', '200 · 쿠키', r.status, r.status === 200);
  const ck = String(r.headers['set-cookie']?.[0] ?? '');
  add('쿠키 속성(시험 http · 실 서버는 __Host-qa + Secure — 단위 시험)', 'HttpOnly · SameSite=Strict · Path=/', ck.replace(/=[^;]+;/, '=…;'), /HttpOnly/.test(ck) && /SameSite=Strict/.test(ck) && /Path=\//.test(ck));
  // CSRF · Origin
  r = await A({ path: '/api/notice', method: 'POST', headers: { cookie: sess.cookie, origin: ORIGIN }, body: { text: 'x', minutes: 1 } });
  add('세션 있음 · CSRF 머리 없음', '403', r.status, r.status === 403);
  r = await A({ path: '/api/notice', method: 'POST', headers: { cookie: sess.cookie, origin: ORIGIN, 'x-csrf': 'wrong' }, body: { text: 'x', minutes: 1 } });
  add('CSRF 틀림', '403', r.status, r.status === 403);
  r = await A({ path: '/api/notice', method: 'POST', headers: { cookie: sess.cookie, origin: 'https://evil.example', 'x-csrf': sess.csrf }, body: { text: 'x', minutes: 1 } });
  add('다른 Origin', '403', r.status, r.status === 403);
  r = await A({ path: '/api/notice', method: 'POST', headers: { cookie: sess.cookie, 'x-csrf': sess.csrf }, body: { text: 'x', minutes: 1 } });
  add('Origin 없음', '403', r.status, r.status === 403);
  r = await AS({ path: '/api/notice/off', method: 'POST', body: {} });
  add('세션 + Origin + CSRF', '200', r.status, r.status === 200);
  // 머리
  r = await A({ path: '/' });
  const hd = r.headers;
  add('응답 머리(화면)', 'no-store · noindex · CSP self · frame-ancestors none · no-referrer', `${hd['cache-control']} · ${hd['x-robots-tag']} · ${String(hd['content-security-policy']).slice(0, 40)}… · ${hd['referrer-policy']}`, hd['cache-control'] === 'no-store' && /noindex/.test(hd['x-robots-tag']) && /default-src 'self'/.test(hd['content-security-policy']) && /frame-ancestors 'none'/.test(hd['content-security-policy']) && hd['referrer-policy'] === 'no-referrer' && !/script-src[^;]*unsafe-inline/.test(hd['content-security-policy']));
  r = await A({ path: '/api/dashboard', headers: { cookie: sess.cookie } });
  add('응답 머리(API)', 'no-store · noindex', `${r.headers['cache-control']} · ${r.headers['x-robots-tag']}`, r.headers['cache-control'] === 'no-store' && /noindex/.test(r.headers['x-robots-tag']));
  r = await A({ path: '/robots.txt' });
  add('robots.txt', 'Disallow: /', r.body.trim().replace(/\n/g, ' '), /Disallow: \//.test(r.body));
  // Host 가르기
  r = await httpReq({ port: ADMIN_PORT, path: '/', hostHeader: 'quizdojang.com' });
  add('게임 주소 Host 로 관리 프로그램', '404', r.status, r.status === 404);
  r = await httpReq({ port: ADMIN_PORT, path: '/api/dashboard', hostHeader: 'quizdojang.com', headers: { cookie: sess.cookie } });
  add('게임 주소 Host 로 관리 API(세션 있어도)', '404', r.status, r.status === 404);
  for (const p of ['/', '/api/auth/me', '/healthz', '/socket.io/?EIO=4&transport=polling']) {
    r = await httpReq({ port: GAME_PORT, path: p, hostHeader: 'admin.quizdojang.com' });
    add(`관리 주소 Host 로 게임 ${p}`, '404(소켓은 거절)', r.status, p.startsWith('/socket.io') ? r.status >= 400 : r.status === 404);
  }
  // 안쪽 API
  const I = (h, ip = '127.0.0.1') => httpReq({ host: ip, port: GAME_PORT, path: '/internal/admin/live', headers: h });
  r = await I({ 'x-admin-internal': SECRET });
  add('안쪽 API — 루프백 · 비밀값 맞음', '200', r.status, r.status === 200);
  r = await I({ 'x-admin-internal': SECRET, 'cf-connecting-ip': '1.2.3.4' });
  add('안쪽 API — 터널 머리(CF-Connecting-IP)', '404', r.status, r.status === 404);
  r = await I({ 'x-admin-internal': SECRET, 'x-forwarded-for': '1.2.3.4' });
  add('안쪽 API — X-Forwarded-For', '404', r.status, r.status === 404);
  r = await I({});
  add('안쪽 API — 비밀값 없음', '404', r.status, r.status === 404);
  r = await I({ 'x-admin-internal': 'nope'.repeat(12) });
  add('안쪽 API — 비밀값 틀림', '404', r.status, r.status === 404);
  const lan = Object.values(os.networkInterfaces()).flat().find((x) => x && x.family === 'IPv4' && !x.internal)?.address;
  if (lan) {
    r = await I({ 'x-admin-internal': SECRET }, lan);
    add(`안쪽 API — 루프백 아님(${lan.replace(/\d+$/, 'x')})`, '404', r.status, r.status === 404);
  } else add('안쪽 API — 루프백 아님', '404', '이 PC 에 밖 주소 없음 — 미측정', false);
  r = await httpReq({ port: GAME_PORT, path: '/internal/admin/nope', headers: {} });
  const r2 = await httpReq({ port: GAME_PORT, path: '/internal/xyz', headers: {} });
  add('안쪽 API 없는 길 vs 막힌 길', '같은 404 글', `${r.status} "${r.body}" / ${r2.status} "${r2.body}"`, r.status === 404 && r2.status === 404 && r.body === r2.body);
  // 운영 기록에 비밀 없음 — 비밀번호 초기화 해 보고 기록 전부를 훑는다
  const acc = (await pgq(DBN, `SELECT id::text FROM accounts WHERE login_id = 'qa001'`)).rows[0].id;
  r = await AS({ path: `/api/accounts/${acc}/reset-password`, method: 'POST', body: {} });
  const temp = JSON.parse(r.body).temp;
  const audits = (await pgq(DBN, `SELECT summary FROM admin_audit`)).rows.map((x) => x.summary ?? '').join('\n');
  add('운영 기록에 임시 비밀번호 · 암호 · 토큰 없음', '0건', `임시 ${audits.includes(temp) ? '있음' : '없음'} · 관리 암호 ${audits.includes(ADMIN_PW) ? '있음' : '없음'} · 세션 쿠키 ${audits.includes(sess.cookie.split('=')[1]) ? '있음' : '없음'}`, !!temp && !audits.includes(temp) && !audits.includes(ADMIN_PW) && !audits.includes(sess.cookie.split('=')[1]));
  // 관리 DB 역할
  const ro = new pg.Client({ connectionString: adminMod.cfg.databaseUrl });
  await ro.connect();
  const deny = async (sql) => ro.query(sql).then(() => '허락됨').catch((e) => (/permission denied/.test(e.message) ? '거절' : e.message.slice(0, 60)));
  const u = await deny(`UPDATE admin_audit SET summary = 'x'`);
  const dl = await deny(`DELETE FROM admin_audit`);
  const qd = await deny(`UPDATE questions SET question_text = question_text WHERE id = 0`);
  const nn = await deny(`UPDATE accounts SET nickname = nickname WHERE id = 0`);
  await ro.end();
  add('관리 DB 역할로 admin_audit UPDATE / DELETE', '거절 · 거절', `${u} · ${dl}`, u === '거절' && dl === '거절');
  add('관리 DB 역할로 문항 고치기 · 닉네임 바꾸기', '거절 · 거절', `${qd} · ${nn}`, qd === '거절' && nn === '거절');
  // 로그 가림
  r = await AS({ path: '/api/logs/game' });
  const lines = JSON.parse(r.body).lines.join('\n');
  add('로그 화면 — 세션 · 비밀번호 꼴 가림', '원문 0', `session 원문 ${lines.includes('AAAABBBBCCCCDDDD') ? '보임' : '가림'} · password 원문 ${lines.includes('hunter2') ? '보임' : '가림'}`, !lines.includes('AAAABBBBCCCCDDDD') && !lines.includes('hunter2'));
  // 데스크탑 모르는 일
  r = await AS({ path: '/api/desktop/job', method: 'POST', body: { name: 'format c:' } });
  add('데스크탑에 모르는 일 넣기', '400 거절(받는 쪽도 버림 — 단위 시험)', r.status, r.status === 400);
  // 게임 번들
  const dist = path.join(ROOT, process.env.CLIENT_DIST ?? 'client/dist', 'assets');
  const words = ['qa-page', '퀴즈도장 관리', '관리 암호', 'admin_audit', '운영 기록', '/api/accounts/grant'];
  const found = [];
  for (const f of readdirSync(dist).filter((x) => /\.(js|css)$/.test(x))) {
    const t = readFileSync(path.join(dist, f), 'utf8');
    for (const w of words) if (t.includes(w)) found.push(`${f}:${w}`);
  }
  add(`게임 번들(${process.env.CLIENT_DIST ?? 'client/dist'})에 관리 화면 고유 글`, '0', found.length ? found.join(', ') : '0', found.length === 0);
  // sudoers = 부르는 인자
  const sh = readFileSync(path.join(ROOT, 'ops', 'server', '11-admin.sh'), 'utf8');
  const miss = adminMod.cmds.sudoersLines().filter((l) => !sh.includes(l));
  const extra = sh.split('\n').filter((l) => /^quizadmin ALL=/.test(l) && !adminMod.cmds.sudoersLines().includes(l));
  add('sudoers 줄 = 부르는 명령 표', '빠짐 0 · 더 있음 0', `빠짐 ${miss.length} · 더 있음 ${extra.length}`, !miss.length && !extra.length);
  const head = [`R147 2부 보안 표 — ${rows.filter((x) => x[3]).length}/${rows.length} 통과 · 시험 서버(게임 ${GAME_PORT} · 관리 ${ADMIN_PORT}) · 시험 DB ${DBN}`, ''];
  writeFileSync(path.join(OUT, 'admin-sec.md'), [...head, ...table(rows)].join('\n') + '\n');
  console.log(head[0]);
  return rows.every((x) => x[3]);
}

// ── 숫자 맞춤
async function partNum() {
  const rows = [];
  const env = { ...process.env, DATABASE_URL: `${BASEURL}/${DBN}` };
  const run = (s, a = []) => execFileSync(process.execPath, [`scripts/${s}`, ...a], { cwd: ROOT, env, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  // 잔액 — accounts-list 의 줄(아이디 · 잔액) ↔ 화면 API
  const list = run('accounts-list.mjs');
  const m = /계정 (\d+)명/.exec(list);
  const byLogin = new Map();
  for (const l of list.split('\n')) {
    const x = /^\s{2}(\S+)\s+.+?\s(-?\d+)P\s/.exec(l);
    if (x && x[1] !== '아이디') byLogin.set(x[1], Number(x[2]));
  }
  const api = [];
  for (let p = 1; p < 50; p += 1) {
    const r = JSON.parse((await AS({ path: `/api/accounts?page=${p}` })).body);
    api.push(...r.rows);
    if (r.rows.length < r.pageSize) break;
  }
  const diff = api.filter((a) => byLogin.has(a.login_id) && byLogin.get(a.login_id) !== a.balance);
  rows.push(['계정 수(bot 뺌)', m?.[1] ?? '?', String(api.length), String(m?.[1]) === String(api.length)]);
  rows.push(['잔액(아이디마다)', `${byLogin.size}명`, `다른 줄 ${diff.length}${diff.length ? ` (${diff.slice(0, 3).map((d) => `${d.login_id} ${byLogin.get(d.login_id)}↔${d.balance}`).join(', ')})` : ''}`, diff.length === 0 && byLogin.size > 0]);
  // 판 수 — game_players 합 ↔ 화면
  const gsum = (await pgq(DBN, `SELECT coalesce(sum(n),0)::int AS n FROM (SELECT count(*) n FROM game_players gp JOIN accounts a ON a.id = gp.account_id WHERE a.stat_exclude IS DISTINCT FROM 'bot' GROUP BY gp.account_id) x`)).rows[0].n;
  rows.push(['같이 한 판 수 합(bot 뺌)', String(gsum), String(api.reduce((s, a) => s + a.games, 0)), gsum === api.reduce((s, a) => s + a.games, 0)]);
  // 제보 수 — reports-report 의 처리 안 됨 줄 수 ↔ 화면
  const rep = run('reports-report.mjs');
  const repRows = rep.split('\n').filter((l) => /^\s*#?\d+\s/.test(l) || /^\s+\d+\s+[│|]/.test(l)).length;
  const apiRep = JSON.parse((await AS({ path: '/api/reports' })).body);
  const sqlOpen = (await pgq(DBN, `SELECT count(*)::int n FROM app_reports WHERE handled_at IS NULL`)).rows[0].n;
  rows.push(['처리 안 된 제보 수', `reports-report 줄 ${repRows} · SQL ${sqlOpen}`, String(apiRep.open), apiRep.open === sqlOpen]);
  // 날짜별 접속 · 가입 — activity-report(최근 7일 · 날마다 표) ↔ 화면 통계(같은 날 · 서울 날짜) — 첫날은 시각부터라 빼고 견준다
  const act = run('activity-report.mjs', ['--days', '7']).toString().split('\n');
  const k = act.findIndex((l) => l.startsWith('■ 날마다'));
  const day = new Map();
  for (const l of act.slice(k + 3)) {
    if (!l.trim() || l.startsWith('■')) break;
    const c = l.trim().split(/\s+/);
    if (/^\d{2}-\d{2}$/.test(c[0])) day.set(c[0], { visits: Number(c[1]), signups: Number(c[2]) });
  }
  const st = JSON.parse((await AS({ path: '/api/stats?days=8' })).body);
  const days = [...day.keys()].sort().slice(1);
  const bad = days.filter((d) => {
    const a = st.daily.find((r) => new Date(new Date(r.day).getTime() + 9 * 3600_000).toISOString().slice(5, 10) === d);
    return !a || a.visits !== day.get(d).visits || a.signups !== day.get(d).signups;
  });
  rows.push(['날짜별 접속 · 가입(예외 · bot 뺌 · 첫날 뺌)', `activity-report ${days.length}일`, bad.length ? `다른 날 ${bad.join(',')}` : `${days.length}일 같음`, bad.length === 0]);
  const out = [`R147 2부 숫자 맞춤 — 같은 시험 DB(${DBN}) · 옛 ops 스크립트 ↔ 관리 화면 API`, '', '| 무엇 | 스크립트 | 화면 | 판정 |', '|---|---|---|---|', ...rows.map((r) => `| ${r[0]} | ${r[1]} | ${r[2]} | ${r[3] ? '같음' : '✗'} |`)];
  writeFileSync(path.join(OUT, 'admin-num.md'), out.join('\n') + '\n');
  console.log(out[0], rows.map((r) => (r[3] ? '○' : '✗')).join(''));
}

// ── 2-4 게임 쪽
async function partGame() {
  const { io } = await import('socket.io-client');
  const rows = [];
  const add = (a, b, c, ok) => rows.push([a, b, String(c), ok]);
  const G = `http://127.0.0.1:${GAME_PORT}`;
  const bot = async (login, nick) => {
    let r = await fetch(`${G}/api/auth/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId: login, password: 'uic1234', nickname: nick }) });
    if (r.status !== 200) r = await fetch(`${G}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId: login, password: 'uic1234' }) });
    const cookie = (r.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).find((c) => /^qw_session/.test(c)) ?? '';
    const so = io(G, { transports: ['websocket'], extraHeaders: { cookie }, reconnection: false });
    await new Promise((ok, no) => {
      so.once('connect', ok);
      so.once('connect_error', no);
    });
    so.events = [];
    so.onAny((e, p) => so.events.push([e, p]));
    so.on('room.state', (s) => (so.snap = s));
    return so;
  };
  const st = Date.now().toString(36).slice(-4);
  const host = await bot(`uicadm_h${st}`, `방장${st}`);
  const room = await new Promise((r) => {
    host.once('room.state', (s) => r(s.room));
    host.emit('room.create', { title: 'R147 관리 닫기', kind: 'quiz', maxPlayers: 10 });
  });
  const g1 = await bot(`uicadm_a${st}`, `손님가${st}`);
  const g2 = await bot(`uicadm_b${st}`, `손님나${st}`);
  for (const g of [g1, g2]) {
    g.emit('room.join', { roomId: room.code });
    await sleep(300);
  }
  host.emit('lobby.updateSettings', { mode: 'quiz', questionCount: 5 });
  await sleep(300);
  host.emit('game.start', {});
  // 5초 카운트다운 뒤 문제가 떠야 판 기록(games)이 생긴다 — 옛 3초 기다림은 카운트다운 중에 닫아 "판 없음"(첫 실행 12/13)
  for (let i = 0; i < 40 && host.snap?.room?.state !== 'QUESTION_ACTIVE' && host.snap?.state !== 'QUESTION_ACTIVE'; i += 1) await sleep(500);
  await sleep(500);
  const other = await bot(`uicadm_o${st}`, `다른방${st}`);
  const room2 = await new Promise((r) => {
    other.once('room.state', (s) => r(s.room));
    other.emit('room.create', { title: 'R147 다른 방', kind: 'quiz', maxPlayers: 10 });
  });
  // 방 닫기(관리 API)
  const live0 = JSON.parse((await AS({ path: '/api/rooms' })).body);
  const target = live0.rooms.find((x) => x.code === room.code);
  add('방 목록에 판 중인 방', `코드 ${room.code} · 3명`, target ? `${target.state} · ${target.players}명` : '없음', !!target && target.players === 3);
  const cr = await AS({ path: `/api/rooms/${room.code}/close`, method: 'POST', body: {} });
  await sleep(800);
  const kicked = [host, g1, g2].map((b) => b.events.find(([e, p]) => e === 'room.kicked' && p?.admin));
  add('방 닫기 → 안의 셋', '셋 다 room.kicked(admin) → 로비 · "운영자가 방을 닫았어요"', `${cr.status} · 받은 ${kicked.filter(Boolean).length}/3`, cr.status === 200 && kicked.every(Boolean));
  // 판 기록은 방 id 로(옛: rooms.code 로 찾음 — 방 코드는 DB 방 줄에서 찾는 열이 아니라 '판 없음'으로 나왔다 · 서버 기록엔 admin_closed 가 있었다)
  await sleep(700);
  const gr = (await pgq(DBN, `SELECT g.end_reason FROM games g WHERE g.room_id = $1 ORDER BY g.id DESC LIMIT 1`, [room.id]).catch(() => ({ rows: [] }))).rows[0];
  add('판 기록 end_reason', 'admin_closed', gr?.end_reason ?? '(판 없음)', gr?.end_reason === 'admin_closed');
  const live1 = JSON.parse((await AS({ path: '/api/rooms' })).body);
  add('다른 방은 그대로', `${room2.code} 있음`, live1.rooms.some((x) => x.code === room2.code) ? '있음' : '없음', live1.rooms.some((x) => x.code === room2.code));
  // 공지
  const sock = await bot(`uicadm_n${st}`, `공지${st}`);
  const nr = await AS({ path: '/api/notice', method: 'POST', body: { text: '10분 뒤 서버 점검으로 잠깐 끊겨요', minutes: 10 } });
  await sleep(800);
  const got = sock.events.find(([e, p]) => e === 'site.notice' && p?.text);
  add('공지 켬 → 접속 중인 소켓', 'site.notice 한 번', `${nr.status} · ${got ? got[1].text : '안 옴'}`, nr.status === 200 && !!got);
  const late = await bot(`uicadm_l${st}`, `늦게${st}`);
  await sleep(800);
  add('공지 켠 뒤 들어온 소켓', '들어올 때 한 번', late.events.some(([e, p]) => e === 'site.notice' && p?.text) ? '옴' : '안 옴', late.events.some(([e, p]) => e === 'site.notice' && p?.text));
  await AS({ path: '/api/notice/off', method: 'POST', body: {} });
  await sleep(800);
  add('공지 끔 → 소켓', 'site.notice null', sock.events.some(([e, p]) => e === 'site.notice' && p === null) ? 'null 옴' : '안 옴', sock.events.some(([e, p]) => e === 'site.notice' && p === null));
  // 정지
  const victim = await bot(`uicadm_s${st}`, `정지될${st}`);
  const vid = (await pgq(DBN, `SELECT id::text FROM accounts WHERE login_id = $1`, [`uicadm_s${st}`])).rows[0].id;
  const vroom = await new Promise((r) => {
    victim.once('room.state', (s) => r(s.room));
    victim.emit('room.create', { title: 'R147 정지 방', kind: 'quiz', maxPlayers: 10 });
  });
  const mate = await bot(`uicadm_m${st}`, `같은방${st}`);
  mate.emit('room.join', { roomId: vroom.code });
  await sleep(500);
  let disconnected = false;
  victim.on('disconnect', () => (disconnected = true));
  const sr = await AS({ path: `/api/accounts/${vid}/suspend`, method: 'POST', body: { days: 1, note: '시험 정지' } });
  await sleep(1000);
  add('정지하는 순간 접속', '끊김', `${sr.status} · ${disconnected ? '끊김' : '그대로'}`, sr.status === 200 && disconnected);
  const hostNow = mate.snap?.room?.hostAccountId ?? mate.snap?.hostAccountId;
  add('같은 방 다른 사람 화면', '방 그대로 · 방장 넘김', `사람 ${mate.snap?.players?.length ?? '?'} · 방장 ${hostNow ? '넘어옴' : '?'}`, (mate.snap?.players?.length ?? 2) === 1 || mate.events.some(([e]) => e === 'room.playerLeft' || e === 'room.hostChanged'));
  let lr = await fetch(`${G}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId: `uicadm_s${st}`, password: 'uic1234' }) });
  let lj = await lr.json();
  add('정지 계정 로그인', '403 · "이용이 정지된 계정이에요 (…까지)" · 까닭 안 보임', `${lr.status} · ${lj.message}`, lr.status === 403 && /이용이 정지된 계정이에요 \(\d{4}-\d{2}-\d{2} \d{2}:\d{2}까지\)/.test(lj.message) && !/시험 정지/.test(lj.message));
  await pgq(DBN, `UPDATE accounts SET suspended_until = now() - interval '1 minute' WHERE id = $1`, [vid]);
  lr = await fetch(`${G}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId: `uicadm_s${st}`, password: 'uic1234' }) });
  add('정지 기간이 지남', '로그인 됨(따로 풀지 않아도)', lr.status, lr.status === 200);
  // bot 계정도 같은 길
  const bid = (await pgq(DBN, `SELECT id::text FROM accounts WHERE login_id = $1`, [`uicadm_m${st}`])).rows[0].id;
  await pgq(DBN, `UPDATE accounts SET stat_exclude = 'bot' WHERE id = $1`, [bid]);
  await AS({ path: `/api/accounts/${bid}/suspend`, method: 'POST', body: { days: 'forever', note: '시험' } });
  lr = await fetch(`${G}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId: `uicadm_m${st}`, password: 'uic1234' }) });
  lj = await lr.json();
  add('bot 계정 끝없이 정지', '403 · 날짜 없는 문구', `${lr.status} · ${lj.message}`, lr.status === 403 && lj.message === '이용이 정지된 계정이에요');
  const au = (await pgq(DBN, `SELECT action, ok FROM admin_audit WHERE action IN ('계정 정지', '방 닫기', '공지 켜기', '공지 끄기') ORDER BY id`)).rows;
  add('운영 기록', '정지 · 방 닫기 · 공지 켜기 · 끄기 남음', au.map((x) => x.action).join(' · '), ['계정 정지', '방 닫기', '공지 켜기', '공지 끄기'].every((a) => au.some((x) => x.action === a && x.ok)));
  for (const s of [host, g1, g2, other, sock, late, victim, mate]) s.close();
  const out = [`R147 2부 게임 쪽(2-4) — ${rows.filter((x) => x[3]).length}/${rows.length} 통과 · 봇은 socket.io 시험 계정`, '', ...table(rows)];
  writeFileSync(path.join(OUT, 'admin-game.md'), out.join('\n') + '\n');
  console.log(out[0]);
}

// ── 관리 화면 사진 · 스크롤 · 넘침
const SIZES = { pc: [1280, 720], fhd: [1920, 1080], m360s: [360, 600], m360: [360, 640], 'ipadmini-p': [744, 1003] };
const SCREENS = [
  ['login', '/', null],
  ['setup', '/setup#nope', null],
  ['dashboard', '/', 'auth'],
  ['accounts', '/accounts', 'auth'],
  ['account', '/accounts/{acc}', 'auth'],
  ['account-suspend', '/accounts/{acc}', 'auth', '정지'],
  ['account-grant', '/accounts/{acc}', 'auth', '포인트 주기'],
  ['reports', '/reports?all=1', 'auth'],
  ['questions', '/questions', 'auth'],
  ['question', '/questions/{q}', 'auth'],
  ['stats', '/stats', 'auth'],
  ['notice', '/ops/notice', 'auth'],
  ['rooms', '/ops/rooms', 'auth'],
  ['server', '/ops/server', 'auth'],
  ['server-ask', '/ops/server', 'auth', '게임 서버 다시 켜기'],
  ['backups', '/ops/backups', 'auth'],
  ['logs', '/ops/logs', 'auth'],
  ['desktop', '/desktop', 'auth'],
  ['audit', '/audit', 'auth'],
  ['settings', '/settings', 'auth'],
  ['menu', '/', 'auth', 'menu'],
];
const LAYOUT_JS = `JSON.stringify((() => {
  const se = document.scrollingElement;
  const pageV = Math.max(0, se.scrollHeight - innerHeight), pageH = Math.max(0, se.scrollWidth - innerWidth);
  const OK = /qa-scroll|qa-table-wrap|qa-plan|qa-modal|qa-log|qa-heat|modal|qa-menu-sheet/;
  const scrollers = [];
  const clip = [];
  for (const e of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(e);
    if (!e.getClientRects().length || cs.display === 'none' || cs.visibility === 'hidden') continue;
    if (/(auto|scroll)/.test(cs.overflowY + cs.overflowX) && (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1)) {
      const nm = String(e.className || e.tagName);
      if (!OK.test(nm)) scrollers.push(nm.split(' ')[0]);
    }
    const r = e.getBoundingClientRect();
    if ((r.right > innerWidth + 1 || r.left < -1) && cs.position !== 'fixed' && r.width > 0) {
      let inScroll = false; for (let p = e.parentElement; p; p = p.parentElement) { const s = getComputedStyle(p); if (/(auto|scroll|hidden|clip)/.test(s.overflowX)) { inScroll = true; break; } }
      if (!inScroll) clip.push(String(e.className || e.tagName).split(' ')[0]);
    }
  }
  // 카드 · 덩어리 안 내용이 잘림(overflow hidden 칸이 제 내용보다 작음 — 대시보드 카드 등)
  for (const e of document.querySelectorAll('.qa-card, .qa-sec, .qa-gate-card, .qa-modal, .confirm-modal')) {
    if (!e.getClientRects().length) continue;
    const cs = getComputedStyle(e);
    if (/hidden|clip/.test(cs.overflowY) && e.scrollHeight > e.clientHeight + 1) clip.push(String(e.className).split(' ').slice(-1)[0] + '안 ' + (e.scrollHeight - e.clientHeight));
  }
  // 누르는 것 40px
  const small = [...document.querySelectorAll('button, a.qa-nav-item, input[type=checkbox], select')].filter((b) => b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden').filter((b) => { const r = b.getBoundingClientRect(); return b.type === 'checkbox' ? false : r.height < 39.5 && r.width > 0; }).map((b) => (b.textContent || b.getAttribute('aria-label') || b.className).trim().slice(0, 12));
  // 표 칸 글이 두 줄 이상으로 접힘(휴대폰 "2026-" / "12-10" — 첫 실행이 사진으로만 보였다) · 긴 글 칸(.qa-ell)은 … 이라 한 줄
  const wrap = [...document.querySelectorAll('.qa-table td, .qa-mini td')].filter((td) => td.getClientRects().length).filter((td) => { const bs = []; const tw = document.createTreeWalker(td, NodeFilter.SHOW_TEXT); for (let t = tw.nextNode(); t; t = tw.nextNode()) { if (!t.textContent.trim()) continue; const rg = document.createRange(); rg.selectNodeContents(t); for (const r of rg.getClientRects()) if (r.width > 0 && r.height > 0) bs.push(r.top + r.height / 2); } bs.sort((x, y) => x - y); const lh = parseFloat(getComputedStyle(td).fontSize) * 1.2; let lines = bs.length ? 1 : 0; for (let i = 1; i < bs.length; i += 1) if (bs[i] - bs[i - 1] > lh * 0.6) lines += 1; return lines > 1; }).map((td) => td.textContent.trim().slice(0, 12));
  return { pageV, pageH, scrollers: [...new Set(scrollers)], clip: [...new Set(clip)].slice(0, 5), small: [...new Set(small)].slice(0, 6), wrap: [...new Set(wrap)].slice(0, 4) };
})())`;
async function partShots() {
  const { chromium, webkit } = await import('playwright');
  const acc = (await pgq(DBN, `SELECT id::text FROM accounts WHERE login_id = 'qa007'`)).rows[0].id;
  const q = (await pgq(DBN, `SELECT q.id::text FROM questions q WHERE q.status = 'approved' AND q.is_active ORDER BY length(q.question_text) DESC LIMIT 1`)).rows[0]?.id ?? '1';
  // 방 30개(가장 긴 상태) — 시험 계정 봇
  const { io } = await import('socket.io-client');
  const G = `http://127.0.0.1:${GAME_PORT}`;
  const socks = [];
  const st = Date.now().toString(36).slice(-3);
  for (let i = 0; i < 30; i += 1) {
    let r = await fetch(`${G}/api/auth/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId: `uicadmr${i}${st}`, password: 'uic1234', nickname: `방장열글자닉${i}`.slice(0, 10) }) });
    if (r.status !== 200) r = await fetch(`${G}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId: `uicadmr${i}${st}`, password: 'uic1234' }) });
    const cookie = (r.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).find((c) => /^qw_session/.test(c)) ?? '';
    const so = io(G, { transports: ['websocket'], extraHeaders: { cookie }, reconnection: false });
    await new Promise((ok) => so.once('connect', ok));
    so.emit('room.create', { title: `시험 방 ${i}`, kind: 'quiz', maxPlayers: 10 });
    socks.push(so);
  }
  await AS({ path: '/api/notice', method: 'POST', body: { text: '10분 뒤 서버 점검으로 잠깐 끊겨요(시험 공지 가장 긴 글은 팔십 자까지 들어가요)', minutes: 30 } });
  // 데스크탑 상태(가짜)
  writeFileSync(path.join(adminMod.cfg.dataDir, 'desktop-status.json'), JSON.stringify({ at: new Date().toISOString(), data: { memUsedPct: 41, diskFreeGb: 512, db: 'healthy', windows: [{ name: 'Main', alive: true }, { name: 'Gen', alive: false }, { name: 'Verify', alive: false }], events: Array.from({ length: 30 }, (_, i) => `2026-12-10 0${i % 10}:${String(i).padStart(2, '0')} [Main] ${i % 3 ? '말 받음' : '멈춤'} — 시험 줄 ${i} ${'가'.repeat(40)}`), gpt: '대기 0 · 도는 일 없음' } }));
  const rows = ['| 엔진 | 크기 | 테마 | 화면 | 화면 스크롤(세로/가로) | 뜻하지 않은 칸 스크롤 | 화면 밖 넘침 | 40px 아래 단추 | 표 칸 줄바뀜 | 판정 | 사진 |', '|---|---|---|---|---|---|---|---|---|---|---|'];
  let n = 0, fail = 0;
  for (const [engName, eng] of [['chromium', chromium], ['webkit', webkit]]) {
    const browser = await eng.launch({ headless: true });
    for (const [sz, [w, h]] of Object.entries(SIZES)) {
      for (const theme of ['pastel', 'night']) {
        if (engName === 'webkit' && theme === 'night') continue; // 밤 테마는 크롬만(같은 CSS)
        const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: w < 760, isMobile: false });
        await ctx.addCookies([{ name: 'qa', value: sess.cookie.split('=')[1], domain: 'localhost', path: '/', httpOnly: true, sameSite: 'Strict' }]);
        await ctx.addInitScript((t) => localStorage.setItem('qa.theme', t), theme);
        const P = await ctx.newPage();
        for (const [name, url, auth, act] of SCREENS) {
          if (!auth) await ctx.clearCookies();
          else if (!(await ctx.cookies()).length) await ctx.addCookies([{ name: 'qa', value: sess.cookie.split('=')[1], domain: 'localhost', path: '/', httpOnly: true, sameSite: 'Strict' }]);
          if (act === 'menu' && w >= 760) continue;
          await P.goto(`http://localhost:${ADMIN_PORT}${url.replace('{acc}', acc).replace('{q}', q)}`);
          await P.waitForTimeout(1200);
          if (act === 'menu') await P.click('.qa-menu-btn').catch(() => {});
          else if (act) await P.getByRole('button', { name: act }).first().click().catch(() => {});
          if (act) await P.waitForTimeout(500);
          const m = JSON.parse(await P.evaluate(LAYOUT_JS));
          const bad = [];
          if (m.pageV || m.pageH) bad.push(`스크롤 ${m.pageV}/${m.pageH}`);
          if (m.scrollers.length) bad.push(`칸 스크롤 ${m.scrollers.join(',')}`);
          if (m.clip.length) bad.push(`넘침 ${m.clip.join(',')}`);
          if (m.small.length) bad.push(`작은 단추 ${m.small.join(',')}`);
          if (m.wrap.length) bad.push(`표 칸 줄바뀜 ${m.wrap.join(',')}`);
          n += 1;
          if (bad.length) fail += 1;
          const file = `${engName}-${sz}-${theme}-${name}.png`;
          if (engName === 'chromium' || sz === 'm360s') await P.screenshot({ path: path.join(SHOTS, file) });
          rows.push(`| ${engName} | ${sz} | ${theme} | ${name} | ${m.pageV}/${m.pageH} | ${m.scrollers.join(',') || '-'} | ${m.clip.join(',') || '-'} | ${m.small.join(',') || '-'} | ${m.wrap.join(',') || '-'} | ${bad.length ? '✗' : '통과'} | ${file} |`);
          if (act && act !== 'menu') await P.keyboard.press('Escape').catch(() => {});
        }
        await ctx.close();
      }
    }
    await browser.close();
  }
  for (const s of socks) s.close();
  await AS({ path: '/api/notice/off', method: 'POST', body: {} });
  rows.unshift(`R147 2부 관리 화면 — 칸 ${n} · 걸림 ${fail} · 가장 긴 상태(계정 200 · 닉네임 10칸 · 제보 500자 · 방 30 · 로그 300자) · 사진 docs/design/r147/admin/`, '');
  writeFileSync(path.join(OUT, 'admin-shots.md'), rows.join('\n') + '\n');
  console.log(rows[0]);
}

// ── 느리기(개발 DB · 읽기만)
async function partSpeed() {
  const rows = [];
  // 개발 DB 의 사본(quizweb_devspeed = quizweb_dev + 마이그레이션 0049 — 개발 DB 는 건드리지 않는다 · 시간만 잰다 · 사진 없음)
  await pgq('postgres', `DROP DATABASE IF EXISTS quizweb_devspeed WITH (FORCE)`);
  await pgq('postgres', `CREATE DATABASE quizweb_devspeed TEMPLATE quizweb_dev`);
  execFileSync(process.execPath, ['scripts/migrate.mjs'], { cwd: ROOT, env: { ...process.env, DATABASE_URL: `${BASEURL}/quizweb_devspeed` }, stdio: 'pipe' });
  const c = new pg.Client({ connectionString: `${BASEURL}/quizweb_devspeed` });
  await c.connect();
  try {
  await c.query('SET SESSION CHARACTERISTICS AS TRANSACTION READ ONLY');
  const { ACCOUNT_AGG } = await import('../admin/dist/routes/data.js');
  const time = async (name, sql, params = []) => {
    const t = [];
    for (let i = 0; i < 3; i += 1) {
      const s = Date.now();
      await c.query(sql, params);
      t.push(Date.now() - s);
    }
    rows.push([name, Math.min(...t), Math.max(...t)]);
  };
  var counts = (await c.query(`SELECT (SELECT count(*) FROM accounts)::int a, (SELECT count(*) FROM games)::int g, (SELECT count(*) FROM answer_events)::int e, (SELECT count(*) FROM game_questions)::int q`)).rows[0];
  await time('계정 목록 한 쪽(50줄 · 가입순)', `${ACCOUNT_AGG} SELECT * FROM x WHERE stat_exclude IS DISTINCT FROM 'bot' ORDER BY created_at DESC LIMIT 50`);
  await time('계정 목록 한 쪽(잔액순)', `${ACCOUNT_AGG} SELECT * FROM x ORDER BY balance DESC LIMIT 50`);
  await time('계정 한 사람(모아 묻기)', `${ACCOUNT_AGG} SELECT * FROM x WHERE id = (SELECT min(id) FROM accounts)`);
  await time('통계 90일 — 등급별 정답률', `SELECT gq.grade, count(*) FROM game_questions gq JOIN games g ON g.id = gq.game_id WHERE gq.started_at > now() - interval '90 days' AND EXISTS (SELECT 1 FROM game_players gp JOIN accounts a ON a.id = gp.account_id WHERE gp.game_id = g.id AND a.stat_exclude IS NULL) GROUP BY 1`);
  await time('통계 90일 — 날짜별 방문', `SELECT (e.at AT TIME ZONE 'Asia/Seoul')::date, count(DISTINCT e.account_id) FROM auth_events e JOIN accounts a ON a.id = e.account_id WHERE e.kind = 'login' AND e.at > now() - interval '90 days' AND a.stat_exclude IS NULL GROUP BY 1`);
  var plan = (await c.query(`EXPLAIN (ANALYZE, FORMAT TEXT) ${ACCOUNT_AGG} SELECT * FROM x ORDER BY created_at DESC LIMIT 50`)).rows.map((r) => r['QUERY PLAN']);
  } finally {
    await c.end();
    await pgq('postgres', `DROP DATABASE IF EXISTS quizweb_devspeed WITH (FORCE)`).catch(() => {});
  }
  // 화면 API 전체(시험 DB) — 통계 90일
  const s90 = JSON.parse((await AS({ path: '/api/stats?days=90' })).body);
  const al = JSON.parse((await AS({ path: '/api/accounts' })).body);
  const out = [`R147 2부 느리기 — 개발 DB 사본(quizweb_dev + 0049 · 계정 ${counts.a} · 판 ${counts.g} · 답 ${counts.e} · 문제 판 ${counts.q}) 읽기만 · 세 번 중 가장 빠름/느림(ms)`, '', '| 묻기 | 최소 | 최대 | 기준 |', '|---|---|---|---|', ...rows.map((r) => `| ${r[0]} | ${r[1]} | ${r[2]} | ${/통계/.test(r[0]) ? (r[2] < 3000 ? '3초 안 ○' : '✗') : r[2] < 300 ? '300ms 안 ○' : '✗'} |`), `| 화면 API 통계 90일(시험 DB · 묻기 9개 함께) | ${s90.ms} | | ${s90.ms < 3000 ? '○' : '✗'} |`, `| 화면 API 계정 한 쪽(시험 DB) | ${al.ms} | | ${al.ms < 300 ? '○' : '✗'} |`, '', '```', ...plan.slice(-6), '```'];
  writeFileSync(path.join(OUT, 'admin-speed.md'), out.join('\n') + '\n');
  console.log(out[0]);
}

const T0 = Date.now();
const step = (m) => console.log(`[admin-check] ${Math.round((Date.now() - T0) / 1000)}초 ${m}`);
try {
  step('DB');
  await setupDb();
  step('게임 서버');
  await startGame();
  step('관리 프로그램');
  await startAdmin();
  step('시작');
  if (PARTS.includes('sec')) await partSec();
  else {
    const { makeSetupToken } = await import('../admin/dist/auth.js');
    const tok = await makeSetupToken(adminMod.db);
    await A({ path: '/api/auth/setup', method: 'POST', headers: { origin: ORIGIN }, body: { token: tok, password: ADMIN_PW, password2: ADMIN_PW } });
  }
  if (!sess.cookie) await loginAdmin();
  if (PARTS.includes('num')) await partNum();
  if (PARTS.includes('game')) await partGame();
  if (PARTS.includes('shots')) await partShots();
  if (PARTS.includes('speed')) await partSpeed();
} catch (e) {
  console.error('[admin-check] ✘', e);
  process.exitCode = 1;
} finally {
  adminServer?.close();
  await adminMod?.db?.end().catch(() => {});
  game?.kill();
  try { writeFileSync(path.join(OUT, 'log', 'admin-game-server.log'), gameLog); } catch { /* 기록만 */ }
  await sleep(500);
  if (!args.includes('--keep')) await pgq('postgres', `DROP DATABASE IF EXISTS ${DBN} WITH (FORCE)`).catch(() => {});
}
