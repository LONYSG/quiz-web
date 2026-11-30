#!/usr/bin/env node
// =============================================================================
// ★★ R131 — 서버를 실제로 띄운 채(개발 3001 · quizweb_dev) 거는 검사: 꺼지는 길 · 계정 보안 · 기록
//   node scripts/r131-check.mjs [--url http://localhost:3001] [--log <서버 출력 파일>]
//   · 서버는 따로 띄운다(npm run dev 또는 메뉴 15). DATABASE_URL = 개발 DB(.env.dev · dev-env.mjs 와 같은 값)
//   · IP 는 CF-Connecting-IP 로 흉내 낸다(루프백에서 온 요청만 서버가 믿는다 — security/limits.ts clientIpFrom)
//   A  깨진 쿠키 · 넘치는 id → 4xx · 같은 pid
//   B-1 잠금 = 아이디 + IP(남의 IP 는 안 잠김) · B-2 무작위 임시 비밀번호 · B-3 다른 세션 끊김 · 지금 비밀번호 틀림 한도
//   B-4 친구 신청 한도 · B-5 소켓 Origin · B-6 사진 올리기 한도
//   C-1 auth_events 줄 · C-2 서버 출력 줄([boot] 켬 · [auth] · [room] 들어옴 · [http] 스택) · C-4 화면 오류 보고
// =============================================================================
import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { io as ioc } from 'socket.io-client';
import { devOverrides } from './dev-env.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (n, d = null) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const BASE = opt('--url', 'http://localhost:3001');
const LOG = opt('--log');
const DEV = devOverrides();
const DB = process.env.DATABASE_URL ?? DEV.DATABASE_URL;
if (!/quizweb_(dev|test)/.test(DB)) {
  console.error('★ 개발 · 검사 DB 에서만 돈다(실 quizweb 거부)');
  process.exit(1);
}
const COOKIE = 'qw_session-dev';
const STAMP = Date.now().toString(36).slice(-5);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0;
let fail = 0;
const ok = (name, cond, detail = '') => {
  if (cond) pass += 1;
  else fail += 1;
  console.log(`  ${cond ? 'OK  ' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
};
const pid = async () => (await (await fetch(`${BASE}/healthz`)).json()).pid;
const ip = (n) => ({ 'cf-connecting-ip': `203.0.113.${n}` });
const post = (p, body, headers = {}) => fetch(`${BASE}${p}`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
const patch = (p, body, headers = {}) => fetch(`${BASE}${p}`, { method: 'PATCH', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
const cookieOf = (res) => (res.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).find((c) => c.startsWith(`${COOKIE}=`)) ?? '';
async function signup(id, nick, pw = 'pw1234') {
  const r = await post('/api/auth/signup', { loginId: id, password: pw, nickname: nick });
  return { status: r.status, cookie: cookieOf(r), body: await r.json().catch(() => ({})) };
}
async function login(id, pw, headers = {}) {
  const r = await post('/api/auth/login', { loginId: id, password: pw }, headers);
  return { status: r.status, cookie: cookieOf(r), body: await r.json().catch(() => ({})) };
}
const c = new pg.Client({ connectionString: DB });
await c.connect();

try {
  const pid0 = await pid();
  console.log(`[r131-check] ${BASE} · pid ${pid0} · DB ${new URL(DB).pathname.slice(1)}`);

  // ── A
  for (const p of ['/api/me/points', '/api/auth/me', '/api/shop', '/api/solo/me', '/api/feedback/last-game', '/api/gongbang/lists', '/api/auth/prefs']) {
    const r = await fetch(`${BASE}${p}`, { headers: { cookie: `${COOKIE}=%` } });
    if (r.status >= 500) ok(`A 깨진 쿠키 ${p}`, false, String(r.status));
  }
  for (const p of ['/api/avatar/9999999999999999999', '/api/profile/9999999999999999999/achievements', '/api/emoji/99999999999/image', '/api/feedback/game/9999999999999999999/mine']) {
    const r = await fetch(`${BASE}${p}`);
    if (r.status >= 500) ok(`A 넘치는 id ${p}`, false, String(r.status));
  }
  await sleep(300);
  ok('A 깨진 쿠키 7 · 넘치는 id 4 → 전부 4xx · 서버 그대로(같은 pid)', (await pid()) === pid0, `pid ${pid0}`);

  // ── B-1 잠금 = 아이디 + IP
  const victim = `r131v${STAMP}`;
  await signup(victim, `피해${STAMP}`);
  for (let i = 0; i < 5; i += 1) await login(victim, 'wrong!', ip(10));
  const a1 = await login(victim, 'pw1234', ip(10));
  const b1 = await login(victim, 'pw1234', ip(11));
  ok('B-1 IP A 가 5번 틀림 → IP A 는 맞는 비밀번호도 429', a1.status === 429, String(a1.status));
  ok('B-1 같은 아이디 · 다른 IP B 는 그대로 로그인(주인을 잠그지 못한다)', b1.status === 200, String(b1.status));
  // 없는 아이디도 같은 길(시간이 비슷 — argon2 한 번)
  const t0 = performance.now();
  await login(`nouser${STAMP}`, 'whatever', ip(12));
  const tNo = performance.now() - t0;
  const t1 = performance.now();
  await login(victim, 'wrong!', ip(13));
  const tYes = performance.now() - t1;
  ok('B-4 없는 아이디 로그인도 argon2 한 번(걸리는 시간이 있는 아이디와 비슷)', tNo > tYes * 0.4, `없음 ${tNo.toFixed(0)}ms · 있음 ${tYes.toFixed(0)}ms`);

  // ── B-2 무작위 임시 비밀번호
  const rp = spawnSync(process.execPath, ['scripts/reset-password.mjs', victim], { cwd: ROOT, env: { ...process.env, DATABASE_URL: DB }, encoding: 'utf8' });
  const temp = /임시 비밀번호:\s+(\S+)/.exec(rp.stdout ?? '')?.[1];
  ok('B-2 초기화 = 무작위 임시 비밀번호(0000 아님 · 6자)', !!temp && temp !== '0000' && temp.length === 6, temp ? `${temp.slice(0, 2)}****` : (rp.stderr || rp.stdout).slice(-200));
  const rp2 = spawnSync(process.execPath, ['scripts/reset-password.mjs', victim], { cwd: ROOT, env: { ...process.env, DATABASE_URL: DB }, encoding: 'utf8' });
  const temp2 = /임시 비밀번호:\s+(\S+)/.exec(rp2.stdout ?? '')?.[1];
  ok('B-2 두 번 초기화하면 다른 값', !!temp2 && temp2 !== temp);
  const lt = await login(victim, temp2, ip(14));
  ok('B-2 임시 비밀번호로 로그인 → 바꿔야 함 표시', lt.status === 200 && lt.body?.account?.mustChangePassword === true, `${lt.status}`);
  const same = await post('/api/auth/password', { password: temp2 }, { cookie: lt.cookie });
  const zero = await post('/api/auth/password', { password: '0000' }, { cookie: lt.cookie });
  ok('B-2 새 비밀번호로 임시 비밀번호 · 0000 은 거절(400)', same.status === 400 && zero.status === 400, `${same.status} · ${zero.status}`);
  // 다른 기기 세션 하나 더
  const other = await login(victim, temp2, ip(15));
  const setNew = await post('/api/auth/password', { password: 'newpw99' }, { cookie: lt.cookie });
  const meOther = await fetch(`${BASE}/api/auth/me`, { headers: { cookie: other.cookie } });
  const meMine = await fetch(`${BASE}/api/auth/me`, { headers: { cookie: lt.cookie } });
  ok('B-3 초기화 뒤 새 비밀번호 저장 → 다른 세션 끊김(401) · 지금 세션은 그대로', setNew.status === 200 && meOther.status === 401 && meMine.status === 200, `${setNew.status} · 다른 ${meOther.status} · 지금 ${meMine.status}`);

  // ── B-3 일반 비밀번호 바꾸기
  const u3 = `r131p${STAMP}`;
  const s3 = await signup(u3, `비번${STAMP}`);
  const s3b = await login(u3, 'pw1234', ip(20));
  let last = 0;
  for (let i = 0; i < 5; i += 1) last = (await patch('/api/auth/password', { currentPassword: 'nope', newPassword: 'x1234' }, { cookie: s3.cookie, ...ip(21) })).status;
  const locked3 = (await patch('/api/auth/password', { currentPassword: 'pw1234', newPassword: 'x1234' }, { cookie: s3.cookie, ...ip(21) })).status;
  ok('B-3 지금 비밀번호 5번 틀림 → 6번째는 맞아도 429(로그인과 같은 한도)', last === 401 && locked3 === 429, `${last} → ${locked3}`);
  const ch = await patch('/api/auth/password', { currentPassword: 'pw1234', newPassword: 'x1234' }, { cookie: s3.cookie, ...ip(22) });
  const meB = await fetch(`${BASE}/api/auth/me`, { headers: { cookie: s3b.cookie } });
  ok('B-3 비밀번호 바꿈 → 다른 기기 세션 401', ch.status === 200 && meB.status === 401, `${ch.status} · ${meB.status}`);

  // ── B-6 사진 올리기 한도
  const png = readFileSync(path.join(ROOT, 'client', 'public', 'icon-192.png'));
  const ups = [];
  for (let i = 0; i < 6; i += 1) ups.push((await fetch(`${BASE}/api/avatar`, { method: 'PUT', headers: { 'content-type': 'image/png', cookie: s3.cookie }, body: png })).status);
  ok('B-6 사진 올리기 분당 5 → 6번째 429', ups.slice(0, 5).every((s) => s === 200) && ups[5] === 429, ups.join(','));

  // ── B-4 친구 신청 한도 · B-5 Origin
  const sock = (cookie, extra = {}) => ioc(BASE, { transports: ['websocket'], extraHeaders: { cookie, ...extra }, reconnection: false, timeout: 4000 });
  const conn = (s) => new Promise((r) => {
    s.once('connect', () => r(true));
    s.once('connect_error', () => r(false));
    setTimeout(() => r(false), 5000);
  });
  const fs4 = sock(s3.cookie);
  ok('B-5 Origin 없음(봇 · 검사) → 붙는다', await conn(fs4));
  await sleep(1200);
  const results = [];
  fs4.on('friends.result', (r) => results.push(r));
  for (let i = 0; i < 11; i += 1) {
    fs4.emit('friends.request', { loginId: `nobody${i}${STAMP}` });
    await sleep(60);
  }
  await sleep(800);
  const msgs = results.map((r) => r.message ?? '');
  ok('B-4 친구 신청 분당 10 → 11번째 "너무 많이"', msgs.length >= 11 && msgs.slice(0, 10).every((m) => m.includes('찾을 수 없')) && msgs[10].includes('너무 많이'), `${msgs.length}개 · 끝 "${msgs.at(-1)}"`);
  fs4.close();
  const evil = sock(s3.cookie, { origin: 'https://evil.example' });
  ok('B-5 남의 사이트 Origin → 거부', !(await conn(evil)));
  evil.close();
  const loc = sock(s3.cookie, { origin: BASE });
  ok('B-5 localhost 로 바로 온 localhost Origin(개발) → 붙는다', await conn(loc));
  loc.close();
  const site = await (await fetch(`${BASE}/api/site`)).json();
  if (process.env.PUBLIC_HOSTNAME || site.publicUrl !== undefined) {
    const tc = sock(s3.cookie, { origin: 'https://abc-def.trycloudflare.com' });
    const tcOk = await conn(tc);
    tc.close();
    const lh = sock(s3.cookie, { origin: 'http://localhost:3000', host: 'quizdojang.com' });
    const lhOk = await conn(lh);
    lh.close();
    console.log(`  ·     (PUBLIC_HOSTNAME 있을 때) trycloudflare Origin ${tcOk ? '붙음' : '거부'} · Host quizdojang.com + localhost Origin ${lhOk ? '붙음' : '거부'}`);
  }

  // ── C-4 화면 오류 보고
  const ce = await post('/api/reports/client-error', { message: `r131 검사 오류 ${STAMP}`, stack: 'Error: x\n    at a (app.js:1:2)\n    at b (app.js:3:4)', screen: 'home', build: 'test', path: '/' }, ip(30));
  const big = await post('/api/reports/client-error', { message: 'x', stack: 'y'.repeat(3000) }, ip(31));
  const codes = [];
  for (let i = 0; i < 11; i += 1) codes.push((await post('/api/reports/client-error', { message: `r131 한도 ${i}` }, ip(32))).status);
  ok('C-4 화면 오류 보고 200 · 2KB 넘으면 413 · IP 당 분당 10 → 11번째 429', ce.status === 200 && big.status === 413 && codes.slice(0, 10).every((s) => s === 200) && codes[10] === 429, `${ce.status} · ${big.status} · ${codes.join(',')}`);

  // ── 로그아웃(기록 줄)
  await post('/api/auth/logout', {}, { cookie: s3.cookie });
  await sleep(500);

  // ── C-1 auth_events
  const ev = (await c.query(`SELECT kind, count(*)::int AS n FROM auth_events WHERE at > now() - interval '10 minutes' AND (login_id IN ($1, $2) OR account_id IN (SELECT id FROM accounts WHERE login_id IN ($1, $2))) GROUP BY kind`, [victim, u3])).rows;
  const kinds = Object.fromEntries(ev.map((r) => [r.kind, r.n]));
  ok('C-1 auth_events — 가입 · 로그인 · 실패 · 잠김 · 비밀번호 바꿈 · 로그아웃 줄이 다 있다', ['signup', 'login', 'login_fail', 'locked', 'password_change', 'logout'].every((k) => kinds[k] > 0), JSON.stringify(kinds));
  const ipRow = (await c.query(`SELECT ip, login_id FROM auth_events WHERE kind = 'login_fail' AND login_id = $1 ORDER BY id DESC LIMIT 1`, [victim])).rows[0];
  ok('C-1 실패 줄에 시도 아이디 · 진짜 IP(CF-Connecting-IP)', ipRow?.login_id === victim && /^203\.0\.113\./.test(ipRow?.ip ?? ''), JSON.stringify(ipRow));
  const old = (await c.query(`INSERT INTO auth_events (at, kind, ip) VALUES (now() - interval '181 days', 'login_fail', 'old') RETURNING id`)).rows[0].id;
  const { pruneAuthEvents } = await import('../server/dist/db/authEvents.js');
  process.env.DATABASE_URL = DB;
  const gone = await pruneAuthEvents();
  const still = (await c.query(`SELECT 1 FROM auth_events WHERE id = $1`, [old])).rowCount;
  ok('C-1 180일 지난 줄 지우기', gone >= 1 && still === 0, `지움 ${gone}`);

  // ── C-2 서버 출력
  if (LOG && existsSync(LOG)) {
    const text = readFileSync(LOG, 'utf8');
    ok('C-2 [boot] 켬 release · node_env · db(비밀번호 없음)', /\[boot\] 켬 release=\S+ node_env=\S+ db=localhost:5434\/quizweb_dev/.test(text) && !/quizlocal/.test(text));
    ok('C-2 [auth] 로그인 · 로그인 실패 줄(아이디 · IP)', /\[auth\] 로그인 account=\d+/.test(text) && /\[auth\] 로그인 실패 account=\S+ id=\S+ ip=203\.0\.113\./.test(text));
    ok('C-2 [client-error] 줄 + 스택', new RegExp(`\\[client-error\\] ★ 화면 오류 screen=home .*r131 검사 오류 ${STAMP}[\\s\\S]{0,80}\\n    at a`).test(text));
  } else console.log('  ·     --log 없음 — C-2 서버 출력 줄은 건너뜀');
  ok('끝까지 같은 pid', (await pid()) === pid0);
} finally {
  await c.end();
}
console.log(`\n[r131-check] ${pass} 통과 · ${fail} 실패`);
process.exit(fail ? 1 : 0);
