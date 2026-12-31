// =============================================================================
// ★★★ R181 — 관리 페이지: 그림왕 설정 · 제보의 그림왕 판정 · 도담 칸의 갈래(먼저 npm run build · build:admin). 게임 서버 없이 관리 프로그램만(quiz_admin 역할)
//   node scripts/r181-admin-shots.mjs → ai-out/photos/R181/admin-*.png
// =============================================================================
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import pg from 'pg';
import { chromium } from 'playwright';
import { DEFAULT_DRAW_SOLO, drawThumb } from '../shared/dist/index.js';
import { TEST_DATABASE_URL } from './test-db.mjs';
import { claimParallel } from './ui-check-parallel.mjs';

const OUT = 'ai-out/photos/R181', SECRET = 'r181-admin-internal-secret-0123456789abcdef';
mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0;
const ok = (n, c, d = '') => { c ? (pass += 1) : (fail += 1); console.log(`  ${c ? 'OK  ' : 'FAIL'}  ${n}${c || d === '' ? '' : `  — ${JSON.stringify(d).slice(0, 600)}`}`); };
const slot = await claimParallel({ ROOT: path.resolve('.'), candidates: [3101, 3301, 4101, 5101, 6101], templateUrl: TEST_DATABASE_URL, tag: 'r181a' });
const BASE = `http://localhost:${slot.port}`, APORT = slot.port + 1000, ABASE = `http://localhost:${APORT}`;
const db = new pg.Client({ connectionString: slot.dbUrl });
await db.connect();
let browser, admin, adb;
const errs = [];
try {
  await db.query(readFileSync('ops/server/admin-role.sql', 'utf8').split('\n').filter((l) => !l.startsWith('--') && !l.includes('\\gexec') && !l.includes(":'pw'")).join('\n').replaceAll(':"db"', new URL(slot.dbUrl).pathname.slice(1)).replaceAll(':"owner"', 'quiz'));
  await db.query(`INSERT INTO game_settings (key, value) VALUES ('drawsolo', $1::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [JSON.stringify({ ...DEFAULT_DRAW_SOLO, open: 'friends' })]);
  const me = (await db.query(`SELECT id::text FROM accounts WHERE NOT is_guest ORDER BY id LIMIT 1`)).rows[0].id;
  const run = (await db.query(`INSERT INTO drawsolo_runs (account_id, rules, ended_at, end_reason, score) VALUES ($1, '{}', now(), 'lives', 4) RETURNING id::text`, [me])).rows[0].id;
  const ops = JSON.stringify({ grid: 500, ops: drawThumb([{ kind: 'stroke', color: '#111111', width: 8, pts: [250, 800, 250, 450, 500, 200, 750, 450, 750, 800, 250, 800] }, { kind: 'stroke', color: '#e5383b', width: 14, pts: [350, 600, 650, 600] }], 500) });
  for (const [n, w, why, read, text] of [[1, '소방차', 'letters', '부릉부릉', '글자가 아니라 바퀴 자국이에요'], [2, '이어달리기', 'miss', '', '누가 봐도 달리기인데요']]) {
    const id = (await db.query(`INSERT INTO drawsolo_pics (run_id, n, word_id, word, stage, limit_ms, draw_ms, how, strokes, ops, pass, why, guesses, letters, usd) VALUES ($1, $2, 'x', $3, 3, 60000, 30000, 'button', 2, $4::jsonb, false, $5, $6::jsonb, $7::jsonb, 0.0021) RETURNING id`, [run, n, w, ops, why, JSON.stringify([{ text: w, ok: true }, { text: '자동차', ok: false }, { text: '집', ok: false }]), read ? JSON.stringify({ read, by: 'AI', out: true, why: '소리로 알려 줌' }) : null])).rows[0].id;
    await db.query(`INSERT INTO app_reports (account_id, kind, text, screen, drawsolo_pic_id) VALUES ($1, 'draw_judge', $2, 'drawsolo', $3)`, [me, text, id]);
  }
  await db.query(`INSERT INTO bot_usage (kind, model, input, output, cache_write, cache_read, usd, ms) SELECT '그림왕', 'claude-sonnet-5-6', 700, 60, 0, 0, 0.0021, 1500 FROM generate_series(1, 120)`);
  const [{ makeApp }, { makeDb }, { makeGame }, { makeRunner }, { makeSetupToken }] = await Promise.all(['app', 'db', 'game', 'commands', 'auth'].map((m) => import(`../admin/dist/${m}.js`)));
  adb = makeDb(`${slot.dbUrl}?options=-c%20role%3Dquiz_admin`, 3);
  const dataDir = mkdtempSync(path.join(tmpdir(), 'r181-admin-'));
  const cfg = { port: APORT, host: '127.0.0.1', databaseUrl: '', hosts: ['localhost'], gameUrl: BASE, internalSecret: SECRET, sessionSecret: 's'.repeat(48), cookieSecure: false, dataDir, planDir: dataDir, cmdMode: 'fake', desktopMac: '', webDir: path.resolve('admin/dist/web'), failDelayMs: 0, vapidPublic: '', vapidPrivate: '', vapidSubject: '', pushTestHosts: [], alertEveryMs: 0 };
  admin = makeApp({ cfg, db: adb, game: makeGame(BASE, SECRET), run: makeRunner('fake') }).listen(APORT, '127.0.0.1');
  const token = await makeSetupToken(adb), PW = 'r181-Shots-pass-1', head = { 'content-type': 'application/json', origin: ABASE };
  await fetch(`${ABASE}/api/auth/setup`, { method: 'POST', headers: head, body: JSON.stringify({ token, password: PW, password2: PW }) });
  const r = await fetch(`${ABASE}/api/auth/login`, { method: 'POST', headers: head, body: JSON.stringify({ password: PW }) });
  const ck = (r.headers.getSetCookie?.() ?? []).map((x) => x.split(';')[0]);
  browser = await chromium.launch();
  await Promise.all([['pc', [1366, 768]], ['m', [390, 844]]].map(async ([n, z]) => {
    const c = await browser.newContext({ viewport: { width: z[0], height: z[1] } });
    c.setDefaultTimeout(8000);
    await c.addCookies(ck.map((x) => ({ name: x.split('=')[0], value: x.slice(x.indexOf('=') + 1), url: ABASE })));
    const p = await c.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    for (const [name, url, sel] of [['settings', '/ops/drawsolo', '[data-qa-drawsolo-page]'], ['reports', '/reports', '[data-qa-rep-draw] canvas'], ['money', '/ops/bot', '[data-qa-bot-money]']]) {
      await p.goto(`${ABASE}${url}`);
      await p.waitForSelector(sel);
      await sleep(400);
      ok(`관리 ${n} ${name} — 옆으로 안 넘침`, (await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
      await p.screenshot({ path: `${OUT}/admin-${name}-${n}.png`, fullPage: true });
      if (name === 'money') ok(`관리 ${n} — 갈래에 그림왕`, /그림왕[\s\S]*120/.test(await p.locator('[data-qa-bot-money]').innerText()));
    }
    if (n === 'pc') {
      await p.goto(`${ABASE}/ops/drawsolo`);
      await p.locator('[data-qa-drawsolo=lives]').fill('');
      await p.locator('[data-qa-drawsolo-save]').click();
      await p.getByText('목숨: 1 ~ 5').waitFor();
      await p.locator('[data-qa-drawsolo=lives]').fill('4');
      await p.locator('[data-qa-drawsolo=sec5]').fill('90');
      await p.locator('[data-qa-drawsolo-save]').click();
      await p.getByText('저장했어요').waitFor();
      const v = (await db.query(`SELECT value FROM game_settings WHERE key = 'drawsolo'`)).rows[0].value;
      ok('빈칸은 거절 · 고친 값은 저장', v.lives === 4 && v.seconds[4] === 90 && v.open === 'friends', v);
    }
    await c.close();
  }));
  ok('화면 오류 없음', errs.length === 0, errs);
} catch (e) {
  ok('흐름', false, e.stack);
} finally {
  await browser?.close();
  admin?.close();
  await adb?.end?.().catch(() => 0);
  await db.end();
  await slot.release();
}
console.log(`\nr181-admin ${pass}/${pass + fail}`);
process.exit(fail ? 1 : 0);
