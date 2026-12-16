// =============================================================================
// ★★★ R147 1부 — R146 이 남긴 흠: 휴대폰 캐치 + 키보드 · 라이어 10명 접은 줄 닉네임 · 미니게임 머리 줄 이름 · 혼자 하기 낮은 PC · 긴 제시어 · 흐린 글 대비
//   `ui-check --r147=a,b,c,d,f,dim [--parallel]` · R147_TAG=before|after · R143_ENGINE=chromium|webkit|both · R147_ENVS=… (칸마다 기본 있음)
//   고치기 전 빌드 = CLIENT_DIST=tmp/r147/dist-before · 표 tmp/r147/<tag>-<part>[-<engine>].md · 사진 docs/design/r147/<tag>/…
//   a   — 캐치 + 키보드(휴대폰 넷 × 맞히는/그리는): 그림판 한 변 · 보이는 높이 몫 · 그림판을 덮는 넓이 몫 · 힌트가 머리 줄 한 줄 · 키보드 내림 자리(옛 빌드와 견줌 JSON)
//   b   — 라이어 10명 + 키보드: 접은 "지금 차례" 줄에 닉네임 글(다 보임) · 채팅 기록 맨 위 반 줄(퀴즈 · 노래 · 미니게임 · 라이어)
//   c   — 모든 미니게임 × 폭 344 · 360 × '599초' × 가장 큰 판 수: 머리 줄 게임 이름이 … 없이 다 보이나 · 기준 날짜 자리
//   d   — 혼자 하기 문제 화면(PC 네 크기): 판 덩어리 위 빈 높이 ↔ 아래 빈 높이 · [포기] · 입력칸 자리(문제 길이 · 정답 공개)
//   f   — 캐치 그리는 사람 머리 줄 제시어(가장 긴 제시어) × 15크기: 줄 수 · 머리 줄 높이
//   dim — (화면 목록 catalogFlow 안에서 늘 돈다 — R147 H) 이 파일은 DIM_JS 만 내보낸다
// =============================================================================
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ENVS, closeAll, kb, kbDown, kbUp, openPage, scene, sceneLine, shot, signUpApi, writeTable } from './ui-check-pw.mjs';
import { rig, goScene, engines } from './ui-check-r143.mjs';
import { longNick, toMinigame } from './ui-check-r145.mjs';
import { openScene } from './ui-check-r146.mjs';

export const TAG = () => process.env.R147_TAG ?? 'after';
const tdir = (ROOT) => path.join(ROOT, 'tmp', 'r147');
const sdir = (ROOT) => path.join(ROOT, 'docs', 'design', 'r147', TAG());
const stamp = () => Date.now().toString(36).slice(-4);
const envsOr = (def) => (process.env.R147_ENVS ? process.env.R147_ENVS.split(',') : def);
const EVERY = ['pc', 'lap', 'm360', 'm360s', 'm390', 'ipadmini-p', 'ipadmini-l', 'ipad-p', 'ipad-l', 'tab-p', 'tab-l', 'fold', 'fold-c'];

// ─────────────────────────────────────────────────────────────────────────────
// H — 흐린 글(--text-dim) 대비: 글자색이 그 테마의 --text-dim 으로 계산되는 보이는 글 전부 ↔ 실제로 칠해진 바탕
//   뺄 것: 꺼진 것(조상 투명도 < 0.95 — :disabled 0.45 · 끈 .chip 0.6 · 지난 칸 등 → '흐리게 한 것'으로 따로 셈) · 그라데이션 · 그림 바탕('잴 수 없음')
// ─────────────────────────────────────────────────────────────────────────────
export const DIM_JS = `JSON.stringify((() => {
  const parse = (c) => { const m = String(c).match(/rgba?\\(([^)]+)\\)/); if (!m) return null; const v = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 }; };
  const lum = (c) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const hex = (c) => '#' + [c.r, c.g, c.b].map((x) => Math.round(x).toString(16).padStart(2, '0')).join('');
  const probe = document.createElement('span'); probe.style.color = 'var(--text-dim)'; document.body.appendChild(probe);
  const dimC = getComputedStyle(probe).color; probe.remove();
  const bgOf = (e) => { const stack = []; let named = ''; for (let p = e; p; p = p.parentElement) { const cs = getComputedStyle(p); if (cs.backgroundImage && cs.backgroundImage !== 'none') return { img: true }; const c = parse(cs.backgroundColor); if (c && c.a > 0) { stack.push(c); if (!named) named = (p.className && String(p.className).split(' ')[0]) || p.tagName.toLowerCase(); if (c.a >= 0.99) break; } } let out = { r: 255, g: 255, b: 255 }; for (let i = stack.length - 1; i >= 0; i -= 1) { const c = stack[i]; out = { r: c.r * c.a + out.r * (1 - c.a), g: c.g * c.a + out.g * (1 - c.a), b: c.b * c.a + out.b * (1 - c.a) }; } return { c: out, named }; };
  const out = { dim: dimC, n: 0, fails: [], faded: 0, img: 0, min: 99 };
  const vvT = visualViewport ? visualViewport.offsetTop : 0, vvB = visualViewport ? visualViewport.offsetTop + visualViewport.height : innerHeight;
  for (const e of document.querySelectorAll('body *')) {
    const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!own) continue;
    const cs = getComputedStyle(e);
    if (cs.color !== dimC) continue;
    if (!e.getClientRects().length || cs.visibility === 'hidden' || cs.display === 'none') continue;
    const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1 || r.bottom < vvT || r.top > vvB) continue;
    let o = 1; for (let p = e; p && p !== document.documentElement; p = p.parentElement) o *= Number(getComputedStyle(p).opacity);
    if (o < 0.05) continue;
    if (o < 0.95) { out.faded += 1; continue; }
    const fg = parse(cs.color); const bg = bgOf(e);
    if (bg.img) { out.img += 1; continue; }
    out.n += 1;
    const a = lum(fg), b = lum(bg.c);
    const ratio = Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100;
    const fs = parseFloat(cs.fontSize); const large = fs >= 24 || (fs >= 18.66 && Number(cs.fontWeight) >= 700);
    if (ratio < out.min) out.min = ratio;
    if (ratio < (large ? 3 : 4.5)) out.fails.push({ ratio, bg: hex(bg.c), on: bg.named, el: (String(e.className).split(' ')[0] || e.tagName.toLowerCase()), text: e.textContent.trim().slice(0, 16) });
  }
  return out;
})())`;

// ─────────────────────────────────────────────────────────────────────────────
// A — 캐치 그림판(키보드): 한 변 · 몫 · 덮는 넓이(기하 — 캔버스 상자와 겹치는 보이는 요소의 합집합 넓이 · 격자 24×24)
// ─────────────────────────────────────────────────────────────────────────────
const BOARD_JS = `JSON.stringify((() => {
  const c = document.querySelector('[data-draw-canvas]');
  if (!c) return null;
  const cb = c.getBoundingClientRect();
  const vv = visualViewport; const vh = vv ? vv.height : innerHeight;
  const anc = new Set(); for (let p = c; p; p = p.parentElement) anc.add(p);
  const effOp = (e) => { let o = 1; for (let p = e; p && p !== document.documentElement; p = p.parentElement) o *= Number(getComputedStyle(p).opacity); return o; };
  const cover = [];
  for (const e of document.querySelectorAll('body *')) {
    if (anc.has(e) || e === c || c.contains(e)) continue;
    if (!e.getClientRects().length) continue;
    const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue;
    if (r.right <= cb.left || r.left >= cb.right || r.bottom <= cb.top || r.top >= cb.bottom) continue;
    if (effOp(e) < 0.15) continue;
    // 글이나 바탕이 있는 것만(빈 틀 상자 빼고)
    const bgc = cs.backgroundColor; const hasBg = bgc && !/rgba\\(0, 0, 0, 0\\)|transparent/.test(bgc);
    const hasText = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!hasBg && !hasText && e.tagName !== 'IMG' && e.tagName !== 'svg') continue;
    cover.push({ r, nm: (String(e.className?.baseVal ?? e.className).split(' ')[0] || e.tagName.toLowerCase()) });
  }
  const G = 24; let hit = 0; const who = {};
  for (let i = 0; i < G; i += 1) for (let j = 0; j < G; j += 1) {
    const x = cb.left + (i + 0.5) * cb.width / G, y = cb.top + (j + 0.5) * cb.height / G;
    const k = cover.find((q) => x >= q.r.left && x <= q.r.right && y >= q.r.top && y <= q.r.bottom);
    if (k) { hit += 1; who[k.nm] = (who[k.nm] ?? 0) + 1; }
  }
  const head = document.querySelector('.draw-head');
  const hb = document.querySelector('.draw-hintband');
  const hbr = hb ? hb.getBoundingClientRect() : null;
  const hr = head ? head.getBoundingClientRect() : null;
  const hintInHead = !!(hb && head && head.contains(hb));
  // 힌트가 한 줄에 들어가는지: 힌트 띠 안 글 상자들의 세로 겹침 묶음 수 · 넘침(… 은 됨 — 줄바뀜만 실패)
  let hintLines = 0;
  if (hb) { const rs = [...hb.querySelectorAll('*')].filter((e) => e.getClientRects().length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).flatMap((e) => [...e.getClientRects()]).sort((a, b) => a.top - b.top); let last = -1e9; for (const q of rs) { if (q.top >= last - 1) { hintLines += 1; last = q.bottom; } else last = Math.max(last, q.bottom); } }
  const bub = document.querySelector('[data-draw-bubbles], [data-draw-kbline]');
  const bubR = bub ? bub.getBoundingClientRect() : null;
  const inp = document.querySelector('[data-chat-input]'); const ir = inp ? inp.getBoundingClientRect() : null;
  return { side: Math.round(cb.width), vh: Math.round(vh), share: Math.round(cb.width / vh * 100) / 100, cover: Math.round(hit / (G * G) * 1000) / 10, who, hintInHead, hintLines, headH: hr ? Math.round(hr.height) : null, hintH: hbr ? Math.round(hbr.height) : null, bubble: bub ? { kind: bub.dataset.drawKbline !== undefined ? 'kbline' : 'board', top: Math.round(bubR.top), bottom: Math.round(bubR.bottom), h: Math.round(bubR.height) } : null, inputTop: ir ? Math.round(ir.top) : null };
})())`;
// 키보드 내림 자리(옛 빌드와 1px 견줌) — 캐치 판 주요 상자
const SNAP_JS = `JSON.stringify((() => { const o = {}; for (const [k, s] of [['card', '.draw-card'], ['head', '.draw-head'], ['hint', '.draw-hintband'], ['wrap', '.draw-wrap'], ['canvas', '[data-draw-canvas]'], ['tools', '[data-draw-tools]'], ['chat', '.chat-card'], ['input', '[data-chat-input]'], ['send', '.send-btn'], ['bubbles', '[data-draw-bubbles]']]) { const e = document.querySelector(s); if (!e || !e.getClientRects().length) { o[k] = null; continue; } const r = e.getBoundingClientRect(); o[k] = [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; } return o; })())`;

// 0-1 ④ — 글끼리 겹침(캐치 판 + 말풍선 줄): 제 글이 있는 보이는 요소 쌍의 상자가 겹치면(한쪽이 다른 쪽을 품지 않을 때) — "○○ 차례!" 알약이 말풍선 글을 가림(V129 e1)
const TEXT_OVER_JS = `JSON.stringify((() => {
  const roots = [...document.querySelectorAll('.draw-card, [data-draw-kbline]')];
  const els = [];
  for (const r of roots) for (const e of r.querySelectorAll('*')) {
    if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    if (!e.getClientRects().length) continue;
    const cs = getComputedStyle(e); if (cs.visibility === 'hidden') continue;
    let o = 1; for (let p = e; p && p !== document.documentElement; p = p.parentElement) o *= Number(getComputedStyle(p).opacity);
    if (o < 0.15) continue;
    els.push(e);
  }
  const out = [];
  for (let i = 0; i < els.length; i += 1) for (let j = i + 1; j < els.length; j += 1) {
    const a = els[i], b = els[j]; if (a.contains(b) || b.contains(a)) continue;
    const p = a.getBoundingClientRect(), q = b.getBoundingClientRect();
    const w = Math.min(p.right, q.right) - Math.max(p.left, q.left), h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
    if (w > 2 && h > 2) out.push((String(a.className).split(' ')[0] || a.tagName) + '×' + (String(b.className).split(' ')[0] || b.tagName) + ' ' + Math.round(w) + 'x' + Math.round(h));
  }
  return out;
})())`;

async function botChat(S, sleep, n = 3) {
  const bots = S.r?.bots ?? [];
  const talk = bots.slice(1).length ? bots.slice(1) : bots;
  for (let i = 0; i < n; i += 1) { const b = talk[i % talk.length]; b?.emit('chat.send', { text: `그림 보고 하는 말 ${i + 1} 이건 뭘까요`, epoch: b.epoch ?? S.r?.M?.epoch ?? null }); await sleep(120); }
}

async function partA(ctx) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  const envs = envsOr(['m360s', 'm360', 'm390', 'fold-c']);
  const rows = ['| 엔진 | 기기 | 역할 | 키보드 | 그림판 한 변 | 보이는 높이 | 몫 | 덮는 넓이 % (누가) | 힌트 머리 줄 · 줄 수 | 말풍선 자리 | 판정 |', '|---|---|---|---|---|---|---|---|---|---|---|'];
  const snaps = {};
  let n = 0, fail = 0;
  // 문턱 — 고친 뒤 잰 값에서 정함(아이폰 SE + 키보드 맞히는 0.49 · 그리는 0.36 · 360×640 0.54 · 0.43 · 390 0.65 · 0.60 — tmp/r147/wip-a-2.md) · 고치기 전 0.23 · 0.14
  const MIN_SHARE_G = Number(process.env.R147_MIN_SHARE_G ?? 0.45);
  const MIN_SHARE_D = Number(process.env.R147_MIN_SHARE_D ?? 0.33);
  const MAX_COVER = Number(process.env.R147_MAX_COVER ?? 3); // 그림판을 덮는 넓이 몫 %
  for (const eng of engines()) for (const en of envs) for (const scn of ['draw-guess', 'draw-draw']) {
    let S = null;
    try {
      S = await openScene(ctx, eng, en, scn);
      if (!S.ok) throw new Error('장면 못 엶');
      // 키보드 내림(지금 꼴) — 자리 기록 · 말풍선 띄운 순간
      await botChat(S, sleep, 3);
      await sleep(350);
      const down = JSON.parse(await S.P.evaluate(SNAP_JS));
      const bdown = JSON.parse(await S.P.evaluate(BOARD_JS));
      snaps[`${eng}|${en}|${scn}|down`] = down;
      await shot(S.P, path.join(sdir(ROOT), 'a'), `${eng}-${en}-${scn}-down`);
      // 키보드 올림 → 말풍선 셋
      await kbUp(S.P, '[data-chat-input]');
      await sleep(700);
      await botChat(S, sleep, 3);
      await sleep(350);
      const B = JSON.parse(await S.P.evaluate(BOARD_JS));
      const s = await scene(S.P);
      snaps[`${eng}|${en}|${scn}|up`] = JSON.parse(await S.P.evaluate(SNAP_JS));
      await shot(S.P, path.join(sdir(ROOT), 'a'), `${eng}-${en}-${scn}-kb`);
      // 말풍선이 사라진 뒤(4초) — 그림판 크기가 흔들리지 않는가
      await sleep(4200);
      const B2 = JSON.parse(await S.P.evaluate(BOARD_JS));
      const bad = [];
      // 0-1 ④ — 차례가 바뀌는 순간(키보드 · 말풍선 셋 · "○○ 차례!" 알약 1.5초): 글끼리 겹침 0 — 맞히는 사람만(다음 그리는 사람 = 봇)
      let over = [];
      if (scn === 'draw-guess' && S.r) {
        await botChat(S, sleep, 3);
        const nextBot = S.r.bots[1]?.snap?.me?.accountId;
        if (nextBot) S.r.M.emit('draw.testNextDrawer', { target: nextBot });
        S.r.M.emit('draw.testStep', {});
        await S.P.waitFor("document.querySelector('.room')?.dataset.drawPhase === 'reveal'", 8000);
        S.r.M.emit('draw.testStep', {});
        await S.P.waitFor("document.querySelector('[data-draw-turn]') !== null", 8000);
        await botChat(S, sleep, 3);
        await sleep(200);
        over = JSON.parse(await S.P.evaluate(TEXT_OVER_JS));
        await shot(S.P, path.join(sdir(ROOT), 'a'), `${eng}-${en}-${scn}-turn-kb`);
        if (over.length) bad.push(`차례 알림 글 겹침 ${over.slice(0, 2).join(',')}`);
      }
      // 키보드 다시 내림 → 처음 자리와 같은가(같은 빌드 안 왕복)
      await kbDown(S.P);
      await sleep(700);
      const back = JSON.parse(await S.P.evaluate(SNAP_JS));
      if (!B) bad.push('그림판 없음');
      else {
        const need = scn === 'draw-guess' ? MIN_SHARE_G : MIN_SHARE_D;
        if (B.share < need) bad.push(`그림판 몫 ${B.share} < ${need}`);
        if (B.cover > MAX_COVER) bad.push(`덮임 ${B.cover}% > ${MAX_COVER}`);
        if (B.hintLines > 1) bad.push(`힌트 ${B.hintLines}줄`);
        if (B2 && B2.side !== B.side) bad.push(`말풍선 사라질 때 그림판 ${B.side}→${B2.side}`);
        if (!s.kbOpen) bad.push('kb-open 아님');
      }
      const moved = Object.keys(down).filter((k) => k !== 'bubbles' && JSON.stringify(down[k]) !== JSON.stringify(back[k]));
      if (moved.length) bad.push(`내린 뒤 자리 다름 ${moved.join(',')}`);
      n += 1; if (bad.length) fail += 1;
      rows.push(`| ${eng} | ${en} | ${scn === 'draw-guess' ? '맞히는' : '그리는'} | 내림 | ${bdown?.side ?? '-'} | ${bdown?.vh ?? '-'} | ${bdown?.share ?? '-'} | ${bdown?.cover ?? '-'} ${JSON.stringify(bdown?.who ?? {})} | ${bdown?.hintInHead ? '머리 줄' : '띠'} · ${bdown?.hintLines ?? '-'} | ${bdown?.bubble ? bdown.bubble.kind : '-'} | 기록 |`);
      rows.push(`| ${eng} | ${en} | ${scn === 'draw-guess' ? '맞히는' : '그리는'} | 올림 | ${B?.side ?? '-'} | ${B?.vh ?? '-'} | ${B?.share ?? '-'} | ${B?.cover ?? '-'} ${JSON.stringify(B?.who ?? {})} | ${B?.hintInHead ? '머리 줄' : '띠'} · ${B?.hintLines ?? '-'} | ${B?.bubble ? `${B.bubble.kind} ${B.bubble.top}~${B.bubble.bottom} (입력 ${B.inputTop})` : '-'} | ${bad.join(' · ') || '통과'} |`);
    } catch (e) { n += 1; fail += 1; rows.push(`| ${eng} | ${en} | ${scn} | | | | | | | 오류 ${String(e.message).slice(0, 80)} | 미측정 |`); }
    finally { await S?.close().catch(() => {}); }
  }
  rows.unshift(`R147 A 캐치 + 키보드(${T}) — 칸 ${n} · 걸림 ${fail} · 문턱 몫 맞히는 ≥ ${MIN_SHARE_G} · 그리는 ≥ ${MIN_SHARE_D} · 덮임 ≤ ${MAX_COVER}%`, '');
  writeTable(tdir(ROOT), `${T}-a${process.env.R147_SUFFIX ?? ''}.md`, rows);
  writeFileSync(path.join(tdir(ROOT), `${T}-a-snap${process.env.R147_SUFFIX ?? ''}.json`), JSON.stringify(snaps, null, 1));
  console.log(`[r147 a] ${T} 칸 ${n} 걸림 ${fail}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// B — 라이어 10명 + 키보드 접은 줄 닉네임 · 채팅 기록 맨 위 반 줄
// ─────────────────────────────────────────────────────────────────────────────
const LIAR_ROW_JS = `JSON.stringify((() => {
  const rows = [...document.querySelectorAll('.liar-table > li')].filter((li) => li.getClientRects().length);
  const all = document.querySelectorAll('.liar-table > li').length;
  const many = !!document.querySelector('.liar-table.many');
  const turn = document.querySelector('.liar-cell.turn');
  const nick = turn ? turn.querySelector('.liar-cell-nick') : null;
  const vis = nick && nick.getClientRects().length && getComputedStyle(nick).visibility !== 'hidden';
  const av = turn ? !!turn.querySelector('.liar-cell-av .avatar, .liar-cell-av > *') && turn.querySelector('.liar-cell-av').getClientRects().length > 0 : false;
  return { rows: rows.length, all, many, turn: !!turn, nick: vis ? nick.textContent.trim() : null, cut: vis ? nick.scrollWidth > nick.clientWidth + 1 : null, av, label: turn ? turn.getAttribute('aria-label') : null };
})())`;
export const HALF_JS = `JSON.stringify((() => {
  const log = [...document.querySelectorAll('.room .chat-log')].find((e) => e.getClientRects().length && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden');
  if (!log) return { log: false };
  const lr = log.getBoundingClientRect(); const cs = getComputedStyle(log);
  const top = lr.top + parseFloat(cs.borderTopWidth), bot = lr.bottom - parseFloat(cs.borderBottomWidth);
  if (bot - top < 2) return { log: true, h: 0, half: 0, full: 0 };
  let half = 0, full = 0;
  for (const l of log.children) { const r = l.getBoundingClientRect(); if (r.height < 1) continue; if (r.bottom <= top + 1 || r.top >= bot - 1) continue; if (r.top < top - 1 || r.bottom > bot + 1) half += 1; else full += 1; /* 1px 너그러움 — 칸 안 스크롤 자리는 정수 px · 줄 상자는 소수(webkit m390 0.6px 잘림 = 눈에 안 보임 · R147 끝 점검) */ }
  return { log: true, h: Math.round(bot - top), half, full, atBottom: log.scrollHeight - log.scrollTop - log.clientHeight < 2, snap: log.dataset.snap ?? null, lines: [...log.children].slice(-4).map((l) => { const r = l.getBoundingClientRect(); return Math.round((r.top - top) * 10) / 10 + '~' + Math.round((r.bottom - top) * 10) / 10; }).join(' ') + ' / ' + Math.round(bot - top) };
})())`;

async function partB(ctx) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  const envs = envsOr(['m360s', 'm360', 'm390', 'fold-c']);
  const rows = ['| 엔진 | 기기 | 장면 | 보이는 칸(R156 — 옛: 접은 줄) | 닉네임 글 | 잘림 | 동그라미 | 채팅 기록(높이 · 온전한 줄 · 반 줄) | 판정 |', '|---|---|---|---|---|---|---|---|---|'];
  let n = 0, fail = 0;
  for (const eng of engines()) for (const en of envs) {
    // 라이어 10명 — 내 차례 · 남 차례
    for (const who of ['me', 'other']) {
      let r = null;
      try {
        r = await rig(ctx, { kind: 'liar', n: 10, engine: eng, env: en, tag: `b7${who[0]}`, chat: 8, nicks: Array.from({ length: 10 }, () => longNick()), pNick: longNick() });
        const { M, P, hId } = r;
        M.emit('lobby.updateSettings', { questionCount: 5, mode: 'liar', minigameRounds: 2, liarMode: 'basic', liarLaps: 1 });
        await sleep(400);
        M.emit('game.start', {});
        if (!(await P.waitFor("document.querySelector('.liar-card') !== null", 15000))) throw new Error('라이어 안 열림');
        M.emit('liar.testNextLiar', { target: r.bots.at(-1).snap?.me?.accountId });
        M.emit('liar.testFirstSpeaker', { target: who === 'me' ? hId : r.bots[1].snap?.me?.accountId });
        await sleep(300);
        M.emit('liar.testStep', {});
        const ok = await P.waitFor(who === 'me' ? "document.querySelector('[data-liar-chat-mode=\"say\"]') !== null" : "document.querySelector('.liar-cell.turn') !== null", 15000);
        if (!ok) throw new Error('설명 차례 안 옴');
        await sleep(1900);
        await kbUp(P, '[data-chat-input]');
        await sleep(700);
        const L = JSON.parse(await P.evaluate(LIAR_ROW_JS));
        const H = JSON.parse(await P.evaluate(HALF_JS));
        const bad = [];
        // ★★★ R156 B — 잣대를 바꿈: 옛 "키보드 동안 지금 차례 한 줄로 접힘(1줄)" → 찬종 12-16 "전부 보이기"(칸 전부 · 7명 이상은 두 열 동그라미 꼴 그대로 = 닉네임 없음 · 동그라미 있음)
        if (L.rows !== L.all) bad.push(`보이는 칸 ${L.rows}/${L.all}`);
        if (!L.many && !L.nick) bad.push('닉네임 글 없음');
        if (!L.many && L.cut) bad.push('닉네임 잘림');
        if (L.many && !L.av) bad.push('동그라미 없음');
        if (H.log && H.half > 0) bad.push(`채팅 반 줄 ${H.half}`);
        n += 1; if (bad.length) fail += 1;
        await shot(P, path.join(sdir(ROOT), 'b'), `${eng}-${en}-liar10-${who}`);
        rows.push(`| ${eng} | ${en} | 라이어 10명 ${who === 'me' ? '내 차례' : '남 차례'} | ${L.rows} | ${L.nick ?? '-'} | ${L.cut ?? '-'} | ${L.av ? '○' : '×'} | ${H.log ? `${H.h} · ${H.full} · ${H.half}${H.half ? ' [' + H.lines + ' snap ' + H.snap + ']' : ''}` : '없음'} | ${bad.join(' · ') || '통과'} |`);
      } catch (e) { n += 1; fail += 1; rows.push(`| ${eng} | ${en} | 라이어 10명 ${who} | | | | | 오류 ${String(e.message).slice(0, 80)} | 미측정 |`); }
      finally { await r?.close().catch(() => {}); }
    }
    // 채팅 기록 반 줄 — 퀴즈 · 노래 · 미니게임(사진) · 라이어 4명
    for (const scn of ['quiz', 'song', 'mg-ox-play', 'liar']) {
      let S = null;
      try {
        S = await openScene(ctx, eng, en, scn);
        if (!S.ok) throw new Error('장면 못 엶');
        await kbUp(S.P, '[data-chat-input]');
        await sleep(700);
        const H = JSON.parse(await S.P.evaluate(HALF_JS));
        const bad = [];
        if (H.log && H.half > 0) bad.push(`채팅 반 줄 ${H.half}`);
        n += 1; if (bad.length) fail += 1;
        await shot(S.P, path.join(sdir(ROOT), 'b'), `${eng}-${en}-${scn}-chat`);
        rows.push(`| ${eng} | ${en} | ${scn} 채팅 | - | - | - | - | ${H.log ? `${H.h} · ${H.full} · ${H.half}${H.half ? ' [' + H.lines + ' snap ' + H.snap + ' bottom ' + H.atBottom + ']' : ''}` : '없음'} | ${bad.join(' · ') || '통과'} |`);
      } catch (e) { n += 1; fail += 1; rows.push(`| ${eng} | ${en} | ${scn} | | | | | 오류 ${String(e.message).slice(0, 80)} | 미측정 |`); }
      finally { await S?.close().catch(() => {}); }
    }
  }
  rows.unshift(`R147 B 라이어 접은 줄 · 채팅 반 줄(${T}) — 칸 ${n} · 걸림 ${fail}`, '');
  writeTable(tdir(ROOT), `${T}-b${process.env.R147_SUFFIX ?? ''}.md`, rows);
  console.log(`[r147 b] ${T} 칸 ${n} 걸림 ${fail}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// C — 미니게임 머리 줄 게임 이름(가장 나쁜 꼴: '599초' · 가장 큰 판 수)
// ─────────────────────────────────────────────────────────────────────────────
const MG_KEYS = ['ox', 'order', 'many', 'unique', 'balance', 'reaction', 'typing', 'circle', 'angle', 'price', 'photo', 'estimate', 'photoyear', 'which', 'minority', 'oddone', 'gauge', 'blackjack', 'tap'];
const MG_HEAD_JS = `JSON.stringify((() => {
  const head = document.querySelector('.mg-card > .mg-head'); if (!head) return null;
  const nm = head.querySelector('.mg-name'); const rd = head.querySelector('.mg-round'); const clk = head.querySelector('[data-mg-left], .mg-left');
  const rc = (rd && rd.textContent) || ''; const m = rc.match(/\\/ *(\\d+)/);
  if (rd) rd.textContent = (m ? m[1] : '10') + ' / ' + (m ? m[1] : '10') + '판';
  const clockNum = clk ? [...clk.querySelectorAll('*'), clk].find((e) => /^\\d+$/.test(e.textContent.trim()) && [...e.childNodes].some((n) => n.nodeType === 3)) : null;
  if (clockNum) clockNum.textContent = '599';
  void head.offsetWidth;
  const asof = document.querySelector('[data-asof]');
  const inHead = asof ? head.contains(asof) : null;
  const ar = asof ? asof.getBoundingClientRect() : null;
  const hr = head.getBoundingClientRect();
  return { name: nm ? nm.textContent : null, cut: nm ? nm.scrollWidth > nm.clientWidth + 1 : null, nameW: nm ? Math.round(nm.getBoundingClientRect().width) : null, nameNeed: nm ? nm.scrollWidth : null, round: rd ? rd.textContent : null, roundCut: rd ? rd.scrollWidth > rd.clientWidth + 1 : null, headH: Math.round(hr.height), asof: asof ? asof.textContent : null, asofInHead: inHead, asofTop: ar ? Math.round(ar.top - hr.bottom) : null };
})())`;
async function partC(ctx) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  const envs = envsOr(['fold-c', 'm360s']);
  const keys = process.env.R147_MG ? process.env.R147_MG.split(',') : MG_KEYS;
  const rows = ['| 엔진 | 기기 | 게임 | 이름 | 필요 폭 · 받은 폭 | 이름 잘림 | 판 수 글 | 기준 날짜(자리) | 머리 줄 높이 | 판정 |', '|---|---|---|---|---|---|---|---|---|---|'];
  let n = 0, fail = 0;
  for (const eng of engines()) for (const en of envs) for (const key of keys) {
    let r = null;
    try {
      r = await rig(ctx, { kind: 'quiz', n: 3, engine: eng, env: en, tag: `c7${key.slice(0, 2)}`, chat: 2 });
      const ok = await toMinigame(ctx, r, key, 'play');
      if (!ok) throw new Error('판 단계 못 감');
      await sleep(700);
      const H = JSON.parse(await r.P.evaluate(MG_HEAD_JS));
      const bad = [];
      if (!H) bad.push('머리 줄 없음');
      else {
        if (H.cut) bad.push(`이름 잘림(${H.nameW}/${H.nameNeed})`);
        if (H.roundCut) bad.push('판 수 잘림');
        if (H.asof && H.asofInHead) bad.push('기준 날짜가 머리 줄');
      }
      n += 1; if (bad.length) fail += 1;
      await shot(r.P, path.join(sdir(ROOT), 'c'), `${eng}-${en}-${key}`);
      rows.push(`| ${eng} | ${en} | ${key} | ${H?.name ?? '-'} | ${H?.nameNeed ?? '-'} · ${H?.nameW ?? '-'} | ${H?.cut ? '잘림' : '-'} | ${H?.round ?? '-'} | ${H?.asof ? `${H.asof} (${H.asofInHead ? '머리 줄' : '판 안'})` : '-'} | ${H?.headH ?? '-'} | ${bad.join(' · ') || '통과'} |`);
    } catch (e) { n += 1; fail += 1; rows.push(`| ${eng} | ${en} | ${key} | | | | | | | 오류 ${String(e.message).slice(0, 80)} 미측정 |`); }
    finally { await r?.close().catch(() => {}); }
  }
  rows.unshift(`R147 C 미니게임 머리 줄 이름(${T}) — 칸 ${n} · 걸림 ${fail} · 시계 '599초' · 판 수 'N / N판'(가장 큰 꼴로 바꿔 잼)`, '');
  writeTable(tdir(ROOT), `${T}-c${process.env.R147_SUFFIX ?? ''}.md`, rows);
  console.log(`[r147 c] ${T} 칸 ${n} 걸림 ${fail}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// D — 혼자 하기 문제 화면(PC): 판 덩어리 위 빈 높이 ↔ 아래 빈 높이 · [포기] · 입력칸 자리
// ─────────────────────────────────────────────────────────────────────────────
const SOLO_GAP_JS = `JSON.stringify((() => {
  const root = document.querySelector('[data-solo]') || document.querySelector('.solo');
  const q = document.querySelector('[data-solo-q]');
  if (!q) return null;
  const inp = document.querySelector('[data-solo-input]'); const gv = document.querySelector('[data-solo-giveup]');
  // 판 덩어리 = 문제 카드 + 입력 줄(보이는 것)의 위 끝 ~ 아래 끝
  const parts = [q, inp, gv].filter((e) => e && e.getClientRects().length).map((e) => e.getBoundingClientRect());
  const top = Math.min(...parts.map((r) => r.top)), bot = Math.max(...parts.map((r) => r.bottom));
  // 위 막대(헤더)의 아래 끝 = 쓸 수 있는 위
  const bar = document.querySelector('.solo-top, .solo-head, [data-solo-head], header');
  const free0 = bar ? bar.getBoundingClientRect().bottom : 0;
  const H = innerHeight;
  const R = (e) => (e && e.getClientRects().length ? Math.round(e.getBoundingClientRect().top) : null);
  return { above: Math.round(top - free0), below: Math.round(H - bot), share: Math.round((top - free0) / Math.max(1, (top - free0) + (H - bot)) * 100) / 100, inputTop: R(inp), giveupTop: R(gv), cardTop: Math.round(q.getBoundingClientRect().top), H };
})())`;
async function partD(ctx) {
  const { ROOT, BASE, sleep } = ctx;
  const T = TAG();
  const envs = envsOr(['pc-z150', 'pc-z125', 'pc', 'lap']);
  const rows = ['| 엔진 | 크기 | 상태 | 위 빈 높이 | 아래 빈 높이 | 위 몫 | 카드 위 · 입력칸 위 · [포기] 위 | 판정 |', '|---|---|---|---|---|---|---|---|'];
  let n = 0, fail = 0;
  const MIN_TOPSHARE = Number(process.env.R147_SOLO_SHARE ?? 0.3);
  for (const eng of engines()) for (const en of envs) {
    let P = null;
    try {
      P = await openPage(eng, en, `r147-solo-${en}`, { base: BASE });
      await signUpApi(P, BASE, `${ctx.ACCOUNT_PREFIX}_d7${stamp()}`.toLowerCase(), longNick());
      await P.goto(`${BASE}/`);
      await P.waitFor("document.querySelector('[data-gb-solo]') !== null", 10000);
      await P.tap('[data-gb-solo]');
      await P.waitFor("document.querySelector('[data-solo-start]') !== null", 8000);
      await P.tap('[data-solo-start]');
      const ok = await P.waitFor("document.querySelector('[data-solo-q]')?.dataset.soloPhase === 'question' && !!document.querySelector('[data-solo-q] .q-text')", 20000);
      if (!ok) throw new Error('문제 화면 안 열림');
      await sleep(600);
      const seen = [];
      for (let k = 0; k < 3; k += 1) {
        const G = JSON.parse(await P.evaluate(SOLO_GAP_JS));
        await shot(P, path.join(sdir(ROOT), 'd'), `${eng}-${en}-q${k}`);
        const bad = [];
        if (G.share < MIN_TOPSHARE) bad.push(`위로 몰림(위 몫 ${G.share})`);
        if (seen.length && (seen[0].inputTop !== G.inputTop || seen[0].giveupTop !== G.giveupTop)) bad.push(`자리 튐 입력 ${seen[0].inputTop}→${G.inputTop} 포기 ${seen[0].giveupTop}→${G.giveupTop}`);
        seen.push(G);
        n += 1; if (bad.length) fail += 1;
        rows.push(`| ${eng} | ${en} | 문제 ${k + 1} | ${G.above} | ${G.below} | ${G.share} | ${G.cardTop} · ${G.inputTop} · ${G.giveupTop} | ${bad.join(' · ') || '통과'} |`);
        // 다음 문제(포기 두 번 → 정답 공개 → 다음)
        for (let i = 0; i < 2; i += 1) { await P.evaluate("document.querySelector('[data-solo-giveup]')?.click()"); await sleep(400); }
        await P.waitFor("document.querySelector('[data-solo-q]')?.dataset.soloPhase !== 'question'", 8000);
        await sleep(500);
        const R = JSON.parse(await P.evaluate(SOLO_GAP_JS));
        if (R) { n += 1; const b2 = R.share < MIN_TOPSHARE ? [`위로 몰림(위 몫 ${R.share})`] : []; if (b2.length) fail += 1; rows.push(`| ${eng} | ${en} | 정답 공개 ${k + 1} | ${R.above} | ${R.below} | ${R.share} | ${R.cardTop} · ${R.inputTop} · ${R.giveupTop} | ${b2.join(' · ') || '통과'} |`); }
        if (k === 0) await shot(P, path.join(sdir(ROOT), 'd'), `${eng}-${en}-reveal`);
        const nx = await P.evaluate("(() => { const b = document.querySelector('[data-solo-next-btn]'); if (b) { b.click(); return true; } return false; })()");
        if (!nx) break;
        if (!(await P.waitFor("document.querySelector('[data-solo-q]')?.dataset.soloPhase === 'question'", 10000))) break;
        await sleep(500);
      }
    } catch (e) { n += 1; fail += 1; rows.push(`| ${eng} | ${en} | | | | | 오류 ${String(e.message).slice(0, 80)} | 미측정 |`); }
    finally { await P?.close().catch(() => {}); }
  }
  rows.unshift(`R147 D 혼자 하기 세로 자리(${T}) — 칸 ${n} · 걸림 ${fail} · 문턱 위 몫 ≥ ${MIN_TOPSHARE}`, '');
  writeTable(tdir(ROOT), `${T}-d${process.env.R147_SUFFIX ?? ''}.md`, rows);
  console.log(`[r147 d] ${T} 칸 ${n} 걸림 ${fail}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// F — 그리는 사람 머리 줄 제시어(가장 긴 제시어 — 서버 draw.testLongWord) × 15크기: 줄 수 1 · 머리 줄 높이 그대로
// ─────────────────────────────────────────────────────────────────────────────
const KW_JS = `JSON.stringify((() => {
  const head = document.querySelector('.draw-head'); if (!head) return null;
  const c = head.querySelector('.draw-head-c');
  const kw = c ? [...c.querySelectorAll('*')].find((e) => e.matches('.draw-kw, [data-draw-kw], .draw-keyword, strong, b')) : null;
  const target = kw || c;
  const rs = target ? [...target.getClientRects()] : [];
  // 글 줄 수 = 글 노드 상자들의 줄 묶음
  const rng = document.createRange(); let lines = 0;
  if (target) { rng.selectNodeContents(target); const rr = [...rng.getClientRects()].filter((q) => q.width > 0 && q.height > 0).sort((a, b) => a.top - b.top); let last = -1e9; for (const q of rr) { if (q.top >= last - 1) { lines += 1; last = q.bottom; } else last = Math.max(last, q.bottom); } }
  const hr = head.getBoundingClientRect();
  const text = target ? target.textContent.trim() : '';
  const cut = target ? target.scrollWidth > target.clientWidth + 1 : null;
  const l = head.querySelector('.draw-head-l')?.getBoundingClientRect(); const r = head.querySelector('.draw-head-r')?.getBoundingClientRect();
  const cr = c ? c.getBoundingClientRect() : null;
  return { text, lines, cut, headH: Math.round(hr.height), cls: target ? String(target.className) : '', symL: cr && l ? Math.round(cr.left - hr.left) : null, symR: cr && r ? Math.round(hr.right - cr.right) : null, center: cr ? Math.round((cr.left + cr.right) / 2 - (hr.left + hr.right) / 2) : null };
})())`;
async function partF(ctx) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  const envs = envsOr([...EVERY, 'pc-z125', 'pc-z150']);
  const rows = ['| 엔진 | 크기 | 제시어 | 줄 수 | … 줄임 | 머리 줄 높이 | 가운데 어긋남 | 판정 |', '|---|---|---|---|---|---|---|---|'];
  let n = 0, fail = 0;
  for (const eng of engines()) for (const en of envs) {
    let S = null;
    try {
      S = await openScene(ctx, eng, en, 'draw-draw');
      if (!S.ok) throw new Error('장면 못 엶');
      await sleep(2000); // "내 차례!" 알림이 사라진 뒤
      const K = JSON.parse(await S.P.evaluate(KW_JS));
      const bad = [];
      if (!K) bad.push('머리 줄 없음');
      else {
        if (K.lines > 1) bad.push(`제시어 ${K.lines}줄`);
        if (K.headH > 48) bad.push(`머리 줄 ${K.headH}`);
      }
      n += 1; if (bad.length) fail += 1;
      await shot(S.P, path.join(sdir(ROOT), 'f'), `${eng}-${en}`);
      rows.push(`| ${eng} | ${en} | ${K?.text ?? '-'} | ${K?.lines ?? '-'} | ${K?.cut ? '…' : '-'} | ${K?.headH ?? '-'} | ${K?.center ?? '-'} | ${bad.join(' · ') || '통과'} |`);
    } catch (e) { n += 1; fail += 1; rows.push(`| ${eng} | ${en} | | | | | 오류 ${String(e.message).slice(0, 80)} | 미측정 |`); }
    finally { await S?.close().catch(() => {}); }
  }
  rows.unshift(`R147 F 긴 제시어 머리 줄(${T}) — 칸 ${n} · 걸림 ${fail}`, '');
  writeTable(tdir(ROOT), `${T}-f${process.env.R147_SUFFIX ?? ''}.md`, rows);
  console.log(`[r147 f] ${T} 칸 ${n} 걸림 ${fail}`);
}


// ─────────────────────────────────────────────────────────────────────────────
// 0-1 ① — 아이패드 미니 가로 · 퀴즈 · 10명 · 가장 긴 문제 · 힌트 둘 · 키보드: 판 카드 안 덩어리 높이 진단(R147_ENVS · 기본 ipadmini-l)
// ─────────────────────────────────────────────────────────────────────────────
async function partLongDiag(ctx) {
  const { ROOT, BASE, sleep } = ctx;
  const T = TAG();
  const envs = envsOr(['ipadmini-l']);
  const longQ = await ctx.withPg(async (c) => (await c.query(`SELECT id FROM questions WHERE status = 'approved' AND is_active AND question_type = 'short_answer' AND general_hint IS NOT NULL ORDER BY length(question_text) DESC LIMIT 1`)).rows[0]?.id);
  const rows = [];
  for (const eng of engines()) for (const en of envs) {
    let r;
    try {
      r = await rig(ctx, { kind: 'quiz', n: 10, engine: eng, env: en, tag: 'l7', chat: 8, nicks: Array.from({ length: 9 }, () => longNick()), pNick: longNick() });
      await fetch(`${BASE}/debug/next-questions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ roomId: r.room.code, ids: [String(longQ)] }) });
      if (!(await goScene(ctx, r, 'quiz'))) throw new Error('퀴즈 안 열림');
      await r.P.waitFor("document.querySelectorAll('.q-hint.open').length >= 2", 30000);
      await sleep(500);
      await kbUp(r.P, '[data-chat-input]');
      await sleep(800);
      const d = await r.P.evaluate(`JSON.stringify((() => { const c = document.querySelector('.center-main > .question-card'); const cs = getComputedStyle(c); const kids = [...c.children].map((k) => { const r = k.getBoundingClientRect(); const s = getComputedStyle(k); return (String(k.className).split(' ')[0]) + ' h' + Math.round(r.height) + ' sh' + k.scrollHeight + ' ch' + k.clientHeight + ' mt' + s.marginTop + ' mb' + s.marginBottom + ' minh' + s.minHeight + ' fl' + s.flex; }); const m = document.querySelector('.center-main').getBoundingClientRect(); return { card: [Math.round(c.getBoundingClientRect().height), c.scrollHeight, c.clientHeight, cs.paddingTop, cs.paddingBottom, cs.rowGap, cs.display].join(' '), main: Math.round(m.height), center: Math.round(document.querySelector('.center').getBoundingClientRect().height), vv: visualViewport.height, kids }; })())`);
      rows.push(`${eng} ${en}: ${d}`);
      await shot(r.P, path.join(sdir(ROOT), 'long'), `${eng}-${en}-quiz10-kb`);
    } catch (e) { rows.push(`${eng} ${en}: 오류 ${e.message}`); }
    finally { await r?.close().catch(() => {}); }
  }
  writeTable(tdir(ROOT), `${T}-longdiag.md`, rows);
  console.log(rows.join('\n'));
}

// ─────────────────────────────────────────────────────────────────────────────
// E — 노래 · 퀴즈 · 미니게임 방: 입력칸에 초점을 둔 채(키보드 없음) 높이 600 ↔ 800 을 R147_E_N(기본 100)번 — 화면 스크롤이 0 이 아닌 횟수
// ─────────────────────────────────────────────────────────────────────────────
async function partE(ctx) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  const N = Number(process.env.R147_E_N ?? 100);
  const W = Number(process.env.R147_E_W ?? 390);
  const rows = ['| 엔진 | 장면 | 바꾼 횟수 | 화면 스크롤 ≠ 0 | 그 높이 · 값(처음 몇) | 판정 |', '|---|---|---|---|---|---|'];
  let n = 0, fail = 0;
  for (const eng of engines()) for (const scn of (process.env.R146_SCENES ?? 'song,quiz,mg-photo-play').split(',')) {
    let S = null;
    try {
      S = await openScene(ctx, eng, 'm390', scn);
      if (!S.ok) throw new Error('장면 못 엶');
      const bad = [];
      for (let i = 0; i < N; i += 1) {
        const h = [600, 800, 620, 760, 640, 700][i % 6];
        await S.P.evaluate("document.querySelector('[data-chat-input]')?.focus({ preventScroll: true })");
        await S.P.pw.setViewportSize({ width: W, height: h });
        await sleep(350 + (i % 3) * 150);
        const v = await S.P.evaluate('(() => { const se = document.scrollingElement; return Math.max(0, se.scrollHeight - innerHeight); })()');
        if (v > 0) bad.push(`${h}:${v}`);
      }
      n += 1; if (bad.length) fail += 1;
      rows.push(`| ${eng} | ${scn} | ${N} | ${bad.length} | ${bad.slice(0, 6).join(' ')} | ${bad.length ? '✗' : '통과'} |`);
    } catch (e) { n += 1; fail += 1; rows.push(`| ${eng} | ${scn} | | | 오류 ${String(e.message).slice(0, 80)} | 미측정 |`); }
    finally { await S?.close().catch(() => {}); }
  }
  rows.unshift(`R147 E 초점 둔 채 높이 바꾸기(${T}) — 칸 ${n} · 걸림 ${fail} · 폭 ${W}`, '');
  writeTable(tdir(ROOT), `${T}-e${process.env.R147_SUFFIX ?? ''}.md`, rows);
  console.log(`[r147 e] ${T} 칸 ${n} 걸림 ${fail}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// ★★★ R147 2부 2-4 — 점검 공지 토스트(게임 화면): 로비 목록 · 방 대기 · 퀴즈 · 결과 · 혼자 하기 · 정답 공개 · 캐치 · 라이어 × 아이폰 SE · 갤럭시 S25 · PC
//   공지를 켠다(시험 DB 에 site_notice 한 줄 + 안쪽 API /internal/admin/notice — 검사 서버는 R143_ENV 로 ADMIN_INTERNAL_SECRET 을 받는다)
//   판정: 토스트가 보임 · 화면 스크롤 0 · 공지 전과 좌표 같음(토스트만 더해짐) · 답 입력칸을 덮지 않음 · 끄면 사라짐
// ─────────────────────────────────────────────────────────────────────────────
const NOTICE_TEXT = '10분 뒤 서버 점검으로 잠깐 끊겨요(시험 공지 가장 긴 글은 팔십 자까지 들어가요)';
const KEY_BOX_JS = `JSON.stringify((() => { const o = {}; let i = 0; for (const e of document.querySelectorAll('.room-head, .stage, .center-main, .center-main > *, .chat-card, [data-chat-input], .send-btn, [data-solo-q], [data-solo-input], .solo-bar, .gb-main, .wrap > .card, .gb-main .card')) { if (!e.getClientRects().length || e.closest('.toast-layer')) continue; const r = e.getBoundingClientRect(); o[(String(e.className).split(' ')[0] || e.tagName) + '#' + (i++)] = [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; } return o; })())`;
const TOAST_JS = `JSON.stringify((() => { const t = [...document.querySelectorAll('.toast-layer .toast')].find((x) => x.textContent.includes(${JSON.stringify(NOTICE_TEXT.slice(0, 12))})); const se = document.scrollingElement; const out = { shown: !!t, pageV: Math.max(0, se.scrollHeight - innerHeight), pageH: Math.max(0, se.scrollWidth - innerWidth) }; if (t) { const r = t.getBoundingClientRect(); out.rect = [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; const inp = document.querySelector('[data-chat-input], [data-solo-input]'); if (inp && inp.getClientRects().length) { const q = inp.getBoundingClientRect(); const w = Math.min(r.right, q.right) - Math.max(r.left, q.left), h = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top); out.coverInput = w > 1 && h > 1 ? Math.round(w) + 'x' + Math.round(h) : 0; } } return out; })())`;
async function partNotice(ctx) {
  const { ROOT, BASE, sleep } = ctx;
  const T = TAG();
  const envs = envsOr(['m360s', 'm360', 'pc']);
  const secret = JSON.parse(process.env.R143_ENV ?? '{}').ADMIN_INTERNAL_SECRET ?? '';
  const push = () => fetch(`${BASE}/internal/admin/notice`, { method: 'POST', headers: { 'x-admin-internal': secret, 'content-type': 'application/json' }, body: '{}' }).then((r) => r.status).catch(() => 0);
  const setNotice = async (on) => {
    await ctx.withPg(async (c) => {
      await c.query(`UPDATE site_notice SET active = false WHERE active`);
      if (on) await c.query(`INSERT INTO site_notice (text, ends_at) VALUES ($1, now() + interval '30 minutes')`, [NOTICE_TEXT]);
    });
    return push();
  };
  const rows = ['| 엔진 | 기기 | 화면 | 토스트 | 화면 스크롤 | 움직인 상자 | 입력칸 덮음 | 끄면 사라짐 | 판정 |', '|---|---|---|---|---|---|---|---|---|'];
  let n = 0, fail = 0;
  const SCENES = ['home', 'lobby', 'quiz', 'result', 'solo', 'solo-reveal', 'draw-guess', 'liar'];
  for (const eng of engines()) for (const en of envs) for (const scn of SCENES) {
    let S = null;
    try {
      await setNotice(false);
      S = await openScene(ctx, eng, en, scn === 'result' ? 'quiz' : scn);
      if (!S.ok) throw new Error('장면 못 엶');
      if (scn === 'result') {
        S.r.M.emit('host.forceEnd', {});
        await S.P.waitFor("document.querySelector('.result-card') !== null", 10000);
        await sleep(800);
      }
      await S.P.evaluate("document.querySelectorAll('.toast-layer .ghost').forEach((b) => b.textContent.trim() === '닫기' && b.click())");
      await sleep(400);
      const before = JSON.parse(await S.P.evaluate(KEY_BOX_JS));
      const code = await setNotice(true);
      await sleep(900);
      const t = JSON.parse(await S.P.evaluate(TOAST_JS));
      const after = JSON.parse(await S.P.evaluate(KEY_BOX_JS));
      const moved = Object.keys(before).filter((k) => after[k] && JSON.stringify(before[k]) !== JSON.stringify(after[k]));
      await shot(S.P, path.join(sdir(ROOT), 'notice'), `${eng}-${en}-${scn}`);
      await setNotice(false);
      await sleep(900);
      const gone = !JSON.parse(await S.P.evaluate(TOAST_JS)).shown;
      const bad = [];
      if (code !== 200) bad.push(`안쪽 API ${code}`);
      if (!t.shown) bad.push('토스트 안 뜸');
      if (t.pageV || t.pageH) bad.push(`스크롤 ${t.pageV}/${t.pageH}`);
      if (moved.length) bad.push(`움직임 ${moved.slice(0, 3).join(',')}`);
      if (t.coverInput) bad.push(`입력칸 덮음 ${t.coverInput}`);
      if (!gone) bad.push('끄고도 남음');
      n += 1; if (bad.length) fail += 1;
      rows.push(`| ${eng} | ${en} | ${scn} | ${t.shown ? (t.rect ?? []).join(',') : '없음'} | ${t.pageV}/${t.pageH} | ${moved.length} | ${t.coverInput ?? '-'} | ${gone ? '○' : '✗'} | ${bad.join(' · ') || '통과'} |`);
    } catch (e) { n += 1; fail += 1; rows.push(`| ${eng} | ${en} | ${scn} | | | | | | 오류 ${String(e.message).slice(0, 80)} 미측정 |`); }
    finally { await S?.close().catch(() => {}); }
  }
  rows.unshift(`R147 2부 점검 공지 토스트(${T}) — 칸 ${n} · 걸림 ${fail}`, '');
  writeTable(tdir(ROOT), `${T}-notice${process.env.R147_SUFFIX ?? ''}.md`, rows);
  console.log(`[r147 notice] ${T} 칸 ${n} 걸림 ${fail}`);
}

// G — 혼자 하기 + 키보드: 입력칸 아래 ~ 보이는 영역 아래 끝 빈 띠 ↔ 옆 여백(같은 토큰이면 그대로 — R146 기록만)
async function partG(ctx) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  const rows = ['| 엔진 | 기기 | 입력칸 아래 빈 띠(px) | 왼쪽 여백 · 오른쪽 여백(px) | 판(.solo-play) 아래 안쪽 여백 | 같은 값인가 |', '|---|---|---|---|---|---|'];
  for (const eng of engines()) for (const en of envsOr(['m360', 'm360s'])) {
    let S = null;
    try {
      S = await openScene(ctx, eng, en, 'solo');
      await kbUp(S.P, '[data-solo-input]');
      await sleep(800);
      const g = JSON.parse(await S.P.evaluate(`JSON.stringify((() => { const vv = visualViewport; const i = document.querySelector('[data-solo-input]').closest('.solo-input') || document.querySelector('[data-solo-input]'); const r = i.getBoundingClientRect(); const play = document.querySelector('.solo-play'); const pr = play.getBoundingClientRect(); return { below: Math.round(vv.offsetTop + vv.height - r.bottom), left: Math.round(r.left), right: Math.round(innerWidth - r.right), padB: getComputedStyle(play).paddingBottom, playB: Math.round(vv.offsetTop + vv.height - pr.bottom) }; })())`));
      rows.push(`| ${eng} | ${en} | ${g.below} | ${g.left} · ${g.right} | ${g.padB} (판 아래 ${g.playB}) | ${Math.abs(g.below - g.left) <= 2 ? '같음(그대로)' : '다름'} |`);
    } catch (e) { rows.push(`| ${eng} | ${en} | 오류 ${String(e.message).slice(0, 60)} | | | |`); }
    finally { await S?.close().catch(() => {}); }
  }
  writeTable(tdir(ROOT), `${T}-g${process.env.R147_SUFFIX ?? ''}.md`, rows);
  console.log(`[r147 g] ${T}`);
}

// H 사진 — 흐린 글 전후 짝(파스텔 · 밤 · 아이폰 SE 360×600 · PC 1280×720): 첫 화면 · ☰ 메뉴 · 설정 창 · 방 대기 · 방 설정 창 · 혼자 하기 시작
//   (퀴즈 판 · 정답 공개 · 결과는 화면 목록 사진 docs/design/r143/r147cat1 · r147dimbefore-every 를 쓴다) · 사진만 — 표 없음
async function partDimShot(ctx) {
  const { ROOT, BASE, sleep } = ctx;
  const dir = path.join(sdir(ROOT), 'dimshot');
  const setT = async (P, t) => { await P.evaluate(`document.documentElement.dataset.theme = '${t}'`); await sleep(200); };
  for (const en of envsOr(['m360s', 'pc'])) for (const th of ['pastel', 'night']) {
    const eng = 'chromium';
    let P = null, S = null;
    try {
      P = await openPage(eng, en, `r147-dim-${en}-${th}`, { base: BASE });
      await signUpApi(P, BASE, `${ctx.ACCOUNT_PREFIX}_dm${stamp()}`.toLowerCase(), `흐린글${stamp()}`.slice(0, 10));
      await P.goto(`${BASE}/`);
      await P.waitFor("document.querySelector('[data-gb-together]') !== null", 10000);
      await setT(P, th); await sleep(400);
      await shot(P, dir, `${en}-${th}-home`);
      await P.tap('#gb-menu-btn'); await P.waitFor("document.querySelector('.menu-item') !== null", 4000); await sleep(300);
      await shot(P, dir, `${en}-${th}-menu`);
      await P.tap('[data-menu="settings"]'); await sleep(700);
      await shot(P, dir, `${en}-${th}-settings`);
      await P.pw.keyboard.press('Escape').catch(() => {}); await sleep(300);
      await P.goto(`${BASE}/`); await P.waitFor("document.querySelector('[data-gb-solo]') !== null", 10000);
      await setT(P, th);
      await P.tap('[data-gb-solo]'); await P.waitFor("document.querySelector('[data-solo-start]') !== null", 8000); await sleep(600);
      await shot(P, dir, `${en}-${th}-solo-start`);
      S = await openScene(ctx, eng, en, 'lobby');
      await setT(S.P, th); await sleep(400);
      await shot(S.P, dir, `${en}-${th}-lobby`);
      await S.P.evaluate("document.querySelector('[data-sum]')?.click()"); await sleep(800);
      await shot(S.P, dir, `${en}-${th}-room-settings`);
    } catch (e) { console.log(`[r147 dimshot] ${en} ${th} 오류 ${e.message}`); }
    finally { await P?.close().catch(() => {}); await S?.close().catch(() => {}); }
  }
  console.log(`[r147 dimshot] ${TAG()} 사진 ${dir}`);
}

// gpt 지적(R147 사진 검수 1순위) — 혼자 하기 PC 정답 공개: 긴 해설이 두 줄 칸 안 스크롤로 잘리고 [다음] 줄 아래가 빔
//   가장 긴 해설 문항(/debug/solo-next) × PC 네 크기 × 두 엔진: 해설 칸이 다 보이나(scrollHeight ≤ clientHeight) · [다음] 줄 아래 빈 높이 · 카드 안 자식 높이
const SOLO_REV_JS = `JSON.stringify((() => { const c = document.querySelector('[data-solo-q]'); if (!c) return null; const cr = c.getBoundingClientRect(); const cs = getComputedStyle(c); const kids = [...c.children].filter((k) => k.getClientRects().length).map((k) => { const r = k.getBoundingClientRect(); return { k: String(k.className).split(' ').slice(0, 2).join('.'), top: Math.round(r.top - cr.top), h: Math.round(r.height), sh: k.scrollHeight, ch: k.clientHeight }; }); const ex = c.querySelector('.solo-reveal-big'); const act = c.querySelector('.solo-explain-actions'); const ar = act?.getBoundingClientRect(); return { cardH: Math.round(cr.height), padB: cs.paddingBottom, below: ar ? Math.round(cr.bottom - parseFloat(cs.paddingBottom) - ar.bottom) : null, exCut: ex ? ex.scrollHeight - ex.clientHeight : null, kids, page: Math.max(0, document.scrollingElement.scrollHeight - innerHeight) }; })())`;
async function partSoloReveal(ctx) {
  const { ROOT, BASE, sleep } = ctx;
  const T = TAG();
  const longEx = await ctx.withPg(async (c) => (await c.query(`SELECT id FROM questions WHERE status = 'approved' AND is_active AND question_type = 'short_answer' AND explanation IS NOT NULL ORDER BY length(explanation) DESC LIMIT 1`)).rows[0]?.id);
  const rows = [`R147 혼자 하기 PC 정답 공개 가장 긴 해설(문항 ${longEx}) — 해설 잘림(scrollHeight − clientHeight) · [다음] 줄 아래 빈 높이`, '', '| 엔진 | 크기 | 카드 높이 | 해설 잘림 px | [다음] 아래 빈 높이 | 화면 스크롤 | 판정 | 자식(위 · 높이) |', '|---|---|---|---|---|---|---|---|'];
  let n = 0, fail = 0;
  for (const eng of engines()) for (const en of envsOr(['pc', 'lap', 'pc-z125', 'pc-z150'])) {
    let S = null;
    try {
      S = await openScene(ctx, eng, en, 'solo-start');
      const acc = await S.P.evaluate("fetch('/api/auth/me').then((r) => r.json()).then((j) => j?.account?.accountId ?? null)");
      await fetch(`${BASE}/debug/solo-next`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ accountId: acc, ids: [String(longEx), String(longEx)] }) }).catch(() => {});
      await S.P.tap('[data-solo-start]');
      await S.P.waitFor("document.querySelector('[data-solo-q]')?.dataset.soloPhase === 'question' && !!document.querySelector('[data-solo-q] .q-text')", 20000);
      await sleep(800);
      let rev = false;
      for (let t = 0; t < 4 && !rev; t += 1) {
        for (let i = 0; i < 2; i += 1) { await S.P.evaluate("document.querySelector('[data-solo-giveup]')?.click()"); await sleep(500); }
        rev = await S.P.waitFor("document.querySelector('[data-solo-reveal]') !== null", 4000);
      }
      if (!rev) throw new Error('정답 공개로 못 감');
      await sleep(900);
      const d = JSON.parse(await S.P.evaluate(SOLO_REV_JS));
      await shot(S.P, path.join(sdir(ROOT), 'soloreveal'), `${eng}-${en}`);
      const bad = [];
      if (d.exCut > 1) bad.push(`해설 잘림 ${d.exCut}`);
      // [다음] 아래 빈 높이 = '일시정지됨' 줄 자리(R135 — 늘 잡아 둠)라 기록만
      if (d.page) bad.push(`화면 스크롤 ${d.page}`);
      n += 1; if (bad.length) fail += 1;
      rows.push(`| ${eng} | ${en} | ${d.cardH} | ${d.exCut} | ${d.below} | ${d.page} | ${bad.join(' · ') || '통과'} | ${d.kids.map((k) => `${k.k} ${k.top}·${k.h}${k.sh > k.ch + 1 ? `(sh${k.sh})` : ''}`).join(' / ')} |`);
    } catch (e) { n += 1; fail += 1; rows.push(`| ${eng} | ${en} | | | | | 오류 ${String(e.message).slice(0, 60)} 미측정 | |`); }
    finally { await S?.close().catch(() => {}); }
  }
  rows[0] += ` — 칸 ${n} · 걸림 ${fail}`;
  writeTable(tdir(ROOT), `${T}-soloreveal${process.env.R147_SUFFIX ?? ''}.md`, rows);
  console.log(`[r147 soloreveal] ${T} 칸 ${n} 걸림 ${fail}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// topic — 많이 말하기 · 겹치면 무효(주제 판)의 가장 긴 주제 이름 + 가장 긴 범위 글 × 휴대폰 넷 × 키보드 올림/내림
//   R147 1부 끝 점검 kbsheet 가 무작위로 "대한민국 시군구(시도 포함)"(이름 15자 · 범위 50자)를 뽑아 아이폰 SE + 키보드에서
//   "내가 낸 답 n개" 줄이 판 밖으로 36px 넘쳤다(R146 끝 점검은 짧은 주제라 통과) — 무작위에 맡기지 않고 가장 긴 글로 바꿔 잰다(C 의 '599초' 와 같은 법)
//   글은 data/minigame/topics/*.json 에서 이름 길이 · 범위 길이가 가장 긴 것 · 내 답 칩 8개(칸 안 스크롤 칸)
// ─────────────────────────────────────────────────────────────────────────────
const LONG_TOPIC = { name: '대한민국 시군구(시도 포함)', scope: "서울시 · 대구광역시 · 제주시 · 분당구도 됩니다 · 서구 · 중구는 '부산 서구' 처럼" };
const TOPIC_FILL_JS = `(() => {
  const st = document.querySelector('.topic-stage'); if (!st) return false;
  const s = st.querySelector('.topic-title strong'); if (s) s.textContent = ${JSON.stringify(LONG_TOPIC.name)};
  let sc = st.querySelector('.topic-scope');
  if (!sc) { sc = document.createElement('p'); sc.className = 'topic-scope dim'; sc.setAttribute('data-topic-scope', ''); st.querySelector('.topic-title').after(sc); }
  sc.textContent = ${JSON.stringify(LONG_TOPIC.scope)};
  const chips = st.querySelector('.topic-chips');
  if (chips && !chips.children.length) for (const w of ['서울시', '부산 서구', '대구광역시', '제주시', '분당구', '수원시', '창원시', '고양시']) { const c = document.createElement('span'); c.className = 'topic-chip ok'; c.textContent = w; chips.appendChild(c); }
  return true;
})()`;
const LONG_EST = '현존하는 가장 오래된 금속활자본 「직지」(백운화상초록불조직지심체요절)가 청주 흥덕사에서 인쇄된 해는?';
// 얼마나 될까(어림) — 그림 옆 글 칸에서 가장 높이 접히는 문제 글(56자 · 끊기지 않는 긴 덩어리 '(백운화상초록불조직지심체요절)' — 글자 수 가장 긴 62자 TGV 문제는 통과 · 직지 문제가 1부 덧 kbsheet 에서 9px 넘침) · 그림 있는 판에서 글만 바꾼다
const EST_FILL_JS = `(() => { const n = document.querySelector('.quiz-estimate .quiz-name'); if (!n) return false; n.textContent = ${JSON.stringify(LONG_EST)}; return !!document.querySelector('.quiz-estimate .quiz-pic, .quiz-estimate img'); })()`;
const TOPIC_BOX_JS = `JSON.stringify((() => { const o = {}; for (const [k, s] of [['title', '.topic-title'], ['scope', '.topic-scope'], ['form', '.quiz-stage .topic-form, .quiz-stage form, .quiz-stage .quiz-num'], ['help', '.topic-fb'], ['mine', '.topic-mine'], ['qtext', '.quiz-estimate .quiz-q-text'], ['stage', '.quiz-stage'], ['card', '.mg-card']]) { const e = document.querySelector(s); if (!e || !e.getClientRects().length) { o[k] = null; continue; } const r = e.getBoundingClientRect(); o[k] = [Math.round(r.top), Math.round(r.height), e.scrollHeight > e.clientHeight + 1 ? 'S' : '']; } return o; })())`;
async function partTopic(ctx) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  const envs = envsOr(['m360s', 'm360', 'm390', 'fold-c']);
  const keys = process.env.R147_MG ? process.env.R147_MG.split(',') : ['many', 'unique', 'estimate'];
  const { measure } = await import('./ui-check-r146.mjs');
  const rows = ['| 엔진 | 기기 | 게임 | 키보드 | 덩어리(위 · 높이 · S=칸 안 스크롤) | 판정 |', '|---|---|---|---|---|---|'];
  let n = 0, fail = 0;
  for (const eng of engines()) for (const en of envs) for (const key of keys) {
    let r = null;
    try {
      r = await rig(ctx, { kind: 'quiz', n: 3, engine: eng, env: en, tag: `t7${key.slice(0, 2)}`, chat: 2 });
      const ok = await toMinigame(ctx, r, key, 'play');
      if (!ok) throw new Error('판 단계 못 감');
      await sleep(700);
      const FILL = key === 'estimate' ? EST_FILL_JS : TOPIC_FILL_JS;
      const hasPic = await r.P.evaluate(FILL);
      if (key !== 'estimate' && !hasPic) throw new Error('주제 판 없음');
      for (const k of ['up', 'down']) {
        if (k === 'up') await kbUp(r.P, '.mg-card input:not([type=range]):not([disabled])');
        else await kbDown(r.P);
        await sleep(700);
        await r.P.evaluate(FILL);
        await sleep(300);
        const { bad } = await measure(r.P, k === 'up');
        const B = JSON.parse(await r.P.evaluate(TOPIC_BOX_JS));
        n += 1; if (bad.length) fail += 1;
        await shot(r.P, path.join(sdir(ROOT), 'topic'), `${eng}-${en}-${key}-${k}`);
        rows.push(`| ${eng} | ${en} | ${key}${key === 'estimate' ? (hasPic ? '(그림)' : '(그림 없음)') : ''} | ${k === 'up' ? '올림' : '내림'} | ${Object.entries(B).map(([a, v]) => `${a} ${v ? v.join('/') : '-'}`).join(' · ')} | ${bad.join(' · ') || '통과'} |`);
      }
    } catch (e) { n += 1; fail += 1; rows.push(`| ${eng} | ${en} | ${key} | | 오류 ${String(e.message).slice(0, 80)} | 미측정 |`); }
    finally { await r?.close().catch(() => {}); }
  }
  rows.unshift(`R147 topic 주제 판 가장 긴 글(${T}) — 칸 ${n} · 걸림 ${fail} · 이름 "${LONG_TOPIC.name}" · 범위 ${LONG_TOPIC.scope.length}자 · 내 답 칩 8 · 어림 문제 ${LONG_EST.length}자`, '');
  writeTable(tdir(ROOT), `${T}-topic${process.env.R147_SUFFIX ?? ''}.md`, rows);
  console.log(`[r147 topic] ${T} 칸 ${n} 걸림 ${fail}`);
}

export async function r147Flow(ctx, partArg) {
  const parts = partArg.split(',');
  mkdirSync(tdir(ctx.ROOT), { recursive: true });
  try {
    if (parts.includes('a')) await partA(ctx);
    if (parts.includes('b')) await partB(ctx);
    if (parts.includes('c')) await partC(ctx);
    if (parts.includes('d')) await partD(ctx);
    if (parts.includes('f')) await partF(ctx);
    if (parts.includes('e')) await partE(ctx);
    if (parts.includes('g')) await partG(ctx);
    if (parts.includes('notice')) await partNotice(ctx);
    if (parts.includes('longdiag')) await partLongDiag(ctx);
    if (parts.includes('dimshot')) await partDimShot(ctx);
    if (parts.includes('soloreveal')) await partSoloReveal(ctx);
    if (parts.includes('topic')) await partTopic(ctx);
  } finally {
    await closeAll();
  }
}
void ENVS; void kb; void sceneLine; void goScene;
