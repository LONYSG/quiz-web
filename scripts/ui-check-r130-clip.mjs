// =============================================================================
// ★★ R130 C — 창 안 요소가 활성(hover · focus-visible · 누름 · 고른 상태)일 때 테두리 · 초점 고리 · 그림자가 창에 잘리나
//   `node scripts/ui-check.mjs --r130=clip` (GONGBANG=1 SOLO=1 BELT=1) · 표 → tmp/r130/clip-<tag>.md
//   찬종: "설정 메뉴 팝업에서 맨 위 버튼의 위쪽이 활성화 됐을때 약간 짤려."
//   방법: 창 안의 누를 수 있는 요소를 모두 찾아(쉴 때 창 안에 다 보이는 것만 — 스크롤로 가려진 것은 뺀다)
//     CDP CSS.forcePseudoState 로 상태를 하나씩 억지로 건 채, 요소의 바깥 상자(테두리 + 초점 고리 outline + 단단한 그림자 + transform)가
//     잘라 내는 조상(overflow ≠ visible)들의 보이는 칸 안에 다 들어오는지 좌표로 잰다. 0.5px 넘게 나가면 FAIL.
// =============================================================================
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const STATES = ['rest', 'hover', 'focus-visible', 'active'];

/** 창 안 후보에 번호를 붙인다(쉴 때 다 보이는 것만) — 돌려줌: 개수 */
const MARK_JS = (root) => `(() => {
  document.querySelectorAll('[data-r130c]').forEach((e) => e.removeAttribute('data-r130c'));
  const roots = [...document.querySelectorAll(${JSON.stringify(root)})].filter((e) => e.getClientRects().length > 0);
  let i = 0;
  const clipOf = (el, stop) => {
    let L = -1e9, T = -1e9, R = 1e9, B = 1e9;
    const by = {};
    const nm = (e) => (typeof e.className === 'string' && e.className.trim() ? e.className.trim().split(/\\s+/).slice(0, 2).join('.') : e.tagName.toLowerCase());
    for (let e = el.parentElement; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') {
        const r = e.getBoundingClientRect();
        const l = r.left + e.clientLeft, t = r.top + e.clientTop;
        if (l > L) { L = l; by.left = nm(e); }
        if (t > T) { T = t; by.top = nm(e); }
        if (l + e.clientWidth < R) { R = l + e.clientWidth; by.right = nm(e); }
        if (t + e.clientHeight < B) { B = t + e.clientHeight; by.bottom = nm(e); }
      }
      if (e === stop) break;
    }
    return { L, T, R, B, by };
  };
  window.__r130clip = clipOf;
  for (const root of roots) {
    for (const el of root.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, [tabindex]:not([tabindex="-1"]), [role=tab], [role=switch], label:has(input)')) {
      if (el.getClientRects().length === 0) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none') continue;
      if (el.closest('label') && el.tagName === 'INPUT' && (el.type === 'checkbox' || el.type === 'radio') && getComputedStyle(el).opacity === '0') continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      const c = clipOf(el, root);
      if (r.left < c.L - 0.5 || r.top < c.T - 0.5 || r.right > c.R + 0.5 || r.bottom > c.B + 0.5) continue; // 쉴 때부터 가려진 것(스크롤 칸 밖)
      el.dataset.r130c = String(i);
      i += 1;
    }
  }
  return i;
})()`;

/** 번호 i 요소의 지금 바깥 상자 vs 잘라 내는 칸 — 넘친 px(위 · 아래 · 왼 · 오) */
const ONE_JS = (i, root) => `JSON.stringify((() => {
  const el = document.querySelector('[data-r130c="${i}"]');
  if (!el) return null;
  const root = el.closest(${JSON.stringify(root)});
  const cs = getComputedStyle(el);
  const r = el.getBoundingClientRect();
  let L = r.left, T = r.top, R = r.right, B = r.bottom;
  const ow = cs.outlineStyle !== 'none' ? parseFloat(cs.outlineWidth) || 0 : 0;
  if (ow > 0) { const e = ow + (parseFloat(cs.outlineOffset) || 0); L -= e; T -= e; R += e; B += e; }
  // 단단한 그림자(흐림 ≤ 1px — 고리 · 테두리처럼 보이는 것)만 센다
  if (cs.boxShadow && cs.boxShadow !== 'none') {
    for (const sh of cs.boxShadow.split(/,(?![^(]*\\))/)) {
      if (/inset/.test(sh)) continue;
      const n = (sh.replace(/rgba?\\([^)]*\\)|#[0-9a-f]+|[a-z-]+\\([^)]*\\)/gi, '').match(/-?[\\d.]+px/g) || []).map(parseFloat);
      const [x = 0, y = 0, blur = 0, spread = 0] = n;
      if (blur > 1 || (spread <= 0 && x === 0 && y === 0)) continue;
      L = Math.min(L, r.left + x - spread); T = Math.min(T, r.top + y - spread); R = Math.max(R, r.right + x + spread); B = Math.max(B, r.bottom + y + spread);
    }
  }
  const c = window.__r130clip(el, root);
  const over = { top: c.T - T, bottom: B - c.B, left: c.L - L, right: R - c.R };
  const nm = (el.dataset.menu || el.dataset.infoTab || el.dataset.gearTab || el.getAttribute('aria-label') || el.innerText || el.tagName).replace(/\\s+/g, ' ').trim().slice(0, 18);
  return { nm, tag: el.tagName.toLowerCase(), cls: (typeof el.className === 'string' ? el.className : '').split(/\\s+/).slice(0, 2).join('.'), over, by: c.by };
})())`;

export async function clipWindow(page, { root, label, sleep, rows }) {
  await page.evaluate(`(() => { if (!document.getElementById('r130-notrans')) { const s = document.createElement('style'); s.id = 'r130-notrans'; s.textContent = '*,*::before,*::after{transition:none!important;animation:none!important}'; document.head.appendChild(s); } })()`);
  const n = await page.evaluate(MARK_JS(root));
  await page.send('DOM.enable');
  await page.send('CSS.enable');
  const doc = await page.send('DOM.getDocument', { depth: 0 });
  const bad = [];
  for (let i = 0; i < n; i += 1) {
    const q = await page.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: `[data-r130c="${i}"]` });
    if (!q?.nodeId) continue;
    for (const st of STATES) {
      if (st !== 'rest') await page.send('CSS.forcePseudoState', { nodeId: q.nodeId, forcedPseudoClasses: st === 'focus-visible' ? ['focus', 'focus-visible'] : [st] });
      await sleep(15);
      const m = JSON.parse(await page.evaluate(ONE_JS(i, root)));
      if (st !== 'rest') await page.send('CSS.forcePseudoState', { nodeId: q.nodeId, forcedPseudoClasses: [] });
      if (!m) continue;
      const worst = Object.entries(m.over).filter(([, v]) => v > 0.5);
      if (worst.length) {
        const d = worst.map(([k, v]) => `${k} ${Math.round(v * 10) / 10}px(${m.by?.[k] ?? '?'})`).join(' ');
        bad.push(`${m.nm}(${st}) ${d}`);
        rows?.push({ window: label, el: `${m.nm} <${m.tag}.${m.cls}>`, state: st, clipped: d });
      }
    }
  }
  // ★ 덮인 단추 — 창 안 단추 가운데 점에서 맨 위 요소가 그 단추(또는 안)인가(R130 끝 점검: 머리줄이 [×] 를 덮어 눌러도 안 닫혔다 — 상태 억지 걸기로는 못 봄)
  const covered = JSON.parse(await page.evaluate(`JSON.stringify([...document.querySelectorAll('[data-r130c]')].filter((el) => el.tagName === 'BUTTON').map((el) => { const r = el.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return top && (top === el || el.contains(top)) ? null : (el.getAttribute('aria-label') || el.innerText || el.className).trim().slice(0, 16) + ' ← ' + (top ? (typeof top.className === 'string' ? top.className.split(/\s+/).slice(0, 2).join('.') : top.tagName) : 'null'); }).filter(Boolean))`));
  for (const c of covered) bad.push(`덮임 ${c}`);
  await page.evaluate("document.getElementById('r130-notrans')?.remove()");
  return { n, bad };
}

export async function clipPart(ctx) {
  const { browser, BASE, ROOT, sleep, record, realClick, signUp, newPage, touchDevice, setTheme, ACCOUNT_PREFIX } = ctx;
  const tag = process.env.R130_TAG ?? 'now';
  const rows = [];
  // ★★ R131 E-3 — R130 에서 못 잰 창 아홉(R131_ONLY=1 이면 이것만)
  const extra = async () => {
    const x = await import('./ui-check-r131-windows.mjs');
    await x.extraClip(ctx, { clipWindow, rows, STATES });
  };
  if (process.env.R131_ONLY) {
    await extra();
    const dir0 = path.join(ROOT, 'tmp', 'r130');
    mkdirSync(dir0, { recursive: true });
    writeFileSync(path.join(dir0, `clip-r131-${tag}.md`), ['| 창 | 요소 | 상태 | 잘린 곳 |', '|---|---|---|---|', ...rows.map((r) => `| ${r.window} | ${r.el} | ${r.state} | ${r.clipped} |`)].join('\n') + '\n');
    return;
  }
  const J = async (page, js) => JSON.parse(await page.evaluate(`JSON.stringify(${js})`));
  const has = async (page, sel) => page.evaluate(`document.querySelector(${JSON.stringify(sel)}) !== null`);
  const press = async (page, key) => {
    const code = key === 'Escape' ? 27 : 0;
    await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode: code });
    await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: code });
    await sleep(200);
  };
  const openCount = (page) => page.evaluate("[...document.querySelectorAll('.sheet[data-sheet], .modal, .confirm-modal')].filter((e) => e.getClientRects().length > 0).length");
  const closeAll = async (page) => {
    for (let i = 0; i < 5; i += 1) {
      if ((await openCount(page)) === 0) return;
      await press(page, 'Escape');
    }
  };
  const ROOT_SEL = '.sheet[data-sheet], .sheet-frame, .modal, .confirm-modal';
  const checkOpen = async (page, label) => {
    const { n, bad } = await clipWindow(page, { root: ROOT_SEL, label, sleep, rows });
    if (n === 0 && / › /.test(label)) {
      console.log(`  ·   ${label}: 이 탭은 다른 창을 연다(잴 요소 0) — 건너뜀`);
      return;
    }
    record(`★★ R130 잘림 — ${label} (요소 ${n} × 상태 ${STATES.length})`, n > 0 && bad.length === 0, n === 0 ? '요소 0 — 창이 안 떴다' : bad.join(' / '));
  };
  /** 창 안 탭 줄(안내 · ⚙ · 프로필 · 포인트샵 탭)을 하나씩 눌러 다시 잰다 */
  const tabsOf = (page) => J(page, `[...document.querySelectorAll('.sheet[data-sheet] [role=tab], .sheet[data-sheet] [data-info-tab], .sheet[data-sheet] [data-gear-tab], .sheet[data-sheet] [data-shop-tab], .sheet[data-sheet] [data-prefs-tab]')].filter((e) => e.getClientRects().length > 0).map((e, i) => { e.dataset.r130tab = String(i); return (e.innerText || e.getAttribute('aria-label') || '').trim().slice(0, 10); })`);
  const sweep = async (page, where, menuBtn, items) => {
    await closeAll(page);
    await realClick(page, menuBtn);
    await sleep(400);
    await checkOpen(page, `${where} ☰ 메뉴`);
    for (const it of items) {
      await closeAll(page);
      await realClick(page, menuBtn);
      await sleep(300);
      if (!(await has(page, it.sel))) {
        record(`★ R130 잘림 — ${where} ${it.name}: 메뉴에 단추가 없다`, false, it.sel);
        continue;
      }
      await realClick(page, it.sel);
      await sleep(550);
      await checkOpen(page, `${where} ${it.name}`);
      const tabs = await tabsOf(page);
      for (let t = 1; t < tabs.length; t += 1) {
        await realClick(page, `[data-r130tab="${t}"]`).catch(() => undefined);
        await sleep(350);
        await checkOpen(page, `${where} ${it.name} › ${tabs[t]}`);
        await tabsOf(page);
      }
    }
    await closeAll(page);
  };
  const HOME = [
    { name: '방 코드', sel: '[data-menu="code"]' },
    { name: '프로필', sel: '[data-menu="profile"]' },
    { name: '포인트샵', sel: '.sheet [data-menu-shop]' },
    { name: '설정', sel: '[data-menu="settings"]' },
    { name: '안내', sel: '[data-menu="info"]' },
    { name: '제보', sel: '.sheet [data-menu-report]' },
  ];
  const P = await newPage(browser, 'r130-clip', true);
  await touchDevice(P, 1280, 720, false);
  await signUp(P, 'r130c', '잘림검사');
  await P.waitFor("document.querySelector('[data-gb-home]') !== null", 8000);
  const configs = [
    { n: 'PC 1280 파스텔', w: 1280, h: 720, touch: false, theme: 'pastel' },
    { n: 'PC 1280 밤', w: 1280, h: 720, touch: false, theme: 'night' },
    // 배율 125% — 1280×720 화면에서 CSS 폭 1024 · 기기 배율 1.25(소수 px 반올림이 생기는 자리)
    { n: 'PC 배율 125%', w: 1024, h: 576, touch: false, theme: 'pastel', dsf: 1.25 },
    { n: '모바일 390 파스텔', w: 390, h: 844, touch: true, theme: 'pastel' },
    { n: '모바일 390 밤', w: 390, h: 844, touch: true, theme: 'night' },
  ];
  const only = process.env.R130_CLIP_ONLY ? process.env.R130_CLIP_ONLY.split(',') : null;
  for (const cf of configs) {
    if (only && !only.some((o) => cf.n.includes(o))) continue;
    await touchDevice(P, cf.w, cf.h, cf.touch);
    if (cf.dsf) await P.send('Emulation.setDeviceMetricsOverride', { width: cf.w, height: cf.h, deviceScaleFactor: cf.dsf, mobile: false });
    if (cf.dsf) await P.evaluate("localStorage.setItem('qw.uiMode', 'pc')");
    await P.goto(`${BASE}/`);
    await P.waitFor("document.querySelector('[data-gb-home]') !== null", 8000);
    await setTheme(P, cf.theme);
    await sleep(500);
    await sweep(P, `첫 화면 ${cf.n}`, '#gb-menu-btn', HOME);
    // [친구] 창
    await closeAll(P);
    await realClick(P, '#friends-btn');
    await sleep(450);
    await checkOpen(P, `첫 화면 ${cf.n} [친구]`);
    await closeAll(P);
    if (cf.dsf) await P.evaluate("localStorage.removeItem('qw.uiMode')");
  }
  // 방 안 — 모바일 ☰ · PC 위 막대
  const { io: ioc } = await import('socket.io-client');
  const loginId = `${ACCOUNT_PREFIX}_r130ch`.toLowerCase();
  // ★ 닉네임은 겹치면 가입이 거절된다 → 판마다 다른 이름 · 거절되면 로그인
  const nick = `잘림방${String(ACCOUNT_PREFIX).slice(-4)}`;
  let res = await fetch(`${BASE}/api/auth/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId, password: 'uic1234', nickname: nick }) });
  if (res.status !== 200) res = await fetch(`${BASE}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId, password: 'uic1234' }) });
  const cookie = (res.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).find((c) => c.startsWith('qw_session=')) ?? '';
  console.log('  [방장 봇]', res.status, cookie ? 'cookie ok' : 'cookie 없음', loginId, nick);
  const s = ioc(BASE, { transports: ['websocket'], extraHeaders: { cookie }, reconnection: false });
  const timeout = (ms, what) => new Promise((_, rej) => setTimeout(() => rej(new Error(`${what} — ${ms}ms 안에 안 옴`)), ms));
  await Promise.race([new Promise((r) => s.once('connect', r)), timeout(8000, '방장 봇 연결')]);
  // ★ 연결 직후에는 서버가 멈춘 혼자 하기 판을 DB 에서 찾는 동안(restorePausedRun) 그 계정을 busy 로 둔다 → 그 사이 방 만들기는 "혼자 하기 중" 으로 거절(R128 경합 · 보고서)
  await sleep(1000);
  const room = await Promise.race([
    new Promise((r) => {
      s.once('room.state', (st) => r(st.room));
      s.once('error', (e) => console.log('  [방장 봇 오류]', JSON.stringify(e)));
      s.emit('room.create', { title: '잘림 검사 방', kind: 'quiz', maxPlayers: 8 });
    }),
    timeout(8000, '방 만들기'),
  ]);
  if (!only || only.some((o) => '방 안 모바일'.includes(o))) {
    await touchDevice(P, 390, 844, true);
    await P.goto(`${BASE}/r/${room.code}`);
    await P.waitFor("document.querySelector('.stage') !== null", 10000);
    await setTheme(P, 'pastel');
    await sleep(700);
    if (process.env.R130_PROBE) console.log('  [방 안]', await P.evaluate("location.pathname + ' | ' + [...document.querySelectorAll('button')].filter((b) => b.getClientRects().length).map((b) => b.id || b.className).slice(0, 20).join(', ') + ' | ' + document.body.innerText.slice(0, 200).replace(/\s+/g, ' ')"));
    await sweep(P, '방 안 모바일 390', '#menu-btn', [
      { name: '초대', sel: '[data-menu="invite"]' },
      { name: '친구', sel: '[data-menu="friends"]' },
      { name: '프로필', sel: '[data-menu="profile"]' },
      { name: '포인트샵', sel: '.sheet [data-menu-shop]' },
      { name: '설정', sel: '[data-menu="settings"]' },
      { name: '안내', sel: '[data-menu="info"]' },
      { name: '제보', sel: '.sheet [data-menu-report]' },
    ]);
  }
  if (!only || only.some((o) => '방 안 PC'.includes(o))) {
    await touchDevice(P, 1280, 720, false);
    await P.goto(`${BASE}/r/${room.code}`);
    await P.waitFor("document.querySelector('.stage') !== null", 10000);
    await setTheme(P, 'pastel');
    await sleep(700);
    for (const it of [
      { name: '초대', sel: '#invite-btn' },
      { name: '친구', sel: '#friends-btn' },
      { name: '프로필', sel: '#rename-btn' },
      { name: '포인트샵', sel: '#shop-btn' },
      { name: '⚙', sel: '.room-tools .prefs-toggle' },
    ]) {
      await closeAll(P);
      if (!(await has(P, it.sel))) continue;
      await realClick(P, it.sel);
      await sleep(500);
      await checkOpen(P, `방 안 PC ${it.name}`);
      const tabs = await tabsOf(P);
      for (let t = 1; t < tabs.length; t += 1) {
        await realClick(P, `[data-r130tab="${t}"]`).catch(() => undefined);
        await sleep(350);
        await checkOpen(P, `방 안 PC ${it.name} › ${tabs[t]}`);
        await tabsOf(P);
      }
    }
    await closeAll(P);
  }
  s.close();
  await extra();
  const dir = path.join(ROOT, 'tmp', 'r130');
  mkdirSync(dir, { recursive: true });
  const lines = ['| 창 | 요소 | 상태 | 잘린 곳 |', '|---|---|---|---|', ...rows.map((r) => `| ${r.window} | ${r.el} | ${r.state} | ${r.clipped} |`)];
  writeFileSync(path.join(dir, `clip-${tag}.md`), lines.join('\n') + '\n');
  console.log(`  ★ 잘림 표 → tmp/r130/clip-${tag}.md (${rows.length}줄)`);
  P.close();
}
