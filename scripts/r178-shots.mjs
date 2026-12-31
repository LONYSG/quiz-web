// =============================================================================
// ★★★ R178 — 화면 검사 · 사진 (먼저 npm run build · build:admin)
//   node scripts/r178-shots.mjs            빈 임시 DB(quizweb_r178) + 게임 서버(3178) + 관리 프로그램(4178 · quiz_admin 역할)
//   관리 페이지에서 켬 → 열려 있는 로비에 단추가 뜸 → 부르기 → 10명 방 → 빼기 → 끔. PC · 휴대폰 · 태블릿 크기마다 스크롤 · 칸 크기 · 잘림을 잰다
//   사진 docs/design/r178/
// =============================================================================
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import pg from 'pg';
import { chromium } from 'playwright';
import { io } from 'socket.io-client';
import { DEV_DATABASE_URL } from './test-db.mjs';

const DB = 'quizweb_r178', urlOf = (d) => DEV_DATABASE_URL.replace(/[^/]+$/, d), URL_ = urlOf(DB);
const PORT = 3178, APORT = 4178, BASE = `http://localhost:${PORT}`, ABASE = `http://localhost:${APORT}`;
const SECRET = 'r178-shots-internal-secret-0123456789abcdef', OUT = process.env.SHOT_OUT ?? 'docs/design/r178';
mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? (pass += 1) : (fail += 1); console.log(`  ${c ? 'OK  ' : 'FAIL'}  ${n}${c || d === '' ? '' : `  — ${(typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 600)}`}`); };
const open = async (u) => { const c = new pg.Client({ connectionString: u }); await c.connect(); return c; };
const PC = [[1280, 720], [1536, 864], [1920, 1080], [2560, 1440]];
const MO = [[360, 600], [360, 640], [390, 844], [430, 932]];

const root = await open(urlOf('postgres'));
await root.query(`DROP DATABASE IF EXISTS ${DB} WITH (FORCE)`);
await root.query(`CREATE DATABASE ${DB}`);
let game, browser, admin, adb, db;
try {
  await new Promise((r) => spawn(process.execPath, ['scripts/migrate.mjs'], { env: { ...process.env, DATABASE_URL: URL_ } }).on('close', r));
  db = await open(URL_);
  // 실 서버처럼 관리 역할 파일을 깐다(비밀번호 줄은 뺀다 — 역할은 이 PC 에 이미 있다)
  await db.query(readFileSync('ops/server/admin-role.sql', 'utf8').split('\n').filter((l) => !l.startsWith('--') && !l.includes('\\gexec') && !l.includes(":'pw'")).join('\n').replaceAll(':"db"', DB).replaceAll(':"owner"', 'quiz'));
  let out = '';
  game = spawn(process.execPath, ['server/dist/index.js'], { env: { ...process.env, DATABASE_URL: URL_, QUIZ_TEST_SERVER: '1', PORT: String(PORT), GONGBANG: '1', SOLO: '1', BOT_BRAIN: 'fake', BELT: '1', SESSION_SECRET: 'r178-shots-session-0123456789abcdef', ADMIN_INTERNAL_SECRET: SECRET } });
  for (const s of [game.stdout, game.stderr]) s.on('data', (d) => (out += d));
  for (let i = 0; i < 80 && !(await fetch(`${BASE}/healthz`).then((r) => r.ok).catch(() => false)); i += 1) await sleep(250);

  // 관리 프로그램 — 실 서버와 같은 DB 역할로(권한이 모자라면 여기서 드러난다)
  const [{ makeApp }, { makeDb }, { makeGame }, { makeRunner }, { makeSetupToken }] = await Promise.all(['app', 'db', 'game', 'commands', 'auth'].map((m) => import(`../admin/dist/${m}.js`)));
  adb = makeDb(`${URL_}?options=-c%20role%3Dquiz_admin`, 3);
  const dataDir = mkdtempSync(path.join(tmpdir(), 'r178-admin-'));
  const cfg = { port: APORT, host: '127.0.0.1', databaseUrl: '', hosts: ['localhost'], gameUrl: BASE, internalSecret: SECRET, sessionSecret: 's'.repeat(48), cookieSecure: false, dataDir, planDir: dataDir, cmdMode: 'fake', desktopMac: '', webDir: path.resolve('admin/dist/web'), failDelayMs: 0, vapidPublic: '', vapidPrivate: '', vapidSubject: '', pushTestHosts: [], alertEveryMs: 0 };
  admin = makeApp({ cfg, db: adb, game: makeGame(BASE, SECRET), run: makeRunner('fake') }).listen(APORT, '127.0.0.1');
  const token = await makeSetupToken(adb);
  const PW = 'r178-Shots-pass-1';
  await fetch(`${ABASE}/api/auth/setup`, { method: 'POST', headers: { 'content-type': 'application/json', origin: ABASE }, body: JSON.stringify({ token, password: PW, password2: PW }) });
  let r = await fetch(`${ABASE}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json', origin: ABASE }, body: JSON.stringify({ password: PW }) });
  const acookie = (r.headers.getSetCookie?.() ?? []).map((x) => x.split(';')[0]);
  ok('관리 로그인', r.ok && acookie.length > 0, r.status);

  // 계정 — 방장(지인) · 손님 눈 · 나머지 8(가장 긴 이름 섞음)
  const mk = async (i, nick) => {
    const s = await fetch(`${BASE}/api/auth/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId: `r178u${i}`, password: 'uic1234', nickname: nick }) });
    const cookie = /qw_session=([^;]*)/.exec(s.headers.get('set-cookie') ?? '')?.[1];
    await fetch(`${BASE}/api/me/grants/claim`, { method: 'POST', headers: { cookie: `qw_session=${cookie}` } }); // 가입 선물 창이 화면을 덮지 않게
    return { nick, cookie };
  };
  const names = ['찬찬찬', '도담', '가장긴닉네임열글자다', '민트', '초코', '가나다라마바사아자차', 'abcdefghij', '별', '하늘이', '구름'];
  const us = [];
  for (let i = 0; i < 10; i += 1) us.push(await mk(i, names[i]));
  await db.query(`UPDATE accounts SET is_friend = (login_id = 'r178u0')`);
  ok('계정 10', us.every((u) => u.cookie), us.map((u) => !!u.cookie));

  browser = await chromium.launch();
  const CLICK = 6000; // 못 누르면 오래 기다리지 않고 멈춘다
  const ctxOf = async (cookie, mobile) => {
    const c = await browser.newContext(mobile ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 720 } });
    c.setDefaultTimeout(CLICK);
    await c.addInitScript("try { for (const k of ['tourSeen','emojiHelpDismissed','emojiDemoSeen']) localStorage.setItem('qw.flag.' + k, '1'); } catch {}");
    await c.addCookies([{ name: 'qw_session', value: cookie, url: BASE }]);
    return c;
  };
  const shot = (p, n) => p.screenshot({ path: `${OUT}/${n}.png` });
  /** 화면 스크롤 · 봇 칸이 사람 칸과 같은 크기 · 이름 · 딱지가 칸 안 · 줄 세로 가운데 */
  const measure = (p) => p.evaluate(() => {
    const se = document.scrollingElement, R = (e) => e.getBoundingClientRect(), bad = [];
    if (se.scrollHeight > innerHeight + 1 || se.scrollWidth > innerWidth + 1) bad.push(`화면 스크롤 ${se.scrollWidth - innerWidth}/${se.scrollHeight - innerHeight}`);
    const vis = (e) => e && R(e).width > 0 && getComputedStyle(e).visibility !== 'hidden';
    const row = (root, inner) => {
      const box = R(root);
      const kids = [...root.querySelectorAll(inner)].filter(vis).map(R);
      for (const k of kids) if (k.left < box.left - 0.5 || k.right > box.right + 0.5 || k.top < box.top - 0.5 || k.bottom > box.bottom + 0.5) bad.push('칸 밖');
      const mids = kids.map((k) => (k.top + k.bottom) / 2);
      return Math.max(...mids) - Math.min(...mids);
    };
    const seat = document.querySelector('.seat-card[data-bot-seat]'), call = document.querySelector('.bot-call-seat'), person = document.querySelector('.seat-card[data-account]');
    for (const s of [seat, call]) if (vis(s) && vis(person)) for (const k of ['width', 'height']) if (Math.abs(R(s)[k] - R(person)[k]) > 1) bad.push(`칸 ${k} ${R(s)[k]} ≠ ${R(person)[k]}`);
    if (vis(seat)) { const d = row(seat, '.avatar, .seat-nick, .badge'); if (d > 1.5) bad.push(`줄 가운데 차 ${d}`); }
    const pop = document.querySelector('.people-modal');
    if (pop) {
      if (pop.scrollHeight > pop.clientHeight + 1) bad.push(`창 스크롤 ${pop.scrollHeight - pop.clientHeight}`);
      if (R(pop).top < 0 || R(pop).bottom > innerHeight + 1) bad.push(`창이 화면 밖 ${R(pop).top}~${R(pop).bottom}`);
      const rows = [...pop.querySelectorAll('.people-row')].map(R);
      if (rows.some((x) => Math.abs(x.left - rows[0].left) > 1 || Math.abs(x.width - rows[0].width) > 1)) bad.push('줄 폭 다름');
      const b = pop.querySelector('[data-bot-call]');
      if (b && (R(b).height < 40 || Math.abs(R(b).width - rows[0].width) > 1)) bad.push(`부르기 ${R(b).width}×${R(b).height} 줄 ${rows[0].width}`);
    }
    return bad;
  });
  /** 참여자 창은 아주 작은 폰 + 10줄이면 전부터 창 안에서 스크롤된다(docs/29 "뜻한 칸 안 스크롤" people) → 사람 10명일 때보다 길지 않으면 통과 */
  const tenPeople = {};
  const popOver = (p) => p.evaluate(() => { const e = document.querySelector('.people-modal'); return e ? e.scrollHeight - e.clientHeight : 0; });
  const sweep = async (p, sizes, name, shotAt) => {
    const bad = [];
    for (const [w, h] of sizes) {
      await p.setViewportSize({ width: w, height: h });
      await sleep(260);
      const m = (await measure(p)).filter((x) => !(x.startsWith('창 스크롤') && Number(x.slice(6)) <= (tenPeople[`${w}x${h}`] ?? 0)));
      if (m.length) bad.push(`${w}×${h}: ${m.join(', ')}`);
      if (shotAt.includes(w)) await shot(p, `${name}-${w}x${h}`);
    }
    ok(`${name} — ${sizes.length}크기(스크롤 0 · 칸 같음 · 잘림 없음)`, bad.length === 0, bad);
  };

  // ── 방: 방장(PC) + 손님(휴대폰)
  const host = await (await ctxOf(us[0].cookie, false)).newPage();
  const errs = [];
  host.on('pageerror', (e) => errs.push(e.message));
  await host.goto(BASE);
  const s0 = io(BASE, { transports: ['websocket'], extraHeaders: { cookie: `qw_session=${us[0].cookie}` } });
  let snap = null;
  s0.on('room.state', (x) => (snap = x));
  await new Promise((r2) => s0.on('connect', r2));
  s0.emit('room.create', { title: '도담 시험 방', kind: 'draw', maxPlayers: 10 });
  for (let i = 0; i < 40 && !snap; i += 1) await sleep(100);
  const roomId = snap.room.id;
  s0.emit('lobby.updateSettings', { questionCount: 5, mode: 'draw', minigameRounds: 10 });
  await sleep(200);
  await host.goto(`${BASE}/r/${roomId}`); // 방장이 브라우저로 이어받는다
  await host.waitForSelector('.seats .seat-card[data-account]');
  const guest = await (await ctxOf(us[1].cookie, true)).newPage();
  guest.on('pageerror', (e) => errs.push(e.message));
  await guest.goto(`${BASE}/r/${roomId}`);
  await guest.waitForSelector('#people-btn');
  await sleep(500);
  ok('꺼짐 — 방장 화면에 흔적 없음', (await host.locator('[data-bot-call], [data-bot-seat], [data-bot-badge]').count()) === 0 && !/도담 부르기|AI/.test(await host.locator('.room').innerText()));
  await shot(host, 'lobby-off-host-1280x720');

  // 잣대 — 도담 없이 사람 10명(가장 긴 상태)일 때 참여자 창
  const ten = [];
  for (let i = 2; i < 10; i += 1) {
    const s = io(BASE, { transports: ['websocket'], extraHeaders: { cookie: `qw_session=${us[i].cookie}` } });
    ten.push(s);
    await new Promise((r2) => s.on('connect', r2));
    s.emit('room.join', { roomId });
    await sleep(100);
  }
  await sleep(300);
  await guest.click('#people-btn');
  await guest.waitForSelector('.people-modal');
  for (const [w, h] of MO) { await guest.setViewportSize({ width: w, height: h }); await sleep(200); tenPeople[`${w}x${h}`] = await popOver(guest); }
  await guest.keyboard.press('Escape');
  console.log('  (잣대) 사람 10명 참여자 창 안 스크롤', JSON.stringify(tenPeople));
  for (const s of ten) { s.emit('room.leave', {}); await sleep(60); s.close(); }
  await sleep(300);

  // ── 관리 페이지에서 켜기
  const actx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await actx.addCookies(acookie.map((c) => ({ name: c.split('=')[0], value: c.slice(c.indexOf('=') + 1), url: ABASE })));
  const ap = await actx.newPage();
  ap.on('pageerror', (e) => errs.push(`admin ${e.message}`));
  await ap.goto(`${ABASE}/ops/bot`);
  await ap.waitForSelector('[data-qa-bot-page]');
  ok('관리 — 처음 값(꺼짐 · 5 · 0 · 80 · 모델 셋)', (await ap.locator('[data-qa-bot-open=off]').getAttribute('aria-pressed')) === 'true' && (await Promise.all(['price', 'order', 'monthly', 'talk', 'sketch', 'listen'].map((k) => ap.locator(`[data-qa-bot=${k}]`).inputValue()))).join() === '5,0,80,claude-opus-5-6,claude-sonnet-5-6,claude-haiku-5-5');
  const save = async () => { await ap.click('[data-qa-bot-save]'); await sleep(500); return ap.locator('[data-qa-bot-page]').innerText(); };
  await ap.fill('[data-qa-bot=price]', '-3');
  ok('관리 — 음수 거절(서버)', /0 ~ 1000 사이 정수/.test(await save()));
  await ap.fill('[data-qa-bot=price]', '5');
  await ap.fill('[data-qa-bot=talk]', '');
  ok('관리 — 빈 모델 이름 거절', /말 모델 이름/.test(await save()));
  await ap.fill('[data-qa-bot=talk]', 'claude-opus-5-6');
  await ap.click('[data-qa-bot-open=owner]');
  ok('관리 — 나만인데 계정 없음 거절', /계정을 정해야/.test(await save()));
  await ap.fill('[data-qa-bot=owner]', 'r178u1');
  ok('관리 — 지인 아닌 계정 거절', /지인 계정만/.test(await save()));
  ok('거절된 값은 저장되지 않음', (await db.query(`SELECT count(*)::int n FROM game_settings`)).rows[0].n === 0);
  await ap.fill('[data-qa-bot=owner]', 'r178u0');
  await ap.fill('[data-qa-bot=monthly]', '60');
  const saved = await save();
  await sleep(300);
  ok('관리 — 저장 → 열려 있던 로비에 바로 단추(서버를 다시 켜지 않음)', /저장했어요/.test(saved) && (await host.locator('.bot-call-seat').count()) === 1, saved.slice(-80));
  const au = (await db.query(`SELECT action, summary, ok FROM admin_audit WHERE action = '도담 설정' ORDER BY id`)).rows;
  ok('운영 기록 — 거절 넷 · 저장 하나(앞뒤 값)', au.length === 5 && au.filter((x) => !x.ok).length === 4 && /캐치마인드 꺼짐.*라이어 꺼짐.*80달러.*→ 캐치마인드 나만.*라이어 꺼짐.*60달러/.test(au.at(-1).summary), au);
  // ★ R183 — 라이어 게임은 여는 범위 · 값이 따로
  await ap.click('[data-qa-bot-liar-open=friends]');
  await ap.fill('[data-qa-bot=liar-price]', 'x');
  ok('관리 — 라이어 값이 이상하면 거절', /라이어 게임의 부르기 값/.test(await save()));
  await ap.fill('[data-qa-bot=liar-price]', '9');
  await save();
  const kept = (await db.query(`SELECT value FROM game_settings WHERE key = 'bot'`)).rows[0].value;
  ok('관리 — 라이어만 따로 저장 · 캐치마인드 값은 그대로', kept.liar.open === 'friends' && kept.liar.price === 9 && kept.open === 'owner' && kept.price === 5, kept);
  await ap.click('[data-qa-bot-liar-open=off]');
  await save();
  const aScroll = [];
  for (const [w, h] of [[1280, 800], [1920, 1080], [360, 640], [390, 844]]) {
    await ap.setViewportSize({ width: w, height: h });
    await sleep(300);
    if (await ap.evaluate(() => document.scrollingElement.scrollWidth > innerWidth + 1)) aScroll.push(w);
    if (w > 1000) { const d = await ap.evaluate(() => { const a = [...document.querySelectorAll('.qa-bot .qa-box')].map((e) => e.getBoundingClientRect()), b = document.querySelector('[data-qa-bot-save]').getBoundingClientRect(); return Math.max(Math.abs(b.left - Math.min(...a.map((r) => r.left))), Math.abs(b.right - Math.max(...a.map((r) => r.right)))); }); if (d > 1) aScroll.push(`저장 줄 ${d}`); }
    await ap.screenshot({ path: `${OUT}/admin-bot-${w}x${h}.png`, fullPage: true });
  }
  ok('관리 화면 — 가로 넘침 없음', aScroll.length === 0, aScroll);

  // ── 로비: 단추 → 부르기
  ok('손님 화면에는 단추가 없다', (await guest.locator('[data-bot-call]').count()) === 0);
  await sweep(host, PC, 'lobby-call-host', [1280, 1920]);
  await host.setViewportSize({ width: 1280, height: 720 });
  await host.click('.bot-call-seat');
  await host.waitForSelector('.seat-card[data-bot-seat]');
  ok('부르면 — 칸에 이름 · AI 딱지 · 머리 줄 3 / 10', /도담\s*AI/.test(await host.locator('.seat-card[data-bot-seat]').innerText()) && /3 \/ 10명 \(접속 2명, AI 1\)/.test(await host.locator('.room-count').innerText()), await host.locator('.room-count').innerText());
  await sweep(host, PC, 'lobby-bot-host', [1280, 1920]);
  // 손님 눈(휴대폰) — 로비 · 참여자 창
  await sweep(guest, MO, 'lobby-bot-guest-m', [390]);
  await guest.click('#people-btn');
  await guest.waitForSelector('.people-modal');
  ok('손님 참여자 창 — 도담 줄은 누를 수 없다', (await guest.locator('li[data-bot-seat]').count()) === 1 && (await guest.locator('li[data-bot-seat] button').count()) === 0);
  await sweep(guest, MO, 'people-bot-guest-m', [390]);
  await guest.keyboard.press('Escape');

  // ── 10명 꽉 찬 방(사람 9 + 도담)
  const socks = [];
  for (let i = 2; i < 9; i += 1) {
    const s = io(BASE, { transports: ['websocket'], extraHeaders: { cookie: `qw_session=${us[i].cookie}` } });
    socks.push(s);
    await new Promise((r2) => s.on('connect', r2));
    s.emit('room.join', { roomId });
    await sleep(120);
  }
  let full = null;
  const s9 = io(BASE, { transports: ['websocket'], extraHeaders: { cookie: `qw_session=${us[9].cookie}` } });
  socks.push(s9);
  s9.on('error', (e) => (full = e.message));
  await new Promise((r2) => s9.on('connect', r2));
  s9.emit('room.join', { roomId });
  await sleep(500);
  ok('사람 9 + 도담 = 꽉 참 · 열 번째 사람은 못 들어옴', /가득/.test(full ?? '') && (await host.locator('.seat-card[data-account]').count()) === 9 && (await host.locator('.seat-card.empty').count()) === 0, full);
  await sweep(host, PC, 'full-host', [1280, 1920]);
  await guest.click('#people-btn');
  await sweep(guest, MO, 'full-people-guest-m', [360, 390]);
  await guest.keyboard.press('Escape');
  await sweep(guest, MO, 'full-guest-m', [390]);
  // 키보드 올림(보이는 높이가 줄어든 꼴)
  await guest.setViewportSize({ width: 390, height: 844 });
  await guest.click('[data-chat-input]');
  await guest.setViewportSize({ width: 390, height: 480 });
  await sleep(400);
  const kb = await measure(guest);
  ok('휴대폰 키보드 올림(390×480) — 스크롤 0', kb.length === 0, kb);
  await shot(guest, 'full-keyboard-guest-m-390x480');

  // ── 방장 휴대폰 · 태블릿: 9명이 나가고 부르기 줄 · 빼기 창
  for (const s of socks) { s.emit('room.leave', {}); }
  await sleep(300);
  await host.context().close();
  const hm = await (await ctxOf(us[0].cookie, true)).newPage();
  hm.on('pageerror', (e) => errs.push(e.message));
  await hm.goto(`${BASE}/r/${roomId}`);
  await hm.click('#people-btn');
  await hm.waitForSelector('li[data-bot-seat] button');
  await sweep(hm, [...MO, [744, 1003], [1133, 614]], 'people-bot-host-m', [390, 744]);
  await hm.setViewportSize({ width: 390, height: 844 });
  await hm.click('li[data-bot-seat] button');
  await hm.waitForSelector('.confirm-title');
  await sleep(350);
  await shot(hm, 'out-confirm-host-m-390x844');
  await hm.getByRole('button', { name: '내보내기' }).click();
  await sleep(500);
  await hm.click('#people-btn');
  await hm.waitForSelector('.bot-call-row');
  await sweep(hm, MO, 'people-call-host-m', [360, 390]);
  // 9명이 있을 때 부르기 줄(가장 긴 상태)
  for (let i = 2; i < 9; i += 1) { socks[i - 2].emit('room.join', { roomId }); await sleep(120); }
  await sleep(400);
  await sweep(hm, MO, 'people-call-9-host-m', [360]);
  await hm.setViewportSize({ width: 390, height: 844 });
  await hm.click('.bot-call-row');
  await hm.waitForSelector('li[data-bot-seat]');
  ok('휴대폰에서 부르기 → 줄로 앉고 단추는 사라짐', (await hm.locator('.bot-call-row').count()) === 0);

  // ── 목록에서 보이는 꼴(방 밖 사람 — PC)
  const o = await (await ctxOf(us[9].cookie, false)).newPage();
  await o.goto(BASE);
  await sleep(800);
  await o.getByText('캐치마인드').first().click().catch(() => {});
  await sleep(600);
  const rowText = await o.locator('.dir-row').first().innerText().catch(() => '');
  ok('방 목록 줄 — 10/10 · AI 도담 딱지', /10\s*\/10/.test(rowText) && /AI 도담/.test(rowText), rowText);
  await shot(o, 'directory-1280x720');

  // ── 끄기
  await ap.click('[data-qa-bot-open=off]');
  await save();
  await sleep(400);
  ok('끄면 — 로비의 도담이 나가고 흔적 없음', (await hm.locator('[data-bot-seat], [data-bot-call]').count()) === 0);
  const perm = await adb.query(`SELECT 1 FROM chat_logs LIMIT 1`).then(() => 'readable', (e) => e.code);
  ok('관리 DB 역할은 채팅 원문을 못 읽는다(42501)', perm === '42501', perm);
  ok('화면 오류 0', errs.length === 0, errs);
  ok('서버 로그에 채팅 글 · 오류 없음', !/Error|처리 실패/.test(out), out.split('\n').filter((l) => /Error|실패/.test(l)).slice(0, 5));
  for (const s of [...socks, s0]) s.close();
} catch (e) {
  ok('멈춤', false, e.stack);
} finally {
  await browser?.close();
  admin?.close();
  await adb?.end();
  await db?.end();
  game?.kill();
  await sleep(400);
  await root.query(`DROP DATABASE IF EXISTS ${DB} WITH (FORCE)`);
  await root.end();
}
console.log(`\n[결과] ${pass}/${pass + fail} 통과`);
process.exit(fail ? 1 : 0);
