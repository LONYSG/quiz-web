// =============================================================================
// ★★★ R143 0부 (docs/30 §1 · §4) — 두 엔진(크롬 · 사파리 WebKit)을 같은 꼴로 여는 길 + 키보드 흉내 + 장면 기록
//
//   ui-check 의 옛 길은 크롬 CDP 하나다(scripts/ui-check.mjs Page). 사파리 동작(아이폰 · 아이패드)은 검사한 적이 없다.
//   이 파일은 Playwright(개발 의존성)로 chromium · webkit 을 띄우고, 옛 Page 와 같은 손잡이(evaluate · goto · waitFor · click · setInput · text)를
//   가진 꾸러미를 돌려준다 → 옛 도우미(signUp · loginAs · createRoom)를 그대로 쓴다.
//
// ★ 키보드 흉내(0-2 에서 잰 것 — tmp/r143/engines.md):
//   Playwright 의 setViewportSize 는 두 엔진 모두 innerHeight 까지 줄인다(옛 안드로이드 꼴) — 사파리는 키보드가 와도 innerHeight 가 그대로이고
//   visualViewport 만 준다. WebKit 에는 visualViewport 만 줄이는 길이 없다(CDP Emulation 없음 · 확대도 아님).
//   → 검사 전용 대체(KB_SHIM): window.visualViewport 를 진짜 값을 따르는 대리 객체로 바꿔 끼우고 키보드 높이 · 위 끝(offsetTop)만 빼고 더한다.
//     사파리 모델: 키보드가 오면 보이는 높이 = 화면 높이 − 키보드 · 입력칸이 아래에 있으면 사파리가 보이는 영역을 키보드 높이만큼 밀어 올린다(offsetTop).
//     같은 대리 객체를 두 엔진에 같이 끼운다 — "흉내" 결과는 표에 `키보드 흉내(visualViewport 대체)`로 적고 실기기(찬종)와 나눈다.
//   하드웨어 키보드(아이패드 키보드 연결)는 초점만 있고 높이 그대로(h 0) · 또는 단축 막대(약 55px).
// =============================================================================
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

/** 환경표(docs/30 §4) — 값과 출처. 태블릿 · 폰의 "보이는 크기"는 브라우저 머리(주소창 · 탭 줄)를 뺀 값 */
export const ENVS = {
  pc: { w: 1280, h: 720, touch: false, dpr: 1, form: 'pc', src: 'ui-check 기준 PC(D-232)' },
  lap: { w: 1536, h: 864, touch: false, dpr: 1.25, form: 'pc', src: 'ui-check 125% 노트북' },
  m360: { w: 360, h: 640, touch: true, dpr: 3, form: 'phone', kb: 260, src: '갤럭시 S25(찬종) 360×640' },
  m360s: { w: 360, h: 600, touch: true, dpr: 2, form: 'phone', kb: 260, src: '아이폰 SE · 옛 갤럭시 360×600' },
  m390: { w: 390, h: 844, touch: true, dpr: 3, form: 'phone', kb: 300, src: '아이폰 390×844' },
  // 아이패드 미니6 — 찬종 사진(R143 tmp/r143-ipad)에서 잰 화면 744×1133 · 사파리 탭 줄 + 주소창 ≈ 130px → 보이는 높이
  'ipadmini-p': { w: 744, h: 1003, screen: { width: 744, height: 1133 }, touch: true, dpr: 2, form: 'tablet', kb: 360, src: '아이패드 미니6 세로(찬종 사진 744×1133 − 머리 130)' },
  'ipadmini-l': { w: 1133, h: 614, screen: { width: 1133, height: 744 }, touch: true, dpr: 2, form: 'tablet', kb: 400, src: '아이패드 미니6 가로(찬종 사진 1133×744 − 머리 130)' },
  'ipad-p': { w: 810, h: 1080, touch: true, dpr: 2, form: 'tablet', kb: 360, src: "Playwright devices['iPad (gen 7)'] 810×1080" },
  'ipad-l': { w: 1080, h: 810, touch: true, dpr: 2, form: 'tablet', kb: 400, src: "Playwright devices['iPad (gen 7) landscape'] 1080×810" },
  'tab-p': { w: 640, h: 1024, touch: true, dpr: 2.25, form: 'tablet', kb: 330, src: "Playwright devices['Galaxy Tab S9'] 640×1024" },
  'tab-l': { w: 1024, h: 640, touch: true, dpr: 2.25, form: 'tablet', kb: 330, src: "Playwright devices['Galaxy Tab S9 landscape'] 1024×640" },
  // 폴드 펼침 — Playwright 기기 목록(1.65)의 Galaxy Z Fold 6 펼친 화면(보이는 영역 928×1004) — 거의 네모
  fold: { w: 928, h: 1004, touch: true, dpr: 2.25, form: 'tablet', kb: 330, src: "Playwright devices['Galaxy Z Fold 6'] 928×1004(펼침)" },
  // ★★★ R145 — 폴드 접은 바깥 화면(찬종 12-07 "폴드류") — 갤럭시 Z 폴드5 커버 344×882 · 화소 배율 2.625(크롬 개발자 도구 기기 목록 "Galaxy Z Fold 5").
  //   Playwright 1.65 기기 목록의 커버 화면은 Fold 6 Cover 484×1112 · Fold 7 Cover 360×764 뿐 — 360 보다 좁은 것이 없어 크롬 목록 값을 쓴다(지시서 "약 344"와 같음)
  'fold-c': { w: 344, h: 882, touch: true, dpr: 2.625, form: 'phone', kb: 300, src: '크롬 개발자 도구 "Galaxy Z Fold 5"(접은 바깥 화면) 344×882 · 2.625' },
  // ★★★ R145 — 브라우저 배율(찬종 노트북 = FHD · 윈도 125%): 배율 z 면 CSS 크기 = 화면 ÷ z · 화소 배율 × z(터치 없음 · PC)
  'pc-z125': { w: 1024, h: 576, touch: false, dpr: 1.25, form: 'pc', src: '1280×720 에서 브라우저 125%' },
  'pc-z150': { w: 853, h: 480, touch: false, dpr: 1.5, form: 'pc', src: '1280×720 에서 브라우저 150%' },
  'lap-z125': { w: 1229, h: 691, touch: false, dpr: 1.5625, form: 'pc', src: '1536×864(FHD 윈도 125%) 에서 브라우저 125%' },
  'lap-z150': { w: 1024, h: 576, touch: false, dpr: 1.875, form: 'pc', src: '1536×864(FHD 윈도 125%) 에서 브라우저 150%' },
  // ★★★ R161 5-1 — 넓은 모니터(찬종 화면 = QHD 2560×1440 · 윈도 배율 100 · 125 · 150% · 4K)
  'pc-fhd': { w: 1920, h: 1080, touch: false, dpr: 1, form: 'pc', src: 'FHD 100%(= 4K 200%)' },
  'pc-q150': { w: 1707, h: 960, touch: false, dpr: 1.5, form: 'pc', src: 'QHD 2560×1440 · 윈도 150%' },
  'pc-q125': { w: 2048, h: 1152, touch: false, dpr: 1.25, form: 'pc', src: 'QHD 2560×1440 · 윈도 125%' },
  'pc-qhd': { w: 2560, h: 1440, touch: false, dpr: 1, form: 'pc', src: 'QHD 100%(= 4K 150%) · 찬종 화면' },
  'pc-uhd': { w: 3840, h: 2160, touch: false, dpr: 1, form: 'pc', src: '4K 100%' },
  'iphone-l': { w: 734, h: 343, touch: true, dpr: 3, form: 'phone', kb: 200, src: "Playwright devices['iPhone 15 landscape'] 734×343" },
  'galaxy-l': { w: 780, h: 360, touch: true, dpr: 3, form: 'phone', kb: 200, src: "Playwright devices['Galaxy S24 landscape'] 780×360" },
};

/** 검사 전용 — visualViewport 대리 객체(위 주석) */
export const KB_SHIM = `(() => {
  const real = window.visualViewport;
  if (!real || window.__kb) return;
  const st = { h: 0, top: 0 };
  const fake = new EventTarget();
  for (const k of ['width', 'offsetLeft', 'pageLeft', 'scale']) Object.defineProperty(fake, k, { get: () => real[k] });
  Object.defineProperty(fake, 'height', { get: () => Math.max(0, real.height - st.h) });
  Object.defineProperty(fake, 'offsetTop', { get: () => real.offsetTop + st.top });
  Object.defineProperty(fake, 'pageTop', { get: () => real.pageTop + st.top });
  let onr = null, ons = null;
  Object.defineProperty(fake, 'onresize', { get: () => onr, set: (f) => { if (onr) fake.removeEventListener('resize', onr); onr = f; if (f) fake.addEventListener('resize', f); } });
  Object.defineProperty(fake, 'onscroll', { get: () => ons, set: (f) => { if (ons) fake.removeEventListener('scroll', ons); ons = f; if (f) fake.addEventListener('scroll', f); } });
  real.addEventListener('resize', () => fake.dispatchEvent(new Event('resize')));
  real.addEventListener('scroll', () => fake.dispatchEvent(new Event('scroll')));
  Object.defineProperty(window, 'visualViewport', { configurable: true, get: () => fake });
  window.__kb = {
    set(h, top) { st.h = h; st.top = top; fake.dispatchEvent(new Event('resize')); fake.dispatchEvent(new Event('scroll')); },
    get() { return { h: st.h, top: st.top }; },
  };
})()`;

/** 장면 기록(docs/30 §1) — 방 종류 · 역할 · 단계 · 차례 · 크기 · 터치 · innerHeight · visualViewport · 초점 · kb-open */
export const SCENE_JS = `JSON.stringify((() => {
  const de = document.documentElement;
  const room = document.querySelector('.room');
  const vv = window.visualViewport;
  const a = document.activeElement;
  const head = document.querySelector('.room-head');
  const canvas = document.querySelector('[data-draw-canvas]');
  const liar = document.querySelector('[data-liar-phase]');
  const vis = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  return {
    screen: room ? 'room' : document.querySelector('.tabs') ? 'auth' : document.querySelector('.gb-home, .gongbang, [data-gb-home]') ? 'home' : 'other',
    kind: head?.dataset.roomKind ?? null,
    state: room?.dataset.state ?? null,
    drawPhase: room?.dataset.drawPhase ?? null,
    role: canvas ? (canvas.classList.contains('can') ? 'drawer' : 'guesser') : null,
    liarPhase: liar?.dataset.liarPhase ?? null,
    liarMyTurn: liar ? !!document.querySelector('[data-liar-chat-mode="say"]') : null,
    mg: document.querySelector('.mg-card')?.dataset.phase ?? null,
    ui: de.dataset.ui ?? null,
    form: de.dataset.form ?? null,
    w: innerWidth, ih: innerHeight,
    sw: screen.width, sh: screen.height,
    touch: matchMedia('(pointer: coarse)').matches,
    vvh: vv ? Math.round(vv.height) : null, vvt: vv ? Math.round(vv.offsetTop) : null,
    kbSim: window.__kb ? window.__kb.get() : null,
    focus: a && a !== document.body ? (a.tagName.toLowerCase() + (a.dataset?.chatInput !== undefined ? '[data-chat-input]' : a.className ? '.' + String(a.className).split(' ')[0] : '')) : null,
    kbOpen: de.classList.contains('kb-open'),
    kbFit: !!document.querySelector('.room.kb-fit'),
    rotate: vis(document.querySelector('[data-rotate-ask]')),
    scrollY: Math.round(scrollY),
  };
})())`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browsers = new Map();

export async function launch(engine) {
  if (browsers.has(engine)) return browsers.get(engine);
  const pw = await import('playwright');
  // ★★★ R161 1 — 'chrome-h' · 'msedge-h' = 화면에 뜨는 진짜 크롬 · 엣지(운영체제 키 입력 · 진짜 입력기 재현 장치 — scripts/ime-rig/)
  //   창의 pid 는 표식 인자(--qw-tag)로 찾는다(Playwright 1.65 Browser 에 process() 가 없다)
  const hm = /^(chrome|msedge)-h$/.exec(engine);
  let b;
  if (hm) {
    const tag = `qwh${Date.now().toString(36)}`;
    b = await pw.chromium.launch({ headless: false, channel: hm[1], args: ['--window-position=40,30', `--window-size=${process.env.R161_WIN ?? '1400,860'}`, `--qw-tag=${tag}`] });
    const { execFileSync } = await import('node:child_process');
    const exe = hm[1] === 'msedge' ? 'msedge.exe' : 'chrome.exe';
    b.osPid = Number(execFileSync('powershell', ['-NoProfile', '-c', `(Get-CimInstance Win32_Process -Filter "Name='${exe}'" | ? { $_.CommandLine -like '*${tag}*' -and $_.CommandLine -notlike '*--type=*' } | select -First 1).ProcessId`], { encoding: 'utf8' }).trim());
  } else b = await pw[engine].launch({ headless: true });
  browsers.set(engine, b);
  return b;
}
export async function closeAll() {
  for (const b of browsers.values()) await b.close().catch(() => {});
  browsers.clear();
}

/** 옛 Page(CDP) 와 같은 손잡이 꾸러미 */
export async function openPage(engine, envName, label, { base, seen = true } = {}) {
  const env = ENVS[envName];
  if (!env) throw new Error(`환경 없음: ${envName}`);
  const b = await launch(engine);
  const headed = /-h$/.test(engine);
  const ctx = await b.newContext(headed ? { viewport: null, locale: 'ko-KR', timezoneId: 'Asia/Seoul' } : {
    viewport: { width: env.w, height: env.h },
    screen: env.screen ?? { width: env.w, height: env.h },
    deviceScaleFactor: env.dpr,
    hasTouch: env.touch,
    isMobile: env.touch,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  });
  if (!headed) await ctx.addInitScript(KB_SHIM);
  // ★ R150 C — QW_THEME=office|night|pastel: 첫 그림 전에 테마(theme.ts 와 같은 저장 열쇠)
  if (process.env.QW_THEME) await ctx.addInitScript(`try { localStorage.setItem('qw.theme.v1', '${process.env.QW_THEME}'); } catch {}`);
  if (seen) await ctx.addInitScript("try { localStorage.setItem('qw.flag.tourSeen', '1'); localStorage.setItem('qw.flag.emojiHelpDismissed', '1'); localStorage.setItem('qw.flag.emojiDemoSeen', '1'); } catch {}");
  const page = await ctx.newPage();
  page.on('pageerror', (e) => (P.pageErrors ??= []).push(String(e.message).slice(0, 300)));
  const P = {
    engine,
    envName,
    env,
    label,
    osPid: b.osPid ?? null,
    pw: page,
    ctx,
    kbState: { h: 0, top: 0 },
    async evaluate(expr) {
      return page.evaluate(expr);
    },
    async goto(url) {
      await page.goto(url, { waitUntil: 'domcontentloaded' }).catch(() => {});
      await sleep(900);
    },
    async waitFor(expr, ms = 8000) {
      const until = Date.now() + ms;
      while (Date.now() < until) {
        if (await page.evaluate(`Boolean(${expr})`).catch(() => false)) return true;
        await sleep(150);
      }
      return false;
    },
    click(lbl) {
      return page.evaluate(`(() => {
        const labelOf = (el) => [...el.childNodes].filter(n => !(n.nodeType === 1 && n.tagName === 'KBD')).map(n => n.textContent).join('').trim();
        const all = [...document.querySelectorAll('button')].filter(x => labelOf(x) === ${JSON.stringify(lbl)});
        const b = all.find(x => x.getClientRects().length > 0) ?? all[0];
        if (!b || b.disabled) return false;
        b.click();
        return true;
      })()`);
    },
    setInput(sel, value) {
      return page.evaluate(`(() => {
        const el = document.querySelector(${JSON.stringify(sel)});
        if (!el) return false;
        const d = Object.getOwnPropertyDescriptor(el.constructor.prototype, 'value');
        d.set.call(el, ${JSON.stringify(String(value))});
        el.dispatchEvent(new Event('input', { bubbles: true }));
        return true;
      })()`);
    },
    text() {
      return page.evaluate('document.body.innerText');
    },
    async close() {
      await ctx.close().catch(() => {});
    },
    /** 진짜 누르기(터치 환경은 tap · 아니면 마우스) — 가운데가 가려졌는지도 같이 */
    async tap(sel, text = null) {
      const info = await page.evaluate(`(() => {
        const els = [...document.querySelectorAll(${JSON.stringify(sel)})].filter((b) => b.getClientRects().length);
        const el = ${text === null ? 'els[0]' : `els.find((b) => b.innerText.trim() === ${JSON.stringify(text)})`};
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const x = r.left + r.width / 2, y = r.top + r.height / 2;
        const top = document.elementFromPoint(x, y);
        return { x, y, hit: Boolean(top && (top === el || el.contains(top))) };
      })()`);
      if (!info) return { ok: false, hit: false };
      if (env.touch) await page.touchscreen.tap(info.x, info.y);
      else await page.mouse.click(info.x, info.y);
      await sleep(200);
      return { ok: true, hit: info.hit };
    },
    /** 진짜 입력(한글 포함) — 초점을 준 뒤 글자를 넣는다 */
    async typeInto(sel, text) {
      await P.tap(sel);
      await page.keyboard.insertText(text);
      await sleep(120);
    },
  };
  return P;
}

/** 키보드 흉내 — h = 키보드 높이(0 = 내림) · top = 보이는 영역 위 끝(사파리가 밀어 올린 만큼 — 기본: 입력칸이 아래면 키보드 높이만큼) */
export async function kb(P, h, top = null) {
  const t = top ?? h;
  P.kbState = { h, top: t };
  await P.pw.evaluate(`window.__kb && window.__kb.set(${h}, ${t})`);
  await sleep(350);
}
/** 키보드 올림 = 입력칸에 초점 + 키보드 높이(사파리는 초점이 먼저 · 키보드가 그 뒤에 올라온다) */
export async function kbUp(P, sel = '[data-chat-input]', h = null) {
  const kh = h ?? P.env.kb ?? 300;
  await P.pw.evaluate(`(() => { const i = [...document.querySelectorAll(${JSON.stringify(sel)})].find((e) => e.getClientRects().length && !e.disabled); i?.focus(); return !!i; })()`);
  await sleep(120);
  await kb(P, kh);
}
/** 키보드 내림 — keepFocus = 아이패드 [키보드 내리기] 단추(초점이 남는다) · 아니면 입력칸 밖을 눌러 초점이 빠진다 */
export async function kbDown(P, { keepFocus = false } = {}) {
  await kb(P, 0, 0);
  if (!keepFocus) {
    await P.pw.evaluate('document.activeElement?.blur()');
    await sleep(250);
  }
}
/** 회전 — 짝 환경(…-p ↔ …-l · 같은 기기의 세로 · 가로 보이는 크기)으로 바꾼다 · 키보드가 떠 있으면 그 방향 키보드 높이로 다시 */
export const pairOf = (name) => (name.endsWith('-p') ? name.slice(0, -2) + '-l' : name.endsWith('-l') ? name.slice(0, -2) + '-p' : null);
export async function rotate(P) {
  const was = P.kbState.h;
  const to = pairOf(P.envName);
  const e = to && ENVS[to] ? ENVS[to] : { w: P.pw.viewportSize().height, h: P.pw.viewportSize().width, kb: P.env.kb };
  await P.pw.setViewportSize({ width: e.w, height: e.h });
  if (to && ENVS[to]) {
    P.envName = to;
    P.env = ENVS[to];
  }
  await sleep(500);
  if (was > 0) await kb(P, e.kb ?? was);
  await sleep(400);
}
/** 크기 바꾸기(같은 맥락 · 터치 그대로) */
export async function resize(P, w, h) {
  await P.pw.setViewportSize({ width: w, height: h });
  await sleep(450);
}

export async function scene(P) {
  return JSON.parse(await P.pw.evaluate(SCENE_JS));
}
/** 기대와 대 본다 — 다르면 그 측정 · 사진은 무효(docs/30 §1) */
export async function sceneCheck(P, expect) {
  const s = await scene(P);
  const diff = [];
  for (const [k, v] of Object.entries(expect ?? {})) {
    if (v === undefined) continue;
    const got = s[k];
    const ok = typeof v === 'function' ? v(got, s) : Array.isArray(v) ? v.includes(got) : got === v;
    if (!ok) diff.push(`${k}=${JSON.stringify(got)}(기대 ${typeof v === 'function' ? '조건' : JSON.stringify(v)})`);
  }
  return { ok: diff.length === 0, diff, scene: { ...s, engine: P.engine, env: P.envName } };
}
export const sceneLine = (s) => `${s.engine}/${s.env} ${s.w}×${s.ih} 터치${s.touch ? '○' : '×'} ui=${s.ui}${s.form ? '/' + s.form : ''} · ${s.screen}${s.kind ? ' ' + s.kind : ''}${s.state ? ' ' + s.state : ''}${s.drawPhase ? ' ' + s.drawPhase : ''}${s.role ? ' ' + s.role : ''}${s.liarPhase ? ' liar:' + s.liarPhase + (s.liarMyTurn ? '(내 차례)' : '') : ''}${s.mg ? ' mg:' + s.mg : ''} · vv ${s.vvh}@${s.vvt}${s.kbSim?.h ? ` (흉내 kb ${s.kbSim.h})` : ''} · 초점 ${s.focus ?? '없음'} · kb-open ${s.kbOpen ? '○' : '×'}${s.rotate ? ' · 돌려 달라는 화면' : ''}`;

/** 사진 — 키보드 흉내 중이면 키보드 자리를 회색 판으로 칠하고(보이는 영역 밖은 어둡게) 찍는다 */
export async function shot(P, dir, name) {
  mkdirSync(dir, { recursive: true });
  const k = P.kbState;
  if (k.h > 0) {
    await P.pw.evaluate(`(() => {
      const vv = window.visualViewport; const t = vv.offsetTop, b = vv.offsetTop + vv.height;
      const mk = (top, h, bg, txt) => { const d = document.createElement('div'); d.dataset.kbShade = '1'; d.style.cssText = 'position:fixed;left:0;right:0;z-index:2147483647;pointer-events:none;display:flex;align-items:center;justify-content:center;font:600 14px sans-serif;color:#fff;top:' + top + 'px;height:' + h + 'px;background:' + bg; d.textContent = txt; document.body.appendChild(d); };
      if (t > 0) mk(0, t, 'rgba(0,0,0,.55)', '(사파리가 밀어 올려 안 보이는 위쪽)');
      mk(b, Math.max(0, innerHeight - b), 'rgba(90,90,100,.92)', '키보드(흉내)');
    })()`);
  }
  const file = path.join(dir, `${name}.png`);
  await P.pw.screenshot({ path: file });
  if (k.h > 0) await P.pw.evaluate("document.querySelectorAll('[data-kb-shade]').forEach((d) => d.remove())");
  return file;
}

/** 계정 — 맥락 안에서 가입(쿠키가 그 맥락에 남는다) */
export async function signUpApi(P, base, loginId, nickname) {
  const r = await P.ctx.request.post(`${base}/api/auth/signup`, { data: { loginId, password: 'uic1234', nickname } });
  if (r.status() !== 200) {
    const r2 = await P.ctx.request.post(`${base}/api/auth/login`, { data: { loginId, password: 'uic1234' } });
    if (r2.status() !== 200) throw new Error(`가입 · 로그인 실패 ${loginId} ${r.status()} ${r2.status()}`);
  }
}

export function writeTable(dir, name, rows) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, name), rows.join('\n') + '\n');
}
