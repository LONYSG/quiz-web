// =============================================================================
// ★★★ R127 — `node scripts/ui-check.mjs --r127[=probe|menu|solo|youtube]` · SHOT_DIR=r127
//   서버 스위치: GONGBANG=1 SOLO=1 BELT=1
//   probe — 첫 화면 · 방 안 × PC 1440 · 모바일 390: [친구] · [☰] 간격 · 메뉴 단추 하나씩 → 뜬 창의 자리(좌표 · 클래스) 표(tmp/r127/probe-<tag>.json)
//   menu  — 같은 길을 돌며 규칙 검사: 창이 뜨나 · ☰ 단추 아래 오른쪽 끝 맞춤 · 창 자리가 메뉴 자리와 같나 · [← 뒤로] → 메뉴 · [×] 닫힘 · 모바일 기기 뒤로
//   solo  — 혼자 하기 시작 화면(아이템 값 · 포인트 버는 법) · 끝 화면(얻은 포인트 줄) 사진
//   youtube — 로그인 전 · 후 첫 화면의 유튜브 링크(아이콘 + 퀴즈도장 · 새 탭 · 주소 글자 없음)
// =============================================================================

import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const PC = { w: 1440, h: 900, n: 'pc' };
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
    out.homePc = await sweepMenu(P, 'before-home', PC, { menuBtn: '#gb-menu-btn', items: HOME_ITEMS, shots: true });
    await P.setViewport(M.w, M.h);
    await touchDevice(P, M.w, M.h, true);
    await P.goto(`${BASE}/`);
    await P.waitFor("document.querySelector('[data-gb-home]') !== null", 8000);
    await sleep(600);
    out.homeM = await sweepMenu(P, 'before-home', M, { menuBtn: '#gb-menu-btn', items: HOME_ITEMS, shots: true });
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
    out.roomM = await sweepMenu(P, 'before-room', M, {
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
    out.roomPc = await sweepMenu(P, 'before-room', PC, { menuBtn: '#no-menu-on-pc', items: pcItems.filter((x) => x.direct.startsWith('#')), shots: true });
    // ⚙ 탭(설정 · 안내 · 제보)
    if (await has(P, '.prefs-toggle')) {
      for (const tab of ['settings', 'info', 'report']) {
        await closeAll(P);
        await realClick(P, '.room-tools .prefs-toggle');
        await sleep(400);
        if (tab !== 'settings') await P.evaluate(`(() => { const b = [...document.querySelectorAll('[role="tab"], .gear-tab, [data-gear-tab]')].find((x) => (x.dataset.gearTab ?? x.innerText).includes(${JSON.stringify(tab === 'info' ? '안내' : '제보')}) || x.dataset.gearTab === ${JSON.stringify(tab)}); b?.click(); return !!b; })()`);
        await sleep(400);
        out.roomPc.push({ what: `⚙ ${tab}`, pops: await J(P, VISIBLE_POPS) });
        await snap(P, `r127-before-room-pc-gear-${tab}`);
      }
      await closeAll(P);
    }
    writeFileSync(path.join(outDir, `probe-${process.env.R127_TAG ?? 'before'}.json`), JSON.stringify(out, null, 1));
    record('R127 probe — 표를 남겼다', true, path.join('tmp', 'r127', `probe-${process.env.R127_TAG ?? 'before'}.json`));
    P.close();
  }

  for (const s of socks) s.close();
}
