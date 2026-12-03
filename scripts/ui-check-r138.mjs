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

export async function r138Flow(ctx, partArg) {
  const parts = partArg === 'all' ? ['a'] : partArg.split(',');
  for (const p of parts) {
    if (p === 'a') await partA(ctx);
    else ctx.record(`R138 — 모르는 부분 ${p}`, false);
  }
}
