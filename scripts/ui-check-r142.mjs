// =============================================================================
// ★★★ R142 — 찬종 12-06 사진 19장 + 캐치마인드 · 라이어 동작(`ui-check --r142=bj,draw,liar,home,room,dots,rules` · SHOT_DIR=r142 · R142_TAG=before|after)
//   표 tmp/r142/<tag>-<part>.md · 게이트 A(정렬 · 여백 — ui-check-align.mjs)는 부분마다 상태 × 크기로 같이 잰다(tmp/r142/<tag>-align.md 에 쌓음)
//   서버(ui-check.mjs 가 --r142 일 때 넣는다): GONGBANG=1 SOLO=1 BELT=1 MINIGAME_TEST_STEP=1 · 단계 ×20 · LIAR_SCALE 20 · DRAW_REVEAL_MS 길게
// =============================================================================
import { appendFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { GATE_SIZES, SCROLL_JS, sockBot } from './ui-check-r139.mjs';
import { ALIGN_HEAD, alignAt } from './ui-check-align.mjs';
import { KBX } from './ui-check-r141-parts.mjs';
import { harness, gbCreateRoom } from './ui-check-r141.mjs';

export const TAG = () => process.env.R142_TAG ?? 'after';
const SZ = Object.fromEntries([...GATE_SIZES, { w: 360, h: 640, n: 'm360g', pc: false }].map((s) => [s.n, s]));
const SIZES5 = ['m360s', 'm360g', 'm390', 'pc', 'lap'];
const SIZES6 = [...SIZES5, 'm360g']; // 360×640 = m360g (다섯 크기에 이미 있음)
const stamp = () => Date.now().toString(36).slice(-3);

function dir(ROOT) {
  const d = path.join(ROOT, 'tmp', 'r142');
  mkdirSync(d, { recursive: true });
  return d;
}
export function table(ROOT, part, rows) {
  writeFileSync(path.join(dir(ROOT), `${TAG()}-${part}.md`), rows.join('\n') + '\n');
}
const alignRows = [];
const alignBad = [];
function alignFlush(ROOT) {
  const f = path.join(dir(ROOT), `${TAG()}-align.md`);
  if (!existsSync(f)) writeFileSync(f, ALIGN_HEAD.join('\n') + '\n');
  if (alignRows.length) appendFileSync(f, alignRows.splice(0).join('\n') + '\n');
}
/** 상태 하나 × 크기들: 게이트 A + 스크롤 + (사진) */
async function at(ctx, H, screen, sizes, spec, { shot = null, shotSizes = null, extra = null } = {}) {
  const { touchDevice, sleep, snap } = ctx;
  const res = [];
  for (const zn of sizes) {
    const z = SZ[zn];
    await touchDevice(H, z.w, z.h, !z.pc);
    await sleep(380);
    const a = spec ? await alignAt(H, screen, zn, spec, alignRows, alignBad) : null;
    const sc = JSON.parse(await H.evaluate(SCROLL_JS));
    const ex = extra ? JSON.parse(await H.evaluate(extra)) : null;
    res.push({ zn, a, sc, ex });
    if (shot && (!shotSizes || shotSizes.includes(zn))) await snap(H, `${shot}-${TAG()}-${zn}`);
  }
  return res;
}

// ─────────────────────────────────────────────────────────────────────────────
// 블랙잭(D7) — 3판 머리 · 설명 화면 · 결과 줄 열(카드 · 합계 · 결과 · 포인트) · 문양 가운데
// ─────────────────────────────────────────────────────────────────────────────
const BJ_RESULT_SPEC = {
  root: '.mg-card',
  checks: [
    { k: 'A2', rows: '.bj-rows .bj-row', col: '.bj-row-cards', edge: 'left', name: '카드 칸' },
    { k: 'A2', rows: '.bj-rows .bj-row', col: '.bj-row-total', edge: 'right', name: '합계 칸' },
    { k: 'A2', rows: '.bj-rows .bj-row', col: '.bj-row-out', edge: 'left', name: '결과 칸' },
    { k: 'A2', rows: '.bj-rows .bj-row', col: '.mg-reward', edge: 'right', name: '포인트 칸' },
    { k: 'A1', row: '.bj-rows .bj-row', items: ':scope > *' },
    { k: 'A8', els: '.bj-rows .bj-row > *' },
  ],
};
const BJ_GLYPH_JS = `JSON.stringify([...document.querySelectorAll('.pc-card:not(.back)')].slice(0, 12).map((c) => { const m = c.querySelector('.pc-md'); if (!m) return null; const a = c.getBoundingClientRect(), b = m.getBoundingClientRect(); return Math.round(Math.max(Math.abs((a.left + a.right) / 2 - (b.left + b.right) / 2), Math.abs((a.top + a.bottom) / 2 - (b.top + b.bottom) / 2)) * 10) / 10; }).filter((x) => x !== null))`;
const MG_HEAD_JS = `JSON.stringify({ round: document.querySelector('.mg-card .mg-round, .mg-card [data-mg-round]')?.innerText ?? null, rules: document.querySelector('.mg-card')?.dataset.phase ?? '', ruleText: document.querySelector('.mg-card .mg-rules, .mg-card [data-mg-rules]')?.innerText?.replace(/\\s+/g, ' ') ?? null })`;

async function partBj(ctx) {
  const { ROOT, sleep, record } = ctx;
  const out = ['| 인원 | 장면 | 크기 | 스크롤 | 문양 가운데 어긋남 최대 | 머리 판 | 게이트 A |', '|---|---|---|---|---|---|---|'];
  for (const n of (process.env.R142_BJ_N ?? '3,10').split(',').map(Number)) {
    const h = await harness(ctx, `bj${stamp()}`, n);
    if (!(await h.open('blackjack'))) { record(`R142 D7 블랙잭 ${n}명 — 안 나옴`, false); h.close(); continue; }
    const heads = [];
    for (let round = 1; round <= 3; round += 1) {
      for (let g = 0; g < 6 && (await h.phaseNow()) !== 'play'; g += 1) {
        const ph = await h.phaseNow();
        if (ph === 'rules' && round === 1) {
          await sleep(500);
          const r = await at(ctx, h.H, `블랙잭 설명 ${n}명`, n === 3 ? SIZES5 : ['m360s', 'pc'], { root: '.mg-card', checks: [{ k: 'A3', el: '.mg-card .mg-rules', within: '.mg-card' }] }, { shot: `bj-rules-${n}p`, extra: MG_HEAD_JS });
          for (const x of r) out.push(`| ${n} | 설명 | ${x.zn} | ${x.sc.ok ? '0' : '✗'} | — | ${x.ex?.round ?? '—'} | ${x.a.fails.length ? `✗ ${x.a.fails.length}` : '✓'} |`);
        }
        if (ph === 'final') break;
        await h.step(ph);
      }
      if ((await h.phaseNow()) !== 'play') break;
      heads.push(JSON.parse(await h.H.evaluate(MG_HEAD_JS)).round);
      // 결과 줄이 다양하게: 사람마다 장 수 다른 손
      const hands = Array.from({ length: n }, (_, i) => [['AS'], ['10H', '9D'], ['2C', '3D', '4H', '5S'], ['KH', 'QD', '5C'], ['2S', '2D', '3C', '3H', '4D', '5H']][i % 5]);
      h.M.emit('minigame.testBlackjack', { dealer: ['9S', '8C'], hands, deck: ['2C', '3C', '4C', '5C', '6C', '7C', '8C'], status: hands.map(() => 'stand') });
      await sleep(500);
      if (round === 1) {
        const r = await at(ctx, h.H, `블랙잭 판 ${n}명`, n === 3 ? SIZES5 : ['m360s', 'pc'], null, { shot: `bj-play-${n}p`, extra: BJ_GLYPH_JS });
        for (const x of r) out.push(`| ${n} | 판 ${round} | ${x.zn} | ${x.sc.ok ? '0' : '✗'} | ${Math.max(0, ...(x.ex ?? []))} | ${heads.at(-1)} | — |`);
      }
      await h.step('play');
      await sleep(600 + 600 * 7);
      if (round === 1 || round === 3) {
        const r = await at(ctx, h.H, `블랙잭 결과 ${n}명 판${round}`, n === 3 ? SIZES5 : ['m360s', 'm360g', 'pc'], BJ_RESULT_SPEC, { shot: `bj-result-${n}p-r${round}`, extra: BJ_GLYPH_JS });
        for (const x of r) out.push(`| ${n} | 결과 ${round} | ${x.zn} | ${x.sc.ok ? '0' : '✗'} | ${Math.max(0, ...(x.ex ?? []))} | ${heads.at(-1)} | ${x.a.fails.length ? `✗ ${x.a.fails.map((f) => f.k + ' ' + f.what).slice(0, 3).join(' / ')}` : '✓'} |`);
      }
      await h.step(await h.phaseNow());
      await sleep(400);
    }
    record(`★★★ R142 D7 블랙잭 ${n}명 — 머리 "1 / 3판" … 세 판(${heads.join(' · ')})`, heads.length === 3, JSON.stringify(heads));
    await h.toLobby();
    h.close();
  }
  table(ROOT, 'bj', out);
  alignFlush(ROOT);
}

// ─────────────────────────────────────────────────────────────────────────────
// 캐치마인드(E · D9 · D10 · D11 · D12) — 사람 H(맞히는 사람 → 그리는 사람) + 봇
// ─────────────────────────────────────────────────────────────────────────────
const DRAW_TOOLS_SPEC = { root: '.draw-card', checks: [{ k: 'A1', row: '.draw-toolrow', items: ':scope > button, :scope > .draw-tool, :scope > span > button, :scope > * > button' }, { k: 'A8', els: '.draw-toolrow button' }] };
const KING_RESULT_SPEC = {
  root: '.result-card',
  checks: [
    { k: 'A2', rows: '.ranking li, .draw-king-line', col: '.avatar, .av', edge: 'left', name: '프사', sameLeft: true },
    { k: 'A2', rows: '.ranking li, .draw-king-line', col: '.nick, .draw-king-nick', edge: 'left', name: '닉네임', sameLeft: true },
    { k: 'A2', rows: '.ranking li, .draw-king-line', col: '.score, .draw-king-pic', edge: 'right', name: '오른쪽 끝', sameRight: true },
    { k: 'A4', a: '.ranking', b: '.draw-king-line', tokenOf: '.result-card' },
  ],
};
const TIMER_JS = `JSON.stringify((() => { const c = document.querySelector('.draw-card'); if (!c) return null; const vis = (e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden'; return { num: [...document.querySelectorAll('[data-draw-left], .draw-left')].filter(vis).map((e) => Math.round(e.getBoundingClientRect().top)), bar: [...document.querySelectorAll('.draw-timebar')].filter(vis).map((e) => Math.round(e.getBoundingClientRect().top)), dots: [...document.querySelectorAll('.draw-card .next-dots')].filter(vis).length }; })())`;
const REROLL_JS = `JSON.stringify((() => { const b = document.querySelector('[data-draw-reroll]'); if (!b) return null; const c = b.querySelector('.draw-reroll-cost'); if (!c) return { cost: null, text: b.innerText.trim() }; const cs = getComputedStyle(c); const r = c.getBoundingClientRect(); let clip = 0; for (let p = c.parentElement; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (s.overflow !== 'visible') { const pr = p.getBoundingClientRect(); clip = Math.max(clip, pr.left - r.left, r.right - pr.right, pr.top - r.top, r.bottom - pr.bottom); } } return { cost: c.innerText, color: cs.color, bg: cs.backgroundColor, clip: Math.round(clip), w: Math.round(r.width), h: Math.round(r.height) }; })())`;
const COLOR_JS = `JSON.stringify((() => { const pop = document.querySelector('.draw-color-pop'); if (!pop) return null; return [...pop.querySelectorAll('button')].filter((b) => b.getClientRects().length).map((b) => { const cs = getComputedStyle(b); const sw = b.querySelector('span, i'); return { bg: cs.backgroundColor, img: cs.backgroundImage.slice(0, 30), sw: sw ? getComputedStyle(sw).backgroundColor : null, lbl: (b.getAttribute('aria-label') || '').slice(0, 10) }; }); })())`;

async function partDraw(ctx) {
  const { browser, BASE, ROOT, sleep, record, newPage, signUp, touchDevice, snap, realClick } = ctx;
  const out = [];
  const n = Number(process.env.R142_DRAW_N ?? 4);
  const st = stamp();
  const M = await sockBot(ctx, `d2m${st}`, `방장캐치${st}`.slice(0, 10));
  const room = await new Promise((r) => { M.once('room.state', (s) => r(s.room)); M.emit('room.create', { title: 'R142 캐치', kind: 'draw', maxPlayers: 10 }); });
  const bots = [M];
  for (let i = 0; i < n - 2; i += 1) {
    const b = await sockBot(ctx, `d2b${i}${st}`, `그림봇${n}${i}${st}`.slice(0, 10));
    b.emit('room.join', { roomId: room.code });
    bots.push(b);
    await sleep(80);
  }
  for (const b of bots) b.on('draw.state', (p) => p.draw && (b.dv = p.draw));
  const H = await newPage(browser, `r142draw${st}`, true);
  await touchDevice(H, 1280, 720, false);
  await signUp(H, `d2h${st}`, `사람캐치${st}`.slice(0, 10));
  await H.goto(`${BASE}/r/${room.code}`);
  await H.waitFor("document.querySelector('.stage') !== null", 10000);
  await sleep(600);
  const hId = await H.evaluate("fetch('/api/auth/me').then((r) => r.ok ? r.json() : null).then((j) => j?.account?.accountId ?? null).catch(() => null)");
  M.emit('lobby.updateSettings', { questionCount: 5, mode: 'draw', minigameRounds: 10 });
  await sleep(500);
  // E1 — 입력칸이 다시 만들어지는지 · 포커스가 빠지는지(판 상태가 바뀌는 길을 따라 기록)
  await H.evaluate("(() => { window.__e1 = { blur: 0, swaps: 0, focusLost: [] }; const mark = () => { const i = document.querySelector('[data-chat-input]'); if (i && !i.__e1) { if (window.__e1.had) window.__e1.swaps += 1; window.__e1.had = true; i.__e1 = 1; i.addEventListener('blur', () => { window.__e1.blur += 1; setTimeout(() => { const a = document.activeElement; window.__e1.focusLost.push((a?.tagName ?? '-') + '.' + String(a?.className ?? '').split(' ')[0]); }, 0); }); } }; mark(); window.__e1.mo = new MutationObserver(mark); window.__e1.mo.observe(document.body, { subtree: true, childList: true }); })()");
  await H.evaluate("document.querySelector('[data-chat-input]')?.focus()");
  M.emit('game.start', {});
  await H.waitFor("document.querySelector('.draw-card') !== null", 15000);
  await sleep(600);
  const dv = () => M.dv;
  const step = () => M.emit('draw.testStep', {});
  // 첫 그림: 봇이 그림 · H = 맞히는 사람 → 타이머 자리(E4) · 정답 든 글(E3 — 맞히는 사람은 정답 = 맞힘이라 생략)
  const timer = [];
  for (const zn of ['pc', 'm360g', 'm360s']) {
    const z = SZ[zn];
    await touchDevice(H, z.w, z.h, !z.pc);
    await sleep(380);
    timer.push({ who: '맞히는 사람', zn, ...JSON.parse(await H.evaluate(TIMER_JS)) });
    await snap(H, `draw-guesser-${TAG()}-${zn}`);
  }
  // 한/영(E1) — 판이 바뀌는 길: 정답 알림 → 다음 그림
  await H.evaluate("document.querySelector('[data-chat-input]')?.focus()");
  step();
  await sleep(1200);
  // 다음 차례를 H 로
  M.emit('draw.testNextDrawer', { target: hId });
  step();
  await H.waitFor("document.querySelector('[data-draw-canvas]')?.classList.contains('can')", 15000).catch(() => false);
  await sleep(600);
  // 그리는 사람: 도구 줄(D10) · 타이머(E4) · 다른 제시어(E5 무료) · 색 창(D11)
  for (const zn of ['pc', 'lap', 'm360g', 'm360s']) {
    const z = SZ[zn];
    await touchDevice(H, z.w, z.h, !z.pc);
    await sleep(380);
    await alignAt(H, `캐치 그리는 사람 도구 줄`, zn, DRAW_TOOLS_SPEC, alignRows, alignBad);
    timer.push({ who: '그리는 사람', zn, ...JSON.parse(await H.evaluate(TIMER_JS)) });
    out.push({ k: 'reroll-free', zn, v: JSON.parse(await H.evaluate(REROLL_JS)) });
    await snap(H, `draw-drawer-${TAG()}-${zn}`);
  }
  // E1 — PC: 채팅 칸에 초점이 있을 때 도구 · 굵기 · 힌트 단추 · 그림판을 진짜로 눌러도 초점이 채팅 칸에 남는가(한/영 키가 듣는 곳)
  await touchDevice(H, 1280, 720, false);
  await sleep(300);
  const e1keep = [];
  for (const sel of ['.draw-toolrow button', '.draw-toolrow .draw-width', '[data-draw-hint-btn="topic"]', '[data-draw-canvas]']) {
    await H.evaluate("document.querySelector('[data-chat-input]')?.focus()");
    await sleep(80);
    await realClick(H, sel).catch(() => null);
    await sleep(150);
    e1keep.push([sel, await H.evaluate("document.activeElement?.matches('[data-chat-input]') ?? false")]);
  }
  record(`★★★ R142 E1 PC — 판 단추 · 그림판을 눌러도 초점은 채팅 칸(한/영 키가 듣는 곳)`, e1keep.every(([, v]) => v), JSON.stringify(e1keep));
  out.push({ k: 'e1-keep', v: e1keep });
  // 다른 제시어 한 번(무료) → 3P 딱지가 보이는지
  await touchDevice(H, 1280, 720, false);
  await sleep(300);
  await realClick(H, '[data-draw-reroll]').catch(() => null);
  await sleep(500);
  await H.evaluate("document.querySelector('.confirm-actions .primary, [data-confirm-ok]')?.click()");
  await sleep(500);
  for (const zn of ['pc', 'm360g']) {
    const z = SZ[zn];
    await touchDevice(H, z.w, z.h, !z.pc);
    await sleep(380);
    out.push({ k: 'reroll-paid', zn, v: JSON.parse(await H.evaluate(REROLL_JS)) });
    await snap(H, `draw-reroll-paid-${TAG()}-${zn}`);
  }
  // E2 — 초성 → 글자 수 비활성
  await touchDevice(H, 1280, 720, false);
  await sleep(300);
  await H.evaluate("document.querySelector('[data-draw-hint-btn=\"initial\"]')?.click()");
  await sleep(500);
  const e2 = JSON.parse(await H.evaluate("JSON.stringify({ len: document.querySelector('[data-draw-hint-btn=\"length\"]')?.disabled ?? null, blocked: document.querySelector('[data-draw-hint-btn=\"length\"]')?.dataset.drawHintBlocked ?? null, ini: document.querySelector('[data-draw-hint-btn=\"initial\"]')?.disabled ?? null })"));
  record(`★★★ R142 E2 초성 공개 뒤 [글자 수] 비활성`, e2.len === true && e2.blocked === '1', JSON.stringify(e2));
  await snap(H, `draw-e2-hints-${TAG()}-pc`);
  // E3 — 그리는 사람이 정답을 친다 → 내 채팅 칸에 안내 한 줄(PC 기록 · 휴대폰 말풍선)
  const kw = dv()?.keyword ?? (await H.evaluate("document.querySelector('[data-draw-keyword]')?.innerText ?? ''"));
  const typeSend = async (text) => {
    await H.evaluate(`(() => { const i = document.querySelector('[data-chat-input]'); i.focus(); const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value'); d.set.call(i, ${JSON.stringify(text)}); i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    await sleep(150);
    await H.evaluate("document.querySelector('.send-btn')?.click()");
    await sleep(500);
  };
  await typeSend(`정답은 ${kw}`);
  const e3pc = await H.evaluate("[...document.querySelectorAll('.chat-system')].some((e) => e.innerText.includes('정답이 들어간 말은 보낼 수 없어요'))");
  await snap(H, `draw-e3-pc-${TAG()}`);
  await touchDevice(H, 360, 640, true);
  await sleep(300);
  await typeSend(`${kw} 맞지`);
  const e3m = await H.evaluate("document.querySelector('[data-draw-bubble-local]') !== null");
  await snap(H, `draw-e3-m360g-${TAG()}`);
  record(`★★★ R142 E3 정답 든 글 — 보낸 사람 채팅 칸에 안내 한 줄(PC ${e3pc} · 휴대폰 말풍선 ${e3m})`, e3pc && e3m, '');
  // 색 창(D11) — 세 테마
  const colors = [];
  for (const theme of ['pastel', 'night', 'office']) {
    await touchDevice(H, 1280, 720, false);
    await ctx.setTheme(H, theme).catch(() => null);
    await sleep(400);
    await H.evaluate("document.querySelector('[data-draw-color-dot]')?.click()");
    await sleep(400);
    colors.push({ theme, zn: 'pc', v: JSON.parse(await H.evaluate(COLOR_JS)) });
    await snap(H, `draw-colorpop-${theme}-${TAG()}-pc`);
    await H.evaluate("document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))");
    await sleep(250);
  }
  await ctx.setTheme(H, 'pastel').catch(() => null);
  // 그림 몇 장 더(그림왕 투표에 그림이 있게) — 봇이 그린다
  for (let r = 0; r < 3; r += 1) {
    step();
    await sleep(900);
    const v = dv();
    if (v?.phase === 'draw' && v.amDrawer !== undefined) {
      const d = bots.find((b) => b.snap?.me?.accountId === v.drawer);
      if (d) d.emit('draw.stroke', { id: `s${r}`, color: '#222222', width: 6, pts: [100, 100, 600, 700, 800, 200] });
    }
    await sleep(400);
    step();
    await sleep(900);
  }
  const e1 = JSON.parse(await H.evaluate("JSON.stringify({ blur: window.__e1.blur, swaps: window.__e1.swaps, lost: window.__e1.focusLost.slice(0, 10) })"));
  out.push({ k: 'e1', v: e1 });
  table(ROOT, 'draw', ['```', JSON.stringify({ timer, out, colors }, null, 1), '```']);
  alignFlush(ROOT);
  for (const b of bots) b.close();
  await H.close();
}

/** 그림왕 투표(D12) · 결과 그림왕 줄(D9) · 혼자 남음(E6) — 인원 여럿 */
async function partKing(ctx) {
  const { browser, BASE, ROOT, sleep, record, newPage, signUp, touchDevice } = ctx;
  for (const n of (process.env.R142_KING_N ?? '3,10').split(',').map(Number)) {
    const st = stamp();
    const M = await sockBot(ctx, `k2m${n}${st}`, `방장왕${n}${st}`.slice(0, 10));
    const room = await new Promise((r) => { M.once('room.state', (s) => r(s.room)); M.emit('room.create', { title: 'R142 그림왕', kind: 'draw', maxPlayers: 10 }); });
    const bots = [M];
    for (let i = 0; i < n - 2; i += 1) {
      const b = await sockBot(ctx, `k2b${n}${i}${st}`, `왕봇${n}${i}닉네임${st}`.slice(0, 10));
      b.emit('room.join', { roomId: room.code });
      bots.push(b);
      await sleep(80);
    }
    for (const b of bots) b.on('draw.state', (p) => p.draw && (b.dv = p.draw));
    const H = await newPage(browser, `r142king${n}${st}`, true);
    await touchDevice(H, 1280, 720, false);
    await signUp(H, `k2h${n}${st}`, `사람왕긴닉${n}${st}`.slice(0, 10));
    await H.goto(`${BASE}/r/${room.code}`);
    await H.waitFor("document.querySelector('.stage') !== null", 10000);
    await sleep(500);
    const rounds = n >= 6 ? 10 : 3;
    M.emit('lobby.updateSettings', { questionCount: 5, mode: 'draw', minigameRounds: rounds });
    await sleep(400);
    for (let i = 0; i < 8; i += 1) { bots[i % bots.length].emit('chat.send', { text: `채팅 ${i + 1} 이거 뭐야`, epoch: null }); await sleep(80); }
    M.emit('game.start', {});
    await H.waitFor("document.querySelector('.draw-card') !== null", 15000);
    for (let r = 0; r < rounds + 2; r += 1) {
      await sleep(500);
      const v = M.dv;
      if (v?.phase === 'king') break;
      if (v?.phase === 'draw') {
        const d = bots.find((b) => b.snap?.me?.accountId === v.drawer);
        if (d) d.emit('draw.stroke', { id: `k${r}`, color: '#3355ff', width: 8, pts: [100, 900, 500, 100, 900, 900, 100, 900] });
        await sleep(300);
        // 맞히는 봇 하나(점수가 고르게)
        const g = bots.find((b) => b.snap?.me?.accountId !== v.drawer);
        if (g && r % 2 === 0) g.emit('chat.send', { text: v.keyword ?? '', epoch: null });
      }
      await sleep(300);
      if (M.dv?.phase === 'king') break;
      M.emit('draw.testStep', {});
      await sleep(700);
      if (M.dv?.phase === 'king') break;
      M.emit('draw.testStep', {});
    }
    const king = await H.waitFor("document.querySelector('[data-draw-phase=\"king\"]') !== null", 15000).catch(() => false);
    if (king) {
      await sleep(500);
      const r = await at(ctx, H, `그림왕 투표 ${n}명`, ['m360s', 'm360g', 'm390', 'pc'], { root: '.draw-king', checks: [{ k: 'A8', els: '.king-av' }] }, {
        shot: `king-vote-${n}p`,
        extra: `JSON.stringify((() => { const t = document.querySelector('.king-tile'); const a = t?.querySelector('.king-av'); const tr = t?.getBoundingClientRect(); const ar = a?.getBoundingClientRect(); const chat = [...document.querySelectorAll('.chat-card:not([hidden]) .chat-log')].find((e) => e.getClientRects().length); const card = document.querySelector('.draw-king'); const foot = document.querySelector('.king-foot'); return { av: ar ? Math.round(ar.width) : null, inset: tr && ar ? [Math.round(ar.left - tr.left), Math.round(ar.top - tr.top)] : null, chatH: chat ? Math.round(chat.getBoundingClientRect().height) : 0, chatLines: chat ? chat.querySelectorAll('.chat-line').length : 0, cardB: card ? Math.round(card.getBoundingClientRect().bottom) : null, footB: foot ? Math.round(foot.getBoundingClientRect().bottom) : null, pages: card?.dataset.kingPages ?? null }; })())`,
      });
      table(ROOT, `king-vote-${n}`, r.map((x) => `| ${x.zn} | 스크롤 ${x.sc.ok ? 0 : '✗'} | 프사 ${x.ex?.av}px 안쪽 ${x.ex?.inset?.join('/')} | 채팅 칸 ${x.ex?.chatH}px | 쪽 ${x.ex?.pages} | A ${x.a.fails.length ? '✗' : '✓'} |`));
      // 봇들이 H 그림이 아닌 것에 투표 → 끝
      const gal = M.dv?.king?.drawings ?? M.dv?.king?.thumbs ?? [];
      for (const b of bots) { const me = b.snap?.me?.accountId; const pick = gal.find((t) => t.drawer !== me); b.emit('draw.kingVote', { no: pick?.no ?? null }); }
      await H.evaluate("document.querySelector('[data-king-skip]')?.click()");
    } else record(`R142 D12 그림왕 투표를 못 봄 ${n}명`, false);
    await H.waitFor("document.querySelector('.result-card') !== null", 20000).catch(() => false);
    await sleep(700);
    await at(ctx, H, `캐치 결과(그림왕 줄) ${n}명`, SIZES5, KING_RESULT_SPEC, { shot: `king-result-${n}p` });
    // E6 — 다시 하기 → 봇이 모두 나가 혼자 → 결과 한 줄
    if (n === 3) {
      M.emit('game.toLobby', {});
      await sleep(800);
      M.emit('game.start', {});
      await H.waitFor("document.querySelector('.draw-card') !== null", 15000).catch(() => false);
      await sleep(600);
      for (const b of bots) { b.emit('room.leave', {}); await sleep(200); }
      const ended = await H.waitFor("document.querySelector('.result-card .info')?.innerText.includes('사람이 모자라 게임이 끝났어요') === true", 8000).catch(() => false);
      record(`★★★ R142 E6 캐치 — 게임 중 혼자가 되면 즉시 결과("사람이 모자라 게임이 끝났어요")`, ended, '');
      await at(ctx, H, '캐치 혼자 남아 끝', ['m360g', 'pc'], { root: '.result-card', checks: [{ k: 'A1', row: '.result-card ol > li', items: ':scope > *' }, { k: 'A2', rows: '.result-card ol > li', col: '.score', edge: 'right', name: '점수 오른쪽 끝' }] }, { shot: 'draw-e6-short' });
    }
    for (const b of bots) b.close();
    await H.close();
  }
  alignFlush(ROOT);
}

// ─────────────────────────────────────────────────────────────────────────────
// 라이어(F1 · F2 · F3 · F4 · F5 · D13 · D14 · C)
// ─────────────────────────────────────────────────────────────────────────────
const POP_JS = `JSON.stringify((() => { const p = document.querySelector('.liar-pop'); if (!p) return null; const b = document.querySelector('.liar-pop-back'); return { sh: p.scrollHeight, ch: p.clientHeight, scroll: p.scrollHeight > p.clientHeight + 1, popH: Math.round(p.getBoundingClientRect().height), backH: b ? Math.round(b.getBoundingClientRect().height) : null, says: p.querySelectorAll('.liar-saybox').length }; })())`;
const CUE_JS = `JSON.stringify((() => { const c = document.querySelector('[data-liar-cue]'); if (!c) return null; const r = c.getBoundingClientRect(); const card = document.querySelector('.liar-card').getBoundingClientRect(); const input = document.querySelector('[data-chat-input]'); const ir = input?.getBoundingClientRect(); const rg = document.createRange(); rg.selectNodeContents(c); const tops = new Set([...rg.getClientRects()].map((x) => Math.round(x.top))); return { text: c.innerText, lines: tops.size, cut: c.scrollWidth > c.clientWidth + 1, mid: Math.round(((r.left + r.right) / 2 - (card.left + card.right) / 2) * 10) / 10, overInput: ir ? r.bottom > ir.top && r.top < ir.bottom : false, focus: document.activeElement?.matches('[data-chat-input]') ?? false }; })())`;
const LIAR_VOTE_SPEC = { root: '.liar-card', checks: [{ k: 'A1', row: '.liar-table > li', items: ':scope > *' }] };
// R143 — 토론 · 변론은 투표 스펙이 맞지 않는다(토론 줄은 단추 하나뿐 — 겹치는 짝 0 · 변론은 사람 표 대신 변론 칸) → 잰 것 0(A0)으로 걸렸다. 화면마다 맞는 것을 잰다
const LIAR_DISCUSS_SPEC = { root: '.liar-card', checks: [{ k: 'A1', row: '.liar-table .liar-cell', items: ':scope > .liar-cell-no, :scope > .liar-cell-nick, :scope > .liar-me-tag', opt: true }, { k: 'A2', rows: '.liar-table > li', col: '.liar-cell-no, .liar-cell-av', edge: 'left', sameLeft: true, name: '줄 번호 · 얼굴 왼쪽' }] };
const LIAR_DEFENSE_SPEC = { root: '.liar-card', checks: [{ k: 'A1', row: '.liar-def-who', items: ':scope > *' }] };

async function partLiar(ctx) {
  const { browser, BASE, ROOT, sleep, record, newPage, signUp, touchDevice, snap, realClick } = ctx;
  const popRows = ['| 인원 | 바퀴 | 창 | 크기 | 설명 칸 | 창 높이 / 판 높이 | 창 스크롤 |', '|---|---|---|---|---|---|---|'];
  const cueRows = ['| 인원 | 단계 | 크기 | 글 | 한 줄 | 잘림 | 가운데 | 입력칸과 겹침 | 커서 유지 |', '|---|---|---|---|---|---|---|---|---|'];
  const kbRows = ['| 인원 | 바퀴 | 높이 | kb-open · fit | 겹침 | 입력칸 보임 | 화면 스크롤 | 가려진 필수 | 채팅 줄 | 설명 단추 | 커서 |', '|---|---|---|---|---|---|---|---|---|---|---|'];
  const LONG = '가나다라마바사아자차카타파하거너더러머버서어저처커터퍼허고노도로모보소오조초코토포호구누두루무부수우주추쿠투푸후그느드르므브스으즈츠크트프흐기니디리미비시이지치키티피히'.slice(0, 200);
  for (const n of (process.env.R142_LIAR_N ?? '6,10').split(',').map(Number)) {
    for (const laps of [1, 2]) {
      if (n === 10 && laps === 1 && !process.env.R142_LIAR_ALL) continue;
      const st = stamp();
      const M = await sockBot(ctx, `l2m${n}${laps}${st}`, `방장라${n}${laps}${st}`.slice(0, 10));
      const room = await new Promise((r) => { M.once('room.state', (s) => r(s.room)); M.emit('room.create', { title: `R142 라이어 ${n}`, kind: 'liar', maxPlayers: 10 }); });
      const bots = [M];
      for (let i = 0; i < n - 2; i += 1) {
        const b = await sockBot(ctx, `l2b${n}${laps}${i}${st}`, `라봇${n}${laps}${i}${st}`.slice(0, 10));
        b.emit('room.join', { roomId: room.code });
        bots.push(b);
        await sleep(80);
      }
      for (const b of bots) b.on('liar.state', (p) => (b.lv = p.liar));
      const H = await newPage(browser, `r142liar${n}${laps}${st}`, true);
      await touchDevice(H, 1280, 720, false);
      await signUp(H, `l2h${n}${laps}${st}`, `사람라이${n}${laps}${st}`.slice(0, 10));
      await H.goto(`${BASE}/r/${room.code}`);
      await H.waitFor("document.querySelector('.stage') !== null", 10000);
      await sleep(500);
      const hId = await H.evaluate("fetch('/api/auth/me').then((r) => r.ok ? r.json() : null).then((j) => j?.account?.accountId ?? null).catch(() => null)");
      for (let i = 0; i < 8; i += 1) { bots[i % bots.length].emit('chat.send', { text: `채팅 ${i + 1} 누가 라이어야`, epoch: null }); await sleep(80); }
      M.emit('lobby.updateSettings', { questionCount: 5, mode: 'liar', minigameRounds: 2, liarMode: 'basic', liarLaps: laps });
      await sleep(500);
      M.emit('game.start', {});
      await H.waitFor("document.querySelector('.liar-card') !== null", 15000);
      M.emit('liar.testNextLiar', { target: bots.at(-1).snap?.me?.accountId });
      M.emit('liar.testFirstSpeaker', { target: hId });
      await sleep(400);
      const phase = () => H.evaluate("document.querySelector('.liar-card')?.dataset.liarPhase ?? ''");
      const waitPh = (ph, ms = 15000) => H.waitFor(`document.querySelector('.liar-card')?.dataset.liarPhase === '${ph}'`, ms).catch(() => false);
      const step = () => M.emit('liar.testStep', {});
      step();
      await waitPh('describe');
      await sleep(250);
      // ── 내 설명 차례(C · D14 · F1) — 키보드 높이 셋
      for (let lap = 1; lap <= laps; lap += 1) {
        const mine = await H.waitFor("document.querySelector('[data-liar-chat-mode=\"say\"]') !== null", 15000).catch(() => false);
        if (!mine) { record(`R142 C 내 설명 차례를 못 만남 ${n}명 ${laps}바퀴(${lap})`, false); break; }
        await sleep(200);
        const focus = await H.evaluate("document.activeElement?.matches('[data-chat-input]') ?? false");
        // F1 알림(내 차례)
        for (const zn of ['pc', 'm360s']) {
          const z = SZ[zn];
          await touchDevice(H, z.w, z.h, !z.pc);
          await sleep(150);
          const c = JSON.parse(await H.evaluate(CUE_JS));
          cueRows.push(`| ${n} | 설명(내 차례 ${lap}바퀴) | ${zn} | ${c?.text ?? '—'} | ${c ? (c.lines <= 1 ? '✓' : `✗ ${c.lines}`) : '—'} | ${c?.cut ? '✗' : '0'} | ${c?.mid ?? '—'} | ${c?.overInput ? '✗' : '0'} | ${c?.focus ? '✓' : '✗'} |`);
          if (lap === 1 && n === 6) await snap(H, `liar-cue-me-${n}p-${TAG()}-${zn}`);
        }
        for (const [w, hh, fh, nm] of [[360, 340, 600, 'm360s-kb'], [360, 380, 640, 'm360g-kb'], [390, 584, 844, 'm390-kb']]) {
          await touchDevice(H, w, fh, true);
          await sleep(250);
          await H.evaluate("document.querySelector('[data-chat-input]')?.focus()");
          await touchDevice(H, w, hh, true);
          await sleep(450);
          const m = JSON.parse(await H.evaluate(KBX));
          const send = JSON.parse(await H.evaluate("JSON.stringify((() => { const b = document.querySelector('[data-liar-send]'); const s = b ? getComputedStyle(b) : null; return b ? { t: b.innerText.trim(), bg: s.backgroundColor } : null; })())"));
          const cur = await H.evaluate("document.activeElement?.matches('[data-chat-input]') ?? false");
          kbRows.push(`| ${n} | ${laps}(${lap}) | ${w}×${hh} | ${m.kb ? '✓' : '✗'} · ${m.fit ? 'fit' : '없음'} | ${m.hits.length ? m.hits.join('<br>') : '0'} | ${m.input ? (m.input.seen ? '✓' : `✗ ${m.input.top}~${m.input.bottom}`) : '없음'} | ${m.page.ok ? '0' : `+${m.page.sh - m.page.ih}`} | ${m.cut.join(',') || '0'} | ${m.log ? `${m.log.lines}줄` : '숨김'} | ${send?.t ?? '—'} | ${cur ? '✓' : '✗'} |`);
          if (lap === 1) await snap(H, `liar-kb-me-${n}p-${laps}l-${TAG()}-${nm}`);
        }
        await touchDevice(H, 1280, 720, false);
        await sleep(200);
        void focus;
        // 가장 긴 설명을 낸다(F3 — 입력칸 maxLength 로 잘림)
        await H.evaluate(`(() => { const i = document.querySelector('[data-chat-input]'); i.focus(); const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value'); d.set.call(i, ${JSON.stringify(LONG)}.slice(0, i.maxLength > 0 ? i.maxLength : 999)); i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
        await sleep(150);
        // 키보드가 뜬 채(360×340) 설명을 내면 내 강조 창(spot)이 낮은 판 안에 뜬다 — 창 스크롤
        await touchDevice(H, 360, 600, true);
        await sleep(150);
        await H.evaluate("document.querySelector('[data-chat-input]')?.focus()");
        await touchDevice(H, 360, 340, true);
        await sleep(250);
        await H.evaluate("document.querySelector('[data-liar-send=\"say\"]')?.click()");
        await sleep(400);
        const pkb = JSON.parse(await H.evaluate(POP_JS));
        popRows.push(`| ${n} | ${laps}(${lap}) | 강조(spot) 키보드 | 360×340 | ${pkb?.says ?? '—'} | ${pkb ? `${pkb.popH} / ${pkb.backH}` : '—'} | ${pkb ? (pkb.scroll ? `✗ ${pkb.sh}/${pkb.ch}` : '0') : '—'} |`);
        if (lap === laps) await snap(H, `liar-spot-kb-${n}p-${laps}l-${TAG()}-m360s-kb`);
        await touchDevice(H, 1280, 720, false);
        await sleep(200);
        // 설명 완료 강조 창(spot) — F3 창 스크롤
        for (const zn of ['m360s', 'm360g', 'pc', 'lap']) {
          const z = SZ[zn];
          await touchDevice(H, z.w, z.h, !z.pc);
          await sleep(200);
          const p = JSON.parse(await H.evaluate(POP_JS));
          popRows.push(`| ${n} | ${laps}(${lap}) | 강조(spot) | ${zn} | ${p?.says ?? '—'} | ${p ? `${p.popH} / ${p.backH}` : '—'} | ${p ? (p.scroll ? `✗ ${p.sh}/${p.ch}` : '0') : '—'} |`);
        }
        await touchDevice(H, 1280, 720, false);
        step();
        await sleep(400);
        // 나머지 봇 설명
        for (let g = 0; g < n * 3; g += 1) {
          const ph = await phase();
          if (ph === 'discuss') break;
          const v = M.lv;
          if (ph === 'describe' && v?.turn === hId) break;
          if (ph === 'describe') {
            const tb = bots.find((b) => b.snap?.me?.accountId === v?.turn);
            if (tb) tb.emit('chat.send', { text: LONG.slice(0, 80), epoch: null });
            if (g === 1 && lap === 1) {
              for (const zn of ['m360s', 'pc']) {
                const z = SZ[zn];
                await touchDevice(H, z.w, z.h, !z.pc);
                await sleep(120);
                const c = JSON.parse(await H.evaluate(CUE_JS));
                cueRows.push(`| ${n} | 설명(남의 차례) | ${zn} | ${c?.text ?? '—'} | ${c ? (c.lines <= 1 ? '✓' : `✗ ${c.lines}`) : '—'} | ${c?.cut ? '✗' : '0'} | ${c?.mid ?? '—'} | ${c?.overInput ? '✗' : '0'} | ${c?.focus ? '✓' : '—'} |`);
              }
              await touchDevice(H, 1280, 720, false);
            }
          }
          await sleep(250);
          step();
          await sleep(350);
        }
      }
      await waitPh('discuss', 20000);
      await sleep(200);
      // F1 토론 알림 · D13 토론 화면
      for (const zn of ['m360s', 'pc']) {
        const z = SZ[zn];
        await touchDevice(H, z.w, z.h, !z.pc);
        await sleep(120);
        const c = JSON.parse(await H.evaluate(CUE_JS));
        cueRows.push(`| ${n} | 토론 | ${zn} | ${c?.text ?? '—'} | ${c ? (c.lines <= 1 ? '✓' : `✗ ${c.lines}`) : '—'} | ${c?.cut ? '✗' : '0'} | ${c?.mid ?? '—'} | ${c?.overInput ? '✗' : '0'} | — |`);
      }
      await sleep(1600);
      await at(ctx, H, `라이어 토론 ${n}명 ${laps}바퀴`, SIZES5, LIAR_DISCUSS_SPEC, { shot: `liar-discuss-${n}p-${laps}l`, shotSizes: ['m360s', 'm360g', 'pc'], extra: `JSON.stringify((() => { const card = document.querySelector('.liar-card').getBoundingClientRect(); const vb = document.querySelector('.liar-votebar')?.getBoundingClientRect(); const log = [...document.querySelectorAll('.chat-card:not([hidden]) .chat-log')].find((e) => e.getClientRects().length); return { below: vb ? Math.round(card.bottom - vb.bottom) : null, logH: log ? Math.round(log.getBoundingClientRect().height) : null }; })())` });
      // 사람 창(눌러 봄) — 두 바퀴 설명 둘 · F3 창 스크롤
      await touchDevice(H, 1280, 720, false);
      for (const zn of ['m360s', 'm360g', 'pc', 'lap']) {
        const z = SZ[zn];
        await touchDevice(H, z.w, z.h, !z.pc);
        await sleep(250);
        await H.evaluate(`document.querySelector('[data-liar-cell="${hId}"]')?.click()`);
        await sleep(350);
        const p = JSON.parse(await H.evaluate(POP_JS));
        popRows.push(`| ${n} | ${laps} | 눌러 봄(see) | ${zn} | ${p?.says ?? '—'} | ${p ? `${p.popH} / ${p.backH}` : '—'} | ${p ? (p.scroll ? `✗ ${p.sh}/${p.ch}` : '0') : '—'} |`);
        if (zn !== 'm360g') await snap(H, `liar-pop-see-${n}p-${laps}l-${TAG()}-${zn}`);
        // 키보드 뜬 채 창(360×340)
        if (zn === 'm360s') {
          await H.evaluate("document.querySelector('[data-liar-pop-close]')?.click()");
          await H.evaluate("document.querySelector('[data-chat-input]')?.focus()");
          await touchDevice(H, 360, 340, true);
          await sleep(300);
          await H.evaluate(`document.querySelector('[data-liar-cell="${hId}"]')?.click()`);
          await sleep(200);
          // 칸을 누르면 키보드가 내려간다(진짜 손가락 · 창이 블러) → 보이는 높이가 돌아온 뒤 잰다
          const blurred = await H.evaluate("!document.activeElement?.matches('[data-chat-input]')");
          await touchDevice(H, 360, 600, true);
          await sleep(350);
          const pk = JSON.parse(await H.evaluate(POP_JS));
          popRows.push(`| ${n} | ${laps} | 눌러 봄(see) 키보드에서 누름 → 키보드 내려감 ${blurred ? '✓' : '✗'} | 360×600 | ${pk?.says ?? '—'} | ${pk ? `${pk.popH} / ${pk.backH}` : '—'} | ${pk ? (pk.scroll ? `✗ ${pk.sh}/${pk.ch}` : '0') : '—'} |`);
          await snap(H, `liar-pop-see-${n}p-${laps}l-${TAG()}-m360s-kb`);
        }
        await H.evaluate("document.querySelector('[data-liar-pop-close]')?.click()");
        await sleep(200);
      }
      await touchDevice(H, 1280, 720, false);
      for (const b of bots) b.emit('liar.discussEnd', { on: true });
      await H.evaluate("document.querySelector('[data-liar-discuss-end]')?.click()");
      await waitPh('vote', 8000);
      await sleep(150);
      for (const zn of ['m360s', 'pc']) {
        const z = SZ[zn];
        await touchDevice(H, z.w, z.h, !z.pc);
        await sleep(120);
        const c = JSON.parse(await H.evaluate(CUE_JS));
        cueRows.push(`| ${n} | 지목 투표 | ${zn} | ${c?.text ?? '—'} | ${c ? (c.lines <= 1 ? '✓' : `✗ ${c.lines}`) : '—'} | ${c?.cut ? '✗' : '0'} | ${c?.mid ?? '—'} | ${c?.overInput ? '✗' : '0'} | — |`);
        if (n === 6 && laps === 1) await snap(H, `liar-cue-vote-${n}p-${TAG()}-${zn}`);
      }
      await sleep(1700);
      // F2 투표 화면 — [찍기] · 빨강 · 정렬
      const vr = await at(ctx, H, `라이어 지목 투표 ${n}명`, SIZES5, LIAR_VOTE_SPEC, { shot: `liar-vote-${n}p-${laps}l`, shotSizes: ['m360s', 'm360g', 'pc'], extra: `JSON.stringify({ picks: document.querySelectorAll('[data-liar-pick]').length, slots: document.querySelectorAll('.liar-pick-slot').length, border: getComputedStyle(document.querySelector('.liar-card')).borderTopColor, small: [...document.querySelectorAll('[data-liar-pick]')].filter((b) => b.getBoundingClientRect().height < 39.5).length, cut: [...document.querySelectorAll('[data-liar-pick]')].filter((b) => b.scrollWidth > b.clientWidth + 1).length })` });
      record(`★★★ R142 F2 라이어 투표 ${n}명 ${laps}바퀴 — 줄마다 [찍기](나 빼고) · 40 이상 · 글 잘림 0 · 게이트 A`, vr.every((x) => x.ex.picks === n - 1 && x.ex.slots === 1 && x.ex.small === 0 && x.ex.cut === 0), JSON.stringify(vr.map((x) => [x.zn, x.ex, x.a.fails.length])));
      // [찍기] → 사람 창(투표)
      const target = bots[1]?.snap?.me?.accountId;
      await touchDevice(H, 1280, 720, false);
      await sleep(200);
      await realClick(H, `[data-liar-pick="${target}"]`).catch(() => null);
      await sleep(350);
      const p = JSON.parse(await H.evaluate(POP_JS));
      popRows.push(`| ${n} | ${laps} | 투표(vote) | pc | ${p?.says ?? '—'} | ${p ? `${p.popH} / ${p.backH}` : '—'} | ${p ? (p.scroll ? `✗ ${p.sh}/${p.ch}` : '0') : '—'} |`);
      await snap(H, `liar-vote-pop-${n}p-${laps}l-${TAG()}-pc`);
      await realClick(H, '[data-liar-pop-vote]').catch(() => null);
      await sleep(400);
      await at(ctx, H, `라이어 찍은 뒤 ${n}명`, ['m360s', 'pc'], LIAR_VOTE_SPEC, { shot: `liar-voted-${n}p-${laps}l` });
      // 모두 라이어 지목 → 변론 · 죽일까
      const L = bots.at(-1).snap?.me?.accountId;
      for (const b of bots) if (b.snap?.me?.accountId !== L) b.emit('liar.vote', { target: L });
      bots.at(-1).emit('liar.vote', { target: bots[0].snap?.me?.accountId });
      await H.evaluate(`document.querySelector('[data-liar-pick="${L}"]')?.click()`);
      await sleep(300);
      await H.evaluate("document.querySelector('[data-liar-pop-vote]')?.click()");
      if (await waitPh('defense', 8000)) {
        bots.at(-1).emit('chat.send', { text: LONG.slice(0, 70), epoch: null });
        await sleep(300);
        for (const zn of ['m360s', 'pc']) {
          const z = SZ[zn];
          await touchDevice(H, z.w, z.h, !z.pc);
          await sleep(150);
          const c = JSON.parse(await H.evaluate(CUE_JS));
          cueRows.push(`| ${n} | 변론(나머지) | ${zn} | ${c?.text ?? '—'} | ${c ? (c.lines <= 1 ? '✓' : `✗ ${c.lines}`) : '—'} | ${c?.cut ? '✗' : '0'} | ${c?.mid ?? '—'} | ${c?.overInput ? '✗' : '0'} | — |`);
        }
        await sleep(1600);
        await at(ctx, H, `라이어 변론 ${n}명`, ['m360s', 'pc'], LIAR_DEFENSE_SPEC, { shot: `liar-defense-${n}p-${laps}l` });
        step();
        await waitPh('final', 8000);
        await sleep(150);
        for (const zn of ['m360s', 'pc']) {
          const z = SZ[zn];
          await touchDevice(H, z.w, z.h, !z.pc);
          await sleep(120);
          const c = JSON.parse(await H.evaluate(CUE_JS));
          cueRows.push(`| ${n} | 죽일까 살릴까 | ${zn} | ${c?.text ?? '—'} | ${c ? (c.lines <= 1 ? '✓' : `✗ ${c.lines}`) : '—'} | ${c?.cut ? '✗' : '0'} | ${c?.mid ?? '—'} | ${c?.overInput ? '✗' : '0'} | — |`);
          if (n === 6 && laps === 1) await snap(H, `liar-cue-final-${n}p-${TAG()}-${zn}`);
        }
        for (const b of bots) if (b.snap?.me?.accountId !== L) b.emit('liar.final', { yes: true });
        await H.evaluate("document.querySelector('[data-liar-yes]')?.click()");
        if (await waitPh('guess', 8000)) {
          await sleep(150);
          const c = JSON.parse(await H.evaluate(CUE_JS));
          cueRows.push(`| ${n} | 키워드 맞히기(시민) | pc | ${c?.text ?? '—'} | ${c ? (c.lines <= 1 ? '✓' : `✗ ${c.lines}`) : '—'} | ${c?.cut ? '✗' : '0'} | ${c?.mid ?? '—'} | ${c?.overInput ? '✗' : '0'} | — |`);
        }
      }
      // F4 — 도중에 나가 2명 → 결과 한 줄
      if (laps === 1 || n === 10) {
        step();
        await sleep(600);
        const keep = bots[0];
        for (const b of bots.slice(1)) { b.emit('room.leave', {}); await sleep(120); }
        void keep;
        const ended = await H.waitFor("document.querySelector('.result-card .info')?.innerText.includes('사람이 모자라 게임이 끝났어요') === true", 8000).catch(() => false);
        record(`★★★ R142 F4 라이어 ${n}명 — 나가서 2명이 되면 즉시 결과("사람이 모자라 게임이 끝났어요")`, ended, '');
        if (n === 6) await at(ctx, H, '라이어 2명 남아 끝', ['m360g', 'pc'], { root: '.result-card', checks: [{ k: 'A1', row: '.result-card ol > li', items: ':scope > *' }, { k: 'A2', rows: '.result-card ol > li', col: '.score', edge: 'right', name: '점수 오른쪽 끝' }] }, { shot: 'liar-f4-short' });
      }
      for (const b of bots) b.close();
      await H.close();
    }
  }
  table(ROOT, 'liar-pop', popRows);
  table(ROOT, 'liar-cue', cueRows);
  table(ROOT, 'liar-kb', kbRows);
  alignFlush(ROOT);
}

// ─────────────────────────────────────────────────────────────────────────────
// 첫 화면 창(D2 방 코드 · D3 로그아웃 · D4 프로필 업적 · D5 설정 곡 이름) · 공방 목록 눌림(D6)
// ─────────────────────────────────────────────────────────────────────────────
const CODE_SPEC = { root: '.gb-code', checks: [
  { k: 'A6', el: '.gb-code .field-row > :last-child', within: '.field-row' },
  { k: 'A5', el: '.gb-code input.code-input', input: true },
  { k: 'A1', row: '.gb-code .field-row', items: ':scope > *' },
  { k: 'A2', rows: '.gb-code .sheet-head, .gb-code .field-row, .gb-code h2, .gb-code header', col: ':scope', edge: 'left', name: '제목 줄 ↔ 입력 줄 왼쪽' },
] };
async function openMenu(ctx, H) {
  await H.evaluate("document.querySelector('.gb-menu-btn, [data-gb-menu], [aria-label=\"메뉴\"]')?.click()");
  await ctx.sleep(400);
}
async function closeAll(ctx, H) {
  for (let i = 0; i < 3; i += 1) { await H.evaluate("document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))"); await ctx.sleep(200); }
}
async function partHome(ctx) {
  const { browser, BASE, ROOT, sleep, record, newPage, signUp, touchDevice, snap } = ctx;
  const st = stamp();
  const H = await newPage(browser, `r142home${st}`, true);
  await touchDevice(H, 1280, 720, false);
  await signUp(H, `hm${st}`, `홈사람${st}`.slice(0, 10));
  await H.goto(`${BASE}/`);
  await sleep(1200);
  const notes = [];
  for (const zn of SIZES5) {
    const z = SZ[zn];
    await touchDevice(H, z.w, z.h, !z.pc);
    await sleep(500);
    // D2 방 코드
    await openMenu(ctx, H);
    await H.evaluate("document.querySelector('[data-menu=\"code\"]')?.click()");
    await sleep(450);
    await alignAt(H, '방 코드로 입장', zn, CODE_SPEC, alignRows, alignBad);
    const ring = JSON.parse(await H.evaluate("JSON.stringify((() => { const i = document.querySelector('.gb-code input'); if (!i) return null; const s = getComputedStyle(i); return { outline: s.outlineStyle + ' ' + s.outlineWidth, shadow: s.boxShadow.slice(0, 60), border: s.borderTopWidth }; })())"));
    notes.push({ k: 'code-ring', zn, ring });
    await snap(H, `home-code-${TAG()}-${zn}`);
    await closeAll(ctx, H);
    // D3 로그아웃
    await openMenu(ctx, H);
    await H.evaluate("document.querySelector('[data-menu=\"logout\"]')?.click()");
    await sleep(450);
    const back = JSON.parse(await H.evaluate("JSON.stringify([...document.querySelectorAll('.sheet-back, [data-sheet-back], .sheet-head .back, button[aria-label=\"뒤로\"]')].filter((e) => e.getClientRects().length).map((e) => e.className.toString().slice(0, 40)))"));
    notes.push({ k: 'logout-back', zn, back });
    await snap(H, `home-logout-${TAG()}-${zn}`);
    await closeAll(ctx, H);
    // D5 설정(배경음악 이름)
    await openMenu(ctx, H);
    await H.evaluate("document.querySelector('[data-menu=\"settings\"]')?.click()");
    await sleep(500);
    const bgm = JSON.parse(await H.evaluate("JSON.stringify([...document.querySelectorAll('[data-bgm], .bgm-pick button, [data-music] button')].map((b) => b.innerText.trim()).filter(Boolean))"));
    notes.push({ k: 'bgm', zn, bgm });
    await alignAt(H, '설정 배경음악 알약', zn, { root: 'body', checks: [{ k: 'A1', row: '.bgm-pick, [data-bgm-row]', items: 'button' }] }, alignRows, alignBad);
    await snap(H, `home-prefs-${TAG()}-${zn}`);
    await closeAll(ctx, H);
    // D4 프로필 업적
    await H.evaluate("document.querySelector('[data-gb-me]')?.click()");
    await sleep(900);
    await alignAt(H, '프로필 업적 덩어리', zn, { root: 'body', checks: [{ k: 'A2', rows: '.person-card .person-belt, .person-card .person-belt-wait, .person-card [data-ach-block]', col: ':scope', edge: 'left', name: '띠 칸 ↔ 업적 칸 왼쪽' }, { k: 'A2', rows: '.person-card .person-belt, .person-card .person-belt-wait, .person-card [data-ach-block]', col: ':scope', edge: 'right', name: '띠 칸 ↔ 업적 칸 오른쪽' }, { k: 'A1', row: '[data-ach-head]', items: ':scope > *' }, { k: 'A5', el: '.person-card [data-ach-block]', xOnly: true }] }, alignRows, alignBad);
    await snap(H, `home-profile-${TAG()}-${zn}`);
    await closeAll(ctx, H);
  }
  // D6 공방 목록 — 카드 눌림(누른 채)
  await touchDevice(H, 1280, 720, false);
  // 목록에 방이 있어야 눌러 볼 수 있다 — 봇이 공방 퀴즈 방 하나
  const rb = await sockBot(ctx, `gbp${st}`, `공방봇${st}`.slice(0, 10));
  rb.emit('room.create', { title: 'R142 눌림 보기', kind: 'quiz', maxPlayers: 10 });
  await sleep(800);
  await H.evaluate("document.querySelector('[data-gb-together]')?.click()");
  await sleep(1000);
  if (!(await H.evaluate("document.querySelector('button.dir-row') !== null"))) { await H.evaluate("document.querySelector('.dir-kind, [data-dir-kind]')?.click()"); await sleep(800); }
  const card = JSON.parse(await H.evaluate("JSON.stringify((() => { const c = document.querySelector('button.dir-row'); if (!c) return null; const r = c.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, cls: c.className }; })())"));
  if (card) {
    await H.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: card.x, y: card.y });
    await sleep(150);
    await H.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: card.x, y: card.y, button: 'left', clickCount: 1 });
    await sleep(200);
    const pressed = JSON.parse(await H.evaluate("JSON.stringify((() => { const c = document.querySelector(':active.gb-room, .gb-room:active, :active'); const all = [...document.querySelectorAll(':active')].map((e) => { const s = getComputedStyle(e); return e.className.toString().slice(0, 30) + ' r=' + s.borderTopLeftRadius + ' bg=' + s.backgroundColor; }); return all; })())"));
    notes.push({ k: 'gb-press', pressed });
    await snap(H, `gb-press-${TAG()}-pc`);
    await H.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 2, y: 2 });
    await H.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 2, y: 2, button: 'left', clickCount: 1 });
  } else notes.push({ k: 'gb-press', none: true });
  rb.close();
  table(ROOT, 'home', ['```', JSON.stringify(notes, null, 1), '```']);
  alignFlush(ROOT);
  await H.close();
  void record;
}

// ─────────────────────────────────────────────────────────────────────────────
// 방 대기(D1 방 관리 단추 · F5 설명 바퀴 줄 · 판 수 · 캐치 문제 수) — 사람 = 방장(공방 방)
// ─────────────────────────────────────────────────────────────────────────────
async function partRoom(ctx) {
  const { browser, BASE, ROOT, sleep, record, newPage, signUp, touchDevice, snap, realClick } = ctx;
  const notes = [];
  for (const kind of ['quiz', 'liar', 'draw']) {
    const st = stamp();
    const H = await newPage(browser, `r142room${kind}${st}`, true);
    await touchDevice(H, 1280, 720, false);
    await signUp(H, `rm${kind}${st}`, `방장${kind}${st}`.slice(0, 10));
    await H.goto(`${BASE}/`);
    await sleep(800);
    await H.evaluate("document.querySelector('[data-gb-together]')?.click()");
    await H.waitFor("document.querySelector('[data-gb-make]') !== null", 8000).catch(() => false);
    await realClick(H, '[data-gb-make]');
    await H.waitFor("document.querySelector('[data-gb-create]') !== null", 8000).catch(() => false);
    await realClick(H, `[data-gb-create] [data-kind="${kind}"]`).catch(() => null);
    await H.setInput('[data-gb-title]', `R142 ${kind}`);
    await sleep(200);
    await realClick(H, '[data-gb-create] .big-btn');
    await H.waitFor("location.pathname.startsWith('/r/') && document.querySelector('.stage') !== null", 10000).catch(() => false);
    await sleep(800);
    const spec = { root: '.lobby-card, .center-main', checks: [{ k: 'A1', row: '.sum-cells, [data-rounds-row], .count-row, [data-count-row]', items: ':scope > *, .preset-row > *' }, { k: 'A6', el: '[data-room-manage]', within: '.set-row, .sum-cells, .count-row' }] };
    const r = await at(ctx, H, `방 대기(${kind} · 방장)`, SIZES5, spec, {
      shot: `room-${kind}-host`,
      extra: `JSON.stringify((() => { const m = document.querySelector('[data-room-manage]'); const mr = m?.getBoundingClientRect(); const rows = [...document.querySelectorAll('.set-row')].filter((e) => e.getClientRects().length).map((e) => e.querySelector('.set-label')?.innerText ?? ''); return { manage: mr ? { w: Math.round(mr.width), h: Math.round(mr.height), text: m.innerText.trim() } : null, rows, laps: document.querySelector('[data-liar-laps-row]') ? [...document.querySelectorAll('[data-liar-laps-btn]')].map((b) => b.innerText) : null, rounds: document.querySelector('[data-rounds-row]')?.innerText.replace(/\\s+/g, ' ') ?? null }; })())`,
    });
    notes.push({ kind, r: r.map((x) => ({ zn: x.zn, sc: x.sc.ok, ex: x.ex, a: x.a.fails })) });
    if (kind === 'liar') {
      // F5 ② — 판 수를 실제로 바꿔 본다(PC · 휴대폰)
      for (const zn of ['pc', 'm360g']) {
        const z = SZ[zn];
        await touchDevice(H, z.w, z.h, !z.pc);
        await sleep(300);
        const before = await H.evaluate("document.querySelector('[data-rounds-row] .preset.active')?.innerText ?? document.querySelector('[data-rounds-row] input')?.value ?? null");
        const ok = await H.evaluate("(() => { const b = [...document.querySelectorAll('[data-rounds-row] [data-rounds]')].find((x) => !x.classList.contains('active')); if (!b) return null; b.click(); return b.dataset.rounds; })()");
        await sleep(600);
        const after = await H.evaluate("document.querySelector('[data-rounds-row] .preset.active')?.innerText ?? null");
        const lapsOk = await H.evaluate("(() => { const b = document.querySelector('[data-liar-laps-btn=\"2\"]'); if (!b) return null; b.click(); return true; })()");
        await sleep(500);
        const lapsAfter = await H.evaluate("document.querySelector('[data-liar-laps-btn=\"2\"]')?.getAttribute('aria-pressed') ?? null");
        notes.push({ k: 'liar-rounds', zn, before, clicked: ok, after, lapsOk, lapsAfter });
        record(`★★★ R142 F5 라이어 방장 ${zn} — 판 수가 보이고 바뀜(${before} → ${after}) · 설명 바퀴 2 고름`, ok !== null && after === ok && lapsAfter === 'true', '');
        await snap(H, `room-liar-set-${TAG()}-${zn}`);
      }
    }
    if (kind === 'draw') {
      const ok = await H.evaluate("(() => { const b = [...document.querySelectorAll('[data-rounds-row] [data-rounds]')].find((x) => !x.classList.contains('active')); if (!b) return null; b.click(); return b.dataset.rounds; })()");
      await sleep(500);
      const after = await H.evaluate("document.querySelector('[data-rounds-row] .preset.active')?.innerText ?? null");
      record(`★★ R142 F5 ③ 캐치 문제 수가 보이고 바뀜(${ok} → ${after})`, ok !== null && after === ok, '');
    }
    await H.close();
  }
  table(ROOT, 'room', ['```', JSON.stringify(notes, null, 1), '```']);
  alignFlush(ROOT);
}

// ─────────────────────────────────────────────────────────────────────────────
// 넘김 점(D8) — 정답 공개 · 투표로 넘김 · 점 수 · 잘림 · 소리
// ─────────────────────────────────────────────────────────────────────────────
const DOTS_JS = `JSON.stringify((() => { const d = [...document.querySelectorAll('.question-card .next-dots, .q-foot .next-dots')].find((e) => e.getClientRects().length); if (!d) return { none: true, foot: document.querySelector('.q-foot')?.dataset.qFoot ?? null, res: document.querySelector('.room')?.dataset.state ?? null }; const r = d.getBoundingClientRect(); const s = [...d.children].map((c) => c.getBoundingClientRect()); let clip = 0; for (let p = d.parentElement; p && p !== document.body; p = p.parentElement) { const cs = getComputedStyle(p); if (cs.overflow !== 'visible') { const pr = p.getBoundingClientRect(); for (const b of s) clip = Math.max(clip, pr.left - b.left, b.right - pr.right); } } return { n: d.children.length, lit: d.dataset.nextDots, clip: Math.round(clip * 10) / 10, vis: r.width > 0 }; })())`;
async function partDots(ctx) {
  const { ROOT, sleep, record, snap, touchDevice } = ctx;
  const h = await harness(ctx, `dt${stamp()}`, 3);
  const rows = ['| 화면 | 크기 | 점 수 | 켜짐 | 잘림 | 보임 |', '|---|---|---|---|---|---|'];
  const sounds = [];
  h.M.emit('lobby.updateSettings', { mode: 'quiz', minigameOnly: false, questionCount: 5, minigames: false });
  await sleep(400);
  h.M.emit('game.start', {});
  await h.H.waitFor("document.querySelector('.question-card') !== null", 20000).catch(() => false);
  await h.H.evaluate("window.__qwSoundLog && (window.__qwSoundLog.length = 0)");
  for (const kind of ['host-skip', 'vote-skip']) {
    await sleep(1200);
    const ep = h.M.epoch;
    if (kind === 'host-skip') h.M.emit('host.forceSkip', { epoch: ep });
    else {
      // 투표로 넘김: 봇 · 사람 모두 넘기기 투표
      for (const b of h.bots) b.emit('skip.vote', { epoch: ep, vote: true });
      await h.H.evaluate("document.querySelector('.skip-btn')?.click()");
    }
    await h.H.waitFor("document.querySelector('.q-foot')?.dataset.qFoot === 'resolved'", 8000).catch(() => false);
    // 점은 남은 5초부터(정답 공개 8초 중 3초 뒤) — 그때 잰다
    await h.H.waitFor("document.querySelector('.q-foot .next-dots') !== null", 6000).catch(() => false);
    await sleep(200);
    for (const zn of ['pc', 'm360g', 'm360s']) {
      const z = SZ[zn];
      await touchDevice(h.H, z.w, z.h, !z.pc);
      await sleep(250);
      const d = JSON.parse(await h.H.evaluate(DOTS_JS));
      rows.push(`| ${kind} | ${zn} | ${d.n ?? '없음'} | ${d.lit ?? '—'} | ${d.clip ?? '—'} | ${d.none ? `✗ (${d.foot} · ${d.res})` : '✓'} |`);
      await snap(h.H, `dots-${kind}-${TAG()}-${zn}`);
    }
    await touchDevice(h.H, 1280, 720, false);
    await sleep(5500);
    sounds.push(JSON.parse(await h.H.evaluate("JSON.stringify((window.__qwSoundLog ?? []).filter((x) => x.id === 'nextCount').map((x) => [x.t, x.played]))")));
    await h.H.evaluate("window.__qwSoundLog && (window.__qwSoundLog.length = 0)");
  }
  rows.push('', `소리(nextCount) 기록: ${JSON.stringify(sounds)}`);
  table(ROOT, 'dots', rows);
  record(`★★★ R142 D8 넘김 점 — 셋 · 잘림 0 · 투표로 넘긴 화면에도 보임`, rows.filter((r) => r.startsWith('| host') || r.startsWith('| vote')).every((r) => r.includes('| 3 |') && r.endsWith('✓ |')), rows.join('\n'));
  await h.toLobby();
  h.close();
}

export async function r142Flow(ctx, partArg) {
  for (const p of partArg.split(',')) {
    if (p === 'bj') await partBj(ctx);
    else if (p === 'draw') await partDraw(ctx);
    else if (p === 'king') await partKing(ctx);
    else if (p === 'liar') await partLiar(ctx);
    else if (p === 'home') await partHome(ctx);
    else if (p === 'room') await partRoom(ctx);
    else if (p === 'dots') await partDots(ctx);
    else ctx.record(`R142 — 모르는 부분 ${p}`, false);
  }
  alignFlush(ctx.ROOT);
  if (alignBad.length) writeFileSync(path.join(dir(ctx.ROOT), `${TAG()}-align-fails.json`), JSON.stringify(alignBad, null, 1));
  ctx.record(`★★★ R142 G 게이트 A(정렬 · 여백) — 실패 칸 ${alignBad.length}`, alignBad.length === 0, JSON.stringify(alignBad.slice(0, 5)));
  void gbCreateRoom;
}
