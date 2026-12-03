// =============================================================================
// ★★★ R138 — 찬종 12-03 피드백(웹 · 지인 방송) + 샘플 12-03(A-3 · B-1 · C-1 · D-1) — `ui-check --r138=a,b,…`
//   서버(ui-check.mjs 가 --r138 일 때 넣는다): GONGBANG=1 SOLO=1 BELT=1 (+ R138_ENV='{"K":"V"}' 로 더)
//   R138_TAG=before|after(기본 after) · 사진 docs/design/r138(SHOT_DIR) · 표 tmp/r138/<tag>-<part>.md
//   부분: a 가입 선물 안내 시각
// =============================================================================
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const TAG = () => process.env.R138_TAG ?? 'after';

function table(ROOT, part, rows) {
  const dir = path.join(ROOT, 'tmp', 'r138');
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, `${TAG()}-${part}.md`), rows.join('\n') + '\n');
}

/** 공방 켠 첫 화면에서 방 만들기(같이 하기 → 만들기 → 종류 → 제목) — 돌려줌: 방 코드 */
export async function gbRoom(ctx, P, title, kind = 'quiz') {
  const { sleep, realType, realClick } = ctx;
  await P.evaluate("document.querySelector('[data-gb-together]')?.click()");
  await sleep(300);
  await P.waitFor("document.querySelector('[data-gb-make]') !== null", 5000);
  await P.evaluate("document.querySelector('[data-gb-make]').click()");
  await P.waitFor("document.querySelector('[data-gb-title]') !== null", 5000);
  await P.evaluate(`document.querySelector('[data-gb-create] [data-kind="${kind}"]')?.click()`);
  await sleep(200);
  await realType(P, '[data-gb-title]', title);
  await realClick(P, '.modal .gb-wide');
  await P.waitFor("location.pathname.startsWith('/r/') && document.querySelector('.stage') !== null", 10000);
  return P.evaluate("location.pathname.split('/')[2]");
}

/** 새 계정 가입 → 첫 화면이 그려진 시각과 안내가 뜬 시각의 차이(ms) */
async function partA(ctx) {
  const { browser, BASE, ROOT, sleep, record, newPage, touchDevice, ACCOUNT_PREFIX, snap } = ctx;
  const rows = ['| 크기 | 첫 화면(ms) | 안내(ms) | 차이(ms) | 안내 꼴 |', '|---|---|---|---|---|'];
  const sizes = [
    { w: 1280, h: 720, n: 'pc', mobile: false },
    { w: 360, h: 640, n: 'm360g', mobile: true },
  ];
  for (const [i, sz] of sizes.entries()) {
    const P = await newPage(browser, `r138a-${sz.n}`, true);
    if (sz.mobile) await touchDevice(P, sz.w, sz.h);
    else await P.setViewport(sz.w, sz.h);
    await P.goto(BASE);
    await P.waitFor(`[...document.querySelectorAll('button')].some((b) => b.innerText.trim() === '회원가입')`, 10000);
    await P.click('회원가입');
    await sleep(300);
    // 검사 아이디(uic…)는 가입 선물이 없다(R137 · 개발 서버) → 실제 새 회원처럼 선물을 받는 아이디로 가입하고 끝에 지운다
    const login = `r138new${i}${Date.now().toString(36).slice(-4)}`;
    await P.evaluate(`(() => {
      const set = (el, v) => { const d = Object.getOwnPropertyDescriptor(el.constructor.prototype, 'value'); d.set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
      const i = [...document.querySelectorAll('form input')];
      set(i[0], ${JSON.stringify(login)}); set(i[1], ${JSON.stringify(`가입${i}${Date.now().toString(36).slice(-3)}`)}); set(i[2], 'uic1234');
      window.__r138 = { home: null, tip: null, kind: null };
      const t0 = () => performance.now();
      const look = () => {
        if (window.__r138.home === null && document.querySelector('.gb-home, .home-bar')) window.__r138.home = t0();
        const tip = document.querySelector('[data-signup-gift], [data-tour]');
        if (window.__r138.tip === null && tip && tip.getClientRects().length > 0) { window.__r138.tip = t0(); window.__r138.kind = tip.hasAttribute('data-tour') ? 'tour' : 'gift'; }
      };
      new MutationObserver(look).observe(document.body, { childList: true, subtree: true, attributes: true });
      return true;
    })()`);
    await sleep(200);
    await P.click('가입하고 시작');
    await P.waitFor('window.__r138 && window.__r138.home !== null', 10000);
    await P.waitFor('window.__r138.tip !== null', 8000);
    const m = JSON.parse(await P.evaluate('JSON.stringify(window.__r138)'));
    const diff = m.tip === null ? null : Math.round(m.tip - m.home);
    rows.push(`| ${sz.w}×${sz.h} | ${Math.round(m.home)} | ${m.tip === null ? '안 뜸(8초)' : Math.round(m.tip)} | ${diff ?? '—'} | ${m.kind ?? '—'} |`);
    record(`★★★ R138 A — ${sz.w}×${sz.h} 가입 직후 첫 화면에 안내가 300ms 안에`, diff !== null && diff <= 300, `diff=${diff}`);
    if (m.tip !== null) {
      await sleep(400);
      await snap(P, `a-gift-${TAG()}-${sz.w}x${sz.h}`);
      // [뽑으러 가기] → 포인트샵(뽑기)이 열린다
      const go = await P.evaluate("(() => { const b = document.querySelector('[data-signup-shop]'); if (!b) return false; b.click(); return true; })()");
      await sleep(600);
      const shop = await P.evaluate("Boolean(document.querySelector('.shop-pop .shop-draw'))");
      record(`★★ R138 A — ${sz.w}×${sz.h} [뽑으러 가기] → 뽑기 화면`, go && shop, `go=${go} shop=${shop}`);
    } else {
      await snap(P, `a-gift-${TAG()}-${sz.w}x${sz.h}`);
    }
    await P.close?.();
  }
  await ctx.cleanupAccounts('r138new%', 'R138 A 새 회원');
  table(ROOT, 'a', rows);
  console.log(rows.join('\n'));
}

/** B 특별 이모티콘 — 내 칸(PC) · 휴대폰 채팅 위(내 색 테두리) · 보내는 길 둘(입력창 · 😊 창 = emoji.send) */
async function partB(ctx) {
  const { browser, BASE, ROOT, sleep, record, newPage, touchDevice, signUp, createRoom, withPg, ACCOUNT_PREFIX, snap, realClick, realType } = ctx;
  const rows = ['| 보낸 길 | 보낸 쪽(PC 1280) 내 칸 그림(px) | PC 채팅 위 큰 반응 | 휴대폰(360×640) 채팅 위 | 휴대폰 테두리 색 = 보낸 사람 색 |', '|---|---|---|---|---|'];
  const H = await newPage(browser, 'r138b-host', true);
  await H.setViewport(1280, 720);
  await signUp(H, 'bh', '이모방장');
  await withPg((c) => c.query(`INSERT INTO account_emojis (account_id, emoji_id) SELECT a.id, e.id FROM accounts a, (SELECT id FROM emojis WHERE category = 'special' ORDER BY id LIMIT 3) e WHERE a.login_id = $1 ON CONFLICT DO NOTHING`, [`${ACCOUNT_PREFIX}_bh`]));
  const sp = (await withPg((c) => c.query(`SELECT id FROM emojis WHERE category = 'special' ORDER BY id LIMIT 3`))).rows.map((r) => Number(r.id));
  await H.goto(BASE);
  await sleep(800);
  const roomId = await gbRoom(ctx, H, 'R138 B 이모티콘');
  const G = await newPage(browser, 'r138b-guest', true);
  await touchDevice(G, 360, 640);
  await signUp(G, 'bg', '이모손님');
  await G.goto(`${BASE}/r/${roomId}`);
  await G.waitFor("document.querySelector('.stage') !== null", 10000);
  await sleep(1200);
  const look = async (label) => {
    // 보낸 직후(튀어 오름 650ms 뒤) — 내 칸 그림 크기 · 채팅 위 층
    await sleep(800);
    const hm = JSON.parse(await H.evaluate(`JSON.stringify((() => {
      const pop = document.querySelector('.seat-card.mine .seat-emoji-pop img, .seat-card.mine .seat-emoji-pop .emoji');
      const r = pop ? pop.getBoundingClientRect() : null;
      const slot = document.querySelector('.seat-card.mine .seat-emoji');
      return { seat: r ? Math.round(Math.min(r.width, r.height)) : 0, slotH: slot ? Math.round(slot.getBoundingClientRect().height) : null, float: document.querySelectorAll('.special-layer .special-float').length };
    })())`));
    const gm = JSON.parse(await G.evaluate(`JSON.stringify((() => {
      const f = document.querySelector('.special-layer .special-float');
      const pic = f ? f.querySelector('.special-float-pic') : null;
      const bc = pic ? getComputedStyle(pic).borderTopColor : null;
      const bw = pic ? getComputedStyle(pic).borderTopWidth : null;
      const p = getComputedStyle(document.documentElement);
      return { float: document.querySelectorAll('.special-layer .special-float').length, bc, bw };
    })())`));
    const hostColor = await G.evaluate(`(() => { const n = [...document.querySelectorAll('.chat-line .nick')].pop(); return n ? getComputedStyle(n).color : null; })()`);
    const same = gm.bc !== null && hostColor !== null && gm.bc === hostColor && parseFloat(gm.bw) > 0;
    rows.push(`| ${label} | ${hm.seat}(칸 높이 ${hm.slotH}) | ${hm.float} | ${gm.float} | ${same ? '같음' : `다름(${gm.bc} · ${gm.bw} / ${hostColor})`} |`);
    return { hm, gm, same };
  };
  // ① 입력창 길(:sp:N: 토큰만)
  await realType(H, '.chat-foot input', `:sp:${sp[0]}:`);
  await H.key?.('Enter');
  const a = await look('입력창(특별만)');
  await snap(H, `b-input-${TAG()}-pc`);
  await snap(G, `b-input-${TAG()}-m360`);
  await sleep(3400);
  // ② 입력창 길(글 + 특별)
  await realType(H, '.chat-foot input', `안녕 :sp:${sp[1]}:`);
  await H.key?.('Enter');
  const b = await look('입력창(글 + 특별)');
  await sleep(3400);
  // ③ 😊 창에서 바로(emoji.send)
  await realClick(H, '.emoji-btn');
  await sleep(300);
  await H.evaluate("(() => { const t = [...document.querySelectorAll('.emoji-tab')].find((x) => x.innerText.includes('✨')); t?.click(); })()");
  await sleep(300);
  await realClick(H, '.emoji-cell.special');
  const c = await look('😊 창');
  await snap(H, `b-picker-${TAG()}-pc`);
  await snap(G, `b-picker-${TAG()}-m360`);
  await H.evaluate("document.querySelector('.emoji-pop .popup-close')?.click()");
  await sleep(3400);
  // ④ 보통 이모지(유니코드)만 — 지금 동작 그대로(칸에 안 뜸 · D-275)
  await realType(H, '.chat-foot input', '😀');
  await H.key?.('Enter');
  const d = await look('보통 이모지 😀(그대로여야 함)');
  for (const [k, v] of [['입력창(특별만)', a], ['입력창(글 + 특별)', b], ['😊 창', c]]) {
    record(`★★★ R138 B — ${k}: PC 내 칸에 그림(≥ 36px) · PC 채팅 위 큰 반응 없음 · 휴대폰 채팅 위 + 보낸 사람 색 테두리`, v.hm.seat >= 36 && v.hm.float === 0 && v.gm.float >= 1 && v.same, JSON.stringify(v));
  }
  record('★★ R138 B — 보통 이모지(유니코드)만은 지금 그대로(칸 · 큰 반응 없음)', d.hm.seat === 0 && d.gm.float === 0, JSON.stringify(d));
  table(ROOT, 'b', rows);
  console.log(rows.join('\n'));
  H.close();
  G.close();
}

/** 지금 떠 있는 창(가장 위) 하나의 자리 */
const WIN_JS = `JSON.stringify((() => {
  const vis = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 1 && r.height > 1 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const ws = [...document.querySelectorAll('.sheet, .sheet-frame, .modal, .person-card, .belt-table-pop, .shop-pop, .emoji-pop, [data-signup-gift]')].filter(vis).filter((w) => !w.closest('.r135-ghost'));
  const top = ws.filter((w) => !ws.some((o) => o !== w && o.contains(w)));
  const w = top[top.length - 1];
  if (!w) return null;
  const r = w.getBoundingClientRect();
  const back = w.closest('.modal-back, .popup-back');
  const sd = [...document.querySelectorAll('.sheet-dim')].find((d) => getComputedStyle(d).display !== 'none');
  const dim = back && getComputedStyle(back).backgroundColor !== 'rgba(0, 0, 0, 0)' ? getComputedStyle(back).backgroundColor : sd ? getComputedStyle(sd).backgroundColor : null;
  return { cls: (w.getAttribute('data-sheet') || w.className || '').toString().split(' ').slice(0, 2).join('.'), x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), cx: Math.round(r.left + r.width / 2), cy: Math.round(r.top + r.height / 2), dim };
})())`;
const BTN_JS = (sel) => `JSON.stringify((() => { const e = [...document.querySelectorAll(${JSON.stringify(sel)})].find((x) => x.getClientRects().length > 0); if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), b: Math.round(r.bottom), cx: Math.round(r.left + r.width / 2), r: Math.round(r.right), label: (e.getAttribute('aria-label') || e.innerText || '').trim().slice(0, 10) }; })())`;

/** C 창 자리 표 — PC 1280×720 · 공방 첫 화면 + 방 안 · 열리는 창 전부 */
async function partC(ctx) {
  const { browser, BASE, ROOT, sleep, record, newPage, signUp, snap, realClick } = ctx;
  const VW = 1280, VH = 720;
  const rows = ['| 화면 | 창 | 여는 단추 | 단추(가운데 x · 아래 y) | 창(왼 x · 위 y · 폭 · 가운데 x) | 판정 |', '|---|---|---|---|---|---|'];
  const P = await newPage(browser, 'r138c', true);
  await P.setViewport(VW, VH);
  await signUp(P, 'ch', '창자리');
  await sleep(800);
  const esc = async () => {
    for (let i = 0; i < 4; i += 1) {
      const any = await P.evaluate(WIN_JS);
      if (any === 'null') break;
      await P.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
      await P.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
      await sleep(350);
    }
  };
  /** 단추 아래인가(가운데 기준 · 화면 안으로 민 것 허용) · 가운데인가 */
  const judge = (kind, b, w) => {
    if (!w) return '창 없음';
    if (kind === 'center') {
      const ok = Math.abs(w.cx - VW / 2) <= 4 && Math.abs(w.cy - VH / 2) <= Math.max(8, VH / 2 - w.h / 2) && w.dim && w.dim !== 'rgba(0, 0, 0, 0)';
      return ok ? '가운데 ✓' : `가운데 아님(cx ${w.cx})`;
    }
    if (!b) return '단추 없음';
    const below = w.y >= b.b && w.y <= b.b + 16;
    const want = Math.max(8, Math.min(VW - 8 - w.w, b.cx - w.w / 2));
    const hx = Math.abs(w.x - want) <= 4;
    return below && hx ? '단추 아래 ✓' : `단추 아래 아님(위 ${w.y - b.b} · 가로 ${w.x - Math.round(want)})`;
  };
  const one = async (screen, name, opener, kind, open) => {
    await esc();
    const b = opener ? JSON.parse(await P.evaluate(BTN_JS(opener))) : null;
    await open();
    await sleep(500);
    const w = JSON.parse(await P.evaluate(WIN_JS));
    const j = judge(kind, b, w);
    rows.push(`| ${screen} | ${name} | ${b ? b.label || opener : opener ?? '—'} | ${b ? `${b.cx} · ${b.b}` : '—'} | ${w ? `${w.x} · ${w.y} · ${w.w} · ${w.cx}` : '—'} | ${j} |`);
    record(`★★★ R138 C — ${screen} ${name}: ${kind === 'center' ? '화면 가운데' : '여는 단추 바로 아래'}`, /✓/.test(j), JSON.stringify({ b, w }));
    await snap(P, `c-${TAG()}-${screen === '첫 화면' ? 'home' : 'room'}-${name.replace(/[^가-힣a-z0-9]/gi, '')}`);
  };
  const click = (sel, text = null) => async () => { await realClick(P, sel, text); };
  const menuItem = (menuBtn, text) => async () => {
    await realClick(P, menuBtn);
    await sleep(400);
    await P.evaluate(`(() => { const b = [...document.querySelectorAll('.menu-item')].find((x) => x.getClientRects().length && x.innerText.replace(/\\s+/g, '').includes(${JSON.stringify(text)})); b?.click(); })()`);
  };
  // ── 공방 첫 화면(PC)
  const H = '첫 화면';
  await one(H, '친구', '#friends-btn', 'below', click('#friends-btn'));
  await one(H, '☰ 메뉴', '#gb-menu-btn', 'below', click('#gb-menu-btn'));
  for (const t of ['방코드', '프로필', '포인트샵', '설정', '안내', '제보']) await one(H, `☰ → ${t}`, '#gb-menu-btn', 'below', menuItem('#gb-menu-btn', t));
  // ── 방 안(PC)
  await esc();
  await gbRoom(ctx, P, 'R138 C 창 자리');
  await sleep(800);
  const R = '방 안';
  const top = JSON.parse(await P.evaluate(`JSON.stringify([...document.querySelectorAll('.room-tools > * button, .room-tools > button')].filter((b) => b.getClientRects().length > 0).map((b) => ({ id: b.id, t: (b.getAttribute('aria-label') || b.innerText || '').trim() })))`));
  for (const t of top) {
    if (!t.id || t.id === 'menu-btn') continue;
    const kind = 'below';
    await one(R, t.t || t.id, `#${t.id}`, kind, click(`#${t.id}`));
  }
  await one(R, '설정 ⚙', '[data-gear-btn]', 'below', click('[data-gear-btn]'));
  await one(R, '방 설정(요약 칸)', '[data-sum]', 'center', click('[data-sum]'));
  await one(R, '나가기(확인)', 'button[aria-label="나가기"]', 'below', click('button[aria-label="나가기"]'));
  // 창 안에서 여는 다음 창 → 가운데: ⚙ 설정 → 로그아웃(확인) · ☰(첫 화면은 위에서) 
  await one(R, '⚙ → 로그아웃(창 안의 다음 창)', null, 'center', async () => {
    await realClick(P, '[data-gear-btn]');
    await sleep(450);
    await realClick(P, '[data-sheet="prefs"] button', '로그아웃');
  });
  await esc();
  table(ROOT, 'c', rows);
  console.log(rows.join('\n'));
  P.close();
}

/** D 미니게임 종류 고르기 — 방 설정 창 · 전체 스위치 · 체크 목록 · 요약 칸 · 스크롤 */
async function partD(ctx) {
  const { browser, ROOT, sleep, record, newPage, signUp, snap, realClick, touchDevice } = ctx;
  const rows = ['| 크기 | 목록 칸 수 | 뺀 뒤 요약 | 페이지 스크롤 | 창 본문 스크롤(안) |', '|---|---|---|---|---|'];
  const P = await newPage(browser, 'r138d', true);
  await P.setViewport(1280, 720);
  await signUp(P, 'dh', '고르기방장');
  await gbRoom(ctx, P, 'R138 D 고르기');
  await sleep(600);
  for (const sz of [{ w: 1280, h: 720, n: 'pc', m: false }, { w: 360, h: 600, n: 'm360s', m: true }, { w: 360, h: 640, n: 'm360g', m: true }, { w: 390, h: 844, n: 'm390', m: true }]) {
    if (sz.m) await touchDevice(P, sz.w, sz.h);
    else await touchDevice(P, sz.w, sz.h, false);
    await sleep(500);
    await P.evaluate("document.querySelector('[data-sum=\"mg\"]')?.click()");
    await P.waitFor("document.querySelector('.set-sheet') !== null", 3000);
    await sleep(450);
    // 미니게임 켜기
    if (!(await P.evaluate("document.querySelector('[data-focus-row=\"mg-kinds\"]') !== null"))) await P.evaluate("document.querySelector('.mg-set-row [role=switch], .mg-set-row button')?.click()");
    await P.waitFor("document.querySelector('[data-mg-all]') !== null", 3000).catch(() => false);
    await sleep(700);
    const allSw = await P.evaluate("document.querySelector('[data-mg-all]') !== null");
    // 전체 끔 → 목록
    if (!(await P.evaluate("document.querySelector('[data-mg-list]') !== null"))) await realClick(P, '[data-mg-all]');
    await P.waitFor("document.querySelector('[data-mg-list]') !== null", 3000).catch(() => false);
    await sleep(300);
    const n = await P.evaluate("document.querySelectorAll('[data-mg-list] [data-mg-key]').length");
    // 두 개 빼기(처음 크기에서만)
    const before = await P.evaluate("document.querySelectorAll('[data-mg-list] [data-mg-key]:checked').length");
    if (sz.n === 'pc') {
      rows.push(`| (켰을 때 고른 수 = ${before} — 공방 퀴즈 방 기본 = 퀴즈형만 · 찬종 ⑧) | | | | |`);
      await P.evaluate("document.querySelectorAll('[data-mg-list] [data-mg-key]:checked')[0]?.click()");
      await sleep(300);
      await P.evaluate("document.querySelectorAll('[data-mg-list] [data-mg-key]:checked')[0]?.click()");
      await sleep(500);
    }
    const m = JSON.parse(await P.evaluate(`JSON.stringify({ page: document.scrollingElement.scrollHeight - innerHeight, body: (() => { const b = document.querySelector('.set-sheet .sheet-body'); return b ? b.scrollHeight - b.clientHeight : null; })(), sum: document.querySelector('[data-mg-sum]')?.innerText ?? '' })`));
    await snap(P, `d-${TAG()}-${sz.n}`);
    await P.evaluate("document.querySelector('.set-sheet .sheet-close')?.click()");
    await sleep(400);
    const cell = await P.evaluate("document.querySelector('[data-sum=\"mg\"] b')?.innerText ?? ''");
    rows.push(`| ${sz.w}×${sz.h} | ${n} | 창 "${m.sum}" · 칸 "${cell}" | ${m.page} | ${m.body} |`);
    record(`★★★ R138 D — ${sz.w}×${sz.h} 방 설정 미니게임: 종류 전체 스위치 · 끄면 체크 목록 ${n} · 페이지 스크롤 없음`, allSw && n >= 19 && m.page <= 0, JSON.stringify({ allSw, n, m }));
    if (sz.n === 'pc') record(`★★★ R138 D — 두 개 빼면 창 요약 "${before - 2}개 고름" · 카드 요약 칸 "${before - 2}개"`, m.sum === `${before - 2}개 고름` && cell === `${before - 2}개`, JSON.stringify({ before, sum: m.sum, cell }));
  }
  const keys = await P.evaluate("fetch('/api/site').then(() => null)");
  table(ROOT, 'd', rows);
  console.log(rows.join('\n'));
  P.close();
}

/** 방 설정 창에서 방식 바꾸기(공방 퀴즈 방 — 방식 줄은 창 안) */
async function setMode(ctx, P, mode) {
  const { sleep } = ctx;
  await P.evaluate("document.querySelector('[data-sum]')?.click()");
  await P.waitFor("document.querySelector('.set-sheet') !== null", 4000);
  await sleep(350);
  await P.evaluate(`document.querySelector('.set-sheet button[data-mode="${mode}"]')?.click()`);
  await sleep(700);
  await P.evaluate("document.querySelector('.set-sheet .sheet-close')?.click()");
  await sleep(400);
}
const startBtn = (P) => P.evaluate("[...document.querySelectorAll('button')].find((b) => b.innerText.trim() === '게임 시작')?.click()");

/** F 노래 = 퀴즈 방식 — 정답 채팅이 채팅에 · 위 정답자 띠(퀴즈 .winner) · 해설 자리에 곡 정보 · 옛 "n.n초 만에" 없음 */
async function partF(ctx) {
  const { browser, BASE, ROOT, sleep, record, newPage, signUp, snap, realType, touchDevice, withPg, answerCurrent } = ctx;
  const H = await newPage(browser, 'r138f-host', true);
  await H.setViewport(1280, 720);
  await signUp(H, 'fh', '노래방장');
  const code = await gbRoom(ctx, H, 'R138 F 노래');
  const G = await newPage(browser, 'r138f-g', true);
  await touchDevice(G, 360, 640);
  await signUp(G, 'fg', '노래손님');
  await G.goto(`${BASE}/r/${code}`);
  await G.waitFor("document.querySelector('.stage') !== null", 10000);
  await setMode(ctx, H, 'song');
  await H.evaluate("document.querySelector('[data-song-count-preset=\"5\"]')?.click()");
  await sleep(400);
  await startBtn(H);
  await H.waitFor("document.querySelector('[data-song-cover] img') !== null", 20000).catch(() => false);
  await sleep(1500);
  await snap(H, `f-song-play-${TAG()}-pc`);
  await snap(G, `f-song-play-${TAG()}-m360`);
  const cover = await H.evaluate("document.querySelector('[data-song-cover] img')?.getAttribute('src') ?? ''");
  const prefix = cover.replace(/\/[^/]*$/, '/');
  const title = (await withPg((c) => c.query(`SELECT payload->>'title' t FROM minigame_items WHERE game = 'song' AND payload->'itunes'->>'artworkUrl100' LIKE $1 LIMIT 1`, [`${prefix}%`]))).rows[0]?.t ?? null;
  record('R138 F — 곡 제목을 표지로 찾음(검사 준비)', !!title, JSON.stringify({ cover, title }));
  if (!title) return;
  await realType(G, '.chat-foot input', title);
  await G.key('Enter');
  await H.waitFor("document.querySelector('.reveal') !== null", 6000).catch(() => false);
  await sleep(250);
  await snap(H, `f-song-win-${TAG()}-pc`);
  await snap(G, `f-song-win-${TAG()}-m360`);
  await sleep(900);
  const look = (P) => P.evaluate(`JSON.stringify({
    winner: !!document.querySelector('.reveal .winner .winner-name'),
    plus: document.querySelector('.reveal .winner-plus')?.innerText ?? null,
    answer: document.querySelector('.reveal .reveal-answer strong')?.innerText ?? null,
    info: !!document.querySelector('[data-song-info]'),
    oldSeconds: /초 만에 맞혔어요/.test(document.body.innerText),
    oldSys: [...document.querySelectorAll('.chat-system')].some((e) => /정답!/.test(e.innerText)),
    chat: [...document.querySelectorAll('.chat-line')].some((e) => e.innerText.includes(${JSON.stringify(title)})),
    ceremony: !!document.querySelector('.ceremony'),
  })`).then((x) => JSON.parse(x));
  const h = await look(H);
  const g = await look(G);
  await snap(H, `f-song-reveal-${TAG()}-pc`);
  await snap(G, `f-song-reveal-${TAG()}-m360`);
  for (const [n, v] of [['PC 1280(다른 사람 화면)', h], ['360×640(맞힌 사람)', g]]) {
    record(`★★★ R138 F — ${n}: 정답 글이 채팅에 · 퀴즈 정답자 띠(.winner +1) · 정답 줄 = 제목 · 해설 자리 곡 정보 · 옛 "n초 만에" · "정답!" 시스템 줄 없음`, v.winner && v.chat && v.answer === title && v.info && !v.oldSeconds && !v.oldSys, JSON.stringify(v));
  }
  // 같은 순간 퀴즈(나란히 보기) — 퀴즈로 바꿔 한 문제
  await H.waitFor("document.querySelector('.result-card, [data-result], .game-result') !== null || document.querySelectorAll('[data-song-cover]').length > 0", 3000).catch(() => false);
  H.close();
  G.close();
  const Q = await newPage(browser, 'r138f-q', true);
  await Q.setViewport(1280, 720);
  await signUp(Q, 'fq', '퀴즈방장');
  const code2 = await gbRoom(ctx, Q, 'R138 F 퀴즈 나란히');
  const QG = await newPage(browser, 'r138f-qg', true);
  await touchDevice(QG, 360, 640);
  await signUp(QG, 'fqg', '퀴즈손님');
  await QG.goto(`${BASE}/r/${code2}`);
  await QG.waitFor("document.querySelector('.stage') !== null", 10000);
  await startBtn(Q);
  await Q.waitFor("document.querySelector('.q-text') !== null", 20000).catch(() => false);
  await sleep(1200);
  await snap(Q, `f-quiz-play-${TAG()}-pc`);
  await answerCurrent(Q, QG);
  await Q.waitFor("document.querySelector('.reveal') !== null", 6000).catch(() => false);
  await sleep(1100);
  await snap(Q, `f-quiz-reveal-${TAG()}-pc`);
  await snap(QG, `f-quiz-reveal-${TAG()}-m360`);
  Q.close();
  QG.close();
}

/** G 같이 하기 정답 공개 "곧 넘어감" = 점 다섯(1초마다 하나씩 꺼짐 · 글 없음) */
async function partG(ctx) {
  const { browser, BASE, ROOT, sleep, record, newPage, signUp, snap, touchDevice, answerCurrent } = ctx;
  const Q = await newPage(browser, 'r138g', true);
  await Q.setViewport(1280, 720);
  await signUp(Q, 'gh', '점방장');
  const code = await gbRoom(ctx, Q, 'R138 G 점');
  const QG = await newPage(browser, 'r138g-g', true);
  await touchDevice(QG, 360, 640);
  await signUp(QG, 'gg', '점손님');
  await QG.goto(`${BASE}/r/${code}`);
  await QG.waitFor("document.querySelector('.stage') !== null", 10000);
  await startBtn(Q);
  await Q.waitFor("document.querySelector('.q-text') !== null", 20000).catch(() => false);
  await sleep(800);
  await answerCurrent(Q, QG);
  await Q.waitFor("document.querySelector('.reveal-next [data-next-dots]') !== null", 8000).catch(() => false);
  const seq = [];
  for (let i = 0; i < 6; i += 1) {
    const v = JSON.parse(await Q.evaluate("JSON.stringify((() => { const d = document.querySelector('.reveal-next [data-next-dots]'); return d ? { lit: d.querySelectorAll('span.lit').length, n: d.children.length, label: d.getAttribute('aria-label'), text: document.querySelector('.reveal-next').innerText.trim() } : null; })())"));
    seq.push(v);
    if (i === 1) {
      await snap(Q, `g-dots-${TAG()}-pc`);
      await snap(QG, `g-dots-${TAG()}-m360`);
    }
    await sleep(1000);
  }
  const lits = seq.filter(Boolean).map((v) => v.lit);
  const ok = seq[0] && seq[0].n === 5 && seq[0].text === '' && /초 후 다음 문제/.test(seq[0].label) && lits.every((x, i) => i === 0 || x <= lits[i - 1]) && lits[0] >= 4 && Math.min(...lits) <= 2;
  record('★★★ R138 G — 같이 하기 공개 = 점 다섯 · 1초마다 하나씩 꺼짐 · 글 "N초 후" 없음(뜻은 aria-label)', ok, JSON.stringify(seq));
  writeFileSync(path.join(ROOT, 'tmp', 'r138', `${TAG()}-g.md`), `점 차례(1초마다): ${lits.join(' → ')}\n첫 aria-label: ${seq[0]?.label}\n`);
  Q.close();
  QG.close();
}

/** I-2 노래 볼륨 계정 저장 — 다른 기기(새 창)에서 로그인하면 계정 값 · 옛 이 기기 값은 계정으로 한 번 옮김 · 새 계정 기본 45% */
async function partI(ctx) {
  const { browser, ROOT, sleep, record, newPage, signUp, loginAs, ACCOUNT_PREFIX } = ctx;
  const rows = [];
  const A = await newPage(browser, 'r138i-a', true);
  await A.setViewport(1280, 720);
  await signUp(A, 'ia', '볼륨하나');
  await sleep(1500);
  const before = await A.evaluate("localStorage.getItem('quiz.songVolume')");
  // 이 기기에서 바꿈(사람이 슬라이더를 움직인 것과 같은 길 — songAudio 의 값 + 이벤트)
  await A.evaluate("localStorage.setItem('quiz.songVolume', '0.3'); window.dispatchEvent(new Event('qw:song-volume'))");
  await sleep(1500);
  const saved = await A.evaluate("fetch('/api/auth/prefs').then((r) => r.json()).then((j) => j.prefs?.songVolume ?? null)");
  // 다른 기기(새 창) — 이 기기 값 없음 → 계정 값
  const B = await newPage(browser, 'r138i-b', true);
  await B.setViewport(1280, 720);
  await loginAs(B, `${ACCOUNT_PREFIX}_ia`, 'uic1234');
  await sleep(2000);
  const other = await B.evaluate("localStorage.getItem('quiz.songVolume')");
  // 옛 이 기기 값이 있는 새 계정 → 계정으로 한 번
  const C = await newPage(browser, 'r138i-c', true);
  await C.setViewport(1280, 720);
  await C.goto(ctx.BASE);
  await C.evaluate("localStorage.setItem('quiz.songVolume', '0.6')");
  await signUp(C, 'ic', '볼륨셋');
  await sleep(2000);
  const moved = await C.evaluate("fetch('/api/auth/prefs').then((r) => r.json()).then((j) => j.prefs?.songVolume ?? null)");
  rows.push(`새 계정 이 기기 값: ${before} (없음 = 기본 45%)`, `바꾼 뒤 계정 값: ${saved}`, `다른 창 로그인 뒤 이 기기 값: ${other}`, `옛 이 기기 값 0.6 → 계정: ${moved}`);
  record('★★★ R138 I-2 — 바꾼 노래 볼륨이 계정에(0.3) · 다른 창에서 로그인하면 그 값 · 옛 이 기기 값은 계정으로 한 번(0.6)', before === null && Number(saved) === 0.3 && Number(other) === 0.3 && Number(moved) === 0.6, rows.join(' / '));
  writeFileSync(path.join(ROOT, 'tmp', 'r138', `${TAG()}-i.md`), rows.join('\n') + '\n');
  A.close();
  B.close();
  C.close();
}

/** J 휴대폰이 잠깐 다른 앱(통화 · 카톡)에 갔다 옴 = pagehide(persisted 아님) + 숨김 30초 → 다시 보임 → 몇 초 안에 다시 붙나 */
async function partJ(ctx) {
  const { browser, BASE, ROOT, sleep, record, newPage, signUp, snap, touchDevice } = ctx;
  const H = await newPage(browser, 'r138j-h', true);
  await H.setViewport(1280, 720);
  await signUp(H, 'jh', '연결방장');
  const code = await gbRoom(ctx, H, 'R138 J 연결');
  const G = await newPage(browser, 'r138j-g', true);
  await touchDevice(G, 360, 640);
  await signUp(G, 'jg', '연결손님');
  await G.goto(`${BASE}/r/${code}`);
  await G.waitFor("document.querySelector('.stage') !== null", 10000);
  await sleep(1000);
  const gid = await G.evaluate("document.querySelector('.seat-card.mine, [data-account]')?.dataset.account ?? null");
  const hidden = Number(process.env.R138_J_HIDDEN_MS ?? 30000);
  // 다른 앱으로: 숨김 + pagehide(persisted 아님 — 통화 · 카톡에서 돌아올 때 흔한 꼴)
  await G.evaluate(`(() => {
    Object.defineProperty(document, 'visibilityState', { get: () => window.__r138vis ?? 'visible', configurable: true });
    Object.defineProperty(document, 'hidden', { get: () => (window.__r138vis ?? 'visible') === 'hidden', configurable: true });
    window.__r138vis = 'hidden';
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false }));
    return true;
  })()`);
  await sleep(hidden);
  const offAtHost = await H.evaluate(`(() => { const c = [...document.querySelectorAll('.seat-card')].find((e) => e.innerText.includes('연결손님')); return c ? c.classList.contains('offline') : null; })()`);
  // 다시 보임
  await G.evaluate("(() => { window.__r138vis = 'visible'; document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: false })); return true; })()");
  const t0 = Date.now();
  const back = await H.waitFor(`(() => { const c = [...document.querySelectorAll('.seat-card')].find((e) => e.innerText.includes('연결손님')); return c && !c.classList.contains('offline'); })()`, 15000).catch(() => false);
  const ms = back ? Date.now() - t0 : null;
  record(`★★★ R138 J — 휴대폰 크기 숨김 ${hidden / 1000}초(pagehide · persisted 아님) → 다시 보이면 다시 붙는다(방장 화면에서 접속 표시 돌아옴 · 5초 안)`, back && ms <= 5000, JSON.stringify({ offAtHost, ms }));
  // 끊김 띠 — 보이는 채로 끊기면 0.6초 뒤 띠 · 다시 붙으면 사라짐
  await G.evaluate("window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false }))");
  const bar = await G.waitFor("document.querySelector('[data-reconnect]') !== null", 3000).catch(() => false);
  if (bar) await snap(G, `j-bar-${TAG()}-m360`);
  const gone = await G.waitFor("document.querySelector('[data-reconnect]') === null", 6000).catch(() => false);
  record('★★ R138 J — 끊긴 동안 화면 위 띠 "다시 연결하는 중…" · 붙으면 사라짐', bar && gone, JSON.stringify({ bar, gone }));
  writeFileSync(path.join(ROOT, 'tmp', 'r138', `${TAG()}-j.md`), `숨김 ${hidden}ms 뒤 방장 화면 끊김 표시: ${offAtHost}\n다시 보임 → 다시 붙음: ${ms === null ? '안 붙음(15초)' : `${ms}ms`}\n띠: ${bar} · 사라짐: ${gone}\n`);
  H.close();
  G.close();
}

/** L 초성 꼬리표 — 퀴즈(PC 1280 · 360×600 · 360×640 · 390×844) — 섞인 정답 · 영문만 · 숫자 섞인 한글 문항만 잠깐 활성(끝나면 되돌림) */
async function partL(ctx) {
  const { browser, BASE, ROOT, sleep, record, newPage, signUp, snap, touchDevice, withPg } = ctx;
  const rows = ['| 정답 | 힌트 | 꼬리표 | 크기 | 힌트 줄 줄 수 | 넘침 |', '|---|---|---|---|---|---|'];
  const want = await withPg(async (c) => {
    const pick = async (re) => (await c.query(`SELECT id::text, coalesce(hint_answer, display_answer) a FROM questions WHERE is_active AND status = 'approved' AND question_type = 'short_answer' AND coalesce(hint_answer, display_answer) ~ $1 ORDER BY id LIMIT 1`, [re])).rows[0];
    const list = [await pick('^[0-9]+[A-Za-z]{2,}$'), await pick('^[A-Z]{3,4}$'), await pick('^[가-힣]+[0-9]+[가-힣]*$')].filter(Boolean);
    await c.query(`DROP TABLE IF EXISTS _r138_active`);
    await c.query(`CREATE TABLE _r138_active AS SELECT id FROM questions WHERE is_active`);
    await c.query(`UPDATE questions SET is_active = (id = ANY($1::bigint[])) WHERE is_active`, [list.map((x) => x.id)]);
    return list;
  });
  rows.push(`(문항: ${want.map((w) => `#${w.id} ${w.a}`).join(' · ')})`);
  const H = await newPage(browser, 'r138l-h', true);
  const G = await newPage(browser, 'r138l-g', true);
  try {
    await H.setViewport(1280, 720);
    await signUp(H, 'lh', '초성방장');
    const code = await gbRoom(ctx, H, 'R138 L 초성');
    await touchDevice(G, 360, 600);
    await signUp(G, 'lg', '초성손님');
    await G.goto(`${BASE}/r/${code}`);
    await G.waitFor("document.querySelector('.stage') !== null", 10000);
    await H.evaluate("(() => { const i = document.querySelector('.count-input, [data-count-input]'); if (i) { const d = Object.getOwnPropertyDescriptor(i.constructor.prototype, 'value'); d.set.call(i, '3'); i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); i.blur(); } })()");
    await sleep(600);
    await startBtn(H);
    let lastEp = '';
    for (let i = 0; i < want.length; i += 1) {
      const up = await H.waitFor(`document.querySelector('.room')?.dataset.state === 'QUESTION_ACTIVE' && document.querySelector('.room')?.dataset.epoch !== ${JSON.stringify(lastEp)}`, 45000).catch(() => false);
      if (!up) break;
      lastEp = await H.evaluate("document.querySelector('.room')?.dataset.epoch ?? ''");
      await H.waitFor("document.querySelector('.q-hint.open .hint-value') !== null", 30000).catch(() => false);
      await sleep(600);
      for (const [P, sz] of [[H, '1280×720'], [G, '360×600']]) {
        const m = JSON.parse(await P.evaluate(`JSON.stringify((() => {
          const row = document.querySelector('.q-hint.open .hint-value')?.closest('.q-hint');
          if (!row) return null;
          const lh = parseFloat(getComputedStyle(row).lineHeight) || 24;
          const tags = [...row.querySelectorAll('.hint-tag')];
          const kidH = Math.max(...[...row.children].map((c) => c.getBoundingClientRect().height));
          const rh = row.getBoundingClientRect().height;
          return { hint: row.querySelector('.hint-value').innerText, tags: tags.map((t) => t.innerText), lines: rh <= kidH * 1.5 + 8 ? 1 : 2, h: Math.round(row.getBoundingClientRect().height), over: Math.round(row.scrollWidth - row.clientWidth), page: document.documentElement.scrollWidth - innerWidth };
        })())`));
        if (!m) continue;
        rows.push(`| ${want[i]?.a ?? ''} | ${m.hint} | ${m.tags.join(' + ') || '—'} | ${sz} | ${m.lines} | ${Math.max(m.over, m.page)} |`);
        record(`★★★ R138 L — ${sz} 힌트 "${m.hint}" 꼬리표 ${m.tags.join(' + ')} · 한 줄 · 넘침 0`, m.tags.length >= 1 && m.lines === 1 && m.over <= 0 && m.page <= 0, JSON.stringify(m));
        await snap(P, `l-hint-${i + 1}-${TAG()}-${sz.replace('×', 'x')}`);
      }
      // 다른 휴대폰 크기도(같은 문제)
      for (const [w, h] of [[360, 640], [390, 844]]) {
        await touchDevice(G, w, h);
        await sleep(350);
        const one = await G.evaluate("(() => { const row = document.querySelector('.q-hint.open .hint-value')?.closest('.q-hint'); if (!row) return null; const kidH = Math.max(...[...row.children].map((c) => c.getBoundingClientRect().height)); return row.getBoundingClientRect().height <= kidH * 1.5 + 8 ? 1 : 2; })()");
        record(`★★ R138 L — ${w}×${h} 힌트 줄 한 줄`, one === 1, String(one));
      }
      await touchDevice(G, 360, 600);
      await H.evaluate("document.querySelector('[data-host-skip], .host-skip')?.click()");
      await sleep(200);
    }
  } finally {
    await withPg(async (c) => {
      await c.query(`UPDATE questions SET is_active = true WHERE id IN (SELECT id FROM _r138_active)`);
      await c.query(`DROP TABLE IF EXISTS _r138_active`);
    });
  }
  table(ROOT, 'l', rows);
  console.log(rows.join('\n'));
  H.close();
  G.close();
}

/** M 블랙잭 화면(실험실 장면 — 판 · 결과 · ★ 스크롤 · 판 안 넘침은 실제 방에서 `R134_KEYS=blackjack ui-check --r134=mg` 가 잰다 — 실험실 쪽 페이지 스크롤은 표에만) — 휴대폰 3크기 + PC · 규칙 줄 · A 두 가지 합계 · 단추 화면 안 · 스크롤 없음 · 결과 줄 이긴 순 */
async function partM(ctx) {
  const { browser, BASE, ROOT, sleep, record, newPage, signUp, snap, touchDevice } = ctx;
  const rows = ['| 크기 | 단계 | 규칙 줄 | 합계 | 단추 아래 끝 ≤ 화면 | 단추 높이 | 페이지 스크롤 | 결과 줄 차례 |', '|---|---|---|---|---|---|---|---|'];
  const P = await newPage(browser, 'r138m', true);
  await P.setViewport(1280, 720);
  await signUp(P, 'mh', '블랙잭');
  for (const sz of [{ w: 360, h: 600, n: 'm360s', m: true }, { w: 360, h: 640, n: 'm360g', m: true }, { w: 390, h: 844, n: 'm390', m: true }, { w: 1280, h: 720, n: 'pc', m: false }]) {
    await touchDevice(P, sz.w, sz.h, sz.m);
    for (const phase of ['play', 'roundResult']) {
      await P.goto(`${BASE}/lab/minigame?scene=1&key=blackjack&phase=${phase}`);
      await P.waitFor(phase === 'play' ? "document.querySelector('[data-bj-stage]') !== null" : "document.querySelector('[data-bj-rows]') !== null", 8000).catch(() => false);
      await sleep(phase === 'play' ? 500 : 2200);
      const m = JSON.parse(await P.evaluate(`JSON.stringify((() => {
        const r = (sel) => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), h: Math.round(b.height) }; };
        const btns = [...document.querySelectorAll('.bj-actions button')].map((x) => x.getBoundingClientRect());
        return {
          rule: document.querySelector('[data-bj-rule]')?.innerText ?? null,
          sum: document.querySelector('.bj-me [data-bj-sum]')?.innerText ?? null,
          note: document.querySelector('.bj-me .bj-sum-note')?.innerText ?? null,
          btnBottom: btns.length ? Math.round(Math.max(...btns.map((b) => b.bottom))) : null,
          btnH: btns.length ? Math.round(Math.min(...btns.map((b) => b.height))) : null,
          page: document.scrollingElement.scrollHeight - innerHeight,
          order: [...document.querySelectorAll('[data-bj-outcome]')].map((e) => e.dataset.bjOutcome),
          dealer: document.querySelectorAll('.bj-result .bj-dealer .pc-card:not(.back)').length,
          ih: innerHeight,
        };
      })())`));
      rows.push(`| ${sz.w}×${sz.h} | ${phase} | ${m.rule ? '있음' : '—'} | ${m.sum ?? '—'}${m.note ? ` (${m.note})` : ''} | ${m.btnBottom ?? '—'} ≤ ${m.ih} | ${m.btnH ?? '—'} | ${m.page} | ${m.order.join(' → ') || '—'} |`);
      if (phase === 'play') record(`★★★ R138 M — ${sz.w}×${sz.h} 블랙잭 판: 규칙 줄 · A 두 가지 합계 "7 / 17" + 작은 글 · [한 장 더][멈춤] 화면 안(≥ 44px)`, !!m.rule && m.sum === '7 / 17' && /1로 치면 7/.test(m.note ?? '') && m.btnBottom !== null && m.btnBottom <= m.ih && m.btnH >= 44, JSON.stringify(m));
      else record(`★★★ R138 M — ${sz.w}×${sz.h} 블랙잭 결과: 딜러 세 장 다 뒤집힘 · 줄 = 블랙잭 → 비김 → 짐 → 버스트`, m.dealer === 3 && m.order.join(',') === 'blackjack,push,lose,bust', JSON.stringify(m));
      await snap(P, `m-${phase}-${TAG()}-${sz.w}x${sz.h}`);
    }
  }
  table(ROOT, 'm', rows);
  console.log(rows.join('\n'));
  P.close();
}

async function botLogin(BASE, loginId, nickname) {
  let res = await fetch(`${BASE}/api/auth/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId, password: 'uic1234', nickname }) });
  if (res.status !== 200) res = await fetch(`${BASE}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId, password: 'uic1234' }) });
  const cookie = (res.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).find((c) => /^qw_session[^=]*=/.test(c)) ?? '';
  return { cookie };
}

/** N 라이어 휴대폰 "할 일 칸" — 7명 판(화면 사람 1 + 소켓 봇 6) 전 단계 · 휴대폰 4크기마다 할 일 칸 화면 안 · 스크롤 없음 · 키보드 흉내 */
async function partN(ctx) {
  const { browser, BASE, ROOT, sleep, record, newPage, signUp, snap, touchDevice, realType, realClick, withPg, ACCOUNT_PREFIX } = ctx;
  const { io: ioc } = await import('socket.io-client');
  const SIZES = [{ w: 360, h: 600 }, { w: 360, h: 640 }, { w: 390, h: 660 }, { w: 390, h: 844 }];
  const rows = ['| 단계 | 크기 | 할 일 칸(위 · 아래) | 채팅 입력 | 페이지 스크롤 | 단계 줄 위 | 판정 |', '|---|---|---|---|---|---|---|'];
  const short = String(ACCOUNT_PREFIX).slice(-4);
  const H = await newPage(browser, 'r138n', true);
  await touchDevice(H, 360, 640);
  await signUp(H, 'nh', `라이어${short}`);
  const bots = [];
  for (let i = 0; i < 6; i += 1) {
    const login = `${ACCOUNT_PREFIX}_r138n${i}`.toLowerCase();
    const b = await botLogin(BASE, login, `봇${i}${short}`);
    const sk = ioc(BASE, { transports: ['websocket'], extraHeaders: { cookie: b.cookie }, reconnection: false });
    await new Promise((r, j) => {
      sk.once('connect', r);
      setTimeout(() => j(new Error('봇 연결 8초')), 8000);
    });
    bots.push({ s: sk, login });
  }
  const ids = await withPg(async (c) => new Map((await c.query('SELECT login_id, id::text FROM accounts WHERE login_id = ANY($1)', [bots.map((b) => b.login)])).rows.map((r) => [r.login_id, r.id])));
  const hId = (await withPg((c) => c.query('SELECT id::text FROM accounts WHERE login_id = $1', [`${ACCOUNT_PREFIX}_nh`]))).rows[0]?.id;
  // 봇 행동 — 설명/변론 차례면 바로 · 토론 · 투표 · 최종 · 이의 투표는 화면 사람이 다 잰 뒤(release)
  let release = 0;
  let firstVote = true;
  const done = new Set();
  const pend = [];
  for (const [i, b] of bots.entries()) {
    const me = ids.get(b.login);
    b.s.on('liar.state', (p) => {
      const v = p.liar;
      if (!v) return;
      const k = `${i}:${v.round}:${v.phase}:${v.bout}:${v.turn}:${v.phaseStartedAt}`;
      if (done.has(k)) return;
      done.add(k);
      // 남 차례 · 변론 · 맞히기는 화면 사람이 잴 틈을 두고(설명 2.5초 · 변론 · 맞히기 4초)
      if ((v.phase === 'describe' || v.phase === 'defense') && v.turn === me) setTimeout(() => b.s.emit('liar.say', { text: `봇${i} ${v.phase === 'defense' ? '변론' : '설명'}` }), v.phase === 'defense' ? 4000 : 2500);
      else if (v.phase === 'discuss') pend.push(() => b.s.emit('liar.discussEnd', { on: true }));
      else if (v.phase === 'vote' || v.phase === 'revote') {
        const pool = (v.phase === 'revote' && v.candidates ? v.candidates : v.participants).filter((a) => a !== me);
        // 첫 투표는 동률(재투표를 보려고) — 앞 셋은 봇0 · 뒤 셋은 봇1 · 재투표는 모두 봇0(봇0 은 봇1)
        const t0 = ids.get(bots[0].login);
        const t1 = ids.get(bots[1].login);
        // 첫 투표 = 3 : 3 동률(봇0 · 봇2 · 봇3 → 봇1 / 봇1 · 봇4 · 봇5 → 봇0 · 화면 사람 → 봇2) → 재투표 = 모두 봇0(봇0 은 봇1)
        const want = v.phase === 'vote' && firstVote ? [t1, t0, t1, t1, t0, t0][i] : me === t0 ? t1 : t0;
        pend.push(() => b.s.emit('liar.vote', { target: pool.includes(want) ? want : pool[0] }));
      } else if (v.phase === 'final') pend.push(() => b.s.emit('liar.final', { yes: true }));
      else if (v.phase === 'guess' && v.amLiar) setTimeout(() => b.s.emit('liar.guess', { text: '틀린답' }), 4000);
      else if (v.phase === 'appealVote') pend.push(() => b.s.emit('liar.appealVote', { yes: false }));
    });
  }
  const flush = () => {
    while (pend.length) pend.shift()();
  };
  // 방 만들기(라이어) · 봇 들어옴 · 시작
  await H.goto(`${BASE}/`);
  await gbRoom(ctx, H, 'R138 N 라이어', 'liar');
  const code = await H.evaluate("location.pathname.split('/')[2]");
  for (const b of bots) {
    b.s.emit('room.join', { roomId: code });
    await sleep(300);
  }
  await sleep(800);
  await H.evaluate("document.querySelector('[data-start-btn]')?.click() ?? [...document.querySelectorAll('button')].find((b) => b.innerText.trim() === '게임 시작')?.click()");
  const look = () => H.evaluate(`JSON.stringify((() => {
    const v = document.querySelector('[data-liar-phase]');
    const dock = document.querySelector('[data-liar-dock]');
    const r = dock ? dock.getBoundingClientRect() : null;
    const steps = document.querySelector('[data-liar-steps]')?.getBoundingClientRect();
    const inp = document.querySelector('.chat-input-row');
    const left = document.querySelector('.liar-card .liar-left')?.getBoundingClientRect();
    return { ph: v?.dataset.liarPhase ?? '', dock: r ? { t: Math.round(r.top), b: Math.round(r.bottom) } : null, kind: dock?.dataset.liarDock ?? '', chat: !!(inp && !inp.hidden && inp.getClientRects().length), page: document.scrollingElement.scrollHeight - innerHeight, stepsTop: steps ? Math.round(steps.top) : null, leftTop: left ? Math.round(left.top) : null, ih: innerHeight, myTurn: !!document.querySelector('.liar-dock.my-turn'), say: !!document.querySelector('.liar-dock [data-liar-say-input]'), lines: document.querySelectorAll('[data-liar-say-line]').length };
  })())`).then((x) => JSON.parse(x));
  const seen = new Map();
  const t0 = Date.now();
  let lastKey = '';
  while (Date.now() - t0 < 240000) {
    const cur = await look();
    if (cur.ph === '' && seen.size > 0 && (await H.evaluate("document.querySelector('.result-card, [data-result]') !== null"))) break;
    const key = `${cur.ph}:${cur.myTurn}`;
    if (!cur.ph || key === lastKey) {
      // 차례 · 단계가 같으면 봇을 놓아 준다
      if (cur.ph) flush();
      if (cur.ph === 'reveal' && seen.has('reveal:false')) break;
      await sleep(250);
      continue;
    }
    lastKey = key;
    const label = cur.ph === 'describe' || cur.ph === 'defense' ? `${cur.ph}${cur.myTurn ? '(내 차례)' : '(남 차례)'}` : cur.ph;
    const res = [];
    for (const sz of SIZES) {
      await touchDevice(H, sz.w, sz.h);
      await sleep(350);
      const m = await look();
      const ok = !!m.dock && m.dock.t >= 0 && m.dock.b <= m.ih && m.page <= 0 && m.stepsTop !== null && m.stepsTop >= 0;
      res.push(ok);
      rows.push(`| ${label} | ${sz.w}×${sz.h} | ${m.dock ? `${m.dock.t} · ${m.dock.b}` : '없음'} | ${m.chat ? '보임' : '숨김(할 일 칸)'} | ${m.page} | ${m.stepsTop} | ${ok ? '✓' : '✗'} |`);
      if (sz.w === 360 && sz.h === 640) await snap(H, `n-${label.replace(/[()]/g, '-')}-${TAG()}-360x640`);
    }
    record(`★★★ R138 N — ${label}: 휴대폰 4크기 할 일 칸 화면 안 · 스크롤 없음 · 단계 줄 위에`, res.every(Boolean), rows.slice(-4).join(' '));
    seen.set(key, true);
    await touchDevice(H, 360, 640);
    await sleep(300);
    // 화면 사람 행동
    if ((cur.ph === 'describe' || cur.ph === 'defense') && cur.myTurn) {
      // 키보드 흉내(보이는 높이 360×640 → 360×340): 할 일 칸이 키보드 바로 위 · 단계 줄 · 남은 시간은 위에
      await H.evaluate("document.querySelector('.liar-dock [data-liar-say-input]')?.focus()");
      await sleep(200);
      for (const kb of [270, 300]) {
        await touchDevice(H, 360, 640 - kb);
        await sleep(450);
        const k = await look();
        const ok = !!k.dock && k.dock.b <= k.ih && k.stepsTop !== null && k.stepsTop >= 0 && k.leftTop !== null && k.leftTop >= 0;
        rows.push(`| ${label} 키보드 ${kb}px | 360×${640 - kb} | ${k.dock ? `${k.dock.t} · ${k.dock.b}` : '없음'} | — | ${k.page} | ${k.stepsTop} | ${ok ? '✓' : '✗'} |`);
        record(`★★★ R138 N — ${label} 키보드 ${kb}px: 설명칸이 키보드 바로 위 · 단계 줄 · 남은 시간 보임`, ok, JSON.stringify(k));
        if (kb === 300) await snap(H, `n-kb-${TAG()}-360x340`);
      }
      await touchDevice(H, 360, 640);
      await sleep(300);
      await realType(H, '.liar-dock [data-liar-say-input]', '제 설명');
      await H.evaluate("document.querySelector('.liar-dock form button[type=submit]')?.click()");
    } else if (cur.ph === 'discuss') {
      await realClick(H, '.liar-dock [data-liar-discuss-end]');
    } else if (cur.ph === 'vote' || cur.ph === 'revote') {
      const b2 = ids.get(bots[2].login);
      const t = cur.ph === 'vote' && firstVote && (await H.evaluate(`document.querySelector('.liar-dock [data-liar-target="${b2}"]') !== null`)) ? b2 : await H.evaluate("document.querySelector('.liar-dock [data-liar-target]')?.dataset.liarTarget ?? ''");
      if (t) await realClick(H, `.liar-dock [data-liar-target="${t}"]`);
      if (cur.ph === 'vote') firstVote = false;
    } else if (cur.ph === 'final') {
      await realClick(H, '.liar-dock [data-liar-yes]');
    } else if (cur.ph === 'guess') {
      if (await H.evaluate("document.querySelector('.liar-dock [data-liar-guess-input]') !== null")) {
        await realType(H, '.liar-dock [data-liar-guess-input]', '틀린답');
        await H.evaluate("document.querySelector('.liar-dock form button[type=submit]')?.click()");
      }
    } else if (cur.ph === 'appealVote') {
      await realClick(H, '.liar-dock [data-liar-appeal-no]');
    }
    release += 1;
    await sleep(300);
    flush();
  }
  const phases = [...seen.keys()];
  rows.push('', `본 단계: ${phases.join(' → ')}`);
  record('★★ R138 N — 7명 판에서 본 단계(설명 · 토론 · 투표 · 재투표 · 변론 · 최종 · 공개)', ['describe', 'discuss', 'vote', 'final', 'reveal'].every((p) => phases.some((k) => k.startsWith(p))), phases.join(','));
  const lines = await H.evaluate("document.querySelectorAll('[data-liar-say-line]').length");
  rows.push(`채팅 안 설명 줄: ${lines}`);
  table(ROOT, 'n', rows);
  console.log(rows.join('\n'));
  for (const b of bots) b.s.close();
  H.close();
  void hId;
  void release;
}

/** O 캐치마인드 휴대폰 — 말풍선 두 줄(입력 안 가림) · 💬 전체 채팅 창 · 키보드 흉내 270/300 에서 그림판 줄어 머리 · 그림판 · 입력 줄이 다 보임 */
async function partO(ctx) {
  const { browser, BASE, ROOT, sleep, record, newPage, signUp, snap, touchDevice, realClick, ACCOUNT_PREFIX } = ctx;
  const { io: ioc } = await import('socket.io-client');
  const rows = ['| 상태 | 크기 | 그림판 변 | 머리 줄 위 | 입력 줄 아래 ≤ 화면 | 말풍선 | 판정 |', '|---|---|---|---|---|---|---|'];
  const H = await newPage(browser, 'r138o', true);
  await touchDevice(H, 360, 640);
  await signUp(H, 'oh', '캐치사람');
  const login = `${ACCOUNT_PREFIX}_r138o0`.toLowerCase();
  const b = await botLogin(BASE, login, `그림봇${String(ACCOUNT_PREFIX).slice(-3)}`);
  const sk = ioc(BASE, { transports: ['websocket'], extraHeaders: { cookie: b.cookie }, reconnection: false });
  await new Promise((r, j) => {
    sk.once('connect', r);
    setTimeout(() => j(new Error('봇 연결 8초')), 8000);
  });
  await gbRoom(ctx, H, 'R138 O 캐치', 'draw');
  const code = await H.evaluate("location.pathname.split('/')[2]");
  sk.emit('room.join', { roomId: code });
  await sleep(800);
  await H.evaluate("[...document.querySelectorAll('button')].find((x) => x.innerText.trim() === '게임 시작')?.click()");
  await H.waitFor("document.querySelector('[data-draw-phase=\"draw\"]') !== null", 20000).catch(() => false);
  await sleep(800);
  const M = () => H.evaluate(`JSON.stringify((() => {
    const c = document.querySelector('[data-draw-canvas]')?.getBoundingClientRect();
    const head = document.querySelector('.draw-head')?.getBoundingClientRect();
    const inp = document.querySelector('.chat-input-row')?.getBoundingClientRect();
    const bub = [...document.querySelectorAll('.draw-bubble')].map((e) => e.getBoundingClientRect());
    return { side: c ? Math.round(Math.min(c.width, c.height)) : 0, cBottom: c ? Math.round(c.bottom) : 0, headTop: head ? Math.round(head.top) : -1, inBottom: inp ? Math.round(inp.bottom) : 9999, inTop: inp ? Math.round(inp.top) : 0, bub: bub.length, bubBottom: bub.length ? Math.round(Math.max(...bub.map((x) => x.bottom))) : 0, ih: innerHeight, page: document.scrollingElement.scrollHeight - innerHeight, drawer: !!document.querySelector('[data-draw-tools]') };
  })())`).then((x) => JSON.parse(x));
  // 말풍선 — 봇이 채팅 두 줄
  sk.emit('chat.send', { text: '음표?', epoch: null });
  await sleep(250);
  sk.emit('chat.send', { text: '악기', epoch: null });
  await sleep(700);
  for (const [w, h] of [[360, 600], [360, 640], [390, 844]]) {
    await touchDevice(H, w, h);
    await sleep(400);
    const m = await M();
    const ok = m.bub === 2 && m.bubBottom <= m.cBottom && m.bubBottom <= m.inTop && m.inBottom <= m.ih && m.page <= 0;
    rows.push(`| 말풍선(${m.drawer ? '그리는 사람' : '맞히는 사람'}) | ${w}×${h} | ${m.side} | ${m.headTop} | ${m.inBottom} ≤ ${m.ih} | ${m.bub} | ${ok ? '✓' : '✗'} |`);
    record(`★★★ R138 O — ${w}×${h} 말풍선 두 줄이 그림판 아래쪽 위(입력 줄 안 가림) · 스크롤 없음`, ok, JSON.stringify(m));
    if (w === 360 && h === 640) await snap(H, `o-bubbles-${TAG()}-360x640`);
  }
  // 💬 전체 채팅 창
  await touchDevice(H, 360, 640);
  await sleep(300);
  await realClick(H, '#draw-chat-btn');
  await sleep(500);
  const sheet = await H.evaluate("(() => { const s = document.querySelector('[data-sheet=\"draw-chat\"]'); return s ? s.innerText : null; })()");
  await snap(H, `o-chat-sheet-${TAG()}-360x640`);
  record('★★ R138 O — 위 막대 💬 → 전체 채팅 아래 창(봇 두 줄 보임)', !!sheet && /음표/.test(sheet) && /악기/.test(sheet), String(sheet).slice(0, 80));
  await H.evaluate("document.querySelector('[data-sheet=\"draw-chat\"] .sheet-close')?.click()");
  await sleep(400);
  // 키보드 흉내
  await H.evaluate("document.querySelector('.chat-input-row input')?.focus()");
  for (const kb of [270, 300]) {
    await touchDevice(H, 360, 640 - kb);
    await sleep(500);
    const m = await M();
    const ok = m.headTop >= 0 && m.inBottom <= m.ih && m.side >= 100 && m.cBottom <= m.inTop + 1;
    rows.push(`| 키보드 ${kb}px | 360×${640 - kb} | ${m.side} | ${m.headTop} | ${m.inBottom} ≤ ${m.ih} | ${m.bub} | ${ok ? '✓' : '✗'} |`);
    record(`★★★ R138 O — 키보드 ${kb}px: 그림판이 줄어 머리 줄 + 그림판 + 입력 줄이 다 보임`, ok, JSON.stringify(m));
    if (kb === 300) await snap(H, `o-kb-${TAG()}-360x340`);
  }
  table(ROOT, 'o', rows);
  console.log(rows.join('\n'));
  sk.close();
  H.close();
}

export async function r138Flow(ctx, partArg) {
  const parts = partArg === 'all' ? ['a'] : partArg.split(',');
  for (const p of parts) {
    if (p === 'a') await partA(ctx);
    else if (p === 'b') await partB(ctx);
    else if (p === 'c') await partC(ctx);
    else if (p === 'd') await partD(ctx);
    else if (p === 'f') await partF(ctx);
    else if (p === 'g') await partG(ctx);
    else if (p === 'i') await partI(ctx);
    else if (p === 'j') await partJ(ctx);
    else if (p === 'l') await partL(ctx);
    else if (p === 'm') await partM(ctx);
    else if (p === 'n') await partN(ctx);
    else if (p === 'o') await partO(ctx);
    else ctx.record(`R138 — 모르는 부분 ${p}`, false);
  }
}
