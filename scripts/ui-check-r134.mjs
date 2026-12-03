// =============================================================================
// ★★ R134 — 작은 휴대폰에서 넘치는 판 화면(캐치마인드 그리는 사람 · 미니게임 판) · 보통 휴대폰에서 판이 채팅보다 작은 것 — `ui-check --r134[=draw|mg|all]`
//   서버(ui-check.mjs 가 --r134 일 때 넣는다): GONGBANG=1 SOLO=1 BELT=1 MINIGAME_TEST_STEP=1 MINIGAME_PHASE_SCALE=20 MINIGAME_PLAY_SCALE=20 MINIGAME_MAX_ROUNDS=1 DRAW_REVEAL_MS=90000
//   ★ 단계를 정해 놓고 잰다(R132 는 실행마다 단계가 달랐다): 방장 봇이 단계를 붙잡아 두고(배율 20) 다 잰 뒤 minigame.testStep 으로 넘긴다.
//   잰 것: 페이지 스크롤 · 입력 줄(.chat-foot)이 화면 안(R130 measure · R135_M=1 이면 M 게이트도) + 판 · 채팅 비율 · 채팅 보이는 줄 · 판 안 누르는 것 40px / 사이 8px ·
//         캐치마인드 캔버스 변 · 머리 줄 줄 수 · 도구 줄 수 · 한 획의 자리(작은 캔버스 ↔ 큰 캔버스 · 크기 바꿈)
//   표: tmp/r134/<tag>-draw.md · <tag>-mg.md · <tag>-c.md (R134_TAG=before|after · 기본 after) · 사진 docs/design/r134(SHOT_DIR)
//   좁히기: R134_KEYS=bingo,blackjack(미니게임) · R130_SIZES=m360s,m390(크기) · R134_PHASES=play,roundResult
// =============================================================================
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { GATE_SIZES, measure, gateOk, spare } from './ui-check-r130.mjs';
import { ORIGINAL_SCROLL } from './ui-check-r132.mjs';
/** 원래 스크롤 칸 + 미니게임 순위 단계의 문항별 긴 목록(OX · 객관식 10문항 정리 — 순위표는 늘 보이고 그 아래 목록만 칸 안에서 · R134) */
const MG_SCROLL = [...ORIGINAL_SCROLL, 'ox-answers', 'choice-answers', 'which-summary', 'mg-table', 'many-people', 'order-answer', 'wp-table', 'topic-missed'];

/** 크기 12 + 이번 판 화면만 360×660(요즘 갤럭시 기본형 · 주소창 보일 때 어림) */
export const R134_SIZES = [...GATE_SIZES.slice(0, 8), { w: 360, h: 660, n: 'm360m', pc: false }, ...GATE_SIZES.slice(8)];
/** 휴대폰 크기를 앞에(낮은 것부터) */
const ORDER = ['m360s', 'm360g', 'm360m', 'm390s', 'm360', 'm390', 'm430', 'pc600', 'pc620', 'pc', 'lap2', 'lap', 'fhd'];
const sizesOf = () => {
  const all = [...R134_SIZES].sort((a, b) => ORDER.indexOf(a.n) - ORDER.indexOf(b.n));
  return process.env.R130_SIZES ? all.filter((z) => process.env.R130_SIZES.split(',').includes(z.n)) : all;
};
/** C 표를 낼 크기(브리프 C-2) */
const C_SIZES = ['m390', 'm360', 'm360m', 'm360s'];
/** 채팅이 곧 놀이인 판(채팅으로 답한다 — 채팅이 커도 맞다 · C 게이트에서 뺀다) */
// ★ 잰 결과: 많이 말하기(many) · 타자(typing)도 판 안에 제 입력칸이 있다(채팅으로 답하는 판은 없다) → 뺄 판 없음
export const CHAT_GAMES = new Set([]);

/** 판 · 채팅 · 누르는 것 · 캔버스 재기 */
const BOARD_JS = `JSON.stringify((() => {
  const ih = innerHeight;
  const vis = (e) => { if (!e) return false; const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; const cs = getComputedStyle(e); return cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const onH = (r) => (r ? Math.max(0, Math.min(r.bottom, ih) - Math.max(r.top, 0)) : 0);
  const board = document.querySelector('.room .mg-card, .room .draw-card');
  const chat = document.querySelector('.room .chat-card');
  const br = board ? board.getBoundingClientRect() : null;
  const cr = chat ? chat.getBoundingClientRect() : null;
  // 판 안 내용이 실제로 차지한 높이(첫 자식 위 ~ 마지막 자식 아래 — 판을 그냥 늘린 빈 칸은 빼고 본다)
  let content = 0;
  if (board) {
    const kids = [...board.children].filter(vis);
    let sum = 0;
    for (const k of kids) sum += k.getBoundingClientRect().height;
    content = Math.round(sum);
  }
  // 채팅에 보이는 줄(다 보이는 줄만)
  let lines = 0;
  const log = chat ? chat.querySelector('.chat-log') : null;
  if (log) { const lr = log.getBoundingClientRect(); for (const c of log.children) { const r = c.getBoundingClientRect(); if (r.height > 0 && r.top >= lr.top - 1 && r.bottom <= lr.bottom + 1 && r.bottom <= ih + 1) lines += 1; } }
  // 판 안 누르는 것: 40px 아래 · 이웃과 8px 아래
  const taps = board ? [...board.querySelectorAll('button, input:not([type=hidden]):not([type=color]), select, [role=button], label.draw-color')].filter(vis).filter((e) => !e.disabled && e.getAttribute('aria-disabled') !== 'true' && !e.closest('[data-r134-skip]')) : [];
  const rects = taps.map((e) => ({ e, r: e.getBoundingClientRect() }));
  const nm = (e) => ((e.getAttribute('aria-label') || e.innerText || e.title || e.className || e.tagName) + '').trim().replace(/\\s+/g, ' ').slice(0, 10);
  const small = rects.filter((x) => x.r.height < 39.5 || x.r.width < 39.5).map((x) => nm(x.e) + ' ' + Math.round(x.r.width) + 'x' + Math.round(x.r.height));
  const tight = [];
  for (const a of rects) for (const b of rects) {
    if (a === b) continue;
    const vOver = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
    const hOver = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
    const gx = b.r.left - a.r.right;
    const gy = b.r.top - a.r.bottom;
    if (vOver > Math.min(a.r.height, b.r.height) / 2 && gx >= -0.5 && gx < 7.5) tight.push(nm(a.e) + '|' + nm(b.e) + ' ' + Math.round(gx));
    else if (hOver > Math.min(a.r.width, b.r.width) / 2 && gy >= -0.5 && gy < 7.5) tight.push(nm(a.e) + '/' + nm(b.e) + ' ' + Math.round(gy));
  }
  // 캐치마인드: 캔버스 변 · 머리 줄 줄 수 · 도구 줄 수
  const cv = document.querySelector('.draw-card canvas.draw-canvas');
  const head = document.querySelector('.draw-card .draw-head, .mg-card .mg-head');
  let headRows = 0;
  if (head) { const tops = []; for (const c of head.querySelectorAll(':scope > *')) { if (!vis(c)) continue; const r = c.getBoundingClientRect(); const cy = r.top + r.height / 2; if (!tops.some((t) => Math.abs(t - cy) < 8)) tops.push(cy); } headRows = tops.length; }
  const tools = document.querySelector('.draw-card [data-draw-tools]');
  let toolRows = 0;
  if (tools) { const tops = []; for (const b of tools.querySelectorAll('button')) { if (!vis(b) || b.closest('[data-draw-color-pop], [data-draw-more-pop]')) continue; const r = b.getBoundingClientRect(); if (!tops.some((t) => Math.abs(t - r.top) < 6)) tops.push(r.top); } toolRows = tops.length; }
  const kw = document.querySelector('[data-draw-keyword]');
  const left = document.querySelector('.draw-card .liar-left');
  const seen = (e) => { if (!e || !vis(e)) return false; const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= ih && r.right <= innerWidth + 1; };
  return {
    ih, boardH: br ? Math.round(onH(br)) : 0, boardPct: br ? Math.round((onH(br) / ih) * 100) : 0, contentPct: Math.round((Math.min(content, ih) / ih) * 100),
    chatH: cr ? Math.round(onH(cr)) : 0, chatPct: cr ? Math.round((onH(cr) / ih) * 100) : 0, lines,
    small, tight: [...new Set(tight)].slice(0, 8), side: cv ? Math.round(cv.getBoundingClientRect().width) : 0, headRows, toolRows,
    headH: head ? Math.round(head.getBoundingClientRect().height) : 0,
    kwSeen: kw ? seen(kw) : null, leftSeen: left ? seen(left) : null,
    // 판 칸 안에서 잘려 안 보이는 내용(판을 화면에 묶은 뒤 넘치면 페이지 대신 판 안이 잘린다 — 그것도 FAIL)
    clip: board ? Math.max(0, Math.round(board.scrollHeight - board.clientHeight)) : 0,
    // 판 안 덩어리가 제 칸을 넘쳐 이웃을 덮음(칸이 내용보다 작게 줄었는데 넘침이 보임 — 스크롤 칸 · 그림 겹침 빼고) · 형제 덩어리끼리 겹침
    spill: board ? (() => { const out = []; const isScroll = (e) => /(auto|scroll|hidden|clip)/.test(getComputedStyle(e).overflowY); const walk = (el, d) => { if (d > 3) return; const pcs = getComputedStyle(el); const stack = pcs.display === 'block' || (pcs.display.endsWith('flex') && pcs.flexDirection.startsWith('column')); let prev = null; for (const c of el.children) { if (!(c instanceof HTMLElement) || !vis(c)) continue; const cs0 = getComputedStyle(c); if (cs0.position === 'absolute' || cs0.position === 'fixed' || cs0.display.startsWith('inline')) continue; const r = c.getBoundingClientRect(); if (stack && prev && r.top < prev.bottom - 3 && r.left < prev.right && r.right > prev.left) out.push('겹침 ' + (c.className || c.tagName).toString().split(' ')[0] + ' ' + Math.round(prev.bottom - r.top)); if (!isScroll(c) && c.tagName !== 'svg' && c.children.length > 0 && [...c.children].some((k) => { const kc = getComputedStyle(k); return !kc.display.startsWith('inline') && kc.position !== 'absolute' && kc.position !== 'fixed'; }) && c.scrollHeight > c.clientHeight + 8 && c.clientHeight > 0) out.push('넘침 ' + (c.className || c.tagName).toString().split(' ')[0] + ' ' + (c.scrollHeight - c.clientHeight)); prev = r; walk(c, d + 1); } }; walk(board, 0); return [...new Set(out)].slice(0, 4); })() : [],
  };
})())`;

/** R134_TREE=1 — 판 안이 잘릴 때 판 칸 아래 5단까지 높이(14px 이상) */
const TREE134 = `(() => { const out = []; const walk = (el, d) => { if (d > 5) return; for (const c of el.children) { const r = c.getBoundingClientRect(); if (r.height < 14) continue; const cs = getComputedStyle(c); out.push('  '.repeat(d) + c.tagName.toLowerCase() + '.' + [...c.classList].slice(0, 3).join('.') + ' h ' + Math.round(r.height) + ' w ' + Math.round(r.width) + ' m ' + cs.marginTop + '/' + cs.marginBottom + ' g ' + cs.rowGap); walk(c, d + 1); } }; const b = document.querySelector('.mg-card, .draw-card'); out.unshift('card h ' + Math.round(b.clientHeight) + ' sh ' + b.scrollHeight); walk(b, 0); return out.join(String.fromCharCode(10)); })()`;

export async function r134Flow(ctx, part = 'all') {
  const { ROOT } = ctx;
  const site = await (await fetch(`${ctx.BASE}/api/site`)).json();
  const tag = process.env.R134_TAG ?? 'after';
  const dir = path.join(ROOT, 'tmp', 'r134');
  mkdirSync(dir, { recursive: true });
  const rows = [];
  if (part === 'all' || part === 'draw') await drawPart(ctx, site, rows);
  if (part === 'all' || part === 'mg') await mgPart(ctx, site, rows);
  if (part === 'all' || part === 'liar') await liarPart(ctx);
  // 표
  const t = ['| 화면 | 단계 | 크기 | 테마 | 남는 px | 판 % | 내용 % | 채팅 % | 채팅 줄 | 캔버스 | 머리 줄 | 도구 줄 | 40px 아래 | 8px 아래 | 판정 |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|'];
  for (const r of rows) t.push(`| ${r.label} | ${r.phase} | ${r.size} | ${r.theme} | ${r.spare} | ${r.b.boardPct} | ${r.b.contentPct} | ${r.b.chatPct} | ${r.b.lines} | ${r.b.side || '-'} | ${r.b.headRows || '-'} | ${r.b.toolRows || '-'} | ${r.b.small.length ? `${r.b.small.length} ${r.b.small.slice(0, 3).join(',')}` : 0} | ${r.b.tight.length ? `${r.b.tight.length} ${r.b.tight.slice(0, 2).join(',')}` : 0} | ${r.ok ? 'OK' : `FAIL ${r.why}`} |`);
  writeFileSync(path.join(dir, `${tag}-${part}.md`), t.join('\n') + '\n');
  writeFileSync(path.join(dir, `${tag}-${part}.json`), JSON.stringify(rows, null, 1));
  // 요약: 화면 · 단계마다 가장 빠듯한 곳
  const by = new Map();
  for (const r of rows) {
    const k = `${r.label} · ${r.phase}`;
    const cur = by.get(k);
    if (!cur || r.spare < cur.spare) by.set(k, r);
  }
  const s = ['| 화면 · 단계 | 판정 | 가장 빠듯한 곳 | 남는 px | FAIL 수 |', '|---|---|---|---|---|'];
  for (const [k, r] of by) {
    const bad = rows.filter((x) => `${x.label} · ${x.phase}` === k && !x.ok);
    s.push(`| ${k} | ${bad.length ? 'FAIL' : '통과'} | ${r.size} | ${r.spare} | ${bad.length}${bad.length ? ` (${[...new Set(bad.map((x) => x.why))].slice(0, 2).join(' / ')})` : ''} |`);
  }
  writeFileSync(path.join(dir, `${tag}-${part}-summary.md`), s.join('\n') + '\n');
  // C 표(판 · 채팅 비율 — 390×844 · 360×740 · 360×660 · 360×600 · 진행 단계)
  const c = ['| 판 | 단계 | 크기 | 판 % | 내용 % | 채팅 % | 채팅 줄 |', '|---|---|---|---|---|---|---|'];
  for (const r of rows.filter((x) => x.theme === 'pastel' && C_SIZES.includes(x.n))) c.push(`| ${r.label} | ${r.phase} | ${r.size} | ${r.b.boardPct} | ${r.b.contentPct} | ${r.b.chatPct} | ${r.b.lines} |`);
  writeFileSync(path.join(dir, `${tag}-${part}-c.md`), c.join('\n') + '\n');
  console.log(`  ★ R134 표 → tmp/r134/${tag}-${part}.md · -summary.md · -c.md (${rows.length}줄)`);
}

/** 한 상태를 크기 × 테마로 재고 판정 — cGate: C 게이트(판이 화면 절반 넘게 · 채팅 3줄 이상)를 걸지 */
// ★★★ R138 O (D-1) — 휴대폰 캐치마인드는 채팅 기록 칸이 없다(그림판 위 말풍선 두 줄 · 전체는 💬 창) → 캐치 단정은 minLines 0
async function gateState(ctx, page, rows, { label, phase, cGate = false, chatGame = false, sizes = sizesOf(), shot = null, still = null, extra = null, shotSizes: shotOnly = null, minLines = null }) {
  const { touchDevice, setTheme, sleep, snap, record } = ctx;
  const bad = [];
  const shots = !process.env.R130_NO_SHOTS;
  const shotSizes = shotOnly ?? (process.env.R134_SHOTS ?? 'm360s,m360g,m360m,m390').split(',');
  const tag = process.env.R134_TAG ?? 'after';
  for (const sz of sizes) {
    if (still && !(await still())) {
      bad.push(`${sz.w}×${sz.h} 단계가 넘어감`);
      break;
    }
    await touchDevice(page, sz.w, sz.h, !sz.pc);
    await sleep(250);
    for (const t of sz.n === 'm360s' || sz.n === 'pc600' ? ['pastel', 'night'] : ['pastel']) {
      await setTheme(page, t);
      await sleep(100);
      const m = await measure(page, '.chat-foot');
      // 닉네임 칸의 "…"은 원래 꼴(결과 그림 칸 · 순위 줄 — 10칸 닉네임은 어느 폭에서도 줄인다 · R051) — 게이트에서 빼고 표에만
      m.cut = (m.cut ?? []).filter((c) => !c.startsWith('nick ') && !c.startsWith('nick.') && !c.startsWith('mg-nick'));
      const b = JSON.parse(await page.evaluate(BOARD_JS));
      const why = [];
      if (!gateOk(m, MG_SCROLL)) why.push(`스크롤 ${spare(m)}${m.inner.length ? ` 안쪽 ${m.inner.join(',')}` : ''}${(m.m135 ?? []).length ? ` M ${m.m135.slice(0, 3).join(' | ')}` : ''}${(m.cut ?? []).length ? ` 말줄임 ${m.cut.join(',')}` : ''}`);
      if (!sz.pc) {
        if (b.clip > 1) why.push(`판 안 잘림 ${b.clip}`);
        if (b.spill.length) why.push(`판 안 ${b.spill.join(',')}`);
        if (b.small.length) why.push(`40px 아래 ${b.small.length}(${b.small.slice(0, 3).join(',')})`);
        if (b.tight.length) why.push(`8px 아래 ${b.tight.length}(${b.tight.slice(0, 2).join(',')})`);
        if (cGate && !chatGame && b.boardPct <= 50) why.push(`판 ${b.boardPct}%`);
        if (cGate && !chatGame && b.chatPct > b.boardPct) why.push(`채팅 ${b.chatPct}% > 판`);
        if (b.lines < (minLines ?? (sz.h <= 600 ? 2 : 3))) why.push(`채팅 ${b.lines}줄`);
      }
      if (extra) {
        const e = await extra(sz, b);
        if (e) why.push(e);
      }
      if (process.env.R134_TREE && t === 'pastel' && (b.clip > 1 || b.spill.length)) console.log(`  · 나무 ${label} ${phase} ${sz.w}×${sz.h} 잘림 ${b.clip}
${await page.evaluate(TREE134)}`);
      const ok = why.length === 0;
      rows.push({ label, phase, size: `${sz.w}×${sz.h}`, n: sz.n, theme: t, spare: spare(m), b, ok, why: why.join(' / ') });
      if (!ok) bad.push(`${sz.w}×${sz.h} ${t}: ${why.join(' / ')}`);
    }
    if (shot && shots && !sz.pc && shotSizes.includes(sz.n)) {
      await setTheme(page, 'pastel');
      await sleep(80);
      await snap(page, `r134-${shot}-${tag}-${sz.w}x${sz.h}`);
    }
  }
  record(`★★ R134 ${label} · ${phase} (크기 ${sizes.length})`, bad.length === 0, bad.slice(0, 5).join(' // '));
  return bad;
}

async function botLogin(BASE, loginId, nickname) {
  let res = await fetch(`${BASE}/api/auth/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId, password: 'uic1234', nickname }) });
  if (res.status !== 200) res = await fetch(`${BASE}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId, password: 'uic1234' }) });
  const cookie = (res.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).find((c) => /^qw_session[^=]*=/.test(c)) ?? '';
  return { cookie };
}

async function bots(ctx, n, tagName) {
  const { BASE, sleep, ACCOUNT_PREFIX } = ctx;
  const { io: ioc } = await import('socket.io-client');
  const short = String(ACCOUNT_PREFIX).slice(-4);
  const out = [];
  for (let i = 0; i < n; i += 1) {
    const b = await botLogin(BASE, `${ACCOUNT_PREFIX}_${tagName}${i}`.toLowerCase(), `${tagName}${i}${short}`);
    const s = ioc(BASE, { transports: ['websocket'], extraHeaders: { cookie: b.cookie }, reconnection: false });
    await new Promise((r, j) => {
      s.once('connect', r);
      setTimeout(() => j(new Error('봇 연결 8초')), 8000);
    });
    await sleep(500);
    out.push(s);
  }
  return out;
}

/** 채팅 칸을 짧은 말로 채운다(보이는 줄 수를 재려고) */
async function fillChat(ctx, socks, n = 12) {
  for (let i = 0; i < n; i += 1) {
    socks[i % socks.length].emit('chat.send', { text: `채팅 ${i + 1}`, epoch: null });
    await ctx.sleep(120);
  }
  await ctx.sleep(400);
}

// ─────────────────────────────────────────────────────────────────────────────
// B · C — 미니게임 25가지 × 단계(안내 rules · 진행 play · 답 공개 roundResult · 순위 final)
async function mgPart(ctx, site, rows) {
  const { browser, BASE, sleep, record, signUp, newPage, touchDevice } = ctx;
  const sharedMod = await import('../shared/dist/index.js');
  const only = process.env.R134_KEYS ? process.env.R134_KEYS.split(',') : null;
  const keys = sharedMod.MINIGAMES.map((m) => m.key).filter((k) => sharedMod.minigameSelectable(k) && !(site.hidden?.minigames ?? []).includes(k)).filter((k) => !only || only.includes(k));
  const phases = (process.env.R134_PHASES ?? 'rules,play,roundResult,final').split(',');
  const H = await newPage(browser, 'r134mg', true);
  await touchDevice(H, 1280, 720, false);
  await signUp(H, 'r134m', `판${String(ctx.ACCOUNT_PREFIX).slice(-4)}`);
  const [M, ...guests] = await bots(ctx, 3, 'r134g');
  const room = await new Promise((r, j) => {
    M.once('room.state', (st) => r(st.room));
    M.emit('room.create', { title: '미니게임 판 검사 방', kind: 'quiz', maxPlayers: 8 });
    setTimeout(() => j(new Error('미니게임 방 8초')), 8000);
  });
  for (const g of guests) {
    g.emit('room.join', { roomId: room.code });
    await sleep(400);
  }
  await H.goto(`${BASE}/r/${room.code}`);
  await H.waitFor("document.querySelector('.stage') !== null", 10000);
  await sleep(800);
  await fillChat(ctx, [M, ...guests]);
  const phaseNow = () => H.evaluate("document.querySelector('.mg-card')?.dataset.phase ?? ''");
  for (const key of keys) {
    const name = sharedMod.minigameInfo(key).name;
    M.emit('minigame.practice', { key });
    const on = await H.waitFor("document.querySelector('.mg-card') !== null", 8000);
    if (!on) {
      record(`★★ R134 미니게임 ${name}(${key}) 연습 열기`, false, '안 뜸');
      continue;
    }
    const seen = new Set();
    for (let guard = 0; guard < 12; guard += 1) {
      const ph = await phaseNow();
      if (!ph) break;
      if (phases.includes(ph) && !seen.has(ph)) {
        seen.add(ph);
        await sleep(ph === 'play' ? 1200 : 700); // 그림 · 사진이 그려질 틈
        await gateState(ctx, H, rows, {
          label: `미니게임 ${name}(${key})`,
          phase: ph,
          cGate: ph === 'play',
          chatGame: CHAT_GAMES.has(key),
          // ★ 진행 단계는 크기 13 전부 · 안내 · 답 공개 · 순위는 휴대폰 크기 전부 + PC 둘(1280×720 · 1280×600) — 한 판 5분 → 2분(25가지 · 단계 넷)
          sizes: ph === 'play' ? sizesOf() : sizesOf().filter((z) => !z.pc || z.n === 'pc' || z.n === 'pc600'),
          shot: ph === 'play' ? `mg-${key}-play` : `mg-${key}-${ph}`,
          shotSizes: ph === 'play' ? ['m360s', 'm390'] : ['m360s'],
          still: async () => (await phaseNow()) === ph,
        });
      }
      // 다음 단계로
      M.emit('minigame.testStep', {});
      await H.waitFor(`(document.querySelector('.mg-card')?.dataset.phase ?? '') !== ${JSON.stringify(ph)}`, 8000);
      await sleep(300);
    }
    for (const p of phases) if (!seen.has(p)) record(`★★ R134 미니게임 ${name}(${key}) · ${p} 단계 못 봄`, false, `본 단계 ${[...seen].join(',')}`);
    await H.waitFor("document.querySelector('.mg-card') === null", 15000);
    await sleep(600);
  }
  for (const s of [M, ...guests]) s.close();
  H.close();
}

// ─────────────────────────────────────────────────────────────────────────────
// A — 캐치마인드: 그리는 사람(처음 · 힌트 셋 공개) · 맞히는 사람(그리는 중 · 맞힘) · 정답 공개(두 사람) + 한 획의 자리
async function drawPart(ctx, site, rows) {
  const { browser, BASE, sleep, record, signUp, newPage, touchDevice, realType, ACCOUNT_PREFIX } = ctx;
  const short = String(ACCOUNT_PREFIX).slice(-4);
  const H = await newPage(browser, 'r134dh', true);
  const G = await newPage(browser, 'r134dg', true);
  await touchDevice(H, 1280, 720, false);
  await touchDevice(G, 1280, 720, false);
  await signUp(H, 'r134dh', `그림${short}`);
  await signUp(G, 'r134dg', `맞힘${short}`);
  const guests = await bots(ctx, 2, 'r134d');
  // H 가 캐치마인드 방을 만든다(화면에서)
  await H.goto(`${BASE}/`);
  await H.waitFor("document.querySelector('[data-gb-make]') !== null || document.querySelector('[data-gb-together]') !== null", 10000);
  await H.evaluate("document.querySelector('[data-gb-make]')?.click()");
  await H.waitFor("document.querySelector('[data-gb-title]') !== null", 5000);
  await H.evaluate(`document.querySelector('[data-gb-create] [data-kind="draw"]')?.click()`);
  await sleep(200);
  await realType(H, '[data-gb-title]', '캐치마인드 판 검사');
  await H.evaluate("document.querySelector('.modal .gb-wide')?.click()");
  await H.waitFor("location.pathname.startsWith('/r/') && document.querySelector('.stage') !== null", 10000);
  const code = await H.evaluate("location.pathname.split('/')[2]");
  await G.goto(`${BASE}/r/${code}`);
  await G.waitFor("document.querySelector('.stage') !== null", 10000);
  for (const s of guests) {
    s.emit('room.join', { roomId: code });
    await sleep(400);
  }
  await sleep(600);
  await H.evaluate("document.querySelector('[data-start-btn]')?.click()");
  const ok = await H.waitFor("document.querySelector('.room')?.dataset.state === 'DRAW' && document.querySelector('[data-draw-canvas]') !== null", 15000);
  if (!ok) {
    record('★★ R134 캐치마인드 판 열기', false, await H.evaluate("document.querySelector('.room')?.dataset.state ?? '-'"));
    return;
  }
  await sleep(800);
  const amDrawer = await H.evaluate("document.querySelector('[data-draw-tools]') !== null");
  if (!amDrawer) record('★★ R134 캐치마인드 — 방장이 첫 그리는 사람이 아님', false, '검사 전제가 다름');
  await fillChat(ctx, guests);
  const phaseOf = (P) => P.evaluate("document.querySelector('.draw-card')?.dataset.drawPhase ?? ''");
  const drawing = async () => (await phaseOf(H)) === 'draw';
  const kwCheck = async (sz, b) => (b.kwSeen === false ? '제시어 안 보임' : b.leftSeen === false ? '남은 시간 안 보임' : null);
  // ① 그리는 사람 · 처음(다른 제시어 단추가 있는 10초 — 낮은 휴대폰만)
  const low = sizesOf().filter((z) => !z.pc && z.h <= 700);
  await gateState(ctx, H, rows, { minLines: 0, label: '캐치마인드 그리는 사람', phase: '처음(다른 제시어)', sizes: low, still: drawing, extra: kwCheck, shot: 'draw-drawer-first' });
  // ② 한 획의 자리(A-2): 그리는 사람 360×600(작은 캔버스) · 맞히는 사람 430×932(큰 캔버스) — 같은 논리 자리 · 같은 굵기 비율
  await strokeCheck(ctx, H, G);
  // ③ 힌트 셋 공개 → 그리는 사람 · 맞히는 사람
  for (const k of ['initial', 'topic', 'length']) await H.evaluate(`document.querySelector('[data-draw-hint-btn="${k}"]')?.click()`);
  await H.evaluate("document.querySelector('[data-draw-more-btn]')?.click()");
  await sleep(200);
  for (const k of ['initial', 'topic', 'length']) await H.evaluate(`document.querySelector('[data-draw-hint-btn="${k}"]:not(:disabled)')?.click()`);
  // [⋯] 칸을 닫는다(다시 누름)
  if (await H.evaluate("document.querySelector('[data-draw-more-pop]') !== null")) await H.evaluate("document.querySelector('[data-draw-more-btn]')?.click()");
  await sleep(600);
  await gateState(ctx, H, rows, { minLines: 0, label: '캐치마인드 그리는 사람', phase: '그리는 중(힌트 셋)', still: drawing, extra: kwCheck, shot: 'draw-drawer' });
  await gateState(ctx, G, rows, { minLines: 0, label: '캐치마인드 맞히는 사람', phase: '그리는 중(힌트 셋)', still: drawing, extra: async (sz, b) => (b.leftSeen === false ? '남은 시간 안 보임' : null), shot: 'draw-guesser' });
  // ④ 맞힌 뒤(맞히는 사람)
  const kw = await H.evaluate("document.querySelector('[data-draw-keyword]')?.innerText ?? ''");
  if (kw) {
    await touchDevice(G, 1280, 720, false);
    await sleep(300);
    await realType(G, '.chat-foot input', kw);
    await G.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
    await G.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
    await G.waitFor("document.querySelector('.draw-mine-ok') !== null || document.querySelector('.draw-card')?.dataset.drawPhase === 'reveal'", 5000);
    await G.evaluate('document.activeElement?.blur?.()');
    await sleep(400);
    if ((await phaseOf(G)) === 'draw') await gateState(ctx, G, rows, { minLines: 0, label: '캐치마인드 맞히는 사람', phase: '맞힘', still: drawing, shot: 'draw-solved' });
  }
  // ⑤ 정답 공개(출제자 포기 → 공개 · DRAW_REVEAL_MS 동안)
  if ((await phaseOf(H)) === 'draw') {
    await H.evaluate("(document.querySelector('[data-draw-giveup-btn]') ?? (document.querySelector('[data-draw-more-btn]')?.click(), null))");
    await sleep(200);
    await H.evaluate("document.querySelector('[data-draw-giveup-btn]')?.click()");
    await sleep(300);
    await H.evaluate("[...document.querySelectorAll('.confirm-modal button')].find((b) => b.innerText.trim() === '포기')?.click()");
  }
  const rv = await H.waitFor("document.querySelector('.draw-card')?.dataset.drawPhase === 'reveal'", 10000);
  if (!rv) record('★★ R134 캐치마인드 정답 공개 열기', false, await phaseOf(H));
  else {
    const revealing = async () => (await phaseOf(H)) === 'reveal';
    await gateState(ctx, H, rows, { minLines: 0, label: '캐치마인드 그리는 사람', phase: '정답 공개', still: revealing, shot: 'draw-reveal' });
    await gateState(ctx, G, rows, { minLines: 0, label: '캐치마인드 맞히는 사람', phase: '정답 공개', still: revealing, shot: 'draw-reveal-g' });
  }
  // ⑥ 다음 판(다른 사람이 그림) — 방장 H 는 맞히는 사람
  const next = await H.waitFor("document.querySelector('.draw-card')?.dataset.drawPhase === 'draw'", 100000);
  if (next) {
    await sleep(600);
    const nowDrawer = await H.evaluate("document.querySelector('[data-draw-tools]') !== null");
    if (!nowDrawer) await gateState(ctx, H, rows, { minLines: 0, label: '캐치마인드 맞히는 사람', phase: '다음 판(봇이 그림)', still: drawing, sizes: sizesOf().filter((z) => !z.pc), shot: 'draw-next' });
  }
  for (const s of guests) s.close();
  H.close();
  G.close();
}

/** A-2 — 그리는 사람이 작은 캔버스에 한 획 → 큰 캔버스(맞히는 사람)에서 같은 비율 자리에 · 크기를 바꿔도 남는다 */
async function strokeCheck(ctx, H, G) {
  const { touchDevice, sleep, record } = ctx;
  await touchDevice(H, 360, 600, true);
  await touchDevice(G, 430, 932, true);
  await sleep(500);
  // 그림이 안 보이면 재지 않는다
  const rH = JSON.parse(await H.evaluate("JSON.stringify((() => { const c = document.querySelector('[data-draw-canvas]'); if (!c) return null; const r = c.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })())"));
  if (!rH) {
    record('★★ R134 A-2 한 획의 자리', false, '캔버스 없음');
    return;
  }
  // 논리 자리 (300,300) → (700,600) 한 획(터치)
  const P = (lx, ly) => ({ x: rH.x + (lx / 1000) * rH.w, y: rH.y + (ly / 1000) * rH.h });
  const pts = [];
  for (let i = 0; i <= 12; i += 1) pts.push(P(300 + (400 * i) / 12, 300 + (300 * i) / 12));
  await H.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pts[0].x, y: pts[0].y }] });
  for (const p of pts.slice(1)) {
    await H.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: p.x, y: p.y }] });
    await sleep(25);
  }
  await H.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await sleep(1200);
  // 화면 캔버스에서 획 가운데(논리 500,450)와 획 밖(논리 300,700)의 색 — 두 화면이 같은 비율 자리에 같은 결과인가
  const PIX = `JSON.stringify((() => { const c = document.querySelector('[data-draw-canvas]'); const g = c.getContext('2d'); const at = (lx, ly) => { const d = g.getImageData(Math.round((lx / 1000) * c.width), Math.round((ly / 1000) * c.height), 1, 1).data; return d[0] + d[1] + d[2]; };
    // 굵기: 획에 수직으로 지나며 어두운 칸 수 / 캔버스 폭(비율)
    let dark = 0; for (let i = -40; i <= 40; i += 1) { const lx = 500 - i * 0.6, ly = 450 + i * 0.8; if (at(lx, ly) < 600) dark += 1; }
    return { side: c.getBoundingClientRect().width, on: at(500, 450), off: at(300, 700), darkRatio: dark, hash: window.__drawGridHash ? window.__drawGridHash() : '' }; })())`;
  const a = JSON.parse(await H.evaluate(PIX));
  const b = JSON.parse(await G.evaluate(PIX));
  const okPos = a.on < 600 && b.on < 600 && a.off > 700 && b.off > 700;
  const okHash = a.hash && a.hash === b.hash;
  // 굵기: 논리 격자는 같고(격자 해시) 화면 굵기 비율은 그리기 바림(안티에일리어싱 · 약 2px)만큼 차이를 허락한다 — 작은 캔버스 2px = 논리 2000/변
  const tol = Math.ceil(2000 / Math.min(a.side, b.side)) + 1;
  const okWidth = Math.abs(a.darkRatio - b.darkRatio) <= tol;
  record('★★ R134 A-2 한 획 — 작은 캔버스(그리는 사람 360×600) ↔ 큰 캔버스(430×932) 같은 자리 · 같은 굵기 비율 · 같은 격자', okPos && okHash && okWidth, `변 ${Math.round(a.side)} ↔ ${Math.round(b.side)} · 획 위 ${a.on}/${b.on} · 획 밖 ${a.off}/${b.off} · 굵기 칸 ${a.darkRatio}/${b.darkRatio} · 격자 ${a.hash} / ${b.hash}`);
  // 크기 바뀜(돌림 · 주소창 접힘): 360×600 → 360×740 → 600×360(가로) → 360×640 — 그린 것이 남는다
  for (const [w, h] of [[360, 740], [640, 360], [360, 640]]) {
    await touchDevice(H, w, h, true);
    await touchDevice(G, h, w, true);
    await sleep(500);
    const a2 = JSON.parse(await H.evaluate(PIX));
    const b2 = JSON.parse(await G.evaluate(PIX));
    record(`★★ R134 A-2 크기 바뀜 ${w}×${h} ↔ ${h}×${w} — 그린 것이 남는다`, a2.on < 600 && b2.on < 600 && a2.hash === a.hash && b2.hash === a.hash, `변 ${Math.round(a2.side)} ↔ ${Math.round(b2.side)} · 획 위 ${a2.on}/${b2.on} · 격자 ${a2.hash}`);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// D-5 — 라이어 투표 · 최종 투표 화면(R135 L-5 부품의 검사): ✓ 자리가 늘 잡혀 있어 고르기 전후로 단추 경계가 안 움직이는가 · 10칸 닉네임이 단추 밖으로 안 나가는가
export async function liarPart(ctx) {
  const { browser, BASE, sleep, record, signUp, newPage, touchDevice, realType, realClick, withPg, ACCOUNT_PREFIX } = ctx;
  const { io: ioc } = await import('socket.io-client');
  const short = String(ACCOUNT_PREFIX).slice(-4);
  const H = await newPage(browser, 'r134liar', true);
  await touchDevice(H, 1280, 720, false);
  await signUp(H, 'r134lh', `라이어${short}`);
  // 봇 셋 — 닉네임 폭 10칸(한글 6 + 영숫자 5 · NICKNAME_MAX_UNITS)
  const bots = [];
  for (let i = 0; i < 3; i += 1) {
    const login = `${ACCOUNT_PREFIX}_r134l${i}`.toLowerCase();
    const b = await botLogin(BASE, login, `긴닉네임검사${short}${i}`);
    const s = ioc(BASE, { transports: ['websocket'], extraHeaders: { cookie: b.cookie }, reconnection: false });
    await new Promise((r, j) => {
      s.once('connect', r);
      setTimeout(() => j(new Error('봇 연결 8초')), 8000);
    });
    bots.push({ s, login });
  }
  const ids = await withPg(async (c) => new Map((await c.query('SELECT login_id, id::text FROM accounts WHERE login_id = ANY($1)', [bots.map((b) => b.login)])).rows.map((r) => [r.login_id, r.id])));
  const target = ids.get(bots[0].login);
  const done = new Set();
  const voteNow = [];
  for (const [i, b] of bots.entries()) {
    const me = ids.get(b.login);
    b.s.on('liar.state', (p) => {
      const v = p.liar;
      if (!v) return;
      const k = `${i}:${v.round}:${v.phase}:${v.phaseStartedAt}:${v.turn}`;
      if (done.has(k)) return;
      done.add(k);
      if ((v.phase === 'describe' || v.phase === 'defense') && v.turn === me) setTimeout(() => b.s.emit('liar.say', { text: '설명 한 줄' }), 200);
      else if (v.phase === 'discuss') setTimeout(() => b.s.emit('liar.discussEnd', { on: true }), 200);
      // 투표는 H 가 다 잰 뒤에 한꺼번에(모두 고르면 바로 집계 — 먼저 내면 H 의 한 표로 단계가 끝나 버린다)
      else if (v.phase === 'vote' || v.phase === 'revote') voteNow.push(() => b.s.emit('liar.vote', { target: me === target ? ids.get(bots[1].login) : target }));
    });
  }
  // H 가 라이어 방을 만든다(화면에서)
  await H.goto(`${BASE}/`);
  await H.waitFor("document.querySelector('[data-gb-make]') !== null", 10000);
  await H.evaluate("document.querySelector('[data-gb-make]')?.click()");
  await H.waitFor("document.querySelector('[data-gb-title]') !== null", 5000);
  await H.evaluate(`document.querySelector('[data-gb-create] [data-kind="liar"]')?.click()`);
  await sleep(200);
  await realType(H, '[data-gb-title]', '라이어 투표 검사');
  await H.evaluate("document.querySelector('.modal .gb-wide')?.click()");
  await H.waitFor("location.pathname.startsWith('/r/') && document.querySelector('.stage') !== null", 10000);
  const code = await H.evaluate("location.pathname.split('/')[2]");
  for (const b of bots) {
    b.s.emit('room.join', { roomId: code });
    await sleep(400);
  }
  await sleep(500);
  await H.evaluate("document.querySelector('[data-start-btn]')?.click()");
  const phase = () => H.evaluate("document.querySelector('[data-liar-phase]')?.dataset.liarPhase ?? ''");
  // H 차례면 설명 · 토론은 끝 누름
  const t0 = Date.now();
  while (Date.now() - t0 < 120000) {
    const ph = await phase();
    if (ph === 'vote') break;
    if (await H.evaluate("document.querySelector('[data-liar-say-input]') !== null")) {
      await realType(H, '[data-liar-say-input]', '제 설명');
      await H.evaluate("document.querySelector('[data-liar-say-form] button[type=submit]')?.click()");
    }
    if (ph === 'discuss') await H.evaluate("document.querySelector('[data-liar-discuss-end]:not(.picked)')?.click()");
    await sleep(500);
  }
  const RECTS = (sel) =>
    `JSON.stringify([...document.querySelectorAll(${JSON.stringify(sel)})].map((b) => { const r = b.getBoundingClientRect(); const c = b.querySelector('.vote-check'); const box = b.parentElement.getBoundingClientRect(); const nm = b.querySelector('span'); return { x: Math.round(r.left * 2) / 2, y: Math.round(r.top * 2) / 2, w: Math.round(r.width * 2) / 2, h: Math.round(r.height * 2) / 2, check: c ? getComputedStyle(c).visibility !== 'hidden' && getComputedStyle(c).display !== 'none' && getComputedStyle(c).opacity !== '0' : false, inBox: r.left >= box.left - 0.5 && r.right <= box.right + 0.5, nameOver: nm ? nm.scrollWidth > nm.clientWidth + 1 && getComputedStyle(nm).textOverflow !== 'ellipsis' : false }; }))`;
  const same = (a, b) => a.length === b.length && a.every((x, i) => x.x === b[i].x && x.y === b[i].y && x.w === b[i].w && x.h === b[i].h);
  const sizes = [
    { w: 360, h: 600, m: true },
    { w: 390, h: 844, m: true },
    { w: 1280, h: 720, m: false },
  ];
  if ((await phase()) !== 'vote') record('★★ R134 D-5 라이어 — 투표 단계까지 판 돌리기', false, `단계 ${await phase()}`);
  else {
    const bad = [];
    for (const [i, z] of sizes.entries()) {
      await touchDevice(H, z.w, z.h, z.m);
      await sleep(300);
      const a = JSON.parse(await H.evaluate(RECTS('[data-liar-target]')));
      // 고르기(처음 · 바꾸기) — 고른 뒤 ✓ 가 보여도 단추 자리 · 크기는 그대로
      const pick = i % 2 === 0 ? target : ids.get(bots[1].login);
      await realClick(H, `[data-liar-target="${pick}"]`);
      await H.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 2, y: 2 });
      await sleep(500);
      const b2 = JSON.parse(await H.evaluate(RECTS('[data-liar-target]')));
      if (!a.length) bad.push(`${z.w}×${z.h} 투표 단추 없음`);
      if (!same(a, b2)) bad.push(`${z.w}×${z.h} 고른 뒤 단추가 움직임 ${JSON.stringify(a.map((x) => [x.x, x.w]))} → ${JSON.stringify(b2.map((x) => [x.x, x.w]))}`);
      if (b2.some((x) => !x.inBox)) bad.push(`${z.w}×${z.h} 단추가 칸 밖`);
      if (b2.some((x) => x.nameOver)) bad.push(`${z.w}×${z.h} 긴 닉네임이 단추를 넘침`);
      if (!b2.some((x) => x.check)) bad.push(`${z.w}×${z.h} 고른 단추의 ✓ 안 보임`);
    }
    // 마지막엔 표적(봇0)을 고르고 봇들도 낸다 → 변론 → 최종 투표
    await touchDevice(H, 1280, 720, false);
    await sleep(300);
    await realClick(H, `[data-liar-target="${target}"]`);
    for (const f of voteNow.splice(0)) f();
    record('★★ R134 D-5 라이어 투표 — ✓ 가 나와도 단추 자리 · 크기 그대로 · 10칸 닉네임이 단추 안(360×600 · 390×844 · 1280×720)', bad.length === 0, bad.slice(0, 4).join(' / '));
    const fin = await H.waitFor("document.querySelector('[data-liar-final]') !== null", 60000);
    if (!fin) record('★★ R134 D-5 라이어 — 최종 투표 단계까지', false, `단계 ${await phase()}`);
    else {
      const badF = [];
      for (const z of sizes) {
        await touchDevice(H, z.w, z.h, z.m);
        await sleep(300);
        const a = JSON.parse(await H.evaluate(RECTS('[data-liar-yes], [data-liar-no]')));
        await realClick(H, '[data-liar-yes]');
        await H.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 2, y: 2 });
        await sleep(400);
        const b2 = JSON.parse(await H.evaluate(RECTS('[data-liar-yes], [data-liar-no]')));
        await realClick(H, '[data-liar-no]');
        await H.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 2, y: 2 });
        await sleep(400);
        const c2 = JSON.parse(await H.evaluate(RECTS('[data-liar-yes], [data-liar-no]')));
        if (a.length !== 2) badF.push(`${z.w}×${z.h} 단추 ${a.length}`);
        if (!same(a, b2) || !same(a, c2)) badF.push(`${z.w}×${z.h} 고른 뒤 움직임(x y w h) ${JSON.stringify(a.map((x) => [x.x, x.y, x.w, x.h]))} → ${JSON.stringify(b2.map((x) => [x.x, x.y, x.w, x.h]))} → ${JSON.stringify(c2.map((x) => [x.x, x.y, x.w, x.h]))}`);
        if (a.length === 2 && a[0].h !== a[1].h) badF.push(`${z.w}×${z.h} 두 단추 높이 다름 ${a[0].h}/${a[1].h}`);
      }
      record('★★ R134 D-5 라이어 최종 투표 — [죽인다] [살린다] ✓ 가 오가도 자리 · 크기 그대로 · 같은 높이(360×600 · 390×844 · 1280×720)', badF.length === 0, badF.slice(0, 4).join(' / '));
      if (process.env.SHOT_DIR) {
        await touchDevice(H, 360, 640, true);
        await sleep(300);
        await ctx.snap(H, 'r134-liar-final-360x640');
      }
    }
  }
  for (const b of bots) b.s.close();
  H.close();
}
