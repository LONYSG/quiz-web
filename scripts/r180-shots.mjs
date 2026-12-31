// =============================================================================
// ★★★ R180 — 도담 창(주문) · 값 · 모자람 · 개발중 알림 · 결과의 포인트 줄 · 관리 페이지 돈 화면 (먼저 npm run build · build:admin)
//   node scripts/r180-shots.mjs     검사 DB 사본 + 가짜 머리 + 관리 프로그램(quiz_admin 역할 — 권한이 모자라면 드러난다) · 사진 docs/design/r180/
// =============================================================================
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import pg from 'pg';
import { chromium } from 'playwright';
import { DEFAULT_BOT_SETTINGS } from '../shared/dist/index.js';
import { TEST_DATABASE_URL } from './test-db.mjs';
import { claimParallel } from './ui-check-parallel.mjs';

const OUT = 'docs/design/r180', SECRET = 'r180-shots-internal-secret-0123456789abcdef';
mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? (pass += 1) : (fail += 1); console.log(`  ${c ? 'OK  ' : 'FAIL'}  ${n}${c || d === '' ? '' : `  — ${(typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 700)}`}`); };
const slot = await claimParallel({ ROOT: path.resolve('.'), candidates: [3101, 3301, 4101, 5101, 6101], templateUrl: TEST_DATABASE_URL, tag: 'r180s' });
const BASE = `http://localhost:${slot.port}`, APORT = slot.port + 1000, ABASE = `http://localhost:${APORT}`;
const db = new pg.Client({ connectionString: slot.dbUrl });
await db.connect();
const dbName = new URL(slot.dbUrl).pathname.slice(1);
await db.query(readFileSync('ops/server/admin-role.sql', 'utf8').split('\n').filter((l) => !l.startsWith('--') && !l.includes('\\gexec') && !l.includes(":'pw'")).join('\n').replaceAll(':"db"', dbName).replaceAll(':"owner"', 'quiz'));
const setBot = async (o = {}) => {
  await db.query(`INSERT INTO game_settings (key, value) VALUES ('bot', $1::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [JSON.stringify({ ...DEFAULT_BOT_SETTINGS, open: 'friends', ...o })]);
  await fetch(`${BASE}/internal/admin/bot-settings`, { method: 'POST', headers: { 'x-admin-internal': SECRET, 'content-type': 'application/json' }, body: '{}' }).catch(() => undefined);
  await sleep(250);
};
await setBot();
const srv = spawn(process.execPath, ['server/dist/index.js'], { env: { ...process.env, DATABASE_URL: slot.dbUrl, QUIZ_TEST_SERVER: '1', PORT: String(slot.port), GONGBANG: '1', BELT: '1', SESSION_SECRET: 'r180-shots-session-0123456789abcdef', ADMIN_INTERNAL_SECRET: SECRET, BOT_BRAIN: 'fake', MINIGAME_TEST_STEP: '1', DRAW_TURN_ORDER: 'join', DRAW_REVEAL_MS: '1200', DRAW_KING_MS: '4000' } });
let browser, admin, adb;
const errs = [];
const until = async (f, ms, what) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f()) return; await sleep(50); } throw new Error(`기다리다 끝남: ${what}`); };
const PC = [[1280, 720], [1536, 864], [1920, 1080], [2560, 1440]], MO = [[360, 600], [360, 640], [390, 844], [390, 480], [430, 932]], TA = [[744, 1003], [1133, 614]];
const measure = (p) => p.evaluate(() => {
  const se = document.scrollingElement, R = (e) => e.getBoundingClientRect(), bad = [], vis = (e) => e && R(e).width > 0;
  if (se.scrollHeight > innerHeight + 1 || se.scrollWidth > innerWidth + 1) bad.push(`화면 스크롤 ${se.scrollWidth - innerWidth}/${se.scrollHeight - innerHeight}`);
  const inside = (e, box, n) => { const a = R(e), b = R(box); if (vis(e) && (a.left < b.left - 0.5 || a.right > b.right + 0.5 || a.top < b.top - 0.5 || a.bottom > b.bottom + 0.5)) bad.push(`${n} 밖`); };
  const m = document.querySelector('.bot-modal');
  if (m) {
    if (m.scrollHeight > m.clientHeight + 1) bad.push(`창 스크롤 ${m.scrollHeight - m.clientHeight}`);
    if (R(m).top < 0 || R(m).bottom > innerHeight + 1 || R(m).left < 0 || R(m).right > innerWidth + 1) bad.push('창이 화면 밖');
    const cs = getComputedStyle(m), L = R(m).left + parseFloat(cs.paddingLeft), Rr = R(m).right - parseFloat(cs.paddingRight);
    for (const s of ['.bot-seg', '.bot-order', '.bot-foot']) { const e = m.querySelector(s); if (e && (Math.abs(R(e).left - L) > 1 || Math.abs(R(e).right - Rr) > 1)) bad.push(`${s} 폭`); }
    const o = m.querySelector('.bot-order');
    if (o && !o.value && o.scrollHeight > o.clientHeight + 1) bad.push(`보기 글 잘림 ${o.scrollHeight - o.clientHeight}`);
    for (const b of m.querySelectorAll('button')) if (vis(b) && R(b).height < 39 && !b.closest('.pop-head')) bad.push(`단추 높이 ${R(b).height}`);
    const f = [...m.querySelectorAll('.bot-foot > *')].filter((e) => e.textContent).map((e) => (R(e).top + R(e).bottom) / 2);
    if (Math.max(...f) - Math.min(...f) > 1.5) bad.push('아래 줄 가운데');
  }
  const person = document.querySelector('.seat-card[data-account]');
  for (const s of document.querySelectorAll('.seat-card[data-bot-seat], .bot-call-seat')) if (vis(s)) {
    if (vis(person) && Math.abs(R(s).height - R(person).height) > 1) bad.push('칸 높이');
    for (const k of s.querySelectorAll('.seat-rate, .bot-call-word')) { inside(k, s, '칸 글'); if (k.scrollWidth > k.clientWidth + 1) bad.push(`칸 글 잘림 ${k.textContent}`); }
  }
  const row = document.querySelector('.bot-call-row');
  if (vis(row) && row.scrollWidth > row.clientWidth + 1) bad.push('부르기 줄 잘림');
  const res = document.querySelector('.result-card');
  if (res) { const e = res.querySelector('[data-bot-points]'); if (e) { inside(e, res, '포인트 줄'); const c = (R(e).left + R(e).right) / 2, d = (R(res).left + R(res).right) / 2; if (Math.abs(c - d) > 1.5) bad.push('포인트 줄 가운데'); } }
  return bad;
});
const sweep = async (p, sizes, name, back, pick = sizes) => {
  const bad = [];
  for (const [w, h] of sizes) {
    await p.setViewportSize({ width: w, height: h });
    await sleep(320);
    const m = await measure(p);
    if (m.length) bad.push(`${w}×${h}: ${m.join(', ')}`);
    if (pick.includes(sizes.find((s) => s[0] === w && s[1] === h))) await p.screenshot({ path: `${OUT}/${name}-${w}x${h}.png` });
  }
  ok(`${name} — ${sizes.length}크기`, bad.length === 0, bad);
  if (back) await p.setViewportSize({ width: back[0], height: back[1] });
  await sleep(200);
};
try {
  await until(() => fetch(`${BASE}/healthz`).then((r) => r.ok).catch(() => false), 20000, '서버');
  const mk = async (i, nick) => {
    const s = await fetch(`${BASE}/api/auth/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId: `r180s${i}`, password: 'uic1234', nickname: nick }) });
    const cookie = /qw_session=([^;]*)/.exec(s.headers.get('set-cookie') ?? '')?.[1];
    await fetch(`${BASE}/api/me/grants/claim`, { method: 'POST', headers: { cookie: `qw_session=${cookie}` } });
    return cookie;
  };
  const C = [await mk(0, '방장'), await mk(1, '가장긴닉네임열글자다')];
  await db.query(`UPDATE accounts SET is_friend = true WHERE login_id LIKE 'r180s%'`);
  const me = (await db.query(`SELECT id::text FROM accounts WHERE login_id = 'r180s0'`)).rows[0].id;
  await db.query(`DELETE FROM point_grants WHERE account_id = $1`, [me]);
  await db.query(`INSERT INTO point_grants (account_id, amount, reason, note, seen_at) VALUES ($1, 22, 'admin', 'r180', now())`, [me]).catch(() => db.query(`INSERT INTO point_grants (account_id, amount, reason, note) VALUES ($1, 22, 'admin', 'r180')`, [me]));
  browser = await chromium.launch();
  const page = async (cookie, mobile, size) => {
    const c = await browser.newContext({ viewport: { width: size[0], height: size[1] }, ...(mobile ? { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : {}) });
    c.setDefaultTimeout(8000);
    await c.addInitScript("try { for (const k of ['tourSeen','emojiHelpDismissed','emojiDemoSeen']) localStorage.setItem('qw.flag.' + k, '1'); } catch {}");
    await c.addCookies([{ name: 'qw_session', value: cookie, url: BASE }]);
    const p = await c.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    return p;
  };
  // 방은 소켓으로 만들고 브라우저가 이어받는다
  const { io } = await import('socket.io-client');
  const sock = async (cookie) => { const s = io(BASE, { transports: ['websocket'], extraHeaders: { cookie: `qw_session=${cookie}` } }); const st = {}; s.on('room.state', (x) => { st.snap = x; st.bot = x.bot; st.view = x.draw ?? st.view; }); s.on('room.bot', (x) => (st.bot = x)); s.on('draw.state', (x) => (st.view = x.draw)); await new Promise((r) => s.on('connect', r)); return [s, st]; };
  let [S, H] = await sock(C[0]);
  S.emit('room.create', { title: '도담 시험 방', kind: 'draw', maxPlayers: 8 });
  await until(() => H.snap, 5000, '방');
  const id = H.snap.room.id;
  S.emit('lobby.updateSettings', { questionCount: 5, mode: 'draw', minigameRounds: 10 });
  await sleep(300);
  S.close();
  const G = await page(C[1], true, [390, 844]);
  await G.goto(`${BASE}/r/${id}`);
  await G.waitForSelector('.room');

  // ── PC 방장
  let P = await page(C[0], false, PC[0]);
  await P.goto(`${BASE}/r/${id}`);
  await P.waitForSelector('.bot-call-seat');
  ok('부르기 전에 값이 보인다', /10문제 50P/.test(await P.locator('.bot-call-seat').innerText()), await P.locator('.bot-call-seat').innerText());
  await sweep(P, PC, 'call-pc', PC[0], [PC[0], PC[2]]);
  // 개발중 알림
  await setBot({ monthlyUsd: 0 });
  await P.locator('.bot-call-seat').click();
  await P.getByText('현재 개발중인 모드입니다').waitFor();
  await sleep(300);
  await P.screenshot({ path: `${OUT}/dev-pc-1280x720.png` });
  ok('개발중 알림 — 도담은 안 앉고 단추는 그대로', (await P.locator('[data-bot-seat]').count()) === 0 && (await P.locator('.bot-call-seat').count()) === 1);
  await setBot();
  await sleep(4500);
  await P.locator('.bot-call-seat').click();
  await P.waitForSelector('[data-bot-seat]');
  ok('도담 칸 — 값', (await P.locator('[data-bot-note]').innerText()) === '10문제 50P', await P.locator('[data-bot-seat]').innerText());
  await P.locator('[data-bot-seat]').click();
  await P.waitForSelector('[data-bot-panel]');
  await sweep(P, PC, 'panel-off-pc', PC[0], [PC[0]]);
  await P.locator('[data-bot-order-on=true]').click();
  await sleep(200);
  ok('특별 주문을 고르면 바로 쓸 수 있다', await P.locator('.bot-order').evaluate((e) => document.activeElement === e));
  await P.locator('.bot-order').fill('사투리 쓰는 동네 할머니. 다들 손주처럼 챙기고, 그림엔 꼭 꽃을 넣는다. 놀리면 등짝을 때리는 시늉을 한다');
  await sleep(700);
  await sweep(P, PC, 'panel-on-pc', PC[0], [PC[0], PC[2]]);
  await P.keyboard.press('Escape');
  await sleep(300);
  ok('Esc 로 닫힘 · 칸에 특별 주문', (await P.locator('[data-bot-panel]').count()) === 0 && /특별 주문/.test(await P.locator('[data-bot-note]').innerText()), await P.locator('[data-bot-note]').innerText());
  await sweep(P, PC, 'seat-order-pc', PC[0], [PC[0]]);
  ok('손님 화면에 주문이 없다', !(await G.content()).includes('할머니'));
  // 닫기 직전에 친 글도 저장된다
  await P.locator('[data-bot-seat]').click();
  await P.locator('.bot-order').fill('다섯 살 꼬마');
  await P.locator('.bot-modal .pop-head button').click();
  await sleep(300);
  await P.locator('[data-bot-seat]').click();
  ok('닫기 직전 글도 저장', (await P.locator('.bot-order').inputValue()) === '다섯 살 꼬마', await P.locator('.bot-order').inputValue());
  await P.locator('[data-bot-order-on=false]').click();
  await sleep(600);
  await P.keyboard.press('Escape');
  await sleep(200);
  ok('끄면 — 글은 남고 칸에서 빠진다', !/특별/.test(await P.locator('[data-bot-note]').innerText()));
  // 모자람
  await P.getByRole('button', { name: '게임 시작' }).click();
  await P.getByText('포인트가 28P 모자라요').waitFor();
  await sleep(300);
  await P.screenshot({ path: `${OUT}/short-pc-1280x720.png` });
  ok('모자람 — 시작 안 함', (await P.locator('.room').getAttribute('data-state')) === 'LOBBY');
  await P.context().close();

  // ── 휴대폰 방장
  const M = await page(C[0], true, [390, 844]);
  await M.goto(`${BASE}/r/${id}`);
  await M.waitForSelector('#people-btn');
  await M.locator('#people-btn').click();
  await M.waitForSelector('.people-modal [data-bot-seat]');
  await sweep(M, MO, 'people-m', [390, 844], [MO[2]]);
  await M.locator('.people-modal [data-bot-seat] button').click();
  await M.waitForSelector('[data-bot-panel]');
  await M.locator('[data-bot-order-on=true]').click();
  await M.locator('.bot-order').fill('');
  await sleep(300);
  await sweep(M, [...MO, ...TA], 'panel-m', [390, 844], [MO[0], MO[2], MO[3], TA[0]]);
  await M.locator('[data-bot-out]').click();
  await M.getByRole('button', { name: '내보내기' }).last().click();
  await sleep(500);
  await M.locator('#people-btn').click();
  await M.waitForSelector('.bot-call-row');
  await sweep(M, MO, 'call-m', [390, 844], [MO[0], MO[2]]);
  await setBot({ monthlyUsd: 0 });
  await M.locator('.bot-call-row').click();
  await M.getByText('현재 개발중인 모드입니다').waitFor();
  await sleep(300);
  await M.screenshot({ path: `${OUT}/dev-m-390x844.png` });
  await setBot();
  await M.locator('.bot-call-row').click();
  await M.waitForSelector('.people-modal [data-bot-seat]');
  await M.keyboard.press('Escape');
  await M.context().close();

  // ── 한 판: 4문제 20P → 도담이 말하고 두 문제 뒤 방장이 끝냄
  [S, H] = await sock(C[0]);
  S.emit('room.join', { roomId: id });
  await until(() => H.snap, 5000, '다시 붙음');
  S.emit('lobby.updateSettings', { questionCount: 5, mode: 'draw', minigameRounds: 4 });
  await sleep(300);
  S.emit('game.start', {});
  await until(() => H.view?.phase === 'draw', 12000, '시작');
  S.emit('draw.stroke', { id: 'a', color: '#2563eb', width: 8, pts: [200, 200, 500, 700, 800, 200] });
  S.emit('chat.send', { text: '도담아 뭐 같아?', epoch: null });
  await sleep(2600);
  S.emit('draw.giveUp', {});
  await until(() => H.view?.round === 2 && H.view.phase === 'draw', 9000, '둘째');
  S.emit('draw.testStep', {});
  await until(() => H.view?.round === 3 && H.view.phase === 'draw', 9000, '셋째');
  S.emit('host.forceEnd', {});
  await sleep(900);
  S.close();
  P = await page(C[0], false, PC[0]);
  await P.goto(`${BASE}/r/${id}`);
  await P.waitForSelector('[data-bot-points]');
  ok('결과 — 낸 방장에게 한 줄', (await P.locator('[data-bot-points]').innerText()) === '10P 썼어요 · 10P 돌려받았어요', await P.locator('[data-bot-points]').innerText());
  await sweep(P, PC, 'result-pc', PC[0], [PC[0], PC[2]]);
  ok('다른 사람 결과에는 없다', (await G.locator('.result-card').count()) === 1 && (await G.locator('[data-bot-points]').count()) === 0);
  await P.context().close();
  const M2 = await page(C[0], true, [390, 844]);
  await M2.goto(`${BASE}/r/${id}`);
  await M2.waitForSelector('[data-bot-points]');
  await sweep(M2, [...MO, ...TA], 'result-m', [390, 844], [MO[0], MO[2]]);

  // ── 관리 페이지(실 서버와 같은 역할)
  await db.query(`DELETE FROM bot_usage`);
  const kinds = [['말', 'claude-opus-5-6', 940, 0.0068, 0.9], ['밑그림', 'claude-sonnet-5-6', 96, 0.018, 0.4], ['듣기', 'claude-haiku-5-5', 1320, 0.0002, 0.9], ['새 눈', 'claude-sonnet-5-6', 60, 0.0022, 0], ['투표', 'claude-opus-5-6', 24, 0.011, 0], ['주문 풀기', 'claude-sonnet-5-6', 7, 0.003, 0]];
  await db.query(`INSERT INTO bot_games (game_id, questions, price, price_unit, order_price, ordered, order_text, paid, played, charged, settled_at) SELECT 800000000 + g, 10, 5, 'question', 0, false, '비밀 주문', 50, 8, 40, now() FROM generate_series(1, 24) g`);
  for (const [k, m, n, u, c] of kinds) await db.query(`INSERT INTO bot_usage (game_id, kind, model, input, output, cache_write, cache_read, usd, ms) SELECT 800000001 + (g % 24), $1, $2, 10, 100, ($5::float * -1000 + 1000)::int, ($5::float * 1000)::int, $4, 2000 FROM generate_series(1, $3::int) g`, [k, m, n, u, c]);
  const [{ makeApp }, { makeDb }, { makeGame }, { makeRunner }, { makeSetupToken }] = await Promise.all(['app', 'db', 'game', 'commands', 'auth'].map((m) => import(`../admin/dist/${m}.js`)));
  adb = makeDb(`${slot.dbUrl}?options=-c%20role%3Dquiz_admin`, 3);
  await adb.query(`SELECT order_text FROM bot_games LIMIT 1`).then(() => ok('관리 역할은 주문 글을 못 읽는다', false), () => ok('관리 역할은 주문 글을 못 읽는다', true));
  const dataDir = mkdtempSync(path.join(tmpdir(), 'r180-admin-'));
  const cfg = { port: APORT, host: '127.0.0.1', databaseUrl: '', hosts: ['localhost'], gameUrl: BASE, internalSecret: SECRET, sessionSecret: 's'.repeat(48), cookieSecure: false, dataDir, planDir: dataDir, cmdMode: 'fake', desktopMac: '', webDir: path.resolve('admin/dist/web'), failDelayMs: 0, vapidPublic: '', vapidPrivate: '', vapidSubject: '', pushTestHosts: [], alertEveryMs: 0 };
  admin = makeApp({ cfg, db: adb, game: makeGame(BASE, SECRET), run: makeRunner('fake') }).listen(APORT, '127.0.0.1');
  const token = await makeSetupToken(adb), PW = 'r180-Shots-pass-1', head = { 'content-type': 'application/json', origin: ABASE };
  await fetch(`${ABASE}/api/auth/setup`, { method: 'POST', headers: head, body: JSON.stringify({ token, password: PW, password2: PW }) });
  const r = await fetch(`${ABASE}/api/auth/login`, { method: 'POST', headers: head, body: JSON.stringify({ password: PW }) });
  const ck = (r.headers.getSetCookie?.() ?? []).map((x) => x.split(';')[0]);
  const adminPage = async (size) => { const c = await browser.newContext({ viewport: { width: size[0], height: size[1] } }); c.setDefaultTimeout(8000); await c.addCookies(ck.map((x) => ({ name: x.split('=')[0], value: x.slice(x.indexOf('=') + 1), url: ABASE }))); const p = await c.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(`${ABASE}/ops/bot`); await p.waitForSelector('[data-qa-bot-money]'); await sleep(400); return p; };
  for (const [n, z] of [['pc', [1280, 900]], ['m', [390, 844]]]) {
    const p = await adminPage(z);
    ok(`관리 ${n} — 쓴 돈 · 한도 · 게임 · 문제당 · 갈래`, /\$8\.\d\d[\s\S]*\/ \$80[\s\S]*25번[\s\S]*194개[\s\S]*\$0\.04\d[\s\S]*970P[\s\S]*말[\s\S]*940[\s\S]*89%/.test(await p.locator('[data-qa-bot-money]').innerText()), await p.locator('[data-qa-bot-money]').innerText());
    const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    ok(`관리 ${n} — 옆으로 안 넘침`, over <= 0, over);
    await p.screenshot({ path: `${OUT}/admin-${n}-${z[0]}x${z[1]}.png`, fullPage: true });
    if (n === 'pc') {
      await p.locator('[data-qa-bot=cycle]').fill('29');
      await p.locator('[data-qa-bot-save]').click();
      await p.getByText('1 ~ 28').waitFor();
      await p.locator('[data-qa-bot=cycle]').fill('15');
      await p.locator('[data-qa-bot-orders=false]').click();
      await p.locator('[data-qa-bot-save]').click();
      await p.getByText('저장했어요').waitFor();
      const v = (await db.query(`SELECT value FROM game_settings WHERE key = 'bot'`)).rows[0].value;
      ok('관리 — 시작하는 날 · 주문 칸 저장', v.cycleDay === 15 && v.orders === false, v);
    }
    await p.context().close();
  }
  // 막힘 — 진짜 까닭과 알림
  await db.query(`INSERT INTO game_settings (key, value) VALUES ('bot_state', '{"why":"credit","since":1}') ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`);
  const p = await adminPage([390, 844]);
  ok('관리 — 진짜 까닭', /API 크레딧이 떨어졌어요/.test(await p.locator('[data-qa-bot-money]').innerText()));
  await p.screenshot({ path: `${OUT}/admin-shut-m-390x844.png` });
  const { botAlert, deliver } = await import('../admin/dist/alerts.js');
  const { readBotState } = await import('../admin/dist/routes/bot.js');
  const a = botAlert(await readBotState(adb)), d1 = await deliver(adb, null, a), d2 = await deliver(adb, null, a);
  ok('알림은 한 번만', d1.saved === 1 && d2.saved === 0, { a, d1, d2 });
} catch (e) { ok('끝까지', false, String(e.stack).slice(0, 600)); }
ok('화면 오류 0', errs.length === 0, errs.slice(0, 3));
console.log(`\n${pass}/${pass + fail} 통과`);
await browser?.close();
admin?.close();
await adb?.end?.().catch(() => undefined);
srv.kill();
await sleep(400);
await db.end();
await slot.release();
process.exit(fail ? 1 : 0);
