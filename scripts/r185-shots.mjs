// =============================================================================
// ★ R185 — 로비 · 카운트다운 전후의 도담 말을 사진으로(먼저 npm run build · 가짜 API · 돈 0)
//   node scripts/r185-shots.mjs      아이폰 SE · 갤럭시 S25 · 1366 · 1920 · 화면 스크롤 · 가로 넘침 · 채팅 줄 잘림을 재고 ai-out/photos/R185 에 찍는다
// =============================================================================
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import pg from 'pg';
import { chromium } from 'playwright';
import { io } from 'socket.io-client';
import { BOT_ID, DEFAULT_BOT_SETTINGS } from '../shared/dist/index.js';
import { fakeClaude } from './fake-claude.mjs';
import { TEST_DATABASE_URL } from './test-db.mjs';
import { claimParallel } from './ui-check-parallel.mjs';

const OUT = path.resolve('ai-out/photos/R185');
mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { if (c) pass += 1; else fail += 1; console.log(`  ${c ? 'OK  ' : 'FAIL'}  ${n}${c ? '' : ` — ${JSON.stringify(d).slice(0, 600)}`}`); };
const until = async (f, ms, w) => { const t = Date.now() + ms; while (Date.now() < t) { const v = await f(); if (v) return v; await sleep(50); } throw new Error(`기다리다 끝남: ${w}`); };
const slot = await claimParallel({ ROOT: path.resolve('.'), candidates: [3101, 3301, 4101, 6101, 3401, 4301], templateUrl: TEST_DATABASE_URL, tag: 'r185s' });
const BASE = `http://localhost:${slot.port}`, db = new pg.Client({ connectionString: slot.dbUrl });
await db.connect();
let n = 0;
const LONG = '밥은 먹었지. 너 기다리다가 두 그릇째인데 이러다 시작도 하기 전에 배불러서 그림을 못 그리겠다ㅋㅋ';
const fake = await fakeClaude((b) => {
  const c = b.messages.at(-1).content, last = typeof c === 'string' ? c : c.map((x) => x.text ?? '').join('');
  if (/속마음이다/.test(b.system[0].text)) return { lines: [{ me: [...last.matchAll(/(\d+)\) [^\n]*도담/g)].map((m) => +m[1]), all: [] }, { heart: '', itch: 0 }], firstMs: 300 };
  return { lines: [{ t: 'say', to: '서연', x: /방금 너를/.test(last) ? '왔다. 자리 따뜻하게 데워 놨지?' : (n += 1) === 1 ? LONG : 'ㅋㅋㅋ' }], firstMs: 500 };
});
await db.query(`INSERT INTO game_settings (key, value) VALUES ('bot', $1::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [JSON.stringify({ ...DEFAULT_BOT_SETTINGS, open: 'friends', price: 0, liar: { ...DEFAULT_BOT_SETTINGS.liar, open: 'friends', price: 0 } })]);
const srv = spawn(process.execPath, ['server/dist/index.js'], { stdio: 'ignore', env: { ...process.env, DATABASE_URL: slot.dbUrl, QUIZ_TEST_SERVER: '1', PORT: String(slot.port), GONGBANG: '1', SESSION_SECRET: 'r185-shots-session-0123456789abcdef', BOT_BRAIN: 'claude', BOT_API_URL: fake.url } });
let browser;
try {
  await until(() => fetch(`${BASE}/healthz`).then((r) => r.ok).catch(() => false), 20_000, '서버');
  const people = [];
  for (const [i, nick] of ['준호', '서연', '태민'].entries()) {
    const r = await fetch(`${BASE}/api/auth/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId: `r185s${i}`, password: 'uic1234', nickname: nick }) });
    people.push({ nick, cookie: /qw_session=([^;]*)/.exec(r.headers.get('set-cookie') ?? '')[1] });
  }
  await db.query(`UPDATE accounts SET is_friend = true WHERE login_id LIKE 'r185s%'`);
  for (const p of people) {
    p.s = io(BASE, { transports: ['websocket'], extraHeaders: { cookie: `qw_session=${p.cookie}` } });
    p.s.on('room.state', (x) => { p.room = x.room; p.bot = x.bot; });
    p.s.on('room.bot', (x) => (p.bot = x));
    p.s.on('chat.message', (m) => m.accountId === BOT_ID && (p.heard = (p.heard ?? 0) + 1));
    await new Promise((r) => p.s.on('connect', r));
  }
  const [H, A, B] = people;
  H.s.emit('room.create', { title: 'R185', kind: 'draw', maxPlayers: 8 });
  const id = (await until(() => H.room, 5000, '방')).id;
  for (const p of [A, B]) { p.s.emit('room.join', { roomId: id }); await until(() => p.room?.id === id, 5000, '입장'); }
  // 화면으로 보는 사람 = 태민(계정 하나에 소켓 하나라 시험 봇을 끊고 브라우저로)
  B.s.disconnect();
  browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  // 처음 온 사람에게 뜨는 안내 · 선물 창은 끈다(채팅이 가려진다)
  await ctx.addInitScript("try { for (const k of ['tourSeen','emojiHelpDismissed','emojiDemoSeen']) localStorage.setItem('qw.flag.' + k, '1'); } catch {}");
  await db.query(`UPDATE point_grants SET seen_at = now() WHERE seen_at IS NULL`);
  await ctx.addCookies([{ name: 'qw_session', value: B.cookie, url: BASE }]);
  const page = await ctx.newPage(), errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`${BASE}/r/${id}`);
  await until(() => page.locator('.seat-card').count(), 15_000, '로비 화면').catch(() => null);
  const say = (p, x) => p.s.emit('chat.send', { text: x, epoch: null });
  say(A, '오늘 몇 판 할거임');
  await sleep(600);
  H.s.emit('room.botAdd', {});
  await until(() => H.bot?.seat && H.heard >= 1, 8000, '인사');
  say(A, '도담아 밥 먹었어?');
  await until(() => H.heard >= 2, 8000, '답');
  await sleep(500);
  for (const [name, w, h] of [['아이폰SE', 375, 667], ['갤럭시S25', 360, 780], ['1366', 1366, 768], ['1920', 1920, 1080]]) {
    await page.setViewportSize({ width: w, height: h });
    await sleep(500);
    const m = await page.evaluate(() => {
      const se = document.scrollingElement, bad = [];
      if (se.scrollHeight > innerHeight + 1 || se.scrollWidth > innerWidth + 1) bad.push(`화면 스크롤 ${se.scrollWidth - innerWidth}/${se.scrollHeight - innerHeight}`);
      if ([...document.querySelectorAll('[role=dialog], .modal, .coach')].some((e) => e.getBoundingClientRect().width > 0)) bad.push('창이 채팅을 가림');
      const leaf = [...document.querySelectorAll('body *')].filter((e) => !e.children.length && /자리 따뜻하게|두 그릇째/.test(e.textContent ?? ''));
      for (const e of leaf) { const r = e.getBoundingClientRect(); if (r.left < 0 || r.right > innerWidth || e.scrollWidth > e.clientWidth + 1) bad.push(`말 넘침 ${e.textContent.slice(0, 10)}`); }
      return { bad, seen: leaf.length };
    });
    ok(`${name} — 도담의 말 두 줄 · 스크롤 0 · 넘침 0`, m.bad.length === 0 && m.seen >= 1, m);
    await page.screenshot({ path: path.join(OUT, `로비-${name}.png`) });
  }
  ok('화면 오류 0', errs.length === 0, errs);
} catch (e) { fail += 1; console.log('★ 멈춤', e.message); }
console.log(`${pass}/${pass + fail}`);
await browser?.close();
srv.kill();
await sleep(300);
await db.end();
await slot.release();
await fake.close();
process.exit(fail ? 1 : 0);
