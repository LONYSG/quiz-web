// =============================================================================
// ★★★ R153 A — 결과 순위 줄: 작은 폰 · 10명에서 이름이 세 줄로 꺾임
//   `ui-check --r153=a[,team,king]` · R153_TAG=before|after · R143_ENGINE=chromium|webkit|both · R153_N=2,4,10 · R153_NICK=ko10,en12,short
//   고치기 전 빌드 = CLIENT_DIST=tmp/r153/dist-before · 표 tmp/r153/<tag>-a.md(+ -a.json) · 사진 docs/design/r153/look/<tag>/a-*
//   잰 것(줄마다): 순위 · 프사 · 이름 · 점수 칸 폭 · 이름 줄 수(글 줄 윗변을 묶어 셈) · 이름 글자 크기(FitText 줄임) · data-wrap · 이름 잘림
//     + 순위표 열 수 · 방 맞춤 단계(fit-snug · squeeze · fit-card) · 카드 안 스크롤 · 화면 스크롤(세로 · 가로)
//     + 정렬 게이트(ALIGN_JS — A1 줄 안 세로 가운데 · A2 열마다 순위 · 프사 · 이름 왼쪽 / 점수 오른쪽 · A8 이름 잘림)
//   크기: 휴대폰 = 아이폰 SE 360×600 · 갤럭시 S25 360×640 · 폴드 접은 344×882 · 아이폰 390×844(한 페이지에서 크기만 바꿈) · PC 1280×720(따로)
//   세 테마(파스텔 · 밤 · 사무실) — 줄 수는 테마와 무관해야 함(같이 셈)
// =============================================================================
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { randomInt } from 'node:crypto';
import { shot, writeTable, resize } from './ui-check-pw.mjs';
import { rig, engines } from './ui-check-r143.mjs';
import { ALIGN_JS } from './ui-check-align.mjs';

export const TAG = () => process.env.R153_TAG ?? 'after';
const tdir = (ROOT) => path.join(ROOT, 'tmp', 'r153');
const sdir = (ROOT) => path.join(ROOT, 'docs', 'design', 'r153', 'look', TAG());
const listOr = (k, def) => (process.env[k] ? process.env[k].split(',') : def);
const THEME_JS = (th) => `(() => { try { localStorage.setItem('qw.theme.v1', '${th}'); } catch {} document.documentElement.dataset.theme = '${th}'; window.dispatchEvent(new CustomEvent('qw:theme', { detail: '${th}' })); return document.documentElement.dataset.theme; })()`;
const PHONES = [
  { n: 'm360s', w: 360, h: 600, label: '아이폰 SE 360×600' },
  { n: 'm360', w: 360, h: 640, label: '갤럭시 S25 360×640' },
  { n: 'fold-c', w: 344, h: 882, label: '폴드 접은 344×882' },
  { n: 'm390', w: 390, h: 844, label: '아이폰 390×844' },
];

// 닉네임 — 서비스 전체 유일이라 씨앗(stamp)으로 글자를 바꾼다 · 한글 10자(10칸) · 영문 12자(9.6칸) · 짧은 이름(2~3자)
// ★ R153 A 덧 — 그림왕 줄의 "뽑힌 그림 낱말"은 판마다 길이가 다르다(캐치 낱말 6,128: 2~5자 98% · 속담은 20자까지).
//   끝 점검에서 5자 낱말이 이름 칸을 92px 로 줄여 10자 이름이 두 줄 → 낱말을 바꿔 넣어 다시 잰다(DOM 바꿔 넣기 · 잰 뒤 되돌림)
//   바꿔 넣은 뒤 FitText 를 다시 재게 한다(qw:theme — 실제로는 결과가 그 낱말로 처음 그려질 때 잼 · 바꿔 넣기는 자리 폭이 안 바뀌어 스스로 다시 안 잼)
const KW_SWAP = [['5자', '크리스마스'], ['9자', '미끄럼틀타는아이들'], ['20자', '낮말은 새가 듣고 밤말은 쥐가 듣는다']];
const KW_JS = (kw) => `(() => { const el = document.querySelector('.result-card .draw-king-kw'); if (!el) return 'none'; if (el.dataset.orig == null) el.dataset.orig = el.textContent; el.textContent = ${JSON.stringify(kw)} ?? el.dataset.orig; window.dispatchEvent(new CustomEvent('qw:theme')); return 'ok'; })()`;
const KWM_JS = `JSON.stringify((() => { const ln = document.querySelector('.result-card .draw-king-line'); const card = document.querySelector('.result-card'); if (!ln) return null; const b = (e) => e && e.getBoundingClientRect(); const L = b(ln), C = b(card), pic = b(ln.querySelector('.draw-king-pic')), kw = b(ln.querySelector('.draw-king-kw')), nk = b(ln.querySelector('.nick')); const ne = ln.querySelector('.nick'); return { cut: ne.scrollWidth > ne.clientWidth + 0.5, fs: parseFloat(getComputedStyle(ne).fontSize), over: ln.scrollWidth - ln.clientWidth, picR: +(pic.right - L.right).toFixed(1), out: +(L.right - C.right).toFixed(1), nickW: +nk.width.toFixed(1), lineH: +L.height.toFixed(1), kwW: +kw.width.toFixed(1), kwH: +kw.height.toFixed(1) }; })())`;
const SYL = '가나다라마바사아자차카타파하강남동서북산해달별빛솔숲길봄여름갈겨울새꽃잎물불돌흙';
const EN = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const pick = (set, len) => Array.from({ length: len }, () => set[randomInt(set.length)]).join('');
// seed · i 는 쓰지 않는다(무작위 — 겹칠 확률 무시할 만함 · 짧은 이름만 i 로 2자/3자)
export function nickOf(kind, seed, i) {
  if (kind === 'ko10') return pick(SYL, 10);
  if (kind === 'short') return Array.from({ length: i % 2 ? 3 : 2 }, () => String.fromCharCode(0xac00 + randomInt(11172))).join('');
  if (kind === 'en12') return pick(EN, 12);
  return pick(SYL, i % 2 ? 3 : 2);
}

// 결과 순위표 재기
export const RES_JS = `JSON.stringify((() => {
  const card = document.querySelector('.result-card');
  const ol = card && card.querySelector('.ranking');
  if (!ol) return { none: true };
  const R = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return b.width ? { l: +b.left.toFixed(1), r: +b.right.toFixed(1), t: +b.top.toFixed(1), b: +b.bottom.toFixed(1), w: +b.width.toFixed(1), h: +b.height.toFixed(1) } : null; };
  const lines = (el) => {
    if (!el) return 0;
    const rg = document.createRange(); rg.selectNodeContents(el);
    const rs = [...rg.getClientRects()].filter((x) => x.width > 0.5 && x.height > 0.5).sort((a, b) => a.top - b.top);
    let n = 0, last = -1e9;
    for (const x of rs) { if (x.top > last + x.height * 0.5) { n += 1; last = x.top; } }
    return n;
  };
  const rows = [...ol.querySelectorAll(':scope > li')].map((li) => {
    const nick = li.querySelector('.nick');
    const cs = nick ? getComputedStyle(nick) : null;
    return {
      cls: li.className, li: R(li), rank: R(li.querySelector('.rank')), av: R(li.querySelector('.avatar, .av')), nick: R(nick), score: R(li.querySelector('.score')),
      team: R(li.querySelector('.team-tag')), off: R(li.querySelector('.badge.off')),
      text: nick ? nick.textContent : '', lines: lines(nick), fs: cs ? parseFloat(cs.fontSize) : 0, wrap: nick ? nick.dataset.wrap : null, fit: nick ? nick.dataset.fit : null,
      cut: nick ? nick.scrollWidth > nick.clientWidth + 0.5 : false, ell: cs ? cs.textOverflow : '', ws: cs ? cs.whiteSpace : '',
    };
  });
  const cols = [...new Set(rows.map((r) => Math.round(r.li ? r.li.l : 0)))].length;
  const room = document.querySelector('.room');
  const se = document.scrollingElement;
  const champ = card.querySelector('.champion-name');
  const king = card.querySelector('.draw-king-line');
  const kn = king && king.querySelector('.nick');
  return {
    ui: document.documentElement.className.match(/ui-(pc|mobile)/)?.[0] ?? (document.querySelector('.ui-mobile') ? 'ui-mobile' : (document.querySelector('.ui-pc') ? 'ui-pc' : '')),
    rows, cols, olCls: ol.className, n: rows.length,
    fit: room ? ['fit-snug', 'squeeze', 'squeeze2', 'fit-card'].filter((c) => room.classList.contains(c)).join(' ') : '',
    card: R(card), cardScroll: card.scrollHeight - card.clientHeight, cardOy: getComputedStyle(card).overflowY,
    ol: R(ol), olScroll: ol.scrollHeight - ol.clientHeight,
    pageV: se.scrollHeight - innerHeight, pageH: se.scrollWidth - innerWidth,
    champLines: champ ? lines(champ) : null, kingLines: kn ? lines(kn) : null, kingCut: kn ? kn.scrollWidth > kn.clientWidth + 0.5 : null, king: king ? { av: R(king.querySelector('.avatar, .av')), nick: R(kn), pic: R(king.querySelector('.draw-king-pic')), label: R(king.querySelector('.draw-king-label')) } : null,
  };
})())`;

export const ALIGN_SPEC = {
  root: '.result-card',
  checks: [
    { k: 'A1', row: '.ranking li', items: '.rank, .avatar, .nick, .score' },
    { k: 'A2', rows: '.ranking li, .draw-king-line', col: '.rank, .draw-king-label', edge: 'left', name: '순위', sameLeft: true },
    { k: 'A2', rows: '.ranking li, .draw-king-line', col: '.avatar', edge: 'left', name: '프사', sameLeft: true },
    { k: 'A2', rows: '.ranking li, .draw-king-line', col: '.nick', edge: 'left', name: '닉네임', sameLeft: true },
    { k: 'A2', rows: '.ranking li, .draw-king-line', col: '.score, .draw-king-pic', edge: 'right', name: '오른쪽 끝', sameRight: true },
    { k: 'A8', els: '.ranking .nick' },
  ],
};

// 열마다(두 칸 표면 오른쪽 열도) 세로선 — ALIGN_JS 의 sameLeft 는 첫 열만 봄
function colAlign(d) {
  const out = [];
  const byCol = new Map();
  for (const r of d.rows) { const k = Math.round(r.li?.l ?? 0); if (!byCol.has(k)) byCol.set(k, []); byCol.get(k).push(r); }
  for (const [k, rs] of byCol) {
    if (rs.length < 2) continue;
    for (const [f, edge, nm] of [['rank', 'l', '순위'], ['av', 'l', '프사'], ['nick', 'l', '이름'], ['score', 'r', '점수']]) {
      const v = rs.map((r) => r[f]?.[edge]).filter((x) => x != null);
      if (v.length < 2) continue;
      const dd = Math.max(...v) - Math.min(...v);
      if (dd > 1) out.push(`열${k} ${nm} ${dd.toFixed(1)}`);
    }
  }
  return out;
}

async function toResult(ctx, r, { team = false } = {}) {
  const { sleep } = ctx;
  r.M.emit('lobby.updateSettings', { mode: 'quiz', minigameOnly: false, minigames: false, questionCount: 5, ...(team ? { teamMode: true } : {}) });
  await sleep(500);
  r.M.emit('game.start', {});
  if (!(await r.P.waitFor("document.querySelector('.question-card .q-text') !== null", 25000))) throw new Error('문제 안 열림');
  await sleep(600);
  const text = await r.P.evaluate("document.querySelector('.q-text')?.dataset.text ?? ''");
  const ans = await ctx.withPg(async (c) => (await c.query(`SELECT qa.answer_text FROM question_answers qa JOIN questions q ON q.id = qa.question_id WHERE q.question_text = $1 ORDER BY qa.is_primary DESC, qa.id LIMIT 1`, [text])).rows[0]?.answer_text ?? '');
  // 마지막 봇이 맞힘 → 점수 > 0(우승 띠가 있는 결과 — R140 E-1 이 가장 긴 상태)
  const b = r.bots[r.bots.length - 1];
  b.emit('chat.send', { text: ans, epoch: b.epoch ?? r.M.epoch ?? null });
  await r.P.waitFor("document.querySelector('.q-foot .next-dots') !== null", 9000);
  await sleep(400);
  r.M.emit('host.forceEnd', {});
  if (!(await r.P.waitFor("document.querySelector('.result-card .ranking') !== null", 10000))) throw new Error('결과 안 옴');
  await sleep(1000);
}

export async function toKingResult(ctx, r) {
  const { sleep } = ctx;
  const { M, bots, P } = r;
  M.emit('lobby.updateSettings', { questionCount: 5, mode: 'draw', minigameRounds: 10 });
  await sleep(400);
  M.emit('game.start', {});
  if (!(await P.waitFor("document.querySelector('.draw-card') !== null", 20000))) throw new Error('캐치 안 열림');
  for (let k = 0; k < 14; k += 1) {
    await sleep(500);
    const v = M.dv;
    if (v?.phase === 'king') break;
    if (v?.phase === 'draw') {
      const d = bots.find((b) => b.snap?.me?.accountId === v.drawer);
      if (d) d.emit('draw.stroke', { id: `k${k}`, color: '#3355ff', width: 8, pts: [100, 900, 500, 100, 900, 900, 100, 900] });
      await sleep(300);
      const g = bots.find((b) => b.snap?.me?.accountId !== v.drawer);
      if (g && k % 2 === 0) g.emit('chat.send', { text: v.keyword ?? '', epoch: null });
    }
    await sleep(300);
    if (M.dv?.phase === 'king') break;
    M.emit('draw.testStep', {});
    await sleep(700);
    if (M.dv?.phase === 'king') break;
    M.emit('draw.testStep', {});
  }
  if (await P.waitFor("document.querySelector('[data-draw-phase=\"king\"]') !== null", 15000).catch(() => false)) {
    await sleep(400);
    const gal = M.dv?.king?.drawings ?? M.dv?.king?.thumbs ?? [];
    for (const b of bots) { const me = b.snap?.me?.accountId; const pick = gal.find((t) => t.drawer !== me); b.emit('draw.kingVote', { no: pick?.no ?? null }); }
    await P.evaluate("document.querySelector('[data-king-skip]')?.click()");
  }
  if (!(await P.waitFor("document.querySelector('.result-card .ranking') !== null", 25000))) throw new Error('캐치 결과 안 옴');
  await sleep(1000);
}

async function partA(ctx, parts) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  mkdirSync(sdir(ROOT), { recursive: true });
  mkdirSync(tdir(ROOT), { recursive: true });
  const rows = ['| 엔진 | 장면 | 인원 | 이름 | 크기 | 테마 | 열 | 맞춤 단계 | 줄 높이 | 순위 · 프사 · 이름 · 점수 폭(가장 좁은 이름 줄) | 이름 줄 수(최대) | 이름 글자 px(최소) | 이름 잘림 | 우승 띠 줄 | 카드 안 스크롤 | 화면 스크롤 | 정렬(A1 · A2 · A8 · 열마다) | 판정 |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|'];
  const raw = [];
  let n = 0, fail = 0, kn = 0, kf = 0;
  const kwRows = ['| 엔진 | 인원 | 크기 | 테마 | 낱말 | 그림왕 이름 줄 | 이름 칸 폭 | 낱말 칸(폭×높이) | 줄 높이 | 정렬 | 판정 |', '|---|---|---|---|---|---|---|---|---|---|---|'];
  const themes = listOr('R153_THEMES', ['pastel', 'night', 'office']);
  const ns = listOr('R153_N', ['2', '4', '10']).map(Number);
  const nickKinds = listOr('R153_NICK', ['ko10', 'en12', 'short']);
  const scenes = [];
  if (parts.includes('a')) for (const nn of ns) for (const nk of nickKinds) scenes.push({ sc: 'quiz', nn, nk, phone: true, pc: nk === 'ko10' });
  if (parts.includes('team')) scenes.push({ sc: 'team', nn: 10, nk: 'ko10', phone: true, pc: true }, { sc: 'team', nn: 4, nk: 'ko10', phone: true, pc: false });
  if (parts.includes('king')) scenes.push({ sc: 'king', nn: 10, nk: 'ko10', phone: true, pc: true }, { sc: 'king', nn: 6, nk: 'ko10', phone: true, pc: false });
  const measure = async (P, eng, s, size, shotIt) => {
    for (const th of themes) {
      await P.evaluate(THEME_JS(th));
      await sleep(300);
      const d = JSON.parse(await P.evaluate(RES_JS));
      const a = JSON.parse(await P.evaluate(ALIGN_JS(ALIGN_SPEC)));
      n += 1;
      if (d.none) { fail += 1; rows.push(`| ${eng} | ${s.sc} | ${s.nn} | ${s.nk} | ${size} | ${th} | — | | | | | | | | | | | 미측정(순위표 없음) |`); continue; }
      const maxL = Math.max(...d.rows.map((r) => r.lines));
      const minFs = Math.min(...d.rows.map((r) => r.fs));
      const cut = d.rows.filter((r) => r.cut).length;
      const narrow = d.rows.reduce((m, r) => (!m || (r.nick?.w ?? 0) < (m.nick?.w ?? 0) ? r : m), null);
      const rowH = [Math.min(...d.rows.map((r) => r.li?.h ?? 0)), Math.max(...d.rows.map((r) => r.li?.h ?? 0))].map((x) => x.toFixed(0)).join('~');
      const ca = colAlign(d);
      const af = a.fails.filter((f) => f.k !== 'A0');
      const a0 = a.fails.filter((f) => f.k === 'A0');
      const bad = [
        ...(maxL !== 1 ? [`이름 ${maxL}줄`] : []),
        ...(cut ? [`이름 잘림 ${cut}`] : []),
        ...(d.pageV > 1 || d.pageH > 1 ? ['화면 스크롤'] : []),
        ...(af.length ? [`정렬 ${af.length}`] : []),
        ...(ca.length ? [`열 정렬 ${ca.length}`] : []),
        ...(d.kingLines != null && d.kingLines !== 1 ? [`그림왕 이름 ${d.kingLines}줄`] : []),
        ...(d.kingCut ? ['그림왕 이름 잘림'] : []),
      ];
      if (bad.length) fail += 1;
      const w = (x) => (x ? x.w.toFixed(0) : '–');
      rows.push(`| ${eng} | ${s.sc} | ${s.nn} | ${s.nk} | ${size} | ${th} | ${d.cols} | ${d.fit || '0'} | ${rowH} | ${w(narrow?.rank)} · ${w(narrow?.av)} · ${w(narrow?.nick)} · ${w(narrow?.score)} | ${maxL} | ${minFs} | ${cut} | ${d.champLines ?? '–'} | ${d.cardScroll > 1 ? d.cardScroll + '(' + d.cardOy + ')' : '0'} | ${d.pageV > 1 ? '세로★' + d.pageV : '0'}/${d.pageH > 1 ? '가로★' + d.pageH : '0'} | ${af.length || ca.length ? [...af.slice(0, 3).map((f) => `${f.k} ${f.what} ${f.d}`), ...ca.slice(0, 3)].join(' · ').replace(/\|/g, '/') : `0(${a.n})`}${a0.length ? ' · A0 ' + a0.length : ''} | ${bad.length ? '✗ ' + bad.join(' · ') : '통과'} |`);
      raw.push({ eng, sc: s.sc, nn: s.nn, nk: s.nk, size, th, d, a: a.fails });
      // 사진에서만 알림 띠를 뺀다(앞 크기의 사무실 테마로 바꿀 때 뜬 "소리를 껐어요" 알림이 남아 순위표를 가림 — 잰 값과 무관)
      if (shotIt && th === 'pastel') { await P.evaluate("document.querySelectorAll('.toast').forEach((t) => (t.style.visibility = 'hidden'))"); await shot(P, sdir(ROOT), `a-${s.sc}${s.nn}-${s.nk}-${eng}-${size}`); }
    }
    // ★ R153 A 덧 — 그림왕 줄: 낱말을 길게 바꿔 넣어 이름 한 줄 · 줄이 카드 밖으로 안 나감 · 오른쪽 끝 맞음
    if (s.sc === 'king') for (const th of themes) {
      await P.evaluate(THEME_JS(th));
      for (const [kl, kw] of KW_SWAP) {
        if ((await P.evaluate(KW_JS(kw))) !== 'ok') { kn += 1; kf += 1; kwRows.push(`| ${eng} | ${s.nn} | ${size} | ${th} | ${kl} | | | | | | 미측정(그림왕 줄 없음) |`); continue; }
        await sleep(350);
        const d = JSON.parse(await P.evaluate(RES_JS));
        const m = JSON.parse(await P.evaluate(KWM_JS));
        const a = JSON.parse(await P.evaluate(ALIGN_JS(ALIGN_SPEC)));
        const af = a.fails.filter((f) => f.k !== 'A0');
        kn += 1;
        const bad = [
          ...(d.kingLines !== 1 ? [`그림왕 이름 ${d.kingLines}줄`] : []),
          ...(m.cut ? ['그림왕 이름 잘림'] : []),
          ...(m.over > 1 || m.out > 0.5 || m.picR > 0.5 ? [`줄 넘침 ${m.over}/${m.out}/${m.picR}`] : []),
          ...(d.pageV > 1 || d.pageH > 1 ? ['화면 스크롤'] : []),
          ...(af.length ? [`정렬 ${af.length}`] : []),
        ];
        if (bad.length) kf += 1;
        kwRows.push(`| ${eng} | ${s.nn} | ${size} | ${th} | ${kl} | ${d.kingLines} | ${m.nickW}(${m.fs}px) | ${m.kwW}×${m.kwH} | ${m.lineH} | ${af.length ? af.slice(0, 2).map((f) => `${f.k} ${f.what} ${f.d}`).join(' · ').replace(/\|/g, '/') : '0'} | ${bad.length ? '✗ ' + bad.join(' · ') : '통과'} |`);
        if (shotIt && th === 'pastel' && kl !== '9자') await P.evaluate("document.querySelectorAll('.toast').forEach((t) => (t.style.visibility = 'hidden')); document.querySelector('.result-card .draw-king-line')?.scrollIntoView({ block: 'nearest' })").then(() => shot(P, sdir(ROOT), `a-kingkw${kl}-${s.nn}-${eng}-${size}`));
      }
      await P.evaluate(KW_JS(null));
    }
    await P.evaluate(THEME_JS('pastel'));
  };
  let k = 0;
  for (const eng of engines()) for (const s of scenes) for (const form of ['phone', 'pc']) {
    if (!s[form]) continue;
    k += 1;
    const tag = `a${k % 10}${s.sc[0]}`;
    let r = null;
    try {
      const seed = `${tag}${Date.now()}`;
      const nicks = Array.from({ length: s.nn - 1 }, (_, i) => nickOf(s.nk, seed, i));
      r = await rig(ctx, { kind: s.sc === 'king' ? 'draw' : 'quiz', n: s.nn, engine: eng, env: form === 'pc' ? 'pc' : 'm360s', tag, chat: 0, nicks, pNick: nickOf(s.nk, seed, 99) });
      if (s.sc === 'king') await toKingResult(ctx, r);
      else await toResult(ctx, r, { team: s.sc === 'team' });
      if (form === 'pc') await measure(r.P, eng, s, 'pc', true);
      else for (const ph of PHONES) {
        await resize(r.P, ph.w, ph.h);
        await sleep(700);
        await measure(r.P, eng, s, ph.n, ph.n === 'm360s' || ph.n === 'fold-c' || (ph.n === 'm390' && s.nn === 10));
      }
    } catch (e) { n += 1; fail += 1; rows.push(`| ${eng} | ${s.sc} | ${s.nn} | ${s.nk} | ${form} | — | | | | | | | | | | | 오류 ${String(e.message).split('\n')[0].slice(0, 90).replace(/\|/g, '/')} | 미측정 |`); }
    finally { await r?.close().catch(() => {}); }
  }
  rows.unshift(`R153 A 결과 순위 줄(${T}) — 칸 ${n} · 걸림 ${fail} · 사진 ${path.relative(ROOT, sdir(ROOT))}/a-*`, '');
  if (kn) rows.push('', `그림왕 줄 낱말 바꿔 넣기(5자 · 9자 · 20자 속담) — 칸 ${kn} · 걸림 ${kf}`, '', ...kwRows);
  n += kn; fail += kf;
  const suffix = process.env.R153_SUFFIX ? `-${process.env.R153_SUFFIX}` : '';
  writeTable(tdir(ROOT), `${T}-a${suffix}.md`, rows);
  writeFileSync(path.join(tdir(ROOT), `${T}-a${suffix}.json`), JSON.stringify(raw));
  console.log(`[r153 a] ${T}${suffix} 칸 ${n} 걸림 ${fail}`);
}

export async function r153Flow(ctx, part) {
  const parts = part.split(',');
  if (parts.some((p) => ['a', 'team', 'king'].includes(p))) await partA(ctx, parts);
}
