// =============================================================================
// ★★★ R139 — 1부(찬종 12-04 피드백) · 2부(라이어 · 캐치 · 채팅) · 3부(업적) — `ui-check --r139=a,b,…`
//   서버(ui-check.mjs 가 --r139 일 때 넣는다): GONGBANG=1 SOLO=1 BELT=1 SOLO_TEST_TIME_MS=30000 (+ R139_ENV='{"K":"V"}' 로 더)
//   R139_TAG=before|after(기본 after) · 사진 docs/design/r139/<부>(SHOT_DIR) · 표 tmp/r139/<tag>-<part>.md
//   부분: a 혼자 하기 포기
// =============================================================================
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const TAG = () => process.env.R139_TAG ?? 'after';

export function table(ROOT, part, rows) {
  const dir = path.join(ROOT, 'tmp', 'r139');
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, `${TAG()}-${part}.md`), rows.join('\n') + '\n');
}

/** 스크롤 게이트 크기(5-1 · 지시서) — 휴대폰 셋 + PC 둘 */
export const GATE_SIZES = [
  { w: 360, h: 600, n: 'm360s', pc: false },
  { w: 360, h: 640, n: 'm360g', pc: false },
  { w: 390, h: 844, n: 'm390', pc: false },
  { w: 1280, h: 720, n: 'pc', pc: true },
  { w: 1536, h: 864, n: 'lap', pc: true },
  { w: 1920, h: 1080, n: 'fhd', pc: true },
  // ★★★ R161 5-1(찬종 12-20 QHD "모든 해상도/배율에 대해서 테스트 진행한거 아니었어?") — 넓은 모니터: QHD 150% · 125% · 100% · 4K 100%(4K 150% = QHD · 200% = FHD)
  { w: 1707, h: 960, n: 'q150', pc: true },
  { w: 2048, h: 1152, n: 'q125', pc: true },
  { w: 2560, h: 1440, n: 'qhd', pc: true },
  { w: 3840, h: 2160, n: 'uhd', pc: true },
];

/** 화면 전체 스크롤 0 (문서 높이 ≤ 화면) + 넘친 깊이 */
export const SCROLL_JS = `JSON.stringify((() => { const se = document.scrollingElement; return { sh: se.scrollHeight, ih: innerHeight, sw: se.scrollWidth, iw: innerWidth, ok: se.scrollHeight <= innerHeight + 1 && se.scrollWidth <= innerWidth + 1 }; })())`;

/** 요소 상자 */
export const RECT = (sel) =>
  `JSON.stringify((() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.left * 10) / 10, y: Math.round(r.top * 10) / 10, w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, b: Math.round(r.bottom * 10) / 10 }; })())`;

/** 글 상자 중심 ↔ 칸 중심 차(가로 · 세로 · px) — 칸 안 글자(텍스트 노드 전체)의 상자 */
export const CENTER_JS = (sel) => `JSON.stringify((() => {
  const out = [];
  for (const el of document.querySelectorAll(${JSON.stringify(sel)})) {
    if (!el.getClientRects().length) continue;
    const box = el.getBoundingClientRect();
    if (box.width < 2 || box.height < 2) continue;
    const cs = getComputedStyle(el);
    const inner = { l: box.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft), r: box.right - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingRight), t: box.top + parseFloat(cs.borderTopWidth) + parseFloat(cs.paddingTop), b: box.bottom - parseFloat(cs.borderBottomWidth) - parseFloat(cs.paddingBottom) };
    const rg = document.createRange();
    rg.selectNodeContents(el);
    const rs = [...rg.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
    if (!rs.length) continue;
    const tl = Math.min(...rs.map((r) => r.left)), tr = Math.max(...rs.map((r) => r.right)), tt = Math.min(...rs.map((r) => r.top)), tb = Math.max(...rs.map((r) => r.bottom));
    out.push({ text: (el.innerText || '').trim().slice(0, 24), dx: Math.round((((tl + tr) / 2) - ((box.left + box.right) / 2)) * 10) / 10, dy: Math.round((((tt + tb) / 2) - ((box.top + box.bottom) / 2)) * 10) / 10, w: Math.round(box.width), h: Math.round(box.height) });
  }
  return out;
})())`;

// ─────────────────────────────────────────────────────────────────────────────
// 1-A 혼자 하기 포기
// ─────────────────────────────────────────────────────────────────────────────
async function partA(ctx) {
  const { browser, BASE, ROOT, sleep, record, newPage, touchDevice, signUp, realClick, snap } = ctx;
  const J = async (P, js) => JSON.parse(await P.evaluate(js));
  const rows = ['| 크기 | 문제 화면 스크롤 | 포기 단추(보통) | 한 번 누름 | 폭 같음 | 2초 뒤 풀림 | 두 번 → 해설(ms) | 해설 화면 스크롤 |', '|---|---|---|---|---|---|---|---|'];
  const P = await newPage(browser, 'r139a', true);
  await touchDevice(P, 1280, 720, false);
  await signUp(P, 'r139a', `포기검사${Date.now().toString(36).slice(-3)}`);
  for (const sz of GATE_SIZES) {
    await touchDevice(P, sz.w, sz.h, !sz.pc);
    if (sz.pc) await P.setViewport(sz.w, sz.h);
    await P.goto(`${BASE}/`);
    await P.waitFor("document.querySelector('[data-gb-solo]') !== null", 10000);
    await sleep(400);
    await realClick(P, '[data-gb-solo]');
    await P.waitFor("document.querySelector('[data-solo-start]') !== null", 8000);
    await sleep(300);
    await realClick(P, '[data-solo-start]');
    const okQ = await P.waitFor("document.querySelector('[data-solo-q]')?.dataset.soloPhase === 'question' && document.querySelector('[data-solo-giveup]') !== null", 15000);
    if (!okQ) {
      record(`★★★ R139 1-A 포기 단추가 뜬다 ${sz.n}`, false, '문제 · 단추 안 뜸');
      continue;
    }
    await sleep(400);
    const sc1 = await J(P, SCROLL_JS);
    const b0 = await J(P, RECT('[data-solo-giveup]'));
    const inp = await J(P, RECT('[data-solo-input]'));
    record(`★★★ R139 1-A 문제 화면 스크롤 0 ${sz.w}×${sz.h}`, sc1.ok, JSON.stringify(sc1));
    record(`★★ R139 1-A 포기 단추 높이 ≥ 40 · 화면 안 ${sz.n}`, b0 && b0.h >= 40 && b0.b <= sz.h, JSON.stringify(b0));
    await snap(P, `a-giveup-idle-${TAG()}-${sz.w}x${sz.h}`);
    // 한 번 누름 → "한 번 더 누르면 포기"(경고 색) · 폭 그대로
    await realClick(P, '[data-solo-giveup]');
    // 마우스를 단추 밖으로(PC 마우스 올림 꼴이 아니라 눌린 뒤 상태를 잰다)
    await P.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 2, y: 2 });
    await sleep(150);
    const arm = await J(P, `JSON.stringify({ st: document.querySelector('[data-solo-giveup]')?.dataset.soloGiveup, txt: document.querySelector('[data-solo-giveup]')?.innerText.trim(), bg: getComputedStyle(document.querySelector('[data-solo-giveup]')).backgroundColor, focus: document.activeElement?.matches('[data-solo-input]') ?? false, phase: document.querySelector('[data-solo-q]')?.dataset.soloPhase })`);
    const b1 = await J(P, RECT('[data-solo-giveup]'));
    record(`★★★ R139 1-A 한 번 누름 = "한 번 더 누르면 포기" · 판 그대로 ${sz.n}`, arm.st === 'armed' && /한 번 더 누르면 포기/.test(arm.txt) && arm.phase === 'question', JSON.stringify(arm));
    record(`★★ R139 1-A 누른 뒤 단추 폭 · 자리 그대로(±0.5) ${sz.n}`, b0 && b1 && Math.abs(b0.w - b1.w) <= 0.5 && Math.abs(b0.x - b1.x) <= 0.5 && Math.abs(b0.y - b1.y) <= 0.5, JSON.stringify({ b0, b1 }));
    if (!sz.pc) record(`★ R139 1-A 누른 뒤에도 입력칸 초점(키보드가 내려가지 않음) ${sz.n}`, arm.focus, JSON.stringify(arm));
    await snap(P, `a-giveup-armed-${TAG()}-${sz.w}x${sz.h}`);
    // 2초 뒤 풀림
    await sleep(2300);
    const st2 = await P.evaluate("document.querySelector('[data-solo-giveup]')?.dataset.soloGiveup ?? 'none'");
    record(`★★★ R139 1-A 2초 안에 다시 안 누르면 풀린다 ${sz.n}`, st2 === 'idle', st2);
    // 두 번 누름(PC 는 Alt+S 두 번) → 해설
    const t0 = Date.now();
    if (sz.pc) {
      await P.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 's', code: 'KeyS', modifiers: 1, windowsVirtualKeyCode: 83 });
      await P.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 's', code: 'KeyS', modifiers: 1, windowsVirtualKeyCode: 83 });
      await sleep(200);
      const armK = await P.evaluate("document.querySelector('[data-solo-giveup]')?.dataset.soloGiveup ?? 'none'");
      record(`★★ R139 1-A Alt+S 한 번 = 한 번 누름과 같다 ${sz.n}`, armK === 'armed', armK);
      await P.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 's', code: 'KeyS', modifiers: 1, windowsVirtualKeyCode: 83 });
      await P.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 's', code: 'KeyS', modifiers: 1, windowsVirtualKeyCode: 83 });
    } else {
      await realClick(P, '[data-solo-giveup]');
      await sleep(120);
      await realClick(P, '[data-solo-giveup]');
    }
    const okR = await P.waitFor("document.querySelector('[data-solo-reveal]') !== null", 5000);
    const ms = Date.now() - t0;
    const rv = await J(P, `JSON.stringify({ verdict: document.querySelector('.solo-verdict')?.innerText.trim(), lives: document.querySelector('[data-lives]')?.dataset.lives, reveal: document.querySelector('[data-solo-reveal]')?.dataset.soloReveal })`);
    record(`★★★ R139 1-A 두 번 → 해설("포기" · 목숨 2) ${sz.n}`, okR && rv.verdict === '포기' && rv.lives === '2', JSON.stringify({ ms, ...rv }));
    await sleep(400);
    const sc2 = await J(P, SCROLL_JS);
    record(`★★★ R139 1-A 해설 화면 스크롤 0 ${sz.w}×${sz.h}`, sc2.ok, JSON.stringify(sc2));
    await snap(P, `a-giveup-reveal-${TAG()}-${sz.w}x${sz.h}`);
    rows.push(`| ${sz.w}×${sz.h} | ${sc1.sh}/${sc1.ih} ${sc1.ok ? '✓' : '✗'} | ${b0?.w}×${b0?.h} | ${arm.st} | ${b0 && b1 && Math.abs(b0.w - b1.w) <= 0.5 ? '✓' : '✗'} | ${st2} | ${ms} | ${sc2.sh}/${sc2.ih} ${sc2.ok ? '✓' : '✗'} |`);
    void inp;
    // 판 끝내기(다음 크기를 새 판으로)
    await P.evaluate("document.querySelector('.solo-quit')?.click()");
    await sleep(300);
    await P.evaluate("[...document.querySelectorAll('.confirm-modal button')].find((b) => b.innerText.includes('그만하기'))?.click()");
    await sleep(800);
  }
  // 휴대폰 키보드가 올라온 높이(360×600 의 키보드 ≈ 260 → 360×340 · 390×844 → 390×584): 포기 단추 · 입력칸이 보인다
  for (const [w, h, fw, fh] of [[360, 340, 360, 600], [390, 584, 390, 844]]) {
    await touchDevice(P, fw, fh, true);
    await P.goto(`${BASE}/`);
    await P.waitFor("document.querySelector('[data-gb-solo]') !== null", 10000);
    await sleep(300);
    await realClick(P, '[data-gb-solo]');
    await P.waitFor("document.querySelector('[data-solo-start]') !== null", 8000);
    await realClick(P, '[data-solo-start]');
    await P.waitFor("document.querySelector('[data-solo-giveup]') !== null", 15000);
    // 키보드가 올라온 것처럼 높이만 줄인다(문제가 뜬 뒤)
    await touchDevice(P, w, h, true);
    await sleep(500);
    // 휴대폰 브라우저는 자판이 뜨면 초점 받은 입력칸이 보이게 화면을 올린다(혼자 하기는 보이는 영역 맞춤을 쓰지 않는다 — 지금 그대로).
    // → 입력칸이 보일 때 포기 단추도 같이 보이는가 = (입력칸 아래 끝 − 단추 위 끝) ≤ 보이는 높이 · 입력칸을 보이게 올린 뒤 둘 다 화면 안
    await P.evaluate("document.querySelector('[data-solo-input]')?.scrollIntoView({ block: 'end' })");
    await sleep(200);
    const fit = await J(P, `JSON.stringify((() => { const r = (s) => document.querySelector(s)?.getBoundingClientRect(); const g = r('[data-solo-giveup]'), i = r('[data-solo-input]'); return { gTop: g && Math.round(g.top), iBottom: i && Math.round(i.bottom), span: g && i && Math.round(i.bottom - g.top), h: innerHeight, ok: !!g && !!i && i.bottom - g.top <= innerHeight && g.top >= -1 && i.bottom <= innerHeight + 1 }; })())`);
    record(`★★★ R139 1-A 키보드 높이 ${w}×${h} — 포기 단추 · 입력칸이 보인다`, fit.ok, JSON.stringify(fit));
    await snap(P, `a-giveup-kbd-${TAG()}-${w}x${h}`);
    rows.push(`| 키보드 ${w}×${h} | — | 단추 위 ~ 입력 아래 ${fit.span}px / 보이는 높이 ${fit.h} ${fit.ok ? '✓' : '✗'} | | | | | |`);
    await P.evaluate("document.querySelector('.solo-quit')?.click()");
    await sleep(300);
    await P.evaluate("[...document.querySelectorAll('.confirm-modal button')].find((b) => b.innerText.includes('그만하기'))?.click()");
    await sleep(800);
  }
  table(ROOT, 'a', rows);
  P.close();
}

// ─────────────────────────────────────────────────────────────────────────────
// 1-C 노래 판 화면에 미니게임 글 · 칸이 없다(요약 칸 · 방 설정 창) — 퀴즈에서 미니게임을 켜 둔 채 노래로
// ─────────────────────────────────────────────────────────────────────────────
const VISIBLE_MG_JS = `JSON.stringify((() => {
  const out = [];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (!/미니게임/.test(n.textContent)) continue;
    const el = n.parentElement;
    if (!el || !el.getClientRects().length) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || el.closest('[aria-hidden="true"]')) continue;
    out.push(n.textContent.trim().slice(0, 40));
  }
  return out;
})())`;
async function partC(ctx) {
  const { browser, ROOT, sleep, record, newPage, signUp, snap, touchDevice } = ctx;
  const { gbRoom } = await import('./ui-check-r138.mjs');
  const rows = ['| 크기 | 상태 | 보이는 "미니게임" 글 |', '|---|---|---|'];
  const P = await newPage(browser, 'r139c', true);
  await touchDevice(P, 1280, 720, false);
  await signUp(P, 'r139c', `노래방장${Date.now().toString(36).slice(-3)}`);
  await gbRoom(ctx, P, 'R139 C 노래');
  await sleep(600);
  // 퀴즈에서 미니게임 켬
  await P.evaluate("document.querySelector('[data-sum=\"mg\"]')?.click()");
  await P.waitFor("document.querySelector('.set-sheet') !== null", 3000);
  await sleep(400);
  if (!(await P.evaluate("document.querySelector('[data-mg-all]') !== null"))) await P.evaluate("document.querySelector('.mg-set-row [role=switch], .mg-set-row button')?.click()");
  await P.waitFor("document.querySelector('[data-mg-all]') !== null", 3000).catch(() => false);
  await sleep(400);
  const mgOn = await P.evaluate("document.querySelector('[data-mg-all]') !== null");
  // 노래로
  await P.evaluate("document.querySelector('.set-sheet [data-mode=\"song\"]')?.click()");
  await P.waitFor("document.querySelector('.set-sheet [data-mode=\"song\"][aria-pressed=\"true\"]') !== null", 4000).catch(() => false);
  await sleep(500);
  for (const sz of [{ w: 1280, h: 720, n: 'pc', m: false }, { w: 360, h: 640, n: 'm360g', m: true }, { w: 360, h: 600, n: 'm360s', m: true }]) {
    await touchDevice(P, sz.w, sz.h, sz.m);
    await sleep(500);
    if (!(await P.evaluate("document.querySelector('.set-sheet') !== null"))) {
      await P.evaluate("document.querySelector('[data-sum]')?.click()");
      await P.waitFor("document.querySelector('.set-sheet') !== null", 3000).catch(() => false);
      await sleep(400);
    }
    const inSheet = JSON.parse(await P.evaluate(VISIBLE_MG_JS));
    await snap(P, `c-song-sheet-${TAG()}-${sz.w}x${sz.h}`);
    await P.evaluate("document.querySelector('.set-sheet .sheet-close')?.click()");
    await sleep(400);
    const onCard = JSON.parse(await P.evaluate(VISIBLE_MG_JS));
    await snap(P, `c-song-card-${TAG()}-${sz.w}x${sz.h}`);
    rows.push(`| ${sz.w}×${sz.h} | 방 설정 창 | ${inSheet.join(' / ') || '없음'} |`, `| ${sz.w}×${sz.h} | 방 대기 카드 | ${onCard.join(' / ') || '없음'} |`);
    record(`★★★ R139 1-C 노래 판 — 방 설정 창 · 방 대기 카드에 미니게임 글 · 칸 없음 ${sz.n}`, mgOn && inSheet.length === 0 && onCard.length === 0, JSON.stringify({ mgOn, inSheet, onCard }));
  }
  table(ROOT, 'c', rows);
  P.close();
}

// ─────────────────────────────────────────────────────────────────────────────
// 1-D 뽑기 캡슐 — 열림 시작(1000ms)부터 80ms 간격 20장(애니메이션을 그 시각에 멈춰 찍는다 · 실제 시계와 무관하게 같은 시각끼리) · PC · 390×844 · 밤
//   + 10번 뽑아 늘 · 가끔 재기: 열림 끝(1500ms 직전) 그림에서 뚜껑과 떨어진 빛(gacha-shine)의 거리
// ─────────────────────────────────────────────────────────────────────────────
async function partD(ctx) {
  const { browser, BASE, ROOT, sleep, record, newPage, signUp, touchDevice, setTheme, withPg } = ctx;
  const sharp = (await import('sharp')).default;
  const dir = path.join(ROOT, 'docs', 'design', process.env.SHOT_DIR ?? 'r139');
  mkdirSync(dir, { recursive: true });
  const rows = ['| 크기 · 테마 | 열림 시작 ↔ 끝 빛-뚜껑 상대 위치 차(px) | 빛이 뚜껑을 따라감 | 10번 중 따라가지 않음 |', '|---|---|---|---|'];
  /** 빛 중심 − 뚜껑 중심(화면 좌표) */
  const REL = "JSON.stringify((() => { const c = (s) => { const b = document.querySelector(s)?.getBoundingClientRect(); return b ? [b.left + b.width / 2, b.top + b.height / 2] : null; }; const a = c('.gacha-shine'), t = c('.gacha-top'); return a && t ? [a[0] - t[0], a[1] - t[1]] : null; })())";
  const SEEK = (t) => `(() => { for (const a of document.getAnimations()) { if (!a.effect?.target?.closest?.('.gacha')) continue; a.pause(); a.currentTime = ${t}; } return true; })()`;
  /** 뚜껑이 돌아가므로 중심끼리의 거리는 같아야 한다(빛이 뚜껑에 붙어 있으면 회전해도 거리 그대로) */
  const drift = async (P) => {
    await P.evaluate(SEEK(1000));
    const a = JSON.parse(await P.evaluate(REL));
    await P.evaluate(SEEK(1480));
    const b = JSON.parse(await P.evaluate(REL));
    return a && b ? Math.round(Math.abs(Math.hypot(...a) - Math.hypot(...b)) * 10) / 10 : null;
  };
  for (const [i, sz] of [{ w: 1280, h: 720, n: 'pc', m: false, th: 'pastel' }, { w: 390, h: 844, n: 'm390', m: true, th: 'pastel' }, { w: 1280, h: 720, n: 'pc-night', m: false, th: 'night' }].entries()) {
    const P = await newPage(browser, `r139d${i}`, true);
    await touchDevice(P, sz.w, sz.h, sz.m);
    await signUp(P, `r139d${i}`, `뽑기검사${i}${Date.now().toString(36).slice(-3)}`);
    await withPg((c) => c.query(`INSERT INTO point_grants (account_id, amount, reason, note) SELECT id, 2000, 'admin', 'ui r139d' FROM accounts WHERE login_id = $1`, [`${ctx.ACCOUNT_PREFIX}_r139d${i}`]));
    await P.goto(`${BASE}/`);
    await sleep(800);
    await setTheme(P, sz.th);
    await P.evaluate("document.querySelector('#shop-btn')?.click()");
    await P.waitFor("document.querySelector('.shop-pop .shop-draw:not([disabled])') !== null", 8000);
    await sleep(300);
    const drifts = [];
    let frames = null;
    for (let k = 0; k < 10; k += 1) {
      if (k === 0) await P.evaluate("document.querySelector('.shop-draw:not([disabled])')?.click()");
      else await P.evaluate("[...document.querySelectorAll('.gacha-result-actions button')].find((b) => /한 번 더/.test(b.innerText) && !b.disabled)?.click()");
      // 캡슐이 뜨는 그 순간 움직임을 멈춘다(결과 넘김 1.5초는 그대로 흐르므로 곧바로)
      const ok = await P.waitFor("document.querySelector('.gacha-capsule') !== null && (document.getAnimations().forEach((a) => a.effect?.target?.closest?.('.gacha') && a.pause()), true)", 5000);
      if (!ok) { record(`R139 1-D 캡슐이 안 뜸 ${sz.n} ${k + 1}번째`, false, ''); break; }
      if (k === 0) {
        frames = [];
        for (let f = 0; f < 20; f += 1) {
          if (!(await P.evaluate("document.querySelector('.gacha') !== null"))) break;
          await P.evaluate(SEEK(1000 + f * 80));
          const box = JSON.parse(await P.evaluate("JSON.stringify((() => { const b = document.querySelector('.gacha').getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; })())"));
          const shot = await P.send('Page.captureScreenshot', { format: 'png', clip: { x: box.x, y: Math.max(0, box.y - 40), width: box.w, height: Math.min(box.h, 150) + 40, scale: 1 } });
          frames.push(Buffer.from(shot.data, 'base64'));
        }
      }
      if (await P.evaluate("document.querySelector('.gacha') !== null")) drifts.push(await drift(P));
      await P.evaluate("document.querySelector('.gacha')?.click()");
      await P.waitFor("document.querySelector('.gacha-result') !== null", 3000);
      await sleep(200);
    }
    if (frames?.length) {
      const metas = await Promise.all(frames.map((f) => sharp(f).metadata()));
      const fw = Math.min(...metas.map((m) => m.width)), fh = Math.min(...metas.map((m) => m.height));
      const cw = Math.min(fw, 160);
      await sharp({ create: { width: cw * frames.length, height: fh, channels: 4, background: '#ffffff' } })
        .composite(await Promise.all(frames.map(async (f, j) => ({ input: await sharp(f).extract({ left: Math.max(0, Math.round((fw - cw) / 2)), top: 0, width: cw, height: fh }).toBuffer(), left: j * cw, top: 0 }))))
        .png()
        .toFile(path.join(dir, `d-gacha-strip-${TAG()}-${sz.n}.png`));
      console.log(`  📸 d-gacha-strip-${TAG()}-${sz.n} (${frames.length}장)`);
    }
    const bad = drifts.filter((d) => d === null || d > 1).length;
    rows.push(`| ${sz.n} · ${sz.th} | ${drifts.join(' · ')} | ${bad === 0 ? '예' : '아니오'} | ${bad}/${drifts.length} |`);
    record(`★★★ R139 1-D 열리는 동안 빛이 뚜껑을 따라간다(상대 거리 차 ≤ 1px · 10번) ${sz.n}`, drifts.length === 10 && bad === 0, JSON.stringify(drifts));
    P.close();
  }
  table(ROOT, 'd', rows);
}

// ─────────────────────────────────────────────────────────────────────────────
// 1-E 미니게임 가운데 맞춤 전수(게이트 M-3 를 미니게임 화면으로) — 고를 수 있는 종류 × 설명 · 판 · 판 결과 · 최종
//   퀴즈 판 사이 길(방장 봇: 5문제 · 그 미니게임만 · 방장 넘기기) · 단계는 검사 서버가 붙잡는다(R139_ENV: MINIGAME_TEST_STEP · 배율 20)
//   잰 것: 미니게임 카드 안의 "칸"(단추 · 알약 · 숫자 칸 — 바탕색이나 테두리가 있고 가운데 맞춤으로 그린 상자) 속 글 상자 중심 ↔ 칸 중심(가로 · 세로)
// ─────────────────────────────────────────────────────────────────────────────
const CELL_JS = `JSON.stringify((() => {
  const card = document.querySelector('.mg-card');
  if (!card) return [];
  const out = [];
  const seen = new Set();
  for (const el of card.querySelectorAll('*')) {
    if (!el.getClientRects().length) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
    const bg = cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent';
    const bd = parseFloat(cs.borderTopWidth) > 0 && parseFloat(cs.borderBottomWidth) > 0 && cs.borderTopStyle !== 'none';
    if (!bg && !bd && el.tagName !== 'BUTTON') continue;
    const centered = cs.textAlign === 'center' || ((cs.display.includes('flex') || cs.display.includes('grid')) && (cs.justifyContent === 'center' || cs.placeItems.includes('center') || cs.justifyItems === 'center'));
    if (!centered) continue;
    const box = el.getBoundingClientRect();
    if (box.width < 12 || box.height < 12 || box.width > 420 || box.height > 160) continue;
    // 일부러 왼쪽부터 놓는 줄 · 카드(가운데 맞춤 칸이 아님): 곡 카드(표지 + 글) · 블랙잭 결과 줄(이름 · 패 · 합 · 승패)
    // 어느 쪽? 카드는 요소 상자가 위아래 같음(13px · 그림 + 이름) — 글꼴 기준선 때문에 글 그림만 1.9px 위(결함 아님 · R139 잰 값)
    if (el.matches('.song-card, .bj-row, .which-card')) continue;
    // 칸의 내용 = 글자 · 그림(svg · img) — 모서리 딱지처럼 따로 놓인 것(position absolute · fixed)은 뺀다
    const free = (n) => { for (let e = n.nodeType === 1 ? n : n.parentElement; e && e !== el; e = e.parentElement) { const p = getComputedStyle(e).position; if (p === 'absolute' || p === 'fixed') return false; } return true; };
    const rs = [];
    const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      if (!n.textContent.trim() || !free(n) || n.parentElement?.closest('kbd')) continue;
      const rg = document.createRange();
      rg.selectNodeContents(n);
      for (const r of rg.getClientRects()) if (r.width > 0.5 && r.height > 0.5) rs.push(r);
    }
    for (const g of el.querySelectorAll('svg, img, kbd')) if (free(g) && !g.closest('svg svg')) { const r = g.getBoundingClientRect(); if (r.width > 0.5) rs.push(r); }
    const txt = (el.innerText || '').trim();
    if (!txt && !el.querySelector('svg')) continue;
    if (!rs.length) continue;
    const tl = Math.min(...rs.map((r) => r.left)), tr = Math.max(...rs.map((r) => r.right)), tt = Math.min(...rs.map((r) => r.top)), tb = Math.max(...rs.map((r) => r.bottom));
    const dx = Math.round(((tl + tr) / 2 - (box.left + box.right) / 2) * 10) / 10;
    const dy = Math.round(((tt + tb) / 2 - (box.top + box.bottom) / 2) * 10) / 10;
    const cls = (el.className && typeof el.className === 'string' ? el.className : el.tagName).split(' ').slice(0, 2).join('.');
    const key = cls + '|' + txt.slice(0, 16);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ cls, text: txt.replace(/\\s+/g, ' ').slice(0, 20), dx, dy, w: Math.round(box.width), h: Math.round(box.height) });
  }
  return out;
})())`;
async function partE(ctx) {
  const { browser, BASE, ROOT, sleep, record, newPage, signUp, touchDevice, snap } = ctx;
  const sh = await import('../shared/dist/index.js');
  const { io: ioc } = await import('socket.io-client');
  const only = process.env.R139_KEYS ? process.env.R139_KEYS.split(',') : null;
  const keys = sh.MINIGAMES.map((m) => m.key).filter((k) => sh.minigameSelectable(k)).filter((k) => !only || only.includes(k));
  const sizes = (process.env.R139_E_SIZES ?? 'pc,m360s').split(',');
  const SZ = { pc: { w: 1280, h: 720, m: false }, m360s: { w: 360, h: 600, m: true }, m390: { w: 390, h: 844, m: true } };
  // 방장 봇 + 손님 봇 둘(소수파 3명) · 사람 화면 H 는 손님
  const short = String(ctx.ACCOUNT_PREFIX).slice(-4);
  const bot = async (i) => {
    const loginId = `${ctx.ACCOUNT_PREFIX}_r139e${i}`.toLowerCase();
    let res = await fetch(`${BASE}/api/auth/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId, password: 'uic1234', nickname: `판${i}${short}` }) });
    if (res.status !== 200) res = await fetch(`${BASE}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId, password: 'uic1234' }) });
    const cookie = (res.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).find((c) => /^qw_session[^=]*=/.test(c)) ?? '';
    const so = ioc(BASE, { transports: ['websocket'], extraHeaders: { cookie }, reconnection: false });
    await new Promise((r) => so.once('connect', r));
    so.on('room.state', (st) => (so.snap = st));
    so.on('question.started', (q) => (so.epoch = q.epoch));
    so.on('game.result', () => (so.result = true));
    await sleep(300);
    return so;
  };
  const M = await bot(0);
  const G1 = await bot(1);
  const room = await new Promise((r) => { M.once('room.state', (st) => r(st.room)); M.emit('room.create', { title: 'R139 E 가운데', kind: 'quiz', maxPlayers: 8 }); });
  G1.emit('room.join', { roomId: room.code });
  const H = await newPage(browser, 'r139e', true);
  await touchDevice(H, 1280, 720, false);
  await signUp(H, 'r139e', `가운데${short}`);
  await H.goto(`${BASE}/r/${room.code}`);
  await H.waitFor("document.querySelector('.stage') !== null", 10000);
  await sleep(800);
  const all = [];
  const toLobby = async () => {
    M.emit('host.forceEnd', {});
    await sleep(600);
    M.emit('game.toLobby', {});
    await sleep(900);
  };
  const phaseNow = () => H.evaluate("document.querySelector('.mg-card')?.dataset.phase ?? ''");
  for (const key of keys) {
    const name = sh.minigameInfo(key).name;
    M.emit('lobby.updateSettings', { mode: 'quiz', minigameOnly: false, questionCount: 5, minigames: true, minigameKeys: [key] });
    await sleep(400);
    M.result = false;
    M.epoch = null;
    M.emit('game.start', {});
    const skipped = new Set();
    const until = Date.now() + 60000;
    let on = false;
    while (Date.now() < until) {
      if (await H.evaluate("document.querySelector('.mg-card') !== null")) { on = true; break; }
      if (M.result) break;
      if (M.epoch !== null && !skipped.has(M.epoch)) { skipped.add(M.epoch); M.emit('host.forceSkip', { epoch: M.epoch }); }
      await sleep(150);
    }
    if (!on) { record(`R139 1-E ${name}(${key}) — 퀴즈 판 사이로 안 나옴`, false, ''); await toLobby(); continue; }
    const seenPh = new Set();
    for (let guard = 0; guard < 14; guard += 1) {
      const ph = await phaseNow();
      if (!ph) break;
      if (['rules', 'play', 'roundResult', 'final'].includes(ph) && !seenPh.has(ph)) {
        seenPh.add(ph);
        await sleep(ph === 'play' ? 1000 : 600);
        for (const zn of sizes) {
          const z = SZ[zn];
          await touchDevice(H, z.w, z.h, z.m);
          await sleep(350);
          const cells = JSON.parse(await H.evaluate(CELL_JS));
          // 누르는 것이 미니게임 카드 밖으로 나가는가(잘림)
          const out = JSON.parse(await H.evaluate("JSON.stringify((() => { const c = document.querySelector('.mg-card')?.getBoundingClientRect(); if (!c) return []; return [...document.querySelectorAll('.mg-card button')].filter((b) => b.getClientRects().length && getComputedStyle(b).visibility !== 'hidden').map((b) => ({ t: (b.innerText || b.getAttribute('aria-label') || '').trim().slice(0, 12), r: b.getBoundingClientRect() })).filter((x) => x.r.bottom > c.bottom + 1 || x.r.top < c.top - 1).map((x) => ({ t: x.t, over: Math.round(x.r.bottom - c.bottom) })); })())"));
          for (const o of out) all.push({ key, name, ph, size: zn, cls: 'CLIPPED', text: o.t, dx: 0, dy: o.over, w: 0, h: 0 });
          if (process.env.R139_PROBE) console.log('  [probe]', key, ph, zn, await H.evaluate(`JSON.stringify([...document.querySelectorAll(${JSON.stringify(process.env.R139_PROBE)})].slice(0, 1).map((c) => { const b = c.getBoundingClientRect(); return { card: [Math.round(b.top), Math.round(b.bottom)], kids: [...c.children].map((k) => { const r = k.getBoundingClientRect(); const cs = getComputedStyle(k); return [k.tagName + '.' + k.className, Math.round(r.top * 10) / 10, Math.round(r.bottom * 10) / 10, cs.position, cs.marginTop, cs.marginBottom]; }), pad: [getComputedStyle(c).paddingTop, getComputedStyle(c).paddingBottom, getComputedStyle(c).borderTopWidth, getComputedStyle(c).borderBottomWidth] }; }))`));
          for (const c of cells) all.push({ key, name, ph, size: zn, ...c });
          if (zn === sizes[0] || key === 'reaction' || process.env.R139_SNAP_ALL) await snap(H, `e-${key}-${ph}-${TAG()}-${zn}`);
        }
        await touchDevice(H, 1280, 720, false);
      }
      M.emit('minigame.testStep', {});
      await H.waitFor(`(document.querySelector('.mg-card')?.dataset.phase ?? '') !== ${JSON.stringify(ph)}`, 8000);
      await sleep(250);
    }
    await toLobby();
  }
  // 표 — 종류 × 단계마다 가장 어긋난 칸
  const bad = all.filter((c) => Math.abs(c.dx) > 1 || Math.abs(c.dy) > 1);
  const rows = ['| 종류 | 단계 | 잰 칸 수 | 어긋난 칸(±1px 넘음) |', '|---|---|---|---|'];
  for (const key of keys) {
    for (const ph of ['rules', 'play', 'roundResult', 'final']) {
      const here = all.filter((c) => c.key === key && c.ph === ph);
      const b = bad.filter((c) => c.key === key && c.ph === ph);
      rows.push(`| ${sh.minigameInfo(key).name} | ${ph} | ${here.length} | ${b.length ? b.map((c) => `${c.size} .${c.cls} "${c.text}" dx ${c.dx} dy ${c.dy}`).join('<br>') : '없음'} |`);
    }
  }
  table(ROOT, 'e', rows);
  writeFileSync(path.join(ROOT, 'tmp', 'r139', `${TAG()}-e.json`), JSON.stringify(all, null, 1));
  record(`★★★ R139 1-E 미니게임 ${keys.length}종 칸 속 글 가운데(±1px) — 어긋난 칸 ${bad.length}`, bad.length === 0, JSON.stringify(bad.slice(0, 12)));
  for (const so of [M, G1]) so.close();
  H.close();
}

// 1-E 이름 — 방 설정 미니게임 체크 목록 · 미니게임 머리 줄에서 "반응속도 테스트"가 한 줄 · 안 잘림(4크기 + 1536×864)
async function partEname(ctx) {
  const { browser, ROOT, sleep, record, newPage, signUp, touchDevice, snap } = ctx;
  const { gbRoom } = await import('./ui-check-r138.mjs');
  const rows = ['| 크기 | 체크 목록 줄 수 | 글 폭 / 칸 폭 |', '|---|---|---|'];
  const P = await newPage(browser, 'r139en', true);
  await touchDevice(P, 1280, 720, false);
  await signUp(P, 'r139en', `이름${Date.now().toString(36).slice(-3)}`);
  await gbRoom(ctx, P, 'R139 E 이름');
  await sleep(600);
  for (const sz of GATE_SIZES) {
    await touchDevice(P, sz.w, sz.h, !sz.pc);
    await sleep(500);
    await P.evaluate("document.querySelector('[data-sum=\"mg\"]')?.click()");
    await P.waitFor("document.querySelector('.set-sheet') !== null", 3000);
    await sleep(400);
    if (!(await P.evaluate("document.querySelector('[data-mg-all]') !== null"))) await P.evaluate("document.querySelector('.mg-set-row [role=switch], .mg-set-row button')?.click()");
    await P.waitFor("document.querySelector('[data-mg-all]') !== null", 3000).catch(() => false);
    await sleep(300);
    if (!(await P.evaluate("document.querySelector('[data-mg-list]') !== null"))) await P.evaluate("document.querySelector('[data-mg-all]')?.click()");
    await P.waitFor("document.querySelector('[data-mg-list]') !== null", 3000).catch(() => false);
    await sleep(300);
    const m = JSON.parse(await P.evaluate(`JSON.stringify((() => { const i = document.querySelector('[data-mg-key="reaction"]'); const sp = i?.parentElement?.querySelector('span'); if (!sp) return null; i.scrollIntoView({ block: 'center' }); const rg = document.createRange(); rg.selectNodeContents(sp); const tops = new Set([...rg.getClientRects()].map((r) => Math.round(r.top))); return { text: sp.innerText, lines: tops.size, sw: sp.scrollWidth, cw: sp.clientWidth }; })())`));
    await snap(P, `e-name-list-${TAG()}-${sz.w}x${sz.h}`);
    rows.push(`| ${sz.w}×${sz.h} | ${m?.lines} | ${m?.sw} / ${m?.cw} |`);
    record(`★★ R139 1-E "반응속도 테스트" 체크 목록 한 줄 · 안 잘림 ${sz.n}`, m && m.text === '반응속도 테스트' && m.lines === 1 && m.sw <= m.cw + 1, JSON.stringify(m));
    await P.evaluate("document.querySelector('.set-sheet .sheet-close')?.click()");
    await sleep(300);
  }
  table(ROOT, 'ename', rows);
  P.close();
}

/** 소켓 봇(가입 · 로그인) — 화면 없이 방에 들어가는 손님 */
export async function sockBot(ctx, tag, nick) {
  const { BASE, sleep } = ctx;
  const { io: ioc } = await import('socket.io-client');
  const loginId = `${ctx.ACCOUNT_PREFIX}_${tag}`.toLowerCase();
  let res = await fetch(`${BASE}/api/auth/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId, password: 'uic1234', nickname: nick }) });
  if (res.status !== 200) res = await fetch(`${BASE}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId, password: 'uic1234' }) });
  const cookie = (res.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).find((c) => /^qw_session[^=]*=/.test(c)) ?? '';
  // ★ R140 — 가입 · 로그인이 다 실패하면(닉네임 겹침 등) 조용히 빈 봇이 되던 것 → 바로 알린다
  if (!cookie) console.log(`  [sockBot] ★ 가입 · 로그인 실패 ${loginId} (${nick}) — 닉네임 겹침?`);
  const so = ioc(BASE, { transports: ['websocket'], extraHeaders: { cookie }, reconnection: false });
  await new Promise((r) => so.once('connect', r));
  so.on('room.state', (st) => (so.snap = st));
  so.on('question.started', (q) => (so.epoch = q.epoch));
  so.on('game.result', () => (so.result = true));
  await sleep(150);
  return so;
}

// 1-F 노래 — 정답 공개 연도 딱지 하나 · 결과는 순위표만(10명 · 가장 긴 닉네임 · 동점) · 스크롤 0
async function partF(ctx) {
  const { browser, BASE, ROOT, sleep, record, newPage, touchDevice, snap, signUp } = ctx;
  const rows = ['| 크기 | 공개 연도 딱지 | 결과 — 곡 정보 | 결과 스크롤 | 순위 줄(보임/10) |', '|---|---|---|---|---|'];
  const stamp = Date.now().toString(36).slice(-2);
  const host = await sockBot(ctx, 'r139fh', `방장가나다라마${stamp}`.slice(0, 10));
  const room = await new Promise((r) => { host.once('room.state', (st) => r(st.room)); host.emit('room.create', { title: 'R139 F 노래 결과', kind: 'quiz', maxPlayers: 10 }); });
  const guests = [];
  for (let i = 0; i < 8; i += 1) {
    const g = await sockBot(ctx, `r139fg${i}`, `긴닉네임열글자${i}${stamp}`.slice(0, 10));
    g.emit('room.join', { roomId: room.code });
    guests.push(g);
    await sleep(120);
  }
  const H = await newPage(browser, 'r139f', true);
  await touchDevice(H, 1280, 720, false);
  await signUp(H, 'r139f', `보는사람열글자닉${stamp}`.slice(0, 10));
  await H.goto(`${BASE}/r/${room.code}`);
  await H.waitFor("document.querySelector('.stage') !== null", 10000);
  await sleep(600);
  host.emit('lobby.updateSettings', { mode: 'song', minigameOnly: false, songCount: 5, questionCount: 5 });
  await sleep(500);
  host.result = false;
  host.emit('game.start', {});
  // 첫 곡 공개(방장 넘기기) — 연도 딱지
  const until = Date.now() + 30000;
  while (host.epoch == null && Date.now() < until) await sleep(100);
  await sleep(1500);
  host.emit('host.forceSkip', { epoch: host.epoch });
  await H.waitFor("document.querySelector('[data-song-info]') !== null", 8000);
  await sleep(600);
  const chips = JSON.parse(await H.evaluate("JSON.stringify([...document.querySelectorAll('[data-song-info] .badge')].map((b) => b.innerText.trim()))"));
  const yearChips = chips.filter((c) => /^[0-9]{4}$|년대|20세기/.test(c));
  record('★★★ R139 1-F 정답 공개 — 연도 딱지 하나(연대 없음)', yearChips.length === 1 && /^[0-9]{4}$/.test(yearChips[0]), JSON.stringify(chips));
  for (const [w, h, m] of [[1280, 720, false], [360, 640, true]]) {
    await touchDevice(H, w, h, m);
    await sleep(400);
    await snap(H, `f-reveal-${TAG()}-${w}x${h}`);
  }
  await touchDevice(H, 1280, 720, false);
  // 나머지 곡 넘기기 → 결과(전원 0점 = 동점)
  const skipped = new Set([host.epoch]);
  const until2 = Date.now() + 90000;
  while (!host.result && Date.now() < until2) {
    if (host.epoch != null && !skipped.has(host.epoch)) { skipped.add(host.epoch); await sleep(800); host.emit('host.forceSkip', { epoch: host.epoch }); }
    await sleep(150);
  }
  await H.waitFor("document.querySelector('.result-card, [data-result]') !== null", 20000);
  await sleep(800);
  for (const sz of GATE_SIZES) {
    await touchDevice(H, sz.w, sz.h, !sz.pc);
    await sleep(500);
    const sc = JSON.parse(await H.evaluate(SCROLL_JS));
    const info = JSON.parse(await H.evaluate("JSON.stringify({ song: document.querySelector('[data-song-result], .song-result') !== null, cover: document.querySelectorAll('.result-card img[src*=mzstatic]').length, rows: (() => { const rs = [...document.querySelectorAll('.result-card .rank-row, .result-card li, .ranking li')]; const vis = rs.filter((r) => { const b = r.getBoundingClientRect(); return b.height > 0 && b.top >= 0 && b.bottom <= innerHeight + 1; }); return { all: rs.length, vis: vis.length }; })() })"));
    await snap(H, `f-result-${TAG()}-${sz.w}x${sz.h}`);
    rows.push(`| ${sz.w}×${sz.h} | ${chips.join(' · ')} | ${info.song || info.cover ? '있음 ✗' : '없음 ✓'} | ${sc.sh}/${sc.ih} ${sc.ok ? '✓' : '✗'} | ${info.rows.vis}/${info.rows.all} |`);
    record(`★★★ R139 1-F 노래 결과 = 순위표만 · 10명 · 스크롤 0 ${sz.w}×${sz.h}`, !info.song && info.cover === 0 && sc.ok && info.rows.all >= 10 && info.rows.vis >= 10, JSON.stringify({ sc, info }));
  }
  table(ROOT, 'f', rows);
  for (const so of [host, ...guests]) so.close();
  H.close();
}

// 1-G 방 관리 — 로비 [방 설정] 요약 칸 옆 [방 관리](방장만) · 창(PC 가운데 · 휴대폰 아래 끝) · ⚙ · ☰ 에서 빠짐
async function partG(ctx) {
  const { browser, BASE, ROOT, sleep, record, newPage, signUp, touchDevice, snap } = ctx;
  const { gbRoom } = await import('./ui-check-r138.mjs');
  const rows = ['| 크기 | 누구 | 단추 | 칸 높이(형제) | 줄 넘침 | 창 자리 | 창 줄 | 스크롤 |', '|---|---|---|---|---|---|---|---|'];
  const H = await newPage(browser, 'r139g', true);
  await touchDevice(H, 1280, 720, false);
  await signUp(H, 'r139g', `관리방장${Date.now().toString(36).slice(-3)}`);
  const code = await gbRoom(ctx, H, 'R139 G 방 관리');
  const G = await newPage(browser, 'r139g2', true);
  await touchDevice(G, 1280, 720, false);
  await signUp(G, 'r139g2', `손님${Date.now().toString(36).slice(-3)}`);
  await G.goto(`${BASE}/r/${code}`);
  await G.waitFor("document.querySelector('.stage') !== null", 10000);
  await sleep(800);
  const M = `JSON.stringify((() => { const b = document.querySelector('[data-room-manage]'); const cells = [...document.querySelectorAll('[data-sum-cells] > button')]; const box = document.querySelector('[data-sum-cells]'); const hs = cells.map((c) => Math.round(c.getBoundingClientRect().height)); const clipped = cells.filter((c) => { const v = c.querySelector('b'); return v && v.scrollWidth > v.clientWidth + 1; }).length; return { has: !!b, h: b ? Math.round(b.getBoundingClientRect().height) : null, hs, over: box ? box.scrollWidth - box.clientWidth : null, clipped }; })())`;
  for (const sz of [{ w: 1280, h: 720, n: 'pc', m: false }, { w: 1536, h: 864, n: 'lap', m: false }, { w: 360, h: 600, n: 'm360s', m: true }, { w: 360, h: 640, n: 'm360g', m: true }, { w: 390, h: 844, n: 'm390', m: true }]) {
    for (const [who, P] of [['방장', H], ['손님', G]]) {
      await touchDevice(P, sz.w, sz.h, sz.m);
      await sleep(500);
      const m = JSON.parse(await P.evaluate(M));
      const sc = JSON.parse(await P.evaluate(SCROLL_JS));
      let win = '—', wrows = '—';
      if (who === '방장') {
        const eq = m.hs.every((x) => Math.abs(x - m.hs[0]) <= 1);
        record(`★★★ R139 1-G 방장 — 요약 칸 끝 [방 관리] · 형제와 같은 높이 · ≥ 44 · 줄 넘침 0 ${sz.n}`, m.has && eq && m.h >= 44 && m.over <= 0 && m.clipped === 0, JSON.stringify(m));
        await snap(P, `g-host-${TAG()}-${sz.w}x${sz.h}`);
        await P.evaluate("document.querySelector('[data-room-manage]')?.click()");
        await P.waitFor("document.querySelector('.set-sheet [data-manage-rows]') !== null", 3000);
        await sleep(500);
        const w = JSON.parse(await P.evaluate("JSON.stringify((() => { const f = document.querySelector('.set-sheet'); const r = f.getBoundingClientRect(); return { cx: Math.round(r.left + r.width / 2), bottom: Math.round(r.bottom), w: Math.round(r.width), rows: [...f.querySelectorAll('[data-manage]')].map((x) => x.dataset.manage) }; })())"));
        const ok = sz.m ? Math.abs(w.bottom - sz.h) <= 1 && w.w >= sz.w - 1 : Math.abs(w.cx - sz.w / 2) <= 2;
        win = sz.m ? `아래 끝(bottom ${w.bottom}) · 폭 ${w.w}` : `가운데(중심 ${w.cx} / ${sz.w / 2})`;
        wrows = w.rows.join(' · ');
        record(`★★★ R139 1-G [방 관리] 창 — ${sz.m ? '아래 끝 · 폭 가득' : '화면 가운데'} · 정원 · 방 잠금 · 방 종류 ${sz.n}`, ok && w.rows.join() === 'cap,lock,kind', JSON.stringify(w));
        const sc2 = JSON.parse(await P.evaluate(SCROLL_JS));
        record(`★★ R139 1-G 창 연 화면 스크롤 0 ${sz.n}`, sc2.ok, JSON.stringify(sc2));
        await snap(P, `g-win-${TAG()}-${sz.w}x${sz.h}`);
        await P.evaluate("document.querySelector('.set-sheet .sheet-close')?.click()");
        await sleep(400);
        // ⚙ · ☰ 에 방 관리가 없다(로비)
        if (sz.m) {
          await P.evaluate("document.querySelector('#menu-btn')?.click()");
          await sleep(500);
          const inMenu = await P.evaluate("[...document.querySelectorAll('.menu-modal .menu-group')].map((g) => g.innerText).join('|')");
          record(`★★ R139 1-G 휴대폰 ☰ — 방 관리 묶음 없음(로비) ${sz.n}`, !/방 관리/.test(inMenu) && !(await P.evaluate("document.querySelector('.menu-modal [data-manage-rows]') !== null")), inMenu);
          await P.key('Escape', { code: 'Escape', vk: 27 }).catch(() => undefined);
          await sleep(300);
        } else {
          await P.evaluate("document.querySelector('[data-gear-btn]')?.click()");
          await sleep(500);
          const tabs = await P.evaluate("[...document.querySelectorAll('[data-gear-tab]')].map((t) => t.innerText.trim()).join('|')");
          record(`★★ R139 1-G PC ⚙ — 방 관리 탭 없음(로비) ${sz.n}`, !/방 관리/.test(tabs), tabs);
          await P.key('Escape', { code: 'Escape', vk: 27 }).catch(() => undefined);
          await sleep(300);
        }
      } else {
        record(`★★★ R139 1-G 손님 — [방 관리] 단추도 자리도 없음 ${sz.n}`, !m.has, JSON.stringify(m));
        await snap(P, `g-guest-${TAG()}-${sz.w}x${sz.h}`);
      }
      rows.push(`| ${sz.w}×${sz.h} | ${who} | ${m.has ? '있음' : '없음'} | ${m.h ?? '—'} (${m.hs.join('·')}) | ${m.over} | ${win} | ${wrows} | ${sc.sh}/${sc.ih} ${sc.ok ? '✓' : '✗'} |`);
      record(`★★★ R139 1-G 방 대기 스크롤 0 ${who} ${sz.n}`, sc.ok, JSON.stringify(sc));
    }
  }
  table(ROOT, 'g', rows);
  H.close();
  G.close();
}

// 1-H 연락처 줄 — PC 첫 화면 맨 아래 · 휴대폰 ☰ → 안내 맨 아래 · 방 안에는 없음
async function partH(ctx) {
  const { browser, BASE, ROOT, sleep, record, newPage, signUp, touchDevice, snap } = ctx;
  const rows = ['| 크기 | 자리 | 줄 | 아래 끝 / 화면 | 스크롤 |', '|---|---|---|---|---|'];
  const P = await newPage(browser, 'r139h', true);
  await touchDevice(P, 1280, 720, false);
  await signUp(P, 'r139h', `연락${Date.now().toString(36).slice(-3)}`);
  for (const sz of GATE_SIZES) {
    await touchDevice(P, sz.w, sz.h, !sz.pc);
    await P.goto(`${BASE}/`);
    await P.waitFor("document.querySelector('[data-gb-together]') !== null", 10000);
    await sleep(700);
    const home = JSON.parse(await P.evaluate("JSON.stringify((() => { const l = document.querySelector('[data-contact-line=\"home\"]'); const r = l?.getBoundingClientRect(); const play = document.querySelector('.lob2-play')?.getBoundingClientRect(); return { has: !!l, text: l?.innerText.replace(/\s+/g, ' ').trim() ?? '', bottom: r ? Math.round(r.bottom) : null, mail: document.querySelector('[data-contact-mail]')?.getAttribute('href') ?? null, playBottom: play ? Math.round(play.bottom) : null }; })())"));
    const sc = JSON.parse(await P.evaluate(SCROLL_JS));
    if (sz.pc) {
      record(`★★★ R139 1-H PC 첫 화면 맨 아래 연락처 줄 — 화면 안 · 스크롤 0 ${sz.n}`, home.has && home.bottom <= sz.h && sc.ok && /문의 quizdojang@gmail.com/.test(home.text) && /제보/.test(home.text) && /© 2026 퀴즈도장/.test(home.text) && !/·/.test(home.text) && home.mail === 'mailto:quizdojang@gmail.com', JSON.stringify({ home, sc }));
      await snap(P, `h-home-${TAG()}-${sz.w}x${sz.h}`);
      // 메일 누름 → 복사 알림 · 제보 누름 → 제보 창
      await P.evaluate("document.querySelector('[data-contact-mail]')?.addEventListener('click', (e) => e.preventDefault(), { once: true })");
      await P.evaluate("document.querySelector('[data-contact-mail]')?.click()");
      await sleep(250);
      const copied = await P.evaluate("document.querySelector('[data-contact-copied]') !== null");
      record(`★★ R139 1-H 메일 누름 → "주소를 복사했어요" ${sz.n}`, copied, '');
      await snap(P, `h-copied-${TAG()}-${sz.w}x${sz.h}`);
      await P.evaluate("document.querySelector('[data-contact-report]')?.click()");
      await sleep(600);
      const rep = await P.evaluate("document.querySelector('[data-sheet=\"report\"]') !== null");
      record(`★★ R139 1-H 제보 → 제보 창 ${sz.n}`, rep, '');
      await P.key('Escape', { code: 'Escape', vk: 27 }).catch(() => undefined);
      await sleep(300);
      rows.push(`| ${sz.w}×${sz.h} | 첫 화면 | ${home.text} | ${home.bottom}/${sz.h} | ${sc.sh}/${sc.ih} ${sc.ok ? '✓' : '✗'} |`);
    } else {
      record(`★★ R139 1-H 휴대폰 첫 화면에는 연락처 줄 없음 ${sz.n}`, !home.has && sc.ok, JSON.stringify({ home, sc }));
      await P.evaluate("document.querySelector('#gb-menu-btn')?.click()");
      await sleep(400);
      await P.evaluate("[...document.querySelectorAll('.menu-item')].find((b) => /안내/.test(b.innerText))?.click()");
      await P.waitFor("document.querySelector('[data-sheet=\"info\"]') !== null", 3000);
      await sleep(500);
      const info = JSON.parse(await P.evaluate("JSON.stringify((() => { const l = document.querySelector('[data-sheet=\"info\"] [data-contact-line=\"info\"]'); const sheet = document.querySelector('[data-sheet=\"info\"]'); if (l) l.scrollIntoView({ block: 'end' }); const kids = sheet ? [...sheet.querySelectorAll('*')].filter((e) => e.getClientRects().length) : []; const last = l ? Math.round(l.getBoundingClientRect().bottom) : null; const tap = [...(l?.querySelectorAll('a, button') ?? [])].map((e) => Math.round(e.getBoundingClientRect().height)); return { has: !!l, text: l?.innerText.replace(/\s+/g, ' ').trim() ?? '', last, tap }; })())"));
      const sc2 = JSON.parse(await P.evaluate(SCROLL_JS));
      record(`★★★ R139 1-H 휴대폰 ☰ → 안내 맨 아래 연락처 줄 · 누르는 것 ≥ 40 ${sz.n}`, info.has && /문의 quizdojang@gmail.com/.test(info.text) && info.tap.every((h) => h >= 40) && sc2.ok, JSON.stringify({ info, sc2 }));
      await snap(P, `h-info-${TAG()}-${sz.w}x${sz.h}`);
      rows.push(`| ${sz.w}×${sz.h} | ☰ → 안내 | ${info.text} | 누르는 높이 ${info.tap.join('·')} | ${sc2.sh}/${sc2.ih} ${sc2.ok ? '✓' : '✗'} |`);
      await P.key('Escape', { code: 'Escape', vk: 27 }).catch(() => undefined);
      await sleep(300);
    }
  }
  table(ROOT, 'h', rows);
  P.close();
}

export async function r139Flow(ctx, partArg) {
  const parts = partArg.split(',');
  for (const p of parts) {
    if (p === 'a') await partA(ctx);
    else if (p === 'c') await partC(ctx);
    else if (p === 'd') await partD(ctx);
    else if (p === 'e') await partE(ctx);
    else if (p === 'ename') await partEname(ctx);
    else if (p === 'f') await partF(ctx);
    else if (p === 'g') await partG(ctx);
    else if (p === 'h') await partH(ctx);
    else if (p === 'liar') await (await import('./ui-check-r139-liar.mjs')).liarFlow(ctx);
    else if (p === 'draw') await (await import('./ui-check-r139-draw.mjs')).drawFlow(ctx);
    else if (p === 'chat') await (await import('./ui-check-r139-chat.mjs')).chatFlow(ctx);
    else if (p === 'ach') await (await import('./ui-check-r139-ach.mjs')).achFlow(ctx);
    else ctx.record(`R139 — 모르는 부분 ${p}`, false);
  }
}
