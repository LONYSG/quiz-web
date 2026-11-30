// =============================================================================
// ★★ R129 — `node scripts/ui-check.mjs --r129` · SHOT_DIR=r129
//   서버 스위치: GONGBANG=1 SOLO=1 BELT=1 SOLO_TEST_TIME_MS=20000
//   혼자 하기 아이템 "왕도는 있다" — PC 1440 · 모바일 390:
//     시작 화면 아이템 칸(화이트 잠김 · 블루 · 블랙 — 지금 세 아이템 칸과 한 사진) · 켰을 때 합계 · 잔액 줄 · 잠김을 눌러도 그대로 ·
//     한 화면에 들어오나(가로 넘침 없음 · [시작]이 화면 안) · 시작 알림 "15개 맞힌 데서 시작" · 맞힌 개수 15 · 끝 화면 "n문제 건너뜀" 줄
// =============================================================================

const PC = { w: 1440, h: 900, n: 'pc' };
const M = { w: 390, h: 844, n: 'm390' };

export async function r129Flow(ctx) {
  const { browser, BASE, sleep, snap, record, realClick, signUp, newPage, touchDevice, withPg, ACCOUNT_PREFIX } = ctx;
  const site = await (await fetch(`${BASE}/api/site`)).json();
  if (!site.gongbang || !site.solo || !site.belt) {
    record('★ R129 — 서버 스위치 GONGBANG=1 SOLO=1 BELT=1 로 돌려야 한다', false, JSON.stringify(site));
    return;
  }
  const J = async (page, js) => JSON.parse(await page.evaluate(`JSON.stringify(${js})`));
  const has = async (page, sel) => page.evaluate(`document.querySelector(${JSON.stringify(sel)}) !== null`);
  const login = `${ACCOUNT_PREFIX}_r129s`;
  const setAcc = async (step, best, points = 100) =>
    withPg(async (c) => {
      const id = (await c.query(`SELECT id FROM accounts WHERE login_id = $1`, [login])).rows[0].id;
      await c.query(`UPDATE accounts SET belt_step = $2, solo_best = $3 WHERE id = $1`, [id, step, best]);
      const bal = Number(
        (
          await c.query(
            `SELECT (SELECT count(*) FROM answer_events WHERE account_id = $1 AND accepted)::int + (SELECT count(*) FROM answer_events WHERE account_id = $1 AND accepted AND video_id IS NOT NULL)::int +
                    (SELECT coalesce(sum(amount), 0) FROM minigame_rewards WHERE account_id = $1)::int + (SELECT coalesce(sum(amount), 0) FROM point_grants WHERE account_id = $1)::int -
                    (SELECT coalesce(sum(amount), 0) FROM point_spends WHERE account_id = $1)::int AS b`,
            [id],
          )
        ).rows[0].b,
      );
      if (points > bal) await c.query(`INSERT INTO point_grants (account_id, amount, reason, note, seen_at) VALUES ($1, $2, 'admin', 'ui r129', now())`, [id, points - bal]);
      if (points < bal) await c.query(`INSERT INTO point_spends (account_id, amount, reason, ref) VALUES ($1, $2, 'bot-adjust', 'ui r129')`, [id, bal - points]);
    });
  /** 시작 화면 재기(왕도 칸 · 합계 · 넘침 · [시작] 위치) */
  const measure = (page) =>
    J(
      page,
      `(() => {
        const row = document.querySelector('[data-royal-row]');
        const btn = document.querySelector('[data-royal-toggle]');
        const go = document.querySelector('[data-solo-start]')?.getBoundingClientRect();
        const items = [...document.querySelectorAll('[data-item-row]')].map((r) => r.getBoundingClientRect().height);
        const rr = row?.getBoundingClientRect();
        return {
          row: row?.dataset.royalRow ?? null,
          text: row?.innerText.replace(/\\s+/g, ' ').trim() ?? '',
          // ★ R130 — 긴 설명은 한 줄 칸의 title(PC 마우스) · 안내 창 혼자 하기 탭으로 옮겼다
          title: row?.querySelector('.solo-item-name')?.title ?? '',
          toggle: btn?.dataset.royalToggle ?? null,
          pressed: btn?.getAttribute('aria-pressed') ?? null,
          disabled: btn?.disabled ?? null,
          sum: Number(document.querySelector('[data-item-sum]')?.dataset.itemSum ?? -1),
          sumText: document.querySelector('[data-item-sum]')?.innerText.replace(/\\s+/g, ' ') ?? '',
          overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
          goOnScreen: go ? go.bottom <= window.innerHeight && go.top >= 0 : false,
          rowH: rr ? Math.round(rr.height) : 0,
          itemH: items.length ? Math.round(Math.max(...items)) : 0,
          rowRight: rr ? Math.round(rr.right) : 0,
          vw: window.innerWidth,
        };
      })()`,
    );
  const openStart = async (page) => {
    await page.goto(`${BASE}/`);
    await page.waitFor("document.querySelector('[data-gb-solo]') !== null", 10000);
    await sleep(500);
    await realClick(page, '[data-gb-solo]');
    await page.waitFor("document.querySelector('[data-solo-start]') !== null && document.querySelector('[data-royal-row]') !== null", 10000);
    await sleep(600);
  };

  const S = await newPage(browser, 'r129-solo', true);
  for (const sz of [PC, M]) {
    if (sz === M) await touchDevice(S, M.w, M.h, true);
    else {
      await touchDevice(S, PC.w, PC.h, false);
      await S.setViewport(PC.w, PC.h);
    }
    if (sz === PC) await signUp(S, 'r129s', '왕도봄');

    // ── 화이트(잠김) — 칸은 보이고 잠긴 꼴 + "블루벨트부터" · 눌러도 그대로
    await setAcc(0, 3);
    await openStart(S);
    let m = await measure(S);
    record(`★★ R129 시작(${sz.n}) 화이트 — 왕도 칸 잠김 · "블루벨트부터 살 수 있어요" · 값 없음`, m.row === 'locked' && m.toggle === 'locked' && /왕도는 있다/.test(m.text) && /블루벨트부터 살 수 있어요/.test(m.text) && !/\dP/.test(m.text), JSON.stringify(m));
    await realClick(S, '[data-royal-toggle]').catch(() => undefined);
    await sleep(200);
    const m2 = await measure(S);
    record(`★★ R129 시작(${sz.n}) 화이트 — 잠김을 눌러도 합계 그대로(0P)`, m2.sum === 0 && m2.toggle === 'locked', JSON.stringify({ sum: m2.sum }));
    record(`★★ R129 시작(${sz.n}) 화이트 — 가로 넘침 없음 · [시작] 화면 안`, !m.overflowX && m.goOnScreen, JSON.stringify(m));
    await snap(S, `r129-start-white-${sz.n}`);

    // ── 블랙 — 20P · 50
    await setAcc(20, 50);
    await openStart(S);
    m = await measure(S);
    if (m.toggle === 'on') {
      await realClick(S, '[data-royal-toggle]');
      await sleep(200);
      m = await measure(S);
    }
    record(`★★ R129 시작(${sz.n}) 블랙 — 20P · "50개 맞힌 데서 시작"(R130 한 줄 · 긴 설명은 title) · 끔`, m.row === 'black' && /20P/.test(m.text) && /50개 맞힌 데서 시작/.test(m.text) && /건너뛴 문제는 포인트가 없어요/.test(m.title) && m.toggle === 'off', JSON.stringify(m));
    record(`★★ R129 시작(${sz.n}) 블랙 — 가로 넘침 없음 · [시작] 화면 안 · 칸이 화면 폭 안`, !m.overflowX && m.goOnScreen && m.rowRight <= m.vw, JSON.stringify(m));
    await snap(S, `r129-start-black-${sz.n}`);

    // ── 블루 — 5P · 15 · 켬 → 합계 5P · 시작 → 알림 · 맞힌 개수 15 · 그만 → 끝 화면 줄
    await setAcc(5, 15);
    await openStart(S);
    m = await measure(S);
    if (m.toggle === 'on') {
      await realClick(S, '[data-royal-toggle]');
      await sleep(200);
      m = await measure(S);
    }
    record(`★★ R129 시작(${sz.n}) 블루 — 5P · "15개 맞힌 데서 시작" · 끔 · 합계 0P`, m.row === 'blue' && /5P/.test(m.text) && /15개 맞힌 데서 시작/.test(m.text) && m.toggle === 'off' && m.sum === 0, JSON.stringify(m));
    await snap(S, `r129-start-blue-off-${sz.n}`);
    await realClick(S, '[data-royal-toggle]');
    await sleep(250);
    m = await measure(S);
    record(`★★ R129 시작(${sz.n}) 블루 켬 — 단추 켬(aria-pressed) · 쓸 포인트 5P · 남을 포인트 95P`, m.toggle === 'on' && m.pressed === 'true' && m.sum === 5 && /쓸 포인트 5P/.test(m.sumText) && /남을 포인트 95P/.test(m.sumText), JSON.stringify(m));
    record(`★★ R129 시작(${sz.n}) 블루 켬 — 가로 넘침 없음 · [시작] 화면 안`, !m.overflowX && m.goOnScreen, JSON.stringify(m));
    await snap(S, `r129-start-blue-on-${sz.n}`);
    await realClick(S, '[data-solo-start]');
    await S.waitFor("document.querySelector('[data-solo-royal-start]') !== null", 4000).catch(() => false);
    const cd = await J(S, "({ txt: document.querySelector('[data-solo-royal-start]')?.innerText ?? '', from: Number(document.querySelector('[data-solo-royal-start]')?.dataset.soloRoyalStart ?? 0), correct: Number(document.querySelector('[data-solo-correct]')?.innerText ?? -1) })");
    record(`★★ R129 판 시작(${sz.n}) — 카운트다운 때 "왕도는 있다 — 15개 맞힌 데서 시작" · 맞힌 개수 15`, cd.from === 15 && /15개 맞힌 데서 시작/.test(cd.txt) && cd.correct === 15, JSON.stringify(cd));
    await snap(S, `r129-countdown-${sz.n}`);
    await S.waitFor("Number(document.querySelector('[data-solo-q]')?.dataset.soloQ ?? 0) === 1", 12000);
    await sleep(300);
    const q1 = await J(S, "({ correct: Number(document.querySelector('[data-solo-correct]')?.innerText ?? -1), notice: document.querySelector('[data-solo-royal-start]') !== null })");
    record(`★★ R129 첫 문제(${sz.n}) — 맞힌 개수 15 그대로 · 시작 알림은 사라짐`, q1.correct === 15 && !q1.notice, JSON.stringify(q1));
    await snap(S, `r129-first-q-${sz.n}`);
    await realClick(S, '.solo-quit');
    await sleep(300);
    await realClick(S, '.confirm-modal .confirm-actions button.tone-warn').catch(() => undefined);
    await S.waitFor("document.querySelector('[data-solo=\"end\"]') !== null", 15000);
    await S.waitFor("document.querySelector('[data-solo-promo]') === null", 8000).catch(() => false);
    await sleep(500);
    const e = await J(
      S,
      "({ score: Number(document.querySelector('[data-solo-score]')?.dataset.soloScore ?? -1), royal: Number(document.querySelector('[data-solo-royal-end]')?.dataset.soloRoyalEnd ?? 0), txt: document.querySelector('[data-solo-royal-end]')?.innerText ?? '', earned: document.querySelector('[data-solo-earned]') !== null, overflowX: document.documentElement.scrollWidth > window.innerWidth + 1 })",
    );
    record(`★★ R129 끝 화면(${sz.n}) — 기록 15 · "왕도는 있다 — 15문제 건너뜀" · 얻은 포인트 줄 없음(푼 것 0)`, e.score === 15 && e.royal === 15 && /왕도는 있다 — 15문제 건너뜀/.test(e.txt) && !e.earned && !e.overflowX, JSON.stringify(e));
    await snap(S, `r129-end-${sz.n}`);
    // [다시] = 왕도를 켠 판이면 시작 화면으로(값이 든다 — 다시 확인)
    await realClick(S, '[data-solo-again]');
    await sleep(400);
    const again = await has(S, '[data-solo="start"]');
    record(`★★ R129 끝 화면(${sz.n}) [다시] — 왕도를 켠 판이면 시작 화면에서 다시 확인`, again, '');
    if (again) {
      m = await measure(S);
      record(`★★ R129 [다시] 뒤 시작 화면(${sz.n}) — 왕도 켬이 남아 있다(판마다 같은 고름)`, m.toggle === 'on', JSON.stringify({ toggle: m.toggle }));
      await realClick(S, '[data-royal-toggle]');
      await sleep(200);
    }
  }
  // 안내 창 혼자 하기 탭 — 값 줄 끝 "왕도는 있다 5~20P" · 한 줄 "블루벨트부터 '왕도는 있다'로 쉬운 구간을 건너뛰어요."
  await setAcc(5, 15);
  await openStart(S);
  await realClick(S, '[data-solo-earn-more]');
  await sleep(450);
  await realClick(S, '[data-info-tab="solo"]').catch(() => undefined);
  await sleep(350);
  const inf = await J(S, "({ prices: document.querySelector('[data-info-item-prices]')?.innerText ?? '', royal: document.querySelector('[data-info-royal]')?.innerText ?? '' })");
  record('★★ R129 안내 창 혼자 하기 탭 — "힌트 1P, 초성 5P, 넘기기 10P, 왕도는 있다 5~20P" · 블루벨트부터 한 줄', inf.prices === '힌트 1P, 초성 5P, 넘기기 10P, 왕도는 있다 5~20P' && /블루벨트부터 '왕도는 있다'로 쉬운 구간을 건너뛰어요/.test(inf.royal), JSON.stringify(inf));
  await snap(S, 'r129-info-solo-m390');
  S.close();
}
