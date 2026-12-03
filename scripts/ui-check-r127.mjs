// =============================================================================
// ★★★ R127 — `node scripts/ui-check.mjs --r127[=probe|menu|solo|youtube|r126]` · SHOT_DIR=r127
//   서버 스위치: GONGBANG=1 SOLO=1 BELT=1
//   probe — 첫 화면 · 방 안 × PC 1440 · 모바일 390: [친구] · [☰] 간격 · 메뉴 단추 하나씩 → 뜬 창의 자리(좌표 · 클래스) 표(tmp/r127/probe-<tag>.json)
//   menu  — 같은 길을 돌며 규칙 검사: 창이 뜨나 · ☰ 단추 아래 오른쪽 끝 맞춤 · 창 자리가 메뉴 자리와 같나 · [← 뒤로] → 메뉴 · [×] 닫힘 · 모바일 기기 뒤로
//   solo  — 혼자 하기 시작 화면(아이템 값 · 포인트 버는 법) · 끝 화면(얻은 포인트 줄) 사진
//   youtube — 로그인 전 · 후 첫 화면의 유튜브 링크(아이콘 + 퀴즈도장 · 새 탭 · 주소 글자 없음)
// =============================================================================

import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const PC = { w: 1440, h: 900, n: 'pc' };
const TAG = process.env.R127_TAG ?? 'after';
const M = { w: 390, h: 844, n: 'm390' };

/** 화면에 보이는 창(메뉴 포함) 목록 — 좌표 · 클래스 */
const VISIBLE_POPS = `(() => {
  const out = [];
  for (const el of document.querySelectorAll('[role="dialog"], .modal, .infotip-pop')) {
    if (el.closest('[aria-hidden="true"]')) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
    if (el.parentElement && el.parentElement.closest('[role="dialog"], .modal, .infotip-pop') && out.some((o) => o.el.contains(el))) continue;
    out.push({ el, cls: String(el.className).slice(0, 80), aria: el.getAttribute('aria-label') ?? '', x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), r: Math.round(r.right), b: Math.round(r.bottom), back: !!el.querySelector('[data-pop-back]'), close: !!el.querySelector('.popup-close') });
  }
  return out.map(({ el, ...o }) => o);
})()`;

const rectOf = (sel) => `(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e || !e.offsetParent) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), r: Math.round(r.right), b: Math.round(r.bottom) }; })()`;

export async function r127Flow(ctx, part = 'all') {
  const { browser, BASE, ROOT, sleep, snap, record, realClick, signUp, newPage, touchDevice, withPg, ACCOUNT_PREFIX } = ctx;
  const site = await (await fetch(`${BASE}/api/site`)).json();
  if (!site.gongbang || !site.solo) {
    record('★ R127 — 서버 스위치 GONGBANG=1 SOLO=1 BELT=1 로 돌려야 한다', false, JSON.stringify(site));
    return;
  }
  const outDir = path.join(ROOT, 'tmp', 'r127');
  mkdirSync(outDir, { recursive: true });
  const J = async (page, js) => JSON.parse(await page.evaluate(`JSON.stringify(${js})`));
  const has = async (page, sel) => page.evaluate(`document.querySelector(${JSON.stringify(sel)}) !== null`);
  const press = async (page, key) => {
    const code = key === 'Escape' ? 27 : 0;
    await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode: code });
    await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: code });
    await sleep(250);
  };
  const closeAll = async (page) => {
    for (let i = 0; i < 4; i += 1) {
      const n = (await J(page, VISIBLE_POPS)).length;
      if (n === 0) return;
      await press(page, 'Escape');
    }
  };

  // ── 소켓 봇(방 만들기)
  const { io: ioc } = await import('socket.io-client');
  const socks = [];
  const bot = async (tag, nick) => {
    const loginId = `${ACCOUNT_PREFIX}_${tag}`.toLowerCase();
    const body = JSON.stringify({ loginId, password: 'uic1234', nickname: nick });
    let res = await fetch(`${BASE}/api/auth/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body });
    if (res.status !== 200) res = await fetch(`${BASE}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId, password: 'uic1234' }) });
    const cookie = (res.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).find((c) => c.startsWith('qw_session=')) ?? '';
    const s = ioc(BASE, { transports: ['websocket'], extraHeaders: { cookie }, reconnection: false });
    await new Promise((r) => s.once('connect', r));
    socks.push(s);
    return s;
  };
  const makeRoom = async (s, opts) => {
    const p = new Promise((r) => s.once('room.state', r));
    s.emit('room.create', opts);
    return (await p).room;
  };

  /** 한 화면(첫 화면 · 방 안)의 메뉴 단추를 하나씩 눌러 뜬 창을 잰다 */
  const sweepMenu = async (page, tag, size, { menuBtn, items, shots, check }) => {
    const rows = [];
    await closeAll(page);
    const fr = await J(page, rectOf('#friends-btn'));
    const mb = await J(page, rectOf(menuBtn));
    const gap = fr && mb ? mb.x - fr.r : null;
    rows.push({ what: '[친구] · [☰] 간격', friends: fr, menu: mb, gap });
    // ☰ 메뉴
    let menuRect = null;
    if (mb) {
      await realClick(page, menuBtn);
      await sleep(450);
      const pops = await J(page, VISIBLE_POPS);
      menuRect = pops[0] ?? null;
      rows.push({ what: '☰ 메뉴', pops });
      if (shots) await snap(page, `r127-${tag}-${size.n}-menu`);
      if (check) check('menu', { pops, mb, size });
      await closeAll(page);
    }
    for (const it of items) {
      await closeAll(page);
      let pops = [];
      try {
        if (it.direct) {
          await realClick(page, it.direct);
        } else {
          await realClick(page, menuBtn);
          await sleep(350);
          await realClick(page, it.sel);
        }
        await sleep(600);
        pops = await J(page, VISIBLE_POPS);
      } catch (e) {
        pops = [{ err: String(e.message ?? e).slice(0, 120) }];
      }
      rows.push({ what: it.name, pops });
      if (shots) await snap(page, `r127-${tag}-${size.n}-${it.key}`);
      if (check) await check(it.key, { pops, mb, size, menuRect, it, page });
      await closeAll(page);
    }
    return rows;
  };

  const HOME_ITEMS = [
    { key: 'code', name: '방 코드로 입장', sel: '[data-menu="code"]' },
    { key: 'profile', name: '프로필', sel: '[data-menu="profile"]' },
    { key: 'shop', name: '포인트샵', sel: '[data-menu-shop]' },
    { key: 'settings', name: '설정', sel: '[data-menu="settings"]' },
    { key: 'info', name: '안내', sel: '[data-menu="info"]' },
    { key: 'report', name: '제보', sel: '[data-menu-report]' },
    { key: 'logout', name: '로그아웃', sel: '[data-menu="logout"]' },
    { key: 'friends', name: '[친구] 단추', direct: '#friends-btn' },
  ];
  const ROOM_M_ITEMS = [
    { key: 'invite', name: '초대', sel: '[data-menu="invite"]' },
    { key: 'friends-m', name: '친구', sel: '[data-menu="friends"]' },
    { key: 'shop', name: '포인트샵', sel: '[data-menu-shop]' },
    { key: 'settings', name: '설정', sel: '[data-menu="settings"]' },
    { key: 'info', name: '안내', sel: '[data-menu="info"]' },
    { key: 'report', name: '제보', sel: '[data-menu-report]' },
    { key: 'leave', name: '나가기', sel: '[data-menu="leave"]' },
  ];

  if (part === 'probe' || part === 'all') {
    const out = {};
    const P = await newPage(browser, 'r127-probe', true);
    await P.setViewport(PC.w, PC.h);
    await signUp(P, 'r127p', '메뉴재기');
    await P.waitFor("document.querySelector('[data-gb-home]') !== null", 8000);
    await sleep(600);
    out.homePc = await sweepMenu(P, `${TAG}-home`, PC, { menuBtn: '#gb-menu-btn', items: HOME_ITEMS, shots: true });
    await P.setViewport(M.w, M.h);
    await touchDevice(P, M.w, M.h, true);
    await P.goto(`${BASE}/`);
    await P.waitFor("document.querySelector('[data-gb-home]') !== null", 8000);
    await sleep(600);
    out.homeM = await sweepMenu(P, `${TAG}-home`, M, { menuBtn: '#gb-menu-btn', items: HOME_ITEMS, shots: true });
    // 방 안 — 봇이 방을 만들고 이 탭이 주소로 들어간다
    const host = await bot('r127host', '방장봇');
    const room = await makeRoom(host, { title: '메뉴 재기 방', kind: 'quiz', maxPlayers: 8 });
    await P.goto(`${BASE}/r/${room.code}`);
    await P.waitFor("location.pathname.startsWith('/r/') && document.querySelector('.stage') !== null", 10000);
    await sleep(800);
    // 모바일 ☰ 안 단추에 data-menu 가 없을 수 있다 → 글자로 찾는다
    await P.evaluate(`(() => { window.__menuText = (t) => [...document.querySelectorAll('.menu-modal .menu-item')].find((b) => b.innerText.trim().startsWith(t)); return true; })()`);
    out.roomMButtons = await J(P, "[...document.querySelectorAll('.room-tools > *')].filter((e) => e.offsetParent).map((e) => ({ cls: String(e.className).slice(0, 60), id: e.id || e.querySelector('button')?.id || '', text: e.innerText.trim().slice(0, 20) }))");
    const mMenuBtn = (await has(P, '.room-tools .menu-btn')) ? '.room-tools .menu-btn' : '.room-tools button[aria-label="메뉴"]';
    const roomItemsM = [];
    for (const it of ROOM_M_ITEMS) {
      await closeAll(P);
      await realClick(P, mMenuBtn);
      await sleep(350);
      const texts = await J(P, "[...document.querySelectorAll('.menu-modal .menu-item')].map((b) => b.innerText.trim())");
      await closeAll(P);
      roomItemsM.push({ ...it, texts });
      break;
    }
    out.roomMMenuTexts = roomItemsM[0]?.texts ?? [];
    out.roomM = await sweepMenu(P, `${TAG}-room`, M, {
      menuBtn: mMenuBtn,
      items: (out.roomMMenuTexts || []).filter((t) => t !== '나가기').map((t, i) => ({ key: `m${i}`, name: t, sel: `.menu-modal .menu-item:nth-child(${i + 1})` })),
      shots: true,
    });
    // PC 방 안 — 위 막대 단추들
    await touchDevice(P, PC.w, PC.h, false);
    await P.setViewport(PC.w, PC.h);
    await P.goto(`${BASE}/r/${room.code}`);
    await P.waitFor("document.querySelector('.stage') !== null", 10000);
    await sleep(800);
    out.roomPcButtons = await J(P, "[...document.querySelectorAll('.room-tools button')].filter((e) => e.offsetParent).map((e, i) => ({ i, id: e.id, cls: String(e.className).slice(0, 50), aria: e.getAttribute('aria-label') ?? '', text: e.innerText.trim().slice(0, 16) }))");
    const pcItems = out.roomPcButtons.map((b) => ({ key: `pc${b.i}`, name: b.text || b.aria || b.id, direct: b.id ? `#${b.id}` : `.room-tools button:nth-of-type(${b.i + 1})` }));
    out.roomPc = await sweepMenu(P, `${TAG}-room`, PC, { menuBtn: '#no-menu-on-pc', items: pcItems.filter((x) => x.direct.startsWith('#')), shots: true });
    // ⚙ 탭(설정 · 안내 · 제보)
    if (await has(P, '.prefs-toggle')) {
      for (const tab of ['settings', 'info', 'report']) {
        await closeAll(P);
        await realClick(P, '.room-tools .prefs-toggle');
        await sleep(400);
        if (tab !== 'settings') await P.evaluate(`(() => { const b = [...document.querySelectorAll('[role="tab"], .gear-tab, [data-gear-tab]')].find((x) => (x.dataset.gearTab ?? x.innerText).includes(${JSON.stringify(tab === 'info' ? '안내' : '제보')}) || x.dataset.gearTab === ${JSON.stringify(tab)}); b?.click(); return !!b; })()`);
        await sleep(400);
        out.roomPc.push({ what: `⚙ ${tab}`, pops: await J(P, VISIBLE_POPS) });
        await snap(P, `r127-${TAG}-room-pc-gear-${tab}`);
      }
      await closeAll(P);
    }
    writeFileSync(path.join(outDir, `probe-${TAG}.json`), JSON.stringify(out, null, 1));
    record('R127 probe — 표를 남겼다', true, path.join('tmp', 'r127', `probe-${TAG}.json`));
    P.close();
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // menu — 메뉴 창 규칙 검사(찬종 11-29 다섯 가지가 다시 생기지 않게)
  // ═══════════════════════════════════════════════════════════════════════════
  if (part === 'menu' || part === 'all') {
    const near = (a, b, d = 2) => typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= d;
    const sheetNow = (page) => J(page, `(() => { const els = [...document.querySelectorAll('.sheet[data-sheet]')].filter((e) => e.getBoundingClientRect().width > 4); return els.map((e) => { const r = e.getBoundingClientRect(); return { id: e.dataset.sheet, x: Math.round(r.left), y: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), w: Math.round(r.width), back: !!e.querySelector(':scope > .sheet-head [data-pop-back]'), body: (e.querySelector('.sheet-body')?.innerText ?? '').trim().length, focusIn: e.contains(document.activeElement) }; }); })()`);
    const one = async (page) => (await sheetNow(page))[0] ?? null;
    const histBack = async (page) => {
      await page.evaluate('history.back()');
      await sleep(450);
    };
    /** 첫 화면 · 방 안 모바일 — ☰ → 단추마다: 뜸 · 자리 · [← 뒤로] → 메뉴 · [×] 닫힘 · 기기 뒤로 */
    const checkMenu = async (page, label, menuBtn, menuId, items, toolsSel) => {
      await closeAll(page);
      const mb = await J(page, rectOf(menuBtn));
      const tools = toolsSel ? await J(page, rectOf(toolsSel)) : null;
      const wantRight = tools ?? mb;
      await realClick(page, menuBtn);
      await sleep(400);
      const m = await one(page);
      // ★★★ R135 F-1 — 휴대폰은 모든 창이 화면 아래 끝(폭 가득) · PC 는 그대로 ☰ 아래 · 오른쪽 끝
      const mob = /모바일/.test(label);
      const vw = await J(page, '({ w: innerWidth, h: innerHeight })');
      // ★★★ R138 C — PC 는 ☰ 단추 가운데 아래(화면 밖이면 안으로) · 같은 자리 = 같은 위 + 같은 단추 아래
      const under = (a) => mb && near(a.x, Math.max(8, Math.min(vw.w - 8 - a.w, Math.round(mb.x + mb.w / 2 - a.w / 2))), 3);
      const same = (a, b) => (mob ? near(a.b, b.b) && near(a.r, b.r) : near(a.y, b.y) && under(a));
      record(mob ? `★★ R127 → R135 ${label} ☰ → 메뉴가 화면 아래 끝 · 폭 가득` : `★★ R127 → R138 C ${label} ☰ → 메뉴가 ☰ 단추 가운데 아래(화면 안으로)`, m?.id === menuId && (mob ? near(m.b, vw.h) && near(m.x, 0) && near(m.r, vw.w) : mb && near(m.y, mb.b + 6) && under(m)), JSON.stringify({ m, mb, tools, vw, wantRight }));
      const focusMenu = m?.focusIn;
      await realClick(page, '.sheet[data-sheet] .sheet-close, .sheet[data-sheet] [data-confirm-cancel]');
      await sleep(300);
      const after = await J(page, `({ open: document.querySelectorAll('.sheet[data-sheet]').length, focus: document.activeElement?.id ?? document.activeElement?.className ?? '' })`);
      record(`★ R127 ${label} 메뉴 — 열면 초점이 창 안 · [×] 로 닫히면 초점이 ☰ 로`, focusMenu && after.open === 0 && after.focus === menuBtn.replace('#', ''), JSON.stringify({ focusMenu, after }));
      for (const it of items) {
        await closeAll(page);
        await realClick(page, menuBtn);
        await sleep(350);
        if (!(await has(page, it.sel))) {
          record(`★★ R127 ${label} ${it.name} — 메뉴에 단추가 없다`, false, it.sel);
          continue;
        }
        await realClick(page, it.sel);
        await sleep(500);
        const w = await one(page);
        record(
          `★★ R127 ${label} ☰ → ${it.name} — 창이 뜬다(내용 있음) · 메뉴와 같은 위 · ${mob ? '같은 오른쪽' : '같은 ☰ 단추 아래(R138 C)'} · [← 뒤로] 있음`,
          w && w.id !== menuId && w.body > 0 && m && same(w, m) && w.back,
          JSON.stringify({ w, menu: m && { y: m.y, r: m.r } }),
        );
        if (!w) continue;
        // [← 뒤로] → 메뉴(같은 자리)
        await realClick(page, '.sheet[data-sheet] > .sheet-head [data-pop-back]');
        await sleep(350);
        const back = await one(page);
        record(`★★ R127 ${label} ${it.name} [← 뒤로] → 메뉴 목록(같은 자리)`, back?.id === menuId && same(back, m), JSON.stringify(back));
        // 다시 그 창 → [×] 로 전부 닫힘
        await realClick(page, it.sel);
        await sleep(450);
        await realClick(page, '.sheet[data-sheet] .sheet-close, .sheet[data-sheet] [data-confirm-cancel]');
        await sleep(350);
        record(`★ R127 ${label} ${it.name} [×] → 전부 닫힘`, (await sheetNow(page)).length === 0, '');
        // 기기 뒤로가기 = [← 뒤로](메뉴) → 한 번 더 = 닫힘
        await realClick(page, menuBtn);
        await sleep(350);
        await realClick(page, it.sel);
        await sleep(450);
        const path0 = await page.evaluate('location.pathname');
        await histBack(page);
        const hb = await one(page);
        await histBack(page);
        const hb2 = await sheetNow(page);
        const path1 = await page.evaluate('location.pathname');
        record(`★★ R127 ${label} ${it.name} 기기 뒤로 → 메뉴 · 한 번 더 → 닫힘(화면은 그대로)`, hb?.id === menuId && hb2.length === 0 && path0 === path1, JSON.stringify({ hb: hb?.id, left: hb2.length, path0, path1 }));
      }
      // Esc
      await realClick(page, menuBtn);
      await sleep(300);
      await press(page, 'Escape');
      record(`★ R127 ${label} Esc → 메뉴 닫힘`, (await sheetNow(page)).length === 0, '');
    };
    /** 방 안 PC — 위 막대 단추마다: 자기 단추 아래 · 오른쪽 끝 맞춤 · [← 뒤로] 없음 · [×] 닫힘 */
    const checkDirect = async (page, label, list) => {
      for (const it of list) {
        await closeAll(page);
        const br = await J(page, rectOf(it.sel));
        if (!br) {
          record(`★ R127 ${label} ${it.name} — 단추가 안 보인다`, false, it.sel);
          continue;
        }
        await realClick(page, it.sel);
        await sleep(450);
        const w = await one(page);
        const vwD = await J(page, '({ w: innerWidth })');
        const wantX = w ? Math.max(8, Math.min(vwD.w - 8 - w.w, Math.round(br.x + br.w / 2 - w.w / 2))) : null;
        record(`★★ R127 → R138 C ${label} ${it.name} — 자기 단추 가운데 아래(화면 안으로) · 메뉴를 거치지 않아 [← 뒤로] 없음`, w && near(w.y, br.b + 6) && near(w.x, wantX, 3) && !w.back && w.body > 0, JSON.stringify({ w, br, wantX }));
        await realClick(page, '.sheet[data-sheet] .sheet-close, .sheet[data-sheet] [data-confirm-cancel]');
        await sleep(300);
        record(`★ R127 ${label} ${it.name} [×] → 닫힘`, (await sheetNow(page)).length === 0, '');
      }
    };

    const P = await newPage(browser, 'r127-menu', true);
    await P.setViewport(PC.w, PC.h);
    await signUp(P, 'r127m', '메뉴검사');
    await P.waitFor("document.querySelector('[data-gb-home]') !== null", 8000);
    await sleep(600);
    // [친구] · [☰] 간격 = 방 안 위 막대 간격(6px)
    const gapPc = await J(P, `(() => { const f = document.querySelector('#friends-btn').getBoundingClientRect(); const m = document.querySelector('#gb-menu-btn').getBoundingClientRect(); return Math.round(m.left - f.right); })()`);
    record('★★ R127 첫 화면 PC [친구] · [☰] 간격 = 위 막대 단추 간격(6px · 옛 24px)', gapPc === 6, String(gapPc));
    const HOME = HOME_ITEMS.filter((x) => !x.direct);
    await checkMenu(P, '첫 화면 PC', '#gb-menu-btn', 'gb-menu', HOME, null);
    await checkDirect(P, '첫 화면 PC', [{ name: '[친구]', sel: '#friends-btn' }]);
    await mobileBlock();
    async function mobileBlock() {
      await touchDevice(P, M.w, M.h, true);
      await P.goto(`${BASE}/`);
      await P.waitFor("document.querySelector('[data-gb-home]') !== null", 8000);
      await sleep(600);
      const gapM = await J(P, `(() => { const f = document.querySelector('#friends-btn').getBoundingClientRect(); const m = document.querySelector('#gb-menu-btn').getBoundingClientRect(); return Math.round(m.left - f.right); })()`);
      const roomGap = await J(P, `parseFloat(getComputedStyle(document.querySelector('.gb-tools')).columnGap) || parseFloat(getComputedStyle(document.querySelector('.gb-tools')).gap)`);
      record('★★ R127 첫 화면 모바일 [친구] · [☰] 간격 = 위 막대 간격(옛 20px)', gapM === Math.round(roomGap), JSON.stringify({ gapM, roomGap }));
      await checkMenu(P, '첫 화면 모바일', '#gb-menu-btn', 'gb-menu', HOME, '.gb-tools');
      // [친구] 도 같은 시트(같은 오른쪽 · 같은 폭)
      await closeAll(P);
      await realClick(P, '#gb-menu-btn');
      await sleep(300);
      const mm = await one(P);
      await closeAll(P);
      await realClick(P, '#friends-btn');
      await sleep(400);
      const fw = await one(P);
      record('★★ R127 첫 화면 모바일 [친구] 창 = 메뉴와 같은 시트(같은 위 · 같은 오른쪽 · 같은 폭)', fw && mm && near(fw.b, mm.b) && near(fw.r, mm.r) && near(fw.w, mm.w), JSON.stringify({ fw, mm }));
      await closeAll(P);
    }
    // 방 안
    const host = await bot('r127mh', '방장봇');
    const room = await makeRoom(host, { title: '메뉴 검사 방', kind: 'quiz', maxPlayers: 8 });
    await P.goto(`${BASE}/r/${room.code}`);
    await P.waitFor("location.pathname.startsWith('/r/') && document.querySelector('.stage') !== null", 10000);
    await sleep(800);
    await checkMenu(
      P,
      '방 안 모바일',
      '#menu-btn',
      'menu',
      [
        { name: '초대', sel: '[data-menu="invite"]' },
        { name: '친구', sel: '[data-menu="friends"]' },
        { name: '프로필', sel: '[data-menu="profile"]' },
        { name: '포인트샵', sel: '.sheet [data-menu-shop]' },
        { name: '설정', sel: '[data-menu="settings"]' },
        { name: '안내', sel: '[data-menu="info"]' },
        { name: '제보', sel: '.sheet [data-menu-report]' },
      ],
      '.room-tools',
    );
    // 나가기 확인(방 안이라 판이 없어도 확인 창이 뜨는 경우만) — 뜨면 같은 자리 · [← 뒤로]
    await closeAll(P);
    await touchDevice(P, PC.w, PC.h, false);
    await P.setViewport(PC.w, PC.h);
    await P.goto(`${BASE}/r/${room.code}`);
    await P.waitFor("document.querySelector('.stage') !== null", 10000);
    await sleep(800);
    await checkDirect(P, '방 안 PC', [
      { name: '초대', sel: '#invite-btn' },
      { name: '친구', sel: '#friends-btn' },
      { name: '프로필', sel: '#rename-btn' },
      { name: '포인트샵', sel: '#shop-btn' },
      { name: '설정(⚙ 탭)', sel: '.room-tools .prefs-toggle' },
    ]);
    // ⚙ 안내 탭 · 제보 탭 → 제보 창(⚙ 자리를 넘겨받음 · [← 뒤로] → ⚙)
    await closeAll(P);
    await realClick(P, '.room-tools .prefs-toggle');
    await sleep(350);
    const gear = await one(P);
    await realClick(P, '[data-gear-tab="info"]');
    await sleep(300);
    const gi = await J(P, "document.querySelector('.sheet[data-sheet=prefs] [data-info-tab]') !== null");
    record('★ R127 방 안 PC ⚙ 안내 탭 — 안내가 보인다', gi, '');
    await realClick(P, '[data-gear-tab="report"]');
    await sleep(300);
    await realClick(P, '[data-gear-report] [data-report-pick="general"]');
    await sleep(450);
    const rp = await one(P);
    // ★★★ R138 C 3 (찬종 12-03) — 창 안에서 여는 다음 창은 앞 창 자리를 이어받지 않고 화면 가운데(뒤로는 그대로)
    const vwR = await J(P, '({ w: innerWidth, h: innerHeight })');
    record('★★ R127 → R138 C 방 안 PC ⚙ → 제보 → 일반 제보 창은 화면 가운데 · [← 뒤로] 있음', rp?.id === 'report' && near(rp.x + rp.w / 2, vwR.w / 2, 3) && rp.back, JSON.stringify({ rp, gear, vwR }));
    if (rp?.back) {
      await realClick(P, '.sheet[data-sheet] > .sheet-head [data-pop-back]');
      await sleep(350);
      const gb = await one(P);
      record('★ R127 방 안 PC 제보 [← 뒤로] → ⚙ 창', gb?.id === 'prefs', JSON.stringify(gb));
    }
    await closeAll(P);
    await snap(P, `r127-${TAG}-room-pc-closed`);
    P.close();
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // solo — 시작 화면(아이템 값 · 포인트 버는 법 · 더 보기 → 안내 포인트 탭) · 끝 화면(얻은 포인트 줄)
  // ═══════════════════════════════════════════════════════════════════════════
  if (part === 'solo' || part === 'all') {
    const S = await newPage(browser, 'r127-solo', true);
    for (const sz of [M, PC]) {
      if (sz === M) await touchDevice(S, M.w, M.h, true);
      else {
        await touchDevice(S, PC.w, PC.h, false);
        await S.setViewport(PC.w, PC.h);
      }
      if (sz === M) await signUp(S, 'r127s', '포인트봄');
      else await S.goto(`${BASE}/`);
      await S.waitFor("document.querySelector('[data-gb-solo]') !== null", 8000);
      await sleep(400);
      await realClick(S, '[data-gb-solo]');
      await S.waitFor("document.querySelector('[data-solo-start]') !== null && document.querySelectorAll('[data-item-row]').length === 3", 8000);
      await sleep(600);
      const st = await J(S, "({ names: [...document.querySelectorAll('[data-item-row]')].map((r) => r.innerText.replace(/\\s+/g, ' ').trim()), note: document.querySelector('[data-solo-earn-note]')?.innerText ?? '' })");
      record(`★★ R127 혼자 하기 시작(${sz.n}) — 아이템 값 1 · 5 · 10P`, st.names.length === 3 && /힌트 1P/.test(st.names[0]) && /초성 5P/.test(st.names[1]) && /넘기기 10P/.test(st.names[2]), JSON.stringify(st.names));
      record(`★★ R127 혼자 하기 시작(${sz.n}) — 아이템 칸에 포인트 버는 법(맞히면 1P · 혼자 · 같이 · 띠) + 더 보기`, /맞히면 1P/.test(st.note) && /혼자 하기/.test(st.note) && /같이 하기/.test(st.note) && /더 보기/.test(st.note), st.note);
      await snap(S, `r127-${TAG}-solo-start-${sz.n}`);
      await realClick(S, '[data-solo-earn-more]');
      await sleep(450);
      const inf = await J(S, "({ sheet: document.querySelector('.sheet[data-sheet=info]') !== null, tab: document.querySelector('[data-info-tab][aria-selected=true]')?.dataset.infoTab ?? null, earn: document.querySelector('[data-info-points-earn]')?.innerText ?? '' })");
      record(`★★ R127 혼자 하기(${sz.n}) "더 보기" → 안내 창 포인트 탭(혼자 하기 화면 위에서도 뜬다)`, inf.sheet && inf.tab === 'points' && /기출/.test(inf.earn) /* ★ R135 I-3 — "맞히면 1P"는 시작 화면에 보여 안내에서 뺐다 */, JSON.stringify(inf));
      await snap(S, `r127-${TAG}-solo-info-points-${sz.n}`);
      await closeAll(S);
      // 한 판(시험 서버 SOLO_TEST_TIME_MS — 짧게): 첫 문제를 맞히고 나머지는 시간 끝
      await realClick(S, '[data-solo-start]');
      await S.waitFor("Number(document.querySelector('[data-solo-q]')?.dataset.soloQ ?? 0) === 1", 10000);
      await sleep(300);
      const text = await S.evaluate("document.querySelector('[data-solo] .q-text')?.dataset.text ?? ''");
      const ans = await withPg(async (c) => (await c.query(`SELECT qa.answer_text FROM question_answers qa JOIN questions q ON q.id = qa.question_id WHERE q.question_text = $1 ORDER BY qa.is_primary DESC, qa.id LIMIT 1`, [text])).rows[0]?.answer_text ?? '');
      await S.setInput('[data-solo-input]', ans);
      await S.key('Enter');
      for (let i = 0; i < 80; i += 1) {
        if (await has(S, '[data-solo="end"]')) break;
        if (await has(S, '[data-solo-next-btn]')) await realClick(S, '[data-solo-next-btn]').catch(() => undefined);
        await sleep(500);
      }
      await S.waitFor("document.querySelector('[data-solo=\"end\"]') !== null", 60000);
      await S.waitFor("document.querySelector('[data-solo-promo]') === null", 8000).catch(() => false);
      await sleep(500);
      // ★★★ R135 C-2 — 내역(맞힌 문제 · 띠)은 "+nP" 칸을 누르면 뜨는 창
      await S.evaluate("document.querySelector('[data-solo-pts-open]')?.click()");
      await S.waitFor("document.querySelector('[data-solo-pts-pop]') !== null", 3000).catch(() => false);
      const e = await J(S, "({ got: Number(document.querySelector('[data-solo-earned]')?.dataset.soloEarned ?? -1), solo: Number(document.querySelector('[data-solo-earned]')?.dataset.soloEarnedSolo ?? -1), belt: Number(document.querySelector('[data-solo-earned]')?.dataset.soloEarnedBelt ?? -1), text: document.querySelector('[data-solo-pts-pop]')?.innerText ?? '', score: Number(document.querySelector('[data-solo-score]')?.dataset.soloScore ?? -1) })");
      await press(S, 'Escape');
      record(`★★ R127 혼자 하기 끝(${sz.n}) — 얻은 포인트 = 맞힌 문제 nP + 띠 mP`, e.solo === e.score && e.got === e.solo + e.belt && /맞힌 문제/.test(e.text) === e.solo > 0, JSON.stringify(e));
      await snap(S, `r127-${TAG}-solo-end-${sz.n}`);
      // 끝 화면 → 시작 화면 — 새 잔액(맞힌 만큼 · 띠 더해짐)
      await realClick(S, '[data-solo-lobby]').catch(() => undefined);
      await S.waitFor("document.querySelector('[data-gb-solo]') !== null", 8000).catch(() => false);
      await sleep(400);
    }
    S.close();
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // youtube — 로그인 전 · 후 첫 화면의 유튜브 링크
  // ═══════════════════════════════════════════════════════════════════════════
  if (part === 'youtube' || part === 'all') {
    const Y = await newPage(browser, 'r127-yt', true);
    const look = (page) => J(page, "(() => { const a = document.querySelector('[data-yt-link]'); if (!a) return null; const r = a.getBoundingClientRect(); return { text: a.innerText.trim(), href: a.getAttribute('href'), target: a.target, rel: a.rel, label: a.getAttribute('aria-label'), svg: !!a.querySelector('svg'), h: Math.round(r.height), vis: r.width > 0 && r.top >= 0 && r.bottom <= innerHeight, urlText: document.body.innerText.includes('youtube.com') }; })()");
    for (const sz of [PC, M]) {
      if (sz === M) await touchDevice(Y, M.w, M.h, true);
      else await Y.setViewport(PC.w, PC.h);
      await Y.goto(`${BASE}/`);
      await sleep(900);
      const a = await look(Y);
      record(`★★ R127 유튜브(로그인 전 · ${sz.n}) — 아이콘 + "퀴즈도장" · 새 탭 · 주소 글자 없음 · 화면 안`, a && a.text === '퀴즈도장' && a.svg && a.target === '_blank' && /noopener/.test(a.rel) && decodeURI(a.href) === 'https://www.youtube.com/@퀴즈도장' && !a.urlText && a.vis, JSON.stringify(a));
      await snap(Y, `r127-${TAG}-yt-auth-${sz.n}`);
    }
    await touchDevice(Y, PC.w, PC.h, false);
    await Y.setViewport(PC.w, PC.h);
    await signUp(Y, 'r127y', '유튜브봄');
    await Y.waitFor("document.querySelector('[data-gb-home]') !== null", 8000);
    await sleep(600);
    for (const sz of [PC, M]) {
      if (sz === M) {
        await touchDevice(Y, M.w, M.h, true);
        await Y.goto(`${BASE}/`);
        await Y.waitFor("document.querySelector('[data-gb-home]') !== null", 8000);
        await sleep(600);
      }
      const a = await look(Y);
      const big = await J(Y, "(() => { const b = document.querySelector('[data-gb-solo]').getBoundingClientRect(); const y = document.querySelector('[data-yt-link]').getBoundingClientRect(); return { btnH: Math.round(b.height), below: y.top >= b.bottom }; })()");
      record(`★★ R127 유튜브(로그인 후 첫 화면 · ${sz.n}) — 같은 링크 · 큰 버튼 아래 작게`, a && a.text === '퀴즈도장' && a.svg && a.target === '_blank' && !a.urlText && a.h < big.btnH / 2 && big.below, JSON.stringify({ a, big }));
      await snap(Y, `r127-${TAG}-yt-home-${sz.n}`);
    }
    Y.close();
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // r126 — R126 뒤늦은 확인(화면): [다음 문제] 버튼 · PC Enter · 맞힌 Enter 는 해설을 안 넘김 · 모바일 폭 안 가림 · 마지막 [결과 보기]
  //   서버 SOLO_TEST_TIME_MS=8000(시간 끝 셋으로 판을 끝낸다)
  // ═══════════════════════════════════════════════════════════════════════════
  if (part === 'r126' || part === 'all') {
    const R = await newPage(browser, 'r127-r126', true);
    const qn = () => R.evaluate("Number(document.querySelector('[data-solo-q]')?.dataset.soloQ ?? 0)");
    const ansNow = async () => {
      const text = await R.evaluate("document.querySelector('[data-solo] .q-text')?.dataset.text ?? ''");
      return withPg(async (c) => (await c.query(`SELECT qa.answer_text FROM question_answers qa JOIN questions q ON q.id = qa.question_id WHERE q.question_text = $1 ORDER BY qa.is_primary DESC, qa.id LIMIT 1`, [text])).rows[0]?.answer_text ?? '');
    };
    const btn = () => J(R, "(() => { const b = document.querySelector('[data-solo-next-btn]'); if (!b) return null; const r = b.getBoundingClientRect(); const e = document.querySelector('[data-solo-expl]')?.getBoundingClientRect(); return { kind: b.dataset.soloNextBtn, text: b.innerText.trim(), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), explBottom: e ? Math.round(e.bottom) : null, inView: r.bottom <= innerHeight }; })()");
    for (const sz of [PC, M]) {
      if (sz === M) await touchDevice(R, M.w, M.h, true);
      else await R.setViewport(PC.w, PC.h);
      if (sz === PC) await signUp(R, 'r127n', '다음문제');
      else await R.goto(`${BASE}/`);
      await R.waitFor("document.querySelector('[data-gb-solo]') !== null", 8000);
      await realClick(R, '[data-gb-solo]');
      await R.waitFor("document.querySelector('[data-solo-start]') !== null", 8000);
      await sleep(400);
      await realClick(R, '[data-solo-start]');
      await R.waitFor("Number(document.querySelector('[data-solo-q]')?.dataset.soloQ ?? 0) === 1", 10000);
      await sleep(300);
      // 1번 — 맞힌 Enter 를 누른 채(키 반복) 1.2초: 해설이 그대로
      await R.setInput('[data-solo-input]', await ansNow());
      await R.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
      for (let i = 0; i < 6; i += 1) {
        await sleep(200);
        await R.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, autoRepeat: true });
      }
      await R.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
      await sleep(300);
      const b1 = await btn();
      record(`★★ R127 D(${sz.n}) — 맞힌 Enter(눌러 둔 채 반복)는 해설을 넘기지 않는다 · [다음 문제] 보임`, (await qn()) === 1 && b1?.kind === 'next' && /다음 문제/.test(b1.text), JSON.stringify(b1));
      if (sz === M) record('★★ R127 D(m390) — 버튼 높이 44px 이상 · 해설 아래(가리지 않음) · 화면 안', b1 && b1.h >= 44 && (b1.explBottom === null || b1.top >= b1.explBottom) && b1.inView, JSON.stringify(b1));
      await snap(R, `r127-r126-expl-${sz.n}`);
      // 다음: PC = Enter · 모바일 = 버튼
      let t0 = Date.now();
      if (sz === PC) await R.key('Enter');
      else await realClick(R, '[data-solo-next-btn]');
      await R.waitFor("Number(document.querySelector('[data-solo-q]')?.dataset.soloQ ?? 0) === 2", 3000).catch(() => false);
      record(`★★ R127 D(${sz.n}) — ${sz === PC ? 'Enter' : '[다음 문제]'} → 곧바로 2번(${Date.now() - t0}ms)`, (await qn()) === 2 && Date.now() - t0 < 1500, '');
      // 2번 — 맞히고 점 카운트까지 기다렸다가 버튼(카운트 중에도)
      await R.setInput('[data-solo-input]', await ansNow());
      await R.key('Enter');
      await R.waitFor("document.querySelector('[data-solo-next-btn]') !== null", 3000);
      await R.waitFor("document.querySelector('[data-solo-next]') !== null", 15000).catch(() => false); // ★ R135 B — 점 셋은 [다음 문제] 안(옛 .solo-next.on)
      t0 = Date.now();
      await realClick(R, '[data-solo-next-btn]');
      await R.waitFor("Number(document.querySelector('[data-solo-q]')?.dataset.soloQ ?? 0) === 3", 3000).catch(() => false);
      record(`★ R127 D(${sz.n}) — 점 카운트 중 [다음 문제] → 곧바로 3번`, (await qn()) === 3 && Date.now() - t0 < 1500, '');
      // 두 번 눌러도 한 문제: 3번 맞히고 버튼 두 번
      await R.setInput('[data-solo-input]', await ansNow());
      await R.key('Enter');
      await R.waitFor("document.querySelector('[data-solo-next-btn]') !== null", 3000);
      await R.evaluate("(() => { const b = document.querySelector('[data-solo-next-btn]'); b.click(); b.click(); return true; })()");
      await sleep(900);
      record(`★ R127 D(${sz.n}) — 두 번 눌러도 한 문제만(4번)`, (await qn()) === 4, String(await qn()));
      // 나머지는 시간 끝 — 마지막 문제 [결과 보기]
      let last = null;
      for (let i = 0; i < 12; i += 1) {
        await R.waitFor("document.querySelector('[data-solo-next-btn]') !== null || document.querySelector('[data-solo=\"end\"]') !== null", 15000).catch(() => false);
        const b = await btn();
        if (!b) break;
        if (b.kind === 'end') {
          last = b;
          break;
        }
        await realClick(R, '[data-solo-next-btn]');
        await sleep(300);
      }
      record(`★★ R127 D(${sz.n}) — 마지막 문제는 [결과 보기]`, last?.kind === 'end' && /결과 보기/.test(last.text), JSON.stringify(last));
      if (last) {
        await realClick(R, '[data-solo-next-btn]');
        await R.waitFor("document.querySelector('[data-solo=\"end\"]') !== null", 4000).catch(() => false);
        record(`★ R127 D(${sz.n}) — [결과 보기] → 끝 화면`, await has(R, '[data-solo="end"]'), '');
        await realClick(R, '[data-solo-lobby]').catch(() => undefined);
        await sleep(500);
      }
    }
    R.close();
  }

  for (const s of socks) s.close();
}
