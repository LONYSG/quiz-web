// =============================================================================
// ★★★ R144 — 이모지 문항 그림(Twemoji) · 막대 셋 빼기 · 버튼 대비 · 아이패드 가로 키보드 힌트 줄 · 판 시계 세로 자리
//   `ui-check --r144=a,b,c,d,e` · R144_TAG=before|after(사진 · 표 이름) · 고치기 전 빌드는 CLIENT_DIST=tmp/r144/dist-before
//   표 tmp/r144/<tag>-<part>.md · 사진 docs/design/r144/<tag>/…
//   서버 env 는 ui-check.mjs 가 R143 과 같이 넣는다(GONGBANG · MINIGAME_TEST_STEP · 단계 ×20 …)
// =============================================================================
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { ENVS, closeAll, kbDown, kbUp, openPage, scene, sceneLine, shot, signUpApi, writeTable } from './ui-check-pw.mjs';
import { sockBot } from './ui-check-r139.mjs';
import { rig, goScene, engines, LAYOUT_JS, CLOCK_JS } from './ui-check-r143.mjs';
import { resize } from './ui-check-pw.mjs';
import { ALIGN_JS } from './ui-check-align.mjs';
const alignLine = (a) => (a.fails.length ? `✗ ${a.fails.slice(0, 3).map((f) => `${f.k} ${f.what} ${f.d}`).join(' · ')}` : `✓ ${a.n}`);

export const TAG = () => process.env.R144_TAG ?? 'after';
const tdir = (ROOT) => path.join(ROOT, 'tmp', 'r144');
const sdir = (ROOT) => path.join(ROOT, 'docs', 'design', 'r144', TAG());

// ─────────────────────────────────────────────────────────────────────────────
// A — 이모지 지문: 묶음(깃발 · ZWJ · 피부색 · 키캡 · FE0F)마다 "있다(그림 수 = 묶음 수) · 보인다(그림 로드 · 1em · 또는 글꼴 글자가 색으로 칠해짐)"
//   글자 그대로 남은 묶음은 캔버스에 같은 글꼴로 그려 색 화소를 센다 — 색 0 이면 빈 네모 · 흑백 글자(기기에 그 그림이 없음)
// ─────────────────────────────────────────────────────────────────────────────
export const EMOJI_JS = (sel) => `JSON.stringify((() => {
  const box = document.querySelector(${JSON.stringify(sel)});
  if (!box) return { found: false };
  const RE = /\\p{Emoji_Presentation}|\\uFE0F|\\p{Regional_Indicator}|\\u20E3/u;
  const seg = new Intl.Segmenter('und', { granularity: 'grapheme' });
  const text = box.dataset.text ?? box.textContent;
  const expected = [...seg.segment(text)].map((s) => s.segment).filter((g) => RE.test(g));
  const fpx = parseFloat(getComputedStyle(box).fontSize);
  const imgs = [...box.querySelectorAll('img')].map((im) => { const r = im.getBoundingClientRect(); return { alt: im.alt, ok: im.complete && im.naturalWidth > 0, w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, drag: im.draggable }; });
  // 글자로 남은 이모지 묶음 — 캔버스로 색 화소
  const glyphs = [];
  const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64; const cx = cv.getContext('2d', { willReadFrequently: true });
  const sig = (font, g) => { cx.clearRect(0, 0, 64, 64); cx.font = font.replace(/\\d+(\\.\\d+)?px/, '40px'); cx.textBaseline = 'middle'; cx.fillStyle = '#000'; cx.fillText(g, 4, 32); const d = cx.getImageData(0, 0, 64, 64).data; const a = new Uint8Array(64 * 64); for (let i = 0; i < a.length; i += 1) a[i] = d[i * 4 + 3] > 40 ? 1 : 0; return a; };
  const same = (a, b) => { let x = 0, t = 0; for (let i = 0; i < a.length; i += 1) { if (a[i] || b[i]) t += 1; if (a[i] !== b[i]) x += 1; } return t > 0 && x / t < 0.08; };
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const font = getComputedStyle(n.parentElement).font;
    // 빈 네모(글꼴에 없는 글자) 꼴 — 아직 없는 글자 둘(U+1FAFF · U+10FFFD)
    const tofu = [sig(font, String.fromCodePoint(0x1faff)), sig(font, String.fromCodePoint(0x10fffd))];
    for (const { segment: g } of seg.segment(n.data)) {
      if (!RE.test(g)) continue;
      cx.clearRect(0, 0, 64, 64); cx.font = font.replace(/\\d+(\\.\\d+)?px/, '40px'); cx.textBaseline = 'middle'; cx.fillStyle = '#000'; cx.fillText(g, 4, 32);
      const d = cx.getImageData(0, 0, 64, 64).data; let ink = 0, color = 0;
      for (let i = 0; i < d.length; i += 4) { if (d[i + 3] > 40) { ink += 1; const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]); if (mx - mn > 40) color += 1; } }
      const me = sig(font, g);
      const isTofu = tofu.some((t) => same(t, me));
      // 깃발 = 색 없으면 글자 둘(US)로 나온 것 · 그 밖 색 없는 그림(🕷️ 거미 · ⚫)은 원래 흑백 그림이라 보임
      const flagMono = /\\p{Regional_Indicator}/u.test(g) && color <= 20;
      glyphs.push({ g, ink, color, bad: isTofu || flagMono || ink === 0, why: isTofu ? '빈 네모' : flagMono ? '글자(깃발 아님)' : ink === 0 ? '안 그려짐' : '', cps: [...g].map((c) => c.codePointAt(0).toString(16)).join('-') });
    }
  }
  const se = document.scrollingElement;
  const cs = getComputedStyle(box);
  return {
    found: true, text, fpx: Math.round(fpx * 10) / 10, expected: expected.length,
    imgs, imgOk: imgs.filter((i) => i.ok && Math.abs(i.w - fpx) <= 1 && Math.abs(i.h - fpx) <= 1).length,
    glyphs, glyphOk: glyphs.filter((x) => !x.bad).length,
    noCopy: box.classList.contains('no-copy') && (cs.userSelect === 'none' || cs.webkitUserSelect === 'none'),
    lines: box.querySelectorAll('.q-line').length, wrap: box.dataset.wrap,
    boxW: Math.round(box.clientWidth), lineW: Math.max(0, ...[...box.querySelectorAll('.q-line')].map((l) => Math.ceil(l.scrollWidth))),
    page: se.scrollHeight <= innerHeight + 1 && se.scrollWidth <= innerWidth + 1 ? 0 : Math.max(se.scrollHeight - innerHeight, se.scrollWidth - innerWidth),
  };
})())`;

export const A_CARDS = [
  { id: '7719', name: '밤중홍두깨(🪵 13.0)' },
  { id: '7845', name: '🪖 13.0' },
  { id: '7896', name: '깃발 🇺🇸' },
  { id: '7566', name: 'ZWJ 👨‍🏫' },
  { id: '7858', name: '키캡 1️⃣3️⃣' },
  { id: '7545', name: '피부색 👦🏿' },
  { id: '8184', name: '가장 긴 지문(34자 🧙‍♀️)' },
];

async function partA(ctx) {
  const { ROOT, BASE, sleep } = ctx;
  const T = TAG();
  const envs = (process.env.R144_ENVS ?? 'm360s,pc,ipadmini-p').split(',');
  const rows = ['| 엔진 | 크기 | 카드 | 장면 | 묶음(기대) | 그림 = 1em | 글꼴 글자로 보임 | 안 보임(빈 네모 · 깃발이 글자로) | 복사 막기 | 줄 넘침 | 화면 스크롤 | 판정 |', '|---|---|---|---|---|---|---|---|---|---|---|---|'];
  let fail = 0, n = 0;
  for (const eng of engines()) {
    for (const en of envs) {
      for (const c of A_CARDS) {
        n += 1;
        let r;
        try {
          r = await rig(ctx, { kind: 'quiz', n: 3, engine: eng, env: en, tag: `a${c.id.slice(-2)}`, chat: 0 });
          await fetch(`${BASE}/debug/next-questions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ roomId: r.room.code, ids: [c.id] }) });
          const ok = await goScene(ctx, r, 'quiz');
          await sleep(900);
          const s = await scene(r.P);
          if (!ok) { rows.push(`| ${eng} | ${en} | ${c.name} | 미측정(문제에 못 감) | | | | | | | | 미측정 |`); fail += 1; continue; }
          const m = JSON.parse(await r.P.evaluate(EMOJI_JS('.question-card .q-text')));
          const right = m.text?.startsWith([...m.text][0]) && m.found;
          const mono = m.glyphs.filter((x) => x.bad);
          const pass = m.found && m.imgOk + m.glyphOk === m.expected && mono.length === 0 && m.noCopy && m.lineW <= m.boxW + 1 && m.page === 0;
          if (!pass) fail += 1;
          const file = await shot(r.P, path.join(sdir(ROOT), 'a'), `a-${eng}-${en}-${c.id}`);
          rows.push(`| ${eng} | ${en} | ${c.name} · ${m.text?.split(' — ')[0]} | ${sceneLine(s).split(' · ')[1]} | ${m.expected} | ${m.imgOk}/${m.imgs.length} | ${m.glyphOk} | ${mono.length ? mono.map((x) => `${x.g}(${x.cps} ${x.why})`).join(' ') : 0} | ${m.noCopy ? '○' : '✗'} | ${m.lineW}/${m.boxW}${m.wrap === '1' ? ' 줄바꿈' : ''} | ${m.page} | ${pass ? '통과' : '✗'} · ${path.basename(file)} |`);
          void right;
        } catch (e) {
          fail += 1;
          rows.push(`| ${eng} | ${en} | ${c.name} | 오류 ${String(e.message).slice(0, 80)} | | | | | | | | 미측정 |`);
        } finally {
          await r?.close().catch(() => {});
        }
      }
    }
  }
  rows.unshift(`R144 A(${T}) — 이모지 지문 · 칸 ${n} · 실패/미측정 ${fail}`, '');
  writeTable(tdir(ROOT), `${T}-a.md`, rows);
  console.log(`[r144 a] ${T} 칸 ${n} 실패 ${fail}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// B — 각도 맞추기 · 완벽한 원 · 사진 맞히기: 판(play) 화면에 남은 초 = 머리 줄 숫자 하나 · 줄어드는 막대 0 · 판 크기 · 화면 스크롤
// ─────────────────────────────────────────────────────────────────────────────
const MG_JS = `JSON.stringify((() => {
  const vis = (e) => { if (!e || !e.getClientRects().length) return false; const cs = getComputedStyle(e); return cs.visibility !== 'hidden' && cs.display !== 'none' && parseFloat(cs.opacity) > 0.05; };
  const card = document.querySelector('.mg-card');
  const nums = [...document.querySelectorAll('.mg-left.mono, [data-mg-left]')].filter(vis);
  // 막대: 옛 .circle-bar 꼴 + 판 안에서 폭이 줄어드는 가는 띠(높이 3~10 · 폭 ≥ 60 · 안에 칠한 조각 하나)
  const bars = [...(card?.querySelectorAll('.circle-bar, .typing-bar, [class*="timebar"], [class*="-bar"]') ?? [])].filter(vis).filter((e) => { const r = e.getBoundingClientRect(); return r.height >= 3 && r.height <= 12 && r.width >= 60; });
  const pad = [...(card?.querySelectorAll('.circle-pad, .angle-pad, .photo-frame') ?? [])].find(vis);
  const pr = pad?.getBoundingClientRect(); const cr = card?.getBoundingClientRect();
  const se = document.scrollingElement;
  const n0 = nums[0]; const ncs = n0 ? getComputedStyle(n0) : null;
  const sec = (s) => s ? s.replace(/\\s/g, '') : '';
  return {
    phase: card?.dataset.phase ?? null, key: card?.dataset.key ?? document.querySelector('.room')?.dataset.mg ?? null,
    nums: nums.length, num: n0 ? { t: sec(n0.textContent), fs: ncs.fontSize, fw: ncs.fontWeight, color: ncs.color, inHead: !!n0.closest('.mg-head, header') } : null,
    secTexts: [...(card?.querySelectorAll('*') ?? [])].filter((e) => vis(e) && e.children.length === 0 && /^\\d+\\s*초$/.test((e.textContent ?? '').trim())).length,
    bars: bars.map((b) => String(b.className).split(' ')[0]),
    pad: pr ? { cls: String(pad.className.baseVal ?? pad.className).split(' ')[0], w: Math.round(pr.width), h: Math.round(pr.height), bottom: Math.round(pr.bottom) } : null,
    card: cr ? { top: Math.round(cr.top), bottom: Math.round(cr.bottom), h: Math.round(cr.height) } : null,
    vh: innerHeight,
    page: se.scrollHeight <= innerHeight + 1 && se.scrollWidth <= innerWidth + 1 ? 0 : Math.max(se.scrollHeight - innerHeight, se.scrollWidth - innerWidth),
  };
})())`;
async function toMinigame(ctx, r, key) {
  const { sleep } = ctx;
  r.M.emit('lobby.updateSettings', { mode: 'quiz', minigameOnly: false, questionCount: 5, minigames: true, minigameKeys: [key] });
  await sleep(400);
  r.M.on('question.started', (q) => (r.M.epoch = q.epoch));
  r.M.emit('game.start', {});
  const skipped = new Set(); const until = Date.now() + 80000;
  while (Date.now() < until && !(await r.P.evaluate("document.querySelector('.mg-card') !== null"))) { if (r.M.epoch != null && !skipped.has(r.M.epoch)) { skipped.add(r.M.epoch); r.M.emit('host.forceSkip', { epoch: r.M.epoch }); } await sleep(200); }
  for (let g = 0; g < 6 && (await r.P.evaluate("document.querySelector('.mg-card')?.dataset.phase ?? ''")) !== 'play'; g += 1) { r.M.emit('minigame.testStep', {}); await sleep(700); }
  return r.P.evaluate("document.querySelector('.mg-card')?.dataset.phase === 'play'");
}
async function partB(ctx) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  const envs = (process.env.R144_ENVS ?? 'pc,m360,ipadmini-l').split(',');
  const rows = ['| 엔진 | 크기 | 게임 | 장면 | 머리 숫자(개수 · 글 · 크기 · 굵기 · 색) | 판 안 "N초" 글 | 줄어드는 막대 | 판(폭×높이 · 아래 끝) | 카드 아래 / 화면 | 화면 스크롤 | 판정 |', '|---|---|---|---|---|---|---|---|---|---|---|'];
  let fail = 0, n = 0;
  for (const eng of engines()) for (const en of envs) for (const key of ['angle', 'circle', 'photo']) {
    n += 1;
    let r;
    try {
      r = await rig(ctx, { kind: 'quiz', n: 3, engine: eng, env: en, tag: `b${key.slice(0, 2)}`, chat: 4 });
      const ok = await toMinigame(ctx, r, key);
      await sleep(300);
      if (!ok) { fail += 1; rows.push(`| ${eng} | ${en} | ${key} | 미측정(판에 못 감) | | | | | | | 미측정 |`); continue; }
      const m = JSON.parse(await r.P.evaluate(MG_JS));
      const al = JSON.parse(await r.P.evaluate(ALIGN_JS({ root: '.mg-card', checks: [{ k: 'A1', row: '.mg-head', items: ':scope > :is(.badge, .mg-round, .mg-left, .q-timer)' }, { k: 'A3', el: '.circle-pad, .angle-pad, .photo-frame', within: '.circle-stage, .angle-stage, .photo-stage' }, { k: 'A8', els: '.circle-pad, .angle-pad, .photo-frame' }] })));
      const file = await shot(r.P, path.join(sdir(ROOT), 'b'), `b-${eng}-${en}-${key}`);
      const pass = al.fails.length === 0 && m.nums === 1 && m.num?.inHead && m.bars.length === 0 && m.secTexts <= 1 && m.page === 0 && (m.card?.bottom ?? 0) <= m.vh + 1;
      if (!pass) fail += 1;
      rows.push(`| ${eng} | ${en} | ${key} | ${m.phase} | ${m.nums} · ${m.num ? `${m.num.t} ${m.num.fs} ${m.num.fw} ${m.num.color}${m.num.inHead ? '' : ' 머리 밖'}` : '없음'} | ${m.secTexts} | ${m.bars.length ? m.bars.join(',') : 0} | ${m.pad ? `${m.pad.cls} ${m.pad.w}×${m.pad.h} ↓${m.pad.bottom}` : '없음'} | ${m.card?.bottom} / ${m.vh} | ${m.page} | ${pass ? '통과' : '✗'} · 게이트 A ${alignLine(al)} · ${path.basename(file)} |`);
    } catch (e) {
      fail += 1; rows.push(`| ${eng} | ${en} | ${key} | 오류 ${String(e.message).slice(0, 80)} | | | | | | | 미측정 |`);
    } finally { await r?.close().catch(() => {}); }
  }
  rows.unshift(`R144 B(${T}) — 각도 · 원 · 사진 판 시계 · 칸 ${n} · 실패/미측정 ${fail}`, '');
  writeTable(tdir(ROOT), `${T}-b.md`, rows);
  console.log(`[r144 b] ${T} 칸 ${n} 실패 ${fail}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// D — 태블릿 가로 + 키보드(흉내): 캐치 그림판이 쓰는 높이 · 힌트 자리(머리 줄 안 / 따로 한 줄) · 입력칸 보임 · 내린 뒤 기준과 같은지
//   장면: 맞히는 사람(힌트 없음) · 맞히는 사람(긴 제시어 + 힌트 셋) · 그리는 사람
// ─────────────────────────────────────────────────────────────────────────────
const HINT_JS = `JSON.stringify((() => {
  const vis = (e) => { if (!e || !e.getClientRects().length) return false; const cs = getComputedStyle(e); return cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const hb = [...document.querySelectorAll('[data-draw-hintband]')].find(vis);
  const head = document.querySelector('.draw-head');
  if (!hb) return { where: '없음' };
  const r = hb.getBoundingClientRect(); const h = head?.getBoundingClientRect();
  const kids = [...hb.querySelectorAll('button, .draw-hint-none, .draw-topic-chip, .draw-boxes')].filter(vis);
  const clipped = kids.filter((k) => { const kr = k.getBoundingClientRect(); return kr.right > r.right + 1 || kr.left < r.left - 1; }).length;
  const more = hb.querySelector('[data-draw-hint-more]');
  const ini = more?.querySelector('.draw-hint-ini');
  return { where: hb.closest('.draw-head') ? '머리 줄 안' : '따로 한 줄', h: Math.round(r.height), w: Math.round(r.width), headH: h ? Math.round(h.height) : null, sameLine: h ? Math.abs((r.top + r.height / 2) - (h.top + h.height / 2)) <= 1 : null,
    text: (hb.textContent ?? '').replace(/\\s+/g, ' ').trim().slice(0, 40), clipped, ellipsis: ini ? ini.scrollWidth > ini.clientWidth + 1 : null, more: !!more };
})())`;
async function partD(ctx) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  const envs = (process.env.R144_ENVS ?? 'ipadmini-l,ipad-l,tab-l').split(',');
  const rows = ['| 엔진 | 크기 | 장면 | 장면 기록 | 힌트 자리 · 높이 · 내용 | 키보드 전 그림판 | 키보드 동안 그림판(한 변) | 남는 높이(보이는 높이 − 머리 · 힌트 · 도구 · 입력칸) | 입력칸 보임 · 눌림 | 잘림 | 내린 뒤 = 전(±1) | 판정 |', '|---|---|---|---|---|---|---|---|---|---|---|---|'];
  let fail = 0, n = 0;
  for (const eng of engines()) for (const en of envs) for (const sc of ['guesser', 'guesser-hints', 'drawer']) {
    n += 1;
    let r;
    try {
      r = await rig(ctx, { kind: 'draw', n: 3, engine: eng, env: en, tag: `d${sc[0]}${sc.length % 10}`, chat: 4 });
      const ok = await goScene(ctx, r, sc === 'guesser-hints' ? 'guesser' : sc);
      if (!ok) { fail += 1; rows.push(`| ${eng} | ${en} | ${sc} | 미측정(장면 못 감) | | | | | | | | 미측정 |`); continue; }
      if (sc === 'guesser-hints') { r.M.emit('draw.testLongWord', {}); await sleep(400); for (const kind of ['length', 'initial', 'topic']) { r.M.emit('draw.hint', { kind }); await sleep(250); } await sleep(500); }
      // ★ R145 F2 — 첫 측정 흔들림(V127: webkit · ipad-l 맞히는 사람 "키보드 전 그림판 300" 한 번 — 그림판이 자리 잡기 전) → 같은 값이 두 번 이어질 때까지 다시 잰다
      let base = JSON.parse(await r.P.evaluate(LAYOUT_JS));
      for (let g = 0; g < 12; g += 1) {
        await sleep(250);
        const again = JSON.parse(await r.P.evaluate(LAYOUT_JS));
        const stable = JSON.stringify(again.boardIn) === JSON.stringify(base.boardIn) && JSON.stringify(again.input) === JSON.stringify(base.input);
        base = again;
        if (stable) break;
      }
      await kbUp(r.P, '[data-chat-input]');
      await sleep(900);
      const s = await scene(r.P);
      const m = JSON.parse(await r.P.evaluate(LAYOUT_JS));
      const hint = JSON.parse(await r.P.evaluate(HINT_JS));
      const al = JSON.parse(await r.P.evaluate(ALIGN_JS({ root: '.draw-card', checks: [{ k: 'A1', row: '.draw-head', items: ':scope > :is(.draw-head-l, .draw-head-c, .draw-hintband, .draw-head-r)' }, { k: 'A8', els: '.draw-hintband > *' }] })));
      const vvH = m.vv[1] - m.vv[0];
      const spare = m.boardIn ? Math.round(m.boardIn.h) : null;
      const file = await shot(r.P, path.join(sdir(ROOT), 'd'), `d-${eng}-${en}-${sc}`);
      await kbDown(r.P);
      await sleep(900);
      const after = JSON.parse(await r.P.evaluate(LAYOUT_JS));
      const back = base.boardIn && after.boardIn && Math.abs(base.boardIn.w - after.boardIn.w) <= 1 && Math.abs(base.boardIn.y - after.boardIn.y) <= 1;
      const needHead = sc !== 'drawer' || true;
      const pass = al.fails.length === 0 && s.kbOpen && m.inputIn && m.inputHit && m.cut.length === 0 && back && hint.where === '머리 줄 안' && hint.sameLine && hint.clipped === 0 && m.page === 0 && needHead;
      if (!pass) fail += 1;
      rows.push(`| ${eng} | ${en} | ${sc} | ${sceneLine(s).split(' · ').slice(1, 3).join(' · ')} | ${hint.where} ${hint.h}px · "${hint.text}"${hint.more ? ' · 단추(누르면 전체)' : ''}${hint.ellipsis ? ' · 말줄임' : ''}${hint.clipped ? ` · 잘림 ${hint.clipped}` : ''} | ${base.boardIn ? `${base.boardIn.w}` : '-'} | ${m.boardIn ? `${m.boardIn.w}×${m.boardIn.h}` : '-'} | 보이는 ${vvH} → 그림판 ${spare} | ${m.inputIn ? '○' : '✗'} · ${m.inputHit ? '○' : '✗'} | ${m.cut.length ? m.cut.join(',') : 0} | ${back ? '○' : `✗ ${JSON.stringify(after.boardIn)}`} | ${pass ? '통과' : '✗'} · 게이트 A ${alignLine(al)} · ${path.basename(file)} |`);
    } catch (e) {
      fail += 1; rows.push(`| ${eng} | ${en} | ${sc} | 오류 ${String(e.message).slice(0, 80)} | | | | | | | | 미측정 |`);
    } finally { await r?.close().catch(() => {}); }
  }
  rows.unshift(`R144 D(${T}) — 태블릿 가로 + 키보드 흉내(visualViewport 대체) · 칸 ${n} · 실패/미측정 ${fail}`, '');
  writeTable(tdir(ROOT), `${T}-d.md`, rows);
  console.log(`[r144 d] ${T} 칸 ${n} 실패 ${fail}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// E — 판 시계 세로 자리(먼저 잰다): 게임마다 카드 위 끝 → 숫자 세로 가운데 · 카드 안쪽 여백 · 머리 줄 높이
// ─────────────────────────────────────────────────────────────────────────────
async function partE(ctx) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  const eng = engines()[0];
  const out = [];
  const sizes = { pc: [['pc', 1280, 720], ['lap', 1536, 864]], m360: [['m360', 360, 640], ['m360s', 360, 600], ['m390', 390, 844]] };
  for (const fam of ['pc', 'm360']) {
    const games = [
      ['퀴즈', async () => { const r = await rig(ctx, { kind: 'quiz', n: 3, engine: eng, env: fam, tag: 'eq' }); await goScene(ctx, r, 'quiz'); return r; }],
      ['노래', async () => { const r = await rig(ctx, { kind: 'quiz', n: 3, engine: eng, env: fam, tag: 'es' }); r.M.emit('lobby.updateSettings', { mode: 'song', questionCount: 5 }); await sleep(500); r.M.emit('game.start', {}); await r.P.waitFor("document.querySelector('.question-card') !== null", 25000); await sleep(800); return r; }],
      ['라이어', async () => { const r = await rig(ctx, { kind: 'liar', n: 4, engine: eng, env: fam, tag: 'el' }); await goScene(ctx, r, 'liar-me'); return r; }],
      ['캐치', async () => { const r = await rig(ctx, { kind: 'draw', n: 3, engine: eng, env: fam, tag: 'ed' }); await goScene(ctx, r, 'guesser'); return r; }],
      ['미니게임(OX 판)', async () => { const r = await rig(ctx, { kind: 'quiz', n: 3, engine: eng, env: fam, tag: 'em' }); await toMinigame(ctx, r, 'ox'); return r; }],
    ];
    for (const [name, open] of games) {
      let r = null;
      try { r = await open(); } catch (e) { out.push({ name, fam, err: String(e.message).slice(0, 80) }); continue; }
      for (const [zn, w, h] of sizes[fam]) {
        await resize(r.P, w, h);
        await sleep(400);
        out.push({ name, zn, m: JSON.parse(await r.P.evaluate(CLOCK_JS)) });
        if (zn === 'pc' || zn === 'm360') await shot(r.P, path.join(sdir(ROOT), 'e'), `e-${name.replace(/[^가-힣A-Za-z]/g, '')}-${zn}`);
      }
      await r.close();
    }
  }
  const rows = ['| 게임 | 크기 | 카드 위 → 숫자 세로 가운데 | 카드 위 테두리+안쪽 여백 | 카드 위 → 머리 줄 위 | 머리 줄 높이 | 숫자 높이 | 머리 줄 꼴 · 카드 꼴 |', '|---|---|---|---|---|---|---|---|'];
  for (const x of out) {
    if (x.err) { rows.push(`| ${x.name} | ${x.fam} | ✗ ${x.err} | | | | | |`); continue; }
    const g = x.m.geo ?? {};
    rows.push(`| ${x.name} | ${x.zn} | ${x.m.num[0]?.cy ?? '-'} | ${g.cardPad ?? '-'} | ${g.headTop ?? '-'} | ${g.headH ?? '-'} | ${g.numH ?? '-'} | ${g.headCls ?? '-'} · ${g.cardCls ?? '-'} |`);
  }
  rows.unshift(`R144 E(${T}) — 판 시계 세로 자리(${eng})`, '');
  writeTable(tdir(ROOT), `${T}-e.md`, rows);
  console.log(`[r144 e] ${T} 줄 ${out.length}`);
}

export async function r144Flow(ctx, partArg) {
  const parts = partArg.split(',');
  mkdirSync(tdir(ctx.ROOT), { recursive: true });
  try {
    if (parts.includes('a')) await partA(ctx);
    if (parts.includes('b')) await partB(ctx);
    if (parts.includes('d')) await partD(ctx);
    if (parts.includes('e')) await partE(ctx);
  } finally {
    await closeAll();
  }
}
void ENVS; void kbDown; void kbUp; void openPage; void signUpApi; void sockBot;
