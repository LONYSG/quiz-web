// =============================================================================
// ★★★ R169 — 찬종 12-22 밤 피드백(`ui-check --r169=king,votes,acct,belt,kb,shots`)
//   king  = 그림왕 투표 화면: 인원 × 크기마다 그림 한 장 px · 캔버스 대비 % · 스크롤 0 · 누르는 것 크기 · (고친 뒤) 넘기기 · 고르기
//   votes = 결과 오른쪽 숫자(그림왕 "N표" · 점수)와 줄 테두리 사이 여백(크기 × 테마)
//   표 tmp/r169/<tag>-*.md · 사진 docs/design/r169/<tag>/ · R169_TAG(기본 after) · CLIENT_DIST=tmp/r169/dist-before 로 고치기 전
// =============================================================================
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { rig } from './ui-check-r143.mjs';
import { THEME_JS } from './ui-check-r157.mjs';
import { ENVS, kb, kbUp, kbDown, shot, writeTable } from './ui-check-pw.mjs';

// 긴 이름(한글 10자) — 검사 DB 에 남은 옛 계정과 겹치지 않게 뒤 네 글자는 무작위(겹치면 sockBot 이 끝없이 기다린다)
const TAIL = '가나다라마바사아자차카타파하거너더러머버서어저처커터퍼허고노도로모보소오조초';
const longNick = () => '긴닉네임열글' + Array.from({ length: 4 }, () => TAIL[Math.floor(Math.random() * TAIL.length)]).join('');
export const TAG = () => process.env.R169_TAG ?? 'after';
export const tdir = (ROOT) => path.join(ROOT, 'tmp', 'r169');
export const sdir = (ROOT, sub = '') => path.join(ROOT, 'docs', 'design', 'r169', TAG(), sub);
export const listOr = (k, def) => (process.env[k] ? process.env[k].split(',') : def);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const THEMES = ['pastel', 'night', 'office'];
export const PCS = [['1280', 1280, 720], ['1536', 1536, 864], ['fhd', 1920, 1080], ['qhd', 2560, 1440], ['uhd', 3840, 2160]];

/** 방끼리 독립이라 몇 개씩 같이(기본 5 · R169_POOL) */
export async function pool(items, job, k = Number(process.env.R169_POOL ?? 5)) {
  const q = [...items];
  await Promise.all(Array.from({ length: Math.min(k, q.length) }, async (_, i) => { await sleep(i * 400); while (q.length) await job(q.shift()); }));
}
const sortRows = (rows) => { const h = rows.shift(); rows.sort((a, b) => String(a[0]).localeCompare(String(b[0]))); rows.unshift(h); };
const KING_JS = `JSON.stringify((() => {
  const R = (e) => e.getBoundingClientRect(), r1 = (x) => Math.round(x * 10) / 10;
  const card = document.querySelector('.draw-king'); if (!card) return { none: true };
  const se = document.scrollingElement, cr = R(card), vv = window.visualViewport;
  const tiles = [...card.querySelectorAll('[data-king-tile]')].filter((t) => t.getClientRects().length);
  const pics = tiles.map((t) => R(t.querySelector('canvas')));
  const vis = (e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
  const kids = [...card.children].filter(vis);
  const over = []; for (let i = 0; i + 1 < kids.length; i += 1) { const a = R(kids[i]), b = R(kids[i + 1]); if (b.top < a.bottom - 1) over.push(kids[i].className.split(' ')[0] + '×' + kids[i + 1].className.split(' ')[0]); }
  const bottom = vv.offsetTop + vv.height;
  const out = [...card.querySelectorAll('button, canvas, header')].filter(vis).filter((e) => !e.closest('.king-strip')).filter((e) => { const b = R(e); return b.bottom > cr.bottom + 0.5 || b.right > cr.right + 0.5 || b.left < cr.left - 0.5 || b.top < cr.top - 0.5; }).map((e) => e.className);
  const mobile = document.documentElement.classList.contains('ui-mobile');
  const small = [...card.querySelectorAll('button')].filter(vis).filter((b) => !b.classList.contains('king-dot')).filter((b) => { const x = R(b); return Math.min(x.width, x.height) < (mobile ? 40 : 28) - 0.5; }).map((b) => (b.getAttribute('aria-label') || b.innerText).slice(0, 12) + ' ' + Math.round(R(b).width) + '×' + Math.round(R(b).height));
  const input = document.querySelector('[data-chat-input]'), ir = input && R(input);
  const log = document.querySelector('.chat-card .chat-log, .chat-card .chat-wrap');
  const area = card.querySelector('.king-area');
  return { pic: pics.length ? r1(pics[0].width) : 0, n: tiles.length, pages: Number(card.dataset.kingPages ?? 0), cardW: Math.round(cr.width), cardH: Math.round(cr.height), areaW: Math.round(R(area).width), areaH: Math.round(R(area).height),
    sh: Math.max(0, se.scrollHeight - innerHeight), sw: Math.max(0, se.scrollWidth - innerWidth), over, out, small, inputOk: ir ? ir.bottom <= bottom + 1 && ir.top >= cr.bottom - 1 || ir.left >= cr.right - 1 : null, chat: log && vis(log) ? Math.round(R(log).height) : 0,
    cut: area.scrollHeight > area.clientHeight + 1 || area.scrollWidth > area.clientWidth + 1, strip: card.querySelectorAll('[data-king-mini]').length };
})())`;

/** 그림왕 투표까지 — 그리는 사람마다 그림(봇 선 + 채우기) · 문제 수 = rounds */
export async function toKing(r, rounds) {
  const { M, bots, P, hId } = r;
  M.emit('lobby.updateSettings', { questionCount: 5, mode: 'draw', minigameRounds: rounds });
  await sleep(400);
  M.emit('game.start', {});
  if (!(await P.waitFor("document.querySelector('.draw-card') !== null", 20000))) return false;
  const byId = (id) => bots.find((b) => b.snap?.me?.accountId === id) ?? null;
  const cols = ['#111111', '#e11d48', '#2563eb', '#16a34a', '#f59e0b', '#7c3aed'];
  let side = 0;
  for (let g = 0; g < rounds * 6 && M.dv?.phase !== 'king'; g += 1) {
    if (M.dv?.phase === 'draw') {
      side = Math.max(side, Number(await P.evaluate("document.querySelector('[data-draw-canvas]')?.getBoundingClientRect().width ?? 0")));
      const d = M.dv.drawer, k = M.dv.round, c = cols[k % cols.length], c2 = cols[(k + 2) % cols.length];
      const ring = (x, y, rad, m = 24) => Array.from({ length: m + 1 }, (_, i) => [Math.round(x + rad * Math.cos((i / m) * 2 * Math.PI)), Math.round(y + rad * Math.sin((i / m) * 2 * Math.PI))]).flat();
      const b = byId(d);
      if (b) {
        const s = (id, color, width, pts) => b.emit('draw.stroke', { id: `${id}${k}`, color, width, pts });
        s('a', c, 12, ring(500, 460, 300)); s('b', '#111111', 8, ring(400, 400, 34)); s('c', '#111111', 8, ring(600, 400, 34));
        s('d', c2, 14, [360, 560, 430, 630, 500, 650, 570, 630, 640, 560]); s('e', '#111111', 5, [200, 850, 300, 800, 420, 870, 540, 800, 660, 870, 800, 810]);
        await sleep(120);
      }
    }
    const was = `${M.dv?.round}${M.dv?.phase}`;
    M.emit('draw.testStep', {});
    for (let i = 0; i < 40 && `${M.dv?.round}${M.dv?.phase}` === was; i += 1) await sleep(50);
  }
  r.side = side;
  void hId;
  return P.waitFor("document.querySelector('.draw-king [data-king-tile]') !== null", 8000);
}

async function kingFlow(ctx) {
  const { ROOT, record } = ctx;
  const rows = [['기기', '크기', '인원(그림)', '그림 px', '그때 그림판 px', '%', '한 화면 장 수 / 쪽', '작은 그림', '카드 w×h', '그림 칸 w×h', '채팅 기록 h', '스크롤', '겹침 · 밖', '작은 단추', '판정']];
  let cells = 0, fails = 0;
  const envs = listOr('R169_ENVS', ['pc', 'ipadmini-p', 'ipadmini-l', 'm360s', 'm360', 'm390', 'fold-c']);
  await pool(envs.flatMap((env) => listOr('R169_N', ['2', '4', '6', '8', '10']).map((n) => [env, Number(n)])), async ([env, n]) => {
    let r;
    try {
      r = await rig(ctx, { kind: 'draw', n, engine: process.env.R169_ENGINE ?? 'chromium', env, tag: `k${envs.indexOf(env)}${n % 10}`, chat: 3, nicks: Array.from({ length: n }, () => longNick()), pNick: longNick() });
      const rounds = Number(process.env.R169_ROUNDS ?? 0) || Math.max(n, 2);
      if (!(await toKing(r, rounds))) throw new Error('그림왕 투표 못 감');
      const P = r.P;
      await sleep(500);
      const sizes = env === 'pc' ? PCS.filter((z) => listOr('R169_SIZES', PCS.map((x) => x[0])).includes(z[0])) : [[env, null, null]];
      // 그 크기에서의 그림판(그릴 때) — 앞선 표(R163 · R165)와 같은 식: 화면을 바꾼 뒤 다음 그림이 없으므로 PC 는 기준 크기 하나만 실측
      for (const [zn, w, h] of sizes) {
        if (w) { await P.pw.setViewportSize({ width: w, height: h }); await sleep(600); }
        const m = JSON.parse(await P.evaluate(KING_JS));
        const ok = !m.none && m.sh === 0 && m.sw === 0 && m.over.length === 0 && m.out.length === 0 && !m.cut && m.small.length === 0 && m.inputOk !== false;
        if (process.env.R169_DUMP) console.log(zn, await P.evaluate(`JSON.stringify((() => { const c = document.querySelector('.draw-king'); const s = getComputedStyle(c); return { h: c.getBoundingClientRect().height, gap: s.rowGap, pt: s.paddingTop, pb: s.paddingBottom, bw: s.borderTopWidth, jc: s.justifyContent, k: [...c.children].map((e) => [e.className, e.getBoundingClientRect().height, getComputedStyle(e).marginTop, getComputedStyle(e).marginBottom, e.getBoundingClientRect().top]), size: c.dataset.kingSize }; })())`));
        cells += 1; if (!ok) fails += 1;
        const side = !w || zn === '1280' ? Math.round(r.side) : null;
        rows.push([env, zn, `${n}(${rounds})`, m.pic, side ?? '—', side ? Math.round((m.pic / side) * 100) : '—', `${m.n} / ${m.pages}`, m.strip, `${m.cardW}×${m.cardH}`, `${m.areaW}×${m.areaH}`, m.chat, `${m.sh}/${m.sw}`, [...m.over, ...m.out, m.cut ? '칸 넘침' : '', m.inputOk === false ? '입력칸' : ''].filter(Boolean).join(' ') || '0', m.small.join(',') || '0', ok ? 'OK' : '★']);
        if ([2, 4, 10].includes(n) && (!w || ['1280', 'fhd', 'qhd'].includes(zn))) await shot(P, sdir(ROOT, 'king'), `${env}-${zn}-n${n}`);
      }
      if (TAG() !== 'before' && process.env.R169_ACT !== '0') { const x = await act(ctx, r, env, n); for (const [name, good, d] of x) { cells += 1; if (!good) fails += 1; rows.push([env, name, n, good ? 'OK' : `★ ${d}`]); } }
    } catch (e) { rows.push([env, n, '오류', String(e.message).slice(0, 140)]); fails += 1; } finally { await r?.close().catch(() => {}); }
  });
  sortRows(rows);
  writeTable(tdir(ROOT), `${TAG()}-king${process.env.R169_SUF ?? ''}.md`, [`잰 칸 ${cells} · 걸림 ${fails}`, '', ...rows.map((x) => `| ${x.join(' | ')} |`)]);
  console.log(`[r169 king] 잰 칸 ${cells} · 걸림 ${fails}`);
  record(`★★★ R169 ① 그림왕 투표 ${cells}칸`, fails === 0, `걸림 ${fails}`);
}
/** 넘기기(단추 · 키 · 쓸기 · 작은 그림) · 고르기(단추 · 그림 · 작은 그림 두 번) · 바꾸기 · 키보드 · 시간 끝 */
async function act(ctx, r, env, n) {
  const { P, M } = r, out = [], add = (k, ok, d = '') => out.push([k, !!ok, typeof d === 'string' ? d : JSON.stringify(d)]);
  if (env === 'pc') { await P.pw.setViewportSize({ width: 1280, height: 720 }); await sleep(1500); }
  const st = async () => JSON.parse(await P.evaluate(`JSON.stringify((() => { const c = document.querySelector('.draw-king'); return { nos: [...c.querySelectorAll('[data-king-tile]')].map((t) => t.dataset.kingTile), on: [...c.querySelectorAll('.king-tile.on')].map((t) => t.dataset.kingTile), mini: [...c.querySelectorAll('.king-mini.on')].map((t) => t.dataset.kingMini), skip: !!c.querySelector('.king-skip.on'), pages: Number(c.dataset.kingPages), per: Number(c.dataset.kingPer), strip: !!c.querySelector('.king-strip'), seen: (() => { const b = c.querySelector('.king-strip'), m = c.querySelector('.king-mini.cur'); if (!b) return true; const x = b.getBoundingClientRect(), y = m.getBoundingClientRect(); return y.left >= x.left - 2 && y.right <= x.right + 2; })() }; })())`));
  const s0 = await st();
  if (s0.pages > 1) {
    await P.tap('[data-king-arrow="1"]'); const a = await st();
    add('▶ 단추', a.nos[0] !== s0.nos[0], a);
    await P.evaluate("document.querySelector('[data-chat-input]')?.focus()");
    await P.pw.keyboard.press('ArrowLeft'); await sleep(150); const b = await st();
    add('키 ←(빈 입력칸)', b.nos[0] === s0.nos[0], b);
    await P.pw.keyboard.insertText('글'); await P.pw.keyboard.press('ArrowRight'); await sleep(150); const c = await st();
    add('쓰던 글이 있으면 그대로', c.nos[0] === s0.nos[0], c);
    await P.setInput('[data-chat-input]', ''); await P.evaluate('document.activeElement?.blur()');
    await P.evaluate("(() => { const a = document.querySelector('.king-area'), b = a.getBoundingClientRect(); const e = (t, x) => a.dispatchEvent(new PointerEvent(t, { bubbles: true, clientX: x, clientY: b.top + 50, pointerId: 7 })); e('pointerdown', b.left + b.width * 0.8); e('pointerup', b.left + b.width * 0.2); })()");
    await sleep(200); const d = await st(); add('쓸어 넘기기', d.nos[0] !== s0.nos[0], d);
    if (s0.strip) {
      await P.evaluate("[...document.querySelectorAll('.king-mini')].at(-1).click()"); await sleep(700); const e = await st();
      const lastNo = await P.evaluate("[...document.querySelectorAll('.king-mini')].at(-1).dataset.kingMini");
      add('작은 그림(맨 끝) → 그 그림 · 줄에서 보임', e.nos.includes(lastNo) && e.seen, e);
      await P.evaluate("document.querySelector('.king-mini').click()"); await sleep(400);
      if (s0.per === 1) { await P.evaluate("document.querySelector('.king-mini').click()"); await sleep(300); const g = await st(); add('작은 그림 한 번 더 = 뽑기', g.on[0] === g.nos[0] && g.mini[0] === g.nos[0], g); }
    }
  }
  const own = r.hId;
  const picks = await P.evaluate("[...document.querySelectorAll('[data-king-pick]')].filter((b) => !b.disabled).length");
  if (picks) { await P.tap('[data-king-pick]:not([disabled])'); await sleep(250); const h = await st(); add('[이 그림 뽑기]', h.on.length === 1, h); if (r.P.envName !== 'pc') void own; await shot(P, sdir(ctx.ROOT, 'king'), `${env}-n${n}-picked`); }
  await P.tap('[data-king-skip]'); await sleep(250); const k = await st(); add('[건너뛰기] = 표 거둠', k.skip && k.on.length === 0, k);
  if (picks) { await P.tap('[data-king-tile]:not([disabled])'); await sleep(450); const l = await st(); add('큰 그림을 눌러 뽑기 · 건너뛰기 풀림', l.on.length === 1 && !l.skip, l); }
  if (env !== 'pc') {
    await kbUp(P); await sleep(500);
    const m = JSON.parse(await P.evaluate(KING_JS));
    add(`키보드 뜸(그림 ${m.pic})`, m.sh === 0 && m.sw === 0 && m.over.length === 0 && m.out.length === 0 && !m.cut && m.pic >= 56 && m.inputOk !== false, m);
    if (n === 4 || n === 10) await shot(P, sdir(ctx.ROOT, 'king'), `${env}-n${n}-kb`);
    await kbDown(P); await sleep(400);
    const z = JSON.parse(await P.evaluate(KING_JS)); add('키보드 내림 = 다시 크게', z.pic > 200 || z.pic > m.pic, z);
  }
  M.emit('draw.testStep', {});
  add('시간 끝 → 결과', await P.waitFor("document.querySelector('.result-card') !== null", 8000));
  return out;
}

const RIGHT_JS = `JSON.stringify((() => {
  const R = (e) => e.getBoundingClientRect(), r1 = (x) => Math.round(x * 10) / 10;
  const out = [];
  for (const row of document.querySelectorAll('.result-card .ranking li, .result-card .draw-king-line')) {
    if (!row.getClientRects().length) continue;
    const rr = R(row), cs = getComputedStyle(row), bw = parseFloat(cs.borderRightWidth);
    const last = [...row.querySelectorAll('.score, .draw-king-votes')].at(-1); if (!last) continue;
    const g = document.createRange(); g.selectNodeContents(last); const t = [...g.getClientRects()].reduce((m, x) => Math.max(m, x.right), 0);
    out.push({ k: row.classList.contains('draw-king-line') ? '그림왕' : '순위', gap: r1(rr.right - bw - t), padR: parseFloat(cs.paddingRight), txt: last.innerText, kw: row.querySelector('.draw-king-kw')?.innerText ?? '' });
  }
  const se = document.scrollingElement;
  return { rows: out, sh: Math.max(0, se.scrollHeight - innerHeight), sw: Math.max(0, se.scrollWidth - innerWidth) };
})())`;
const KW = ['해', '무지개', '크리스마스', '하늘이 무너져도 솟아날 구멍이 있다'];
async function votesFlow(ctx) {
  const { ROOT, record } = ctx;
  const rows = [['기기', '크기', '테마', '인원', '제시어 글자', '그림왕 "표" 오른쪽 px', '순위 "점" 오른쪽 px(가장 작은)', '줄 안쪽 여백', '스크롤', '상자 밖 · 닿은 글', '판정']];
  let cells = 0, fails = 0;
  await pool(listOr('R169_ENVS', ['pc', 'ipadmini-p', 'ipadmini-l', 'm360s', 'm390', 'fold-c']).flatMap((env) => listOr('R169_N', ['3', '6', '10']).map((n) => [env, Number(n)])), async ([env, n]) => {
    let r;
    try {
      r = await rig(ctx, { kind: 'draw', n, engine: process.env.R169_ENGINE ?? 'chromium', env, tag: `v${n % 10}`, chat: 2, nicks: Array.from({ length: n }, () => longNick()), pNick: longNick() });
      if (!(await toKing(r, n))) throw new Error('그림왕 투표 못 감');
      const P = r.P, ds = r.M.dv.king.drawings;
      const tgt = ds.find((d) => d.drawer !== r.hId) ?? ds[0];
      for (const b of r.bots) { const me = b.snap?.me?.accountId; const no = tgt.drawer !== me ? tgt.no : ds.find((d) => d.drawer !== me)?.no ?? null; b.emit('draw.kingVote', { no }); }
      await P.evaluate("document.querySelector('[data-king-skip]')?.click()");
      if (!(await P.waitFor("document.querySelector('[data-draw-king]') !== null", 15000))) throw new Error('결과 못 감');
      await sleep(800);
      for (const [zn, w, h] of env === 'pc' ? PCS : [[env, null, null]]) {
        if (w) { await P.pw.setViewportSize({ width: w, height: h }); await sleep(500); }
        for (const th of THEMES) for (const kw of KW) {
          await P.evaluate(THEME_JS(th));
          await P.evaluate(`document.querySelector('.draw-king-kw').textContent = ${JSON.stringify(kw)}`);
          await sleep(160);
          const m = JSON.parse(await P.evaluate(RIGHT_JS));
          const edge = JSON.parse(await P.evaluate(EDGE_JS)).out.filter((o) => /draw-king|li\./.test(o.el));
          const k = m.rows.find((x) => x.k === '그림왕'), s = Math.min(...m.rows.filter((x) => x.k === '순위').map((x) => x.gap));
          const ok = k.gap >= 5.5 && s >= 5.5 && edge.length === 0 && m.sh === 0 && m.sw === 0;
          cells += 1; if (!ok) fails += 1;
          rows.push([env, zn, th, n, [...kw].length, k.gap, s, k.padR, `${m.sh}/${m.sw}`, edge.map((o) => `${o.txt} ${o.gr}`).join(', ') || '0', ok ? 'OK' : '★']);
          if (kw === KW[3] && th === 'pastel' && n !== 6 && (!w || ['1280', 'qhd'].includes(zn))) await shot(P, sdir(ROOT, 'votes'), `${env}-${zn}-n${n}`);
        }
      }
    } catch (e) { rows.push([env, n, '오류', String(e.message).slice(0, 140)]); fails += 1; } finally { await r?.close().catch(() => {}); }
  });
  sortRows(rows);
  writeTable(tdir(ROOT), `${TAG()}-votes.md`, [`잰 칸 ${cells} · 걸림 ${fails}`, '', ...rows.map((x) => `| ${x.join(' | ')} |`)]);
  console.log(`[r169 votes] 잰 칸 ${cells} · 걸림 ${fails}`);
  record(`★★★ R169 ② 결과 오른쪽 여백 ${cells}칸`, fails === 0, `걸림 ${fails}`);
}

// ⑤ 혼자 하기 멈춘 화면 + 키보드 — [이어 하기] · [다시하기] · 한 줄이 보이는 영역 안에 · 입력칸에 안 가림 · 눌림
const PAUSE_JS = `JSON.stringify((() => {
  const R = (e) => e.getBoundingClientRect(), q = (x) => document.querySelector(x), se = document.scrollingElement, vv = visualViewport, inp = R(q('.solo-input'));
  const card = q('[data-solo-q]'), go = q('[data-solo-resume]'), quit = q('[data-solo-paused-quit]'), line = q('[data-solo-paused]');
  const cr = R(card), top = vv.offsetTop, bot = Math.min(vv.offsetTop + vv.height, inp.top);
  const seen = (e) => { const b = R(e); return b.top >= Math.max(top, cr.top) - 0.5 && b.bottom <= Math.min(bot, cr.bottom) + 0.5; };
  const hit = (e) => { const b = R(e), t = document.elementFromPoint((b.left + b.right) / 2, (b.top + b.bottom) / 2); return t === e || e.contains(t); };
  const box = (x) => { const e = q(x); return e && e.getClientRects().length ? [Math.round(R(e).top), Math.round(R(e).bottom)] : null; };
  return { vis: Math.round(vv.height), go: seen(go), goHit: hit(go), quit: seen(quit), line: seen(line), h: R(go).height, cardOver: card.scrollHeight - card.clientHeight, sh: Math.max(0, se.scrollHeight - innerHeight), sw: Math.max(0, se.scrollWidth - innerWidth), inOk: inp.bottom <= vv.offsetTop + vv.height + 0.5,
    at: { bar: box('.solo-bar'), card: box('[data-solo-q]'), head: box('[data-solo-q] .q-head'), body: box('.solo-reveal-big'), act: box('.solo-explain-actions'), line: box('[data-solo-paused]'), input: box('.solo-input') } };
})())`;
async function pauseFlow(ctx) {
  const { ROOT, BASE, ACCOUNT_PREFIX, record } = ctx;
  const { openPage, signUpApi } = await import('./ui-check-pw.mjs');
  const rows = [['엔진', '기기', '테마', '키보드', '보이는 높이', '이어 하기 보임 · 눌림', '다시하기', '한 줄', '카드 넘침', '스크롤', '자리(top~bottom)', '판정']];
  let cells = 0, fails = 0;
  const st = Date.now().toString(36).slice(-4);
  const plan = [['webkit', 'ipadmini-l'], ['chromium', 'ipadmini-l'], ['webkit', 'ipad-l'], ['chromium', 'tab-l'], ['webkit', 'ipadmini-p'], ['webkit', 'm390'], ['chromium', 'm360s'], ['chromium', 'fold-c'], ['chromium', 'pc']].filter((x) => listOr('R169_ENVS', [x[1]]).includes(x[1]));
  await pool(plan.map((x, i) => [...x, i]), async ([eng, env, i]) => {
    const P = await openPage(eng, env, `p${i}`, { base: BASE });
    try {
      await signUpApi(P, BASE, `${ACCOUNT_PREFIX}_p${i}${st}`.toLowerCase(), longNick());
      await P.goto(BASE);
      await P.waitFor("document.querySelector('[data-gb-solo]')", 15000);
      if (await P.waitFor("document.querySelector('.modal-back')", 2500)) await P.click('닫기');
      await P.evaluate("document.querySelector('[data-gb-solo]').click()"); await P.waitFor("document.querySelector('[data-solo-start]')");
      await P.evaluate("document.querySelector('[data-solo-start]').click()");
      if (!(await P.waitFor("document.querySelector('[data-solo-phase=question]') && document.querySelector('[data-solo-giveup]')", 15000))) throw new Error('첫 문제');
      for (let k = 0; k < 2; k += 1) { await P.evaluate("document.querySelector('[data-solo-giveup]')?.click()"); await sleep(250); }
      await P.waitFor("document.querySelector('[data-solo-pause]')", 5000); await P.evaluate("document.querySelector('[data-solo-pause]').click()");
      if (!(await P.waitFor("document.querySelector('[data-solo-resume]')", 5000))) throw new Error('안 멈춤');
      for (const th of THEMES) for (const h of P.env.kb ? [0, P.env.kb] : [0]) {
        await P.evaluate(THEME_JS(th));
        if (h) await P.evaluate("document.querySelector('[data-solo-input]').focus()");
        await kb(P, h, 0); await sleep(500);
        const m = JSON.parse(await P.evaluate(PAUSE_JS));
        const ok = m.go && m.goHit && m.quit && m.line && m.h >= 39.5 && m.sh === 0 && m.sw === 0 && m.inOk && m.cardOver <= 1;
        cells += 1; if (!ok) fails += 1;
        rows.push([eng, env, th, h, m.vis, `${m.go ? '○' : '×'} · ${m.goHit ? '○' : '×'}`, m.quit ? '○' : '×', m.line ? '○' : '×', m.cardOver, `${m.sh}/${m.sw}`, JSON.stringify(m.at).replace(/"/g, ''), ok ? 'OK' : '★']);
        if (th === 'pastel' && h) await shot(P, sdir(ROOT, 'pause'), `${eng}-${env}-kb`);
        await kb(P, 0, 0);
      }
    } catch (e) { rows.push([eng, env, '오류', String(e.message).slice(0, 140)]); fails += 1; } finally { await P.close(); }
  });
  writeTable(tdir(ROOT), `${TAG()}-pause.md`, [`잰 칸 ${cells} · 걸림 ${fails}`, '', ...rows.map((x) => `| ${x.join(' | ')} |`)]);
  record(`★★★ R169 ⑤ 혼자 하기 멈춘 화면 ${cells}칸`, fails === 0, `걸림 ${fails}`);
}

// ③ 계정을 바꾸면(다시 불러오지 않고 · 다시 불러오고) 이모티콘 10칸 · 가진 것 · 표시가 새 계정 것인가
async function acctFlow(ctx) {
  const { ROOT, BASE, ACCOUNT_PREFIX, record, withPg } = ctx;
  const { openPage } = await import('./ui-check-pw.mjs');
  const { sockBot } = await import('./ui-check-r139.mjs');
  const rows = [['엔진 · 기기', '흐름', '10칸(이 기기)', 'DB 에 저장된 10칸', '가진 특별', 'Alt+1 · 2 뒤 화면 글', '판정']];
  let cells = 0, fails = 0;
  const st = Date.now().toString(36).slice(-4);
  const sp = (await withPg((c) => c.query("SELECT id FROM emojis WHERE category = 'special' AND active ORDER BY id LIMIT 6"))).rows.map((x) => x.id);
  const def = await fetch(`${BASE}/api/emoji`).then((r) => r.json()).then((j) => j.defaults);
  await pool(listOr('R169_ACCT', ['chromium:pc', 'webkit:pc', 'chromium:m360', 'webkit:m390']).map((x, i) => [...x.split(':'), i]), async ([eng, env, i]) => {
    const mk = async (k, owned, slots) => {
      const loginId = `${ACCOUNT_PREFIX}_${k}${i}${st}`.toLowerCase();
      const r = await fetch(`${BASE}/api/auth/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId, password: 'uic1234', nickname: longNick() }) });
      if (r.status !== 200) throw new Error('가입 ' + r.status);
      await withPg(async (c) => {
        const id = (await c.query('SELECT id FROM accounts WHERE login_id = $1', [loginId])).rows[0].id;
        for (const e of owned) await c.query('INSERT INTO account_emojis (account_id, emoji_id) VALUES ($1, $2)', [id, e]);
        await c.query('UPDATE accounts SET prefs = $2 WHERE id = $1', [id, JSON.stringify({ theme: 'pastel', tourSeen: true, emojiHelpDismissed: true, emojiDemoSeen: true, shopOpened: true, ...(slots ? { emojiSlots: slots } : {}) })]);
      });
      return loginId;
    };
    const M = await sockBot(ctx, `am${i}${st}`, longNick());
    const P = await openPage(eng, env, `a${i}`, { base: BASE });
    try {
      const title = `계정${i}${st}`;
      const room = await new Promise((r) => { M.once('room.state', (s) => r(s.room)); M.emit('room.create', { title, kind: 'quiz', maxPlayers: 10 }); });
      const aSlots = [sp[0], sp[1], sp[2], ...def.slice(3)], bSlots = [sp[3], def[5], ...def.slice(2)];
      const A = await mk('aa', sp.slice(0, 3), aSlots), B = await mk('ab', [sp[3]], bSlots), C = await mk('ac', [], null);
      const login = async (id) => {
        await P.waitFor("document.querySelector('[data-first-login]')", 10000); await P.evaluate("document.querySelector('[data-first-login]').click()");
        await P.waitFor("document.querySelectorAll('form input').length >= 2", 6000);
        await P.evaluate(`(() => { const set = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); }; const f = [...document.querySelectorAll('form input')]; set(f[0], '${id}'); set(f[1], 'uic1234'); })()`);
        await sleep(200); await P.evaluate("document.querySelector('form').requestSubmit()");
        return P.waitFor("document.querySelector('[data-gb-solo]')", 10000);
      };
      const guest = async () => { await P.waitFor("document.querySelector('[data-first-start]')", 10000); await P.evaluate("document.querySelector('[data-first-start]').click()"); return P.waitFor("document.querySelector('[data-gb-solo]')", 10000); };
      // 손님은 로그아웃 단추가 없다(로그인으로 바뀐다) → 접속만 끊고 다시 불러온다
      const out = async (isGuest) => {
        if (isGuest) { await P.evaluate("void fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' })").catch(() => {}); await sleep(1500); await P.goto(BASE); return; }
        await P.evaluate("window.dispatchEvent(new Event('r169'))");
        for (const sel of ['[data-menu="logout"]', '[data-logout]']) if (await P.evaluate(`!!document.querySelector('${sel}')`)) { await P.evaluate(`document.querySelector('${sel}').click()`); break; }
        if (!(await P.waitFor("document.querySelector('.confirm-modal')", 1500))) {
          await P.evaluate("[...document.querySelectorAll('button')].find((b) => /메뉴|☰/.test(b.getAttribute('aria-label') || ''))?.click()"); await sleep(500);
          await P.evaluate("[...document.querySelectorAll('button')].filter((b) => b.getClientRects().length).find((b) => b.innerText.trim() === '로그아웃')?.click()");
          await P.waitFor("document.querySelector('.confirm-modal')", 2500);
        }
        await P.evaluate("[...document.querySelectorAll('.confirm-modal button')].find((b) => b.innerText.trim() === '로그아웃')?.click()");
        if (!(await P.waitFor("document.querySelector('[data-first-start]')", 5000))) throw new Error('로그아웃 못 함: ' + (await P.text()).slice(0, 120));
      };
      const check = async (flow, want, owned, plainOk) => {
        await sleep(1300);
        if (await P.evaluate("!!document.querySelector('.modal-back')")) { await P.click('닫기'); await sleep(300); }
        // 방에 들어간다 — 다시 불러오지 않고(목록에서) · 안 보이면 주소로
        const inList = await P.evaluate(`(() => { const e = [...document.querySelectorAll('.dir-list button, .dir-list [role=button], [data-dir-room]')].find((x) => x.innerText.includes('${title}')); e?.click(); return !!e; })()`);
        if (!inList) await P.evaluate(`(() => { history.replaceState(null, '', '/'); })()`);
        if (!(await P.waitFor("document.querySelector('.stage')", inList ? 6000 : 300))) { await P.goto(`${BASE}/r/${room.code}`); await P.waitFor("document.querySelector('.stage')", 9000); }
        await sleep(900);
        const local = JSON.parse(await P.evaluate("localStorage.getItem('qw.emoji.v1') ?? 'null'"));
        await P.evaluate("document.querySelector('[data-chat-input]')?.focus()");
        for (const k of ['1', '2']) { await P.pw.keyboard.press(`Alt+${k}`); await sleep(350); }
        await sleep(700);
        const err = await P.evaluate("document.querySelector('.toast')?.innerText?.replace(/\\s+/g, ' ') ?? ''");
        await sleep(400);
        const srv = await P.evaluate("fetch('/api/auth/prefs').then((r) => r.json()).then((j) => j.prefs?.emojiSlots ?? null)");
        const raw = await withPg(async (c) => (await c.query('SELECT prefs FROM accounts WHERE id = $1', [await P.evaluate("fetch('/api/auth/me').then((r) => r.json()).then((j) => j.account.accountId)")])).rows[0]?.prefs?.emojiSlots ?? null);
        const own = await P.evaluate("fetch('/api/emoji').then((r) => r.json()).then((j) => j.ownedSpecial)");
        const flags = await P.evaluate("localStorage.getItem('qw.flag.shopOpened')");
        const eff = local ?? def, bad = eff.filter((x) => sp.includes(x) && !owned.includes(x));
        const ok = bad.length === 0 && JSON.stringify(local) === JSON.stringify(want) && !/가지고 있지 않은/.test(err) && JSON.stringify([...own].sort()) === JSON.stringify([...owned].sort()) && (plainOk === undefined || (flags === '1') === plainOk) && !(srv ?? []).some((x) => sp.includes(x) && !owned.includes(x));
        cells += 1; if (!ok) fails += 1;
        rows.push([`${eng} · ${env}`, `${flow}${inList ? '' : '(주소로)'}`, JSON.stringify(local), JSON.stringify(raw), JSON.stringify(own), err || '없음', ok ? 'OK' : '★']);
        if (!ok && err) await shot(P, sdir(ROOT, 'acct'), `${eng}-${env}-${flow.replace(/[^가-힣A-Za-z]/g, '')}`);
        await P.evaluate("fetch('/api/auth/me')"); await P.goto(BASE); // 방에서 나옴(다시 붙음 방지)
        await P.evaluate("[...document.querySelectorAll('button')].filter((b) => b.getClientRects().length).find((b) => b.innerText.trim() === '나가기')?.click()"); await sleep(400);
        await P.evaluate("[...document.querySelectorAll('.confirm-modal button')].find((b) => /나가기/.test(b.innerText))?.click()"); await sleep(700);
        if (!(await P.waitFor("document.querySelector('[data-gb-solo]')", 3000))) { M.emit('host.kick', { accountId: await P.evaluate("fetch('/api/auth/me').then((r) => r.json()).then((j) => j.account.accountId)") }); await sleep(500); await P.goto(BASE); await P.waitFor("document.querySelector('[data-gb-solo]')", 5000); }
      };
      await P.goto(BASE);
      await login(A); await check('계정 A(특별 3)', aSlots, sp.slice(0, 3), true);
      await out(false); await guest(); await check('A → 손님', null, [], false);
      await out(true); await login(B); await check('손님 → 계정 B(특별 1)', bSlots, [sp[3]], true);
      await out(false); await login(C); await check('B → 계정 C(저장한 적 없음)', null, [], undefined);
      await out(false); await login(A); await check('C → 계정 A', aSlots, sp.slice(0, 3), true);
      // 이미 잘못 저장된 줄: C 의 prefs 에 A 의 특별을 넣고 들어오면 기본값으로 걸러 나온다
      await withPg((c) => c.query("UPDATE accounts SET prefs = prefs || $2::jsonb WHERE login_id = $1", [C, JSON.stringify({ emojiSlots: aSlots })]));
      await out(false); await login(C); await check('C(잘못 저장된 10칸)', def, [], undefined);
    } catch (e) { rows.push([`${eng} · ${env}`, '오류', String(e.message).slice(0, 200)]); fails += 1; await shot(P, sdir(ROOT, 'acct'), `X-${eng}-${env}`).catch(() => {}); } finally { M.close(); await P.close(); }
  });
  writeTable(tdir(ROOT), `${TAG()}-acct.md`, [`잰 칸 ${cells} · 걸림 ${fails}`, '', ...rows.map((x) => `| ${x.join(' | ')} |`)]);
  record(`★★★ R169 ③ 계정 바꿈과 이모티콘 ${cells}칸`, fails === 0, `걸림 ${fails}`);
}

// ④ 맨손 띠 — 띠가 보이는 화면 전부에서 있음 / 없음 · 길게 누르기 설명 · 단계표 넘침
async function beltFlow(ctx) {
  const { ROOT, BASE, ACCOUNT_PREFIX, record, withPg } = ctx;
  const { openPage, signUpApi } = await import('./ui-check-pw.mjs');
  const rows = [['기기', '화면', '기대', '본 것', '스크롤 · 넘침', '판정']];
  let cells = 0, fails = 0;
  const st = Date.now().toString(36).slice(-4);
  const setB = (login, step, bare, best = 20) => withPg((c) => c.query('UPDATE accounts SET belt_step = $2, belt_bare_step = $3, solo_best = $4, belt_at = now() WHERE login_id = $1', [login, step, bare, best]));
  const jobs = listOr('R169_ENVS', ['pc', 'm360s', 'm390', 'ipadmini-p']).flatMap((e) => [[e, 'solo'], [e, 'room']]);
  await pool(jobs.map((x, i) => [...x, i]), async ([env, kind, i]) => {
    const eng = env === 'm390' || env === 'ipadmini-p' ? 'webkit' : 'chromium';
    const SEE = (sel) => `JSON.stringify((() => { const se = document.scrollingElement; const b = [...document.querySelectorAll('${sel} .belt')].filter((e) => e.getClientRects().length); const m = document.querySelector('.modal'); return { n: b.length, bare: b.filter((e) => e.dataset.bare === '1').length, tip: b.find((e) => e.dataset.bare)?.title ?? '', sh: Math.max(0, se.scrollHeight - innerHeight), sw: Math.max(0, se.scrollWidth - innerWidth), over: m ? Math.max(0, m.scrollHeight - m.clientHeight, m.scrollWidth - m.clientWidth) : 0 }; })())`;
    let P, r;
    const see = async (name, sel, want, th = '') => {
      const m = JSON.parse(await P.evaluate(SEE(sel)));
      const ok = m.n >= 1 && m.bare === want && (want === 0 || m.tip === '아이템 없이 딴 띠') && m.sh === 0 && m.sw === 0 && m.over <= 1;
      cells += 1; if (!ok) fails += 1;
      rows.push([env, name + th, want ? `금실 ${want}` : '금실 없음', `띠 ${m.n} · 금실 ${m.bare}`, `${m.sh}/${m.sw} · ${m.over}`, ok ? 'OK' : '★']);
      await shot(P, sdir(ROOT, 'belt'), `${env}-${name.replace(/[^가-힣A-Za-z0-9]/g, '')}${want ? '' : '-없음'}${th}`);
    };
    const close = async () => { if (await P.evaluate("!!document.querySelector('.modal-back')")) { await P.click('닫기'); await sleep(350); } };
    try {
      if (kind === 'solo') {
        P = await openPage(eng, env, `b${i}`, { base: BASE });
        const login = `${ACCOUNT_PREFIX}_bb${i}${st}`.toLowerCase();
        await signUpApi(P, BASE, login, longNick());
        for (const [bare, want] of [[3, 0], [6, 1]]) {
          await setB(login, 6, bare);
          await P.goto(BASE); await P.waitFor("document.querySelector('[data-gb-solo]')", 10000); await P.waitFor("document.querySelector('.modal-back')", 1200); await close();
          await see('로비 띠 줄', '[data-gb-belt]', want);
          await P.evaluate("document.querySelector('[data-gb-solo]').click()"); await P.waitFor("document.querySelector('[data-solo-start]')", 6000); await sleep(400);
          await see('혼자 하기 시작', '[data-solo-belt]', want);
          await P.evaluate("document.querySelector('[data-belt-table-open]').click()"); await sleep(700);
          await see('띠 단계표', '[data-belt-table]', bare + 1);
          if (want) for (const th of ['night', 'office']) { await P.evaluate(THEME_JS(th)); await sleep(300); await see('띠 단계표', '[data-belt-table]', bare + 1, `-${th}`); }
          await P.evaluate(THEME_JS('pastel'));
        }
        await close();
        // 끝 화면 · 승급 알림: 띠 없는 계정이 첫 판을 아이템 없이 끝냄 → 화이트 I · 금실
        await setB(login, null, null, 0); await P.goto(BASE); await P.waitFor("document.querySelector('[data-gb-solo]')", 10000); await sleep(500); await close();
        await P.evaluate("document.querySelector('[data-gb-solo]').click()"); await P.waitFor("document.querySelector('[data-solo-start]')", 6000);
        await P.evaluate("document.querySelector('[data-solo-start]').click()");
        await P.waitFor("document.querySelector('[data-solo-giveup]')", 15000); await sleep(500);
        // 안(적용 안 함 · 사진만): "아직 맨손" 표시 + 아이템을 처음 쓰려 할 때 한 번 알림
        if (env === 'pc' || env === 'm360s') {
          await P.evaluate(`(() => { const c = document.querySelector('.solo-count'); const s = document.createElement('span'); s.dataset.mock = '1'; s.style.cssText = 'display:inline-flex;align-items:center;gap:5px;margin-right:10px;font-weight:800;font-size:.85rem;color:var(--text-dim)'; s.innerHTML = '<svg width="26" height="11" viewBox="1 9.5 30 13"><rect x="2" y="10.5" width="28" height="11" rx="2.6" fill="var(--belt-none)"/><rect x="2.8" y="14.4" width="26.4" height="3.2" fill="#6b4300"/><rect x="2.8" y="15" width="26.4" height="2" fill="#ffc72e"/><rect x="2" y="10.5" width="28" height="11" rx="2.6" fill="none" stroke="var(--belt-edge)" stroke-width="1.6"/></svg>' + (innerWidth > 600 ? '아이템 0' : ''); c.before(s); const t = document.createElement('div'); t.className = 'toast-layer'; t.dataset.mock = '1'; t.innerHTML = '<div class="toast"><div class="toast-body"><p class="toast-message">아이템을 쓰면 이번 판으로는 금실 띠를 못 얻어요</p></div><button type="button" class="ghost tiny">그만두기</button><button type="button" class="primary tiny">쓰기</button></div>'; document.body.append(t); })()`);
          await shot(P, path.join(ROOT, 'docs', 'design', 'r169', 'idea'), `아직맨손-${env}`);
          await P.evaluate("document.querySelectorAll('[data-mock]').forEach((e) => e.remove())");
        }
        await P.evaluate("document.querySelector('.solo-quit').click()"); await sleep(500);
        await P.evaluate("[...document.querySelectorAll('.confirm-modal button')].find((b) => b.innerText.trim() === '그만하기').click()");
        await P.waitFor("document.querySelector('[data-solo-promo]')", 6000); await sleep(500);
        await see('띠 받음 알림', '[data-solo-promo]', 1);
        await P.evaluate("document.querySelector('[data-solo-promo]')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))"); await sleep(500);
        await see('혼자 하기 끝', '[data-solo-belt]', 1);
      } else {
        r = await rig(ctx, { kind: 'quiz', n: 4, engine: eng, env, tag: `z${i}`, chat: 1, nicks: Array.from({ length: 4 }, () => longNick()), pNick: longNick() });
        P = r.P;
        for (const [bare, want] of [[3, 0], [6, 1]]) {
          await withPg((c) => c.query('UPDATE accounts SET belt_step = 6, belt_bare_step = $2, solo_best = 20, belt_at = now() WHERE id = $1', [r.hId, bare]));
          await P.goto(`${BASE}/r/${r.room.code}`); await P.waitFor("document.querySelector('.stage')", 10000); await sleep(900); await close();
          if (env === 'pc') await see('자리 칸', '.seat-card.mine', want);
          else {
            await P.evaluate("[...document.querySelectorAll('.room-head button, .topbar button, header button')].filter((b) => b.getClientRects().length).find((b) => /참여자|사람/.test(b.getAttribute('aria-label') || b.title || ''))?.click()"); await sleep(700);
            await see('참여자 창', '.people-list', want);
            if (want) {
              // 길게 누르기(손가락) — 설명 한 줄 · 화면 안 · 뒤이은 누름은 삼킴
              await P.evaluate(`(() => { const b = document.querySelector('.people-list .belt[data-bare]'); const q = b.getBoundingClientRect(); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch', clientX: q.left + 5, clientY: q.top + 5 })); })()`);
              await sleep(650);
              const t = JSON.parse(await P.evaluate("JSON.stringify((() => { const e = document.querySelector('.hold-tip'); if (!e) return null; const b = e.getBoundingClientRect(); return { s: e.textContent, in: b.left >= 0 && b.right <= innerWidth && b.top >= 0 }; })())"));
              await shot(P, sdir(ROOT, 'belt'), `${env}-길게누름`);
              await P.evaluate("(() => { const b = document.querySelector('.people-list .belt[data-bare]'); b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch' })); b.click(); })()");
              await sleep(300);
              const card = await P.evaluate("!!document.querySelector('.person-card')");
              const ok = t && t.s === '아이템 없이 딴 띠' && t.in && !card; cells += 1; if (!ok) fails += 1;
              rows.push([env, '길게 누르기', '설명 한 줄 · 창 안 열림', JSON.stringify(t) + (card ? ' · 창 열림' : ''), '', ok ? 'OK' : '★']);
            }
          }
          // 사람 카드
          await P.evaluate("(() => { const a = document.querySelector('.seat-card.mine .avatar, .people-list .avatar[data-me], .people-list li:first-child .avatar'); })()");
          const opened = await P.evaluate(`(() => { const li = [...document.querySelectorAll('.seat-card.mine, .people-list li')].find((e) => e.classList.contains('mine') || e.querySelector('.badge.me')); const a = li?.querySelector('.avatar'); (a?.closest('button') ?? a)?.click(); return !!a; })()`);
          if (opened && (await P.waitFor("document.querySelector('[data-person-belt]')", 3500))) { await sleep(500); await see('프로필 카드', '[data-person-belt]', want); }
          else { fails += 1; rows.push([env, '프로필 카드', '', '못 엶', '', '★']); }
        }
      }
    } catch (e) { rows.push([env, kind, '오류', String(e.message).slice(0, 200)]); fails += 1; if (P) await shot(P, sdir(ROOT, 'belt'), `X-${env}-${kind}`).catch(() => {}); } finally { if (r) await r.close().catch(() => {}); else await P?.close(); }
  });
  writeTable(tdir(ROOT), `${TAG()}-belt.md`, [`잰 칸 ${cells} · 걸림 ${fails}`, '', ...rows.map((x) => `| ${x.join(' | ')} |`)]);
  record(`★★★ R169 ④ 맨손 띠 ${cells}칸`, fails === 0, `걸림 ${fails}`);
}

// ② 앱 전체 — 테두리 · 바탕이 있는 상자 안에서 오른쪽 끝 글이 상자에 닿나(4px 아래) · 상자 밖으로 나가나. 가운데 글(왼쪽 틈도 같이 좁음 — 동그란 딱지 · 숫자 칸)은 닿음에서 뺀다
const EDGE_JS = `JSON.stringify((() => {
  const R = (e) => e.getBoundingClientRect(), out = []; let n = 0;
  const vis = (e) => { const c = getComputedStyle(e); return e.getClientRects().length && c.visibility !== 'hidden' && Number(c.opacity) > 0.1; };
  for (const el of document.querySelectorAll('li, p, div, section, button, span, a, label, header')) {
    if (!vis(el) || el.closest('svg, .sr-only, .chat-log, .king-strip')) continue;
    const cs = getComputedStyle(el), bw = parseFloat(cs.borderRightWidth) || 0;
    const boxed = (bw > 0 && cs.borderRightStyle !== 'none' && !/, 0[)]$|transparent/.test(cs.borderRightColor)) || !/, 0[)]$|transparent/.test(cs.backgroundColor);
    if (!boxed) continue;
    const r = R(el); if (r.width < 60 || r.height < 14) continue;
    let right = -1e9, left = 1e9, txt = '';
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let t = w.nextNode(); t; t = w.nextNode()) {
      if (!t.textContent.trim() || !vis(t.parentElement)) continue;
      // 넘침을 자르는 칸(… · 안 스크롤) 안의 글은 그 칸까지만
      let clip = 1e9, cl = -1e9, top = -1e9, bot = 1e9; for (let p = t.parentElement; p && p !== el; p = p.parentElement) { const o = getComputedStyle(p); if (o.overflowX !== 'visible') { const b = R(p); clip = Math.min(clip, b.right); cl = Math.max(cl, b.left); top = Math.max(top, b.top); bot = Math.min(bot, b.bottom); } if (o.position === 'absolute' || o.position === 'fixed') { clip = -1; break; } }
      if (clip === -1) continue;
      const g = document.createRange(); g.selectNodeContents(t);
      for (const b of g.getClientRects()) { if (b.width < 1 || b.bottom <= top || b.top >= bot || b.right <= cl || b.left >= clip) continue; const x = Math.min(b.right, clip); if (x > right) { right = x; txt = t.textContent.trim().slice(0, 18); } left = Math.min(left, Math.max(b.left, cl)); }
    }
    if (right < 0) continue;
    n += 1;
    const gr = r.right - bw - right, gl = left - r.left - (parseFloat(cs.borderLeftWidth) || 0);
    if (gr < -0.5 || (gr < 4 && gl >= gr + 3)) out.push({ el: el.tagName.toLowerCase() + '.' + String(el.className).split(' ').slice(0, 2).join('.'), txt, gr: Math.round(gr * 10) / 10, gl: Math.round(gl * 10) / 10 });
  }
  return { n, out };
})())`;
async function edgeFlow(ctx) {
  const { ROOT, record } = ctx;
  const m = await import('./ui-check-r143.mjs');
  const seen = new Map(); let boxes = 0, scenes = 0;
  const look = async (P, id, en) => { const x = JSON.parse(await P.evaluate(EDGE_JS)); boxes += x.n; scenes += 1; for (const o of x.out) { const k = `${id}|${en}|${o.el}`; if (!seen.has(k)) seen.set(k, [id, en, o.el, o.txt, o.gr, o.gl]); } };
  await Promise.all([
    ...listOr('R169_ENVS', ['pc', 'm360s', 'fold-c']).map((env, i) => sleep(i * 1500).then(() => m.catalogFlow({ ...ctx, keepOpen: true, record: () => {}, onMeasure: look }, { env, engine: 'chromium' }))),
    // 목록에 없는 결과: 라이어 · 노래(글자 긴 점수로 바꿔) — 순위 줄은 모든 방식이 같은 부품
    ...['liar', 'song'].map(async (mode, i) => {
      for (const env of ['m360s', 'fold-c', 'pc']) {
        let r;
        try {
          r = await rig(ctx, { kind: mode === 'liar' ? 'liar' : 'quiz', n: 5, engine: 'chromium', env, tag: `e${i}`, chat: 1, nicks: Array.from({ length: 5 }, () => longNick()), pNick: longNick() });
          r.M.emit('lobby.updateSettings', mode === 'liar' ? { questionCount: 5, mode, minigameRounds: 2, liarMode: 'basic', liarLaps: 1 } : { questionCount: 5, mode });
          await sleep(400); r.M.emit('game.start', {});
          await r.P.waitFor(`document.querySelector('.room')?.dataset.state !== 'LOBBY' && document.querySelector('.room')?.dataset.state !== 'COUNTDOWN'`, 15000); await sleep(1200);
          r.M.emit('host.forceEnd', {});
          if (!(await r.P.waitFor("document.querySelector('.result-card') !== null", 9000))) throw new Error('결과 못 감');
          await r.P.evaluate("document.querySelectorAll('.result-card .ranking .score').forEach((e) => (e.textContent = '1,234점'))"); await sleep(600);
          await look(r.P, `result-${mode}`, env); await shot(r.P, sdir(ROOT, 'votes'), `result-${mode}-${env}`);
        } catch (e) { console.log(`[r169 edge] ${mode} ${env} ${String(e.message).slice(0, 120)}`); seen.set(`${mode}${env}`, [mode, env, '오류', String(e.message).slice(0, 80), '', '']); } finally { await r?.close().catch(() => {}); }
      }
    }),
  ]);
  writeTable(tdir(ROOT), `${TAG()}-edge.md`, [`장면 ${scenes} · 상자 ${boxes} · 닿음/밖 ${seen.size}`, '', '| 화면 | 기기 | 상자 | 글 | 오른쪽 px | 왼쪽 px |', '|---|---|---|---|---|---|', ...[...seen.values()].map((x) => `| ${x.join(' | ')} |`)]);
  console.log(`[r169 edge] 장면 ${scenes} · 상자 ${boxes} · 닿음/밖 ${seen.size}`);
  record(`★★★ R169 ② 앱 전체 오른쪽 끝 글 ${scenes}장면 · 상자 ${boxes}`, seen.size === 0, `${seen.size}`);
}

export async function r169Flow(ctx, partArg) {
  const parts = partArg.split(',');
  mkdirSync(tdir(ctx.ROOT), { recursive: true });
  if (parts.includes('king')) await kingFlow(ctx);
  if (parts.includes('edge')) await edgeFlow(ctx);
  if (parts.includes('belt')) await beltFlow(ctx);
  if (parts.includes('acct')) await acctFlow(ctx);
  if (parts.includes('pause')) await pauseFlow(ctx);
  if (parts.includes('votes')) await votesFlow(ctx);
}
void [ENVS, kb, kbUp, kbDown];
