// =============================================================================
// ★★★ R179 — 도담이 낀 캐치마인드 화면 검사 · 사진 (먼저 npm run build) — 검사 DB 사본 · 가짜 머리
//   node scripts/r179-shots.mjs [game|solo]   둘은 나란히 돌려도 된다(포트 · DB 사본이 따로)
//   재는 것: 화면 스크롤 0 · 알약 · 결과가 칸 밖으로 안 나감 · AI 딱지 · 서버가 만든 그림 ↔ 사람 화면 픽셀 견줌. 사진 docs/design/r179/
// =============================================================================
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import pg from 'pg';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { io } from 'socket.io-client';
import { DEFAULT_BOT_SETTINGS } from '../shared/dist/index.js';
import { drawPng } from '../server/dist/draw/raster.js';
import { TEST_DATABASE_URL } from './test-db.mjs';
import { claimParallel } from './ui-check-parallel.mjs';

const part = process.argv[2] ?? 'game', OUT = 'docs/design/r179';
mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? (pass += 1) : (fail += 1); console.log(`  ${c ? 'OK  ' : 'FAIL'}  ${n}${c ? '' : `  — ${(typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 700)}`}`); };
const slot = await claimParallel({ ROOT: path.resolve('.'), candidates: [3101, 3301, 4101, 5101, 6101], templateUrl: TEST_DATABASE_URL, tag: 'r179' });
const BASE = `http://localhost:${slot.port}`;
const db = new pg.Client({ connectionString: slot.dbUrl });
await db.connect();
await db.query(`INSERT INTO game_settings (key, value) VALUES ('bot', $1::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [JSON.stringify({ ...DEFAULT_BOT_SETTINGS, price: 0, open: 'friends' })]);
const srv = spawn(process.execPath, ['server/dist/index.js'], { env: { ...process.env, DATABASE_URL: slot.dbUrl, QUIZ_TEST_SERVER: '1', PORT: String(slot.port), GONGBANG: '1', BELT: '1', SESSION_SECRET: 'r179-shots-session-0123456789abcdef', BOT_BRAIN: 'fake', MINIGAME_TEST_STEP: '1', DRAW_TURN_ORDER: 'join', DRAW_REVEAL_MS: '6000', DRAW_KING_MS: '40000' } });
let log = '';
for (const s of [srv.stdout, srv.stderr]) s.on('data', (d) => (log += d));
let browser;
const errs = [];
const until = async (f, ms, what) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f()) return; await sleep(50); } throw new Error(`기다리다 끝남: ${what}`); };
const PC = [[1280, 720], [1920, 1080]], MO = [[360, 640], [390, 844], [390, 480]], TA = [[744, 1003], [1133, 614]];
/** 화면 스크롤 · 알약 · 결과 칸이 부모 밖 · 글 잘림 */
const measure = (p) => p.evaluate(() => {
  const se = document.scrollingElement, R = (e) => e.getBoundingClientRect(), bad = [];
  if (se.scrollHeight > innerHeight + 1 || se.scrollWidth > innerWidth + 1) bad.push(`화면 스크롤 ${se.scrollWidth - innerWidth}/${se.scrollHeight - innerHeight}`);
  const inBox = (e, box, n) => { const a = R(e), b = R(box); if (a.width && (a.left < b.left - 1 || a.right > b.right + 1 || a.top < b.top - 1 || a.bottom > b.bottom + 1)) bad.push(`${n} 밖 ${Math.round(a.left - b.left)},${Math.round(a.top - b.top)},${Math.round(b.right - a.right)},${Math.round(b.bottom - a.bottom)}`); };
  const wrap = document.querySelector('.draw-wrap');
  if (wrap) for (const e of wrap.querySelectorAll('.draw-turn-pill, .draw-bubble')) inBox(e, wrap, '알약 · 말풍선');
  const res = document.querySelector('.result-card');
  if (res) { for (const e of res.querySelectorAll('.solo-draw > *, .next-row > *')) inBox(e, res, '결과 줄'); if (res.scrollHeight > res.clientHeight + 1) bad.push(`결과 카드 스크롤 ${res.scrollHeight - res.clientHeight}`); }
  for (const e of document.querySelectorAll('.king-pick, .solo-draw-label, .draw-turn-pill, .draw-next')) if (R(e).width && e.scrollWidth > e.clientWidth + 1) bad.push(`글 잘림 ${e.textContent}`);
  return bad;
});
const sweep = async (p, sizes, name, back) => {
  const bad = [];
  for (const [w, h] of sizes) {
    await p.setViewportSize({ width: w, height: h });
    await sleep(350);
    await p.mouse.move(1, 1).catch(() => {});
    const m = await measure(p);
    if (m.length) bad.push(`${w}×${h}: ${m.join(', ')}`);
    await p.screenshot({ path: `${OUT}/${name}-${w}x${h}.png` });
  }
  ok(`${name} — ${sizes.length}크기`, bad.length === 0, bad);
  if (back) await p.setViewportSize({ width: back[0], height: back[1] });
};
try {
  await until(() => fetch(`${BASE}/healthz`).then((r) => r.ok).catch(() => false), 20000, '서버');
  const mk = async (i, nick) => {
    const s = await fetch(`${BASE}/api/auth/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId: `r179u${i}${part[0]}`, password: 'uic1234', nickname: nick }) });
    const cookie = /qw_session=([^;]*)/.exec(s.headers.get('set-cookie') ?? '')?.[1];
    await fetch(`${BASE}/api/me/grants/claim`, { method: 'POST', headers: { cookie: `qw_session=${cookie}` } });
    return cookie;
  };
  const cookies = [await mk(0, '방장'), await mk(1, '가장긴닉네임열글자다'), await mk(2, '민트')];
  await db.query(`UPDATE accounts SET is_friend = true WHERE login_id LIKE 'r179u%'`);
  const sock = async (cookie) => {
    const s = io(BASE, { transports: ['websocket'], extraHeaders: { cookie: `qw_session=${cookie}` } });
    const st = { snap: null, view: null, seen: null, result: null, bot: null };
    s.on('room.state', (x) => { st.snap = x; st.view = x.draw; st.bot = x.bot; });
    s.on('room.bot', (x) => (st.bot = x));
    s.on('draw.state', (x) => (st.view = x.draw));
    s.on('game.result', (x) => (st.result = x));
    s.on('draw.testBotSeen', (x) => (st.seen = x.seen));
    await new Promise((r) => s.on('connect', r));
    return [s, st];
  };
  const [S, H] = await sock(cookies[0]);
  S.emit('room.create', { title: '도담과 한 판', kind: 'draw', maxPlayers: 6 });
  await until(() => H.snap, 5000, '방');
  const roomId = H.snap.room.id;
  S.emit('lobby.updateSettings', { questionCount: 5, mode: 'draw', minigameRounds: part === 'solo' ? 2 : 4 });
  browser = await chromium.launch();
  const page = async (cookie, mobile, size) => {
    const c = await browser.newContext({ viewport: { width: size[0], height: size[1] }, ...(mobile ? { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : {}) });
    c.setDefaultTimeout(8000);
    await c.addInitScript("try { for (const k of ['tourSeen','emojiHelpDismissed','emojiDemoSeen']) localStorage.setItem('qw.flag.' + k, '1'); } catch {}");
    await c.addCookies([{ name: 'qw_session', value: cookie, url: BASE }]);
    const p = await c.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${BASE}/r/${roomId}`);
    await p.waitForSelector('.room');
    return p;
  };
  const word = async () => { H.seen = null; S.emit('draw.testBotSeen', {}); await until(() => H.seen, 3000, '머리'); return H.seen.map((x) => JSON.parse(x)).filter((x) => x.kind === 'draw.start').at(-1).words[0].word; };
  const phase = (ph, who) => until(() => H.view?.phase === ph && (who === undefined || H.view.drawer === who), 60000, `${ph} ${who ?? ''}`);
  const bots = (m) => S.emit('draw.testBot', m);

  if (part === 'solo') {
    S.emit('room.botAdd', {});
    await until(() => H.bot?.seat, 3000, '도담');
    bots({ quiet: true, delayMs: 9000, only: 'draw.pick' });
    S.emit('game.start', {});
    await phase('draw', H.snap.me.accountId);
    S.emit('draw.stroke', { id: 'a', color: '#e5383b', width: 14, pts: Array.from({ length: 60 }, (_, i) => [Math.round(500 + 300 * Math.cos(i / 9.5)), Math.round(500 + 260 * Math.sin(i / 9.5))]).flat() });
    S.emit('draw.fill', { id: 'f', x: 500, y: 500, color: '#f6c90e' });
    bots({ say: [{ t: 'guess', x: H.view.keyword }] });
    S.emit('chat.send', { text: '맞혀 봐!', epoch: null });
    await phase('reveal');
    ok('혼자 — 도담이 맞히면 그 자리에서 끝', H.view.botSolved === true && H.view.solved.length === 0);
    await phase('draw', 'bot');
    await sleep(6000);
    S.emit('chat.send', { text: await word(), epoch: null });
    await phase('reveal');
    const n0 = Date.now();
    await until(() => H.result, 12000, '결과');
    ok('혼자 — 투표 없이 결과', !H.result.drawKing && H.result.solo?.pick === 'wait', { ...H.result.solo, t: Date.now() - n0 });
    S.close();
    const pc = await page(cookies[0], false, PC[0]);
    await pc.waitForSelector('[data-solo-draw]');
    if (await pc.locator('[data-solo-pick=wait]').count()) await pc.screenshot({ path: `${OUT}/solo-wait-1280x720.png` });
    const top = () => pc.locator('.next-row').evaluate((e) => e.getBoundingClientRect().top);
    const t0 = await top();
    await pc.waitForSelector('.solo-draw-text', { timeout: 15000 });
    ok('한마디가 와도 단추가 안 밀린다', Math.abs((await top()) - t0) <= 1, [t0, await top()]);
    ok('순위 · 우승 없음 · 둘이 맞힌 수', (await pc.locator('.champion, .rank, .seat-rank').count()) === 0 && /1개 맞힘/.test(await pc.locator('[data-solo-row=me]').innerText()) && /AI[\s\S]*1개 맞힘/.test(await pc.locator('[data-solo-row=bot]').innerText()));
    await sweep(pc, PC, 'solo-result');
    await pc.context().close();
    const m = await page(cookies[0], true, MO[1]);
    await m.waitForSelector('.solo-draw-text');
    await sweep(m, [...MO, ...TA], 'solo-result-m');
    // 로비 — 도담 칸
    await m.getByRole('button', { name: '로비로' }).click();
    await sleep(500);
    await m.setViewportSize({ width: 390, height: 844 });
    ok('혼자 + 도담 — 시작 단추가 켜져 있다', await m.getByRole('button', { name: '게임 시작' }).isEnabled());
    await m.context().close();
    const pc2 = await page(cookies[0], false, PC[0]);
    await pc2.waitForSelector('.seat-card[data-bot-seat]');
    await sweep(pc2, PC, 'lobby-bot');
    ok('도담 칸 — 마우스가 없으면 점선 테두리 없음', (await pc2.locator('.seat-card[data-bot-seat]').evaluate((e) => getComputedStyle(e).outlineStyle)) === 'none');
    await pc2.setViewportSize({ width: 1280, height: 720 });
    await pc2.locator('.seat-card[data-bot-seat]').click();
    await pc2.locator('[data-bot-out]').click(); // ★ R180 — 도담 창 → 묻는 창
    await pc2.locator('[data-kind=bot-out] .primary').click();
    await pc2.waitForSelector('.bot-call-seat');
    ok('부르기 단추 말', (await pc2.locator('.bot-call-seat').innerText()).trim() === '도담 부르기');
  } else {
    const P = await page(cookies[1], false, PC[0]);
    await P.waitForSelector('.room');
    await sleep(400);
    const M = await page(cookies[2], true, MO[1]);
    await sleep(600);
    S.emit('room.botAdd', {});
    await until(() => H.bot?.seat, 3000, '도담');
    bots({ quiet: true });
    S.emit('game.start', {});
    await phase('draw');
    // 1 · 사람(방장) 그림 — 도담 오답 → 알아챔 → 말
    S.emit('draw.stroke', { id: 'a', color: '#2563eb', width: 8, pts: [200, 200, 500, 700, 800, 200] });
    bots({ say: [{ t: 'guess', x: '삼각자' }, { t: 'say', x: '선이 시원시원하네, 이거 어디서 많이 봤는데…' }] });
    S.emit('chat.send', { text: '도담아 뭐 같아?', epoch: null });
    await sleep(2800);
    bots({ say: [{ t: 'guess', x: H.view.keyword }] });
    S.emit('chat.send', { text: '더 그려 줄까', epoch: null });
    await P.waitForSelector('[data-draw-bot-noticed]');
    await Promise.all([P.screenshot({ path: `${OUT}/noticed-1280x720.png` }), M.screenshot({ path: `${OUT}/noticed-m-390x844.png` })]);
    const mm = [await measure(P), await measure(M)];
    ok('알아챔 — 알약이 그림판 안 · 스크롤 0', mm.flat().length === 0, mm);
    const kw = H.view.keyword;
    ok('★ 화면 어디에도 답이 없다', !(await P.locator('body').innerText()).includes(kw) && !(await M.locator('body').innerText()).includes(kw));
    ok('채팅 줄 — 도담에게 AI 딱지 · 프사를 눌러도 아무 창이 없다', (await P.locator('.chat-line [data-bot-badge]').count()) === 2 && (await P.locator('.chat-line [data-person=bot]').count()) === 0, await P.locator('.chat-line').allInnerTexts());
    bots({ say: [{ t: 'say', x: '난 이제 알지롱 ㅎㅎ 다들 힘내' }] });
    S.emit('chat.send', { text: '헐 벌써?', epoch: null });
    await sleep(2700);
    await sweep(P, PC, 'chat', PC[0]);
    await sweep(M, MO, 'chat-m', MO[1]);
    S.emit('draw.giveUp', {});
    // 2 · 3 사람 그림은 넘긴다 → 도담 차례(첫 획까지 4초 떠올림)
    bots({ delayMs: 7000, only: 'draw.start' });
    for (const p of [P, M]) {
      await until(() => H.view?.phase === 'draw' && H.view.round > 1 && H.view.drawer !== H.snap.me.accountId && H.view.drawer !== 'bot', 9000, '다음 그림');
      const r0 = H.view.round;
      const box = await p.locator('[data-draw-canvas]').boundingBox();
      await sleep(2400);
      if (p === P) { await p.mouse.move(box.x + 60, box.y + 60); await p.mouse.down(); for (let i = 1; i < 14; i += 1) await p.mouse.move(box.x + 60 + i * 14, box.y + 60 + (i % 5) * 26); await p.mouse.up(); }
      S.emit('draw.testStep', {});
      await until(() => H.view.round > r0 || H.view.drawer === 'bot', 9000, '넘김');
      await until(() => H.view.phase === 'draw', 9000, '그리기');
    }
    await phase('draw', 'bot');
    await sleep(3300);
    await Promise.all([P.waitForSelector('[data-draw-bot-thinking]'), M.waitForSelector('[data-draw-bot-thinking]')]);
    await Promise.all([P.screenshot({ path: `${OUT}/thinking-1280x720.png` }), M.screenshot({ path: `${OUT}/thinking-m-390x844.png` })]);
    await sleep(16000);
    ok('도담이 그리는 중 — 알약이 사라지고 획이 보인다', (await P.locator('[data-draw-bot-thinking]').count()) === 0 && Number(await P.locator('[data-draw-canvas]').getAttribute('data-strokes')) >= 3);
    await sweep(P, PC, 'bot-draws', PC[0]);
    await sweep(M, [...MO, ...TA], 'bot-draws-m', MO[1]);
    // ★ 서버가 만든 그림 ↔ 사람 화면
    S.emit('state.resync', {});
    await sleep(500);
    const ops = H.view.strokes;
    const human = Buffer.from((await P.evaluate((list) => {
      const G = 1000, c = document.createElement('canvas'); c.width = c.height = G; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, G, G);
      for (const s of list.filter((x) => x.kind !== 'fill')) { const p = s.pts, n = p.length / 2; g.strokeStyle = s.color; g.lineWidth = s.width; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(p[0], p[1]); if (n === 1) g.lineTo(p[0] + 0.01, p[1]); else if (n === 2) g.lineTo(p[2], p[3]); else { for (let i = 1; i < n - 1; i += 1) g.quadraticCurveTo(p[i * 2], p[i * 2 + 1], (p[i * 2] + p[i * 2 + 2]) / 2, (p[i * 2 + 1] + p[i * 2 + 3]) / 2); g.lineTo(p.at(-2), p.at(-1)); } g.stroke(); }
      return c.toDataURL('image/png');
    }, ops)).split(',')[1], 'base64');
    const mine = drawPng(ops.filter((x) => x.kind !== 'fill'), 1000);
    const [A, B] = await Promise.all([human, mine].map((b) => sharp(b).removeAlpha().greyscale().raw().toBuffer()));
    let far = 0, ink = 0;
    for (let i = 0; i < A.length; i += 1) { if (A[i] < 200) ink += 1; if (Math.abs(A[i] - B[i]) > 64) far += 1; }
    ok('서버 그림 = 크롬이 그린 선(많이 다른 픽셀이 먹의 2% 아래)', ink > 1000 && far / ink < 0.02, { ink, far });
    console.log(`      먹 ${ink} · 많이 다른 픽셀 ${far} · 선 ${ops.length}개`);
    await P.waitForTimeout(300);
    const scr = await P.locator('[data-draw-canvas]').screenshot();
    const [l, r] = await Promise.all([sharp(scr).resize(480, 480).png().toBuffer(), sharp(drawPng(ops, 480)).png().toBuffer()]);
    await sharp({ create: { width: 980, height: 480, channels: 3, background: '#888' } }).composite([{ input: l, left: 0, top: 0 }, { input: r, left: 500, top: 0 }]).png().toFile(`${OUT}/raster-left-screen-right-server.png`);
    writeFileSync('tmp/r179/ops.json', JSON.stringify(ops));
    // 정답 → 그림왕
    const w = await word();
    bots({ delayMs: 0, only: 'none' });
    S.emit('chat.send', { text: w, epoch: null });
    await phase('reveal');
    await sleep(500);
    await phase('king');
    await P.waitForSelector('.draw-king');
    await sleep(500);
    // 도담 그림을 보이게
    const showBot = async (p) => { const n = await p.locator('[data-king-mini]').count(); if (n) await p.locator('[data-king-mini]').nth(n - 1).click(); await sleep(400); };
    await showBot(P);
    await showBot(M);
    const botPick = P.locator('.king-pick', { hasText: 'AI 그림은 구경만' });
    ok('그림왕 — 도담 그림은 꺼진 단추', (await botPick.count()) === 1 && (await botPick.isDisabled()), await P.locator('.king-picks').innerText());
    await sweep(P, PC, 'king', PC[0]);
    await sweep(M, [...MO, ...TA], 'king-m', MO[1]);
  }
  ok('화면 오류 없음', errs.length === 0, errs);
} catch (e) {
  ok('끝까지', false, String(e.stack));
  console.log(log.slice(-1500));
} finally {
  await browser?.close();
  srv.kill();
  await db.end();
  await slot.release();
}
console.log(`[${part}] ${pass}/${pass + fail} 통과`);
process.exit(fail ? 1 : 0);
