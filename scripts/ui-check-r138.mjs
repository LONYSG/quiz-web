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

export async function r138Flow(ctx, partArg) {
  const parts = partArg === 'all' ? ['a'] : partArg.split(',');
  for (const p of parts) {
    if (p === 'a') await partA(ctx);
    else if (p === 'b') await partB(ctx);
    else ctx.record(`R138 — 모르는 부분 ${p}`, false);
  }
}
