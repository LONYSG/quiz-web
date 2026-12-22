// =============================================================================
// ★★★ R145 — 판 시계 한 꼴 · 한 자리 + 네 가지 합격 기준(정렬 · 통일성 · 무너지지 않음 · 전체 스크롤 0)을 여러 방법으로
//   `ui-check --r145=clock,d,e1,sweep,states,compose [--parallel]` · R145_TAG=before|after(표 · 사진 이름) · 고치기 전 빌드는 CLIENT_DIST=tmp/r145/dist-before
//   R145_ENVS=pc,m360,…(기본: clock · d = 15크기 every · e1 = 태블릿 가로 셋 + 대표) · R143_ENGINE=chromium|webkit|both
//   표 tmp/r145/<tag>-<part>[-<engine>].md · 자리 기록 tmp/r145/<tag>-clock-<engine>.json(고치기 전 ↔ 뒤 좌표 견주기) · 사진 docs/design/r145/<tag>/…
//   서버 env 는 ui-check.mjs 가 R143 과 같이 넣는다(GONGBANG · MINIGAME_TEST_STEP · 단계 ×20 · DRAW_ROUND_MS 600000 = 머리 줄 '599초' …)
// =============================================================================
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ENVS, closeAll, kb, kbDown, kbUp, openPage, resize, scene, sceneLine, shot, signUpApi, writeTable } from './ui-check-pw.mjs';
import { rig, goScene, engines, LAYOUT_JS } from './ui-check-r143.mjs';
import { ALIGN_JS } from './ui-check-align.mjs';

export const TAG = () => process.env.R145_TAG ?? 'after';
const tdir = (ROOT) => path.join(ROOT, 'tmp', 'r145');
const sdir = (ROOT) => path.join(ROOT, 'docs', 'design', 'r145', TAG());
const stamp = () => Date.now().toString(36).slice(-3);
const EVERY = ['pc', 'lap', 'm360', 'm360s', 'm390', 'ipadmini-p', 'ipadmini-l', 'ipad-p', 'ipad-l', 'tab-p', 'tab-l', 'fold', 'fold-c', 'iphone-l', 'galaxy-l'];
const envList = (def) => {
  const e = process.env.R145_ENVS;
  if (!e) return def;
  if (e === 'every') return EVERY;
  if (e === 'zoom') return ['pc-z125', 'pc-z150', 'lap-z125', 'lap-z150'];
  return e.split(',');
};
const phoneLand = (en) => ENVS[en]?.form === 'phone' && ENVS[en].w > ENVS[en].h;
const alignLine = (a) => (a.fails.length ? `✗ ${a.fails.slice(0, 3).map((f) => `${f.k} ${f.what} ${f.d}`).join(' · ')}` : `✓ ${a.n}`);
// 가장 긴 닉네임(한글 10자 = 폭 10칸) — 실행 안에서 겹치지 않게 끝 글자만 바꾼다
const HANGUL_TAIL = '가나다라마바사아자차카타파하거너더러머버서어저처커터퍼허고노도로모보소오조초코토포호구누두루무부수우주추쿠투푸후';
// ★ R165 — 시작을 실행마다 무작위로(전: 늘 0 → 중간에 끊긴 실행이 못 지운 계정과 매번 같은 칸에서 닉네임 겹침 409 — R165 넓은 화면 · 이모티콘 검사)
let nickN = Math.floor(Math.random() * HANGUL_TAIL.length * HANGUL_TAIL.length);
export const longNick = () => `가장긴닉네임열글${HANGUL_TAIL[nickN++ % HANGUL_TAIL.length]}${HANGUL_TAIL[Math.floor(nickN / HANGUL_TAIL.length) % HANGUL_TAIL.length]}`;

// ─────────────────────────────────────────────────────────────────────────────
// 시계 하나를 잰다 — 계산된 꼴(글자 크기 · 굵기 · 글 색 · 바탕 · 둥글기 · 안쪽 여백 · 높이) · 카드 위 → 세로 가운데 · 오른쪽 끝 · 머리 줄
//   urgent = 같은 요소에 'urgent' 를 잠깐 붙여 같은 순간 계산된 꼴(남은 5초 꼴 — 클래스가 같으면 꼴이 같다 · 진짜 5초는 states 에서)
// ─────────────────────────────────────────────────────────────────────────────
export const CLOCK_SEL = '[data-play-clock], .q-timer, [data-draw-left], [data-liar-left], [data-mg-left], .mg-left.mono';
export const CLOCK_STYLE_JS = `JSON.stringify((() => {
  const vis = (e) => { if (!e || !e.getClientRects().length) return false; const cs = getComputedStyle(e); return cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.05; };
  const all = [...document.querySelectorAll(${JSON.stringify(CLOCK_SEL)})].filter((e) => vis(e) && !e.classList.contains('next-dots') && !e.closest('.next-dots'));
  const el = all[0];
  if (!el) return { n: 0, dots: [...document.querySelectorAll('.next-dots')].some(vis) };
  // 남은 5초의 뜀(pulse — transform scale)이 상자를 키워 자리가 1.5px 흔들렸다 → 재는 동안만 움직임을 멈춘다(꼴 · 자리는 멈춘 상자로)
  const animWas = el.style.animation; el.style.animation = 'none'; void el.offsetWidth;
  const st = () => { const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return { fs: cs.fontSize, fw: cs.fontWeight, color: cs.color, bg: cs.backgroundColor, radius: cs.borderTopLeftRadius, pad: [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft].join(' '), h: Math.round(r.height * 10) / 10, lh: cs.lineHeight, ff: cs.fontFamily.split(',')[0].replace(/["']/g, '').trim(), num: cs.fontVariantNumeric }; };
  const base = st();
  const had = el.classList.contains('urgent');
  if (!had) el.classList.add('urgent');
  const urgent = st();
  if (!had) el.classList.remove('urgent');
  const r = el.getBoundingClientRect();
  const card = el.closest('.card');
  const cr = card?.getBoundingClientRect();
  const ccs = card ? getComputedStyle(card) : null;
  const inR = cr ? cr.right - parseFloat(ccs.borderRightWidth) - parseFloat(ccs.paddingRight) : innerWidth;
  const head = el.closest('.q-head, .draw-head, .liar-head, .mg-head, .solo-bar, header');
  const hb = head?.getBoundingClientRect();
  // 머리 줄의 낱 요소(감싸는 칸 .draw-head-l/c/r 은 그 안의 것)
  const atoms = head ? [...head.children].flatMap((c) => (/draw-head-[lcr]/.test(String(c.className)) ? [...c.children] : [c])).filter(vis).filter((e) => !e.classList.contains('mg-spacer')) : [];
  const nm = (e) => (e === el ? '시계' : String(e.className).split(' ').filter((x) => !/^(mono|tiny|ghost)$/.test(x))[0] || e.tagName.toLowerCase());
  const box = (e) => { const b = e.getBoundingClientRect(); return { x: Math.round(b.left * 10) / 10, y: Math.round(b.top * 10) / 10, w: Math.round(b.width * 10) / 10, h: Math.round(b.height * 10) / 10 }; };
  const cys = atoms.map((a) => { const b = a.getBoundingClientRect(); return b.top + b.height / 2; });
  // 겹침 · 줄바꿈 · 잘림(머리 줄 안)
  const over = [];
  for (let i = 0; i < atoms.length; i += 1) for (let j = i + 1; j < atoms.length; j += 1) { const a = atoms[i].getBoundingClientRect(), b = atoms[j].getBoundingClientRect(); const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (w > 1 && h > 1) over.push(nm(atoms[i]) + '×' + nm(atoms[j])); }
  // 줄 수 — 글을 담은 칸(가장 가까운 inline 아닌 조상 · 요소 안)마다 따로 센다: 위아래로 쌓은 두 칸(이름표 + 값)은 줄바뀜이 아니다 · 한 칸의 글이 두 줄이면 줄바뀜
  const lines = (e) => { const by = new Map(); const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) { if (!n.data.trim() || n.parentElement.closest('.avatar, [aria-hidden="true"]') || getComputedStyle(n.parentElement).visibility === 'hidden') continue; let box = n.parentElement; while (box !== e && getComputedStyle(box).display === 'inline') box = box.parentElement; if (!by.has(box)) by.set(box, []); const tops = by.get(box); const rg = document.createRange(); rg.selectNodeContents(n); for (const rr of rg.getClientRects()) if (rr.width > 0.5 && !tops.some((t) => Math.abs(t - (rr.top + rr.height / 2)) < 4)) tops.push(rr.top + rr.height / 2); } return Math.max(0, ...[...by.values()].map((t) => t.length)); };
  const wrapped = atoms.filter((a) => lines(a) > 1).map(nm);
  const clipped = atoms.filter((a) => { const b = a.getBoundingClientRect(); if (b.right > innerWidth + 0.5 || b.left < -0.5) return true; if (cr && (b.right > cr.right + 0.5 || b.left < cr.left - 0.5)) return true; for (let p = a.parentElement; p && p !== card; p = p.parentElement) { const cs = getComputedStyle(p); if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue; const pb = p.getBoundingClientRect(); if (b.right > pb.right + 0.5 || b.left < pb.left - 0.5 || b.top < pb.top - 0.5 || b.bottom > pb.bottom + 0.5) return true; } return (a.scrollWidth > a.clientWidth + 1 && getComputedStyle(a).overflowX !== 'visible'); }).map(nm);
  const out = {
    n: all.length, text: el.textContent.replace(/\\s+/g, ''), cls: String(el.className), isPill: el.classList.contains('q-timer'), comp: el.dataset.playClock ?? null,
    style: base, urgent, had,
    cy: cr ? Math.round((r.top + r.height / 2 - cr.top) * 10) / 10 : null,
    right: Math.round((inR - r.right) * 10) / 10,
    cardPadTop: ccs ? Math.round((parseFloat(ccs.borderTopWidth) + parseFloat(ccs.paddingTop)) * 10) / 10 : null,
    headTop: hb && cr ? Math.round((hb.top - cr.top) * 10) / 10 : null, headH: hb ? Math.round(hb.height * 10) / 10 : null,
    headCls: head ? String(head.className).split(' ')[0] : null, cardCls: card ? String(card.className).split(' ').slice(0, 3).join('.') : null,
    headSpread: cys.length > 1 ? Math.round((Math.max(...cys) - Math.min(...cys)) * 10) / 10 : 0,
    atoms: atoms.map((a) => ({ k: nm(a), ...box(a), t: (a.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 16) })),
    card: cr ? box(card) : null, head: hb ? box(head) : null,
    over, wrapped, clipped,
  };
  el.style.animation = animWas;
  return out;
})())`;

const STYLE_KEYS = ['fs', 'fw', 'color', 'bg', 'radius', 'pad'];
const styleDiff = (a, b) => {
  if (!a || !b) return ['없음'];
  const d = STYLE_KEYS.filter((k) => a[k] !== b[k]).map((k) => `${k} ${a[k]}≠${b[k]}`);
  if (Math.abs(a.h - b.h) > 1) d.push(`h ${a.h}≠${b.h}`);
  return d;
};
const THEMES = ['pastel', 'night', 'office'];
async function themed(P, fn) {
  const out = {};
  for (const t of THEMES) {
    await P.evaluate(`document.documentElement.dataset.theme = ${JSON.stringify(t)}`);
    await new Promise((r) => setTimeout(r, 160));
    out[t] = await fn(t);
  }
  await P.evaluate("document.documentElement.dataset.theme = 'pastel'");
  return out;
}

// 미니게임까지(5문제 중간 1회) — 문제를 넘기며 기다리고, 원하는 단계까지 testStep
export async function toMinigame(ctx, r, key, want = 'play') {
  const { sleep } = ctx;
  r.M.emit('lobby.updateSettings', { mode: 'quiz', minigameOnly: false, questionCount: 5, minigames: true, minigameKeys: [key] });
  await sleep(400);
  r.M.emit('game.start', {});
  const skipped = new Set();
  const until = Date.now() + 80000;
  while (Date.now() < until && !(await r.P.evaluate("document.querySelector('.mg-card') !== null"))) {
    if (r.M.epoch != null && !skipped.has(r.M.epoch)) { skipped.add(r.M.epoch); r.M.emit('host.forceSkip', { epoch: r.M.epoch }); }
    await sleep(200);
  }
  const phase = () => r.P.evaluate("document.querySelector('.mg-card')?.dataset.phase ?? ''");
  for (let g = 0; g < 6 && (await phase()) !== want; g += 1) { r.M.emit('minigame.testStep', {}); await sleep(700); }
  return (await phase()) === want;
}

// 장면 열기 — 이름 → 여는 함수(장면을 하나 이상 재는 콜백을 받음)
//   each(name, extraNote) 는 지금 화면의 시계를 잰다
function sceneOpeners(ctx, eng, en) {
  const { BASE, sleep } = ctx;
  return [
    ['quiz', async (each) => { const r = await rig(ctx, { kind: 'quiz', n: 3, engine: eng, env: en, tag: 'kq', nicks: [longNick(), longNick()], pNick: longNick() }); try { if (await goScene(ctx, r, 'quiz')) { await sleep(600); await each(r.P, 'quiz'); } } finally { await r.close(); } }],
    ['song', async (each) => { const r = await rig(ctx, { kind: 'quiz', n: 3, engine: eng, env: en, tag: 'ks' }); try { r.M.emit('lobby.updateSettings', { mode: 'song', questionCount: 5 }); await sleep(500); r.M.emit('game.start', {}); if (await r.P.waitFor("document.querySelector('.question-card .q-timer') !== null", 25000)) { await sleep(800); await each(r.P, 'song'); } } finally { await r.close(); } }],
    ['solo', async (each) => {
      const P = await openPage(eng, en, `k-solo-${eng}-${en}`, { base: BASE });
      try {
        const st = stamp();
        await signUpApi(P, BASE, `${ctx.ACCOUNT_PREFIX}_ko${st}${nickN}`.toLowerCase(), longNick());
        await P.goto(`${BASE}/`);
        await P.waitFor("document.querySelector('[data-gb-solo]') !== null", 10000);
        await P.tap('[data-gb-solo]');
        await P.waitFor("document.querySelector('[data-solo-start]') !== null", 8000);
        await P.tap('[data-solo-start]');
        if (await P.waitFor("document.querySelector('[data-solo-q]')?.dataset.soloPhase === 'question' && !!document.querySelector('[data-solo-q] .q-timer')", 20000)) { await sleep(700); await each(P, 'solo'); }
      } finally { await P.close(); }
    }],
    ['draw', async (each) => {
      const r = await rig(ctx, { kind: 'draw', n: 3, engine: eng, env: en, tag: 'kd', nicks: [longNick(), longNick()], pNick: longNick() });
      try {
        r.M.emit('lobby.updateSettings', { questionCount: 5, mode: 'draw', minigameRounds: 1 });
        await sleep(400);
        r.M.emit('game.start', {});
        if (!(await r.P.waitFor("document.querySelector('.room')?.dataset.drawPhase === 'draw'", 20000))) return;
        await sleep(2600); // 차례 알림(2.2초)이 지나간 뒤
        await each(r.P, 'draw-guess');
        r.M.emit('draw.testLongWord', {});
        await sleep(300);
        for (const kind of ['length', 'initial', 'topic']) { r.M.emit('draw.hint', { kind }); await sleep(200); }
        await sleep(500);
        await each(r.P, 'draw-guess-long');
        r.M.emit('draw.testNextDrawer', { target: r.hId });
        r.M.emit('draw.testStep', {});
        await r.P.waitFor("document.querySelector('.room')?.dataset.drawPhase === 'reveal'", 8000);
        r.M.emit('draw.testStep', {});
        if (await r.P.waitFor("document.querySelector('[data-draw-canvas]')?.classList.contains('can') && document.querySelector('.room')?.dataset.drawPhase === 'draw'", 15000)) {
          await sleep(2600);
          await each(r.P, 'draw-draw');
        }
        // 그림왕 투표까지(한 바퀴 = 사람 수만큼 그림)
        for (let g = 0; g < 12 && !(await r.P.evaluate("!!document.querySelector('[data-draw-phase=\"king\"]')")); g += 1) { r.M.emit('draw.testStep', {}); await sleep(900); }
        if (await r.P.evaluate("!!document.querySelector('[data-draw-phase=\"king\"]')")) { await sleep(600); await each(r.P, 'draw-king'); }
      } finally { await r.close(); }
    }],
    ['liar', async (each) => {
      const r = await rig(ctx, { kind: 'liar', n: 4, engine: eng, env: en, tag: 'kl', nicks: [longNick(), longNick(), longNick()], pNick: longNick() });
      try {
        if (!(await goScene(ctx, r, 'liar-me'))) return;
        await each(r.P, 'liar-describe-me');
        const seen = new Set(['describe-me']);
        for (let g = 0; g < 16; g += 1) {
          r.M.emit('liar.testStep', {});
          await sleep(900);
          const s = await scene(r.P);
          if (s.state !== 'LIAR') break;
          const ph = `${s.liarPhase}${s.liarMyTurn ? '-me' : ''}`;
          if (seen.has(ph)) continue;
          seen.add(ph);
          await each(r.P, `liar-${ph}`);
        }
      } finally { await r.close(); }
    }],
    ...['ox', 'angle', 'circle', 'photo'].map((key) => [`mg-${key}`, async (each) => {
      const r = await rig(ctx, { kind: 'quiz', n: 3, engine: eng, env: en, tag: `km${key.slice(0, 2)}` });
      try {
        if (key === 'ox') {
          if (await toMinigame(ctx, r, key, 'rules')) { await sleep(400); await each(r.P, 'mg-rules'); }
          for (let g = 0; g < 4 && (await r.P.evaluate("document.querySelector('.mg-card')?.dataset.phase ?? ''")) !== 'play'; g += 1) { r.M.emit('minigame.testStep', {}); await sleep(700); }
        } else await toMinigame(ctx, r, key, 'play');
        if ((await r.P.evaluate("document.querySelector('.mg-card')?.dataset.phase ?? ''")) === 'play') { await sleep(500); await each(r.P, `mg-play-${key}`); }
      } finally { await r.close(); }
    }]),
  ];
}

// ─────────────────────────────────────────────────────────────────────────────
// clock — 0부 A(고치기 전 실패) · A 확인 · 통일성 ①③ · 정렬 ②③ · 무너지지 않음 ①(가장 긴 상태) — 엔진 × 크기 × 게임 · 단계
// ─────────────────────────────────────────────────────────────────────────────
async function partClock(ctx) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  const envs = envList(EVERY);
  for (const eng of engines()) {
    const rec = [];
    for (const en of envs) {
      if (phoneLand(en)) { rec.push({ eng, en, scene: '(폰 가로 — 돌려 달라는 화면 · 시계 없음)', skip: true }); continue; }
      const only = process.env.R145_SCENES ? process.env.R145_SCENES.split(',') : null; // 장면 고르기(다시 잴 때) — 퀴즈는 기준이라 늘 연다
      for (const [name, open] of sceneOpeners(ctx, eng, en).filter(([nm]) => !only || nm === 'quiz' || only.includes(nm))) {
        try {
          await open(async (P, sc) => {
            const s = await scene(P);
            const m = JSON.parse(await P.evaluate(CLOCK_STYLE_JS));
            // 머리 줄 게이트 A(A1 세로 가운데 · A8 잘림)
            const al = m.headCls ? JSON.parse(await P.evaluate(ALIGN_JS({ root: '', checks: [{ k: 'A1', row: `.${m.headCls}`, items: ':scope > :not(.mg-spacer):not(.draw-head-l):not(.draw-head-c):not(.draw-head-r), :scope > .draw-head-l > *, :scope > .draw-head-c > *, :scope > .draw-head-r > *' }, { k: 'A8', els: `.${m.headCls} > *` }] }))) : { fails: [{ k: 'A0', what: '머리 줄 없음', d: 0 }], n: 0 };
            let file = '';
            if (['pc', 'm360s', 'ipadmini-l', 'fold-c', 'pc-z150'].includes(en)) {
              file = await shot(P, path.join(sdir(ROOT), 'clock'), `${eng}-${en}-${sc}`);
              // 머리 줄 부분 사진(한 장에 나란히 붙일 것)
              if (m.card && m.head) {
                const clip = { x: Math.max(0, m.card.x), y: Math.max(0, m.card.y), width: Math.min(m.card.w, P.env.w - Math.max(0, m.card.x)), height: Math.min(m.head.y + m.head.h - m.card.y + 10, 140) };
                mkdirSync(path.join(sdir(ROOT), 'heads'), { recursive: true });
                await P.pw.screenshot({ path: path.join(sdir(ROOT), 'heads', `${eng}-${en}-${sc}.png`), clip }).catch(() => {});
              }
            }
            // 세 테마(사진을 찍은 뒤 — 테마를 바꾸면 바탕 색이 옮아가는 동안 사진이 어둡게 찍혔다)
            const th = m.n ? await themed(P, async () => JSON.parse(await P.evaluate(CLOCK_STYLE_JS))) : null;
            await sleep(500);
            rec.push({ eng, en, scene: sc, sc: sceneLine(s), m, th, al: { n: al.n, fails: al.fails }, file: file ? path.basename(file) : '' });
            // 키보드가 뜬 상태(터치 기기 · 흉내) — 같은 장면에서 키보드를 올려 한 번 더(퀴즈도 같이 → 같은 상태끼리 견준다)
            if (ENVS[en].touch && process.env.R145_NO_KB !== '1' && m.n && (await P.evaluate("!!document.querySelector('[data-chat-input], [data-solo-input]')"))) {
              await kbUp(P, '[data-chat-input], [data-solo-input]');
              await sleep(700);
              const mk = JSON.parse(await P.evaluate(CLOCK_STYLE_JS));
              const sk = await scene(P);
              const alk = mk.headCls ? JSON.parse(await P.evaluate(ALIGN_JS({ root: '', checks: [{ k: 'A1', row: `.${mk.headCls}`, items: ':scope > :not(.mg-spacer):not(.draw-head-l):not(.draw-head-c):not(.draw-head-r), :scope > .draw-head-l > *, :scope > .draw-head-c > *, :scope > .draw-head-r > *' }, { k: 'A8', els: `.${mk.headCls} > *` }] }))) : { fails: [{ k: 'A0', what: '머리 줄 없음', d: 0 }], n: 0 };
              let fk = '';
              if (['m360s', 'ipadmini-l', 'fold-c'].includes(en)) fk = await shot(P, path.join(sdir(ROOT), 'clock'), `${eng}-${en}-${sc}-kb`);
              rec.push({ eng, en, scene: `${sc}-kb`, sc: sceneLine(sk), m: mk, th: null, al: { n: alk.n, fails: alk.fails }, file: fk ? path.basename(fk) : '' });
              await kbDown(P);
              await sleep(400);
            }
          });
        } catch (e) {
          rec.push({ eng, en, scene: name, err: String(e.message).slice(0, 120) });
          console.log(`  [r145 clock] ${eng}/${en} ${name} 멈춤: ${String(e.message).slice(0, 120)}`);
        }
      }
    }
    writeFileSync(path.join(tdir(ROOT), `${T}-clock-${eng}${process.env.R145_SUFFIX ?? ''}.json`), JSON.stringify(rec, null, 1));
    clockTable(ROOT, T, eng, rec, envs);
  }
}

// 표 — 기준 = 같은 엔진 · 같은 크기 · 같은 테마의 퀴즈
function clockTable(ROOT, T, eng, rec, envs) {
  const rows = ['| 크기 | 장면 | 시계 | 꼴(퀴즈와 다른 것 · 파스텔) | 밤 · 사무실 | 5초 꼴 | 카드 위 → 가운데(퀴즈) | 오른쪽 끝 | 머리 줄 세로 차 | 겹침 · 줄바뀜 · 잘림 | 게이트 A | 판정 |', '|---|---|---|---|---|---|---|---|---|---|---|---|'];
  let fail = 0, n = 0, unmeasured = 0;
  const sum = { style: 0, theme: 0, urgent: 0, y: 0, right: 0, head: 0, brk: 0, gate: 0 };
  for (const en of envs) {
    const q0 = rec.find((x) => x.en === en && x.scene === 'quiz' && x.m?.n);
    const qk = rec.find((x) => x.en === en && x.scene === 'quiz-kb' && x.m?.n);
    for (const x of rec.filter((y) => y.en === en)) {
      const q = x.scene.endsWith('-kb') ? qk : q0;
      if (x.skip) { rows.push(`| ${en} | ${x.scene} | | | | | | | | | | — |`); continue; }
      n += 1;
      if (x.err) { unmeasured += 1; rows.push(`| ${en} | ${x.scene} | 오류 ${x.err} | | | | | | | | | 미측정 |`); continue; }
      const m = x.m;
      if (!m.n && m.dots) { rows.push(`| ${en} | ${x.scene} | 넘김 점(시계 없음 · 다음 단계로 넘어가는 중 — 같이 하기 정답 공개와 같은 부품) | | | | | | | | | — |`); n -= 1; continue; }
      if (!m.n) { fail += 1; rows.push(`| ${en} | ${x.scene} | 없음 | | | | | | | | | ✗ |`); continue; }
      // 이미 남은 5초(urgent)인 순간에 잰 칸은 퀴즈의 5초 꼴과 견준다(같은 상태끼리)
      const sd = q ? styleDiff(m.style, m.had ? q.m.urgent : q.m.style) : ['기준 없음'];
      const td = q && x.th && q.th ? ['night', 'office'].flatMap((t) => styleDiff(x.th[t].style, q.th[t].style).map((d) => `${t === 'night' ? '밤' : '사무실'} ${d}`)) : [];
      const ud = q ? styleDiff(m.urgent, q.m.urgent) : [];
      const dy = q && m.cy != null ? Math.round((m.cy - q.m.cy) * 10) / 10 : null;
      const dr = q ? Math.round((m.right - q.m.right) * 10) / 10 : null;
      const brk = [...m.over.map((o) => `겹침 ${o}`), ...m.wrapped.map((o) => `줄바뀜 ${o}`), ...m.clipped.map((o) => `잘림 ${o}`)];
      const al = x.al;
      const bad = { style: sd.length > 0, theme: td.length > 0, urgent: ud.length > 0, y: dy === null || Math.abs(dy) > 1, right: dr === null || Math.abs(dr) > 1, head: m.headSpread > 1, brk: brk.length > 0, gate: al.fails.length > 0 };
      for (const k of Object.keys(bad)) if (bad[k]) sum[k] += 1;
      const ok = !Object.values(bad).some(Boolean);
      if (!ok) fail += 1;
      rows.push(`| ${en} | ${x.scene} | "${m.text}" ${m.isPill ? '알약' : '글자'}${m.comp ? ` · ${m.comp}` : ''} | ${sd.length ? sd.join(' · ') : '=퀴즈'} | ${td.length ? td.slice(0, 3).join(' · ') : '='} | ${ud.length ? ud.slice(0, 2).join(' · ') : '='} | ${m.cy}${q ? ` (${q.m.cy} · 차 ${dy})` : ''} | ${dr} | ${m.headSpread} | ${brk.length ? brk.slice(0, 3).join(' · ') : 0} | ${alignLine(al)} | ${ok ? '통과' : '✗'}${x.file ? ` · ${x.file}` : ''} |`);
    }
  }
  const head = `R145 시계(${T} · ${eng}) — 칸 ${n} · 실패 ${fail} · 미측정 ${unmeasured} | 꼴 ${sum.style} · 테마 ${sum.theme} · 5초 꼴 ${sum.urgent} · 세로 자리 ${sum.y} · 오른쪽 끝 ${sum.right} · 머리 줄 세로 차 ${sum.head} · 겹침/줄바뀜/잘림 ${sum.brk} · 게이트 A ${sum.gate}`;
  rows.unshift(head, '', '기준 = 같은 엔진 · 같은 크기 · 같은 테마의 같이 하기 퀴즈 시계(옅은 알약). 세로 자리 = 카드 위 끝 → 시계 세로 가운데(퀴즈와 1px 안). 5초 꼴 = 같은 요소에 urgent 를 붙인 순간의 계산된 꼴.', '');
  writeTable(tdir(ROOT), `${T}-clock-${eng}${process.env.R145_SUFFIX ?? ''}.md`, rows);
  console.log(`[r145 clock] ${head}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// d — 0부 D: 미니게임 입력 줄(입력칸 · 단위 · [확인])의 세로 가운데(A1) · 사진과 입력 줄 사이(360)
// ─────────────────────────────────────────────────────────────────────────────
const D_KEYS = ['photo', 'price', 'estimate', 'photoyear', 'many', 'unique'];
const D_JS = `JSON.stringify((() => {
  const vis = (e) => { if (!e || !e.getClientRects().length) return false; const cs = getComputedStyle(e); return cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const row = [...document.querySelectorAll('.quiz-num-row')].find(vis);
  if (!row) return { row: false };
  const its = [...row.children].filter(vis);
  const c = (e) => { const b = e.getBoundingClientRect(); return Math.round((b.top + b.height / 2) * 10) / 10; };
  const inp = row.querySelector('input'); const btn = row.querySelector('button');
  const cs = btn ? getComputedStyle(btn) : null;
  // 덩어리 사이 — 입력 줄 바로 위 형제 덩어리 아래 끝 ↔ 입력 줄 덩어리(.quiz-num) 위 끝 · 같은 부모 안 다른 형제 사이 간격들
  const form = row.closest('.quiz-num') ?? row;
  const par = form.parentElement;
  const sibs = par ? [...par.children].filter(vis).filter((e) => getComputedStyle(e).position !== 'absolute') : [];
  const gaps = [];
  for (let i = 1; i < sibs.length; i += 1) gaps.push({ a: String(sibs[i - 1].className).split(' ')[0], b: String(sibs[i].className).split(' ')[0], g: Math.round((sibs[i].getBoundingClientRect().top - sibs[i - 1].getBoundingClientRect().bottom) * 10) / 10 });
  const pcs = par ? getComputedStyle(par) : null;
  return { row: true, n: its.length, inp: inp ? c(inp) : null, btn: btn ? c(btn) : null, d: inp && btn ? Math.round(Math.abs(c(inp) - c(btn)) * 10) / 10 : null,
    btnMargin: cs ? [cs.marginTop, cs.marginBottom].join(' ') : null, btnH: btn ? Math.round(btn.getBoundingClientRect().height) : null, inpH: inp ? Math.round(inp.getBoundingClientRect().height) : null,
    gaps, parGap: pcs ? pcs.rowGap : null, tokens: ['--gap-block', '--pad-card'].map((v) => getComputedStyle(form).getPropertyValue(v).trim()) };
})())`;
async function partD(ctx) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  const envs = envList(EVERY).filter((e) => !phoneLand(e));
  const rows = ['| 엔진 | 크기 | 게임 | 장면 | 입력칸 ↔ [확인] 세로 가운데 차 | 단추 바깥 여백(위 아래) · 높이 단추/입력 | 게이트 A1(줄 목록) | 덩어리 사이 간격(위 → 아래) | 판정 |', '|---|---|---|---|---|---|---|---|---|'];
  let fail = 0, n = 0;
  for (const eng of engines()) for (const en of envs) for (const key of D_KEYS) {
    n += 1;
    let r;
    try {
      r = await rig(ctx, { kind: 'quiz', n: 3, engine: eng, env: en, tag: `dd${key.slice(0, 2)}`, chat: 2 });
      const ok = await toMinigame(ctx, r, key, 'play');
      await sleep(700);
      const s = await scene(r.P);
      if (!ok) { fail += 1; rows.push(`| ${eng} | ${en} | ${key} | 미측정(판에 못 감 · ${s.mg ?? s.state}) | | | | | 미측정 |`); continue; }
      const m = JSON.parse(await r.P.evaluate(D_JS));
      const al = JSON.parse(await r.P.evaluate(ALIGN_JS({ root: '.mg-card', checks: [{ k: 'A1', row: '.quiz-num-row', items: ':scope > :is(input, button, .quiz-num-unit)' }] })));
      const file = ['pc', 'm360', 'm360s', 'ipadmini-l'].includes(en) ? await shot(r.P, path.join(sdir(ROOT), 'd'), `d-${eng}-${en}-${key}`) : '';
      if (!m.row) { fail += 1; rows.push(`| ${eng} | ${en} | ${key} | ${sceneLine(s).split(' · ')[1]} | 입력 줄 없음(제출 뒤 · 구경?) | | ${alignLine(al)} | | ✗ |`); continue; }
      const pass = al.fails.length === 0 && (m.d === null || m.d <= 1);
      if (!pass) fail += 1;
      rows.push(`| ${eng} | ${en} | ${key} | ${sceneLine(s).split(' · ')[1]} | ${m.d ?? '단추 없음'} | ${m.btnMargin ?? '-'} · ${m.btnH}/${m.inpH} | ${alignLine(al)} | ${m.gaps.map((g) => `${g.a}→${g.b} ${g.g}`).join(' · ')} (부모 gap ${m.parGap} · 토큰 ${m.tokens.join('/')}) | ${pass ? '통과' : '✗'}${file ? ` · ${path.basename(file)}` : ''} |`);
    } catch (e) {
      fail += 1; rows.push(`| ${eng} | ${en} | ${key} | 오류 ${String(e.message).slice(0, 80)} | | | | | 미측정 |`);
    } finally { await r?.close().catch(() => {}); }
  }
  rows.unshift(`R145 D(${T}) — 미니게임 입력 줄 · 칸 ${n} · 실패/미측정 ${fail}`, '');
  writeTable(tdir(ROOT), `${T}-d${process.env.R145_SUFFIX ?? ''}.md`, rows);
  console.log(`[r145 d] ${T} 칸 ${n} 실패 ${fail}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// e1 — 0부 E1 · E: 남이 그릴 차례 알림("○○ 차례!") — 가장 긴 닉네임 · 태블릿 가로 + 키보드의 작은 그림판 → 한 줄 · 판 안 · "차례!" 안 잘림
//   + E2 그림판 크기(키보드 동안 맞히는 · 그리는) · 여백 표
// ─────────────────────────────────────────────────────────────────────────────
const TURN_JS = `JSON.stringify((() => {
  const vis = (e) => { if (!e || !e.getClientRects().length) return false; const cs = getComputedStyle(e); return cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.05; };
  const pane = [...document.querySelectorAll('[data-draw-turn]')].find(vis);
  const wrap = document.querySelector('.draw-wrap');
  const wb = wrap?.getBoundingClientRect();
  if (!pane) return { pane: false, wrap: wb ? Math.round(wb.width) : null };
  const card = pane.querySelector('.draw-turn-pill, .draw-turn-card') ?? pane;
  const b = card.getBoundingClientRect();
  // 줄 수 — 글 조각(닉네임 · "차례!")의 줄 윗선이 몇 개인가(프로필 동그라미 안 글자는 뺀다 · 3px 안은 같은 줄)
  const tops = []; const w = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) { if (!n.data.trim() || n.parentElement.closest('.avatar')) continue; const rg = document.createRange(); rg.selectNodeContents(n); for (const rr of rg.getClientRects()) if (rr.width > 0.5 && !tops.some((t) => Math.abs(t - (rr.top + rr.height / 2)) < 4)) tops.push(rr.top + rr.height / 2); }
  const nameEl = card.querySelector('b');
  const nb = nameEl?.getBoundingClientRect();
  const ell = nameEl ? nameEl.scrollWidth > nameEl.clientWidth + 1 : false;
  // "차례!" 글이 보이는 영역 안(카드 안 · 판 안)인가 — 마지막 글 조각
  const rg = document.createRange(); const last = card.querySelector('.draw-turn-tail') ?? [...card.childNodes].reverse().find((c) => c.nodeType === 3 && c.data.trim());
  let tail = null; if (last) { rg.selectNodeContents(last); const tb = rg.getBoundingClientRect(); tail = { l: tb.left, r: tb.right, w: tb.width }; }
  const inBoard = wb ? b.left >= wb.left - 0.5 && b.right <= wb.right + 0.5 && b.top >= wb.top - 0.5 && b.bottom <= wb.bottom + 0.5 : null;
  return { pane: true, kind: pane.dataset.drawTurn, text: card.textContent.replace(/\\s+/g, ' ').trim(), lines: tops.length, w: Math.round(b.width), h: Math.round(b.height),
    board: wb ? { w: Math.round(wb.width), h: Math.round(wb.height) } : null, inBoard, overR: wb ? Math.round((b.right - wb.right) * 10) / 10 : null,
    nameW: nb ? Math.round(nb.width) : null, nameEll: ell, tailIn: tail && wb ? tail.w > 0 && tail.r <= Math.min(b.right, wb.right) + 0.5 : null };
})())`;
async function partE1(ctx) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  const envs = envList(['ipadmini-l', 'ipad-l', 'tab-l', 'pc', 'm360s', 'm360', 'ipadmini-p', 'fold-c']);
  const rows = ['| 엔진 | 크기 | 키보드 | 장면 | 알림 글 | 줄 수 | 판 안 | 오른쪽 넘침 | 닉네임 … | "차례!" 보임 | 그림판 | 판정 |', '|---|---|---|---|---|---|---|---|---|---|---|---|'];
  let fail = 0, n = 0;
  for (const eng of engines()) for (const en of envs) for (const withKb of ENVS[en].touch ? [true, false] : [false]) {
    n += 1;
    let r;
    try {
      const nicks = [longNick(), longNick()];
      r = await rig(ctx, { kind: 'draw', n: 3, engine: eng, env: en, tag: `e1${withKb ? 'k' : 'n'}`, chat: 3, nicks, pNick: longNick() });
      if (!(await goScene(ctx, r, 'guesser'))) { fail += 1; rows.push(`| ${eng} | ${en} | ${withKb ? '○' : '×'} | 미측정 | | | | | | | | 미측정 |`); continue; }
      if (withKb) { await kbUp(r.P, '[data-chat-input]'); await sleep(700); }
      // 다음 그림 = 봇(가장 긴 닉네임) — 키보드가 뜬 채로 차례 알림을 받는다
      const botId = r.bots[1]?.snap?.me?.accountId;
      r.M.emit('draw.testNextDrawer', { target: botId });
      r.M.emit('draw.testStep', {});
      await r.P.waitFor("document.querySelector('.room')?.dataset.drawPhase === 'reveal'", 8000);
      r.M.emit('draw.testStep', {});
      let m = { pane: false };
      const until = Date.now() + 6000;
      while (Date.now() < until) { m = JSON.parse(await r.P.evaluate(TURN_JS)); if (m.pane && m.kind === 'other') break; await sleep(60); }
      await sleep(500); // 튀어나오는 움직임(pop-in)이 끝난 뒤 — 알림은 2.2초 보인다
      if (m.pane) m = JSON.parse(await r.P.evaluate(TURN_JS));
      const s = await scene(r.P);
      const file = await shot(r.P, path.join(sdir(ROOT), 'e1'), `e1-${eng}-${en}-${withKb ? 'kb' : 'nokb'}`);
      if (!m.pane) { fail += 1; rows.push(`| ${eng} | ${en} | ${withKb ? '○' : '×'} | ${sceneLine(s).split(' · ')[1]} | 알림을 못 만남 | | | | | | ${m.wrap ?? ''} | 미측정 · ${path.basename(file)} |`); continue; }
      const pass = m.lines === 1 && m.inBoard && m.tailIn !== false;
      if (!pass) fail += 1;
      rows.push(`| ${eng} | ${en} | ${withKb ? '○' : '×'} | ${sceneLine(s).split(' · ')[1]} | ${m.text} | ${m.lines} | ${m.inBoard ? '○' : '✗'} | ${m.overR} | ${m.nameEll ? '…' : '-'} (${m.nameW}) | ${m.tailIn ? '○' : '✗'} | ${m.board?.w}×${m.board?.h} | ${pass ? '통과' : '✗'} · ${path.basename(file)} |`);
    } catch (e) {
      fail += 1; rows.push(`| ${eng} | ${en} | ${withKb ? '○' : '×'} | 오류 ${String(e.message).slice(0, 80)} | | | | | | | | 미측정 |`);
    } finally { await r?.close().catch(() => {}); }
  }
  rows.unshift(`R145 E1(${T}) — 남이 그릴 차례 알림(가장 긴 닉네임 · 키보드 흉내) · 칸 ${n} · 실패/미측정 ${fail}`, '');
  writeTable(tdir(ROOT), `${T}-e1${process.env.R145_SUFFIX ?? ''}.md`, rows);
  console.log(`[r145 e1] ${T} 칸 ${n} 실패 ${fail}`);
}

// E2 — 태블릿 가로 + 키보드의 그림판 · 여백(카드 안쪽 · 머리 줄 위아래 · 판과 입력 사이)
const E2_JS = `JSON.stringify((() => {
  const q = (s) => document.querySelector(s);
  const R = (e) => e ? e.getBoundingClientRect() : null;
  const card = q('.draw-card'), head = q('.draw-head'), wrap = q('.draw-wrap'), tools = q('[data-draw-tools], .draw-toolrow'), input = q('[data-chat-input]');
  const cs = card ? getComputedStyle(card) : null;
  const hb = R(head), wb = R(wrap), tb = R(tools), ib = R(input), cb = R(card);
  const vv = visualViewport;
  const r1 = (x) => (x == null ? null : Math.round(x * 10) / 10);
  return { board: wb ? r1(wb.width) : null, vvh: Math.round(vv.height), cardPadT: cs ? r1(parseFloat(cs.paddingTop)) : null, cardPadB: cs ? r1(parseFloat(cs.paddingBottom)) : null, cardGap: cs ? cs.rowGap : null,
    headH: hb ? r1(hb.height) : null, headToBoard: hb && wb ? r1(wb.top - hb.bottom) : null, boardToTools: wb && tb ? r1(tb.top - wb.bottom) : null, toolsH: tb ? r1(tb.height) : null,
    cardToInput: cb && ib ? r1(ib.top - cb.bottom) : null, inputH: ib ? r1(ib.height) : null, cardTop: cb ? r1(cb.top - vv.offsetTop) : null };
})())`;
async function partE2(ctx) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  const envs = envList(['ipadmini-l', 'ipad-l', 'tab-l']);
  const rows = ['| 엔진 | 크기 | 장면 | 보이는 높이 | 그림판 | 카드 안쪽 위/아래 | 카드 칸 사이 | 머리 줄 | 머리 → 판 | 판 → 도구 | 도구 줄 | 카드 → 입력칸 | 입력칸 | 카드 위(보이는 영역에서) |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|'];
  for (const eng of engines()) for (const en of envs) for (const sc of ['guesser', 'drawer']) {
    let r;
    try {
      r = await rig(ctx, { kind: 'draw', n: 3, engine: eng, env: en, tag: `e2${sc[0]}`, chat: 3 });
      if (!(await goScene(ctx, r, sc))) { rows.push(`| ${eng} | ${en} | ${sc} | 미측정 |||||||||||`); continue; }
      await sleep(2400);
      await kbUp(r.P, '[data-chat-input]');
      await sleep(900);
      const m = JSON.parse(await r.P.evaluate(E2_JS));
      await shot(r.P, path.join(sdir(ROOT), 'e2'), `e2-${eng}-${en}-${sc}`);
      rows.push(`| ${eng} | ${en} | ${sc} | ${m.vvh} | ${m.board} | ${m.cardPadT}/${m.cardPadB} | ${m.cardGap} | ${m.headH} | ${m.headToBoard} | ${m.boardToTools ?? '-'} | ${m.toolsH ?? '-'} | ${m.cardToInput} | ${m.inputH} | ${m.cardTop} |`);
    } catch (e) {
      rows.push(`| ${eng} | ${en} | ${sc} | 오류 ${String(e.message).slice(0, 80)} |||||||||||`);
    } finally { await r?.close().catch(() => {}); }
  }
  rows.unshift(`R145 E2(${T}) — 태블릿 가로 + 키보드 흉내 · 캐치 그림판과 여백`, '');
  writeTable(tdir(ROOT), `${T}-e2${process.env.R145_SUFFIX ?? ''}.md`, rows);
  console.log(`[r145 e2] ${T}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// 무너지지 않음 · 전체 스크롤 0 — 크기 훑기(폭 320 → 1920 · 높이 340 → 1080 · 20px 씩) · 판 진행 중 창을 줄였다 늘림
//   잰 것: 낱 요소(단추 · 입력칸 · 딱지 · 시계 · 머리 줄 낱 요소)끼리 겹침 · 잘림(넘침을 자르는 조상 · 화면 밖) · 정해진 글의 줄바뀜 · 화면 스크롤(세로 · 가로) · 칸 안 스크롤 목록
// ─────────────────────────────────────────────────────────────────────────────
export const BREAK_JS = `JSON.stringify((() => {
  const vis = (e) => { if (!e || !e.getClientRects().length) return false; const cs = getComputedStyle(e); return cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.05; };
  const root = document.querySelector('.room') ?? document.querySelector('#root');
  const se = document.scrollingElement;
  // 칸 안 스크롤(허용 — 어느 칸인지 목록으로)
  const scrollers = [...document.querySelectorAll('body *')].filter((e) => { const cs = getComputedStyle(e); return /auto|scroll/.test(cs.overflowY + cs.overflowX) && (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1) && vis(e); });
  const inScroller = (e) => scrollers.some((s) => s !== e && s.contains(e));
  const ATOM = 'button, input, textarea, .badge, .chip, .q-timer, [data-play-clock], [data-draw-left], [data-liar-left], [data-mg-left], .mg-name, .draw-round, .liar-round, .mg-round, .q-progress, .draw-turn-pill, .draw-turn-card, .mg-badge, .draw-mine-chip, .draw-head-c > *, .liar-steps, .liar-step-now, .q-hint, .skip-btn';
  const atoms = root ? [...root.querySelectorAll(ATOM)].filter(vis).filter((e) => !inScroller(e) && !e.closest('[aria-hidden="true"], .chat-wrap, .chat-list, .bubbles, [data-kb-shade]')) : [];
  const nm = (e) => { const c = String(e.className && e.className.baseVal === undefined ? e.className : '').split(' ').filter((x) => x && !/^(mono|tiny|ghost|primary|on|is-busy)$/.test(x))[0]; return (c || e.tagName.toLowerCase()) + (e.dataset && Object.keys(e.dataset)[0] ? '[' + Object.keys(e.dataset)[0] + ']' : ''); };
  const posAbs = (e) => { for (let p = e; p && p !== root; p = p.parentElement) { const ps = getComputedStyle(p).position; if (ps === 'absolute' || ps === 'fixed') return p; } return null; };
  const over = [];
  for (let i = 0; i < atoms.length; i += 1) for (let j = i + 1; j < atoms.length; j += 1) {
    const A = atoms[i], B = atoms[j];
    if (A.contains(B) || B.contains(A)) continue;
    if (posAbs(A) !== posAbs(B)) continue; // 위에 뜨는 칸(알림 · 배율 딱지)은 같은 층끼리만
    const a = A.getBoundingClientRect(), b = B.getBoundingClientRect();
    const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (w > 1 && h > 1) over.push(nm(A) + '×' + nm(B) + ' ' + Math.round(w) + '×' + Math.round(h));
  }
  const clip = [];
  for (const e of atoms) {
    const b = e.getBoundingClientRect();
    if (getComputedStyle(e).position !== 'fixed' && (b.right > innerWidth + 0.5 || b.left < -0.5 || b.bottom > innerHeight + 0.5 || b.top < -0.5)) { clip.push(nm(e) + ' 화면 밖'); continue; }
    for (let p = e.parentElement; p && p !== document.documentElement; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (cs.position === 'fixed') break;
      if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
      const pb = p.getBoundingClientRect();
      const d = Math.max(pb.left - b.left, b.right - pb.right, pb.top - b.top, b.bottom - pb.bottom);
      if (d > 0.5) { clip.push(nm(e) + ' 잘림(' + nm(p) + ' ' + Math.round(d) + ')'); break; }
    }
  }
  // 줄 수 — 글을 담은 칸(가장 가까운 inline 아닌 조상 · 요소 안)마다 따로 센다: 위아래로 쌓은 두 칸(이름표 + 값)은 줄바뀜이 아니다 · 한 칸의 글이 두 줄이면 줄바뀜
  const lines = (e) => { const by = new Map(); const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) { if (!n.data.trim() || n.parentElement.closest('.avatar, [aria-hidden="true"]') || getComputedStyle(n.parentElement).visibility === 'hidden') continue; let box = n.parentElement; while (box !== e && getComputedStyle(box).display === 'inline') box = box.parentElement; if (!by.has(box)) by.set(box, []); const tops = by.get(box); const rg = document.createRange(); rg.selectNodeContents(n); for (const rr of rg.getClientRects()) if (rr.width > 0.5 && !tops.some((t) => Math.abs(t - (rr.top + rr.height / 2)) < 4)) tops.push(rr.top + rr.height / 2); } return Math.max(0, ...[...by.values()].map((t) => t.length)); };
  // 힌트 글(.q-hint — 문항 내용 · 설명문)은 여러 줄이 될 수 있다(docs/27 §1 '의도한 설명문만 줄을 나눈다') — 줄바뀜에서만 뺀다
  // 캐치 가장 긴 제시어(.draw-keyword.kw-xl — 최대 12em · 두 줄로 설계 · 머리 줄 40 안)도 뺀다
  const wrap = atoms.filter((e) => !/^(INPUT|TEXTAREA)$/.test(e.tagName) && !e.closest('.q-text') && !e.matches('.q-hint') && !(e.matches('.draw-kw-center') || e.closest('.draw-kw-center')) && lines(e) > 1).map(nm);
  // 글 넘침(… 아닌데 글이 칸보다 넓음)
  const textOver = atoms.filter((e) => { const cs = getComputedStyle(e); return cs.overflowX !== 'visible' && cs.textOverflow !== 'ellipsis' && e.scrollWidth > e.clientWidth + 1 && !/^(INPUT|TEXTAREA)$/.test(e.tagName); }).map(nm);
  return {
    w: innerWidth, h: innerHeight, ui: document.documentElement.dataset.ui ?? null,
    pageV: Math.max(0, se.scrollHeight - innerHeight), pageH: Math.max(0, se.scrollWidth - innerWidth),
    scrollers: scrollers.map((s) => nm(s)).slice(0, 8), atoms: atoms.length,
    over: over.slice(0, 6), nOver: over.length, clip: clip.slice(0, 6), nClip: clip.length, wrap: wrap.slice(0, 6), nWrap: wrap.length, textOver: textOver.slice(0, 4),
  };
})())`;
// ★★★ R146 0부 — 훑기 장면 열쇠(방 단계 · 캐치 단계 · 라이어 단계 · 내 차례 · 미니게임 단계 · 혼자 하기 단계)
export const SWEEP_KEY_JS = "(() => { const r = document.querySelector('.room'); const q = document.querySelector('[data-solo-q]'); const l = document.querySelector('[data-liar-phase]'); const mg = document.querySelector('.mg-card'); return [r ? r.dataset.state : 'noroom', r ? (r.dataset.drawPhase || '') : '', l ? l.dataset.liarPhase : '', document.querySelector('[data-liar-chat-mode=say]') ? 'say' : '', mg ? mg.dataset.phase : '', q ? q.dataset.soloPhase : (document.querySelector('[data-solo]') ? document.querySelector('[data-solo]').dataset.solo : '')].join('|'); })()";
// 허용한 칸 안 스크롤(뜻한 칸) — 이 밖의 칸이 스크롤되면 실패
export const SCROLL_OK = /^(chat-|bubbles|q-text|solo-reveal|solo-items-pick|topic-mine|dir-list|liar-table|liar-rows|king-area|king-strip|ranking|result-|bj-rows|explain|reveal|mg-result|sheet|modal|draw-wrap|chat|msg|room-list|people)|\[soloItemsPick\]/; // ★ R146 — 혼자 하기 아이템 칸(첫 클래스가 card)
function sweepSteps() {
  const ws = [];
  for (let w = 320; w <= 1920; w += 20) ws.push(w);
  const hs = [];
  for (let h = 340; h <= 1080; h += 20) hs.push(h);
  const only = process.env.R145_SWEEP_FAST;
  return {
    width: (only ? ws.filter((_, i) => i % 4 === 0) : ws).map((w) => [w, 720]),
    widthLow: (only ? ws.filter((_, i) => i % 4 === 0) : ws).map((w) => [w, 600]),
    height: [360, 390, 768, 1280].flatMap((w) => (only ? hs.filter((_, i) => i % 3 === 0) : hs).map((h) => [w, h])),
    // 키보드(흉내 · 사파리 꼴): 창 높이는 그대로(360×800 · 390×844 · 아이패드 미니 가로 1133×614) · 보이는 높이만 340 → 창 높이까지 20px 씩
    heightKb: [[360, 800], [390, 844], [1133, 614]].flatMap(([w, H]) => hs.filter((h) => h <= H && (!only || h % 60 === 40)).map((h) => [w, H, h])),
  };
}
async function partSweep(ctx) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  const scenes = (process.env.R145_SWEEP_SCENES ?? 'quiz,draw-guess,draw-draw,liar,mg-ox,mg-photo,solo,song,lobby').split(',');
  for (const eng of engines()) {
    const rows = ['| 장면 | 훑기 | 잰 칸 | 화면 스크롤 칸 | 겹침 칸 | 잘림 칸 | 줄바뀜 칸 | 뜻하지 않은 칸 안 스크롤 | 처음 걸린 크기 · 내용 |', '|---|---|---|---|---|---|---|---|---|'];
    const detail = [];
    let failCells = 0, cells = 0, invalidAll = 0;
    for (const scn of scenes) {
      for (const touch of [false, true]) {
        const env = touch ? 'm360' : 'pc';
        let r = null, P = null;
        try {
          // 장면 열기
          if (scn === 'solo') {
            P = await openPage(eng, env, `sw-solo`, { base: ctx.BASE });
            await signUpApi(P, ctx.BASE, `${ctx.ACCOUNT_PREFIX}_sw${stamp()}${nickN}`.toLowerCase(), longNick());
            await P.goto(`${ctx.BASE}/`);
            await P.waitFor("document.querySelector('[data-gb-solo]') !== null", 10000);
            await P.tap('[data-gb-solo]');
            await P.waitFor("document.querySelector('[data-solo-start]') !== null", 8000);
            await P.tap('[data-solo-start]');
            await P.waitFor("!!document.querySelector('[data-solo-q] .q-text')", 20000);
          } else {
            const kind = scn.startsWith('draw') ? 'draw' : scn === 'liar' ? 'liar' : 'quiz';
            r = await rig(ctx, { kind, n: kind === 'liar' ? 4 : 3, engine: eng, env, tag: `sw${scn.slice(0, 2)}`, chat: 8, nicks: [longNick(), longNick(), longNick()], pNick: longNick() });
            P = r.P;
            if (scn === 'quiz') await goScene(ctx, r, 'quiz');
            else if (scn === 'draw-guess') { await goScene(ctx, r, 'guesser'); r.M.emit('draw.testLongWord', {}); await sleep(300); for (const k of ['length', 'initial', 'topic']) { r.M.emit('draw.hint', { kind: k }); await sleep(200); } }
            else if (scn === 'draw-draw') { await goScene(ctx, r, 'drawer'); r.M.emit('draw.testLongWord', {}); }
            else if (scn === 'liar') await goScene(ctx, r, 'liar-me');
            else if (scn === 'mg-ox') await toMinigame(ctx, r, 'ox', 'play');
            else if (scn === 'mg-photo') await toMinigame(ctx, r, 'photo', 'play');
            else if (scn === 'song') { r.M.emit('lobby.updateSettings', { mode: 'song', questionCount: 5 }); await sleep(500); r.M.emit('game.start', {}); await P.waitFor("document.querySelector('.question-card') !== null", 25000); }
            // lobby = 그대로
          }
          await sleep(2500);
          const s0 = await scene(P);
          // ★★★ R146 0부 — 칸마다 장면이 처음과 같은지(docs/30 §1): 다르면(판이 끝나 정답 공개 · 다음 단계 · 혼자 하기 끝 화면 …) 그 단계로 돌아올 때까지 기다려 다시 재고, 끝내 다르면 무효로 따로 센다
          const k0 = await P.evaluate(SWEEP_KEY_JS);
          let invalid = 0;
          const steps = sweepSteps();
          for (const [label, list] of Object.entries(steps)) {
            if (touch && !label.startsWith('height')) continue; // 터치(휴대폰 · 태블릿)는 높이 훑기만(폭은 PC 창 줄이기)
            if (!touch && label.startsWith('height')) continue;
            if (label === 'heightKb' && scn === 'lobby' && process.env.R145_SWEEP_KB_LOBBY !== '1') { /* 방 대기도 잰다 */ }
            let cnt = 0, sc = 0, ov = 0, cl = 0, wr = 0, unexp = 0;
            let first = '';
            for (const [w, h, vh] of list) {
              const kbMode = label === 'heightKb';
              if (kbMode) {
                const sz = P.pw.viewportSize();
                if (sz.width !== w || sz.height !== h) { await kb(P, 0, 0); await P.pw.setViewportSize({ width: w, height: h }); await sleep(300); await kbUp(P, '[data-chat-input], [data-solo-input]', h - vh); }
                else await kb(P, h - vh);
                await sleep(300);
              } else {
                await P.pw.setViewportSize({ width: w, height: h });
                await sleep(280);
              }
              let k = await P.evaluate(SWEEP_KEY_JS);
              if (k !== k0) {
                const until = Date.now() + 25000;
                while (Date.now() < until && k !== k0) { await sleep(300); k = await P.evaluate(SWEEP_KEY_JS); }
                await sleep(400);
              }
              if (k !== k0) { invalid += 1; detail.push(`| ${eng} | ${scn} | ${touch ? (kbMode ? '터치+키보드' : '터치') : 'PC'} | ${kbMode ? `${w}×${h} 보이는 ${vh}` : `${w}×${h}`} | - | 무효(장면 ${k} ≠ 처음 ${k0}) |`); continue; }
              const m = JSON.parse(await P.evaluate(BREAK_JS));
              const s = await scene(P);
              if (s.rotate) continue; // 폰 가로(돌려 달라는 화면)
              cnt += 1;
              const bad = [];
              if (kbMode) {
                // 키보드 동안: 입력칸이 보이는 영역 안 · 가려지지 않음 · 판 카드 필수 덩어리 잘림 0(화면 밖 = 보이는 영역 밖으로 다시 셈)
                const L = JSON.parse(await P.evaluate(LAYOUT_JS));
                // 혼자 하기 입력칸은 [data-solo-input](LAYOUT_JS 는 채팅 입력칸만 본다) — 같은 식으로 따로
                const solo = await P.evaluate("(() => { const i = document.querySelector('[data-solo-input]'); if (!i) return null; const r = i.getBoundingClientRect(); const vv = visualViewport; return r.top >= vv.offsetTop - 1 && r.bottom <= vv.offsetTop + vv.height + 1 && r.height > 0; })()");
                const inputOk = solo !== null ? solo : L.inputIn && L.inputHit !== false;
                let kbBad = false;
                if (!inputOk) { bad.push(`키보드 위 입력칸 안 보임`); kbBad = true; }
                if (L.cut.length) { bad.push(`판 덩어리 잘림(보이는 영역 밖) ${L.cut.join(',')}`); kbBad = true; }
                m.kbBad = kbBad;
                m.clip = m.clip.filter((c) => !/화면 밖/.test(c)); m.nClip = m.clip.length; // 키보드 뒤(보이는 영역 밖)는 사파리가 밀어 올린 자리 — 위 LAYOUT 으로 본다
              }
              if (m.pageV > 0 || m.pageH > 0) { sc += 1; bad.push(`스크롤 ${m.pageV}/${m.pageH}`); }
              if (m.nOver) { ov += 1; bad.push(`겹침 ${m.over.slice(0, 2).join(', ')}`); }
              if (m.nClip) { cl += 1; bad.push(`잘림 ${m.clip.slice(0, 2).join(', ')}`); } else if (m.kbBad) cl += 1;
              if (m.nWrap) { wr += 1; bad.push(`줄바뀜 ${m.wrap.slice(0, 2).join(', ')}`); }
              const ux = m.scrollers.filter((x) => !SCROLL_OK.test(x));
              if (ux.length) { unexp += 1; bad.push(`칸 스크롤 ${ux.join(',')}`); }
              if (bad.length) {
                const sz = kbMode ? `${w}×${h} 보이는 ${vh}` : `${w}×${h}`;
                detail.push(`| ${eng} | ${scn} | ${touch ? (kbMode ? '터치+키보드' : '터치') : 'PC'} | ${sz} | ui=${m.ui} | ${bad.join(' · ')} |`);
                if (!first) first = `${sz}: ${bad.join(' · ')}`;
              }
            }
            cells += cnt;
            const f = sc + ov + cl + wr + unexp;
            failCells += Math.min(cnt, f);
            if (label === 'heightKb') await kb(P, 0, 0).catch(() => {});
            rows.push(`| ${scn}${touch ? '(터치)' : ''} | ${label} ${list[0].join('×')}→${list.at(-1).join('×')} | ${cnt} | ${sc} | ${ov} | ${cl} | ${wr} | ${unexp} | ${first.slice(0, 160) || '—'}${invalid ? ` · 무효 ${invalid}` : ''} |`);
            invalidAll += invalid;
            invalid = 0;
          }
          void s0;
        } catch (e) {
          rows.push(`| ${scn}${touch ? '(터치)' : ''} | 오류 ${String(e.message).slice(0, 100)} | | | | | | | |`);
        } finally {
          if (r) await r.close().catch(() => {});
          else if (P) await P.close().catch(() => {});
        }
      }
    }
    rows.unshift(`R145 크기 훑기(${T} · ${eng}) — 잰 칸 ${cells} · 걸린 칸 ${failCells} · 무효(장면 다름 — 안 셈) ${invalidAll}`, '', '판 진행 중 창 크기를 20px 씩 바꿔 가며 — PC 창(마우스): 폭 320→1920 × 높이 720 · 600 / 터치(휴대폰 · 태블릿 꼴): 폭 360 · 390 · 768 · 1280 × 높이 340→1080. 폰 가로(돌려 달라는 화면)는 빼고 셈.', '');
    rows.push('', '### 걸린 칸 전부', '| 엔진 | 장면 | 입력 | 크기 | ui | 걸린 것 |', '|---|---|---|---|---|---|', ...detail);
    writeTable(tdir(ROOT), `${T}-sweep-${eng}${process.env.R145_SUFFIX ?? ''}.md`, rows);
    console.log(`[r145 sweep] ${T} ${eng} 칸 ${cells} 걸림 ${failCells}`);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// states — 진짜 남은 5초 · 0초(시간 끝 직전 · 끝) 상태에서 시계 꼴(퀴즈 · 혼자 하기 · 캐치 · 라이어 · 미니게임) — 짧은 단계로 띄운 서버(R143_ENV 로)
// ─────────────────────────────────────────────────────────────────────────────
async function partStates(ctx) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  const envs = envList(['pc', 'm360s', 'ipadmini-l']);
  const rows = ['| 엔진 | 크기 | 게임 | 상태 | 시계 글 | 꼴(글자 · 굵기 · 색 · 바탕 · 둥글기 · 여백 · 높이) | 퀴즈 같은 상태와 다른 것 | 사진 |', '|---|---|---|---|---|---|---|---|'];
  for (const eng of engines()) for (const en of envs) {
    const got = {};
    const grab = async (P, game, st) => {
      const m = JSON.parse(await P.evaluate(CLOCK_STYLE_JS));
      const file = await shot(P, path.join(sdir(ROOT), 'states'), `st-${eng}-${en}-${game}-${st}`);
      got[`${game}:${st}`] = m;
      return { m, file };
    };
    const waitSec = async (P, max, until) => { const t = Date.now() + until; while (Date.now() < t) { const tx = await P.evaluate(`(() => { const e = [...document.querySelectorAll(${JSON.stringify(CLOCK_SEL)})].find((x) => x.getClientRects().length && !x.closest('.next-dots')); return e ? e.textContent.replace(/\\D/g, '') : '' })()`); if (tx !== '' && Number(tx) <= max) return true; await sleep(150); } return false; };
    const plan = [
      ['quiz', async () => { const r = await rig(ctx, { kind: 'quiz', n: 3, engine: eng, env: en, tag: 'tq' }); await goScene(ctx, r, 'quiz'); return r; }],
      ['draw', async () => { const r = await rig(ctx, { kind: 'draw', n: 3, engine: eng, env: en, tag: 'td' }); await goScene(ctx, r, 'guesser'); return r; }],
      ['liar', async () => { const r = await rig(ctx, { kind: 'liar', n: 4, engine: eng, env: en, tag: 'tl' }); await goScene(ctx, r, 'liar-me'); return r; }],
      ['mg-ox', async () => { const r = await rig(ctx, { kind: 'quiz', n: 3, engine: eng, env: en, tag: 'to' }); await toMinigame(ctx, r, 'ox', 'play'); return r; }],
    ];
    for (const [game, open] of plan) {
      let r;
      try {
        r = await open();
        await sleep(500);
        const n0 = await grab(r.P, game, '보통');
        if (await waitSec(r.P, 5, 60000)) { await sleep(200); await grab(r.P, game, '남은5초'); }
        if (await waitSec(r.P, 1, 15000)) { await sleep(700); await grab(r.P, game, '0초무렵'); }
        void n0;
      } catch (e) {
        rows.push(`| ${eng} | ${en} | ${game} | 오류 ${String(e.message).slice(0, 80)} | | | | |`);
      } finally { await r?.close().catch(() => {}); }
    }
    for (const [k, m] of Object.entries(got)) {
      const [game, st] = k.split(':');
      const q = got[`quiz:${st}`];
      const d = m.n && q?.n ? styleDiff(m.style, q.style) : [m.n ? '퀴즈 없음' : '시계 없음'];
      rows.push(`| ${eng} | ${en} | ${game} | ${st} | ${m.n ? `"${m.text}"${m.isPill ? ' 알약' : ''}` : '없음'} | ${m.n ? `${m.style.fs} ${m.style.fw} ${m.style.color} / ${m.style.bg} · ${m.style.radius} · ${m.style.pad} · ${m.style.h}` : ''} | ${d.length ? d.join(' · ') : '=퀴즈'} | st-${eng}-${en}-${game}-${st}.png |`);
    }
  }
  rows.unshift(`R145 상태(${T}) — 진짜 시간이 흘러 남은 5초 · 0초 무렵(짧은 단계 서버)`, '');
  writeTable(tdir(ROOT), `${T}-states${process.env.R145_SUFFIX ?? ''}.md`, rows);
  console.log(`[r145 states] ${T}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// compose — 모든 게임의 머리 줄을 한 장에 나란히(크기마다) · clock 이 남긴 부분 사진으로
// ─────────────────────────────────────────────────────────────────────────────
async function partCompose(ctx) {
  const { ROOT } = ctx;
  const T = TAG();
  const dir = path.join(sdir(ROOT), 'heads');
  if (!existsSync(dir)) { console.log('[r145 compose] 부분 사진 없음 — clock 먼저'); return; }
  const { readdirSync } = await import('node:fs');
  const files = readdirSync(dir).filter((f) => f.endsWith('.png'));
  const pw = await import('playwright');
  const b = await pw.chromium.launch({ headless: true });
  try {
    for (const eng of ['chromium', 'webkit']) for (const en of ['pc', 'm360s', 'ipadmini-l', 'fold-c', 'pc-z150']) {
      const mine = files.filter((f) => f.startsWith(`${eng}-${en}-`)).sort((a, c) => order(a) - order(c));
      if (!mine.length) continue;
      const html = `<html><body style="margin:0;padding:12px;background:#ddd;font:13px sans-serif">${mine.map((f) => `<div style="margin:0 0 10px"><div style="color:#333;margin:0 0 3px">${f.replace(`${eng}-${en}-`, '').replace('.png', '')}</div><img src="data:image/png;base64,${readFileSync(path.join(dir, f)).toString('base64')}" style="display:block;width:${Math.min(ENVS[en].w, 1280)}px;outline:1px solid #999"></div>`).join('')}</body></html>`;
      const pg = await b.newPage({ viewport: { width: Math.min(ENVS[en].w, 1280) + 24, height: 400 } });
      await pg.setContent(html);
      mkdirSync(path.join(sdir(ROOT), '..', 'look'), { recursive: true });
      await pg.screenshot({ path: path.join(sdir(ROOT), '..', 'look', `heads-${T}-${eng}-${en}.png`), fullPage: true });
      await pg.close();
    }
  } finally { await b.close(); }
  console.log('[r145 compose] look/heads-*.png');
}
const ORDER = ['quiz', 'song', 'solo', 'draw-guess', 'draw-guess-long', 'draw-draw', 'draw-king', 'liar', 'mg-rules', 'mg-play'];
const order = (f) => { const i = ORDER.findIndex((o) => f.includes(`-${o}`)); return i < 0 ? 99 : i; };

// ─────────────────────────────────────────────────────────────────────────────
// e2alt — E2 의 "안 둘"을 사진으로만(코드는 안 바꿈 · 고르는 것은 찬종): 아이패드 미니 가로 + 키보드 · 그리는 사람
//   ① 키보드 동안 도구 줄을 머리 줄의 단추 하나로 접기(도구 줄을 감추고 머리 줄에 [도구] 단추 자리를 그려 넣어 그림판이 얼마나 커지나)
//   ② 그리는 사람이 그림판을 건드리면 키보드가 내려감(올린 화면 → 내린 화면 두 장)
// ─────────────────────────────────────────────────────────────────────────────
async function partE2alt(ctx) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  const rows = ['| 엔진 | 크기 | 안 | 보이는 높이 | 그림판 한 변 | 사진 |', '|---|---|---|---|---|---|'];
  for (const eng of engines()) for (const en of envList(['ipadmini-l'])) {
    let r;
    try {
      r = await rig(ctx, { kind: 'draw', n: 3, engine: eng, env: en, tag: 'ea', chat: 3 });
      if (!(await goScene(ctx, r, 'drawer'))) continue;
      await sleep(2400);
      await kbUp(r.P, '[data-chat-input]');
      await sleep(900);
      const m0 = JSON.parse(await r.P.evaluate(E2_JS));
      const f0 = await shot(r.P, path.join(sdir(ROOT), 'e2alt'), `e2alt-${eng}-${en}-0-now`);
      rows.push(`| ${eng} | ${en} | 지금(고친 뒤) | ${m0.vvh} | ${m0.board} | ${path.basename(f0)} |`);
      // ① 도구 줄 접기(흉내 — 감추고 머리 줄에 [도구] 단추)
      await r.P.evaluate(`(() => {
        const row = document.querySelector('[data-draw-tools]'); if (row) row.style.display = 'none';
        const hr = document.querySelector('.draw-head-r');
        if (hr && !document.querySelector('[data-mock-tools]')) { const b = document.createElement('button'); b.type = 'button'; b.className = 'ghost tiny'; b.dataset.mockTools = '1'; b.style.cssText = 'margin:0;min-height:40px;min-width:40px'; b.textContent = '🖌 도구'; hr.insertBefore(b, hr.firstChild); }
        window.dispatchEvent(new Event('resize'));
      })()`);
      await sleep(900);
      const m1 = JSON.parse(await r.P.evaluate(E2_JS));
      const f1 = await shot(r.P, path.join(sdir(ROOT), 'e2alt'), `e2alt-${eng}-${en}-1-fold-tools`);
      rows.push(`| ${eng} | ${en} | ① 도구 줄 → 머리 줄 [도구] 단추 하나(흉내) | ${m1.vvh} | ${m1.board} | ${path.basename(f1)} |`);
      await r.P.evaluate(`(() => { const row = document.querySelector('[data-draw-tools]'); if (row) row.style.display = ''; document.querySelector('[data-mock-tools]')?.remove(); window.dispatchEvent(new Event('resize')); })()`);
      await sleep(600);
      // ② 그림판을 건드리면 키보드가 내려감(흉내 — 내린 화면)
      await kbDown(r.P);
      await sleep(900);
      const m2 = JSON.parse(await r.P.evaluate(E2_JS));
      const f2 = await shot(r.P, path.join(sdir(ROOT), 'e2alt'), `e2alt-${eng}-${en}-2-kb-down`);
      rows.push(`| ${eng} | ${en} | ② 그림판을 건드리면 키보드가 내려감(내린 뒤) | ${m2.vvh} | ${m2.board} | ${path.basename(f2)} |`);
    } catch (e) { rows.push(`| ${eng} | ${en} | 오류 ${String(e.message).slice(0, 80)} | | | |`); }
    finally { await r?.close().catch(() => {}); }
  }
  rows.unshift(`R145 E2 안 둘(${T}) — 사진으로만(코드 안 바꿈)`, '');
  writeTable(tdir(ROOT), `${T}-e2alt${process.env.R145_SUFFIX ?? ''}.md`, rows);
  console.log(`[r145 e2alt] ${T}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// long — 무너지지 않음 ① 가장 긴 상태: 10명(가장 긴 닉네임 10칸) · 가장 긴 문제(+ 일반 힌트 · 초성 다 열림) · 캐치 가장 긴 제시어 + 힌트 셋 · '599초'
//   · 라이어 10명 설명 차례 — 크기마다 겹침 · 잘림 · 줄바뀜(BREAK_JS) · 화면 스크롤 · 칸 안 스크롤 목록 · 시계 하나
// ─────────────────────────────────────────────────────────────────────────────
async function partLong(ctx) {
  const { ROOT, BASE, sleep } = ctx;
  const T = TAG();
  const envs = envList(EVERY).filter((e) => !phoneLand(e));
  const longQ = await ctx.withPg(async (c) => (await c.query(`SELECT id FROM questions WHERE status = 'approved' AND is_active AND question_type = 'short_answer' AND general_hint IS NOT NULL ORDER BY length(question_text) DESC LIMIT 1`)).rows[0]?.id);
  const rows = ['| 엔진 | 크기 | 장면 | 장면 기록 | 화면 스크롤(세로/가로) | 겹침 | 잘림 | 줄바뀜 | 칸 안 스크롤 | 시계 | 판정 |', '|---|---|---|---|---|---|---|---|---|---|---|'];
  let fail = 0, n = 0;
  const judge = async (P, eng, en, sc) => {
    n += 1;
    const s = await scene(P);
    const m = JSON.parse(await P.evaluate(BREAK_JS));
    const c = JSON.parse(await P.evaluate(CLOCK_STYLE_JS));
    const ux = m.scrollers.filter((x) => !SCROLL_OK.test(x));
    const ok = m.pageV === 0 && m.pageH === 0 && !m.nOver && !m.nClip && !m.nWrap && !ux.length && c.n === 1;
    if (!ok) fail += 1;
    const file = ['pc', 'm360s', 'ipadmini-l', 'fold-c', 'tab-l'].includes(en) ? await shot(P, path.join(sdir(ROOT), 'long'), `long-${eng}-${en}-${sc}`) : '';
    rows.push(`| ${eng} | ${en} | ${sc} | ${sceneLine(s).split(' · ').slice(1, 2).join('')} | ${m.pageV}/${m.pageH} | ${m.over.join(', ') || 0} | ${m.clip.join(', ') || 0} | ${m.wrap.join(', ') || 0} | ${m.scrollers.join(',') || '-'}${ux.length ? ` ✗(${ux.join(',')})` : ''} | ${c.n ? `"${c.text}"` : '없음'} | ${ok ? '통과' : '✗'}${file ? ` · ${path.basename(file)}` : ''} |`);
  };
  for (const eng of engines()) for (const en of envs) {
    const nicks = Array.from({ length: 9 }, () => longNick());
    // 퀴즈 10명 · 가장 긴 문제 · 힌트 다 열림
    let r;
    try {
      r = await rig(ctx, { kind: 'quiz', n: 10, engine: eng, env: en, tag: 'lq', chat: 8, nicks, pNick: longNick() });
      if (longQ) await fetch(`${BASE}/debug/next-questions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ roomId: r.room.code, ids: [String(longQ)] }) });
      if (await goScene(ctx, r, 'quiz')) {
        await sleep(800);
        await judge(r.P, eng, en, `quiz-10명-긴문제(${longQ})`);
        if (await r.P.waitFor("document.querySelectorAll('.q-hint.open').length >= 2", 30000)) { await sleep(500); await judge(r.P, eng, en, 'quiz-10명-긴문제-힌트둘'); }
        if (ENVS[en].touch) { await kbUp(r.P, '[data-chat-input]'); await sleep(700); await judge(r.P, eng, en, 'quiz-10명-긴문제-힌트둘-키보드'); await kbDown(r.P); }
      }
    } catch (e) { fail += 1; rows.push(`| ${eng} | ${en} | quiz | 오류 ${String(e.message).slice(0, 80)} | | | | | | | 미측정 |`); }
    finally { await r?.close().catch(() => {}); r = null; }
    // 캐치 10명 · 가장 긴 제시어 · 힌트 셋 · 599초(맞히는 사람) → 그리는 사람
    try {
      r = await rig(ctx, { kind: 'draw', n: 10, engine: eng, env: en, tag: 'ld', chat: 8, nicks: Array.from({ length: 9 }, () => longNick()), pNick: longNick() });
      if (await goScene(ctx, r, 'guesser')) {
        await sleep(2400);
        r.M.emit('draw.testLongWord', {});
        await sleep(300);
        for (const kind of ['length', 'initial', 'topic']) { r.M.emit('draw.hint', { kind }); await sleep(200); }
        await sleep(600);
        await judge(r.P, eng, en, 'draw-10명-긴제시어-힌트셋');
        if (ENVS[en].touch) { await kbUp(r.P, '[data-chat-input]'); await sleep(700); await judge(r.P, eng, en, 'draw-10명-긴제시어-힌트셋-키보드'); await kbDown(r.P); }
      }
    } catch (e) { fail += 1; rows.push(`| ${eng} | ${en} | draw | 오류 ${String(e.message).slice(0, 80)} | | | | | | | 미측정 |`); }
    finally { await r?.close().catch(() => {}); r = null; }
    // 라이어 10명 · 내 설명 차례
    try {
      r = await rig(ctx, { kind: 'liar', n: 10, engine: eng, env: en, tag: 'll', chat: 8, nicks: Array.from({ length: 9 }, () => longNick()), pNick: longNick() });
      if (await goScene(ctx, r, 'liar-me')) {
        await sleep(600);
        await judge(r.P, eng, en, 'liar-10명-내차례');
        if (ENVS[en].touch) { await kbUp(r.P, '[data-chat-input]'); await sleep(700); await judge(r.P, eng, en, 'liar-10명-내차례-키보드'); await kbDown(r.P); }
      }
    } catch (e) { fail += 1; rows.push(`| ${eng} | ${en} | liar | 오류 ${String(e.message).slice(0, 80)} | | | | | | | 미측정 |`); }
    finally { await r?.close().catch(() => {}); r = null; }
  }
  rows.unshift(`R145 가장 긴 상태(${T}) — 칸 ${n} · 실패/미측정 ${fail}`, '');
  writeTable(tdir(ROOT), `${T}-long${process.env.R145_SUFFIX ?? ''}.md`, rows);
  console.log(`[r145 long] ${T} 칸 ${n} 실패 ${fail}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// look — 눈 점검 사진(전후 짝 · docs/design/r145/look/<tag>-…) — PC · 360×600 · 아이패드 미니 가로 × 게임 · 단계 + 로그아웃 창 + 태블릿 가로 키보드 캐치
// ─────────────────────────────────────────────────────────────────────────────
async function partLook(ctx) {
  const { ROOT, BASE, sleep } = ctx;
  const T = TAG();
  const dir = path.join(ROOT, 'docs', 'design', 'r145', 'look');
  const want = new Set(['quiz', 'song', 'solo', 'draw-guess', 'draw-draw', 'draw-king', 'liar-describe-me', 'liar-vote', 'liar-assign', 'mg-rules', 'mg-play-ox', 'mg-play-angle', 'mg-play-circle', 'mg-play-photo']);
  const eng = engines()[0];
  for (const en of envList(['pc', 'm360s', 'ipadmini-l'])) {
    for (const [name, open] of sceneOpeners(ctx, eng, en)) {
      try {
        await open(async (P, sc) => {
          if (!want.has(sc)) return;
          await sleep(300);
          await shot(P, dir, `${T}-${en}-${sc}`);
          if (sc === 'draw-guess' && en === 'ipadmini-l') { await kbUp(P, '[data-chat-input]'); await sleep(900); await shot(P, dir, `${T}-${en}-draw-guess-kb`); await kbDown(P); }
          if (sc === 'draw-draw' && en === 'ipadmini-l') { await kbUp(P, '[data-chat-input]'); await sleep(900); await shot(P, dir, `${T}-${en}-draw-draw-kb`); await kbDown(P); }
        });
      } catch (e) { console.log(`  [r145 look] ${en} ${name} 멈춤: ${String(e.message).slice(0, 100)}`); }
    }
    // 로그아웃 확인 창
    try {
      const P = await openPage(eng, en, `look-logout`, { base: BASE });
      await signUpApi(P, BASE, `${ctx.ACCOUNT_PREFIX}_lk${stamp()}${nickN}`.toLowerCase(), longNick());
      await P.goto(`${BASE}/`);
      await P.waitFor("document.querySelector('[data-gb-together]') !== null", 10000);
      await P.tap('#gb-menu-btn');
      await P.waitFor("document.querySelector('[data-menu=\"logout\"]') !== null", 4000);
      await P.tap('[data-menu="logout"]');
      await P.waitFor("document.querySelector('.confirm-modal') !== null", 4000);
      await sleep(600);
      await shot(P, dir, `${T}-${en}-logout`);
      await P.close();
    } catch (e) { console.log(`  [r145 look] ${en} logout 멈춤: ${String(e.message).slice(0, 100)}`); }
  }
  console.log(`[r145 look] ${T} → docs/design/r145/look/`);
}

// ─────────────────────────────────────────────────────────────────────────────
// c — 각도 맞추기 "목표 58°": '목표' 있음 · 한 줄 · 숫자 글자 크기 그대로(고치기 전과 같은 값) · 줄 가운데(A3) · 화면 스크롤 0
// ─────────────────────────────────────────────────────────────────────────────
const ANGLE_JS = `JSON.stringify((() => {
  const p = document.querySelector('.angle-target'); if (!p) return { found: false };
  const stage = p.closest('.angle-stage') ?? p.parentElement;
  const r = p.getBoundingClientRect(); const sr = stage.getBoundingClientRect(); const scs = getComputedStyle(stage);
  const inL = sr.left + parseFloat(scs.paddingLeft), inR = sr.right - parseFloat(scs.paddingRight);
  const tops = []; const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) { if (!n.data.trim()) continue; const rg = document.createRange(); rg.selectNodeContents(n); for (const rr of rg.getClientRects()) if (rr.width > 0.5 && !tops.some((t) => rr.top < t.b - 2 && rr.bottom > t.t + 2)) tops.push({ t: rr.top, b: rr.bottom }); } // 세로로 겹치는 글 조각 = 같은 줄(작은 '목표'는 큰 숫자 줄 안)
  const goal = p.querySelector('.angle-goal');
  const se = document.scrollingElement;
  return { found: true, text: p.textContent.replace(/\\s+/g, ' ').trim(), goal: !!goal, goalFs: goal ? getComputedStyle(goal).fontSize : null, numFs: getComputedStyle(p).fontSize, lines: tops.length,
    centerD: Math.round(Math.abs((r.left + r.right) / 2 - (inL + inR) / 2) * 10) / 10, w: Math.round(r.width), stageW: Math.round(inR - inL), top: Math.round(r.top),
    page: Math.max(0, se.scrollHeight - innerHeight, se.scrollWidth - innerWidth) };
})())`;
async function partC(ctx) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  const rows = ['| 엔진 | 크기 | 글 | "목표" | 글자 크기(목표 · 숫자) | 줄 수 | 가운데 차 | 폭 / 판 폭 | 화면 스크롤 | 판정 |', '|---|---|---|---|---|---|---|---|---|---|'];
  let fail = 0;
  for (const eng of engines()) for (const en of envList(['pc', 'm360s', 'm360', 'fold-c', 'ipadmini-l'])) {
    let r;
    try {
      r = await rig(ctx, { kind: 'quiz', n: 3, engine: eng, env: en, tag: 'ca', chat: 2 });
      if (!(await toMinigame(ctx, r, 'angle', 'play'))) { fail += 1; rows.push(`| ${eng} | ${en} | 미측정 |||||||| 미측정 |`); continue; }
      await sleep(400);
      const m = JSON.parse(await r.P.evaluate(ANGLE_JS));
      await shot(r.P, path.join(sdir(ROOT), 'c'), `c-${eng}-${en}`);
      const ok = m.found && m.goal && m.lines === 1 && m.centerD <= 1 && m.page === 0;
      if (!ok) fail += 1;
      rows.push(`| ${eng} | ${en} | ${m.text} | ${m.goal ? '○' : '✗'} | ${m.goalFs ?? '-'} · ${m.numFs} | ${m.lines} | ${m.centerD} | ${m.w} / ${m.stageW} | ${m.page} | ${ok ? '통과' : '✗'} |`);
    } catch (e) { fail += 1; rows.push(`| ${eng} | ${en} | 오류 ${String(e.message).slice(0, 80)} |||||||| 미측정 |`); }
    finally { await r?.close().catch(() => {}); }
  }
  rows.unshift(`R145 C(${T}) — 각도 맞추기 '목표' · 실패/미측정 ${fail}`, '');
  writeTable(tdir(ROOT), `${T}-c.md`, rows);
  console.log(`[r145 c] ${T} 실패 ${fail}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// f3 — 완벽한 원 판의 가운데 점 ↔ 판 바탕 대비(그래픽 3:1) · 세 테마 · 점 크기
// ─────────────────────────────────────────────────────────────────────────────
const DOT_JS = `JSON.stringify((() => {
  const dot = document.querySelector('.circle-dot'); const pad = document.querySelector('.circle-pad');
  if (!dot || !pad) return { found: false };
  const rgb = (c) => { const m = c.match(/[\\d.]+/g).map(Number); return { r: m[0], g: m[1], b: m[2], a: m[3] ?? 1 }; };
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const ds = getComputedStyle(dot); const ps = getComputedStyle(pad);
  const bg = rgb(ps.backgroundColor); const fill = rgb(ds.fill); const op = Number(ds.opacity) * (fill.a ?? 1);
  const mix = { r: fill.r * op + bg.r * (1 - op), g: fill.g * op + bg.g * (1 - op), b: fill.b * op + bg.b * (1 - op) };
  const L1 = lum(mix), L2 = lum(bg);
  const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
  const b = dot.getBoundingClientRect(); const pb = pad.getBoundingClientRect();
  return { found: true, fill: ds.fill, opacity: ds.opacity, bg: ps.backgroundColor, ratio: Math.round(ratio * 100) / 100, dot: Math.round(b.width * 10) / 10, pad: Math.round(pb.width) };
})())`;
async function partF3(ctx) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  const envs = envList(['pc', 'm360s', 'ipadmini-l']);
  const rows = ['| 엔진 | 크기 | 테마 | 점 색 · 투명도 | 판 바탕 | 대비(3:1 이상) | 점 지름 / 판 | 판정 |', '|---|---|---|---|---|---|---|---|'];
  let fail = 0;
  for (const eng of engines()) for (const en of envs) {
    let r;
    try {
      r = await rig(ctx, { kind: 'quiz', n: 3, engine: eng, env: en, tag: 'f3', chat: 2 });
      if (!(await toMinigame(ctx, r, 'circle', 'play'))) { rows.push(`| ${eng} | ${en} | | 미측정 | | | | 미측정 |`); fail += 1; continue; }
      await sleep(500);
      const th = await themed(r.P, async (t) => { const m = JSON.parse(await r.P.evaluate(DOT_JS)); if (t === 'pastel') await shot(r.P, path.join(sdir(ROOT), 'f3'), `f3-${eng}-${en}`); return m; });
      for (const [t, m] of Object.entries(th)) {
        const ok = m.found && m.ratio >= 3;
        if (!ok) fail += 1;
        rows.push(`| ${eng} | ${en} | ${t} | ${m.fill} · ${m.opacity} | ${m.bg} | ${m.ratio} | ${m.dot} / ${m.pad} | ${ok ? '통과' : '✗'} |`);
      }
    } catch (e) { fail += 1; rows.push(`| ${eng} | ${en} | 오류 ${String(e.message).slice(0, 80)} |||||| 미측정 |`); }
    finally { await r?.close().catch(() => {}); }
  }
  rows.unshift(`R145 F3(${T}) — 원 판 가운데 점 대비 · 실패/미측정 ${fail}`, '');
  writeTable(tdir(ROOT), `${T}-f3${process.env.R145_SUFFIX ?? ''}.md`, rows);
  console.log(`[r145 f3] ${T} 실패 ${fail}`);
}

export async function r145Flow(ctx, partArg) {
  const parts = partArg.split(',');
  mkdirSync(tdir(ctx.ROOT), { recursive: true });
  try {
    if (parts.includes('clock')) await partClock(ctx);
    if (parts.includes('d')) await partD(ctx);
    if (parts.includes('e1')) await partE1(ctx);
    if (parts.includes('e2')) await partE2(ctx);
    if (parts.includes('e2alt')) await partE2alt(ctx);
    if (parts.includes('sweep')) await partSweep(ctx);
    if (parts.includes('states')) await partStates(ctx);
    if (parts.includes('f3')) await partF3(ctx);
    if (parts.includes('c')) await partC(ctx);
    if (parts.includes('long')) await partLong(ctx);
    if (parts.includes('look')) await partLook(ctx);
    if (parts.includes('compose')) await partCompose(ctx);
  } finally {
    await closeAll();
  }
}
void kbDown; void resize;
