// =============================================================================
// ★★ R133 — `node scripts/ui-check.mjs --r133[=bar|settings|shots]` · SHOT_DIR=r133 · 서버 GONGBANG=1 SOLO=1 BELT=1
//   bar      — A-4: 방 위 막대 단추 높이 · 세로 가운데 같음(±1px) · 제목 폭 ≥ 8자(30자 제목) · 한 줄 · 모바일 막대에 글자 단추 0
//              (퀴즈 · 노래 · 캐치마인드 · 라이어 방 × 방장 · 손님 × 대기 · 판 중 × 크기 11)
//   settings — B-0 / B-6: 설정 카드 높이 비율 · 채팅 보이는 줄 · 알약 줄 수 · 누르는 것 높이 ≥ 40 · 사이 ≥ 8(모바일) ·
//              요약 줄 값 = 실제 설정(분야를 바꿔 가며 · 손님 화면 · 봇 둘이 받은 설정) · 분야 창(마지막 하나 막힘 · 전체 켬/끔)
//   shots    — ④ 사진(390×844 · 360×600 · 1280×720 — 퀴즈 · 캐치마인드 · 노래 방 · 분야 창) · R133_SHOT_TAG=before|after
//   R133_BEFORE=1 — 고치기 전 빌드(요약 줄 · 창 검사는 건너뛰고 수치만 — B-0 표)
//   R133_TAG=이름 — 표 파일 이름(tmp/r133/<part>-<tag>.md)
// =============================================================================
import path from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';
import { GATE_SIZES } from './ui-check-r130.mjs';

const BEFORE = process.env.R133_BEFORE === '1';
/** 30자 제목(A-3 · A-4) */
const LONG_TITLE = '대기 화면 검사 방 제목이 아주 길게 서른 글자까지 가요';
/** B-1: 높은 휴대폰 = 절반 아래 · 낮은 휴대폰 = "40% 안팎"(47% 까지로 잰다 — 실제 값은 표에) */
const MOBILE_TARGET = { m360s: 0.47, m390s: 0.47, m360: 0.5, m390: 0.5, m430: 0.5 };

async function botLogin(BASE, loginId, nickname) {
  let res = await fetch(`${BASE}/api/auth/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId, password: 'uic1234', nickname }) });
  if (res.status !== 200) res = await fetch(`${BASE}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId, password: 'uic1234' }) });
  const cookie = (res.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).find((c) => /^qw_session[^=]*=/.test(c)) ?? '';
  return { cookie };
}
function sizesOf() {
  return process.env.R130_SIZES ? GATE_SIZES.filter((z) => process.env.R130_SIZES.split(',').includes(z.n)) : GATE_SIZES;
}

/** 위 막대 재기 */
const BAR_JS = `JSON.stringify((() => {
  const vis = (e) => { const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; const cs = getComputedStyle(e); return cs.visibility !== 'hidden' && cs.display !== 'none' && cs.opacity !== '0'; };
  const head = document.querySelector('.room-head');
  if (!head) return null;
  const tools = head.querySelector('.room-tools');
  const btns = [...(tools ? tools.querySelectorAll('button') : [])].filter((b) => vis(b) && !b.closest('.sheet, .modal, .invite-pop, [role=dialog], .pop'));
  const bar = btns.map((b) => { const r = b.getBoundingClientRect(); const t = (b.innerText || '').trim(); return { id: b.id || b.getAttribute('aria-label') || '?', h: Math.round(r.height * 10) / 10, cy: Math.round((r.top + r.height / 2) * 10) / 10, text: /[가-힣A-Za-z]/.test(t) ? t : '' }; });
  const h1 = head.querySelector('h1');
  const hr = h1.getBoundingClientRect();
  const cs = getComputedStyle(h1);
  const fs = parseFloat(cs.fontSize);
  const lh = parseFloat(cs.lineHeight) || fs * 1.3;
  const pills = [...head.querySelectorAll('.room-title > *')].filter(vis).map((e) => (e.tagName === 'H1' ? 'h1' : (e.className || '').toString().split(' ')[0]));
  return { bar, title: { w: Math.round(hr.width), chars: Math.round((hr.width / fs) * 10) / 10, lines: Math.max(1, Math.round(hr.height / lh)), full: h1.scrollWidth <= h1.clientWidth + 1 }, pills };
})())`;

/** 방 대기 설정 재기 */
const SET_JS = `JSON.stringify((() => {
  const vis = (e) => { const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; const cs = getComputedStyle(e); return cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const card = document.querySelector('.lobby-card');
  const cr = card ? card.getBoundingClientRect() : null;
  const log = document.querySelector('.chat-log');
  let lines = 0;
  if (log) {
    const lr = log.getBoundingClientRect();
    for (const c of log.children) { const r = c.getBoundingClientRect(); if (r.height > 0 && r.top >= lr.top - 1 && r.bottom <= lr.bottom + 1) lines += 1; }
  }
  const rows = [...document.querySelectorAll('.lobby-card .settings .set-row')].filter(vis).map((row) => {
    const label = (row.querySelector('.set-label')?.innerText ?? '?').trim();
    const kids = [...row.querySelectorAll(':scope > .preset-row > *, :scope > .preset-row > .topic-row > *, :scope > button, :scope > .set-more')].filter(vis);
    // 줄 = 세로 가운데가 겹치는 무리(높이가 다른 칸 — 입력칸 · 이름표 · 단추 — 이 한 줄에 있어도 한 줄)
    const cs2 = kids.map((c) => { const r = c.getBoundingClientRect(); return { cy: r.top + r.height / 2, h: r.height }; }).sort((a, b) => a.cy - b.cy);
    const tops = []; for (const c of cs2) { const last = tops[tops.length - 1]; if (!last || c.cy - last.cy > Math.min(last.h, c.h) / 2) tops.push(c); }
    const r = row.getBoundingClientRect();
    return { label, n: kids.length, pillRows: tops.length, h: Math.round(r.height) };
  });
  const taps = [...document.querySelectorAll('.lobby-card button, .lobby-card input:not([type=checkbox]), .lobby-card label.mg-check, .lobby-card summary')].filter(vis);
  const small = taps.filter((e) => e.getBoundingClientRect().height < 39.5).map((e) => ((e.innerText || e.getAttribute('aria-label') || e.tagName).trim().replace(/\\s+/g, ' ').slice(0, 12)) + ' ' + Math.round(e.getBoundingClientRect().height));
  const rs = taps.map((e) => ({ e, r: e.getBoundingClientRect() }));
  const tight = [];
  for (const a of rs) {
    let right = null; let below = null;
    for (const b of rs) {
      if (a === b || a.e.contains(b.e) || b.e.contains(a.e)) continue;
      const v = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      const hz = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      if (v > 4 && b.r.left >= a.r.right - 0.5) { const g = b.r.left - a.r.right; if (right === null || g < right.g) right = { g, b }; }
      if (hz > 4 && b.r.top >= a.r.bottom - 0.5) { const g = b.r.top - a.r.bottom; if (below === null || g < below.g) below = { g, b }; }
    }
    const name = (e) => ((e.innerText || e.getAttribute('aria-label') || e.tagName).trim().replace(/\\s+/g, ' ').slice(0, 8));
    if (right && right.g < 7.5) tight.push(name(a.e) + '→' + name(right.b.e) + ' ' + Math.round(right.g));
    if (below && below.g < 7.5) tight.push(name(a.e) + '↓' + name(below.b.e) + ' ' + Math.round(below.g));
  }
  const more = document.querySelector('[data-more-open]');
  const topicSum = document.querySelector('[data-topic-sum]');
  return { ih: innerHeight, cardH: cr ? Math.round(cr.height) : 0, ratio: cr ? Math.round((cr.height / innerHeight) * 1000) / 1000 : 0, lines, rows, small, tight: [...new Set(tight)], more: more ? more.innerText.trim() : null, topicSum: topicSum ? topicSum.innerText.trim() : null, sh: document.scrollingElement.scrollHeight };
})())`;

// ─────────────────────────────────────────────────────────────────────────────
export async function r133Flow(ctx, part = 'all') {
  const { browser, BASE, ROOT, sleep, record, signUp, newPage, touchDevice, setTheme, realType, realClick, snap, ACCOUNT_PREFIX, withPg } = ctx;
  const site = await (await fetch(`${BASE}/api/site`)).json();
  const { io: ioc } = await import('socket.io-client');
  const shared = await import('../shared/dist/index.js');
  const short = String(ACCOUNT_PREFIX).slice(-4);
  const tag = process.env.R133_TAG ?? (BEFORE ? 'before' : 'after');
  const shotTag = process.env.R133_SHOT_TAG ?? (BEFORE ? 'before' : 'after');
  const dir = path.join(ROOT, 'tmp', 'r133');
  mkdirSync(dir, { recursive: true });
  const songOn = !(site.hidden?.modes ?? []).includes('song');

  // ── 방장 P · 손님 G · 봇 둘(B-6 ⑦ — 방 사람 모두에게 반영)
  const P = await newPage(browser, 'r133h', true);
  await touchDevice(P, 1280, 720, false);
  await signUp(P, 'r133h', `방장${short}`);
  await P.waitFor("document.querySelector('[data-gb-home]') !== null", 8000);
  await sleep(500);
  await realClick(P, '.gb-make');
  await P.waitFor("document.querySelector('[data-gb-title]') !== null", 5000);
  await realType(P, '[data-gb-title]', LONG_TITLE);
  await realClick(P, '.modal .gb-wide');
  await P.waitFor("location.pathname.startsWith('/r/') && document.querySelector('.stage') !== null", 10000);
  let roomCode = await P.evaluate("location.pathname.split('/')[2]");
  const G = await newPage(browser, 'r133g', true);
  await touchDevice(G, 1280, 720, false);
  await signUp(G, 'r133g', `손님${short}`);
  await G.goto(`${BASE}/r/${roomCode}`);
  await G.waitFor("document.querySelector('.stage') !== null", 10000);
  const bots = [];
  const botSettings = [null, null];
  for (let i = 0; i < 2; i += 1) {
    const b = await botLogin(BASE, `${ACCOUNT_PREFIX}_r133b${i}`.toLowerCase(), `봇${i}${short}`);
    const s = ioc(BASE, { transports: ['websocket'], extraHeaders: { cookie: b.cookie }, reconnection: false });
    await new Promise((r, j) => {
      s.once('connect', r);
      setTimeout(() => j(new Error('봇 연결 8초')), 8000);
    });
    s.on('room.state', (st) => {
      if (st?.room?.settings) botSettings[i] = st.room.settings;
    });
    s.on('lobby.settingsUpdated', (st) => {
      if (st?.settings) botSettings[i] = st.settings;
    });
    s.emit('room.join', { roomId: roomCode });
    await sleep(600);
    bots.push(s);
  }
  // 지난 판(방장 · 손님 둘 다 참가한 끝난 판 하나 — 위 막대 [지난 판] 이 붙는 꼴)
  await withPg(async (c) => {
    const ids = (await c.query(`SELECT id, login_id FROM accounts WHERE login_id = ANY($1)`, [[`${ACCOUNT_PREFIX}_r133h`.toLowerCase(), `${ACCOUNT_PREFIX}_r133g`.toLowerCase()]])).rows;
    const room = (await c.query(`SELECT id FROM rooms WHERE code = $1 ORDER BY created_at DESC LIMIT 1`, [roomCode]).catch(() => ({ rows: [] }))).rows[0]?.id
      ?? (await c.query(`SELECT id FROM rooms WHERE created_by = $1 ORDER BY created_at DESC LIMIT 1`, [ids.find((x) => x.login_id.endsWith('_r133h'))?.id])).rows[0]?.id;
    const g = (await c.query(`INSERT INTO games (room_id, started_at, ended_at, end_reason, setting_question_count, setting_start_mode, planned_question_count, ended_question_count) VALUES ($1, now() - interval '10 minutes', now() - interval '5 minutes', 'completed', 10, 'instant', 3, 3) RETURNING id`, [room])).rows[0].id;
    for (const [i, a] of ids.entries()) await c.query(`INSERT INTO game_players (game_id, account_id, color_index, final_score, final_rank) VALUES ($1, $2, $3, 2, $4)`, [g, a.id, i, i + 1]);
    const qs = (await c.query(`SELECT id FROM questions WHERE is_active ORDER BY id LIMIT 3`)).rows;
    for (const [i, q] of qs.entries()) await c.query(`INSERT INTO game_questions (game_id, question_index, question_id, epoch, started_at, resolved_at, resolution) VALUES ($1, $2, $3, 1, now() - interval '9 minutes', now() - interval '8 minutes', 'timeout')`, [g, i + 1, q.id]);
  });
  const chatFill = async () => {
    for (let round = 0; round < 5; round += 1) {
      for (const [i, s] of bots.entries()) s.emit('chat.send', { text: `대기 중 채팅 ${round + 1}-${i + 1} 이런저런 이야기`, epoch: null });
      await sleep(300);
    }
    await sleep(500);
  };
  await chatFill();
  const openRoom = async (page) => {
    await page.goto(`${BASE}/r/${roomCode}`);
    await page.waitFor("document.querySelector('.stage') !== null && document.querySelector('.room') !== null", 10000);
    await sleep(700);
  };
  const clickP = async (sel) => {
    const ok = await P.evaluate(`(() => { const b = document.querySelector(${JSON.stringify(sel)}); if (!b || b.disabled) return false; b.click(); return true; })()`);
    await sleep(500);
    return ok;
  };
  /** 휴대폰 꼴에서는 방식 · 대결 · 분야 · 미니게임이 "자세히" 창 안 — 설정은 PC 크기에서 바꾼다 */
  const pcP = async () => {
    await touchDevice(P, 1280, 720, false);
    await sleep(300);
  };
  /** ★★★ R135 — 방식 · 대결 · 미니게임 · 분야는 "방 설정" 창 안(요약 칸이 연다) → 창을 열고 누르고 닫는다 */
  const clickSet = async (sel) => {
    const here = await P.evaluate(`(() => { const b = document.querySelector(${JSON.stringify(sel)}); return !!(b && b.getClientRects().length); })()`);
    if (!here) {
      await P.evaluate("document.querySelector('[data-sum]')?.click()");
      await P.waitFor("document.querySelector('.set-sheet') !== null", 3000).catch(() => false);
      await sleep(350);
    }
    const ok = await clickP(sel);
    await P.evaluate("document.querySelector('.set-sheet .sheet-close')?.click()");
    await sleep(350);
    return ok;
  };
  /** ★★★ R135 D-3 · G — 방 종류는 ⚙(PC) → 방 관리 → 방 종류 */
  const toKind = async (k) => {
    await pcP();
    if (await P.evaluate(`document.querySelector('.room-head')?.dataset.roomKind === '${k}'`)) return;
    await P.evaluate("document.querySelector('[data-gear-btn]')?.click()");
    await sleep(300);
    await clickP('[data-gear-tab="manage"]');
    await clickP('[data-manage="kind"]');
    await P.waitFor('document.querySelector("[data-gb-mode-pop]") !== null', 3000);
    await clickP(`[data-gb-mode-pop] [data-kind="${k}"]`);
    await clickP('[data-gb-mode-go]');
    await sleep(500);
  };
  const toMode = async (m) => {
    await toKind('quiz');
    if (await P.evaluate(`document.querySelector('.settings')?.dataset.settingsMode === '${m}'`)) return;
    await clickSet(`[data-mode="${m}"]`);
  };
  const mgSwitch = (on) => clickSet(`.mg-set-row .switch input${on ? ':not(:checked)' : ':checked'}`);
  const scenes = [
    { key: 'quiz', label: '퀴즈 방', setup: async () => toMode('quiz') },
    { key: 'team', label: '퀴즈 방 · 팀전', setup: async () => { await toMode('quiz'); await clickSet('[data-team-toggle]'); } },
    { key: 'mg', label: '퀴즈 방 · 미니게임 포함', setup: async () => { await clickSet('[data-team-solo]'); await mgSwitch(true); await sleep(500); } },
    ...(songOn ? [{ key: 'song', label: '노래 방(퀴즈 방 · 방식 노래)', setup: async () => { await mgSwitch(false); await sleep(400); await toMode('song'); } }] : []),
    { key: 'draw', label: '캐치마인드 방', setup: async () => toKind('draw') },
    { key: 'liar', label: '라이어 방', setup: async () => toKind('liar') },
  ];
  const only = process.env.R133_SCENES ? process.env.R133_SCENES.split(',') : null;
  const barRows = [];
  const setRows = [];
  const doBar = part === 'all' || part === 'bar';
  const doSet = part === 'all' || part === 'settings';
  const doShots = (part === 'all' || part === 'shots') && !process.env.R130_NO_SHOTS;

  const barCheck = (m, mobile) => {
    const bad = [];
    if (!m) return ['막대 없음'];
    const hs = m.bar.map((b) => b.h);
    const cys = m.bar.map((b) => b.cy);
    if (hs.length && Math.max(...hs) - Math.min(...hs) > 1) bad.push(`높이 ${m.bar.map((b) => `${b.id} ${b.h}`).join(' · ')}`);
    if (cys.length && Math.max(...cys) - Math.min(...cys) > 1) bad.push(`가운데 ${m.bar.map((b) => `${b.id} ${b.cy}`).join(' · ')}`);
    if (m.title.chars < 8) bad.push(`제목 ${m.title.chars}자 분(${m.title.w}px)`);
    if (m.title.lines > 1) bad.push(`제목 ${m.title.lines}줄`);
    const txt = m.bar.filter((b) => b.text);
    if (mobile && txt.length) bad.push(`글자 단추 ${txt.map((b) => b.text).join(',')}`);
    return bad;
  };
  const measureBar = async (sceneLabel, phase) => {
    for (const [role, page] of [['방장', P], ['손님', G]]) {
      const bad = [];
      for (const sz of sizesOf()) {
        await touchDevice(page, sz.w, sz.h, !sz.pc);
        await sleep(350);
        const m = JSON.parse(await page.evaluate(BAR_JS));
        const b = barCheck(m, !sz.pc);
        barRows.push({ scene: sceneLabel, phase, role, size: `${sz.w}×${sz.h}`, n: m?.bar.length ?? 0, hs: m ? [...new Set(m.bar.map((x) => x.h))].join('/') : '-', title: m ? `${m.title.chars}자 ${m.title.lines}줄` : '-', text: m ? m.bar.filter((x) => x.text).map((x) => x.text).join(',') || '-' : '-', pills: m?.pills.join(' ') ?? '-', ok: b.length === 0, why: b.join(' / ') });
        if (b.length) bad.push(`${sz.w}×${sz.h}: ${b.join(' / ')}`);
      }
      if (!BEFORE) record(`★★ R133 A-4 위 막대 — ${sceneLabel} · ${role} · ${phase}`, bad.length === 0, bad.slice(0, 4).join(' | '));
    }
  };
  const measureSet = async (scene) => {
    for (const [role, page] of [['방장', P], ['손님', G]]) {
      const bad = [];
      for (const sz of sizesOf()) {
        await touchDevice(page, sz.w, sz.h, !sz.pc);
        await sleep(400);
        await page.evaluate("(() => { const l = document.querySelector('.chat-log'); if (l) l.scrollTop = l.scrollHeight; })()");
        await sleep(150);
        const m = JSON.parse(await page.evaluate(SET_JS));
        const why = [];
        const target = MOBILE_TARGET[sz.n];
        if (target && m.ratio > target) why.push(`카드 ${Math.round(m.ratio * 100)}% > ${Math.round(target * 100)}%`);
        if (!sz.pc && m.lines < 3) why.push(`채팅 ${m.lines}줄`);
        const wrap = m.rows.filter((r) => r.pillRows > 1);
        if (wrap.length) why.push(`알약 여러 줄 ${wrap.map((r) => `${r.label} ${r.pillRows}`).join(',')}`);
        if (!sz.pc && role === '방장' && m.small.length) why.push(`40px 아래 ${m.small.slice(0, 4).join(', ')}`);
        if (!sz.pc && role === '방장' && m.tight.length) why.push(`8px 아래 ${m.tight.slice(0, 3).join(', ')}`);
        if (m.sh > m.ih + 1) why.push(`페이지 ${m.sh - m.ih}px 넘침`);
        setRows.push({ scene: scene.label, role, size: `${sz.w}×${sz.h}`, n: sz.n, cardH: m.cardH, ratio: m.ratio, lines: m.lines, rows: m.rows.map((r) => `${r.label}(${r.n}개 ${r.pillRows}줄 ${r.h}px)`).join(' '), small: m.small.length, tight: m.tight.length, more: m.more, topicSum: m.topicSum, ok: why.length === 0, why: why.join(' / ') });
        if (why.length) bad.push(`${sz.w}×${sz.h}: ${why.join(' / ')}`);
      }
      if (!BEFORE) record(`★★ R133 B-6 방 설정 — ${scene.label} · ${role}`, bad.length === 0, bad.slice(0, 4).join(' | '));
    }
  };
  /** 판 중 막대: 시작 → 상태가 판으로 → 재기 → 방장이 끝냄 */
  const gameBar = async (scene, noEnd = false) => {
    await pcP();
    await touchDevice(G, 1280, 720, false);
    if (scene.key === 'quiz' || scene.key === 'mg' || scene.key === 'team') await P.setInput('.settings .count-input:not(.mg-rounds-input)', '5');
    await sleep(500);
    if (await P.evaluate("document.querySelector('[data-sum=\"team\"] b')?.innerText.trim() === '팀전'")) await clickSet('[data-team-solo]');
    const started = await clickP('[data-start-btn]');
    const ok = started && (await P.waitFor("['QUESTION_ACTIVE','DRAW','LIAR','QUESTION_RESOLVED'].includes(document.querySelector('.room')?.dataset.state)", 20000));
    if (!ok) {
      record(`★★ R133 A-4 위 막대 — ${scene.label} · 판 중 열기`, false, `상태 ${await P.evaluate("document.querySelector('.room')?.dataset.state")}`);
      return;
    }
    await sleep(800);
    await measureBar(scene.label, '판 중');
    if (noEnd) return;
    // 끝내기(★★★ R135 H — ⚙ → 방 관리 → 게임 종료 → 확인)
    await pcP();
    await P.evaluate("document.querySelector('[data-gear-btn]')?.click()");
    await sleep(300);
    await clickP('[data-gear-tab="manage"]');
    await clickP('[data-manage="end"]');
    await sleep(500);
    await P.evaluate("[...document.querySelectorAll('.confirm-modal button, [role=alertdialog] button')].find((b) => b.innerText.includes('끝내기'))?.click()");
    await P.waitFor("['LOBBY','GAME_RESULT'].includes(document.querySelector('.room')?.dataset.state)", 15000);
    await sleep(600);
    await P.evaluate("[...document.querySelectorAll('button')].find((b) => b.innerText.trim() === '로비로')?.click()");
    await P.waitFor("document.querySelector('.room')?.dataset.state === 'LOBBY'", 10000);
    await openRoom(P);
    await openRoom(G);
  };

  for (const sc of scenes) {
    try {
      await pcP();
      await sc.setup();
    } catch (e) {
      record(`★★ R133 — ${sc.label} 준비`, false, String(e?.message ?? e));
      continue;
    }
    if (only && !only.includes(sc.key)) continue;
    await openRoom(P);
    await openRoom(G);
    await setTheme(P, 'pastel');
    await setTheme(G, 'pastel');
    if (doSet) await measureSet(sc);
    if (doBar) await measureBar(sc.label, '대기');
    if (doShots && ['quiz', 'draw', 'song'].includes(sc.key)) {
      for (const [w, h, pc] of [[390, 844, false], [360, 600, false], [1280, 720, true]]) {
        for (const [role, page] of [['host', P], ['guest', G]]) {
          if (role === 'guest' && sc.key !== 'quiz') continue;
          await touchDevice(page, w, h, !pc);
          await sleep(500);
          await snap(page, `r133-${sc.key}-${role}-${shotTag}-${w}x${h}`);
        }
      }
    }
    // 캐치마인드 · 라이어 판은 방장이 끝내는 단추가 없다 → 판 중 막대는 맨 끝에 새 방에서(아래)
    if (doBar && ['quiz', 'song'].includes(sc.key)) await gameBar(sc);
  }

  // ── B-6 ④ ⑦ — 분야 요약 줄 · 분야 창(고치기 전 빌드에는 없다)
  if (doSet && !BEFORE) {
    await toMode('quiz');
    await openRoom(P);
    await openRoom(G);
    const labels = shared.GAME_TOPICS.map((t) => t.label);
    const keys = shared.GAME_TOPICS.map((t) => t.topic);
    // ★★★ R135 D-2 · E-2 — 요약 칸 값 = 개수("전체" · "N개") · 창 = "전체" 스위치(끄면 체크 목록이 펼쳐짐)
    const expect = (on) => (on.length === keys.length ? '전체' : `${on.length}개`);
    void labels;
    const openTopics = async (page) => {
      await page.evaluate("document.querySelector('[data-sum=\"topics\"]')?.click()");
      await page.waitFor("document.querySelector('[data-topic-all]') !== null", 3000);
      await sleep(300);
      // 목록이 접혀 있으면("전체" 켬) 스위치를 꺼서 펼친다(끄기만으로는 서버에 아무것도 안 간다)
      if (!(await page.evaluate("document.querySelector('[data-topic]') !== null"))) {
        await page.evaluate("document.querySelector('[data-topic-all]')?.click()");
        await page.waitFor("document.querySelector('[data-topic]') !== null", 3000);
        await sleep(200);
      }
    };
    const closeSheet = async (page) => {
      await page.evaluate("document.querySelector('.sheet .sheet-close, .sheet .popup-close')?.click()");
      await sleep(400);
    };
    const topicState = (page) => page.evaluate("JSON.stringify([...document.querySelectorAll('[data-topic]')].filter((b) => b.checked).map((b) => b.dataset.topic))").then(JSON.parse);
    const sumOf = async (page) => (await page.evaluate("document.querySelector('[data-sum=\"topics\"] [data-topic-sum]')?.innerText.trim() ?? ''")) || '';
    for (const [w, h, pc] of [[1280, 720, true], [390, 844, false], [360, 600, false]]) {
      const bad = [];
      await touchDevice(P, w, h, !pc);
      await touchDevice(G, w, h, !pc);
      await sleep(500);
      await openTopics(P);
      let on = await topicState(P);
      // 스위치를 끈 것만으로는 그대로 전체(목록은 모두 체크)
      if (on.length !== keys.length) bad.push(`스위치 끔(펼침) → ${on.length}/${keys.length}(그대로 전체여야)`);
      // 셋 끄기(앞에서부터 0 · 2 · 4 번째)
      for (const k of [keys[0], keys[2], keys[4]]) {
        await P.evaluate(`document.querySelector('[data-topic=${JSON.stringify(k)}]')?.click()`);
        await sleep(400);
      }
      on = await topicState(P);
      if (doShots && w === 390) {
        await snap(P, `r133-topics-host-${shotTag}-${w}x${h}`);
      }
      await closeSheet(P);
      await sleep(800);
      const want = expect(on);
      const sP = await sumOf(P);
      const sG = await sumOf(G);
      if (!sP.includes(want)) bad.push(`방장 요약 "${sP}" ≠ "${want}"`);
      if (!sG.includes(want)) bad.push(`손님 요약 "${sG}" ≠ "${want}"`);
      for (const [i, st] of botSettings.entries()) if (JSON.stringify(st?.topics ?? []) !== JSON.stringify(on)) bad.push(`봇${i} 받은 분야 ${JSON.stringify(st?.topics)} ≠ ${JSON.stringify(on)}`);
      // 마지막 하나 끄기 막힘
      await openTopics(P);
      for (const k of on.slice(1)) {
        await P.evaluate(`document.querySelector('[data-topic=${JSON.stringify(k)}]')?.click()`);
        await sleep(350);
      }
      await P.evaluate(`document.querySelector('[data-topic=${JSON.stringify(on[0])}]')?.click()`);
      await sleep(300);
      const after = await topicState(P);
      const hint = await P.evaluate("document.querySelector('[data-notice-for=\"last-topic\"]') !== null");
      if (after.length !== 1) bad.push(`마지막 하나 끄기 → ${after.length}개`);
      if (!hint) bad.push('마지막 하나 안내 없음');
      // "전체" 켬 → 모든 분야 · 목록 접힘
      await P.evaluate("(() => { const s = document.querySelector('[data-topic-all]'); if (s && !s.checked) s.click(); })()");
      await sleep(500);
      const folded = await P.evaluate("document.querySelector('[data-topic]') === null");
      const allBack = botSettings.every((st) => (st?.topics ?? []).length === keys.length);
      if (!folded) bad.push('"전체" 켬 → 목록이 안 접힘');
      if (!allBack) bad.push('"전체" 켬 → 봇이 받은 분야가 전체가 아님');
      await closeSheet(P);
      record(`★★ R133 B-6 ④⑦ 분야 요약 줄 · 분야 창 — ${w}×${h}`, bad.length === 0, bad.join(' | '));
    }
    // 손님: 창이 읽기 전용(누를 수 없다)
    await touchDevice(G, 390, 844, false);
    await sleep(400);
    await G.evaluate("document.querySelector('[data-sum=\"topics\"]')?.click()");
    await G.waitFor("document.querySelector('[data-topic-all]') !== null", 3000);
    await sleep(300);
    const ro = await G.evaluate("[...document.querySelectorAll('[data-topic-all], [data-topic], [data-team-solo], [data-mode]')].every((b) => b.disabled || b.tagName !== 'BUTTON' && b.tagName !== 'INPUT') && document.querySelector('[data-topic-all]').disabled");
    record('★★ R133 B-3 손님 — 분야 창은 읽기 전용', ro, ro ? '' : '손님이 누를 수 있다');
    await closeSheet(G);
  }

  // ── 캐치마인드 · 라이어 판 중 막대(끝낼 단추가 없어 방마다 새로 — 다 나간 뒤 새 방)
  const leavePage = async (page) => {
    await touchDevice(page, 1280, 720, false);
    await sleep(300);
    await page.evaluate(`document.querySelector('.room-tools [aria-label="나가기"]')?.click()`);
    await sleep(400);
    await page.evaluate("[...document.querySelectorAll('.confirm-modal button, [role=alertdialog] button')].find((b) => b.innerText.trim() === '나가기')?.click()");
    await page.waitFor("document.querySelector('[data-gb-home]') !== null", 8000);
    await sleep(400);
  };
  const freshRoom = async (kind) => {
    for (const b of bots) b.emit('room.leave', {});
    await leavePage(G);
    await leavePage(P);
    await P.evaluate("document.querySelector('[data-gb-together]')?.click()");
    await sleep(300);
    await P.waitFor("document.querySelector('[data-gb-make]') !== null", 5000);
    await P.evaluate("document.querySelector('[data-gb-make]').click()");
    await P.waitFor("document.querySelector('[data-gb-title]') !== null", 5000);
    await P.evaluate(`document.querySelector('[data-gb-create] [data-kind="${kind}"]')?.click()`);
    await sleep(200);
    await realType(P, '[data-gb-title]', LONG_TITLE);
    await realClick(P, '.modal .gb-wide');
    await P.waitFor("location.pathname.startsWith('/r/') && document.querySelector('.stage') !== null", 10000);
    roomCode = await P.evaluate("location.pathname.split('/')[2]");
    await G.goto(`${BASE}/r/${roomCode}`);
    await G.waitFor("document.querySelector('.stage') !== null", 10000);
    for (const b of bots) {
      b.emit('room.join', { roomId: roomCode });
      await sleep(500);
    }
    await sleep(600);
  };
  if (doBar && (!only || only.includes('draw'))) {
    try {
      await freshRoom('draw');
      await gameBar({ key: 'draw', label: '캐치마인드 방' }, true);
    } catch (e) {
      record('★★ R133 A-4 위 막대 — 캐치마인드 방 · 판 중', false, String(e?.message ?? e));
    }
  }
  if (doBar && (!only || only.includes('liar'))) {
    try {
      await freshRoom('liar');
      await gameBar({ key: 'liar', label: '라이어 방' }, true);
    } catch (e) {
      record('★★ R133 A-4 위 막대 — 라이어 방 · 판 중', false, String(e?.message ?? e));
    }
  }

  // ── 표
  const t1 = ['| 화면 | 때 | 누구 | 크기 | 단추 수 | 높이 | 제목 | 글자 단추 | 막대 제목 칸 | 판정 |', '|---|---|---|---|---|---|---|---|---|---|'];
  for (const r of barRows) t1.push(`| ${r.scene} | ${r.phase} | ${r.role} | ${r.size} | ${r.n} | ${r.hs} | ${r.title} | ${r.text} | ${r.pills} | ${r.ok ? 'OK' : `FAIL ${r.why}`} |`);
  const t2 = ['| 화면 | 누구 | 크기 | 카드 높이 | 카드/화면 | 채팅 줄 | 설정 줄(고를 것 수 · 알약 줄 · 높이) | 40px 아래 | 8px 아래 | 요약 | 판정 |', '|---|---|---|---|---|---|---|---|---|---|---|'];
  for (const r of setRows) t2.push(`| ${r.scene} | ${r.role} | ${r.size} | ${r.cardH} | ${Math.round(r.ratio * 100)}% | ${r.lines} | ${r.rows} | ${r.small} | ${r.tight} | ${r.more ?? r.topicSum ?? '-'} | ${r.ok ? 'OK' : `FAIL ${r.why}`} |`);
  if (barRows.length) writeFileSync(path.join(dir, `bar-${tag}.md`), t1.join('\n') + '\n');
  if (setRows.length) writeFileSync(path.join(dir, `settings-${tag}.md`), t2.join('\n') + '\n');
  writeFileSync(path.join(dir, `raw-${tag}.json`), JSON.stringify({ barRows, setRows }, null, 1));
  console.log(`  ★ R133 표 → tmp/r133/bar-${tag}.md · settings-${tag}.md (${barRows.length} · ${setRows.length}줄)`);
  for (const s of bots) s.close();
}
