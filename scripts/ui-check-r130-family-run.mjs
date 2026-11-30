// =============================================================================
// ★★ R130 D — 패밀리룩 재기 · 게이트(ui-check-r130-family.mjs 가 부른다)
//   정본 = 메인 화면(첫 화면 PC · 모바일) + 게임 진행 중 화면(같이 하기 퀴즈 판 · 혼자 하기 판)
//   대상 = 메뉴 창 · 세부 창 전부 · 사람 카드 · 확인 창 · 띠 단계표 · 혼자 하기 시작/끝 · 공방 목록 · 방 만들기 · 로비 설정 · 방 안 창
// =============================================================================
import { writeTable } from './ui-check-r130-family.mjs';
import { FAMILY, compareFamily } from './ui-check-r130-family-spec.mjs';

export async function run(ctx, mode, { sigOf }) {
  const { browser, BASE, ROOT, sleep, record, realClick, signUp, newPage, touchDevice, setTheme, withPg, ACCOUNT_PREFIX, snap } = ctx;
  const tag = process.env.R130_TAG ?? mode;
  const data = {};
  const shots = !process.env.R130_NO_SHOTS;
  const has = async (page, sel) => page.evaluate(`document.querySelector(${JSON.stringify(sel)}) !== null`);
  const press = async (page, key) => {
    const code = key === 'Escape' ? 27 : 0;
    await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode: code });
    await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: code });
    await sleep(200);
  };
  const POPS = '.sheet[data-sheet], .sheet-frame, .modal, .confirm-modal, .person-card, .belt-table-pop';
  const openCount = (page) => page.evaluate(`[...document.querySelectorAll(${JSON.stringify(POPS)})].filter((e) => e.getClientRects().length > 0).length`);
  const closeAll = async (page) => {
    for (let i = 0; i < 5; i += 1) {
      if ((await openCount(page)) === 0) return;
      await press(page, 'Escape');
    }
  };
  const fails = [];
  const take = async (page, where, rootSel, shot) => {
    const sig = await sigOf(page, rootSel);
    if (sig.length === 0 && / › /.test(where)) {
      console.log(`  ·   ${where}: 이 탭은 다른 창을 연다(잴 요소 0) — 건너뜀`);
      return;
    }
    data[where] = sig;
    if (mode !== 'probe') {
      const bad = compareFamily(sig, where);
      record(`★★ R130 패밀리룩 — ${where} (요소 ${sig.length})`, sig.length > 0 && bad.length === 0, sig.length === 0 ? '요소 0' : bad.slice(0, 12).join(' / '));
      if (bad.length) fails.push(where);
    }
    if (shots && shot) await snap(page, shot);
  };
  const tabsOf = (page) =>
    page.evaluate(`JSON.stringify([...document.querySelectorAll('.sheet[data-sheet] [role=tab], .sheet[data-sheet] .info-tab, .sheet[data-sheet] .gear-tab-row .seg-btn')].filter((e) => e.getClientRects().length > 0).map((e, i) => { e.dataset.r130tab = String(i); return (e.innerText || '').trim().slice(0, 10); }))`).then(JSON.parse);

  // ★★ R131 E-3 — R130 에서 못 잰 창 아홉(패밀리룩 + 창 스크롤 크기 11) · R131_ONLY=1 이면 이것만
  const extra = async () => {
    const x = await import('./ui-check-r131-windows.mjs');
    await x.extraFamily(ctx, { sigOf, compareFamily, data, fails });
  };
  if (process.env.R131_ONLY) {
    await extra();
    writeTable(ROOT, `r131-${tag}`, data);
    return;
  }
  const P = await newPage(browser, 'r130-family', true);
  const sizes = [
    { n: 'pc', w: 1280, h: 720, touch: false },
    { n: 'm390', w: 390, h: 844, touch: true },
  ];
  await touchDevice(P, 1280, 720, false);
  await signUp(P, 'r130f', '패밀리');
  // 띠 · 포인트(포인트샵 · 혼자 하기 칸이 다 보이게)
  await withPg(async (c) => {
    const id = (await c.query(`SELECT id FROM accounts WHERE login_id = $1`, [`${ACCOUNT_PREFIX}_r130f`])).rows[0].id;
    await c.query(`UPDATE accounts SET belt_step = 5, solo_best = 15 WHERE id = $1`, [id]);
    await c.query(`INSERT INTO point_grants (account_id, amount, reason, note, seen_at) VALUES ($1, 200, 'admin', 'ui r130', now())`, [id]);
  });
  const themes = (process.env.R130_FAMILY_THEMES ?? 'pastel').split(',');
  for (const theme of process.env.R130_FAMILY_GAME_ONLY ? [] : themes) {
    for (const sz of sizes) {
      const T = `${sz.n}${theme === 'pastel' ? '' : '-' + theme}`;
      await touchDevice(P, sz.w, sz.h, sz.touch);
      await P.goto(`${BASE}/`);
      await P.waitFor("document.querySelector('[data-gb-home]') !== null", 8000);
      await setTheme(P, theme);
      await sleep(600);
      // ── 정본 1: 메인 화면
      await take(P, `정본 · 메인 화면 ${T}`, '[data-gb-home]', `r130-fam-main-${T}`);
      // ── ☰ 메뉴 + 세부 창
      const items = [
        ['방 코드', '[data-menu="code"]'],
        ['프로필', '[data-menu="profile"]'],
        ['포인트샵', '.sheet [data-menu-shop]'],
        ['설정', '[data-menu="settings"]'],
        ['안내', '[data-menu="info"]'],
        ['제보', '.sheet [data-menu-report]'],
        ['로그아웃 확인', '[data-menu="logout"]'],
      ];
      await closeAll(P);
      await realClick(P, '#gb-menu-btn');
      await sleep(400);
      await take(P, `메뉴 ${T}`, POPS, `r130-fam-menu-${T}`);
      for (const [name, sel] of items) {
        await closeAll(P);
        await realClick(P, '#gb-menu-btn');
        await sleep(300);
        if (!(await has(P, sel))) continue;
        await realClick(P, sel);
        await sleep(550);
        await take(P, `${name} ${T}`, POPS, `r130-fam-${name.replace(/\s/g, '')}-${T}`);
        const tabs = await tabsOf(P);
        for (let t = 1; t < tabs.length; t += 1) {
          await realClick(P, `[data-r130tab="${t}"]`).catch(() => undefined);
          await sleep(350);
          await take(P, `${name} › ${tabs[t]} ${T}`, POPS, `r130-fam-${name.replace(/\s/g, '')}-t${t}-${T}`);
          await tabsOf(P);
        }
        if (name === '프로필') {
          for (const [sub, btn] of [['전적 창', '.stats-open'], ['전체 업적', '.ach-all-open']]) {
            await closeAll(P);
            await realClick(P, '#gb-menu-btn');
            await sleep(300);
            await realClick(P, sel);
            await sleep(450);
            if (!(await has(P, btn))) continue;
            await realClick(P, btn);
            await sleep(700);
            await take(P, `프로필 › ${sub} ${T}`, POPS + ', .stats-modal, .ach-all-modal', `r130-fam-profile-${sub === '전적 창' ? 'stats' : 'ach'}-${T}`);
          }
        }
        if (name === '제보' && (await has(P, '[data-report-pick="general"]'))) {
          await realClick(P, '[data-report-pick="general"]');
          await sleep(450);
          await take(P, `제보 › 일반 제보 쓰기 ${T}`, POPS, `r130-fam-report-write-${T}`);
        }
      }
      await closeAll(P);
      // [친구]
      await realClick(P, '#friends-btn');
      await sleep(450);
      await take(P, `친구 ${T}`, POPS, `r130-fam-friends-${T}`);
      await closeAll(P);
      // 방 만들기(공방 목록의 [방 만들기] — PC 는 첫 화면 오른쪽 · 모바일은 [같이 하기] 뒤)
      if (!(await has(P, '.gb-make')) && (await has(P, '[data-gb-together]'))) {
        await realClick(P, '[data-gb-together]');
        await sleep(600);
      }
      if (await has(P, '.gb-make')) {
        await take(P, `공방 목록 ${T}`, '.gb-dir, .dir2', null);
        await realClick(P, '.gb-make');
        await sleep(600);
        await take(P, `방 만들기 ${T}`, POPS, `r130-fam-create-${T}`);
        await closeAll(P);
      }
      await P.goto(`${BASE}/`);
      await P.waitFor("document.querySelector('[data-gb-home]') !== null", 8000);
      await setTheme(P, theme);
      await sleep(400);
      // 사람 카드(내 프로필 줄)
      if (await has(P, '[data-gb-me]')) {
        await realClick(P, '[data-gb-me]');
        await sleep(450);
        await take(P, `사람 카드 ${T}`, POPS, `r130-fam-person-${T}`);
        await closeAll(P);
      }
      // 혼자 하기 시작 · 띠 단계표
      await realClick(P, '[data-gb-solo]');
      await P.waitFor("document.querySelector('[data-solo-start]') !== null", 8000);
      await sleep(400);
      await take(P, `혼자 하기 시작 ${T}`, '[data-solo="start"]', `r130-fam-solo-start-${T}`);
      if (await has(P, '.solo-belt-btn')) {
        await realClick(P, '.solo-belt-btn');
        await sleep(450);
        await take(P, `띠 단계표 ${T}`, POPS, `r130-fam-belt-table-${T}`);
        await closeAll(P);
      }
    }
  }
  // ── ★ 창 스크롤(D ★ — 통일하면서 커진 창이 넘치나) — 창마다 × 크기 11(A-2): 페이지 스크롤 0 · 창 본문(.sheet-body) 안 스크롤 0
  //    (원래 스크롤인 칸 — 업적 목록 · 제보 목록 · 공방 목록 — 은 "원래 스크롤" 로 따로 적는다)
  if (process.env.R130_WIN_SCROLL !== '0' && !process.env.R130_FAMILY_GAME_ONLY) {
    const { GATE_SIZES, measure } = await import('./ui-check-r130.mjs');
    const sizesW = process.env.R130_SIZES ? GATE_SIZES.filter((z) => process.env.R130_SIZES.split(',').includes(z.n)) : GATE_SIZES;
    const WIN = [
      ['메뉴', null],
      ['방 코드', '[data-menu="code"]'],
      ['프로필', '[data-menu="profile"]'],
      ['포인트샵', '.sheet [data-menu-shop]'],
      ['설정', '[data-menu="settings"]'],
      ['안내', '[data-menu="info"]'],
      ['제보', '.sheet [data-menu-report]'],
      ['로그아웃 확인', '[data-menu="logout"]'],
    ];
    const ORIGINAL_SCROLL = ['ach-all', 'dir-list', 'report-recent', 'shop-grid'];
    const winRows = [];
    const badW = {};
    for (const z of sizesW) {
      await touchDevice(P, z.w, z.h, !z.pc);
      await P.goto(`${BASE}/`);
      await P.waitFor("document.querySelector('[data-gb-home]') !== null", 8000);
      await setTheme(P, 'pastel');
      await sleep(400);
      const one = async (name) => {
        const m = await measure(P, null);
        const tabsHere = name === '안내' ? await tabsOf(P) : [];
        const rec = (nm, mm) => {
          const inner = mm.inner.filter((x) => !ORIGINAL_SCROLL.some((a) => x.includes(a)));
          const ok = mm.sh <= mm.ih + 1 && inner.length === 0 && mm.sw <= mm.iw + 1;
          winRows.push({ name: nm, size: `${z.w}×${z.h}`, sh: mm.sh, ih: mm.ih, inner: mm.inner.join(' ; '), ok });
          if (!ok) (badW[nm] ??= []).push(`${z.w}×${z.h}: sh ${mm.sh}/ih ${mm.ih} · 안쪽 ${inner.join(',') || '-'}`);
        };
        rec(name, m);
        for (let t = 1; t < tabsHere.length; t += 1) {
          await realClick(P, `[data-r130tab="${t}"]`).catch(() => undefined);
          await sleep(300);
          if ((await openCount(P)) === 0) continue;
          rec(`${name} › ${tabsHere[t]}`, await measure(P, null));
          await tabsOf(P);
        }
      };
      for (const [name, sel] of WIN) {
        await closeAll(P);
        await realClick(P, '#gb-menu-btn');
        await sleep(300);
        if (sel) {
          if (!(await has(P, sel))) continue;
          await realClick(P, sel);
          await sleep(500);
        }
        await one(name);
      }
      await closeAll(P);
      await realClick(P, '#friends-btn');
      await sleep(400);
      await one('친구');
      await closeAll(P);
    }
    const names = [...new Set(winRows.map((r) => r.name))];
    for (const nm of names) record(`★★ R130 창 스크롤 — ${nm} (크기 ${sizesW.length})`, !badW[nm], (badW[nm] ?? []).join(' / '));
    const { writeFileSync } = await import('node:fs');
    const pathM = await import('node:path');
    writeFileSync(pathM.join(ROOT, 'tmp', 'r130', `win-scroll-${tag}.md`), ['| 창 | 크기 | 문서 높이 | 화면 높이 | 안쪽 스크롤 | 판정 |', '|---|---|---|---|---|---|', ...winRows.map((r) => `| ${r.name} | ${r.size} | ${r.sh} | ${r.ih} | ${r.inner || '-'} | ${r.ok ? 'OK' : 'FAIL'} |`)].join(String.fromCharCode(10)) + String.fromCharCode(10));
  }
  // ── 정본 2: 게임 진행 중 화면 — 혼자 하기 판 · 같이 하기 퀴즈 판(방장 봇이 열고 이 쪽은 손님) + 대상: 로비(방 대기)
  for (const sz of sizes) {
    const T = sz.n;
    await touchDevice(P, sz.w, sz.h, sz.touch);
    await P.goto(`${BASE}/`);
    await P.waitFor("document.querySelector('[data-gb-solo]') !== null", 8000);
    await setTheme(P, 'pastel');
    await sleep(400);
    await realClick(P, '[data-gb-solo]');
    await P.waitFor("document.querySelector('[data-solo-start]') !== null", 8000);
    await sleep(300);
    if ((await P.evaluate("document.querySelector('[data-royal-toggle]')?.dataset.royalToggle")) === 'on') await realClick(P, '[data-royal-toggle]');
    await realClick(P, '[data-solo-start]');
    await P.waitFor("document.querySelector('[data-solo-q]')?.dataset.soloPhase === 'question'", 15000);
    await sleep(400);
    await take(P, `정본 · 혼자 하기 판 ${T}`, '[data-solo]', `r130-fam-solo-play-${T}`);
    await realClick(P, '.solo-quit');
    await sleep(300);
    await realClick(P, '.confirm-modal .confirm-actions button.tone-warn').catch(() => undefined);
    await P.waitFor("document.querySelector('[data-solo=\"end\"]') !== null", 15000);
    await P.waitFor("document.querySelector('[data-solo-promo]') === null", 8000).catch(() => false);
    await sleep(400);
    await take(P, `혼자 하기 끝 ${T}`, '[data-solo="end"]', `r130-fam-solo-end-${T}`);
  }
  const { io: ioc } = await import('socket.io-client');
  const loginId = `${ACCOUNT_PREFIX}_r130fh`.toLowerCase();
  let res = await fetch(`${BASE}/api/auth/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId, password: 'uic1234', nickname: `패밀방${String(ACCOUNT_PREFIX).slice(-4)}` }) });
  if (res.status !== 200) res = await fetch(`${BASE}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId, password: 'uic1234' }) });
  const cookie = (res.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).find((c) => c.startsWith('qw_session=')) ?? '';
  const hs = ioc(BASE, { transports: ['websocket'], extraHeaders: { cookie }, reconnection: false });
  await new Promise((r) => hs.once('connect', r));
  await sleep(800);
  const room = await new Promise((r) => {
    hs.once('room.state', (st) => r(st.room));
    hs.emit('room.create', { title: '패밀리 검사 방', kind: 'quiz', maxPlayers: 8 });
  });
  for (const sz of sizes) {
    const T = sz.n;
    await touchDevice(P, sz.w, sz.h, sz.touch);
    await P.goto(`${BASE}/r/${room.code}`);
    await P.waitFor("document.querySelector('.stage') !== null", 10000);
    await setTheme(P, 'pastel');
    await sleep(800);
    await take(P, `로비(방 대기) ${T}`, 'body', `r130-fam-lobby-${T}`);
    // 방 안 창들(같이 하기에서 닿는 것)
    if (sz.touch) {
      await realClick(P, '#menu-btn');
      await sleep(400);
      await take(P, `방 안 메뉴 ${T}`, POPS, `r130-fam-room-menu-${T}`);
      for (const [name, sel] of [['방 안 초대', '[data-menu="invite"]'], ['방 안 설정', '[data-menu="settings"]']]) {
        await closeAll(P);
        await realClick(P, '#menu-btn');
        await sleep(300);
        if (!(await has(P, sel))) continue;
        await realClick(P, sel);
        await sleep(500);
        await take(P, `${name} ${T}`, POPS, `r130-fam-${name.replace(/\s/g, '')}-${T}`);
      }
      await closeAll(P);
    } else {
      for (const [name, sel] of [['방 안 초대', '#invite-btn'], ['방 안 ⚙', '.room-tools .prefs-toggle']]) {
        await closeAll(P);
        if (!(await has(P, sel))) continue;
        await realClick(P, sel);
        await sleep(500);
        await take(P, `${name} ${T}`, POPS, `r130-fam-${name.replace(/[\s⚙]/g, '')}-${T}`);
        const tabs = await tabsOf(P);
        for (let t = 1; t < tabs.length; t += 1) {
          await realClick(P, `[data-r130tab="${t}"]`).catch(() => undefined);
          await sleep(350);
          await take(P, `${name} › ${tabs[t]} ${T}`, POPS, `r130-fam-${name.replace(/[\s⚙]/g, '')}-t${t}-${T}`);
          await tabsOf(P);
        }
      }
      await closeAll(P);
    }
  }
  // 게임 시작(방장 봇) — 이 쪽은 손님으로 문제 판을 본다
  hs.emit('lobby.updateSettings', { questionCount: 10, startMode: 'instant', countdownSec: 3 });
  await sleep(400);
  hs.emit('game.start', {});
  for (const sz of sizes) {
    const T = sz.n;
    await touchDevice(P, sz.w, sz.h, sz.touch);
    await P.waitFor("document.querySelector('.question-card .q-text') !== null", 20000);
    await sleep(700);
    await take(P, `정본 · 같이 하기 퀴즈 판 ${T}`, 'body', `r130-fam-quiz-play-${T}`);
  }
  hs.close();
  await extra();
  writeTable(ROOT, tag, data);
  console.log(`  ★ 패밀리 표 → tmp/r130/family-${tag}.md`);
  P.close();
}
