// =============================================================================
// ★★★ R141 — `ui-check --r141=e,f,g,b,c,rules,a` (SHOT_DIR=r141 · R141_TAG=before|after · 표 tmp/r141/<tag>-<part>.md)
//   서버(ui-check.mjs 가 --r141 일 때 넣는다): GONGBANG=1 SOLO=1 BELT=1 MINIGAME_TEST_STEP=1 · 단계 ×20(붙잡아 두고 testStep 으로 넘긴다)
//   e   블랙잭 — 판(1 · 2 · 5 · 7장 · A 든 손 · 버스트 직전) · 판 결과(딜러 2~6 × 나 1~7 · 블랙잭 · 버스트 · 비김) × 인원 × 다섯 크기
//   rules 미니게임 20종 설명 화면 — 그림 ↔ 글 닿음 · 카드 테두리 · 묶음 가운데 · 글 줄 수(360 폭)
// =============================================================================
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { GATE_SIZES, SCROLL_JS } from './ui-check-r139.mjs';

export const TAG = () => process.env.R141_TAG ?? 'after';
const SZ = Object.fromEntries(GATE_SIZES.map((s) => [s.n, s]));
const SIZES5 = ['m360s', 'm360g', 'm390', 'pc', 'lap'];

export function table(ROOT, part, rows) {
  const dir = path.join(ROOT, 'tmp', 'r141');
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, `${TAG()}-${part}.md`), rows.join('\n') + '\n');
}
export function dump(ROOT, name, obj) {
  const dir = path.join(ROOT, 'tmp', 'r141');
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, `${TAG()}-${name}.json`), JSON.stringify(obj, null, 1));
}

/** 방 하나 — 방장 봇 M + 손님 봇(n − 2) + 사람 화면 H(손님) · n = 사람 수(H 포함). n = 1 은 H 가 혼자(방장 — 단계는 저절로) */
export async function harness(ctx, tag, n) {
  const { BASE, sleep, newPage, signUp, touchDevice } = ctx;
  const { io: ioc } = await import('socket.io-client');
  const short = String(ctx.ACCOUNT_PREFIX).slice(-4);
  const bot = async (i) => {
    const loginId = `${ctx.ACCOUNT_PREFIX}_${tag}${n}b${i}`.toLowerCase();
    let res = await fetch(`${BASE}/api/auth/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId, password: 'uic1234', nickname: `닉네임긴${tag.slice(-1)}${n}${i}${short}`.slice(0, 10) /* ★ R142 — 같은 실행에서 harness 를 두 번 부르면(블랙잭 → 넘김 점) 닉네임이 겹쳐 봇 가입이 실패했다 → 태그 끝 글자 */ }) });
    if (res.status !== 200) res = await fetch(`${BASE}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId, password: 'uic1234' }) });
    const cookie = (res.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).find((c) => /^qw_session[^=]*=/.test(c)) ?? '';
    if (!cookie) console.log(`  [r141] ★ 봇 가입 · 로그인 실패 ${loginId} ${res.status}`);
    const so = ioc(BASE, { transports: ['websocket'], extraHeaders: { cookie }, reconnection: false });
    await new Promise((r) => so.once('connect', r));
    so.on('room.state', (st) => (so.snap = st));
    so.on('question.started', (q) => (so.epoch = q.epoch));
    so.on('game.result', () => (so.result = true));
    so.on('minigame.state', (v) => (so.mg = v));
    await sleep(150);
    return so;
  };
  const H = await newPage(ctx.browser, `${tag}${n}`, true);
  await touchDevice(H, 1280, 720, false);
  await signUp(H, `${tag}${n}`, `${tag}사람${n}${short}`.slice(0, 10));
  let M = null;
  const bots = [];
  let code;
  if (n >= 2) {
    M = await bot(0);
    bots.push(M);
    const room = await new Promise((r) => { M.once('room.state', (st) => r(st.room)); M.emit('room.create', { title: `R141 ${tag}`, kind: 'quiz', maxPlayers: 10 }); });
    code = room.code;
    for (let i = 1; i < n - 1; i += 1) {
      const b = await bot(i);
      b.emit('room.join', { roomId: code });
      bots.push(b);
    }
    await H.goto(`${BASE}/r/${code}`);
  } else {
    code = await gbCreateRoom(ctx, H, `R141 ${tag} 혼자`);
  }
  await H.waitFor("document.querySelector('.stage') !== null", 10000);
  await sleep(800);
  const open = async (key) => {
    if (M) {
      M.emit('lobby.updateSettings', { mode: 'quiz', minigameOnly: false, questionCount: 5, minigames: true, minigameKeys: [key] });
      await sleep(400);
      M.result = false;
      M.epoch = null;
      M.emit('game.start', {});
    } else {
      // 혼자 — 화면에서 설정 · 시작(사람이 방장)
      const { io: _ } = { io: null };
      void _;
      return false;
    }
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
  const toLobby = async () => {
    M.emit('host.forceEnd', {});
    await sleep(600);
    M.emit('game.toLobby', {});
    await sleep(900);
  };
  const phaseNow = () => H.evaluate("document.querySelector('.mg-card')?.dataset.phase ?? ''");
  const step = async (ph) => {
    M.emit('minigame.testStep', {});
    await H.waitFor(`(document.querySelector('.mg-card')?.dataset.phase ?? '') !== ${JSON.stringify(ph)}`, 8000).catch(() => false);
    await sleep(250);
  };
  const close = () => { for (const so of bots) so.close(); H.close(); };
  return { M, bots, H, code, open, toLobby, phaseNow, step, close };
}

/** 블랙잭 화면 잰 값 — 겹침(숫자 ↔ 가운데 문양 · 카드 ↔ 알약 · 카드 숫자가 다음 카드에 가려짐 · 다른 사람 줄 칸끼리) · 빈 띠 · 가운데 · 스크롤 · 줄임표 */
export const BJ_JS = `JSON.stringify((() => {
  const card = document.querySelector('.mg-card');
  const R = (e) => e.getBoundingClientRect();
  const hit = (a, b, m = 0.5) => a.left < b.right - m && b.left < a.right - m && a.top < b.bottom - m && b.top < a.bottom - m;
  const glyph = (el) => { const t = [...el.childNodes].find((x) => x.nodeType === 3 && x.textContent.trim()); if (!t) return null; const rg = document.createRange(); rg.selectNodeContents(t); return rg.getBoundingClientRect(); };
  const issues = [];
  const felt = document.querySelector('.bj-felt');
  const rowsOut = [];
  for (const side of document.querySelectorAll('.bj-felt .bj-side')) {
    const cards = [...side.querySelectorAll('.bj-cards > .pc-card')];
    const pill = side.querySelector('.bj-sum:not(.ghost)');
    const label = side.querySelector('.bj-label');
    const box = side.querySelector('.bj-cards');
    cards.forEach((c, i) => {
      const cr = R(c);
      if (pill && hit(cr, R(pill))) issues.push('카드↔알약');
      if (label && hit(cr, R(label))) issues.push('카드↔이름');
      if (box && (cr.left < R(box).left - 1 || cr.right > R(box).right + 1)) issues.push('카드가 칸 밖');
      const tl = c.querySelector('.pc-tl');
      const md = c.querySelector('.pc-md');
      if (tl && md) { const g1 = glyph(tl), g2 = glyph(md); if (g1 && g2 && hit(g1, g2)) issues.push('숫자↔문양 ' + c.dataset.card); }
      const nx = cards[i + 1];
      if (tl && nx) { const g1 = glyph(tl); if (g1 && R(nx).left < g1.right - 0.5) issues.push('숫자가 다음 카드에 가려짐 ' + c.dataset.card); }
    });
    const cr0 = cards.length ? { l: Math.min(...cards.map((c) => R(c).left)), r: Math.max(...cards.map((c) => R(c).right)) } : null;
    rowsOut.push({ who: side.classList.contains('bj-me') ? 'me' : 'dealer', n: cards.length, ch: cards[0] ? Math.round(R(cards[0]).height) : 0, cw: cards[0] ? Math.round(R(cards[0]).width) : 0,
      cardsMid: cr0 && box ? Math.round((cr0.l + cr0.r) / 2 - (R(box).left + R(box).right) / 2) : null, pill: pill ? pill.innerText.replace(/\\s+/g, ' ') : '', pillBelow: pill && cards[0] ? R(pill).top > R(cards[0]).bottom - 1 : false });
  }
  // 가운데: 카드 칸 가운데 = 펠트 가운데
  const feltR = felt ? R(felt) : null;
  const boxes = [...document.querySelectorAll('.bj-felt .bj-cards')].map((b) => { const r = R(b); return Math.round((r.left + r.right) / 2 - (feltR.left + feltR.right) / 2); });
  // 다른 사람 줄
  let ell = 0;
  for (const row of document.querySelectorAll('.bj-row')) {
    const kids = [...row.children].filter((k) => k.getClientRects().length);
    for (let i = 0; i < kids.length; i += 1) for (let j = i + 1; j < kids.length; j += 1) if (hit(R(kids[i]), R(kids[j]), 1)) issues.push('줄 칸 겹침 ' + kids[i].className.split(' ')[0] + '↔' + kids[j].className.split(' ')[0]);
    const nm = row.querySelector('.bj-row-name');
    if (nm && (nm.scrollWidth > nm.clientWidth + 1 || /…/.test(nm.innerText))) ell += 1;
    for (const mc of row.querySelectorAll('.pc-card.mini')) { const a = mc.querySelector('.pc-tl'), b = mc.querySelector('.pc-md'); if (a && b) { const g1 = glyph(a), g2 = glyph(b); if (g1 && g2 && hit(g1, g2)) issues.push('작은 카드 숫자↔문양'); } }
  }
  for (const nm of document.querySelectorAll('.bj-other-name')) if (nm.scrollWidth > nm.clientWidth + 1) ell += 1;
  // 빈 띠: 판 카드 안(머리 아래 ~ 첫 덩어리 · 마지막 덩어리 ~ 카드 아래)
  const c = card ? R(card) : null;
  const head = card?.querySelector('.mg-head');
  const kids = card ? [...card.children].filter((k) => k !== head && k.getClientRects().length && getComputedStyle(k).visibility !== 'hidden') : [];
  const top = kids.length ? Math.min(...kids.map((k) => R(k).top)) : 0;
  const bot = kids.length ? Math.max(...kids.map((k) => R(k).bottom)) : 0;
  const pad = card ? parseFloat(getComputedStyle(card).paddingBottom) : 0;
  const gapTop = head ? Math.round(top - R(head).bottom) : 0;
  const gapBot = c ? Math.round(c.bottom - pad - bot) : 0;
  const room = document.querySelector('.room');
  const se = document.scrollingElement;
  return { phase: card?.dataset.phase ?? '', rows: rowsOut, boxMid: boxes, issues: [...new Set(issues)], ell,
    cardH: c ? Math.round(c.height) : 0, gapTop, gapBot, band: c ? Math.round(Math.max(gapTop, gapBot) / c.height * 100) : 0,
    fit: room ? { lines: room.dataset.fitLines, tight: room.classList.contains('fit-tight') } : null,
    scroll: se.scrollHeight <= innerHeight + 1 && se.scrollWidth <= innerWidth + 1 ? 0 : se.scrollHeight - innerHeight,
    outside: card ? [...card.querySelectorAll('button, .bj-felt, .bj-rows')].filter((b) => b.getClientRects().length).map((b) => Math.round(Math.max(R(b).bottom - c.bottom, c.top - R(b).top, R(b).right - c.right, c.left - R(b).left))).filter((x) => x > 1) : [],
    rule: !!document.querySelector('[data-bj-rule], .bj-rule') };
})())`;

/** 설명 화면 — 그림 ↔ 글 · 그림이 카드 안쪽 여백 안 · 묶음 가운데 · 글 줄 수 */
export const RULES_JS = `JSON.stringify((() => {
  const card = document.querySelector('.mg-card');
  const rules = card?.querySelector('.mg-rules');
  if (!rules) return null;
  const R = (e) => e.getBoundingClientRect();
  const art = rules.querySelector('.mg-rules-art');
  const text = rules.querySelector('.mg-rules-text');
  const line = rules.querySelector('.mg-rules-line');
  const c = R(card); const cs = getComputedStyle(card);
  const inL = c.left + parseFloat(cs.paddingLeft), inR = c.right - parseFloat(cs.paddingRight);
  // 그림 칸 안의 실제 그림(넘친 것까지)
  // 그림 칸의 직계 자식(그림 덩어리)만 — SVG 안쪽 조각은 SVG 가 잘라 보이지 않는다(균형 그림의 viewBox 밖 조각을 넘침으로 세던 것)
  const artKids = art ? [...art.children].filter((e) => e.getClientRects().length) : [];
  const aL = artKids.length ? Math.min(R(art).left, ...artKids.map((e) => R(e).left)) : R(art).left;
  const aR = artKids.length ? Math.max(R(art).right, ...artKids.map((e) => R(e).right)) : R(art).right;
  const t = R(text);
  const row = getComputedStyle(rules).flexDirection === 'row';
  const touch = row ? Math.round(t.left - aR) : Math.round(t.top - Math.max(R(art).bottom, ...artKids.map((e) => R(e).bottom)));
  const gL = Math.min(aL, t.left), gR = Math.max(aR, t.right);
  const lh = parseFloat(getComputedStyle(line).lineHeight) || 20;
  return { row, touch, artInside: Math.round(Math.min(aL - inL, inR - aR)), mid: row ? Math.round((gL + gR) / 2 - (c.left + c.right) / 2) : Math.round((R(art).left + R(art).right) / 2 - (c.left + c.right) / 2), lines: Math.round(R(line).height / lh), text: line.innerText };
})())`;

const HANDS = {
  // 판: 내 손 장 수 · A 든 손 · 버스트 직전(20)
  play1: { dealer: ['9H', 'KC'], me: ['5H'] },
  play2: { dealer: ['9H', 'KC'], me: ['5H', 'JS'] },
  play5: { dealer: ['9H', 'KC'], me: ['2H', '3S', '2D', '4C', '3H'] },
  play7: { dealer: ['9H', 'KC'], me: ['2H', '2S', '2D', '2C', '3H', '3S', '3D'] },
  playA: { dealer: ['AH', 'KC'], me: ['AS', '6H'] },
  play20: { dealer: ['9H', 'KC'], me: ['10D', 'QS'] },
};
// 결과: 딜러 시작 2장 + 뽑을 카드(덱) · 내 손(사람 H) · 다른 사람 손
const RESULTS = [
  { id: 'd2-m1', dealer: ['10S', '9H'], deck: [], me: ['5H'], other: ['10C', '8D'] },
  { id: 'd3-bj', dealer: ['10S', '4H'], deck: ['5D'], me: ['AS', 'KH'], other: ['9C', '9D', '5S'] },
  { id: 'd4-push', dealer: ['2S', '3H'], deck: ['4D', '9C'], me: ['10C', '8D'], other: ['QS', '7H', '2C', '2D'] },
  { id: 'd5-m5', dealer: ['2S', '2H'], deck: ['3D', '3C', 'KC'], me: ['2C', '3S', '2D', '4C', '9H'], other: ['10D', '9S'] },
  { id: 'd6-m7bust', dealer: ['2S', '2H'], deck: ['2D', '3C', '3S', '6C'], me: ['2H', '2S', '2D', '2C', '3H', '3S', 'KD'], other: ['6H', '6S', '6D', '7C'] },
];

async function measure(ctx, h, label, sizes, rows, extra = {}) {
  const { sleep, touchDevice, snap } = ctx;
  for (const zn of sizes) {
    const z = SZ[zn];
    await touchDevice(h.H, z.w, z.h, !z.pc);
    await sleep(500);
    const m = JSON.parse(await h.H.evaluate(BJ_JS));
    rows.push({ label, size: zn, ...extra, ...m });
    if (extra.snap) await snap(h.H, `e-${label}-${TAG()}-${zn}`);
  }
}

async function partE(ctx) {
  const { ROOT, sleep, record, touchDevice, snap } = ctx;
  const people = (process.env.R141_PEOPLE ?? '3,8,10').split(',').map(Number);
  const out = [];
  const rulesOut = [];
  const jumps = [];
  for (const n of people) {
    const h = await harness(ctx, 'e', n);
    const sizes = n === 3 ? SIZES5 : (process.env.R141_E_SIZES_N ?? 'm360s,m360g,pc').split(',');
    // ── 판 · 설명(1판)
    if (!(await h.open('blackjack'))) { record(`R141 E ${n}명 — 블랙잭이 안 나옴`, false); h.close(); continue; }
    for (let guard = 0; guard < 6 && (await h.phaseNow()) !== 'play'; guard += 1) {
      const ph = await h.phaseNow();
      if (ph === 'rules') {
        await sleep(600);
        for (const zn of sizes) {
          const z = SZ[zn];
          await touchDevice(h.H, z.w, z.h, !z.pc);
          await sleep(450);
          rulesOut.push({ n, size: zn, ...JSON.parse(await h.H.evaluate(RULES_JS)), scroll: JSON.parse(await h.H.evaluate(SCROLL_JS)).ok });
          if (n === 3) await snap(h.H, `e-rules-${TAG()}-${zn}`);
        }
      }
      await h.step(ph);
    }
    await sleep(500);
    // 처음 깔린 손(서버 그대로) — 1장인지
    const start = JSON.parse(await h.H.evaluate("JSON.stringify({ me: document.querySelectorAll('.bj-me .bj-cards > .pc-card').length, dealer: document.querySelectorAll('.bj-dealer .bj-cards > .pc-card').length, back: document.querySelectorAll('.bj-dealer .pc-card.back').length, rule: !!document.querySelector('.bj-rule, [data-bj-rule]') })"));
    out.push({ label: 'start', n, size: '-', start });
    for (const [id, hd] of Object.entries(HANDS)) {
      // 사람 H 는 참가자 마지막(들어온 순) — 모두 같은 손을 준다
      h.M.emit('minigame.testBlackjack', { dealer: hd.dealer, hands: [hd.me], deck: ['2C', '3C', '4C', '5C', '6C', '7C', '8C'] });
      await sleep(600);
      await measure(ctx, h, `play-${id}`, sizes, out, { n, snap: n === 3 || (n === 10 && id === 'play7') });
    }
    await h.toLobby();
    // ── 결과(시나리오마다 한 판)
    for (const sc of (process.env.R141_E_RESULTS ? RESULTS.filter((r) => process.env.R141_E_RESULTS.split(',').includes(r.id)) : RESULTS)) {
      if (!(await h.open('blackjack'))) { record(`R141 E ${n}명 ${sc.id} — 안 나옴`, false); continue; }
      for (let guard = 0; guard < 6 && (await h.phaseNow()) !== 'play'; guard += 1) await h.step(await h.phaseNow());
      await sleep(300);
      const hands = Array.from({ length: n }, (_, i) => (i === n - 1 ? sc.me : sc.other));
      h.M.emit('minigame.testBlackjack', { dealer: sc.dealer, hands, deck: sc.deck, status: hands.map(() => 'stand') });
      await sleep(400);
      // 판 → 결과 카드 크기 · 자리(같은 판 · 같은 크기) — 판에서 먼저 잰다
      const playAt = {};
      for (const zn of ['m360g', 'pc']) {
        const z = SZ[zn];
        await touchDevice(h.H, z.w, z.h, !z.pc);
        await sleep(450);
        playAt[zn] = JSON.parse(await h.H.evaluate("JSON.stringify((() => { const c = document.querySelector('.bj-me .bj-cards > .pc-card'); const f = document.querySelector('.bj-felt'); if (!c || !f) return null; const r = c.getBoundingClientRect(); const fr = f.getBoundingClientRect(); return { cw: Math.round(r.width), ch: Math.round(r.height), ft: Math.round(fr.top), fh: Math.round(fr.height) }; })())"));
      }
      await h.step('play');
      await sleep(600 + 600 * 6);
      await measure(ctx, h, `result-${sc.id}`, sizes, out, { n, snap: n === 3 || (n === 10 && sc.id === 'd6-m7bust') });
      for (const zn of ['m360g', 'pc']) {
        const z = SZ[zn];
        await touchDevice(h.H, z.w, z.h, !z.pc);
        await sleep(450);
        const ra = JSON.parse(await h.H.evaluate("JSON.stringify((() => { const c = document.querySelector('.bj-me .bj-cards > .pc-card'); const f = document.querySelector('.bj-felt'); if (!c || !f) return null; const r = c.getBoundingClientRect(); const fr = f.getBoundingClientRect(); return { cw: Math.round(r.width), ch: Math.round(r.height), ft: Math.round(fr.top), fh: Math.round(fr.height) }; })())"));
        jumps.push({ n, id: sc.id, zn, play: playAt[zn], result: ra });
      }
      await h.toLobby();
    }
    h.close();
  }
  // 표
  const rows = ['| 장면 | 인원 | 크기 | 딜러 장·카드 | 나 장·카드 | 알약(나) | 겹침 | 줄임표 | 빈 띠 % (위/아래 px) | 카드 칸 가운데 어긋남 | 스크롤 | PC 채팅 줄 |', '|---|---|---|---|---|---|---|---|---|---|---|---|'];
  for (const r of out) {
    if (r.label === 'start') { rows.push(`| 시작 | ${r.n} | — | 딜러 ${r.start.dealer}장(뒷면 ${r.start.back}) | 나 ${r.start.me}장 | — | 판 위 안내 줄 ${r.start.rule ? '있음' : '없음'} | — | — | — | — | — |`); continue; }
    const d = r.rows.find((x) => x.who === 'dealer') ?? {};
    const me = r.rows.find((x) => x.who === 'me') ?? {};
    rows.push(`| ${r.label} | ${r.n} | ${r.size} | ${d.n}장 ${d.cw}×${d.ch} | ${me.n}장 ${me.cw}×${me.ch} | ${me.pill}${me.pillBelow ? ' ★아래' : ''} | ${r.issues.length ? r.issues.join('<br>') : '0'} | ${r.ell} | ${r.band} (${r.gapTop}/${r.gapBot}) | ${r.boxMid.join(' / ')} | ${r.scroll} | ${SZ[r.size]?.pc ? r.fit?.lines : '—'} |`);
  }
  rows.push('', '설명 화면', '| 인원 | 크기 | 가로 꼴 | 그림↔글 간격 | 그림이 카드 안쪽에서 | 묶음 가운데 어긋남 | 글 줄 수 | 스크롤 0 |', '|---|---|---|---|---|---|---|---|');
  for (const r of rulesOut) rows.push(`| ${r.n} | ${r.size} | ${r.row ? '가로' : '세로'} | ${r.touch} | ${r.artInside} | ${r.mid} | ${r.lines} | ${r.scroll ? '✓' : '✗'} |`);
  rows.push('', '판 → 결과(같은 판 · 같은 크기): 내 카드 폭×높이 · 펠트 위 · 높이', '| 인원 | 장면 | 크기 | 판 | 결과 |', '|---|---|---|---|---|');
  for (const j of jumps) rows.push(`| ${j.n} | ${j.id} | ${j.zn} | ${j.play ? `${j.play.cw}×${j.play.ch} · ${j.play.ft} · ${j.play.fh}` : '—'} | ${j.result ? `${j.result.cw}×${j.result.ch} · ${j.result.ft} · ${j.result.fh}` : '—'} |`);
  table(ROOT, 'e', rows);
  dump(ROOT, 'e', { out, rulesOut, jumps });
  const jbad = jumps.filter((j) => !j.play || !j.result || Math.abs(j.play.ft - j.result.ft) > 1 || Math.abs(j.play.fh - j.result.fh) > 1 || (Math.abs(j.play.ch - j.result.ch) > 1 && j.id !== 'd6-m7bust' && j.id !== 'd5-m5'));
  record(`★★ R141 E 판 → 결과 — 펠트 자리 · 높이 그대로 · 카드 크기 그대로(딜러가 5장 넘게 뽑아 폭이 모자란 때만 줄어듦 · 다른 칸 ${jbad.length})`, jbad.length === 0, JSON.stringify(jbad.slice(0, 4)));
  const meas = out.filter((r) => r.label !== 'start');
  const bad = meas.filter((r) => r.issues.length || r.ell || r.scroll || r.outside.length || r.rows.some((x) => x.pillBelow) || r.boxMid.some((x) => Math.abs(x) > 1) || (SZ[r.size]?.pc && Number(r.fit?.lines) < 6));
  const band = meas.filter((r) => r.band > 12);
  const starts = out.filter((r) => r.label === 'start');
  record(`★★★ R141 E 블랙잭 시작 — 나 1장 · 딜러 1장 + 뒷면 1장 · 판 위 안내 줄 없음(${starts.length}판)`, starts.every((r) => r.start.me === 1 && r.start.dealer === 2 && r.start.back === 1 && !r.start.rule), JSON.stringify(starts.map((r) => r.start)));
  record(`★★★ R141 E 블랙잭 판 · 결과 ${meas.length}칸 — 겹침 0 · 줄임표 0 · 알약 아래로 0 · 가운데 · 스크롤 0 · PC 채팅 6줄(나쁜 칸 ${bad.length})`, bad.length === 0, JSON.stringify(bad.slice(0, 6).map((r) => ({ l: r.label, n: r.n, s: r.size, i: r.issues, e: r.ell, sc: r.scroll, mid: r.boxMid, fit: r.fit?.lines }))));
  record(`★★ R141 E 판 카드 안 빈 띠 ≤ 12%(넘은 칸 ${band.length})`, band.length === 0, JSON.stringify(band.slice(0, 6).map((r) => [r.label, r.n, r.size, r.band, r.gapTop, r.gapBot])));
  const rb = rulesOut.filter((r) => r.touch < 8 || r.artInside < 0 || Math.abs(r.mid) > 2 || r.lines !== 1 || !r.scroll);
  record(`★★ R141 E 블랙잭 설명 화면 — 그림↔글 ≥ 8 · 그림이 카드 안 · 묶음 가운데(±2) · 글 한 줄(나쁜 칸 ${rb.length})`, rb.length === 0, JSON.stringify(rb.slice(0, 6)));
}

/** 공방(GONGBANG=1) 첫 화면에서 방 만들기 — 같이 하기 → [방 만들기] → 퀴즈 → [만들기] (ui-check-gongbang [7] 길) */
export async function gbCreateRoom(ctx, H, title) {
  const { BASE, sleep, realClick } = ctx;
  if (!(await H.evaluate("document.querySelector('[data-gb-make]') !== null"))) {
    await H.goto(`${BASE}/`);
    await H.waitFor("document.querySelector('[data-gb-together]') !== null", 10000).catch(() => false);
    await realClick(H, '[data-gb-together]');
    await H.waitFor("document.querySelector('[data-gb-make]') !== null", 8000).catch(() => false);
  }
  await realClick(H, '[data-gb-make]');
  await H.waitFor("document.querySelector('[data-gb-create]') !== null", 8000).catch(() => false);
  await realClick(H, '[data-gb-create] [data-kind="quiz"]');
  await H.setInput('[data-gb-title]', title);
  await sleep(200);
  await realClick(H, '[data-gb-create] .big-btn');
  await H.waitFor("location.pathname.startsWith('/r/') && document.querySelector('.stage') !== null", 10000).catch(() => false);
  await sleep(500);
  return H.evaluate('location.pathname.slice(3)');
}

/** 방 설정 창에서 미니게임을 keys 만 켠다(사람 화면이 방장일 때 — ui-check.mjs selectMinigames 꼴) */
async function pickMinigames(H, sleep, keys, qn) {
  if (!(await H.evaluate("document.querySelector('.set-sheet') !== null"))) {
    await H.evaluate("(document.querySelector('[data-sum=\"mg\"]') ?? document.querySelector('[data-sum]'))?.click()");
    await H.waitFor("document.querySelector('.set-sheet') !== null", 4000).catch(() => false);
    await sleep(400);
  }
  if (qn) {
    await H.setInput('.set-sheet .count-input', String(qn));
    await sleep(400);
  }
  if (!(await H.evaluate("document.querySelector('[data-mg-all]') !== null"))) {
    await H.evaluate("document.querySelector('.mg-set-row input[role=switch], .mg-set-row [role=switch]')?.click()");
    await H.waitFor("document.querySelector('[data-mg-all]') !== null", 4000).catch(() => false);
    await sleep(500);
  }
  if (!(await H.evaluate("document.querySelector('[data-mg-list]') !== null"))) {
    await H.evaluate("document.querySelector('[data-mg-all]')?.click()");
    await H.waitFor("document.querySelector('[data-mg-list]') !== null", 4000).catch(() => false);
    await sleep(200);
  }
  const want = JSON.stringify(keys);
  for (const pass of ['on', 'off']) {
    const todo = JSON.parse(await H.evaluate(`JSON.stringify([...document.querySelectorAll('[data-mg-list] [data-mg-key]')].filter((c) => (${JSON.stringify(pass)} === 'on') === new Set(${want}).has(c.dataset.mgKey) && c.checked !== (${JSON.stringify(pass)} === 'on')).map((c) => c.dataset.mgKey))`));
    for (const k of todo) {
      await H.evaluate(`document.querySelector('[data-mg-list] [data-mg-key="${k}"]')?.click()`);
      await sleep(250);
    }
  }
  await sleep(300);
  await H.evaluate("document.querySelector('.set-sheet .sheet-close')?.click()");
  await sleep(400);
}

/** E 1명 — 사람 화면 혼자(방장) · 단계는 저절로(서버 R141_ENV 로 배율 1 — 이 부분만 따로 돈다) · 카드는 우연(한 장 더를 3장 될 때까지) */
async function partE1(ctx) {
  const { ROOT, sleep, record, touchDevice, snap, newPage, signUp, createRoom } = ctx;
  const H = await newPage(ctx.browser, 'e1solo', true);
  await touchDevice(H, 1280, 720, false);
  await signUp(H, 'e1s', '혼자블랙');
  await gbCreateRoom(ctx, H, 'R141 혼자');
  await sleep(600);
  await pickMinigames(H, sleep, ['blackjack'], 5);
  await H.evaluate("[...document.querySelectorAll('button')].find((b) => b.innerText.trim() === '게임 시작')?.click()");
  const out = [];
  const until = Date.now() + 240000;
  let measuredPlay = false;
  let measuredResult = false;
  while (Date.now() < until && !measuredResult) {
    const ph = await H.evaluate("document.querySelector('.mg-card')?.dataset.phase ?? ''");
    if (!ph) {
      // 퀴즈 문제 — 방장 넘기기
      if (await H.evaluate("!!document.querySelector('[data-host-next]')")) {
        await H.evaluate("document.querySelector('[data-host-next]')?.click()");
        await sleep(300);
        await H.evaluate("[...document.querySelectorAll('.modal button, .confirm button')].find((b) => b.innerText.trim() === '넘기기')?.click()");
      }
      await sleep(400);
      continue;
    }
    if (ph === 'play' && !measuredPlay) {
      measuredPlay = true;
      await sleep(400);
      // 터지지 않게(판이 바로 끝나 결과를 놓친다) — 2장까지 · 합 14 아래일 때만 한 장 더
      for (let i = 0; i < 2; i += 1) {
        const st = JSON.parse(await H.evaluate("JSON.stringify({ n: document.querySelectorAll('.bj-me .bj-cards > .pc-card').length, sum: Number((document.querySelector('.bj-me [data-bj-sum]')?.dataset.bjSum ?? '0').split('/').pop()) })"));
        if (st.n >= 2 || st.sum >= 14) break;
        await H.evaluate("document.querySelector('[data-bj-hit]:not(:disabled)')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))");
        await sleep(500);
      }
      for (const zn of SIZES5) {
        const z = SZ[zn];
        await touchDevice(H, z.w, z.h, !z.pc);
        await sleep(350);
        out.push({ label: 'play-1명', n: 1, size: zn, ...JSON.parse(await H.evaluate(BJ_JS)) });
        await snap(H, `e1-play-${TAG()}-${zn}`);
      }
      await touchDevice(H, 1280, 720, false);
      await sleep(300);
      await H.evaluate("document.querySelector('[data-bj-stand]:not(:disabled)')?.click()");
    }
    if (ph === 'roundResult') {
      measuredResult = true;
      await sleep(1300);
      for (const zn of SIZES5) {
        const z = SZ[zn];
        await touchDevice(H, z.w, z.h, !z.pc);
        await sleep(300);
        out.push({ label: 'result-1명', n: 1, size: zn, ...JSON.parse(await H.evaluate(BJ_JS)) });
        await snap(H, `e1-result-${TAG()}-${zn}`);
      }
    }
    await sleep(150);
  }
  const rows = ['| 장면 | 크기 | 딜러 장·카드 | 나 장·카드 | 알약(나) | 겹침 | 빈 띠 % | 가운데 | 스크롤 | PC 채팅 줄 |', '|---|---|---|---|---|---|---|---|---|---|'];
  for (const r of out) {
    const d = r.rows.find((x) => x.who === 'dealer') ?? {};
    const me = r.rows.find((x) => x.who === 'me') ?? {};
    rows.push(`| ${r.label} | ${r.size} | ${d.n}장 ${d.cw}×${d.ch} | ${me.n}장 ${me.cw}×${me.ch} | ${me.pill} | ${r.issues.join('<br>') || '0'} | ${r.band} (${r.gapTop}/${r.gapBot}) | ${r.boxMid.join(' / ')} | ${r.scroll} | ${SZ[r.size]?.pc ? r.fit?.lines : '—'} |`);
  }
  // 판 → 결과 같은 크기 카드(같은 화면 크기끼리)
  const pick = (l, zn) => out.find((r) => r.label === l && r.size === zn)?.rows.find((x) => x.who === 'me');
  const jump = SIZES5.map((zn) => [zn, pick('play-1명', zn), pick('result-1명', zn)]).filter(([, a, b]) => a && b && (a.ch !== b.ch || a.cw !== b.cw));
  rows.push('', `판 → 결과 내 카드 크기가 달라진 크기: ${jump.map(([zn, a, b]) => `${zn} ${a.cw}×${a.ch} → ${b.cw}×${b.ch}`).join(' · ') || '없음'}`);
  record(`★★ R141 E 1명 판 → 결과 카드 크기 그대로(다른 크기 ${jump.length})`, jump.length === 0, JSON.stringify(jump));
  table(ROOT, 'e1', rows);
  const bad = out.filter((r) => r.issues.length || r.scroll || r.band > 12 || r.boxMid.some((x) => Math.abs(x) > 1) || (SZ[r.size]?.pc && Number(r.fit?.lines) < 6));
  record(`★★★ R141 E 블랙잭 1명 — 판 · 결과 × 다섯 크기(${out.length}칸) 겹침 0 · 빈 띠 ≤ 12% · 가운데 · 스크롤 0 · PC 채팅 6줄(나쁜 칸 ${bad.length})`, out.length === 10 && bad.length === 0, JSON.stringify(bad.slice(0, 4).map((r) => [r.label, r.size, r.issues, r.band, r.scroll, r.fit?.lines])));
  H.close();
}

/** 미니게임 20종 설명 화면 — 같은 틀(그림 + 글) 검사 */
async function partRules(ctx) {
  const { ROOT, sleep, record, touchDevice, snap } = ctx;
  const sh = await import('../shared/dist/index.js');
  const keys = sh.MINIGAMES.map((m) => m.key).filter((k) => sh.minigameSelectable(k)).filter((k) => !process.env.R141_KEYS || process.env.R141_KEYS.split(',').includes(k));
  const h = await harness(ctx, 'rl', 3);
  const out = [];
  for (const key of keys) {
    if (!(await h.open(key))) { out.push({ key, missing: true }); await h.toLobby(); continue; }
    for (let guard = 0; guard < 4; guard += 1) {
      const ph = await h.phaseNow();
      if (ph === 'rules') {
        await sleep(500);
        for (const zn of SIZES5) {
          const z = SZ[zn];
          await touchDevice(h.H, z.w, z.h, !z.pc);
          await sleep(400);
          out.push({ key, name: sh.minigameInfo(key).name, size: zn, ...JSON.parse(await h.H.evaluate(RULES_JS)), scroll: JSON.parse(await h.H.evaluate(SCROLL_JS)).ok });
          if (zn === 'm360s' || zn === 'pc') await snap(h.H, `rules-${key}-${TAG()}-${zn}`);
        }
        break;
      }
      if (!ph) break;
      await h.step(ph);
    }
    await touchDevice(h.H, 1280, 720, false);
    await h.toLobby();
  }
  const rows = ['| 게임 | 크기 | 꼴 | 그림↔글 간격 | 그림이 카드 안쪽에서 | 묶음 가운데 어긋남 | 설명 글 줄 수 | 계산 풀어 쓴 대목 | 스크롤 0 |', '|---|---|---|---|---|---|---|---|---|'];
  for (const r of out) rows.push(r.missing ? `| ${r.key} | 안 나옴 |` : `| ${r.name} | ${r.size} | ${r.row ? '가로' : '세로'} | ${r.touch} | ${r.artInside} | ${r.mid} | ${r.lines} | ${/점|순위|합|쌍|무효/.test(r.text) ? r.text : ''} | ${r.scroll ? '✓' : '✗'} |`);
  table(ROOT, 'rules', rows);
  dump(ROOT, 'rules', out);
  const bad = out.filter((r) => r.missing || r.touch < 8 || r.artInside < 0 || Math.abs(r.mid) > 2 || !r.scroll);
  record(`★★ R141 설명 화면 ${keys.length}종 × 다섯 크기 — 그림↔글 ≥ 8 · 그림이 카드 안 · 묶음 가운데(±2) · 스크롤 0(나쁜 칸 ${bad.length})`, bad.length === 0, JSON.stringify(bad.slice(0, 8).map((r) => [r.key, r.size, r.touch, r.artInside, r.mid, r.scroll])));
  h.close();
}

export async function r141Flow(ctx, partArg) {
  for (const p of partArg.split(',')) {
    if (p === 'e') await partE(ctx);
    else if (p === 'e1') await partE1(ctx);
    else if (p === 'rules') await partRules(ctx);
    else {
      const parts = await import('./ui-check-r141-parts.mjs').catch(() => null);
      const fn = parts?.[`part${p.toUpperCase()}`] ?? parts?.[`part_${p}`];
      if (fn) await fn(ctx);
      else ctx.record(`R141 — 모르는 부분 ${p}`, false);
    }
  }
}
