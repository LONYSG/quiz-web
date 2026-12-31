// =============================================================================
// ★★★ R184 — 도담 표시 둘의 화면 검사 · 사진(먼저 npm run build · 가짜 머리 · 약 1분): 휴대폰 설명 표의 AI 딱지 · 최종 결과 맨 아래 도담 한 줄
//   node scripts/r184-shots.mjs     사람 3(도담 0점) · 5(도중에 멎음) · 6 · 7 · 9 + 도담을 나란히. 사진 ai-out/photos/R184/ · 표 같은 자리 표.md
// =============================================================================
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import pg from 'pg';
import { chromium } from 'playwright';
import { io } from 'socket.io-client';
import { BOT_ID, DEFAULT_BOT_SETTINGS } from '../shared/dist/index.js';
import { TEST_DATABASE_URL } from './test-db.mjs';
import { claimParallel } from './ui-check-parallel.mjs';

// 견줌: node scripts/r184-shots.mjs people — 도담 자리에 사람을 앉혀 결과 화면만(사진 tmp/r184/people)
const PEOPLE = process.argv[2] === 'people', OUT = PEOPLE ? 'tmp/r184/people' : 'ai-out/photos/R184';
mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0;
const table = [], errs = [];
const ok = (n, c, d = '') => { c ? (pass += 1) : (fail += 1); console.log(`  ${c ? 'OK  ' : 'FAIL'}  ${n}${c ? '' : `  — ${JSON.stringify(d).slice(0, 900)}`}`); };
const until = async (f, ms, what) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f()) return; await sleep(40); } throw new Error(`기다리다 끝남: ${what}`); };
const slot = await claimParallel({ ROOT: path.resolve('.'), candidates: [3101, 3301, 4101, 5101, 6101, 3401, 4301], templateUrl: TEST_DATABASE_URL, tag: 'r184s' });
const BASE = `http://localhost:${slot.port}`, db = new pg.Client({ connectionString: slot.dbUrl });
await db.connect();
await db.query(`INSERT INTO game_settings (key, value) VALUES ('bot', $1::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [JSON.stringify({ ...DEFAULT_BOT_SETTINGS, liar: { ...DEFAULT_BOT_SETTINGS.liar, open: 'friends' } })]);
const srv = spawn(process.execPath, ['server/dist/index.js'], { env: { ...process.env, DATABASE_URL: slot.dbUrl, QUIZ_TEST_SERVER: '1', PORT: String(slot.port), GONGBANG: '1', BELT: '1', SESSION_SECRET: 'r184-shots-session-0123456789abcdef', BOT_BRAIN: 'fake', MINIGAME_TEST_STEP: '1', LIAR_SCALE: '20', BOT_GAP_MS: '100' } });
let log = '';
for (const s of [srv.stdout, srv.stderr]) s.on('data', (d) => (log += d));
const NAME = { '360x600': '아이폰SE', '360x640': '갤럭시S25', '744x1003': '태블릿세로', '1133x614': '태블릿가로', '1366x768': '1366', '1920x1080': '1920', '2560x1440': 'QHD' };
const PC = [[1366, 768], [1920, 1080], [2560, 1440]], MO = [[360, 600], [360, 640], [744, 1003], [1133, 614]];
const measure = (p) => p.evaluate((people) => {
  window.people = people;
  const se = document.scrollingElement, R = (e) => e.getBoundingClientRect(), bad = [], vis = (e) => R(e).width > 0 && R(e).height > 0 && getComputedStyle(e).visibility !== 'hidden';
  if (se.scrollHeight > innerHeight + 1 || se.scrollWidth > innerWidth + 1) bad.push(`화면 스크롤 ${se.scrollWidth - innerWidth}/${se.scrollHeight - innerHeight}`);
  const apart = (list, n) => { const v = [...list].filter(vis).map(R); for (let i = 0; i < v.length; i += 1) for (let j = i + 1; j < v.length; j += 1) { const a = v[i], b = v[j]; if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) return void bad.push(`${n} 겹침`); } };
  const inside = (e, box, n) => { const a = R(e), b = R(box); if (a.left < b.left - 1 || a.right > b.right + 1 || a.top < b.top - 1 || a.bottom > b.bottom + 1) bad.push(`${n} 밖`); };
  for (const c of document.querySelectorAll(people ? '.liar-card' : '.liar-card, .result-card')) if (c.scrollHeight > c.clientHeight + 1) bad.push(`카드 스크롤 ${c.scrollHeight - c.clientHeight}`);
  const T = document.querySelector('.liar-table');
  if (T) {
    apart(T.children, '표 칸');
    if (T.scrollHeight > T.clientHeight + 1) bad.push(`표 스크롤 ${T.scrollHeight - T.clientHeight}`);
    for (const e of T.querySelectorAll('.liar-cell')) { const K = [...e.children].filter((k) => getComputedStyle(k).position !== 'absolute'); apart(K, '칸 속'); for (const k of K) if (vis(k)) inside(k, e, `칸 속 ${k.className}`); }
  }
  const L = document.querySelector('.ranking');
  if (L) {
    if (L.scrollHeight > L.clientHeight + 1) bad.push(`순위표 스크롤 ${L.scrollHeight - L.clientHeight}`);
    apart(L.children, '순위 줄');
    for (const e of L.children) { apart(e.children, '줄 속'); for (const k of e.children) if (vis(k)) inside(k, e, '줄 속'); }
    // 세로선 — 같은 열(왼쪽 끝이 같은 줄)끼리 동그라미 왼쪽 · 점수 오른쪽
    const cols = new Map();
    for (const e of L.children) { const k = Math.round(R(e).left); cols.set(k, [...(cols.get(k) ?? []), e]); }
    for (const c of cols.values()) for (const [q, side] of [['.avatar', 'left'], ['.score', 'right']]) { const x = c.map((e) => e.querySelector(q)).filter((e) => e && vis(e)).map((e) => R(e)[side]); if (x.length > 1 && Math.max(...x) - Math.min(...x) > 1) bad.push(`${q} 세로선 ${(Math.max(...x) - Math.min(...x)).toFixed(1)}`); }
    const b = L.querySelector('[data-result-bot]');
    if (!b) { if (!window.people) bad.push('도담 줄 없음'); } else { if (b !== L.lastElementChild) bad.push('도담이 맨 아래가 아님'); if (!vis(b.querySelector('[data-bot-badge]'))) bad.push('딱지 안 보임'); for (const box of [L, document.querySelector('.result-card')]) if (R(b).bottom > R(box).bottom + 1) bad.push(`도담 줄 가려짐 ${(R(b).bottom - R(box).bottom).toFixed(0)}`); }
  }
  return bad;
}, PEOPLE);
let browser, made = 0;
const NICK = ['방장', '가장긴닉네임열글자', '민트', '새벽세시', 'WWWWWWW', '김밥', '도토리묵', '라떼한잔', '곰'];
async function account(nick) {
  const login = `r184s${(made += 1)}`;
  const r = await fetch(`${BASE}/api/auth/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId: login, password: 'uic1234', nickname: nick }) });
  const cookie = /qw_session=([^;]*)/.exec(r.headers.get('set-cookie') ?? '')?.[1];
  await fetch(`${BASE}/api/me/grants/claim`, { method: 'POST', headers: { cookie: `qw_session=${cookie}` } });
  const id = (await db.query(`UPDATE accounts SET is_friend = true WHERE login_id = $1 RETURNING id::text`, [login])).rows[0].id;
  await db.query(`INSERT INTO point_grants (account_id, amount, reason, note) VALUES ($1, 1000, 'admin', 'r184')`, [id]);
  return { cookie, id };
}
async function sock(a) {
  const s = io(BASE, { transports: ['websocket'], extraHeaders: { cookie: `qw_session=${a.cookie}` } });
  Object.assign(a, { s, v: null, room: null, bot: null, err: [], result: null });
  s.on('room.state', (x) => { a.room = x.room; a.bot = x.bot; if (x.liar) a.v = x.liar; });
  s.on('room.bot', (x) => (a.bot = x));
  s.on('liar.state', (x) => (a.v = x.liar));
  s.on('game.result', (x) => (a.result = x));
  s.on('error', (e) => a.err.push(e.message));
  await new Promise((r) => s.on('connect', r));
}
async function room(k) {
  const n = PEOPLE ? k + 1 : k, all = [], T = PEOPLE ? `사람${n}명` : `${n}명+도담`;
  for (let i = 0; i < n; i += 1) all.push(await account(`${NICK[i] ?? '열째'}${n % 10}`));
  const [h, A, B, ...rest] = all;
  await sock(h);
  h.s.emit('room.create', { title: '도담과 라이어', kind: 'liar', maxPlayers: k + 1 });
  await until(() => h.room, 5000, '방');
  h.s.emit('lobby.updateSettings', { questionCount: 5, mode: 'liar', minigameRounds: 2, liarMode: 'basic', liarLaps: 1 });
  if (!PEOPLE) {
    h.s.emit('room.botAdd', {});
    await until(() => h.bot?.seat, 3000, '도담');
  }
  for (const a of rest) { await sock(a); a.s.emit('room.join', { roomId: h.room.id }); }
  const page = async (a, mobile, [width, height]) => {
    const c = await browser.newContext({ viewport: { width, height }, ...(mobile ? { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : {}) });
    await c.addInitScript("try { for (const k of ['tourSeen','emojiHelpDismissed','emojiDemoSeen']) localStorage.setItem('qw.flag.' + k, '1'); } catch {}");
    await c.addCookies([{ name: 'qw_session', value: a.cookie, url: BASE }]);
    const p = await c.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${BASE}/r/${h.room.id}`);
    await p.waitForSelector('.room');
    return p;
  };
  const [pc, mo] = await Promise.all([page(A, false, PC[0]), page(B, true, MO[0])]);
  const both = async (state) => {
    for (const [p, sizes] of [[mo, MO], [pc, PC]]) {
      const bad = [];
      for (const [width, height] of sizes) {
        await p.setViewportSize({ width, height });
        await sleep(450);
        const m = await measure(p), z = NAME[`${width}x${height}`];
        table.push([`${T} ${state}`, z, m.join(' · ') || '0']);
        if (m.length) bad.push(`${z}: ${m.join(', ')}`);
        await p.screenshot({ path: `${OUT}/${T}-${state}-${z}.png` });
      }
      ok(`${T} ${state} ${sizes === MO ? '휴대폰 · 태블릿' : 'PC'}`, !bad.length, bad);
    }
  };
  const step = () => h.s.emit('liar.testStep', {});
  const to = (f, what) => until(async () => { if (f()) return true; step(); await sleep(200); return false; }, 40_000, `${T}: ${what}(지금 ${h.v?.phase})`);
  h.s.emit('draw.testBot', { liar: { say: '가끔 냉장고에서 꺼내 먹는데 식구끼리 꼭 싸우게 되는 그런 맛이에요', vote: 1, done: false } });
  if (n === 3) {
    // 도담 0점 — 두 문제 모두 라이어는 방장 · 도담은 살린다만 → 못 찾음
    h.s.emit('liar.testRounds', { rounds: ['liar-food-004', 'liar-place-018'].map((itemId) => ({ itemId, foolWord: null, liar: h.id, order: [h.id, BOT_ID, A.id, B.id] })) });
    h.s.emit('draw.testBot', { liar: { say: '가끔 냉장고에서 꺼내 먹는데 식구끼리 꼭 싸우게 되는 그런 맛이에요', vote: 2, kill: false, done: false } });
  }
  h.s.emit('game.start', {});
  await until(() => h.v || h.err.length, 12_000, '시작');
  if (!h.v) throw new Error(`${h.err}`);
  // 설명 표 — 소켓인 사람은 긴 설명 · 화면인 사람은 미제출
  while (['assign', 'describe', 'spotlight'].includes(h.v.phase)) {
    const who = [h, ...rest].find((a) => a.id === h.v.turn), s = h.v.phaseStartedAt;
    if (h.v.phase === 'describe' && who) who.s.emit('chat.send', { text: '한 번 먹으면 자꾸 생각나는데 매번은 못 먹는 그런 거예요 진짜로', epoch: null });
    else if (!(h.v.phase === 'describe' && h.v.turn === BOT_ID)) step();
    await until(() => h.v.phaseStartedAt !== s, 6000, '넘김');
  }
  if (n >= 6 && !PEOPLE) {
    ok(`${T} — 동그라미 표에 AI 딱지`, await mo.locator('.liar-table.many [data-bot-badge]').isVisible());
    await sleep(1500);
    await both('설명표');
  }
  if (n === 3) await to(() => h.v.phase === 'vote', '투표'); // 도담 0점: 아무도 라이어를 못 찍고 시민을 죽이지도 않는다
  await to(() => h.v.round === 2 || h.result, '둘째');
  if (n === 5 && !PEOPLE) h.s.emit('draw.testBot', { stop: true }); // 도중에 멎음 → 무효 · 사람끼리
  if (n > 5) for (const x of [1]) { void x; await to(() => h.v.phase === 'vote' || h.result, '투표'); for (const a of [h, ...rest]) a.s.emit('liar.vote', { target: a === h ? rest[0].id : h.id }); }
  if (n === 5 && !PEOPLE) await until(async () => { if (h.v.attempt === 3) return true; if (h.v.turn !== BOT_ID) step(); await sleep(250); return false; }, 15_000, '무효');
  await to(() => h.result, '결과');
  await until(async () => (await mo.locator('.result-card').count()) && (await pc.locator('.result-card').count()), 5000, '결과 화면');
  await sleep(1200);
  if (n === 3 && !PEOPLE) ok(`${T} — 도담 0점도 한 줄`, h.result.bot?.score === 0, h.result.bot);
  if (!PEOPLE) ok(`${T} — 순위에는 사람만`, h.result.ranking.length === n && h.result.ranking.every((r) => r.accountId !== BOT_ID), h.result.ranking);
  await both('결과');
  await Promise.all([pc.context().close(), mo.context().close()]);
}
const t0 = Date.now();
try {
  await until(() => fetch(`${BASE}/healthz`).then((r) => r.ok).catch(() => false), 20_000, '서버');
  browser = await chromium.launch();
  await Promise.all([3, 5, 6, 7, 9].map((n) => room(n).catch((e) => ok(`${n}명 방 끝까지`, false, String(e.stack ?? e)))));
  ok('화면 오류 0', errs.length === 0, errs.slice(0, 3));
  writeFileSync(`${OUT}/표.md`, `# R184 스크롤 · 겹침 · 잘림 · 세로선 표\n\n| 화면 | 크기 | 걸린 것 |\n|---|---|---|\n${table.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)).map((r) => `| ${r.join(' | ')} |`).join('\n')}\n`);
} catch (e) {
  ok('시험이 끝까지', false, `${e.stack ?? e}\n${log.slice(-500)}`);
} finally {
  await browser?.close();
  srv.kill('SIGKILL');
  await db.end();
  await slot.release();
}
console.log(`\n[r184-shots] ${pass}/${pass + fail} · ${Math.round((Date.now() - t0) / 1000)}초`);
process.exit(fail ? 1 : 0);
