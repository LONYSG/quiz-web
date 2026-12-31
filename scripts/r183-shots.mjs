// =============================================================================
// ★★★ R183 — 도담이 앉은 라이어 화면 검사 · 사진(먼저 npm run build): 사람 3 · 6 · 9 + 도담 세 방을 나란히(약 1분)
//   node scripts/r183-shots.mjs      재는 것: 화면 스크롤 0 · 판 카드 밖으로 안 나감 · 겹침 0 · 닉네임 잘림 0. 사진 ai-out/photos/R183/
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

// 견줌: node scripts/r183-shots.mjs people — 도담 자리에 사람을 앉혀 같은 상태를 찍는다(사진은 tmp/r183/people)
const PEOPLE = process.argv[2] === 'people', OUT = PEOPLE ? 'tmp/r183/people' : 'ai-out/photos/R183';
mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0;
const table = [];
const ok = (n, c, d = '') => { c ? (pass += 1) : (fail += 1); console.log(`  ${c ? 'OK  ' : 'FAIL'}  ${n}${c ? '' : `  — ${(typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 900)}`}`); };
const until = async (f, ms, what) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f()) return; await sleep(40); } throw new Error(`기다리다 끝남: ${what}`); };
const slot = await claimParallel({ ROOT: path.resolve('.'), candidates: [3101, 3301, 4101, 5101, 6101], templateUrl: TEST_DATABASE_URL, tag: 'r183s' });
const LONG = { say: '가끔 냉장고에서 꺼내 먹는데 식구끼리 꼭 싸우게 되는 그런 맛이에요 정말로요', defense: '저 아니에요 진짜로요 제 설명을 다시 읽어 보세요 이게 라이어 말투입니까' };
const BASE = `http://localhost:${slot.port}`;
const db = new pg.Client({ connectionString: slot.dbUrl });
await db.connect();
await db.query(`INSERT INTO game_settings (key, value) VALUES ('bot', $1::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [JSON.stringify({ ...DEFAULT_BOT_SETTINGS, liar: { ...DEFAULT_BOT_SETTINGS.liar, open: 'friends' } })]);
const srv = spawn(process.execPath, ['server/dist/index.js'], { env: { ...process.env, DATABASE_URL: slot.dbUrl, QUIZ_TEST_SERVER: '1', PORT: String(slot.port), GONGBANG: '1', BELT: '1', SESSION_SECRET: 'r183-shots-session-0123456789abcdef', BOT_BRAIN: 'fake', MINIGAME_TEST_STEP: '1', LIAR_SCALE: '20', BOT_GAP_MS: '100' } });
let log = '';
for (const s of [srv.stdout, srv.stderr]) s.on('data', (d) => (log += d));
const NAME = { '360x600': '아이폰SE', '360x640': '갤럭시S25', '744x1003': '태블릿세로', '1133x614': '태블릿가로', '1280x720': '1280', '1366x768': '1366', '1920x1080': '1920', '2560x1440': 'QHD' };
const PC = [[1280, 720], [1366, 768], [1920, 1080], [2560, 1440]], MO = [[360, 600], [360, 640], [744, 1003], [1133, 614]];
const errs = [];
const measure = (p) => p.evaluate(() => {
  const se = document.scrollingElement, R = (e) => e.getBoundingClientRect(), bad = [], vis = (e) => R(e).width > 0 && R(e).height > 0 && getComputedStyle(e).visibility !== 'hidden';
  if (se.scrollHeight > innerHeight + 1 || se.scrollWidth > innerWidth + 1) bad.push(`화면 스크롤 ${se.scrollWidth - innerWidth}/${se.scrollHeight - innerHeight}`);
  const inBox = (e, box, n) => { const a = R(e), b = R(box); if (a.left < b.left - 1 || a.right > b.right + 1 || a.top < b.top - 1 || a.bottom > b.bottom + 1) bad.push(`${n} 밖`); };
  const apart = (list, n) => { const v = [...list].filter(vis).map(R); for (let i = 0; i < v.length; i += 1) for (let j = i + 1; j < v.length; j += 1) { const a = v[i], b = v[j]; if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) return void bad.push(`${n} 겹침`); } };
  const card = document.querySelector('.liar-card');
  if (card) {
    for (const e of card.querySelectorAll('.liar-head, .liar-band, .liar-now, .liar-body > *, .liar-votebar, .liar-vbtn')) if (vis(e)) inBox(e, card, e.className);
    apart(card.querySelectorAll(':scope > .liar-head, :scope > .liar-now, :scope > .liar-band, :scope > .liar-body'), '판 줄');
    apart(card.querySelectorAll('.liar-table > li'), '표 칸');
    apart(card.querySelectorAll('.liar-scores > li'), '점수 줄');
    apart(card.querySelectorAll('.liar-cellbox'), '결과 칸');
    if (card.scrollHeight > card.clientHeight + 1) bad.push(`판 카드 스크롤 ${card.scrollHeight - card.clientHeight}`);
    for (const e of card.querySelectorAll('.liar-cell-nick, .liar-score-nick, .liar-def-who b')) if (vis(e) && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') bad.push(`닉네임 잘림 ${e.textContent}`);
    const chat = document.querySelector('.chat-card');
    if (chat && vis(chat)) apart([card, chat], '판과 채팅');
  }
  for (const s of document.querySelectorAll('[data-bot-seat]')) if (vis(s) && s.classList.contains('seat-card')) { apart(s.children, '도담 칸 속'); for (const e of s.children) if (vis(e)) inBox(e, s, '도담 칸 속'); }
  return bad;
});
async function sweep(p, sizes, state) {
  const bad = [];
  for (const [w, h] of sizes) {
    await p.setViewportSize({ width: w, height: h });
    await sleep(300);
    await p.mouse.move(1, 1).catch(() => {});
    const m = await measure(p), n = NAME[`${w}x${h}`];
    table.push([state, n, m.length ? m.join(' · ') : '0']);
    if (m.length) bad.push(`${n}: ${m.join(', ')}`);
    await p.screenshot({ path: `${OUT}/${state}-${n}.png` });
  }
  ok(`${state} — ${sizes.map((s) => NAME[s.join('x')]).join(' · ')}`, bad.length === 0, bad);
}
let browser, made = 0;
const NAMES = ['방장', '가장긴닉네임열글자', '민트', '새벽세시', 'WWWWWWW', '김밥', '도토리묵', '라떼한잔', '곰'];
async function account(nick) {
  const login = `r183s${(made += 1)}`;
  const r = await fetch(`${BASE}/api/auth/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId: login, password: 'uic1234', nickname: nick }) });
  const cookie = /qw_session=([^;]*)/.exec(r.headers.get('set-cookie') ?? '')?.[1];
  await fetch(`${BASE}/api/me/grants/claim`, { method: 'POST', headers: { cookie: `qw_session=${cookie}` } });
  if (!cookie) throw new Error(`가입 못 함 ${nick} ${await r.text()}`);
  const id = (await db.query(`UPDATE accounts SET is_friend = true WHERE login_id = $1 RETURNING id::text`, [login])).rows[0].id;
  await db.query(`INSERT INTO point_grants (account_id, amount, reason, note) VALUES ($1, 1000, 'admin', 'r183')`, [id]);
  return { cookie, id };
}
async function sock(a) {
  const s = io(BASE, { transports: ['websocket'], extraHeaders: { cookie: `qw_session=${a.cookie}` } });
  Object.assign(a, { s, v: null, room: null, bot: null, err: [] });
  s.on('room.state', (x) => { a.room = x.room; a.bot = x.bot; if (x.liar) a.v = x.liar; });
  s.on('room.bot', (x) => (a.bot = x));
  s.on('liar.state', (x) => (a.v = x.liar));
  s.on('error', (e) => a.err.push(e.message));
  await new Promise((r) => s.on('connect', r));
  return a;
}
/** n 명 + 도담 — 방장과 넷째부터는 소켓 · 둘째 = PC 화면 · 셋째 = 휴대폰 화면 */
async function room(n) {
  const T = PEOPLE ? `사람${n}명` : `${n}명+도담`, all = [], NICKS = [...NAMES, '도담'].map((x) => `${x}${n % 10}`); // 닉네임은 겹칠 수 없다
  for (let i = 0; i < n; i += 1) all.push(await account(NICKS[i]));
  const [h, A, B, ...rest] = all;
  await sock(h);
  h.s.emit('room.create', { title: '도담과 라이어', kind: 'liar', maxPlayers: PEOPLE ? n : n + 1 });
  await until(() => h.room, 5000, '방');
  h.s.emit('lobby.updateSettings', { questionCount: 5, mode: 'liar', minigameRounds: 3, liarMode: 'basic', liarLaps: 1 });
  const id = h.room.id;
  const page = async (a, mobile, size) => {
    const c = await browser.newContext({ viewport: { width: size[0], height: size[1] }, ...(mobile ? { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : {}) });
    c.setDefaultTimeout(8000);
    await c.addInitScript("try { for (const k of ['tourSeen','emojiHelpDismissed','emojiDemoSeen']) localStorage.setItem('qw.flag.' + k, '1'); } catch {}");
    await c.addCookies([{ name: 'qw_session', value: a.cookie, url: BASE }]);
    const p = await c.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`${BASE}/r/${id}`);
    await p.waitForSelector('.room');
    return p;
  };
  if (PEOPLE) void 0;
  else if (n === 3) {
    // 로비 — 방장의 눈: 사람 하나일 때 부르기 단추 → 도담 앉음(시작 막힘과 까닭)
    h.s.close();
    for (const [mobile, sizes, tag] of [[false, PC, 'pc'], [true, MO, 'm']]) {
      const p = await page(h, mobile, sizes[0]);
      if (!mobile) {
        await p.waitForSelector('[data-bot-call]');
        await sweep(p, sizes, '로비-부르기');
        await p.locator('[data-bot-call]').click();
        await p.waitForSelector('[data-bot-seat]');
      }
      await sweep(p, sizes, `로비-도담앉음-${tag}`);
      const txt = await p.locator('body').innerText();
      ok(`로비 ${tag} — 사람이 모자란 까닭 한 줄`, /사람 3명부터/.test(txt), txt.slice(0, 300));
      if (!mobile) {
        ok('로비 — 값은 "3판 15P"', /3판 15P/.test(txt), txt.slice(0, 300));
        await p.locator('[data-bot-seat]').click();
        await p.waitForSelector('[data-bot-panel]');
        await sleep(200);
        await p.screenshot({ path: `${OUT}/로비-도담창-QHD.png` });
      }
      await p.context().close();
    }
    await sock(h);
    h.s.emit('room.join', { roomId: id });
    await until(() => h.bot?.seat, 5000, '돌아옴');
  } else {
    h.s.emit('room.botAdd', {});
    await until(() => h.bot?.seat, 3000, '도담');
  }
  for (const a of rest) { await sock(a); a.s.emit('room.join', { roomId: id }); }
  const pc = await page(A, false, PC[1]), mo = await page(B, true, MO[0]);
  await until(() => h.room, 3000, '');
  await sleep(500);
  const both = async (state) => { await Promise.all([sweep(pc, PC, `${T}-${state}-pc`), sweep(mo, MO, `${T}-${state}-m`)]); };
  const step = () => h.s.emit('liar.testStep', {});
  const to = async (...ph) => { await until(async () => { if (ph.includes(h.v?.phase)) return true; step(); await sleep(220); return false; }, 30_000, `${n}: ${ph}(지금 ${h.v?.phase} ${h.err})`); await sleep(1700); };
  h.s.emit('draw.testBot', { liar: { ...LONG, vote: 1, guess: '틀린답', appeal: true, done: false } });
  const L = PEOPLE ? all.at(-1).id : BOT_ID, long = PEOPLE ? all.at(-1) : null; // 라이어 · 긴 글을 내는 자리
  h.s.emit('game.start', {});
  await until(() => h.v || h.err.length, 12_000, '시작');
  if (!h.v) throw new Error(`시작 못 함 ${h.err}`);
  h.s.emit('liar.testNextLiar', { target: L });
  // 첫 문제는 도담이 라이어일 때까지 가지 않고 바로 다음으로
  await to('reveal');
  step();
  await until(() => h.v.round === 2, 8000, '둘째 문제');
  // 설명: 소켓인 사람은 글을 내고 · 화면인 사람은 미제출
  while (h.v.phase === 'assign' || h.v.phase === 'describe' || h.v.phase === 'spotlight') {
    const who = [h, ...rest].find((a) => a.id === h.v.turn);
    if (h.v.phase === 'spotlight' && h.v.spot === L) { await sleep(300); await both('도담설명'); }
    if (who && h.v.phase === 'describe') { const s = h.v.phaseStartedAt; who.s.emit('chat.send', { text: who === long ? LONG.say : `${NICKS[all.indexOf(who)]}의 설명입니다`, epoch: null }); await until(() => h.v.phaseStartedAt !== s, 3000, '설명'); }
    else if (h.v.phase === 'describe' && h.v.turn === BOT_ID) { const s = h.v.phaseStartedAt; await until(() => h.v.phaseStartedAt !== s, 5000, '도담 설명'); }
    else { const s = h.v.phaseStartedAt; step(); await until(() => h.v.phaseStartedAt !== s, 3000, '넘김'); }
  }
  await sleep(1700);
  await both('설명표');
  step();
  await until(() => h.v.phase === 'vote', 5000, '투표');
  await sleep(1700);
  await both('지목');
  await mo.setViewportSize({ width: 360, height: 640 });
  await mo.locator(`[data-liar-pick="${L}"]`).click();
  await mo.waitForSelector('[data-liar-pop=vote]');
  await sleep(200);
  await mo.screenshot({ path: `${OUT}/${T}-도담사람창-갤럭시S25.png` });
  await mo.locator('[data-liar-pop-vote]').click();
  for (const a of [h, ...rest]) a.s.emit('liar.vote', { target: L });
  await until(() => h.v.votedCount >= Math.min(3, n - 1), 4000, '표');
  step();
  await until(() => h.v.phase === 'defense', 4000, '변론');
  if (long) long.s.emit('chat.send', { text: LONG.defense, epoch: null });
  await until(() => h.v.says.some((x) => x.kind === 'defense'), 5000, '도담 변론');
  await sleep(1700);
  await both('변론');
  step();
  await until(() => h.v.phase === 'final', 4000, '최종');
  await sleep(1700);
  await both('최종투표');
  for (const a of [h, ...rest]) a.s.emit('liar.final', { yes: true });
  await until(() => h.v.votedCount >= 1, 3000, '찬반');
  if (h.v.phase === 'final') step();
  await until(() => h.v.phase === 'verdict', 4000, '알림');
  await sleep(300);
  if (!PEOPLE) ok(`${T} — 알림에 도담 이름`, /도담 님은 라이어였습니다/.test(await pc.locator('.liar-card').innerText()));
  await both('정체알림');
  step();
  if (long) { await until(() => h.v.phase === 'guess', 5000, '맞히기'); long.s.emit('chat.send', { text: '틀린답', epoch: null }); await until(() => h.v.phase === 'appeal', 5000, '오답'); long.s.emit('liar.appeal', {}); }
  await until(() => h.v.phase === 'appealVote', 9000, '이의제기');
  await sleep(1700);
  await both('이의제기');
  step();
  await until(() => h.v.phase === 'reveal', 4000, '결과');
  await sleep(400);
  await both('결과');
  // 점수가 붙은 자리 — 다음 문제에서 도담도 시민으로 이긴다
  h.s.emit('liar.testNextLiar', { target: h.id });
  if (n !== 3) { await mo.setViewportSize({ width: 360, height: 600 }); }
  await mo.locator('button[aria-label*="참여자"], [data-people-open]').first().click().catch(() => {});
  await sleep(300);
  if (await mo.locator('.people-modal').count()) for (const [w, hh] of MO.slice(0, 2)) { await mo.setViewportSize({ width: w, height: hh }); await sleep(250); await mo.screenshot({ path: `${OUT}/${T}-참여자창-${NAME[`${w}x${hh}`]}.png` }); }
  else ok(`${T} — 참여자 창이 열린다`, false);
  await Promise.all([pc.context().close(), mo.context().close()]);
  for (const a of [h, ...rest]) a.s.close();
}
const t0 = Date.now();
try {
  await until(() => fetch(`${BASE}/healthz`).then((r) => r.ok).catch(() => false), 20_000, '서버');
  browser = await chromium.launch();
  await Promise.all((PEOPLE ? [4, 7, 10] : [3, 6, 9]).map((n) => room(n).catch((e) => ok(`${n}명 방 끝까지`, false, String(e.stack ?? e)))));
  ok('화면 오류 0', errs.length === 0, errs.slice(0, 3));
  writeFileSync(`${OUT}/표.md`, `# R183 스크롤 · 겹침 · 잘림 표\n\n| 화면 | 크기 | 걸린 것 |\n|---|---|---|\n${table.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)).map((r) => `| ${r.join(' | ')} |`).join('\n')}\n`);
} catch (e) {
  ok('시험이 끝까지', false, `${e.stack ?? e}\n${log.slice(-500)}`);
} finally {
  await browser?.close();
  srv.kill('SIGKILL');
  await db.end();
  await slot.release();
}
console.log(`\n[r183-shots] ${pass}/${pass + fail} · ${Math.round((Date.now() - t0) / 1000)}초`);
process.exit(fail ? 1 : 0);
