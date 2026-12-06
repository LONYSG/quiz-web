// =============================================================================
// ★★★ R140 — R139 가 찾았지만 못 고친 것 · 못 잰 것(`ui-check --r140=a,b,…`)
//   서버(ui-check.mjs 가 --r140 일 때 넣는다): GONGBANG=1 SOLO=1 BELT=1 MINIGAME_TEST_STEP=1 (+ R140_ENV='{"K":"V"}' 로 더)
//   R140_TAG=before|after(기본 after) · 사진 docs/design/r140/(SHOT_DIR) · 표 tmp/r140/<tag>-<part>.md
//   부분: a 미니게임 판 카드 맞춤(PC) 전수 · probe(카드 안 덩어리 높이) · b · c · e1 · e2 · f 는 ui-check-r140-parts.mjs
// =============================================================================
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { GATE_SIZES, SCROLL_JS } from './ui-check-r139.mjs';

export const TAG = () => process.env.R140_TAG ?? 'after';

export function table(ROOT, part, rows) {
  const dir = path.join(ROOT, 'tmp', 'r140');
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, `${TAG()}-${part}.md`), rows.join('\n') + '\n');
}
export function dump(ROOT, name, obj) {
  const dir = path.join(ROOT, 'tmp', 'r140');
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, `${TAG()}-${name}.json`), JSON.stringify(obj, null, 1));
}

const SZ = Object.fromEntries(GATE_SIZES.map((s) => [s.n, s]));

/** PC 맞춤 값 · 판 카드 · 채팅 · 넘침(판 칸 · 누르는 것이 카드 밖 · 카드가 화면 밖 · 화면 스크롤) */
export const MG_FIT_JS = `JSON.stringify((() => {
  const room = document.querySelector('.room');
  const card = document.querySelector('.mg-card');
  const R = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width) }; };
  const c = card?.getBoundingClientRect();
  const out = [];
  if (c) {
    // 누르는 것 + 판 칸(빙고 · 카드 칸) — 보이는 것만
    for (const b of card.querySelectorAll('button, input, .bj-hand, .order-card')) {
      if (!b.getClientRects().length || getComputedStyle(b).visibility === 'hidden') continue;
      const r = b.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      // 카드 안 스크롤 칸(칸 안 스크롤 — docs/27 §1)이 가린 것은 카드 밖이 아니다
      let sc = b.parentElement, inScroller = false;
      while (sc && sc !== card) { const oy = getComputedStyle(sc).overflowY; if ((oy === 'auto' || oy === 'scroll') && sc.scrollHeight > sc.clientHeight + 1) { inScroller = true; break; } sc = sc.parentElement; }
      if (inScroller) continue;
      const over = Math.max(r.bottom - c.bottom, c.top - r.top, r.right - c.right, c.left - r.left);
      if (over > 1) out.push({ t: (b.innerText || b.getAttribute('aria-label') || b.className || '').trim().replace(/\\s+/g, ' ').slice(0, 14), over: Math.round(over) });
    }
  }
  const se = document.scrollingElement;
  const chatLog = document.querySelector('.center > .chat-card .chat-log, .center > .chat-card .messages, .center > .chat-card ol, .center > .chat-card ul');
  const main = document.querySelector('.center-main');
  return {
    phase: card?.dataset.phase ?? '',
    fit: room ? { cut: room.dataset.fitCut, lines: room.dataset.fitLines, over: room.dataset.fitOver, tight: room.classList.contains('fit-tight') } : null,
    card: R(card), cardScroll: card ? card.scrollHeight - card.clientHeight : null,
    main: R(main), mainKids: main ? [...main.children].map((k) => [k.className.split(' ').slice(0, 2).join('.'), Math.round(k.getBoundingClientRect().height), k.scrollHeight]) : [],
    center: R(document.querySelector('.center')), chat: R(document.querySelector('.center > .chat-card')), chatLog: R(chatLog),
    outside: out,
    cardOffScreen: c ? Math.round(Math.max(0, c.bottom - innerHeight, -c.top)) : 0,
    scroll: { sh: se.scrollHeight, ih: innerHeight, ok: se.scrollHeight <= innerHeight + 1 && se.scrollWidth <= innerWidth + 1 },
  };
})())`;

/** 미니게임 하나를 퀴즈 판 사이로 여는 도구(방장 봇 M · 손님 봇 G1 · 사람 화면 H = 손님) — R139 1-E 길 그대로 */
export async function mgHarness(ctx, tag = 'r140a') {
  const { BASE, sleep, newPage, signUp, touchDevice } = ctx;
  const { io: ioc } = await import('socket.io-client');
  const short = String(ctx.ACCOUNT_PREFIX).slice(-4);
  const bot = async (i) => {
    const loginId = `${ctx.ACCOUNT_PREFIX}_${tag}${i}`.toLowerCase();
    let res = await fetch(`${BASE}/api/auth/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId, password: 'uic1234', nickname: `판${tag.slice(-1)}${i}${short}` }) /* ★ R141 — 같은 실행의 다른 부분(a · f) 봇 닉네임이 겹쳐 가입이 안 되고 방 만들기를 끝없이 기다렸다 */ });
    if (res.status !== 200) res = await fetch(`${BASE}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId, password: 'uic1234' }) });
    const cookie = (res.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).find((c) => /^qw_session[^=]*=/.test(c)) ?? '';
    const so = ioc(BASE, { transports: ['websocket'], extraHeaders: { cookie }, reconnection: false });
    await new Promise((r) => so.once('connect', r));
    so.on('room.state', (st) => (so.snap = st));
    so.on('question.started', (q) => (so.epoch = q.epoch));
    so.on('game.result', () => (so.result = true));
    so.on('minigame.state', (v) => (so.mg = v));
    await sleep(300);
    return so;
  };
  const M = await bot(0);
  const G1 = await bot(1);
  const room = await new Promise((r) => { M.once('room.state', (st) => r(st.room)); M.emit('room.create', { title: 'R140 미니게임', kind: 'quiz', maxPlayers: 8 }); });
  G1.emit('room.join', { roomId: room.code });
  const H = await newPage(ctx.browser, tag, true);
  await touchDevice(H, 1280, 720, false);
  await signUp(H, tag, `맞춤${short}`);
  await H.goto(`${BASE}/r/${room.code}`);
  await H.waitFor("document.querySelector('.stage') !== null", 10000);
  await sleep(800);
  const toLobby = async () => {
    M.emit('host.forceEnd', {});
    await sleep(600);
    M.emit('game.toLobby', {});
    await sleep(900);
  };
  const open = async (key) => {
    M.emit('lobby.updateSettings', { mode: 'quiz', minigameOnly: false, questionCount: 5, minigames: true, minigameKeys: [key] });
    await sleep(400);
    M.result = false;
    M.epoch = null;
    M.emit('game.start', {});
    const skipped = new Set();
    const until = Date.now() + 60000;
    while (Date.now() < until) {
      if (await H.evaluate("document.querySelector('.mg-card') !== null")) return true;
      if (M.result) return false;
      if (M.epoch !== null && !skipped.has(M.epoch)) { skipped.add(M.epoch); M.emit('host.forceSkip', { epoch: M.epoch }); }
      await sleep(150);
    }
    return false;
  };
  const phaseNow = () => H.evaluate("document.querySelector('.mg-card')?.dataset.phase ?? ''");
  const step = async (ph) => {
    M.emit('minigame.testStep', {});
    await H.waitFor(`(document.querySelector('.mg-card')?.dataset.phase ?? '') !== ${JSON.stringify(ph)}`, 8000);
    await sleep(250);
  };
  const close = () => { for (const so of [M, G1]) so.close(); H.close(); };
  return { M, G1, H, room, open, toLobby, phaseNow, step, close };
}

/** 판(play)에서 "가장 긴 상태"를 만든다 — 블랙잭 패 늘리기 · 글 칸 채우기 */
async function longest(ctx, h, key) {
  const { sleep, realClick } = ctx;
  const { H } = h;
  if (key === 'blackjack') {
    // 사람이 [한 장 더]를 누를 수 있는 만큼(터지면 멈춤) — 패 장수는 우연
    for (let i = 0; i < 4; i += 1) {
      const can = await H.evaluate("(() => { const b = [...document.querySelectorAll('.mg-card button')].find((x) => /한 장 더/.test(x.innerText)); return !!b && !b.disabled; })()");
      if (!can) break;
      await H.evaluate("[...document.querySelectorAll('.mg-card button')].find((x) => /한 장 더/.test(x.innerText)).click()");
      await sleep(500);
    }
  }
  void realClick;
}

// ─────────────────────────────────────────────────────────────────────────────
// A — 미니게임 판 카드 맞춤(PC) 전수: 20종(R141 — 숨긴 다섯 지움) × 설명 · 판(가장 긴) · 판 결과 · 최종 × 크기
// ─────────────────────────────────────────────────────────────────────────────
async function partA(ctx) {
  const { ROOT, sleep, record, touchDevice, snap } = ctx;
  const sh = await import('../shared/dist/index.js');
  const only = process.env.R140_KEYS ? process.env.R140_KEYS.split(',') : null;
  const keys = sh.MINIGAMES.map((m) => m.key).filter((k) => sh.minigameSelectable(k)).filter((k) => !only || only.includes(k));
  const sizes = (process.env.R140_SIZES ?? 'pc,lap').split(',');
  const snapKeys = (process.env.R140_SNAP ?? 'blackjack,angle,order').split(',');
  const h = await mgHarness(ctx, 'r140a');
  const all = [];
  for (const key of keys) {
    const name = sh.minigameInfo(key).name;
    if (!(await h.open(key))) { record(`R140 A ${name}(${key}) — 퀴즈 판 사이로 안 나옴`, false, ''); all.push({ key, name, ph: '-', size: '-', missing: true }); await h.toLobby(); continue; }
    const seen = new Set();
    for (let guard = 0; guard < 14; guard += 1) {
      const ph = await h.phaseNow();
      if (!ph) break;
      if (['rules', 'play', 'roundResult', 'final'].includes(ph) && !seen.has(ph)) {
        seen.add(ph);
        await sleep(ph === 'play' ? 1000 : 600);
        if (ph === 'play') await longest(ctx, h, key);
        for (const zn of sizes) {
          const z = SZ[zn];
          await touchDevice(h.H, z.w, z.h, !z.pc);
          await sleep(450);
          const m = JSON.parse(await h.H.evaluate(MG_FIT_JS));
          all.push({ key, name, ph, size: zn, ...m });
          if (snapKeys.includes(key) || process.env.R140_SNAP_ALL) await snap(h.H, `a-${key}-${ph}-${TAG()}-${zn}`);
        }
        await touchDevice(h.H, 1280, 720, false);
        await sleep(200);
      }
      await h.step(ph);
    }
    await h.toLobby();
  }
  const bad = all.filter((r) => r.missing || r.outside?.length || r.cardOffScreen > 0 || r.scroll?.ok === false);
  const rows = ['| 게임 | 단계 | 크기 | 판 카드 h | 채팅 줄(맞춤) | 카드 밖(누르는 것 · 칸 — 넘친 px) | 카드가 화면 밖 | 스크롤 |', '|---|---|---|---|---|---|---|---|'];
  for (const r of all) {
    if (r.missing) { rows.push(`| ${r.name} | — | — | — | — | 안 나옴 | — | — |`); continue; }
    const o = r.outside.length ? [...new Map(r.outside.map((x) => [x.t, x])).values()].map((x) => `${x.t} +${x.over}`).slice(0, 4).join('<br>') : '0';
    rows.push(`| ${r.name} | ${r.ph} | ${r.size} | ${r.card?.h ?? '—'} | ${r.fit?.lines ?? '—'}${r.fit?.tight ? ' tight' : ''} | ${o} | ${r.cardOffScreen} | ${r.scroll.ok ? '0' : `+${r.scroll.sh - r.scroll.ih}`} |`);
  }
  table(ROOT, 'a', rows);
  dump(ROOT, 'a', all);
  record(`★★★ R140 A 미니게임 ${keys.length}종 × 단계 × ${sizes.join('·')} — 카드 밖 0 · 카드 화면 밖 0 · 스크롤 0 (나쁜 칸 ${bad.length})`, bad.length === 0, JSON.stringify(bad.slice(0, 6).map((r) => ({ k: r.key, ph: r.ph, s: r.size, o: r.outside, off: r.cardOffScreen, sc: r.scroll }))));
  h.close();
}

// ─────────────────────────────────────────────────────────────────────────────
// probe — 한 게임의 단계마다 PC 맞춤 값을 그대로 찍는다(원인 재기)
// ─────────────────────────────────────────────────────────────────────────────
async function partProbe(ctx) {
  const { sleep, touchDevice } = ctx;
  const keys = (process.env.R140_KEYS ?? 'blackjack').split(',');
  const want = (process.env.R140_PHASES ?? 'play,roundResult,final').split(',');
  const TREE = `JSON.stringify((() => { const c = document.querySelector('.mg-card'); const room = document.querySelector('.room'); const row = (e, d) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { d, c: (e.className?.baseVal ?? e.className ?? '').toString().split(' ').slice(0, 2).join('.'), h: Math.round(r.height), sh: e.scrollHeight, mt: cs.marginTop, mb: cs.marginBottom }; }; const out = []; if (c) for (const k of c.children) { out.push(row(k, 1)); for (const g of k.children) { out.push(row(g, 2)); } } return { fit: room?.dataset.fitLines + '/' + room?.dataset.fitCut + '/' + room?.dataset.fitOver, card: c?.scrollHeight, gap: c ? getComputedStyle(c).rowGap : '', pad: c ? getComputedStyle(c).paddingTop : '', out }; })())`;
  const h = await mgHarness(ctx, 'r140p');
  const [pw, ph0, pm] = (process.env.R140_PROBE_SIZE ?? '1280,720,0').split(',').map(Number);
  await touchDevice(h.H, pw, ph0, !!pm);
  for (const key of keys) {
    if (!(await h.open(key))) { console.log('안 나옴', key); continue; }
    for (let guard = 0; guard < 8; guard += 1) {
      const ph = await h.phaseNow();
      if (!ph) break;
      await sleep(900);
      if (ph === 'play') await longest(ctx, h, key);
      if (want.includes(ph)) { await sleep(300); console.log(`[probe] ${key} ${ph}`, await h.H.evaluate(TREE)); }
      if (ph === 'final') break;
      await h.step(ph);
    }
    await h.toLobby();
  }
  h.close();
}

export async function r140Flow(ctx, partArg) {
  const { partB, partC, partE1, partE2, partF, partSongCover } = await import('./ui-check-r140-parts.mjs');
  for (const p of partArg.split(',')) {
    if (p === 'a') await partA(ctx);
    else if (p === 'b') await partB(ctx);
    else if (p === 'f') await partF(ctx);
    else if (p === 'c') await partC(ctx);
    else if (p === 'e1') await partE1(ctx);
    else if (p === 'e2') await partE2(ctx);
    else if (p === 'probe') await partProbe(ctx);
    else if (p === 'songcover') await partSongCover(ctx);
    else ctx.record(`R140 — 모르는 부분 ${p}`, false);
  }
}
