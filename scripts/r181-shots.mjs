// =============================================================================
// ★★★ R181 — 솔로 그림왕 화면을 크기마다 찍고 잰다(먼저 npm run build)
//   node scripts/r181-shots.mjs [webkit]    검사 DB 사본 + 가짜 API 서버 · 사진 ai-out/photos/R181/ · 표 tmp/r181/shots.md
//   PC · 휴대폰 · 태블릿 세 묶음을 나란히(계정 따로) — 판정만 한 번에 하나(가짜 AI 가 지금 낱말을 알아야 해서)
//   재는 것: 화면 스크롤 · 화면 밖 · 글 잘림 · 덩어리 겹침 · 누르는 높이 40 · 제시어 가운데 · 그림판 크기
// =============================================================================
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import pg from 'pg';
import * as pw from 'playwright';
import { DEFAULT_BOT_SETTINGS, DEFAULT_DRAW_SOLO, drawThumb } from '../shared/dist/index.js';
import { TEST_DATABASE_URL } from './test-db.mjs';
import { claimParallel } from './ui-check-parallel.mjs';
import { fakeClaude } from './fake-claude.mjs';

const ENGINE = process.argv[2] === 'webkit' ? 'webkit' : 'chromium';
const OUT = 'ai-out/photos/R181';
mkdirSync(OUT, { recursive: true });
mkdirSync('tmp/r181', { recursive: true });
let pass = 0, fail = 0;
const rows = [];
const ok = (n, c, d = '') => { c ? (pass += 1) : (fail += 1); console.log(`  ${c ? 'OK  ' : 'FAIL'}  ${n}${c || d === '' ? '' : `  — ${(typeof d === 'string' ? d : JSON.stringify(d)).slice(0, 900)}`}`); };
const slot = await claimParallel({ ROOT: path.resolve('.'), candidates: [3101, 3301, 4101, 5101, 6101], templateUrl: TEST_DATABASE_URL, tag: 'r181s' });
const BASE = `http://localhost:${slot.port}`;
const db = new pg.Pool({ connectionString: slot.dbUrl, max: 3 });
const put = (key, v) => db.query(`INSERT INTO game_settings (key, value) VALUES ($1, $2::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [key, JSON.stringify(v)]);
await put('drawsolo', { ...DEFAULT_DRAW_SOLO, open: 'friends' });
await put('bot', DEFAULT_BOT_SETTINGS);
let answer = null, wait = 60;
const api = await fakeClaude((body) => (String(body.system[0].text).includes('심판') ? { lines: [{ why: '소리', is: '꼼수' }] } : { lines: [answer], firstMs: wait }));
const srv = spawn(process.execPath, ['server/dist/index.js'], { env: { ...process.env, DATABASE_URL: slot.dbUrl, QUIZ_TEST_SERVER: '1', PORT: String(slot.port), GONGBANG: '1', SOLO: '1', BELT: '1', SESSION_SECRET: 'r181-shots-0123456789abcdef', BOT_BRAIN: 'claude', BOT_API_URL: api.url } });
let log = '';
for (const s of [srv.stdout, srv.stderr]) s.on('data', (d) => (log += d));
const until = async (f, ms, what) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f()) return; await sleep(40); } throw new Error(`기다리다 끝남: ${what}`); };
let lock = Promise.resolve();
const turn = (f) => { const p = lock.then(f, f); lock = p.catch(() => 0); return p; };

const GROUPS = {
  pc: { mobile: false, sizes: [[1280, 720], [1366, 768], [1920, 1080], [2560, 1440]], shots: [[1366, 768], [1920, 1080], [2560, 1440]] },
  m: { mobile: true, sizes: [[360, 600], [360, 640], [390, 844], [430, 932]], shots: [[360, 600], [360, 640], [390, 844]] },
  tab: { mobile: true, sizes: [[744, 1003], [1133, 614], [820, 1050]], shots: [[744, 1003], [1133, 614]] },
};
const measure = (p) => p.evaluate(() => {
  const se = document.scrollingElement, R = (e) => e.getBoundingClientRect(), bad = [];
  const vis = (e) => { const r = R(e), c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden'; };
  const name = (e) => (e.dataset.drawsoloItem ?? '') || e.textContent.trim().slice(0, 14) || e.className;
  if (se.scrollHeight > innerHeight + 1 || se.scrollWidth > innerWidth + 1) bad.push(`화면 스크롤 ${se.scrollWidth - innerWidth}/${se.scrollHeight - innerHeight}`);
  const root = document.querySelector('.modal-back') ?? document.querySelector('.solo-screen');
  if (!root) return { bad: ['화면 없음'] };
  for (const e of root.querySelectorAll('button, p, b, li, small, .q-timer, .draw-wrap, .card, .king-strip, .modal')) {
    if (!vis(e) || e.closest('.king-strip > *')) continue;
    const r = R(e);
    if (r.left < -0.5 || r.right > innerWidth + 0.5 || r.top < -0.5 || r.bottom > innerHeight + 0.5) bad.push(`화면 밖 ${name(e)}`);
    if (e.tagName !== 'DIV' && !e.matches('.king-strip, .card, .modal') && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') bad.push(`글 잘림 ${name(e)} ${e.scrollWidth}/${e.clientWidth}`);
    if (e.tagName === 'BUTTON' && r.height < 39.5 && !e.closest('.pop-head') && !e.matches('.draw-width, .king-mini, .draw-color, .draw-tool, .link-btn, .tiny') /* 원래 있던 작은 단추(퀴즈 혼자 하기 · 캐치 도구 줄과 같은 부품) */) bad.push(`낮은 단추 ${name(e)} ${Math.round(r.height)}`);
  }
  const sib = (box) => { const k = [...box.children].filter((e) => vis(e) && getComputedStyle(e).position !== 'absolute'); for (let i = 1; i < k.length; i += 1) for (let j = 0; j < i; j += 1) { const a = R(k[j]), b = R(k[i]); if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) bad.push(`겹침 ${k[j].className} × ${k[i].className}`); } };
  for (const s of ['.solo-screen', '.solo-bar', '.draw-card', '.draw-head', '.dsolo-band', '.dsolo-foot', '.dsolo-look', '.dsolo-info', '.dsolo-gallery', '.solo-rules', '.dsolo-nav', '.draw-toolrow']) for (const e of root.querySelectorAll(s)) { sib(e); if (e.scrollHeight > e.clientHeight + 2 && !e.matches('.draw-toolrow') && !e.querySelector('.draw-short-note') /* 떠 있는 까닭 딱지는 일부러 띠 밖 */) bad.push(`${s} 안 넘침 ${e.scrollHeight - e.clientHeight}`); }
  for (const e of root.querySelectorAll('[data-draw-keyword], .fit-text, .dsolo-line')) if (vis(e) && (e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 || e.dataset.tapMore)) bad.push(`말줄임 ${name(e)}`);
  const kw = root.querySelector('[data-draw-keyword]'), card = root.querySelector('.draw-card');
  if (kw && card) { const d = (R(kw).left + R(kw).right - R(card).left - R(card).right) / 2; if (Math.abs(d) > 1.5) bad.push(`제시어 가운데 ${d.toFixed(1)}`); }
  const pop = document.querySelector('.dsolo-report-pop');
  if (pop && Math.abs(R(pop).left + R(pop).right - innerWidth) > 3) bad.push(`제보 창이 가운데가 아님 ${Math.round(R(pop).left)}`);
  const b = root.querySelector('.draw-wrap') ?? root.querySelector('.dsolo-pic .king-tile');
  return { bad: [...new Set(bad)], board: b ? Math.round(R(b).width) : null };
});
const scene = async (g, p, name) => {
  const { sizes, shots } = GROUPS[g], bad = [];
  for (const [w, h] of sizes) {
    await p.setViewportSize({ width: w, height: h });
    await sleep(260);
    const m = await measure(p);
    rows.push([name, `${w}×${h}`, m.board ?? '', m.bad.join(' / ') || '없음']);
    if (m.bad.length) bad.push(`${w}×${h}: ${m.bad.join(', ')}`);
    if (shots.some((s) => s[0] === w && s[1] === h)) await p.screenshot({ path: `${OUT}/${ENGINE === 'webkit' ? 'webkit-' : ''}${name}-${w}x${h}.png` });
  }
  ok(`${g} ${name}`, bad.length === 0, bad);
};
/** 그림판에 그린다(0~1 비율) */
const doodle = async (p, lines) => {
  const b = await p.locator('[data-draw-canvas]').boundingBox();
  for (const l of lines) {
    await p.mouse.move(b.x + l[0][0] * b.width, b.y + l[0][1] * b.height);
    await p.mouse.down();
    for (const [x, y] of l.slice(1)) await p.mouse.move(b.x + x * b.width, b.y + y * b.height, { steps: 6 });
    await p.mouse.up();
  }
};
const HOUSE = [[[0.25, 0.8], [0.25, 0.45], [0.5, 0.2], [0.75, 0.45], [0.75, 0.8], [0.25, 0.8]], [[0.44, 0.8], [0.44, 0.6], [0.56, 0.6], [0.56, 0.8]], [[0.1, 0.8], [0.9, 0.8]]];
const thumbOf = (k) => JSON.stringify({ grid: 500, ops: drawThumb([{ kind: 'stroke', color: ['#111111', '#e5383b', '#2563eb', '#16a34a'][k % 4], width: 8, pts: Array.from({ length: 60 }, (_, i) => { const a = (i / 59) * Math.PI * 2 * (1 + (k % 3)), r = 120 + 25 * (k % 7) + i; return [Math.round(500 + r * Math.cos(a)), Math.round(500 + r * Math.sin(a))]; }).flat() }], 500) });
const errs = [];
let browser;
const group = async (g, i) => {
  const { mobile, sizes } = GROUPS[g];
  const r = await fetch(`${BASE}/api/auth/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId: `r181s${i}`, password: 'uic1234', nickname: `그림${i}` }) });
  const cookie = /qw_session=([^;]*)/.exec(r.headers.get('set-cookie') ?? '')?.[1];
  const me = (await db.query(`UPDATE accounts SET is_friend = true WHERE login_id = $1 RETURNING id::text`, [`r181s${i}`])).rows[0].id;
  const open = async () => {
    const c = await browser.newContext({ viewport: { width: sizes[0][0], height: sizes[0][1] }, ...(mobile ? { hasTouch: true, isMobile: ENGINE === 'chromium', deviceScaleFactor: 2 } : {}) });
    c.setDefaultTimeout(9000);
    await c.addInitScript("try { for (const k of ['tourSeen','emojiHelpDismissed','emojiDemoSeen']) localStorage.setItem('qw.flag.' + k, '1'); } catch {}");
    await c.addCookies([{ name: 'qw_session', value: cookie, url: BASE }]);
    const p = await c.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(BASE);
    return p;
  };
  let p = await open();
  await p.evaluate(() => fetch('/api/me/grants/claim', { method: 'POST' }));
  await p.locator('[data-gb-solo]').click();
  await p.locator('[data-solo-kind=quiz].active').waitFor();
  await scene(g, p, `quiz-start-${g}`);
  await p.locator('[data-solo-kind=draw]').click();
  await p.locator('[data-drawsolo=start]').waitFor();
  await scene(g, p, `start-${g}`);
  await p.locator('[data-drawsolo-start]').click();
  await p.locator('[data-drawsolo=draw]').waitFor();
  await doodle(p, HOUSE);
  await scene(g, p, `draw-${g}`);
  ok(`${g} 보너스 딱지가 보인다`, (await p.locator('[data-drawsolo-bonus]').getAttribute('data-drawsolo-bonus')) === '1');
  await p.locator('[data-drawsolo-item=change]').click();
  await p.locator('.confirm-modal').waitFor();
  await sleep(500); // 창이 다 올라온 뒤에 잰다
  await scene(g, p, `change-${g}`);
  await p.locator('.confirm-modal button', { hasText: '바꾸기' }).click();
  await p.waitForFunction(() => document.querySelector('[data-draw-canvas]').dataset.strokes === '0');
  await doodle(p, HOUSE);
  // ★ R182 — 도구는 서버가 받아야 화면이 바뀐다: 제시어를 바꾼 뒤에도 판 · 장 · 변경 횟수가 맞게 붙나
  if (g === 'pc') {
    const n = (k) => p.waitForFunction((x) => document.querySelector('[data-draw-canvas]').dataset.strokes === String(x), k, { timeout: 3000 }).then(() => 1, () => 0);
    let good = await n(3);
    for (const [sel, k] of [['[data-draw-undo]', 2], ['[data-draw-redo]', 3], ['[data-draw-clear]', 0], ['[data-draw-undo]', 3]]) { await p.locator(sel).click(); good += await n(k); }
    await p.locator('[data-draw-tool=fill]').click();
    const b = await p.locator('[data-draw-canvas]').boundingBox();
    await p.mouse.click(b.x + b.width * 0.5, b.y + b.height * 0.4);
    good += await n(4);
    await p.locator('[data-draw-undo]').click();
    good += await n(3);
    await p.locator('[data-draw-tool=pen]').click();
    ok('되돌리기 · 다시 · 지우기 · 채우기가 바꾼 제시어의 그림에 먹는다', good === 7, good);
  }
  const submit = (make, slow = 60) => turn(async () => {
    answer = make(await p.locator('[data-draw-keyword]').innerText());
    wait = slow;
    await p.locator('[data-drawsolo-submit]').click();
    if (slow > 1000) {
      await p.locator('[data-drawsolo-foot=judge]').waitFor();
      await scene(g, p, `judge-${g}`);
    }
    await p.locator('[data-drawsolo=result]').waitFor();
  });
  const next = async () => { await p.locator('[data-drawsolo-next]').click(); await p.waitForFunction(() => document.querySelector('[data-drawsolo]').dataset.drawsolo !== 'result'); };
  // 긋고 나서 화면의 그림과 결과의 그림이 같은가(격자 해시)
  const hash = () => p.evaluate(() => window.__drawGridHash?.());
  await submit((w) => ({ guess: ['오스트랄로피테쿠스', w, '고슴도치 가족'], read: '', kind: '' }), 2600);
  await sleep(700);
  await scene(g, p, `pass-${g}`);
  await next();
  await doodle(p, HOUSE.slice(0, 2));
  const w0 = await p.locator('[data-draw-canvas]').getAttribute('data-strokes');
  await submit((w) => ({ guess: [w, '집', '학교'], read: '부릉부릉 나는 빨간 소방차', kind: '글자' }));
  await sleep(700);
  ok(`${g} 결과의 그림 = 내가 그린 획 ${w0}`, (await p.locator('[data-draw-canvas]').getAttribute('data-strokes')) === w0 && Boolean(await hash()));
  await scene(g, p, `letters-${g}`);
  await p.locator('[data-drawsolo-report]').click();
  await p.locator('[data-drawsolo-memo]').fill('글자가 아니라 무늬예요');
  await scene(g, p, `report-${g}`);
  await p.locator('[data-drawsolo-send]').click();
  await p.locator('[data-drawsolo-report]:disabled').waitFor();
  await next();
  await doodle(p, HOUSE.slice(0, 1));
  await submit(() => ({ guess: ['돌멩이', '먼지', '그림자'], read: '', kind: '' }));
  await sleep(700);
  await scene(g, p, `miss-${g}`);
  await next();
  await turn(async () => { await p.locator('[data-drawsolo-submit]').click(); await p.locator('[data-drawsolo-foot=blank]').waitFor(); });
  await p.locator('[data-drawsolo-next=end]').click();
  await p.locator('[data-drawsolo=end]').waitFor();
  await scene(g, p, `end4-${g}`);
  await p.locator('[data-drawsolo-lobby]').click();
  await p.locator('[data-gb-solo]').waitFor();
  await p.context().close();
  // 긴 판 — 5단계 · 가장 긴 제시어 · 서버가 다시 켜져 멈춘 판 · 그림 41장
  await db.query(`UPDATE drawsolo_runs SET ended_at = now(), end_reason = 'quit', state = NULL WHERE account_id = $1 AND ended_at IS NULL`, [me]);
  const { open: _o, ownerId: _w, model, ...rules } = DEFAULT_DRAW_SOLO;
  const strokes = [{ id: 'a', color: '#111111', width: 8, pts: [200, 700, 350, 300, 500, 700, 650, 300, 800, 700] }];
  const state = { v: 1, model, phase: 'draw', n: 41, wordId: 'draw-action-2-199', rerolls: 0, used: [], stage: 5, win: 12, lives: 1, score: 128, passed: 38, rules, count: { change: 3, time: 1 }, here: [], strokes, pointsIn: 5, baseMs: 75000, addMs: 0, spentMs: 9000, how: 'button', drawMs: 0, result: null };
  state.wordId = LONG;
  const run = (await db.query(`INSERT INTO drawsolo_runs (account_id, rules, state, score, passed, stage) VALUES ($1, $2::jsonb, $3::jsonb, 128, 38, 5) RETURNING id::text`, [me, JSON.stringify(rules), JSON.stringify(state)])).rows[0].id;
  for (let k = 1; k <= 40; k += 1) await db.query(`INSERT INTO drawsolo_pics (run_id, n, word_id, word, stage, limit_ms, draw_ms, how, strokes, ops, pass, why, guesses, points) VALUES ($1, $2, 'x', $3, 3, 1, 1, 'button', 1, $4::jsonb, $5, $6, $7::jsonb, $8)`, [run, k, ['우산', '아이스크림', '미식축구'][k % 3], thumbOf(k), k % 19 !== 5, k % 19 !== 5 ? null : 'miss', JSON.stringify([{ text: '오스트랄로피테쿠스', ok: false }, { text: '우산', ok: k % 19 !== 5 }, { text: '고슴도치', ok: false }]), k % 19 !== 5 ? 2 : 0]);
  // 받은 적 없는 새 계정처럼: 서버 메모리에 판이 없으니 붙을 때 DB 에서 되살린다
  p = await open();
  await p.locator('[data-drawsolo=held]').waitFor();
  await scene(g, p, `held-${g}`);
  await p.locator('[data-drawsolo-resume]').click();
  await p.locator('[data-drawsolo=draw]').waitFor();
  await db.query(`DELETE FROM point_grants WHERE account_id = $1`, [me]);
  await p.locator('[data-drawsolo-item=change]').click({ force: true }); // aria-disabled 여도 눌린다(흔들리고 까닭이 뜬다)
  await p.locator('[data-draw-short]').waitFor();
  await scene(g, p, `draw-long-${g}`);
  await submit(() => ({ guess: ['돌멩이', '먼지', '그림자'], read: '', kind: '' }));
  await p.locator('[data-drawsolo-next=end]').click();
  await p.locator('[data-drawsolo-gallery="41"]').waitFor();
  await scene(g, p, `end41-${g}`);
  await p.context().close();
};
let LONG = '';
const t0 = Date.now();
try {
  const words = JSON.parse((await import('node:fs')).readFileSync('data/minigame/drawsolo/words.json', 'utf8')).words;
  LONG = words.filter((w) => w.stage === 5).sort((a, b) => b.word.length - a.word.length)[0].id;
  await until(() => fetch(`${BASE}/healthz`).then((r) => r.ok).catch(() => false), 20000, '서버');
  browser = await pw[ENGINE].launch();
  const only = process.env.ONLY?.split(',') ?? Object.keys(GROUPS);
  await Promise.all(only.map((g, i) => group(g, i).catch((e) => ok(`${g} 흐름`, false, e.stack))));
  // 시간 끝 · 새로고침 — 한 장 10초로
  if (!process.env.ONLY) {
    await put('drawsolo', { ...DEFAULT_DRAW_SOLO, open: 'friends', seconds: [10, 10, 10, 10, 10] });
    const j = await fetch(`${BASE}/api/auth/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId: 'r181st', password: 'uic1234', nickname: '시간' }) });
    await db.query(`UPDATE accounts SET is_friend = true WHERE login_id = 'r181st'`);
    const c = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    c.setDefaultTimeout(9000);
    await c.addInitScript("try { for (const k of ['tourSeen','emojiHelpDismissed','emojiDemoSeen']) localStorage.setItem('qw.flag.' + k, '1'); } catch {}");
    await c.addCookies([{ name: 'qw_session', value: /qw_session=([^;]*)/.exec(j.headers.get('set-cookie') ?? '')?.[1], url: BASE }]);
    const p = await c.newPage();
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(BASE);
    await p.evaluate(() => fetch('/api/me/grants/claim', { method: 'POST' }));
    await p.reload();
    await p.locator('[data-gb-solo]').click();
    await p.locator('[data-solo-kind=draw]').click();
    await p.locator('[data-drawsolo-start]').click();
    await p.locator('[data-drawsolo=draw]').waitFor();
    await doodle(p, HOUSE.slice(0, 2));
    await sleep(300);
    const word = await p.locator('[data-draw-keyword]').innerText();
    await p.reload();
    await p.locator('[data-drawsolo=draw]').waitFor();
    ok('그리다 새로고침 — 같은 제시어 · 그린 획 그대로', (await p.locator('[data-draw-keyword]').innerText()) === word && (await p.locator('[data-draw-canvas]').getAttribute('data-strokes')) === '2');
    await p.waitForFunction(() => document.querySelector('[data-drawsolo-bonus]').dataset.drawsoloBonus === '0', null, { timeout: 7000 });
    ok('절반이 지나면 +1 딱지가 사라진다', !(await p.locator('[data-drawsolo-bonus]').isVisible()));
    // 마우스를 누른 채 시간이 끝난다
    const b = await p.locator('[data-draw-canvas]').boundingBox();
    answer = { guess: [word], read: '', kind: '' };
    await p.mouse.move(b.x + 40, b.y + 40);
    await p.mouse.down();
    for (let i = 0; i < 100 && (await p.locator('[data-drawsolo=draw]').count()); i += 1) { await p.mouse.move(b.x + 40 + i * 3, b.y + 40 + (i % 20) * 4); await sleep(60); }
    await p.locator('[data-drawsolo=result]').waitFor();
    await p.mouse.up();
    const got = (await db.query(`SELECT how, strokes, draw_ms, ops FROM drawsolo_pics p JOIN drawsolo_runs r ON r.id = p.run_id JOIN accounts a ON a.id = r.account_id WHERE a.login_id = 'r181st'`)).rows[0];
    ok('누른 채 시간 끝 — 그때까지의 선이 든 그림으로 판정 · 화면에도 그 셋', got.how === 'time' && got.strokes === 3 && got.draw_ms === 10000 && (await p.locator('[data-draw-canvas]').getAttribute('data-strokes')) === '3', got);
    await c.close();
  }
  ok('화면 오류 없음', errs.length === 0, errs);
} catch (e) {
  ok('흐름', false, e.stack);
} finally {
  writeFileSync(`tmp/r181/shots-${ENGINE}.md`, `| 장면 | 크기 | 그림판(px) | 걸린 것 |\n|---|---|---|---|\n${rows.map((r) => `| ${r.join(' | ')} |`).join('\n')}\n`);
  await browser?.close();
  srv.kill();
  await sleep(300);
  await db.end();
  await api.close();
  await slot.release();
}
if (fail) console.log(log.split('\n').filter((l) => /★|Error/.test(l)).slice(-8).join('\n'));
console.log(`\nr181-shots ${ENGINE} ${pass}/${pass + fail} · ${Math.round((Date.now() - t0) / 1000)}초`);
process.exit(fail ? 1 : 0);
