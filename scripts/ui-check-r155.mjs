// =============================================================================
// ★★★ R155 A — 결과 "이번 판 문제" 펼친 목록(.fb-list)이 칸 안 스크롤일 때, 칸 바닥에 걸친 줄이 얼마나 보이나(반 줄 맞춤)
//   `ui-check --r155=a` · R155_TAG=before|after|final · R143_ENGINE=chromium|webkit|both · R155_SUFFIX · R155_PEOPLE=4,10 · R155_FORMS=pc,tab,phone
//   고치기 전 빌드 = CLIENT_DIST=tmp/r155/dist-before · 표 tmp/r155/<tag>-a<suffix>.md(+ .json) · 사진 docs/design/r155/look/<tag>/a-*
//
// 잣대(새): 칸 안 스크롤이 있고 끝이 아니면(맨 위 상태), 칸 바닥에 걸친 줄이 그 줄 높이의 25% 이상 · 75% 이하로 보인다
//   (줄 사이 틈에서 끊기면 = 0% → 걸림 · 다음 줄이 거의 다 보이면 → 걸림). 대상 = fb-list · PC 순위표 · 휴대폰 결과 카드(카드는 재기만)
//   + 끝까지 밀면 마지막 줄 온전(R154 잣대) · 화면 스크롤 0 · 목록 칸 밖 좌표(결과 카드 자식 · 채팅 칸) 기록(전후 비교 — tmp/r155/cmp.mjs)
// 목록 내용: 게임이 끝난 뒤 진짜 목록(7문제)을 한 번 재고, 그 뒤 문제 수 5 · 7 · 10 · 20 · 30 · 50 × 글(가장 긴 · 짧은 · 섞임)은
//   진짜 줄을 본뜬 줄로 바꿔 끼워 잰다(진짜 줄은 display:none 으로 남겨 React 가 쥔 노드를 건드리지 않는다 · 바꾼 뒤 resize 이벤트로 다시 맞춤)
// =============================================================================
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { shot, writeTable, resize, rotate } from './ui-check-pw.mjs';
import { rig, engines } from './ui-check-r143.mjs';
import { nickOf } from './ui-check-r153.mjs';
import { toResult } from './ui-check-r154.mjs';

export const TAG = () => process.env.R155_TAG ?? 'after';
const tdir = (ROOT) => path.join(ROOT, 'tmp', 'r155');
const sdir = (ROOT) => path.join(ROOT, 'docs', 'design', 'r155', 'look', TAG());
const listOr = (k, def) => (process.env[k] ? process.env[k].split(',') : def);
const SUF = () => (process.env.R155_SUFFIX ? `-${process.env.R155_SUFFIX}` : '');
const THEME_JS = (th) => `(() => { try { localStorage.setItem('qw.theme.v1', '${th}'); } catch {} document.documentElement.dataset.theme = '${th}'; window.dispatchEvent(new CustomEvent('qw:theme', { detail: '${th}' })); return document.documentElement.dataset.theme; })()`;
const HIDE_TOAST = "document.querySelectorAll('.toast').forEach((t) => (t.style.visibility = 'hidden'))";
const SIZES = {
  pc: [{ n: 'pc', w: 1280, h: 720 }, { n: 'pc1080', w: 1920, h: 1080 }, { n: 'pc-z125', w: 1024, h: 576 }, { n: 'pc-z150', w: 853, h: 480 }],
  phone: [{ n: 'm360s', w: 360, h: 600 }, { n: 'm360', w: 360, h: 640 }, { n: 'm390', w: 390, h: 844 }, { n: 'fold-c', w: 344, h: 882 }],
};

// ── 줄 바꿔 끼우기 ──────────────────────────────────────────────────────────────
//   items = [{ text(보이는 글 — PC 60자 · 휴대폰 28자 머리), answer }] · null 이면 진짜 줄로 되돌림
const SWAP_JS = (items) => `(() => {
  const ol = document.querySelector('.result-card .fb-list');
  if (!ol) return 'none';
  ol.querySelectorAll('[data-r155]').forEach((x) => x.remove());
  const real = [...ol.children];
  const items = ${JSON.stringify(items)};
  if (!items) { real.forEach((li) => (li.style.display = '')); }
  else {
    const tpl = real[0];
    if (!tpl) return 'empty';
    const mobile = document.documentElement.classList.contains('ui-mobile') || !!document.querySelector('.ui-mobile');
    real.forEach((li) => (li.style.display = 'none'));
    items.forEach((it, i) => {
      const li = tpl.cloneNode(true);
      li.dataset.r155 = '1'; li.style.display = ''; li.classList.remove('open');
      const no = li.querySelector('.fb-no'); if (no) no.textContent = String(i + 1);
      const tx = li.querySelector('.fb-text'); if (tx) tx.textContent = mobile ? it.m : it.text;
      const an = li.querySelector('.fb-answer strong'); if (an) an.textContent = it.answer;
      ol.appendChild(li);
    });
  }
  ol.scrollTop = 0;
  window.dispatchEvent(new Event('resize'));
  return 'ok';
})()`;

// ── 재기: 칸 바닥에 걸친 줄 ─────────────────────────────────────────────────────
//   which: fb = 목록 · rank = PC 순위표 · card = 휴대폰 결과 카드. 줄 = 보이는 자식 상자(세로로 겹치는 것은 한 줄로 묶음 — 두 열 격자)
export const HALF_JS = (which) => `JSON.stringify((() => {
  const which = ${JSON.stringify(which)};
  const card = document.querySelector('.result-card');
  if (!card) return { none: 'card' };
  const el = which === 'fb' ? card.querySelector('.fb-list') : which === 'rank' ? card.querySelector(':scope > .ranking') : card;
  if (!el) return { none: which };
  const cs = getComputedStyle(el);
  const scrolls = (cs.overflowY === 'auto' || cs.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 1;
  const st0 = el.scrollTop;
  el.scrollTop = 0;
  const b = el.getBoundingClientRect();
  const vt = b.top + el.clientTop, vb = vt + el.clientHeight;
  const sel = which === 'card' ? '.ranking > li, .draw-king-line, .next-row, .fb-result-head, .fb-list, .result-card > :not(.ranking):not(.fb-result)' : ':scope > li';
  const boxes = [...el.querySelectorAll(sel)].map((x) => x.getBoundingClientRect()).filter((r) => r.height > 0.5 && r.width > 0.5).map((r) => ({ t: r.top, b: r.bottom }));
  boxes.sort((a, c) => a.t - c.t);
  const rows = [];
  for (const x of boxes) { const l = rows[rows.length - 1]; if (l && x.t < l.b - 0.5) l.b = Math.max(l.b, x.b); else rows.push({ ...x }); }
  // 바닥에 걸친 줄 · 없으면(틈에서 끊김) 다음 줄 = 0%
  let cut = rows.find((r) => r.t < vb - 0.5 && r.b > vb + 0.5);
  let vis = 0, h = 0, kind = '';
  if (cut) { vis = vb - cut.t; h = cut.b - cut.t; kind = '걸침'; }
  else { const nx = rows.find((r) => r.t >= vb - 0.5); if (nx) { h = nx.b - nx.t; vis = 0; kind = '틈 ' + (nx.t - vb).toFixed(1); } else kind = '다음 줄 없음'; }
  const full = rows.filter((r) => r.t >= vt - 0.5 && r.b <= vb + 0.5).length;
  const frac = h > 0 ? vis / h : null;
  // 끝까지 밀어 마지막 줄 온전
  el.scrollTop = el.scrollHeight;
  const last = rows.length ? (() => { const all = [...el.querySelectorAll(sel)].map((x) => x.getBoundingClientRect()).filter((r) => r.height > 0.5); return all.reduce((m, r) => (r.bottom > m.bottom ? r : m), all[0]); })() : null;
  const b2 = el.getBoundingClientRect(); const vb2 = b2.top + el.clientTop + el.clientHeight;
  const lastOk = last ? last.bottom <= vb2 + 0.5 : null;
  el.scrollTop = st0;
  el.dispatchEvent(new Event('scroll'));
  const R = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return [+r.left.toFixed(1), +r.top.toFixed(1), +r.width.toFixed(1), +r.height.toFixed(1)]; };
  const kids = [...card.children].map((c) => ({ k: c.tagName.toLowerCase() + '.' + (typeof c.className === 'string' ? c.className.trim().split(/\\s+/)[0] : ''), r: R(c) }));
  const se = document.scrollingElement;
  return {
    scrolls, H: +el.clientHeight.toFixed(1), sh: el.scrollHeight, rowsN: rows.length, full, vis: +vis.toFixed(1), h: +h.toFixed(1), frac: frac == null ? null : +frac.toFixed(3), kind, lastOk,
    inlineMax: el.style.maxHeight || '', box: R(el), cardBox: R(card), kids, chat: R(document.querySelector('.chat-card')), fbHead: R(card.querySelector('.fb-result-head')),
    pc: !!document.querySelector('.ui-pc'), fadeB: el.dataset.fadeBottom === '1',
    pageV: se.scrollHeight - innerHeight, pageH: se.scrollWidth - innerWidth,
  };
})())`;
const judge = (m, strict) => {
  if (m.none) return ['미측정'];
  const bad = [];
  if (m.scrolls && m.frac != null && (m.frac < 0.25 || m.frac > 0.75)) bad.push(`걸친 줄 ${Math.round(m.frac * 100)}%`);
  if (m.scrolls && m.lastOk === false) bad.push('끝 마지막 줄 잘림');
  if (m.scrolls && !m.fadeB && strict) bad.push('아래 흐림 없음');
  if (m.pageV > 1 || m.pageH > 1) bad.push('화면 스크롤');
  return bad;
};

async function contentSets(ctx) {
  // 가장 긴 문제 글 · 가장 긴 정답(DB 읽기만) · 짧은 글
  const q = await ctx.withPg(async (c) => (await c.query(`SELECT question_text AS t FROM questions ORDER BY length(question_text) DESC LIMIT 1`)).rows[0]?.t ?? '');
  const a = await ctx.withPg(async (c) => (await c.query(`SELECT display_answer AS a FROM questions WHERE display_answer IS NOT NULL ORDER BY length(display_answer) DESC LIMIT 1`)).rows[0]?.a ?? '');
  const g = (s) => [...new Intl.Segmenter('und', { granularity: 'grapheme' }).segment(s)].map((x) => x.segment);
  const head = (s, n) => { const x = g(s); return x.length > n ? `${x.slice(0, n).join('')}…` : s; };
  const L = { text: head(q, 60), m: head(q, 28), answer: a };
  const S = { text: '가장 큰 행성은?', m: '가장 큰 행성은?', answer: '목성' };
  return { long: (n) => Array.from({ length: n }, () => L), short: (n) => Array.from({ length: n }, () => S), mix: (n) => Array.from({ length: n }, (_, i) => (i % 3 === 1 ? S : L)), info: { q: q.length, a: a.length } };
}

async function partA(ctx) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  mkdirSync(sdir(ROOT), { recursive: true });
  mkdirSync(tdir(ROOT), { recursive: true });
  const rows = ['| 엔진 | 사람 | 크기 | 테마 | 목록 | 대상 | 칸 안 스크롤 | 칸 높이 · 내용 | 온 줄 | 바닥에 걸친 줄(보임/줄 높이 · %) | 끝 마지막 줄 | 맞춘 높이 | 화면 스크롤 | 판정 |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|'];
  const raw = [];
  const cnt = { fb: [0, 0], rank: [0, 0], card: [0, 0] };
  const sets = await contentSets(ctx);
  const themes = listOr('R155_THEMES', ['pastel', 'night', 'office']);
  const people = listOr('R155_PEOPLE', ['4', '10']).map(Number);
  const forms = listOr('R155_FORMS', ['pc', 'tab', 'phone']);
  const NS = listOr('R155_NS', ['5', '7', '10', '20', '30', '50']).map(Number);
  const TX = listOr('R155_TX', ['long', 'short', 'mix']);
  const add = (eng, nn, size, th, label, which, m) => {
    const bad = judge(m, which !== 'card');
    if (which !== 'card' || true) { cnt[which][0] += 1; if (bad.length) cnt[which][1] += 1; }
    rows.push(`| ${eng} | ${nn} | ${size} | ${th} | ${label} | ${which} | ${m.none ? '—' : m.scrolls ? `${m.sh - m.H | 0}` : '0'} | ${m.none ? '' : `${m.H} · ${m.sh}`} | ${m.full ?? ''} | ${m.none ? '' : m.scrolls ? `${m.vis}/${m.h} · ${m.frac == null ? '—' : Math.round(m.frac * 100) + '%'} (${m.kind})` : '—'} | ${m.scrolls ? (m.lastOk ? '○' : '✗') : '—'} | ${m.inlineMax || '—'} | ${m.pageV > 1 ? '세로★' + m.pageV : '0'}/${m.pageH > 1 ? '가로★' + m.pageH : '0'} | ${bad.length ? '✗ ' + bad.join(' · ') : '통과'} |`);
    raw.push({ eng, nn, size, th, label, which, m });
  };
  const openFb = async (P, want) => {
    const st = await P.evaluate("document.querySelector('.result-card .fb-result-head')?.getAttribute('aria-expanded') ?? 'none'");
    if (st === 'none') return false;
    if ((st === 'true') !== want) { await P.evaluate("document.querySelector('.result-card .fb-result-head').click()"); await sleep(700); }
    if (want) await P.waitFor("document.querySelectorAll('.result-card .fb-list > li').length > 0", 6000);
    return true;
  };
  const measureSize = async (P, eng, nn, size, shots) => {
    // ① 접힘 — 순위표 · 카드
    await openFb(P, false);
    for (const th of themes) {
      await P.evaluate(THEME_JS(th)); await sleep(300);
      const pc = await P.evaluate("!!document.querySelector('.ui-pc')");
      add(eng, nn, size, th, '접힘', pc ? 'rank' : 'card', JSON.parse(await P.evaluate(HALF_JS(pc ? 'rank' : 'card'))));
    }
    await P.evaluate(THEME_JS('pastel')); await sleep(250);
    // ② 펼침 — 진짜 목록(게임의 7문제) · 1번 줄 펼친 상태
    if (!(await openFb(P, true))) { add(eng, nn, size, 'pastel', '목록 없음', 'fb', { none: 'fb' }); return; }
    await P.evaluate(SWAP_JS(null)); await sleep(400);
    for (const th of themes) {
      await P.evaluate(THEME_JS(th)); await sleep(350);
      const pc = await P.evaluate("!!document.querySelector('.ui-pc')");
      add(eng, nn, size, th, '진짜', 'fb', JSON.parse(await P.evaluate(HALF_JS('fb'))));
      add(eng, nn, size, th, '진짜', pc ? 'rank' : 'card', JSON.parse(await P.evaluate(HALF_JS(pc ? 'rank' : 'card'))));
    }
    await P.evaluate(THEME_JS('pastel')); await sleep(300);
    // 전이: 창 크기 이벤트로 다시 맞춘 값이 처음 맞춘 값과 같나(묶인 값이 낡지 않았나)
    await P.evaluate("window.dispatchEvent(new Event('resize'))"); await sleep(300);
    add(eng, nn, size, 'pastel', '진짜+다시 맞춤', 'fb', JSON.parse(await P.evaluate(HALF_JS('fb'))));
    if (process.env.R155_DBG) console.log('[r155 dbg]', size, await P.evaluate("(() => { const q = (s) => document.querySelector(s); const f = (e) => { if (!e) return null; const c = getComputedStyle(e); return { h: Math.round(e.getBoundingClientRect().height * 10) / 10, sh: e.scrollHeight, flex: c.flex, minH: c.minHeight, maxH: c.maxHeight, mb: c.marginBottom }; }; return JSON.stringify({ center: f(q('.center')), main: f(q('.center-main')), card: f(q('.result-card')), chat: f(q('.center > .chat-card')), rank: f(q('.result-card > .ranking')), fbr: f(q('.fb-result')), fb: f(q('.result-card .fb-list')), ds: Object.assign({}, q('.room').dataset), cl: q('.room').className }); })()"));
    if (shots) { await P.evaluate(HIDE_TOAST); await shot(P, sdir(ROOT), `a-real${nn}-${eng}-${size}`); }
    await P.evaluate("document.querySelector('.result-card .fb-list > li .fb-q')?.click()"); await sleep(600);
    add(eng, nn, size, 'pastel', '진짜+1번 펼침', 'fb', JSON.parse(await P.evaluate(HALF_JS('fb'))));
    // R155 gpt 1 — 1번 펼침으로 목록 줄이 커지면 순위표가 눌린다(webkit PC 10명 · 두째 줄 윗테두리만) → 순위표도 잰다
    if (await P.evaluate("!!document.querySelector('.ui-pc')")) add(eng, nn, size, 'pastel', '진짜+1번 펼침', 'rank', JSON.parse(await P.evaluate(HALF_JS('rank'))));
    if (shots) { await P.evaluate(HIDE_TOAST); await shot(P, sdir(ROOT), `a-realopen${nn}-${eng}-${size}`); }
    await P.evaluate("document.querySelector('.result-card .fb-list > li .fb-q')?.click()"); await sleep(500);
    // ③ 문제 수 × 글
    for (const tx of TX) for (const N of NS) {
      const r = await P.evaluate(SWAP_JS(sets[tx](N)));
      if (r !== 'ok') { add(eng, nn, size, 'pastel', `${tx}${N}`, 'fb', { none: r }); continue; }
      await sleep(350);
      for (const th of themes) {
        await P.evaluate(THEME_JS(th)); await sleep(300);
        add(eng, nn, size, th, `${tx}${N}`, 'fb', JSON.parse(await P.evaluate(HALF_JS('fb'))));
        if (process.env.R155_DBG) console.log('[r155 fh]', size, th, tx, N, await P.evaluate("JSON.stringify({ ds: Object.assign({}, document.querySelector('.room').dataset), cl: document.querySelector('.room').style.cssText, room: document.querySelector('.room').className, chat: document.querySelector('.chat-card').getBoundingClientRect().height, card: document.querySelector('.result-card').getBoundingClientRect().height})"));
      }
      await P.evaluate(THEME_JS('pastel')); await sleep(250);
      if (shots && (N === 7 || N === 30) && tx !== 'short') { await P.evaluate(HIDE_TOAST); await shot(P, sdir(ROOT), `a-${tx}${N}-p${nn}-${eng}-${size}`); }
    }
    await P.evaluate(SWAP_JS(null)); await sleep(300);
  };
  let k = 0;
  for (const eng of engines()) for (const nn of people) for (const form of forms) {
    k += 1;
    const tag = `z${k % 10}${form[0]}`;
    let r = null;
    try {
      const nicks = Array.from({ length: nn - 1 }, (_, i) => nickOf('ko10', '', i));
      r = await rig(ctx, { kind: 'quiz', n: nn, engine: eng, env: form === 'pc' ? 'pc' : form === 'tab' ? 'ipadmini-p' : 'm360s', tag, chat: 0, nicks, pNick: nickOf('ko10', '', 99) });
      await toResult(ctx, r);
      if (form === 'tab') {
        await measureSize(r.P, eng, nn, 'ipadmini-p', nn === 10);
        await rotate(r.P); await sleep(800);
        await measureSize(r.P, eng, nn, 'ipadmini-l', nn === 10);
      } else for (const z of SIZES[form].filter((q) => !process.env.R155_SIZES || process.env.R155_SIZES.split(',').includes(q.n))) {
        await resize(r.P, z.w, z.h); await sleep(800);
        await measureSize(r.P, eng, nn, z.n, nn === 10 && ['pc', 'pc1080', 'm360s', 'm390'].includes(z.n));
      }
    } catch (e) { cnt.fb[0] += 1; cnt.fb[1] += 1; rows.push(`| ${eng} | ${nn} | ${form} | — | 오류 ${String(e.message).split('\n')[0].slice(0, 90).replace(/\|/g, '/')} | | | | | | | | | 미측정 |`); }
    finally { await r?.close().catch(() => {}); }
  }
  rows.unshift(`R155 A 칸 바닥에 걸친 줄(${T}) — 목록(fb) ${cnt.fb[0]}칸 걸림 ${cnt.fb[1]} · PC 순위표(rank) ${cnt.rank[0]}칸 걸림 ${cnt.rank[1]} · 휴대폰 결과 카드(card · 재기만) ${cnt.card[0]}칸 걸림 ${cnt.card[1]} · 사진 ${path.relative(ROOT, sdir(ROOT))}/a-*`, '', `잣대: 칸 안 스크롤(맨 위)이면 칸 바닥에 걸친 줄이 그 줄 높이의 25~75% 보임 · 끝까지 밀면 마지막 줄 온전 · 목록 · 순위표는 아래 흐림 표시도. 글: long = 가장 긴 문제(${sets.info.q}자 → 60자 머리) · 정답 ${sets.info.a}자 · short = 짧은 글 · mix = 긴 둘 + 짧은 하나 되풀이`, '');
  writeTable(tdir(ROOT), `${T}-a${SUF()}.md`, rows);
  writeFileSync(path.join(tdir(ROOT), `${T}-a${SUF()}.json`), JSON.stringify(raw));
  console.log(`[r155 a] ${T}${SUF()} fb ${cnt.fb.join('/')} rank ${cnt.rank.join('/')} card ${cnt.card.join('/')}`);
}

export async function r155Flow(ctx, part) {
  const parts = part.split(',');
  if (parts.includes('a')) await partA(ctx);
}
