#!/usr/bin/env node
// =============================================================================
// ★★★ R147 2부 끝 점검 — 관리 페이지(admin.quizdojang.com) 시험 서버 · 시험 DB 에서
//   node scripts/admin-check.mjs [--part=sec,sec148,num,game,shots,push,speed,serve] [--keep] [--only=work,alerts] [--size=m360s,pc] [--engine=chromium]
//   ★ R148: shots = 운영판 전 화면 × 10크기 × 두 엔진(화면 스크롤 · 가로 스크롤 0 · 정렬 게이트 A · 대비) → tmp/r148/admin-shots.md · docs/design/r148/look/admin/(scripts/admin-check-r148.mjs)
//           sec148 = 새 API 보안 표(tmp/r148/admin-sec148.md) · push = 웹 푸시(가짜 푸시 서비스 · 암호 풀어 봄 · 410 정리 · 알림 판단) · serve = 서버만 띄워 둠(눈으로 볼 때)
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
const PARTS = (args.find((a) => a.startsWith('--part='))?.slice(7) ?? 'sec,sec148,num,game,shots,push,speed').split(',');
const OUT = process.env.ADMIN_CHECK_OUT ? path.resolve(process.env.ADMIN_CHECK_OUT) : path.join(ROOT, 'tmp', 'r148'); // R149: 판마다 표 폴더를 가를 수 있게
const SHOTS = process.env.ADMIN_CHECK_SHOTS ? path.resolve(process.env.ADMIN_CHECK_SHOTS) : path.join(ROOT, 'docs', 'design', 'r148', 'look', 'admin');
const R148 = await import('./admin-check-r148.mjs');
const PUSH_PORT = 4199;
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
    // ★★★ R172 — 낸 답이 붙은 제보(가장 긴 꼴 = 일곱 · 40자) · 힌트를 쓴 혼자 하기 문제(힌트가 가장 긴 카드 12장 · 빼는 계정 하나)
    if (q.rows[0]) await c.query(`INSERT INTO app_reports (account_id, kind, text, reasons, screen, device, question_id, submitted_answers) VALUES ($1, 'question', '', '{my_answer}', 'solo:play', '{}', $2, $3)`,
      [someone.rows[0].id, q.rows[0].id, JSON.stringify(['짧은 답', '정답인 줄 알고 끝까지 길게 적어 본 답이라 마흔 글자에 가까운 긴 글', '둘', '셋', '넷', '다섯', '직접 적은 답'].map((t, i) => ({ t, sent: i < 6 })))]);
    const hq = (await c.query(`SELECT id, general_hint_version v, left(md5(btrim(general_hint)), 12) h FROM questions WHERE is_active AND general_hint IS NOT NULL ORDER BY char_length(general_hint) DESC, id LIMIT 12`)).rows;
    for (const login of ['qa002', 'qa000']) {
      const run = (await c.query(`INSERT INTO solo_runs (account_id, ramp_version, is_bot, flags) SELECT id, 1, false, '{}' FROM accounts WHERE login_id = $1 RETURNING id`, [login])).rows[0].id;
      let k = 0;
      for (const [i, x] of hq.entries()) for (let j = 0; j <= i % 4; j += 1) {
        const [items, end] = [[['hint'], 'correct'], [['hint', 'initial'], 'timeout'], [['hint', 'initial'], 'correct'], [['hint', 'skip'], 'skip']][(i + j) % 4];
        await c.query(`INSERT INTO solo_answers (run_id, n, question_id, grade, text_hash, shown_at, limit_ms, correct, "end", items, hint_version, hint_hash) VALUES ($1, $2, $3, 1, 'x', now() - interval '1 hour', 20000, $4, $5, $6, $7, $8)`, [run, (k += 1), x.id, end === 'correct', end, items, x.v, x.h]);
      }
    }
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
let pushMod = null;
async function startAdmin() {
  const app = await import('../admin/dist/app.js');
  const { makeDb } = await import('../admin/dist/db.js');
  const { makeGame } = await import('../admin/dist/game.js');
  const cmds = await import('../admin/dist/commands.js');
  pushMod = await import('../admin/dist/push.js');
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
    planDir: dataDir, // ★ R175 — 새벽 예약 배포 상태(시험이 넣는 plan.json · last.json)
    cmdMode: 'fake',
    desktopMac: '74:56:3c:ca:6c:7e',
    webDir: process.env.ADMIN_WEB_DIR ? path.resolve(process.env.ADMIN_WEB_DIR) : path.join(ROOT, 'admin', 'dist', 'web'), // R149: 고치기 전 화면 빌드로 돌릴 때
    failDelayMs: 0,
    // R148 — 시험용 VAPID 열쇠(매번 새로) · 가짜 푸시 서비스(127.0.0.1:4199 · http) · 알림 판단은 시험이 직접 부른다
    ...(() => {
      const k = pushMod.makeVapidKeys();
      return { vapidPublic: k.publicKey, vapidPrivate: k.privateKey, vapidSubject: 'mailto:test@example.invalid' };
    })(),
    pushTestHosts: [`127.0.0.1:${PUSH_PORT}`],
    alertEveryMs: 0,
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

// ★ R149 E-3 — 판정 null = "기록만"(못 재는 것 · 통과로 세지 않고 따로 센다)
const table = (rows) => ['| # | 요청 | 기대 | 실제 | 판정 |', '|---|---|---|---|---|', ...rows.map((r, i) => `| ${i + 1} | ${r[0]} | ${r[1]} | ${r[2]} | ${r[3] === null ? '기록만' : r[3] ? '통과' : '✗'} |`)];
const tally = (rows) => { const m = rows.filter((x) => x[3] !== null); const k = rows.length - m.length; return `${m.filter((x) => x[3]).length}/${m.length} 통과${k ? ` · 기록만 ${k}(통과로 세지 않음)` : ''}`; };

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
  // ★★★ R172 — 약한 힌트: npm run hint:weak ↔ 통계 화면 API(같은 카드 · 같은 네 수) · bot 딱지(qa000)의 줄은 빠진다
  run('hint-weak-report.mjs', ['--limit', '50']);
  const hw = JSON.parse(readFileSync(path.join(ROOT, 'tmp', 'hint-weak-solo.json'), 'utf8'));
  const hs = JSON.parse((await AS({ path: '/api/stats/hints?src=solo&min=1&days=365' })).body);
  const hk = (l) => l.map((x) => [x.id, x.seen, x.direct, x.initial, x.miss].join()).join(' ');
  const hn = (await pgq(DBN, `SELECT count(*)::int n FROM solo_answers sa JOIN solo_runs sr ON sr.id = sa.run_id JOIN accounts a ON a.id = sr.account_id WHERE a.login_id = 'qa002'`)).rows[0].n;
  rows.push(['약한 힌트(카드 · 네 수)', `hint-weak ${hw.cards.length}장 · 본 ${hw.cards.reduce((a, x) => a + x.seen, 0)}`, `${hs.cards.length}장 · 넣은 줄 ${hn}`, hk(hw.cards) === hk(hs.cards) && hs.cards.length >= 12 && hs.versions.reduce((a, x) => a + x.seen, 0) >= hn]);
  const hr = JSON.parse((await AS({ path: '/api/stats/hints?src=room&min=1&days=365' })).body);
  rows.push(['약한 힌트(같이 하기 응답)', '-', `카드 ${hr.cards?.length} · 판 ${hr.versions?.length}`, Array.isArray(hr.cards) && Array.isArray(hr.versions)]);
  const ra = apiRep.rows.find((x) => x.submitted_answers?.length === 7);
  rows.push(['제보에 낸 답', rep.includes('짧은 답') ? '표에 있음' : '없음', ra ? `${ra.submitted_answers.length}개` : '없음', !!ra && rep.includes('직접 적은 답 (직접 적음)')]);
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

async function partSec148() {
  // ★ R148 1부 끝 점검 — 새 API 보안 표(R147 2부 sec 에 더함): 세션 · Origin · CSRF · 고정 이름 밖 거절 · 보고 이름 · 머리글 · 크기 한도 · 글로만(HTML 아님)
  //   (로그인 없이 401 은 sec 의 "코드의 길 표 전부"가 새 길까지 덮는다 · 푸시 구독 주소 검증은 push 표 5~11)
  const rows = [];
  const add = (req, want, got, ok) => rows.push([req, want, String(got).replace(/\|/g, '/').replace(/\n/g, ' ').slice(0, 160), ok]);
  const dir = adminMod.cfg.dataDir;
  R148.fakeDesk(ROOT, dir, 'long');
  writeFileSync(path.join(dir, 'desktop-jobs.json'), '[]');
  // ① 바꾸는 새 길 — CSRF 없음 · 다른 Origin · Origin 없음 → 403
  const posts = [
    ['/api/alerts/read', {}],
    ['/api/push/subscribe', { subscription: {}, device: 'x' }],
    ['/api/push/unsubscribe', { id: '1' }],
    ['/api/push/settings', { settings: {} }],
    ['/api/push/test', {}],
    ['/api/desktop/job', { name: 'open Verify' }],
  ];
  for (const [p, body] of posts) {
    const a = await A({ path: p, method: 'POST', headers: { cookie: sess.cookie, origin: ORIGIN }, body });
    const b = await A({ path: p, method: 'POST', headers: { cookie: sess.cookie, origin: 'https://evil.example', 'x-csrf': sess.csrf }, body });
    const c2 = await A({ path: p, method: 'POST', headers: { cookie: sess.cookie, 'x-csrf': sess.csrf }, body });
    add(`POST ${p} — CSRF 없음 · 다른 Origin · Origin 없음`, '403 · 403 · 403', `${a.status} · ${b.status} · ${c2.status}`, a.status === 403 && b.status === 403 && c2.status === 403);
  }
  // ② 읽는 새 길 — 세션 있으면 200 · no-store · nosniff · JSON
  for (const p of ['/api/shell', '/api/work', '/api/alerts', '/api/push', '/api/work/todo']) {
    const r = await AS({ path: p });
    const h = r.headers;
    const ok = r.status === 200 && /no-store/.test(h['cache-control'] ?? '') && h['x-content-type-options'] === 'nosniff' && /application\/json/.test(h['content-type'] ?? '');
    add(`GET ${p}(세션)`, '200 · no-store · nosniff · JSON', `${r.status} · ${h['cache-control']} · ${h['x-content-type-options']} · ${String(h['content-type']).split(';')[0]}`, ok);
  }
  // ③ 데스크탑 할 일 — 고정 이름만(비슷한 글자 · 셸 글자 · 대소문자 · 줄 바꿈 · 시험 창 이름 거절)
  const bad = ['open Probe', 'open design', 'open Design ', ' open Design', 'open Design\n', 'open Design; shutdown', 'open Design && calc', 'close Main resume', 'open Gpt', 'open Design resume', 'shutdown -s', 'restart now', '', 'OPEN Main'];
  const passed = [];
  for (const name of bad) {
    const r = await AS({ path: '/api/desktop/job', method: 'POST', body: { name } });
    if (r.status !== 400) passed.push(`${JSON.stringify(name)}=${r.status}`);
  }
  add(`할 일 이름 — 고정 목록 밖 ${bad.length}가지(비슷한 글자 · 셸 글자 · 대소문자 · 시험 창 · 설계 이어 하기)`, `전부 400`, passed.length ? passed.join(', ') : `${bad.length}/${bad.length} 400`, !passed.length);
  const jobsNow = () => JSON.parse(readFileSync(path.join(dir, 'desktop-jobs.json'), 'utf8'));
  add('거절한 이름은 줄에 들어가지 않음', '할 일 0', jobsNow().length, jobsNow().length === 0);
  // 가짜 상태(long) = 네 창 다 떠 있음 → 띄우기는 "이미 떠 있음" · 닫기는 "닫기"를 쳐야 · 끄기는 "끄기"를 쳐야
  let r = await AS({ path: '/api/desktop/job', method: 'POST', body: { name: 'open Design' } });
  add('open Design — 설계 창이 떠 있음', '400 이미 떠 있음', `${r.status} ${JSON.parse(r.body).error ?? ''}`, r.status === 400);
  r = await AS({ path: '/api/desktop/job', method: 'POST', body: { name: 'close Design' } });
  add('close Design — 확인 글 없음', '400', `${r.status} ${JSON.parse(r.body).error ?? ''}`, r.status === 400);
  r = await AS({ path: '/api/desktop/job', method: 'POST', body: { name: 'close Design', confirmText: '닫 기' } });
  add('close Design — 확인 글 틀림("닫 기")', '400', r.status, r.status === 400);
  r = await AS({ path: '/api/desktop/job', method: 'POST', body: { name: 'shutdown', confirmText: '닫기' } });
  add('shutdown — 확인 글이 다른 단추 것("닫기")', '400', r.status, r.status === 400);
  r = await AS({ path: '/api/desktop/job', method: 'POST', body: { name: 'close Design', confirmText: '닫기' } });
  add('close Design — "닫기"를 침', '200 · 줄에 1', `${r.status} · ${jobsNow().length}`, r.status === 200 && jobsNow().length === 1);
  // 데스크탑 소식이 10분 전(꺼짐) — 옛 상태에 창이 떠 있다고 남아 있어도 띄우기는 받는다(일꾼이 띄우기 전에 다시 센다)
  R148.fakeDesk(ROOT, dir, 'off');
  r = await AS({ path: '/api/desktop/job', method: 'POST', body: { name: 'open Main resume' } });
  const r2 = await AS({ path: '/api/desktop/job', method: 'POST', body: { name: 'open Main' } });
  add('데스크탑 꺼짐(소식 10분 전) — open Main resume → 곧이어 open Main', '200 · 400(이미 보냄 — 두 번 띄우지 않음)', `${r.status} · ${r2.status}`, r.status === 200 && r2.status === 400);
  const audit = (await adminMod.db.query(`SELECT action, target FROM admin_audit WHERE action = '데스크탑 일' ORDER BY id DESC LIMIT 5`)).rows.map((x) => x.target);
  add('넣은 일은 운영 기록에', 'close Design · open Main resume', audit.join(', '), audit.includes('close Design') && audit.includes('open Main resume'));
  writeFileSync(path.join(dir, 'desktop-jobs.json'), '[]');
  R148.fakeDesk(ROOT, dir, 'long');
  // ④ 보고 이름 — 경로 · 객체 속성 이름 거절 · 본문은 JSON 글(HTML 아님)
  const names = ['..%2F..%2Fetc%2Fpasswd', '%2e%2e', '__proto__', 'constructor', 'R1%2F..%2F..', 'R147%00', 'X147'];
  const leak = [];
  for (const n of names) {
    const x = await AS({ path: `/api/work/report/${n}` });
    if (x.status !== 404) leak.push(`${n}=${x.status}`);
  }
  add(`보고 이름 — 경로 · 속성 이름 ${names.length}가지`, '전부 404', leak.length ? leak.join(', ') : `${names.length}/${names.length} 404`, !leak.length);
  const rep = Object.keys(JSON.parse(readFileSync(path.join(dir, 'desktop-bodies.json'), 'utf8')).reports).find((k) => k !== 'R147'); // R147 = 가장 긴 본문(스크립트 없음)
  r = await AS({ path: `/api/work/report/${encodeURIComponent(rep)}` });
  const body = r.status === 200 ? JSON.parse(r.body).text : '';
  add(`보고 본문(${rep}) — <script> 든 본문`, '200 · JSON 글 그대로(화면은 글로만 — shots 의 "스크립트 실행됨" 0)', `${r.status} · ${String(r.headers['content-type']).split(';')[0]} · script 글 ${/<script>/.test(body) ? '있음(글)' : '없음'}`, r.status === 200 && /application\/json/.test(r.headers['content-type'] ?? '') && /<script>/.test(body));
  // ⑤ 알림 읽음 — id 꼴 거름(SQL 글 · 너무 많음)
  //   ★ R149 E-3 — "200개까지만"을 실제로 잰다: 안 읽은 시험 알림 250개를 넣고 그 id 250개(+ SQL 글 둘)를 보냄 → 읽음 처리 = 200 · 남은 안 읽음 = 50
  await pgq(DBN, `DELETE FROM admin_alerts WHERE key LIKE 'r149cap:%'`); // 관리 역할은 넣기 · 지우기 권한이 없다 → 주인 연결로
  const capIds = (await pgq(DBN, `INSERT INTO admin_alerts (kind, key, text) SELECT 'test', 'r149cap:' || g, '상한 시험 ' || g FROM generate_series(1, 250) g RETURNING id`)).rows.map((x) => String(x.id));
  r = await AS({ path: '/api/alerts/read', method: 'POST', body: { ids: ["1; DROP TABLE admin_alerts", "1' OR '1'='1", ...capIds] } });
  const still = (await adminMod.db.query(`SELECT to_regclass('admin_alerts') IS NOT NULL AS t`)).rows[0].t;
  const capN = r.status === 200 ? JSON.parse(r.body).n : null;
  const capLeft = (await pgq(DBN, `SELECT count(*)::int n FROM admin_alerts WHERE key LIKE 'r149cap:%' AND read_at IS NULL`)).rows[0].n;
  await pgq(DBN, `DELETE FROM admin_alerts WHERE key LIKE 'r149cap:%'`); // 관리 역할은 넣기 · 지우기 권한이 없다 → 주인 연결로
  add('POST /api/alerts/read — SQL 글 2 + 안 읽은 알림 id 250개', '200 · 표 그대로 · 읽음 200 · 남은 안 읽음 50', `${r.status} · 표 ${still ? '있음' : '없음'} · 읽음 ${capN} · 남음 ${capLeft}`, r.status === 200 && still && capN === 200 && capLeft === 50);
  // ⑥ 일꾼 받는 쪽(서버 PC 의 강제 명령) — 크기 · 꼴
  const { receive } = await import('../admin/dist/agentRecv.js');
  const tmpD = path.join(OUT, 'sec148-recv');
  rmSync(tmpD, { recursive: true, force: true });
  mkdirSync(tmpD, { recursive: true });
  const big = receive(tmpD, 'x'.repeat(6 * 1024 * 1024 + 1)).problem;
  const arr = receive(tmpD, '[]').problem;
  const bom = receive(tmpD, '﻿{"status":{}}').problem;
  add('일꾼 받는 쪽 — 6MB 넘음 · 배열 · 앞 BOM', '거절 · 거절 · 받음', `${big ? '거절' : '받음'} · ${arr ? '거절' : '받음'} · ${bom ? '거절' : '받음'}`, !!big && !!arr && !bom);
  // ⑦ 서비스 워커 · manifest — 캐시 없음
  const sw = await A({ path: '/sw.js' });
  const mf = await A({ path: '/manifest.webmanifest' });
  add('/sw.js · /manifest.webmanifest', '200 · no-store · fetch 처리기 없음', `${sw.status} ${sw.headers['cache-control']} · ${mf.status} · fetch ${/addEventListener\('fetch'/.test(sw.body) ? '있음' : '없음'}`, sw.status === 200 && /no-store/.test(sw.headers['cache-control'] ?? '') && mf.status === 200 && !/addEventListener\('fetch'/.test(sw.body));
  const out = [`R148 새 API 보안 표 — ${tally(rows)} · 시험 서버(관리 ${ADMIN_PORT}) · 시험 DB ${DBN}`, '', ...table(rows)];
  writeFileSync(path.join(OUT, 'admin-sec148.md'), out.join('\n') + '\n');
  console.log(out[0]);
}
async function partPush() {
  // ★ R148 1부 D — 웹 푸시: 가짜 푸시 서비스(127.0.0.1:4199 · http) 가 받은 것을 받는 쪽 열쇠로 풀어 본다 · 410 = 죽은 구독 정리 · 알림 판단 → 보내기
  const crypto = await import('node:crypto');
  const { decryptForTest } = await import('./admin-check-r148.mjs');
  const got = [];
  const subsKeys = new Map();
  const srv = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const body = Buffer.concat(chunks);
      const k = subsKeys.get(req.url);
      let text = null;
      let vapidOk = false;
      try {
        const m = /^vapid t=([^,]+), k=(.+)$/.exec(String(req.headers.authorization));
        const [hd, bd, sg] = m[1].split('.');
        const pub = Buffer.from(m[2], 'base64url');
        const key = crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: pub.subarray(1, 33).toString('base64url'), y: pub.subarray(33).toString('base64url') }, format: 'jwk' });
        vapidOk = crypto.verify('sha256', Buffer.from(`${hd}.${bd}`), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(sg, 'base64url')) && m[2] === adminMod.cfg.vapidPublic;
        if (k) text = decryptForTest(body, k.ecdh, k.auth).toString('utf8');
      } catch (e) {
        text = `풀기 실패 ${e.message}`;
      }
      got.push({ url: req.url, enc: req.headers['content-encoding'], ttl: req.headers.ttl, vapidOk, text });
      res.statusCode = req.url.startsWith('/gone') ? 410 : 201;
      res.end();
    });
  });
  await new Promise((r) => srv.listen(PUSH_PORT, '127.0.0.1', r));
  try {
    await partPushBody(srv, got, subsKeys, crypto);
  } finally {
    srv.close();
    srv.closeAllConnections?.();
  }
}
async function partPushBody(srv, got, subsKeys, crypto) {
  const rows = [];
  try {
    await partPushRows(rows, got, subsKeys, crypto);
  } finally {
    const out = [`R148 웹 푸시 · 알림 — ${tally(rows)}`, '', ...table(rows)];
    writeFileSync(path.join(OUT, 'admin-push.md'), out.join('\n') + '\n');
    console.log(out[0]);
  }
}
async function partPushRows(rows, got, subsKeys, crypto) {
  const add = (req, want, gotv, ok) => {
    rows.push([req, want, String(gotv).replace(/\|/g, '/').slice(0, 160), ok]);
    console.log('[push]', ok === null ? '·' : ok ? '○' : '✗', req, '·', String(gotv).slice(0, 100));
  };
  const mk = (p) => {
    const e = crypto.createECDH('prime256v1');
    e.generateKeys();
    const auth = crypto.randomBytes(16);
    subsKeys.set(p, { ecdh: e, auth });
    return { endpoint: `http://127.0.0.1:${PUSH_PORT}${p}`, keys: { p256dh: e.getPublicKey().toString('base64url'), auth: auth.toString('base64url') } };
  };
  await adminMod.db.query(`DELETE FROM admin_push_subs`);
  let r = await AS({ path: '/api/push', method: 'GET' });
  add('GET /api/push', '200 · 공개 열쇠', `${r.status} ${JSON.parse(r.body).publicKey?.slice(0, 12)}…`, r.status === 200 && JSON.parse(r.body).publicKey === adminMod.cfg.vapidPublic);
  r = await A({ path: '/api/push/subscribe', method: 'POST', headers: { origin: ORIGIN }, body: { subscription: mk('/s/1'), device: 'x' } });
  add('구독 — 세션 없이', '401', r.status, r.status === 401);
  r = await A({ path: '/api/push/subscribe', method: 'POST', headers: { cookie: sess.cookie, origin: ORIGIN }, body: { subscription: mk('/s/1'), device: 'x' } });
  add('구독 — CSRF 없음', '403', r.status, r.status === 403);
  r = await A({ path: '/api/push/subscribe', method: 'POST', headers: { cookie: sess.cookie, origin: 'https://evil.example', 'x-csrf': sess.csrf }, body: { subscription: mk('/s/1'), device: 'x' } });
  add('구독 — 다른 Origin', '403', r.status, r.status === 403);
  for (const [ep, why] of [['https://evil.example/fcm.googleapis.com/x', '모르는 호스트'], ['http://fcm.googleapis.com/x', 'http'], ['https://fcm.googleapis.com:8443/x', '다른 포트'], ['https://127.0.0.1/x', '루프백(SSRF)'], ['https://user:pw@fcm.googleapis.com/x', '사용자 정보'], ['javascript:alert(1)', '꼴 틀림']]) {
    r = await AS({ path: '/api/push/subscribe', method: 'POST', body: { subscription: { ...mk('/s/9'), endpoint: ep }, device: 'x' } });
    add(`구독 주소 ${why}`, '400', `${r.status} ${JSON.parse(r.body).error ?? ''}`, r.status === 400);
  }
  r = await AS({ path: '/api/push/subscribe', method: 'POST', body: { subscription: { ...mk('/s/9'), keys: { p256dh: 'AAAA', auth: 'BBBB' } }, device: 'x' } });
  add('구독 열쇠 틀림', '400', r.status, r.status === 400);
  r = await AS({ path: '/api/push/subscribe', method: 'POST', body: { subscription: mk('/s/1'), device: '시험 폰 <script>' } });
  add('구독 — 알려진 서비스(시험 호스트)', '200 · 기기 이름의 < > 지움', `${r.status} ${(await adminMod.db.query(`SELECT device FROM admin_push_subs`)).rows.map((x) => x.device).join(',')}`, r.status === 200);
  r = await AS({ path: '/api/push/subscribe', method: 'POST', body: { subscription: mk('/gone/2'), device: '죽은 기기' } });
  add('구독 — 죽을 기기', '200', r.status, r.status === 200);
  got.length = 0;
  r = await AS({ path: '/api/push/test', method: 'POST', body: {} });
  const tj = JSON.parse(r.body);
  await sleep(300);
  const one = got.find((g) => g.url === '/s/1');
  add('시험 알림 보내기', '보낸 기기 1 · 죽은 구독 지움 1', `${r.status} pushed ${tj.pushed} removed ${tj.removed}`, r.status === 200 && tj.pushed === 1 && tj.removed === 1);
  add('받은 쪽 — 암호 aes128gcm · TTL · VAPID 서명', 'aes128gcm · 86400 · 맞음', `${one?.enc} · ${one?.ttl} · ${one?.vapidOk}`, one?.enc === 'aes128gcm' && one?.ttl === '86400' && one?.vapidOk === true);
  add('받은 쪽 — 받는 쪽 열쇠로 풀면', 'JSON(제목 · 글 · 주소)', one?.text, !!one?.text && JSON.parse(one.text).body === '시험 알림 — 이 기기로 잘 와요' && JSON.parse(one.text).url === '/alerts');
  const left = (await adminMod.db.query(`SELECT device FROM admin_push_subs ORDER BY id`)).rows.map((x) => x.device);
  add('410 받은 구독', '목록에서 지워짐', left.join(','), left.length === 1);
  // 알림 판단 → 보내기(관리 프로그램 30초 고리와 같은 함수)
  const { detect, deliver } = await import('../admin/dist/alerts.js');
  const vapid = { publicKey: adminMod.cfg.vapidPublic, privateKey: adminMod.cfg.vapidPrivate, subject: adminMod.cfg.vapidSubject };
  const now = new Date();
  const kstS = (d) => new Date(d.getTime() + 9 * 3600_000).toISOString().slice(0, 19);
  const W = (alive) => [{ name: 'Main', alive, since: new Date(now - 3600_000).toISOString() }, { name: 'Gen', alive: true, since: new Date(now - 3600_000).toISOString() }];
  const base = detect(null, { now, desk: { at: now.toISOString(), data: { windows: W(true), events: [] }, work: null }, healthy: true }).next;
  const t1 = new Date(now.getTime() + 30_000);
  const evEnd = `${kstS(new Date(now.getTime() + 10_000))} [Main] 멈춤 · 커밋 abc R148 · 안 올린 커밋 0 · 커밋 안 한 파일 0 · 마지막 말: R148 1부 끝 — abc1234`;
  const d1 = detect(base, { now: t1, desk: { at: t1.toISOString(), data: { windows: W(true), events: [evEnd] }, work: null }, healthy: true });
  got.length = 0;
  let x = await deliver(adminMod.db, vapid, d1.alerts);
  await sleep(200);
  add('판 끝 → 알림', '저장 1 · 기기 1 · 글 "MAIN — R148 1부 끝"', `${d1.alerts.map((a) => a.text).join(',')} · 저장 ${x.saved} · 기기 ${x.pushed} · ${got[0] ? JSON.parse(got[0].text).body : '-'}`, x.saved === 1 && x.pushed === 1 && got[0] && JSON.parse(got[0].text).body === 'MAIN — R148 1부 끝');
  x = await deliver(adminMod.db, vapid, d1.alerts);
  add('같은 판 끝 다시', '저장 0(한 번만)', `저장 ${x.saved}`, x.saved === 0);
  const t2 = new Date(t1.getTime() + 30_000);
  const d2 = detect(d1.next, { now: t2, desk: { at: t2.toISOString(), data: { windows: [W(true)[0], { name: 'Gen', alive: false, since: W(true)[1].since }], events: [evEnd] }, work: null }, healthy: true });
  add('창 꺼짐(끝 아님)', 'gone 하나', d2.alerts.map((a) => `${a.kind}:${a.text}`).join(','), d2.alerts.length === 1 && d2.alerts[0].kind === 'gone');
  await AS({ path: '/api/push/settings', method: 'POST', body: { settings: { kinds: { end: true, gone: false, limit: true, silent: true, server: true }, quiet: { on: false, from: '00:00', to: '07:00' } } } });
  got.length = 0;
  x = await deliver(adminMod.db, vapid, d2.alerts);
  add('창 꺼짐 알림을 끈 뒤', '저장 1 · 기기 0', `저장 ${x.saved} · 기기 ${x.pushed}`, x.saved === 1 && x.pushed === 0);
  const hh = (d) => new Date(d.getTime() + 9 * 3600_000).toISOString().slice(11, 16);
  await AS({ path: '/api/push/settings', method: 'POST', body: { settings: { kinds: { end: true, gone: true, limit: true, silent: true, server: true }, quiet: { on: true, from: hh(new Date(now - 3600_000)), to: hh(new Date(now.getTime() + 3600_000)) } } } });
  x = await deliver(adminMod.db, vapid, [{ kind: 'server', key: `server:${Date.now()}`, text: '게임 서버가 응답하지 않아요', url: '/ops/server' }]);
  add('조용한 시간', '저장 1 · 기기 0', `저장 ${x.saved} · 기기 ${x.pushed}`, x.saved === 1 && x.pushed === 0);
  await AS({ path: '/api/push/settings', method: 'POST', body: { settings: { kinds: { end: true, gone: true, limit: true, silent: true, server: true }, quiet: { on: false, from: '00:00', to: '07:00' } } } });
  r = await AS({ path: '/api/push/settings', method: 'POST', body: { settings: { kinds: {}, quiet: { on: true, from: '25:00', to: '1' } } } });
  add('설정 꼴 틀림', '400', r.status, r.status === 400);
  r = await AS({ path: '/api/alerts', method: 'GET' });
  const al = JSON.parse(r.body).rows;
  add('알림 목록', '판 끝 · 창 꺼짐 · 서버 · 시험 있음 · 안 읽음', al.map((a) => a.kind).join(','), ['end', 'gone', 'server', 'test'].every((k) => al.some((a) => a.kind === k)));
  r = await AS({ path: '/api/alerts/read', method: 'POST', body: {} });
  r = await AS({ path: '/api/shell', method: 'GET' });
  add('모두 읽음 → 요약 띠 알림 수', '0', JSON.parse(r.body).strip.unread, JSON.parse(r.body).strip.unread === 0);
  const sub1 = (await adminMod.db.query(`SELECT id::text FROM admin_push_subs`)).rows[0]?.id;
  r = await AS({ path: '/api/push/unsubscribe', method: 'POST', body: { id: sub1 } });
  add('기기별 끄기', '200 · 남은 구독 0', `${r.status} · ${(await adminMod.db.query(`SELECT count(*)::int n FROM admin_push_subs`)).rows[0].n}`, r.status === 200);
  const audit = (await adminMod.db.query(`SELECT action FROM admin_audit WHERE action LIKE '알림%' ORDER BY id`)).rows.map((x2) => x2.action);
  add('운영 기록', '알림 켜기 · 시험 · 설정 · 끄기', [...new Set(audit)].join(','), ['알림 켜기', '알림 시험', '알림 설정', '알림 끄기'].every((k) => audit.includes(k)));
  // ── 두 엔진 — 브라우저에서 서비스 워커 · 구독 · 알림 보이기 · 누르기
  const { chromium, webkit } = await import('playwright');
  for (const [en, eng] of [['chromium', chromium], ['webkit', webkit]]) {
    // 크롬 엔진은 새 헤드리스(--headless=new) — 옛 헤드리스는 알림 권한을 늘 거절해 서비스 워커가 알림을 못 띄운다
    const b = await eng.launch(en === 'chromium' ? { headless: false, args: ['--headless=new'] } : { headless: true }).catch((e) => ({ err: e }));
    if (b.err) {
      add(`${en} 띄우기`, '뜸', b.err.message, false);
      continue;
    }
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    if (en === 'chromium') await ctx.grantPermissions(['notifications'], { origin: `http://localhost:${ADMIN_PORT}` }).catch(() => {});
    await ctx.addCookies([{ name: 'qa', value: sess.cookie.split('=')[1], domain: 'localhost', path: '/', httpOnly: true, sameSite: 'Strict' }]);
    const P = await ctx.newPage();
    try {
    await P.goto(`http://localhost:${ADMIN_PORT}/alerts`);
    await P.waitForTimeout(1500);
    const info = await P.evaluate(async () => {
      // WebKit 은 서비스 워커 물음에서 화면이 죽은 적이 있다 — 3초 안에 답이 없으면 그대로 넘어간다
      const reg = await Promise.race([navigator.serviceWorker?.getRegistration('/'), new Promise((r) => setTimeout(() => r(null), 3000))]);
      return { sw: !!reg, swUrl: reg?.active?.scriptURL ?? reg?.installing?.scriptURL ?? null, push: 'PushManager' in window, secure: window.isSecureContext, ctrlFetch: false };
    });
    add(`${en} 서비스 워커`, '/sw.js 등록', JSON.stringify(info), info.sw && /\/sw\.js$/.test(info.swUrl ?? ''));
    // 서비스 워커가 화면을 캐시하지 않는가(fetch 처리기 없음 · 응답 no-store)
    const swText = await (await fetch(`http://127.0.0.1:${ADMIN_PORT}/sw.js`, { headers: { host: `localhost:${ADMIN_PORT}` } })).text().catch(() => '');
    add(`${en} 서비스 워커 = 알림만`, 'fetch 처리기 없음', /addEventListener\('fetch'/.test(swText) ? 'fetch 있음' : 'fetch 없음', !/addEventListener\('fetch'/.test(swText));
    if (en === 'chromium') {
      // 진짜 구독은 크롬 푸시 서비스(FCM)에 닿아야 한다 — 시험 브라우저(Chromium)는 그 열쇠가 없어 실패할 수 있다 → 결과 그대로 적고, 보이기 · 누르기는 CDP 로 서비스 워커에 직접 넣어 본다
      await P.click('[data-qa-push-on]').catch(() => {});
      await P.waitForTimeout(2500);
      const res = await P.locator('[data-qa-result]').textContent({ timeout: 5000 }).catch(() => '(결과 줄 없음 — 구독이 끝나지 않음)');
      add('chromium [알림 켜기] — 진짜 푸시 서비스 구독', '(기록만 — 실기기에서 찬종)', res, null);
      const cdp = await ctx.newCDPSession(P);
      await cdp.send('ServiceWorker.enable');
      const regs = [];
      cdp.on('ServiceWorker.workerRegistrationUpdated', (e) => regs.push(...e.registrations));
      await P.waitForTimeout(500);
      const reg = regs.find((x3) => /localhost/.test(x3.scopeURL));
      if (reg) {
        await cdp.send('ServiceWorker.deliverPushMessage', { origin: `http://localhost:${ADMIN_PORT}`, registrationId: reg.registrationId, data: JSON.stringify({ title: '퀴즈도장 관리', body: 'MAIN — R148 1부 끝', url: '/?w=Main', tag: 'end:R148 1부' }) });
        await P.waitForTimeout(800);
        const ns = await P.evaluate(async () => (await (await navigator.serviceWorker.getRegistration('/')).getNotifications()).map((n) => ({ t: n.title, b: n.body, u: n.data?.url })));
        add('chromium 푸시 받음 → 알림 보임', '"MAIN — R148 1부 끝" · 주소 /?w=Main', JSON.stringify(ns), ns.some((n) => n.b === 'MAIN — R148 1부 끝' && n.u === '/?w=Main'));
        await cdp.send('ServiceWorker.deliverPushMessage', { origin: `http://localhost:${ADMIN_PORT}`, registrationId: reg.registrationId, data: JSON.stringify({ title: 'x', body: 'y', url: 'javascript:alert(1)' }) });
        await P.waitForTimeout(600);
        const ns2 = await P.evaluate(async () => (await (await navigator.serviceWorker.getRegistration('/')).getNotifications()).map((n) => n.data?.url));
        add('chromium 이상한 주소 알림', '주소는 / 로', JSON.stringify(ns2), ns2.includes('/') && !ns2.some((u) => /javascript/.test(u)));
        // 누르기 — 열린 화면에 주소를 보내 그 화면으로(서비스 워커 notificationclick 의 길과 같은 메시지)
        await P.evaluate(() => navigator.serviceWorker.controller?.postMessage?.(null));
        await P.evaluate(() => window.dispatchEvent(new MessageEvent('message')));
        await P.evaluate(() => navigator.serviceWorker.dispatchEvent(new MessageEvent('message', { data: { type: 'qa:open', url: '/?w=Main' } })));
        await P.waitForTimeout(800);
        const at = await P.evaluate(() => ({ path: location.pathname + location.search, sheet: !!document.querySelector('[data-qa-windetail="Main"], [data-qa-wsheet="Main"]') }));
        add('chromium 알림 누름 → 그 줄이 있는 화면', '주소 /?w=Main 그리고 MAIN 줄 펼침(창 열림) — 둘 다', JSON.stringify(at), at.path === '/?w=Main' && at.sheet); // R149 E-3: 합격 조건에 펼침까지
      } else add('chromium 서비스 워커 CDP', '등록 보임', '못 찾음', false);
    } else {
      add(`${en} 푸시`, '(기록만 — Playwright WebKit 은 웹 푸시가 없다 · 아이폰은 홈 화면 추가 뒤 실기기)', `PushManager ${info.push}`, null);
    }
    } catch (e) {
      add(`${en} 브라우저 단계`, '끝까지', `멈춤: ${String(e.message).split('\n')[0].slice(0, 120)}`, false); // R148 이어 하기: 예전엔 webkit 이면 통과로 적었다(거짓 통과) — 멈추면 걸림
    }
    await b.close().catch(() => {});
  }
  const out = [`R148 웹 푸시 · 알림 — ${tally(rows)}`, '', ...table(rows)];
  writeFileSync(path.join(OUT, 'admin-push.md'), out.join('\n') + '\n');
  console.log(out[0]);
}

// 방 30개(가장 긴 상태) — 시험 계정 봇(R148 shots · serve)
async function roomsFor148() {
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
  return socks;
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
  if (PARTS.includes('shots')) {
    await AS({ path: '/api/notice', method: 'POST', body: { text: '10분 뒤 서버 점검으로 잠깐 끊겨요(시험 공지 가장 긴 글은 팔십 자까지 들어가요)', minutes: 30 } });
    await adminMod.db.query(`INSERT INTO admin_alerts (kind, key, text, url, pushed, read_at) VALUES ('end','t:1','MAIN — R148 1부 끝','/?w=Main',2,NULL),('gone','t:2','GEN 창이 꺼졌어요 — 끝나지 않은 채로','/?w=Gen',1,NULL),('limit','t:3','VERIFY — 사용량 한도에 걸렸어요','/?w=Verify',0,now()),('server','t:4','게임 서버가 응답하지 않아요','/ops/server',1,now()) ON CONFLICT DO NOTHING`);
    const socks = await roomsFor148();
    const acc = (await pgq(DBN, `SELECT id::text FROM accounts WHERE login_id = 'qa007'`)).rows[0].id;
    const q = (await pgq(DBN, `SELECT q.id::text FROM questions q WHERE q.status = 'approved' AND q.is_active ORDER BY length(q.question_text) DESC LIMIT 1`)).rows[0]?.id ?? '1';
    await R148.shots148({ ROOT, dataDir: adminMod.cfg.dataDir, OUT, SHOTS, ADMIN_PORT, cookie: sess.cookie.split('=')[1], acc, q, args });
    for (const so of socks) so.close();
    await AS({ path: '/api/notice/off', method: 'POST', body: {} });
  }
  if (PARTS.includes('sec148')) await partSec148();
  if (PARTS.includes('push')) await partPush();
  if (PARTS.includes('speed')) await partSpeed();
  if (PARTS.includes('serve')) {
    R148.fakeDesk(ROOT, adminMod.cfg.dataDir, args.find((a) => a.startsWith('--desk='))?.slice(7) ?? 'long');
    const socks = await roomsFor148();
    console.log(`[admin-check] serve — http://localhost:${ADMIN_PORT}/ (끝내려면 tmp/r148/serve.stop 파일을 만든다)`);
    writeFileSync(path.join(OUT, 'serve.json'), JSON.stringify({ port: ADMIN_PORT, cookie: sess.cookie.split('=')[1], dataDir: adminMod.cfg.dataDir }));
    rmSync(path.join(OUT, 'serve.stop'), { force: true });
    while (!existsSync(path.join(OUT, 'serve.stop'))) await sleep(1000);
    for (const so of socks) so.close();
  }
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
