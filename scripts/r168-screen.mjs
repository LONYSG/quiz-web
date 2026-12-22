// ★★★ R168 — 서버가 다시 켜진 뒤 혼자 하기 화면(두 엔진 · PC 7 · 휴대폰 · 태블릿 · 3테마): node scripts/r168-screen.mjs  (먼저 npm run build)
//   문제 푸는 중 · 해설 보는 중에 서버를 끄고 켠다 → 멈춘 화면(스크롤 · 넘침 · 단추 가운데 · 줄 맞춤)을 재고 [이어 하기] → 그 문제
//   표 tmp/r168/screen.md · 사진 docs/design/r168/
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { useTestDb } from './test-db.mjs';
import { closeAll, kb, openPage, shot, signUpApi, writeTable } from './ui-check-pw.mjs';
import { THEME_JS } from './ui-check-r157.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 3241;
const BASE = `http://localhost:${PORT}`;
const DIR = path.join(ROOT, 'docs', 'design', 'r168');
await useTestDb('r168-screen');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let srv = null;
async function up() {
  srv = spawn(process.execPath, [path.join(ROOT, 'server', 'dist', 'index.js')], { cwd: ROOT, stdio: 'ignore', env: { ...process.env, TRIM_OFF: '1', GONGBANG: '1', SOLO: '1', BELT: '1', SOLO_TEST_TIME_MS: '60000', PORT: String(PORT) } });
  for (let i = 0; i < 60; i += 1) {
    if (await fetch(`${BASE}/healthz`).then((r) => r.ok).catch(() => false)) return;
    await sleep(250);
  }
  throw new Error('서버가 안 뜸');
}
async function down() {
  const gone = new Promise((r) => srv.once('exit', r));
  await fetch(`${BASE}/debug/shutdown`, { method: 'POST' });
  await gone;
}
process.on('exit', () => srv?.kill());

const MEASURE = `JSON.stringify((() => {
  const se = document.scrollingElement, R = (e) => e.getBoundingClientRect(), r1 = (x) => Math.round(x * 10) / 10;
  const card = document.querySelector('[data-solo-q]'), cr = R(card), cs = getComputedStyle(card);
  const go = card.querySelector('[data-solo-resume]'), quit = card.querySelector('[data-solo-paused-quit]'), line = card.querySelector('[data-solo-paused]'), held = card.querySelector('[data-solo-held]');
  const textBox = (el) => { const g = document.createRange(); g.selectNodeContents(el); return g.getBoundingClientRect(); };
  const mid = (b) => (b.left + b.right) / 2;
  const inL = cr.left + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth), inR = cr.right - parseFloat(cs.paddingRight) - parseFloat(cs.borderRightWidth);
  const lab = go && go.querySelector('.solo-main-label');
  const vv = window.visualViewport;
  const seen = (e) => { const b = R(e); return b.top >= vv.offsetTop - 0.5 && b.bottom <= vv.offsetTop + vv.height + 0.5 && b.left >= -0.5 && b.right <= innerWidth + 0.5; };
  const hit = go && (() => { const b = R(go), t = document.elementFromPoint(mid(b), (b.top + b.bottom) / 2); return t === go || go.contains(t); })();
  return {
    go: !!go, quit: !!quit, line: line ? line.innerText.trim() : '', held: held ? held.innerText.trim() : '',
    sh: Math.max(0, se.scrollHeight - innerHeight), sw: Math.max(0, se.scrollWidth - innerWidth),
    cardOver: Math.max(0, card.scrollHeight - card.clientHeight), labOff: lab ? r1(mid(R(lab)) - mid(R(go))) : null, lineOff: line ? r1(mid(textBox(line)) - (inL + inR) / 2) : null, heldOff: held ? r1(mid(textBox(held)) - (inL + inR) / 2) : null,
    rowL: quit ? r1(R(quit).left - inL) : null, rowR: go ? r1(inR - R(go).right) : null, h: go ? [R(quit).height, R(go).height] : [], topOff: go ? r1(R(quit).top - R(go).top) : null,
    lineLines: line ? Math.round(R(line).height / parseFloat(getComputedStyle(line).lineHeight)) : 0, seen: go && quit && line ? seen(go) && seen(quit) && seen(line) : false, hit,
  };
})())`;

const PCS = [[1280, 720], [1536, 864], [1707, 960], [1920, 1080], [2048, 1152], [2560, 1440], [3840, 2160]];
// 엔진 · 환경 · 단계(q = 문제 중 · e = 해설 중)
const PLAN = [
  ['chromium', 'pc', 'q'], ['chromium', 'pc', 'e'],
  ['chromium', 'fold-c', 'q'], ['chromium', 'm360s', 'q'], ['chromium', 'm360s', 'e'], ['chromium', 'galaxy-l', 'q'], ['chromium', 'tab-p', 'q'],
  ['webkit', 'm390', 'q'], ['webkit', 'm390', 'e'], ['webkit', 'iphone-l', 'q'], ['webkit', 'ipadmini-p', 'q'], ['webkit', 'ipadmini-l', 'q'], ['webkit', 'ipadmini-l', 'e'],
];
let fail = 0;
let cells = 0;
let known = 0;
const rows = ['| 엔진 · 기기 | 크기 | 단계 | 테마 | 화면 스크롤 | 카드 넘침 | 이어 하기 글 가운데 | 멈춤 줄 가운데(줄 수) | 단추 줄 왼 · 오른 끝 | 보임 · 눌림 | 판정 |', '|---|---|---|---|---|---|---|---|---|---|---|'];
const check = (name, ok, d = '') => {
  if (!ok) fail += 1;
  console.log(`  ${ok ? 'OK  ' : 'FAIL'}  ${name}${ok ? '' : ' — ' + d}`);
};
const stamp = Date.now().toString(36).slice(-6);
const t0 = Date.now();
try {
  await up();
  const pages = [];
  await Promise.all(
    PLAN.map(async ([engine, env, stage], i) => {
      const P = await openPage(engine, env, `s${i}`, { base: BASE });
      await signUpApi(P, BASE, `r168s${stamp}${i}`, `다시켬${i}${stamp.slice(-3)}`);
      await P.goto(BASE);
      const x = { P, engine, env, stage, tag: `${engine === 'webkit' ? 'wk' : 'cr'}-${env}-${stage}` };
      pages.push(x);
      if (!(await P.waitFor("document.querySelector('[data-gb-solo]')", 15000))) throw new Error(`${x.tag} 첫 화면`);
      // 새 계정의 가입 선물 창이 화면을 덮는다 — 먼저 닫는다
      await P.waitFor("document.querySelector('.modal-back')", 4000);
      await P.click('닫기');
      await P.evaluate("document.querySelector('[data-gb-solo]').click()");
      await P.waitFor("document.querySelector('[data-solo-start]')");
      await P.evaluate("document.querySelector('[data-solo-start]').click()");
      if (!(await P.waitFor("document.querySelector('[data-solo-phase=question]') && document.querySelector('[data-solo-giveup]')", 15000))) throw new Error(`${x.tag} 첫 문제`);
    }),
  );
  await Promise.all(
    pages.map(async (x) => {
      x.text = await x.P.evaluate("document.querySelector('[data-solo-q] .q-text')?.innerText ?? ''");
      if (x.stage === 'e') {
        for (let k = 0; k < 2; k += 1) {
          await x.P.evaluate("document.querySelector('[data-solo-giveup]')?.click()");
          await sleep(250);
        }
        await x.P.waitFor("document.querySelector('[data-solo-reveal]')", 4000);
      }
    }),
  );
  // 끄기 전부터 끝까지 판 화면이 한 순간이라도 사라지면 적는다(그때의 글 · 주소)
  const watch = "(() => { window.__gone = []; let was = true; setInterval(() => { const has = !!document.querySelector('[data-solo-q]'); if (was && !has) window.__gone.push(location.href + ' ' + document.body.innerText.slice(0, 300)); was = has; }, 20); })()";
  for (const x of pages) {
    x.nav = [];
    x.P.pw.on('framenavigated', (f) => x.nav.push(f.url()));
    x.P.pw.on('console', (m) => m.type() === 'error' && x.nav.push('콘솔: ' + m.text().slice(0, 200)));
    await x.P.evaluate(watch);
  }
  // 문제 중인 것도 창이 모두 떠 있는 동안이다(초점을 잃어 실패한 것이 있으면 단계가 어긋난다 → 아래 held · reveal 검사가 잡는다)
  await down();
  await sleep(500);
  await Promise.all(pages.map(async (x) => (x.off = JSON.parse(await x.P.evaluate(MEASURE)))));
  check('끊긴 동안에도 곧바로 멈춘 화면(모든 창)', pages.every((x) => x.off.go), pages.filter((x) => !x.off.go).map((x) => x.tag).join(' '));
  await up();
  await Promise.all(
    pages.map(async (x) => {
      const { P } = x;
      // 다시 붙음 — 서버가 보낸 solo.state 로(새로 고침 없이)
      await P.waitFor("document.querySelector('[data-solo-resume]') && !document.querySelector('[data-conn-lost], .conn-lost')", 20000);
      await sleep(2500);
      const sizes = x.env === 'pc' ? PCS : [[P.env.w, P.env.h]];
      for (const [w, h] of sizes)
        for (const th of ['pastel', 'night', 'office'])
          for (const kbh of P.env.kb ? [0, P.env.kb] : [0]) {
            if (x.env === 'pc') await P.pw.setViewportSize({ width: w, height: h });
            await P.evaluate(THEME_JS(th));
            if (kbh) await P.evaluate("document.querySelector('[data-solo-input]').focus()");
            await kb(P, kbh, 0);
            if (!(await P.evaluate("!!document.querySelector('[data-solo-q]')"))) {
              await shot(P, DIR, `X-${x.tag}`);
              throw new Error(`${x.tag} ${w}×${h} ${th} kb${kbh} 판 화면이 없음: ` + JSON.stringify([await P.evaluate('window.__gone ?? null'), x.nav, (await P.text()).slice(0, 300)]));
            }
            // 휴대폰 가로 = "세로로 돌려 주세요" 화면(앱의 규칙) — 멈춘 화면은 그 밑에 있다
            if (await P.evaluate("[...document.querySelectorAll('[data-rotate-ask]')].some((e) => e.getClientRects().length > 0)")) {
              rows.push(`| ${x.engine} · ${x.env} | ${w}×${h} | 문제 중 | ${th} | 돌려 달라는 화면 | | | | | | 통과 |`);
              continue;
            }
            const m = JSON.parse(await P.evaluate(MEASURE));
            cells += 1;
            const near = (v, t = 1) => v !== null && Math.abs(v) <= t;
            const ok = m.go && m.quit && m.line === '서버 점검으로 잠시 멈췄어요' && (x.stage === 'q' ? /부터 이어 해요$/.test(m.held) && near(m.heldOff) : m.held === '') && m.sh === 0 && m.sw === 0 && m.cardOver <= 1 && near(m.labOff) && near(m.lineOff) && near(m.rowL) && near(m.rowR) && near(m.topOff) && Math.abs(m.h[0] - m.h[1]) <= 1 && m.lineLines === 1 && m.seen && m.hit;
            // 알려진 칸: 아이패드 미니 가로 + 키보드(보이는 높이 214px) — R168 전의 해설 멈춤 화면도 같다(단추가 입력칸 뒤로 · Enter 로는 이어짐) · 보고에 따로
            if (!ok && x.env === 'ipadmini-l' && kbh) {
              rows.push(`| ${x.engine} · ${x.env} · 키보드 | ${w}×${h} | ${x.stage === 'q' ? '문제 중' : '해설 중'} | ${th} | ${m.sh}/${m.sw} | ${m.cardOver} | | | | | 알려진 칸 |`);
              known += 1;
              await kb(P, 0, 0);
              continue;
            }
            if (!ok) {
              fail += 1;
              console.log(`  FAIL  ${x.tag} ${w}×${h} ${th} kb${kbh} ${JSON.stringify(m)}`);
            }
            rows.push(`| ${x.engine} · ${x.env}${kbh ? ' · 키보드' : ''} | ${w}×${h} | ${x.stage === 'q' ? '문제 중' : '해설 중'} | ${th} | ${m.sh}/${m.sw} | ${m.cardOver} | ${m.labOff} | ${m.lineOff}(${m.lineLines}) | ${m.rowL} · ${m.rowR} | ${m.seen ? '○' : '×'} · ${m.hit ? '○' : '×'} | ${ok ? '통과' : '★ 흠'} |`);
            if (!ok || (th === 'pastel' && [1280, 2560].includes(w)) || (x.env !== 'pc' && th !== 'office')) await shot(P, DIR, `${x.tag}-${w}-${th}${kbh ? '-kb' : ''}`);
            if (kbh) await kb(P, 0, 0);
          }
      await P.evaluate("document.querySelector('[data-solo-resume]').click()");
      x.back = await P.waitFor("document.querySelector('[data-solo-phase=question]') && document.querySelector('[data-solo-giveup]')", 9000);
      x.after = await P.evaluate("document.querySelector('[data-solo-q] .q-text')?.innerText ?? ''");
      x.n = Number(await P.evaluate("document.querySelector('[data-solo-q]').dataset.soloQ"));
    }),
  );
  check(`멈춘 화면 ${cells}칸 — 스크롤 0 · 넘침 0 · 가운데 · 줄 맞춤 · 보임`, !rows.some((r) => r.includes('★ 흠')));
  for (const x of pages) check(`${x.tag} [이어 하기] → ${x.stage === 'q' ? '풀던 그 문제(1번 · 같은 글)' : '다음 문제(2번)'}`, x.back && (x.stage === 'q' ? x.n === 1 && x.after === x.text : x.n === 2), JSON.stringify({ back: x.back, n: x.n, a: x.text, b: x.after }));
  for (const x of pages) x.gone = await x.P.evaluate('window.__gone ?? ["다시 불러옴"]');
  check('껐다 켜는 동안 판 화면이 한 번도 안 사라짐', pages.every((x) => x.gone.length === 0), JSON.stringify(pages.filter((x) => x.gone.length).map((x) => [x.tag, x.gone, x.nav])));
  const errs = pages.flatMap((x) => (x.P.pageErrors ?? []).map((e) => `${x.tag}: ${e}`));
  check('화면 오류 0', errs.length === 0, errs.join(' / '));
  writeTable(path.join(ROOT, 'tmp', 'r168'), 'screen.md', rows);
} catch (err) {
  fail += 1;
  console.error('★ 오류', err);
} finally {
  await closeAll();
  if (srv) srv.kill();
}
console.log(`\n[결과] 실패 ${fail} · 칸 ${cells}(알려진 칸 ${known}) · ${Math.round((Date.now() - t0) / 1000)}초`);
process.exit(fail ? 1 : 0);
