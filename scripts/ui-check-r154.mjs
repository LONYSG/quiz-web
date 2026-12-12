// =============================================================================
// ★★★ R154 — A 결과 순위 줄 "n위" 글 세로선 · B 칸 안 스크롤 "더 있다" 흐림
//   `ui-check --r154=a[,team,king][,b]` · R154_TAG=before|after|final · R143_ENGINE=chromium|webkit|both · R154_SUFFIX
//   고치기 전 빌드 = CLIENT_DIST=tmp/r154/dist-before · 표 tmp/r154/<tag>-a<suffix>.md(+ .json) · <tag>-b<suffix>.md · 사진 docs/design/r154/look/<tag>/{a,b}-*
//
// A — 줄마다: 메달(보이면) · "n위" 글(텍스트 Range — 메달 뒤 띄어쓰기 뺌) · 프사 · 이름 왼쪽 끝 · 점수 오른쪽 끝 · 줄 높이 · 카드 크기
//     잣대: 같은 열(격자 두 열이면 열마다)의 "n위" 글 왼쪽 끝이 줄마다 같음(오차 1px) — R153 의 A2 는 순위 칸(.rank)만 재서 0 이었다
//     + 화면 스크롤 0 · 정렬 게이트(R153 ALIGN_SPEC) · "n위" 글이 순위 칸 밖으로 넘지 않음(프사와 겹침 0)
//     크기: 휴대폰 = SE 360×600 · S25 360×640 · 폴드 접은 344×882 · 아이폰 390×844(한 페이지 크기만 바꿈) · 아이패드 미니 세로 → 가로(돌림) · PC 1280×720
//     인원: 퀴즈 2 · 4 · 7 · 10 · 팀 10 · 캐치 10 · 6(촘촘한 줄 — 메달 숨김) · 맞히는 봇 여럿(메달 1 · 2 · 3위 · 동점이면 같은 순위)
// B — 칸 안 스크롤이 생기는 칸(결과 카드 · 순위표 · 그 밖 방 안 칸 전부)을 훑어 칸마다 흐림 표시(data-fade-top/-bottom + 그려진 흐림)를 잰다
//     대상 칸(휴대폰 결과 카드 · PC 순위표): 칸 안 스크롤이면 아래 흐림 있음 · 끝까지 밀면 아래 흐림 없음 · 위 흐림 있음 · 마지막 줄 온전히 보임 · 맨 위로 되돌리면 위 흐림 없음
//     칸 안 스크롤이 없으면 흐림 없음 · 흐림 전후 줄 좌표 같음(흐림은 배치를 안 바꿈)
// =============================================================================
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { shot, writeTable, resize, rotate } from './ui-check-pw.mjs';
import { rig, engines } from './ui-check-r143.mjs';
import { ALIGN_JS } from './ui-check-align.mjs';
import { nickOf, ALIGN_SPEC, toKingResult } from './ui-check-r153.mjs';

export const TAG = () => process.env.R154_TAG ?? 'after';
const tdir = (ROOT) => path.join(ROOT, 'tmp', 'r154');
const sdir = (ROOT) => path.join(ROOT, 'docs', 'design', 'r154', 'look', TAG());
const listOr = (k, def) => (process.env[k] ? process.env[k].split(',') : def);
const SUF = () => (process.env.R154_SUFFIX ? `-${process.env.R154_SUFFIX}` : '');
const THEME_JS = (th) => `(() => { try { localStorage.setItem('qw.theme.v1', '${th}'); } catch {} document.documentElement.dataset.theme = '${th}'; window.dispatchEvent(new CustomEvent('qw:theme', { detail: '${th}' })); return document.documentElement.dataset.theme; })()`;
const HIDE_TOAST = "document.querySelectorAll('.toast').forEach((t) => (t.style.visibility = 'hidden'))";
const PHONES = [
  { n: 'm360s', w: 360, h: 600 },
  { n: 'm360', w: 360, h: 640 },
  { n: 'fold-c', w: 344, h: 882 },
  { n: 'm390', w: 390, h: 844 },
];

// ── A: 순위 줄의 메달 · "n위" 글 · 프사 · 이름 · 점수 ────────────────────────────
export const RANKX_JS = `JSON.stringify((() => {
  const card = document.querySelector('.result-card');
  const ol = card && card.querySelector('.ranking');
  if (!ol) return { none: true };
  const R = (b) => b && b.width > 0 ? { l: +b.left.toFixed(1), r: +b.right.toFixed(1), t: +b.top.toFixed(1), b: +b.bottom.toFixed(1), w: +b.width.toFixed(1), h: +b.height.toFixed(1) } : null;
  const E = (e) => (e ? R(e.getBoundingClientRect()) : null);
  const vis = (e) => !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0;
  // "n위" 글 — 메달 안 글은 뺀다 · 앞 띄어쓰기는 뺀다(메달 뒤 ' ')
  const rankText = (el) => {
    const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      if (n.parentElement && n.parentElement.closest('.medal')) continue;
      const s = n.data; const i = s.search(/\\S/); if (i < 0) continue;
      const rg = document.createRange(); rg.setStart(n, i); rg.setEnd(el, el.childNodes.length);
      const rs = [...rg.getClientRects()].filter((x) => x.width > 0.5);
      if (rs.length) return { l: +rs[0].left.toFixed(1), r: +Math.max(...rs.map((x) => x.right)).toFixed(1), text: rg.toString().trim() };
    }
    return null;
  };
  const rows = [...ol.querySelectorAll(':scope > li')].map((li) => {
    const rk = li.querySelector('.rank');
    const md = rk && rk.querySelector('.medal');
    const tx = rk ? rankText(rk) : null;
    return {
      cls: li.className, li: E(li), rank: E(rk), medal: vis(md) ? E(md) : null, medalEl: !!md, medalTxt: md ? md.textContent.trim() : '', txt: tx,
      av: E(li.querySelector('.avatar, .av')), nick: E(li.querySelector('.nick')), score: E(li.querySelector('.score')),
    };
  });
  // 잣대 재기: 같은 순위 칸 글꼴로 "10위" · "1위" 글 폭(10명이면 메달 없는 10위 줄이 생길 수 있다 — 칸 폭 3.4em 안에 메달 자리 + "10위"가 들어가야 한다)
  const probe = (() => { const rk = ol.querySelector('.rank'); if (!rk) return null; const sp = document.createElement('span'); sp.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap'; sp.className = 'mono'; const cs = getComputedStyle(rk); sp.style.font = cs.font; rk.appendChild(sp); sp.textContent = '10위'; const w10 = sp.getBoundingClientRect().width; sp.textContent = '1위'; const w1 = sp.getBoundingClientRect().width; sp.remove(); return { w10: +w10.toFixed(1), w1: +w1.toFixed(1), cell: +rk.getBoundingClientRect().width.toFixed(1), fs: parseFloat(cs.fontSize) }; })();
  const se = document.scrollingElement;
  const king = card.querySelector('.draw-king-line');
  return {
    rows, n: rows.length, olCls: ol.className, card: E(card), ol: E(ol), probe,
    kingLabel: king ? E(king.querySelector('.draw-king-label')) : null,
    pageV: se.scrollHeight - innerHeight, pageH: se.scrollWidth - innerWidth,
    office: document.documentElement.dataset.theme === 'office',
  };
})())`;

// 열마다 "n위" 글 왼쪽 끝 · 그 밖 열의 세로선 · 글이 칸 밖으로 넘침
function judgeA(d) {
  const out = [];
  const byCol = new Map();
  for (const r of d.rows) { const k = Math.round(r.li?.l ?? 0); if (!byCol.has(k)) byCol.set(k, []); byCol.get(k).push(r); }
  let spreadMax = 0;
  for (const [k, rs] of byCol) {
    const v = rs.map((r) => r.txt?.l).filter((x) => x != null);
    if (rs.length >= 2 && v.length >= 2) {
      const dd = Math.max(...v) - Math.min(...v);
      spreadMax = Math.max(spreadMax, dd);
      if (dd > 1) out.push(`열${k} n위 글 ${dd.toFixed(1)}`);
    }
    for (const [f, edge, nm] of [['rank', 'l', '순위 칸'], ['av', 'l', '프사'], ['nick', 'l', '이름'], ['score', 'r', '점수']]) {
      const w = rs.map((r) => r[f]?.[edge]).filter((x) => x != null);
      if (w.length >= 2 && Math.max(...w) - Math.min(...w) > 1) out.push(`열${k} ${nm} ${(Math.max(...w) - Math.min(...w)).toFixed(1)}`);
    }
  }
  // "n위" 글이 순위 칸 밖(프사 쪽)으로 넘침 · 메달과 글 겹침
  for (const r of d.rows) {
    if (r.txt && r.rank && r.txt.r > r.rank.r + 0.5) out.push(`${r.txt.text} 칸 밖 ${(r.txt.r - r.rank.r).toFixed(1)}`);
    if (r.txt && r.av && r.txt.r > r.av.l + 0.5) out.push(`${r.txt.text} 프사와 겹침`);
    if (r.medal && r.txt && r.medal.r > r.txt.l + 0.5) out.push(`${r.txt.text} 메달과 겹침`);
  }
  return { fails: out, spreadMax };
}

// 퀴즈(팀) 결과까지 — 문제마다 한 봇이 맞힘(첫 정답이 문제를 닫는다) · 맞힌 수가 달라 메달 1 · 2 · 3위가 붙고 동점(같은 순위)도 생긴다
//   계획: 2명 [A] · 4~6명 [A A B] (🥇 🥈) · 7명 이상 [A A A B B C D] (🥇 🥈 🥉 🥉 — 3위 동점)
export async function toResult(ctx, r, { team = false } = {}) {
  const { sleep } = ctx;
  const nb = r.bots.length; // 방장 봇(M)도 맞힐 수 있다(4명 방 = 봇 3 → 🥇 🥈)
  const plan = nb >= 6 ? [0, 0, 0, 1, 1, 2, 3] : nb >= 3 ? [0, 0, 1] : [0];
  r.M.emit('lobby.updateSettings', { mode: 'quiz', minigameOnly: false, minigames: false, questionCount: 10, ...(team ? { teamMode: true } : {}) });
  await sleep(500);
  r.M.emit('game.start', {});
  let prev = '';
  for (let qi = 0; qi < plan.length; qi += 1) {
    if (!(await r.P.waitFor(`(() => { const t = document.querySelector('.question-card .q-text'); return !!t && (t.dataset.text ?? '') !== ${JSON.stringify(prev)} && !document.querySelector('.q-foot .next-dots'); })()`, 30000))) throw new Error(`문제 ${qi + 1} 안 열림`);
    await sleep(500);
    const text = await r.P.evaluate("document.querySelector('.q-text')?.dataset.text ?? ''");
    prev = text;
    const ans = await ctx.withPg(async (c) => (await c.query(`SELECT qa.answer_text FROM question_answers qa JOIN questions q ON q.id = qa.question_id WHERE q.question_text = $1 ORDER BY qa.is_primary DESC, qa.id LIMIT 1`, [text])).rows[0]?.answer_text ?? '');
    const b = r.bots[r.bots.length - 1 - plan[qi]];
    b.emit('chat.send', { text: ans, epoch: b.epoch ?? r.M.epoch ?? null });
    await r.P.waitFor("document.querySelector('.q-foot .next-dots') !== null", 9000);
    await sleep(400);
  }
  r.M.emit('host.forceEnd', {});
  if (!(await r.P.waitFor("document.querySelector('.result-card .ranking') !== null", 10000))) throw new Error('결과 안 옴');
  await sleep(1000);
}

async function partA(ctx, parts) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  mkdirSync(sdir(ROOT), { recursive: true });
  mkdirSync(tdir(ROOT), { recursive: true });
  const rows = ['| 엔진 | 장면 | 인원 | 크기 | 테마 | 열 수 | 메달 줄(보임/요소) | 메달 → 글 · 글 왼쪽 끝(줄마다) | 프사 왼쪽 끝 | n위 글 세로선 차이 | 화면 스크롤 | 정렬(A1 · A2 · A8) | 판정 |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|'];
  const raw = [];
  let n = 0, fail = 0;
  const themes = listOr('R154_THEMES', ['pastel', 'night', 'office']);
  const ns = listOr('R154_N', ['2', '4', '7', '10']).map(Number);
  const scenes = [];
  if (parts.includes('a')) for (const nn of ns) scenes.push({ sc: 'quiz', nn, phone: true, tab: nn >= 4, pc: true });
  if (parts.includes('team')) scenes.push({ sc: 'team', nn: 10, phone: true, tab: true, pc: true });
  if (parts.includes('king')) scenes.push({ sc: 'king', nn: 10, phone: true, tab: true, pc: true }, { sc: 'king', nn: 6, phone: true, tab: false, pc: false });
  const measure = async (P, eng, s, size, shotIt) => {
    for (const th of themes) {
      await P.evaluate(THEME_JS(th));
      await sleep(300);
      const d = JSON.parse(await P.evaluate(RANKX_JS));
      const a = JSON.parse(await P.evaluate(ALIGN_JS(ALIGN_SPEC)));
      n += 1;
      if (d.none) { fail += 1; rows.push(`| ${eng} | ${s.sc} | ${s.nn} | ${size} | ${th} | | | | | | | | 미측정(순위표 없음) |`); continue; }
      const j = judgeA(d);
      const af = a.fails.filter((f) => f.k !== 'A0');
      const cols = new Set(d.rows.map((r) => Math.round(r.li?.l ?? 0))).size;
      const bad = [...j.fails, ...(d.pageV > 1 || d.pageH > 1 ? ['화면 스크롤'] : []), ...(af.length ? [`정렬 ${af.length}`] : [])];
      if (bad.length) fail += 1;
      const medV = d.rows.filter((r) => r.medal).length, medE = d.rows.filter((r) => r.medalEl && r.medalTxt).length;
      const seq = d.rows.slice(0, 5).map((r) => `${r.medal ? r.medalTxt : '·'}${r.txt ? r.txt.text + '@' + r.txt.l : '?'}`).join(' ');
      const avs = [...new Set(d.rows.map((r) => r.av?.l))].join('/');
      rows.push(`| ${eng} | ${s.sc} | ${s.nn} | ${size} | ${th} | ${cols} | ${medV}/${medE} | ${seq}${d.rows.length > 5 ? ' …' : ''} | ${avs} | ${j.spreadMax.toFixed(1)} | ${d.pageV > 1 ? '세로★' + d.pageV : '0'}/${d.pageH > 1 ? '가로★' + d.pageH : '0'} | ${af.length ? af.slice(0, 3).map((f) => `${f.k} ${f.what} ${f.d}`).join(' · ').replace(/\|/g, '/') : `0(${a.n})`} | ${bad.length ? '✗ ' + bad.slice(0, 4).join(' · ') : '통과'} |`);
      raw.push({ eng, sc: s.sc, nn: s.nn, size, th, d });
      if (shotIt && th === 'pastel') { await P.evaluate(HIDE_TOAST); await shot(P, sdir(ROOT), `a-${s.sc}${s.nn}-${eng}-${size}`); }
    }
    await P.evaluate(THEME_JS('pastel'));
  };
  let k = 0;
  for (const eng of engines()) for (const s of scenes) for (const form of ['phone', 'tab', 'pc']) {
    if (!s[form]) continue;
    k += 1;
    const tag = `x${k % 10}${s.sc[0]}`;
    let r = null;
    try {
      const nicks = Array.from({ length: s.nn - 1 }, (_, i) => nickOf('ko10', '', i));
      r = await rig(ctx, { kind: s.sc === 'king' ? 'draw' : 'quiz', n: s.nn, engine: eng, env: form === 'pc' ? 'pc' : form === 'tab' ? 'ipadmini-p' : 'm360s', tag, chat: 0, nicks, pNick: nickOf('ko10', '', 99) });
      if (s.sc === 'king') await toKingResult(ctx, r);
      else await toResult(ctx, r, { team: s.sc === 'team' });
      if (form === 'pc') await measure(r.P, eng, s, 'pc', true);
      else if (form === 'tab') {
        await measure(r.P, eng, s, 'ipadmini-p', s.nn === 10);
        await rotate(r.P);
        await sleep(700);
        await measure(r.P, eng, s, 'ipadmini-l', s.nn === 10);
      } else for (const ph of PHONES) {
        await resize(r.P, ph.w, ph.h);
        await sleep(700);
        await measure(r.P, eng, s, ph.n, ph.n === 'm360s' || (ph.n === 'm390' && s.nn === 10) || (ph.n === 'fold-c' && s.nn >= 7));
      }
    } catch (e) { n += 1; fail += 1; rows.push(`| ${eng} | ${s.sc} | ${s.nn} | ${form} | — | | | 오류 ${String(e.message).split('\n')[0].slice(0, 90).replace(/\|/g, '/')} | | | | | 미측정 |`); }
    finally { await r?.close().catch(() => {}); }
  }
  rows.unshift(`R154 A 결과 순위 줄 "n위" 글 세로선(${T}) — 칸 ${n} · 걸림 ${fail} · 사진 ${path.relative(ROOT, sdir(ROOT))}/a-*`, '', '메달 → 글: 줄마다 [메달 또는 · ][n위]@[글 왼쪽 끝 x] (앞 5줄) · 프사 왼쪽 끝: 줄마다 값(같으면 하나)', '');
  writeTable(tdir(ROOT), `${T}-a${SUF()}.md`, rows);
  writeFileSync(path.join(tdir(ROOT), `${T}-a${SUF()}.json`), JSON.stringify(raw));
  console.log(`[r154 a] ${T}${SUF()} 칸 ${n} 걸림 ${fail}`);
}

// ── B: 칸 안 스크롤 칸 훑기 · 흐림 ─────────────────────────────────────────────
//   방 안에서 overflow-y auto/scroll 이고 실제로 넘치는(scrollHeight > clientHeight + 1) 보이는 칸 전부
const SCROLLERS_JS = `JSON.stringify((() => {
  const out = [];
  const room = document.querySelector('.room') || document.body;
  for (const el of room.querySelectorAll('*')) {
    const cs = getComputedStyle(el);
    if (!(cs.overflowY === 'auto' || cs.overflowY === 'scroll')) continue;
    const b = el.getBoundingClientRect();
    if (b.width < 2 || b.height < 2) continue;
    const name = el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\\s+/).slice(0, 2).join('.') : '');
    out.push({ name, scroll: el.scrollHeight - el.clientHeight, top: el.dataset.fadeTop === '1', bot: el.dataset.fadeBottom === '1' });
  }
  return out;
})())`;

export const FADE_JS = (act, which = 'target') => `JSON.stringify((() => {
  const isPc = !!document.querySelector('.ui-pc') || document.documentElement.classList.contains('ui-pc');
  const el = ${JSON.stringify(which)} === 'fb' ? document.querySelector('.result-card .fb-list') : isPc ? document.querySelector('.result-card > .ranking') : document.querySelector('.result-card');
  if (!el) return { none: true };
  const act = ${JSON.stringify(act)};
  if (act === 'bottom') { el.scrollTop = el.scrollHeight; el.dispatchEvent(new Event('scroll')); }
  if (act === 'top') { el.scrollTop = 0; el.dispatchEvent(new Event('scroll')); }
  return 'ok';
})())`;
export const FADEM_JS = (which = 'target') => `JSON.stringify((() => {
  const isPc = !!document.querySelector('.ui-pc') || document.documentElement.classList.contains('ui-pc');
  const el = ${JSON.stringify(which)} === 'fb' ? document.querySelector('.result-card .fb-list') : isPc ? document.querySelector('.result-card > .ranking') : document.querySelector('.result-card');
  if (!el) return { none: true };
  const cs = getComputedStyle(el);
  const scrolls = (cs.overflowY === 'auto' || cs.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 1;
  // 그려진 흐림: 가상 요소(::before/::after visibility visible · 높이 > 0 · 그라데이션) 또는 mask(그라데이션)
  const pe = (w) => { const s = getComputedStyle(el, w); const h = parseFloat(s.height) || 0; return s.content !== 'none' && s.visibility === 'visible' && s.display !== 'none' && h > 0 && /gradient/.test(s.backgroundImage) ? +h.toFixed(1) : 0; };
  const mask = (cs.maskImage || cs.webkitMaskImage || '');
  const mTop = /gradient/.test(mask) && el.dataset.fadeTop === '1';
  const mBot = /gradient/.test(mask) && el.dataset.fadeBottom === '1';
  const drawnTop = pe('::before') || (mTop ? 1 : 0);
  const drawnBot = pe('::after') || (mBot ? 1 : 0);
  const b = el.getBoundingClientRect();
  const vt = b.top + el.clientTop, vb = vt + el.clientHeight;
  const items = [...el.querySelectorAll(${JSON.stringify(which)} === 'fb' || isPc ? ':scope > li' : '.ranking > li, .draw-king-line, .next-row')];
  const lastEl = items[items.length - 1];
  const last = lastEl ? lastEl.getBoundingClientRect() : null;
  const rows = [...el.querySelectorAll(${JSON.stringify(which)} === 'fb' || isPc ? ':scope > li' : '.ranking > li')].map((li) => { const r = li.getBoundingClientRect(); return [+(r.left - b.left).toFixed(1), +(r.top - b.top + el.scrollTop).toFixed(1), +r.width.toFixed(1), +r.height.toFixed(1)]; });
  return {
    pc: isPc, name: el.tagName.toLowerCase() + '.' + el.className.split(' ')[0], scroll: el.scrollHeight - el.clientHeight, scrolls, st: Math.round(el.scrollTop), atEnd: el.scrollTop + el.clientHeight >= el.scrollHeight - 1,
    top: el.dataset.fadeTop === '1', bot: el.dataset.fadeBottom === '1', drawnTop, drawnBot, mask: mask.slice(0, 40),
    lastVisible: last ? last.top >= vt - 0.5 && last.bottom <= vb + 0.5 : null, lastBottomGap: last ? +(vb - last.bottom).toFixed(1) : null,
    box: [+b.left.toFixed(1), +b.top.toFixed(1), +b.width.toFixed(1), +b.height.toFixed(1)], rows,
    pageV: document.scrollingElement.scrollHeight - innerHeight, pageH: document.scrollingElement.scrollWidth - innerWidth,
  };
})())`;

async function partB(ctx) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  mkdirSync(sdir(ROOT), { recursive: true });
  mkdirSync(tdir(ROOT), { recursive: true });
  const rows = ['| 엔진 | 장면 | 크기 | 테마 | 대상 칸 | 칸 안 스크롤 | 처음: 아래 흐림(표시/그림) · 위 | 끝까지 민 뒤: 아래 · 위 · 마지막 줄 온전 | 맨 위로: 위 흐림 | 화면 스크롤 | 판정 |', '|---|---|---|---|---|---|---|---|---|---|---|'];
  const scanRows = ['| 엔진 | 장면 | 크기 | 칸 안 스크롤이 생긴 칸(넘침 px · 흐림 표시 위/아래) |', '|---|---|---|---|'];
  const raw = [];
  let n = 0, fail = 0;
  const themes = listOr('R154_THEMES', ['pastel', 'night', 'office']);
  const sizes = listOr('R154_BSIZES', ['m360s', 'm360', 'pc']);
  const scenes = listOr('R154_BSCENES', ['quiz10', 'team10', 'king10', 'quiz4']).map((x) => ({ sc: x.replace(/\d+$/, ''), nn: Number(x.match(/\d+$/)[0]) }));
  const scan = async (P, eng, label, size) => {
    const sc = JSON.parse(await P.evaluate(SCROLLERS_JS));
    scanRows.push(`| ${eng} | ${label} | ${size} | ${sc.length ? sc.map((x) => `${x.name} ${x.scroll > 1 ? x.scroll : 0}${x.scroll > 1 ? ` (${x.top ? '위○' : '위×'}${x.bot ? '아래○' : '아래×'})` : ''}`).join(' · ').replace(/\|/g, '/') : '없음'} |`);
  };
  const measure = async (P, eng, s0, size) => {
    // 칸 훑기(파스텔) — 기본 상태 + "이번 판 문제" 펼침 상태(펼침은 대상 칸 흐림도 파스텔로 한 번 더 잼 · 잰 뒤 접어 되돌림 — 펼침 상태는 저장된다)
    await scan(P, eng, `${s0.sc}${s0.nn}`, size);
    const fb = await P.evaluate("(() => { const h = document.querySelector('.result-card .fb-result-head'); if (!h) return 'none'; return h.getAttribute('aria-expanded'); })()");
    const passes = [{ s: s0, themes }];
    if (fb !== 'none') passes.push({ s: { ...s0, sc: `${s0.sc}`, fb: true }, themes: ['pastel'] });
    for (const { s, themes: ths } of passes) {
    if (s.fb) {
      if (fb !== 'true') await P.evaluate("document.querySelector('.result-card .fb-result-head')?.click()");
      await sleep(900);
      await scan(P, eng, `${s.sc}${s.nn}+펼침`, size);
    }
    for (const th of ths) for (const W of s.fb ? ['target', 'fb'] : ['target']) {
      await P.evaluate(THEME_JS(th));
      await sleep(350);
      await P.evaluate(FADE_JS('top', W));
      await sleep(250);
      const a = JSON.parse(await P.evaluate(FADEM_JS(W)));
      n += 1;
      if (a.none) { fail += 1; rows.push(`| ${eng} | ${s.sc}${s.nn}${s.fb ? '+펼침' : ''} | ${size} | ${th} | ${W === 'fb' ? 'fb-list 없음' : '없음'} | | | | | | 미측정 |`); continue; }
      if (th === 'pastel' && W === 'target') { await P.evaluate(HIDE_TOAST); await shot(P, sdir(ROOT), `b-${s.sc}${s.nn}${s.fb ? 'fb' : ''}-${eng}-${size}`); }
      let e = null, t = null;
      const bad = [];
      if (a.scrolls) {
        if (!a.bot || !a.drawnBot) bad.push('처음 아래 흐림 없음');
        if (a.top || a.drawnTop) bad.push('처음 위 흐림 있음');
        await P.evaluate(FADE_JS('bottom', W));
        await sleep(300);
        e = JSON.parse(await P.evaluate(FADEM_JS(W)));
        if (e.bot || e.drawnBot) bad.push('끝에서 아래 흐림 남음');
        if (!e.top || !e.drawnTop) bad.push('끝에서 위 흐림 없음');
        if (!e.lastVisible) bad.push(`마지막 줄 잘림 ${e.lastBottomGap}`);
        if (th === 'pastel') { await P.evaluate(HIDE_TOAST); await shot(P, sdir(ROOT), `b-${s.sc}${s.nn}${s.fb ? 'fb' : ''}${W === 'fb' ? '-list' : ''}-${eng}-${size}-end`); }
        await P.evaluate(FADE_JS('top', W));
        await sleep(300);
        t = JSON.parse(await P.evaluate(FADEM_JS(W)));
        if (t.top || t.drawnTop) bad.push('맨 위로 되돌려도 위 흐림');
      } else if (a.bot || a.top || a.drawnBot || a.drawnTop) bad.push('스크롤 없는데 흐림');
      if (a.pageV > 1 || a.pageH > 1) bad.push('화면 스크롤');
      if (bad.length) fail += 1;
      rows.push(`| ${eng} | ${s.sc}${s.nn}${s.fb ? '+펼침' : ''} | ${size} | ${th} | ${a.name} | ${a.scrolls ? a.scroll : 0} | ${a.bot ? '○' : '×'}/${a.drawnBot || 0} · ${a.top ? '○' : '×'} | ${e ? `${e.bot ? '○' : '×'} · ${e.top ? '○' : '×'}/${e.drawnTop || 0} · ${e.lastVisible ? '○' : '✗'}(${e.lastBottomGap})` : '—'} | ${t ? (t.top ? '○✗' : '×') : '—'} | ${a.pageV > 1 ? '세로★' + a.pageV : '0'}/${a.pageH > 1 ? '가로★' + a.pageH : '0'} | ${bad.length ? '✗ ' + bad.join(' · ') : '통과'} |`);
      raw.push({ eng, sc: s.sc + (s.fb ? '+펼침' : '') + (W === 'fb' ? ':목록' : ''), nn: s.nn, size, th, a, e, t });
    }
    if (s.fb && fb !== 'true') { await P.evaluate("document.querySelector('.result-card .fb-result-head')?.click()"); await sleep(600); }
    }
    await P.evaluate(THEME_JS('pastel'));
  };
  let k = 0;
  for (const eng of engines()) for (const s of scenes) {
    const forms = [...new Set(sizes.map((z) => (z === 'pc' ? 'pc' : 'phone')))];
    for (const form of forms) {
      k += 1;
      const tag = `y${k % 10}${s.sc[0]}`;
      let r = null;
      try {
        const nicks = Array.from({ length: s.nn - 1 }, (_, i) => nickOf('ko10', '', i));
        r = await rig(ctx, { kind: s.sc === 'king' ? 'draw' : 'quiz', n: s.nn, engine: eng, env: form === 'pc' ? 'pc' : 'm360s', tag, chat: 0, nicks, pNick: nickOf('ko10', '', 99) });
        if (s.sc === 'king') await toKingResult(ctx, r);
        else await toResult(ctx, r, { team: s.sc === 'team' });
        if (form === 'pc') await measure(r.P, eng, s, 'pc');
        else for (const z of sizes.filter((x) => x !== 'pc')) {
          const ph = PHONES.find((p) => p.n === z);
          await resize(r.P, ph.w, ph.h);
          await sleep(800);
          await measure(r.P, eng, s, z);
        }
      } catch (e) { n += 1; fail += 1; rows.push(`| ${eng} | ${s.sc}${s.nn} | ${form} | — | | | 오류 ${String(e.message).split('\n')[0].slice(0, 90).replace(/\|/g, '/')} | | | | 미측정 |`); }
      finally { await r?.close().catch(() => {}); }
    }
  }
  rows.unshift(`R154 B 칸 안 스크롤 "더 있다" 흐림(${T}) — 칸 ${n} · 걸림 ${fail} · 사진 ${path.relative(ROOT, sdir(ROOT))}/b-*`, '', '대상 칸: 휴대폰 = 결과 카드(카드 안 스크롤) · PC = 결과 카드 안 순위표 · 흐림 = 표시(data-fade-*) / 그린 높이 px', '');
  writeTable(tdir(ROOT), `${T}-b${SUF()}.md`, [...rows, '', '## 방 안 칸 훑기(overflow-y auto/scroll 인 보이는 칸 · 넘침 px · 흐림 표시)', '', ...scanRows]);
  writeFileSync(path.join(tdir(ROOT), `${T}-b${SUF()}.json`), JSON.stringify(raw));
  console.log(`[r154 b] ${T}${SUF()} 칸 ${n} 걸림 ${fail}`);
}

export async function r154Flow(ctx, part) {
  const parts = part.split(',');
  if (parts.some((p) => ['a', 'team', 'king'].includes(p))) await partA(ctx, parts);
  if (parts.includes('b')) await partB(ctx);
}
