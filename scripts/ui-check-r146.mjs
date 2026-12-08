// =============================================================================
// ★★★ R146 — 키보드 · 낮은 높이 · 배율에서 무너지지 않게(맞춤 한 길) · 묻는 창 단추 색 둘 · 태블릿 가로 그림판 → 키보드 내림
//   `ui-check --r146=probe,reveal,b,c,kbsheet [--parallel]` · R146_TAG=before|after(표 · 사진 이름) · 고치기 전 빌드는 CLIENT_DIST=tmp/r146/dist-before
//   R143_ENGINE=chromium|webkit|both · 표 tmp/r146/<tag>-<part>[-<engine>].md · 사진 docs/design/r146/<tag>/…
//   probe  — 장면 하나를 열어 여러 크기 · 키보드 높이로 잰다(고치는 동안 빨리 되풀이 · 사진) — R146_SCENES=song,mg-photo,… · R146_SIZES=360x800/480,360x580,…
//            크기 = 폭x높이 · '/보이는 높이' 가 있으면 키보드 흉내(높이 − 보이는 = 키보드) · R146_BASE_ENV(기본 m360 · 폭 ≥ 700 이면 ipadmini-l)
// =============================================================================
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { ENVS, closeAll, kb, kbDown, kbUp, openPage, scene, sceneLine, shot, signUpApi, writeTable } from './ui-check-pw.mjs';
import { rig, goScene, engines, LAYOUT_JS } from './ui-check-r143.mjs';
import { BREAK_JS, SCROLL_OK, longNick, toMinigame } from './ui-check-r145.mjs';

export const TAG = () => process.env.R146_TAG ?? 'after';
const tdir = (ROOT) => path.join(ROOT, 'tmp', 'r146');
const sdir = (ROOT) => path.join(ROOT, 'docs', 'design', 'r146', TAG());
const stamp = () => Date.now().toString(36).slice(-4);

// ─────────────────────────────────────────────────────────────────────────────
// 장면 열기 — 이름 → { P, close, ok } (docs/30 §1 — 못 열면 ok=false · 미측정)
// ─────────────────────────────────────────────────────────────────────────────
export async function openScene(ctx, eng, env, scn, { n = 3, nicks = null } = {}) {
  const { BASE, sleep } = ctx;
  if (scn === 'home' || scn === 'gb-list') {
    const P = await openPage(eng, env, `r146-home`, { base: BASE });
    await signUpApi(P, BASE, `${ctx.ACCOUNT_PREFIX}_h6${stamp()}`.toLowerCase(), longNick());
    await P.goto(`${BASE}/`);
    const ok = await P.waitFor("document.querySelector('[data-gb-solo]') !== null", 10000);
    await sleep(800);
    return { P, close: () => P.close(), ok };
  }
  if (scn === 'solo' || scn === 'solo-reveal' || scn === 'solo-start') {
    const P = await openPage(eng, env, `r146-solo`, { base: BASE });
    await signUpApi(P, BASE, `${ctx.ACCOUNT_PREFIX}_s6${stamp()}`.toLowerCase(), longNick());
    await P.goto(`${BASE}/`);
    await P.waitFor("document.querySelector('[data-gb-solo]') !== null", 10000);
    await P.tap('[data-gb-solo]');
    const st0 = await P.waitFor("document.querySelector('[data-solo-start]') !== null", 8000);
    if (!st0) await shot(P, path.join(sdir(ctx.ROOT), 'fail'), `solo-start-${eng}-${env}`);
    if (scn === 'solo-start') { await sleep(600); return { P, close: () => P.close(), ok: st0 }; }
    await P.tap('[data-solo-start]');
    let ok = await P.waitFor("document.querySelector('[data-solo-q]')?.dataset.soloPhase === 'question' && !!document.querySelector('[data-solo-q] .q-text')", 20000);
    if (!ok) await shot(P, path.join(sdir(ctx.ROOT), 'fail'), `solo-q-${eng}-${env}`);
    if (ok && scn === 'solo-reveal') {
      // [포기]는 두 번 눌러야(처음 = armed)
      for (let i = 0; i < 2; i += 1) { await P.evaluate("document.querySelector('[data-solo-giveup]')?.click()"); await sleep(400); }
      ok = await P.waitFor("document.querySelector('[data-solo-q]')?.dataset.soloPhase !== 'question'", 8000);
    }
    return { P, close: () => P.close(), ok };
  }
  const kind = scn.startsWith('draw') ? 'draw' : scn.startsWith('liar') ? 'liar' : 'quiz';
  const r = await rig(ctx, { kind, n: kind === 'liar' ? Math.max(4, n) : n, engine: eng, env, tag: `p6${scn.slice(0, 2)}`, chat: 8, nicks: nicks ?? Array.from({ length: n }, () => longNick()), pNick: longNick() });
  let ok = true;
  if (scn === 'quiz') ok = await goScene(ctx, r, 'quiz');
  else if (scn === 'draw-guess') { ok = await goScene(ctx, r, 'guesser'); r.M.emit('draw.testLongWord', {}); await sleep(300); for (const k of ['length', 'initial', 'topic']) { r.M.emit('draw.hint', { kind: k }); await sleep(200); } }
  else if (scn === 'draw-draw') { ok = await goScene(ctx, r, 'drawer'); r.M.emit('draw.testLongWord', {}); }
  else if (scn === 'liar') ok = await goScene(ctx, r, 'liar-me');
  else if (scn.startsWith('mg-')) { const [, key, ph] = scn.split('-'); ok = await toMinigame(ctx, r, key, ph ?? 'play'); }
  else if (scn === 'song') { r.M.emit('lobby.updateSettings', { mode: 'song', questionCount: 5 }); await sleep(500); r.M.emit('game.start', {}); ok = await r.P.waitFor("document.querySelector('.question-card') !== null", 25000); }
  else if (scn === 'lobby') ok = true;
  await sleep(1500);
  return { P: r.P, r, close: () => r.close(), ok };
}

/** 크기 글 → [w, h, visible|null] */
const parseSize = (s) => { const m = /^(\d+)x(\d+)(?:\/(\d+))?$/.exec(s); if (!m) throw new Error(`크기 글 ${s}`); return [Number(m[1]), Number(m[2]), m[3] ? Number(m[3]) : null]; };

const BLOCK_JS = `JSON.stringify((() => {
  const vis = (e) => { if (!e || !e.getClientRects().length) return false; const cs = getComputedStyle(e); return cs.visibility !== 'hidden' && cs.display !== 'none' && cs.position !== 'absolute' && cs.position !== 'fixed'; };
  const out = [];
  for (const card of document.querySelectorAll('.center-main > .mg-card, .center-main > .question-card, .center-main > .liar-card, [data-solo-q]')) {
    if (!vis(card)) continue;
    const kids = [...card.children].filter(vis);
    const nm = (e) => String(e.className).split(' ')[0] || e.tagName.toLowerCase();
    // 덩어리 안 내용이 그 덩어리보다 큼(넘쳐 아래 덩어리 위로) — 스스로 스크롤하는 칸 · 그림(캔버스) 빼고
    for (const k of kids) { const cs = getComputedStyle(k); if (cs.overflowY === 'visible' && k.scrollHeight > k.clientHeight + 2) { const sub = [...k.querySelectorAll('*')].filter(vis); const kb = k.getBoundingClientRect(); let lo = kb.bottom, who = ''; for (const x of sub) { const b = x.getBoundingClientRect().bottom; if (b > lo) { lo = b; who = nm(x); } } if (lo > kb.bottom + 2) out.push(nm(k) + ' 넘침 ' + Math.round(lo - kb.bottom) + (who ? '(' + who + ')' : '') + (${process.env.R146_DIAG ? 1 : 0} ? ' [' + Math.round(kb.height) + ' ' + cs.flexShrink + ' ' + cs.minHeight + ' ' + cs.height + ' ' + document.documentElement.className + ' ' + document.querySelector('.room')?.className + ']' : '')); } }
    // 이웃 덩어리끼리 세로 겹침
    for (let i = 0; i + 1 < kids.length; i += 1) { const a = kids[i].getBoundingClientRect(), b = kids[i + 1].getBoundingClientRect(); if (a.bottom > b.top + 2 && b.height > 0 && a.height > 0) out.push(nm(kids[i]) + '×' + nm(kids[i + 1]) + ' ' + Math.round(a.bottom - b.top)); }
  }
  return out;
})())`;

/** 한 칸 재기 — 스크롤 · 겹침 · 잘림 · 줄바뀜 · 뜻하지 않은 칸 스크롤 + 키보드면 입력칸 · 판 덩어리 */
export async function measure(P, kbMode) {
  const m = JSON.parse(await P.evaluate(BREAK_JS));
  const bad = [];
  if (kbMode) {
    const L = JSON.parse(await P.evaluate(LAYOUT_JS));
    const solo = await P.evaluate("(() => { const i = document.querySelector('[data-solo-input]'); if (!i) return null; const r = i.getBoundingClientRect(); const vv = visualViewport; return r.top >= vv.offsetTop - 1 && r.bottom <= vv.offsetTop + vv.height + 1 && r.height > 0; })()");
    const inputOk = solo !== null ? solo : L.inputIn && L.inputHit !== false;
    if (!inputOk) bad.push('키보드 위 입력칸 안 보임');
    if (L.cut.length) bad.push(`판 덩어리 잘림(보이는 영역 밖) ${L.cut.join(',')}`);
    m.clip = m.clip.filter((c) => !/화면 밖/.test(c));
    m.nClip = m.clip.length;
  }
  if (m.pageV > 0 || m.pageH > 0) bad.push(`스크롤 ${m.pageV}/${m.pageH}`);
  if (m.nOver) bad.push(`겹침 ${m.over.slice(0, 3).join(', ')}`);
  if (m.nClip) bad.push(`잘림 ${m.clip.slice(0, 3).join(', ')}`);
  if (m.nWrap) bad.push(`줄바뀜 ${m.wrap.slice(0, 2).join(', ')}`);
  const ux = m.scrollers.filter((x) => !SCROLL_OK.test(x));
  if (ux.length) bad.push(`칸 스크롤 ${ux.join(',')}`);
  // ★★★ R146 — 판 카드 안 덩어리끼리 겹침 · 덩어리 안 내용이 제 칸 밖으로 넘침(글 줄은 위 낱 요소 목록에 없어 "n / m명" 줄 겹침을 못 잡았다 — kbsheet wip10 사진)
  const blk = JSON.parse(await P.evaluate(BLOCK_JS));
  if (blk.length) bad.push(`판 덩어리 겹침/넘침 ${blk.slice(0, 3).join(', ')}`);
  return { m, bad };
}

async function setSize(P, w, h, vis) {
  const sz = P.pw.viewportSize();
  if (vis != null) {
    if (sz.width !== w || sz.height !== h) { await kb(P, 0, 0); await P.pw.setViewportSize({ width: w, height: h }); await new Promise((r) => setTimeout(r, 300)); }
    await kbUp(P, '[data-chat-input], [data-solo-input]', h - vis);
  } else {
    if (P.kbState?.h) await kbDown(P);
    // R146_FOCUS=1 — 입력칸에 초점만 두고 키보드는 없음(안드로이드 뒤로 단추로 키보드만 내린 때 · 외장 키보드) — 맞춤이 옛 높이에 묶이는지(R146 끝 점검 노래 390×600)
    if (process.env.R146_FOCUS) await P.evaluate("document.querySelector('[data-chat-input]')?.focus()");
    await P.pw.setViewportSize({ width: w, height: h });
  }
  await new Promise((r) => setTimeout(r, process.env.R146_FOCUS ? 900 : 450));
}

async function partProbe(ctx) {
  const { ROOT } = ctx;
  const T = TAG();
  const scenes = (process.env.R146_SCENES ?? 'song').split(',');
  const sizes = (process.env.R146_SIZES ?? '360x800/480,360x580').split(',').map(parseSize);
  const rows = ['| 엔진 | 장면 | 크기 | 장면 기록 | 걸린 것 |', '|---|---|---|---|---|'];
  let fails = 0, n = 0;
  for (const eng of engines()) {
    for (const scn of scenes) {
      const env = process.env.R146_BASE_ENV ?? (sizes[0][0] >= 700 ? 'ipadmini-l' : 'm360');
      let S = null;
      try {
        S = await openScene(ctx, eng, env, scn, { n: Number(process.env.R146_N ?? 3) });
        if (!S.ok) { rows.push(`| ${eng} | ${scn} | — | 장면 못 엶 | 미측정 |`); fails += 1; continue; }
        for (const [w, h, vis] of sizes) {
          await setSize(S.P, w, h, vis);
          const s = await scene(S.P);
          const { bad } = await measure(S.P, vis != null);
          if (process.env.R146_DIAG) {
            const d = await S.P.evaluate(`JSON.stringify((() => { const H = innerHeight; const se = document.scrollingElement; const out = []; for (const e of document.querySelectorAll('body, body *')) { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); if (r.bottom + parseFloat(cs.marginBottom || 0) > H + 0.5 && r.height > 0 && cs.position !== 'fixed') out.push((e.id ? '#' + e.id : '') + e.tagName.toLowerCase() + '.' + String(e.className).split(' ').slice(0, 2).join('.') + ' top ' + Math.round(r.top) + ' bottom ' + Math.round(r.bottom) + ' mb ' + cs.marginBottom + ' pb ' + cs.paddingBottom + ' h ' + Math.round(r.height) + ' minh ' + cs.minHeight); } return { sh: se.scrollHeight, H, out: out.slice(0, 14) }; })())`);
            bad.push('DIAG ' + d);
          }
          n += 1;
          if (bad.length) fails += 1;
          const nm = `${eng}-${scn}-${w}x${h}${vis != null ? 'v' + vis : ''}`;
          await shot(S.P, path.join(sdir(ROOT), 'probe'), nm);
          rows.push(`| ${eng} | ${scn} | ${w}×${h}${vis != null ? ` 보이는 ${vis}` : ''} | ${sceneLine({ ...s, engine: eng, env }).split(' · ').slice(1).join(' · ')} | ${bad.join(' · ') || '통과'} |`);
        }
      } catch (e) {
        rows.push(`| ${eng} | ${scn} | — | 오류 ${String(e.message).slice(0, 100)} | 미측정 |`);
        fails += 1;
      } finally {
        await S?.close().catch(() => {});
      }
    }
  }
  rows.unshift(`R146 probe(${T}) — 칸 ${n} · 걸림/미측정 ${fails}`, '');
  writeTable(tdir(ROOT), `${T}-probe${process.env.R146_SUFFIX ?? ''}.md`, rows);
  console.log(`[r146 probe] ${T} 칸 ${n} 걸림 ${fails}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// A7 — 정답 공개(가장 긴 문제 · 가장 긴 해설 — 검사용 고정 문항) × 모든 크기 × 두 엔진 · 같이 하기(봇이 맞힘 = 정답자 줄 + 넘김 점) · 혼자 하기(포기 → 정답 + 해설)
// ─────────────────────────────────────────────────────────────────────────────
const EVERY = ['pc', 'lap', 'm360', 'm360s', 'm390', 'ipadmini-p', 'ipadmini-l', 'ipad-p', 'ipad-l', 'tab-p', 'tab-l', 'fold', 'fold-c'];
const ZOOM = ['pc-z125', 'pc-z150', 'lap-z125', 'lap-z150'];
const envList = (def) => { const e = process.env.R146_ENVS; if (!e) return def; if (e === 'every') return EVERY; if (e === 'zoom') return ZOOM; return e.split(','); };
const REVEAL_JS = `JSON.stringify((() => {
  const vis = (e) => { if (!e || !e.getClientRects().length) return false; const cs = getComputedStyle(e); return cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.05; };
  const card = document.querySelector('.center-main > .question-card, [data-solo-q]');
  if (!card) return { card: false };
  const cb = card.getBoundingClientRect(); const ccs = getComputedStyle(card);
  const inL = cb.left + parseFloat(ccs.borderLeftWidth), inR = cb.right - parseFloat(ccs.borderRightWidth), inT = cb.top + parseFloat(ccs.borderTopWidth), inB = cb.bottom - parseFloat(ccs.borderBottomWidth);
  const hit = (e) => { const r = e.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!t && (t === e || e.contains(t) || t.contains(e)); };
  const dots = [...card.querySelectorAll('.q-foot .next-dots > *')].filter(vis);
  const dotBad = dots.filter((d) => { const r = d.getBoundingClientRect(); return r.left < inL - 0.5 || r.right > inR + 0.5 || r.top < inT - 0.5 || r.bottom > inB + 0.5 || r.bottom > innerHeight + 0.5 || !hit(d); }).length;
  const act = [...card.querySelectorAll('[data-solo-next-btn], [data-solo-resume]')].filter(vis);
  const actBad = act.filter((d) => { const r = d.getBoundingClientRect(); return r.bottom > inB + 0.5 || r.bottom > innerHeight + 0.5 || !hit(d); }).length;
  const reveal = card.querySelector('.reveal, [data-solo-reveal]');
  const expl = card.querySelector('.reveal .explain, .reveal-expl, [data-solo-expl], .explain');
  return { card: true, dots: dots.length, dotBad, act: act.length, actBad, reveal: !!reveal && vis(reveal), expl: expl ? (expl.textContent || '').length : 0, cardH: Math.round(cb.height), cardB: Math.round(cb.bottom), H: innerHeight };
})())`;
async function partReveal(ctx) {
  const { ROOT, BASE, sleep } = ctx;
  const T = TAG();
  const envs = envList([...EVERY, ...ZOOM]);
  const pick = async (sql) => ctx.withPg(async (c) => (await c.query(sql)).rows[0]?.id ?? null);
  const base = `status = 'approved' AND is_active AND question_type = 'short_answer'`;
  const longQ = String(await pick(`SELECT id FROM questions WHERE ${base} ORDER BY length(question_text) DESC, id LIMIT 1`));
  const longE = String(await pick(`SELECT id FROM questions WHERE ${base} AND explanation IS NOT NULL ORDER BY length(explanation) DESC, id LIMIT 1`));
  // 혼자 하기 풀: 정답 띄어쓰기 빼고 6글자 이하(SOLO.ANSWER_MAX_CHARS) · 알가치 1 뺌 · 분야 있음
  const soloBase = `${base} AND length(replace(display_answer, ' ', '')) <= 6 AND COALESCE(worth_knowing, 2) <> 1`;
  const soloQ = String(await pick(`SELECT id FROM questions WHERE ${soloBase} ORDER BY length(question_text) DESC, id LIMIT 1`).catch(() => null));
  const soloE = String(await pick(`SELECT id FROM questions WHERE ${soloBase} AND explanation IS NOT NULL ORDER BY length(explanation) DESC, id LIMIT 1`).catch(() => null));
  const rows = ['| 엔진 | 크기 | 장면 | 문항 | 장면 기록 | 화면 스크롤 | 겹침 · 잘림 · 줄바뀜 · 칸 스크롤 | 넘김 점 / 다음 단추 | 판정 |', '|---|---|---|---|---|---|---|---|---|'];
  let n = 0, fail = 0;
  const judge = async (P, eng, en, sc, qid) => {
    n += 1;
    const s = await scene(P);
    const { m, bad } = await measure(P, false);
    const R = JSON.parse(await P.evaluate(REVEAL_JS));
    const dotsLine = R.card ? (R.dots ? `점 ${R.dots}${R.dotBad ? ` ✗ 잘림/가림 ${R.dotBad}` : ''}` : '') + (R.act ? ` 단추 ${R.act}${R.actBad ? ` ✗ ${R.actBad}` : ''}` : '') : '카드 없음';
    const dotsOk = R.card && !R.dotBad && !R.actBad && (R.dots === 3 || R.act > 0);
    const ok = !bad.length && dotsOk && R.reveal;
    if (!ok) fail += 1;
    const file = ['pc', 'm360s', 'pc-z125', 'pc-z150', 'ipadmini-l', 'fold-c'].includes(en) ? await shot(P, path.join(sdir(ROOT), 'reveal'), `reveal-${eng}-${en}-${sc}`) : null;
    rows.push(`| ${eng} | ${en} | ${sc} | ${qid} | ${sceneLine({ ...s, engine: eng, env: en }).split(' · ').slice(1, 2).join('')} | ${m.pageV}/${m.pageH} | ${bad.filter((b) => !/^스크롤/.test(b)).join(' · ') || 0} | ${dotsLine.trim() || '-'}${R.reveal ? '' : ' ✗ 공개 없음'} | ${ok ? '통과' : '✗'}${file ? ` · ${path.basename(file)}` : ''} |`);
  };
  for (const eng of engines()) for (const en of envs) {
    if (ENVS[en]?.form === 'phone' && ENVS[en].w > ENVS[en].h) continue;
    // 같이 하기 — 봇이 맞혀 정답 공개(정답자 줄 · 넘김 점)
    for (const [sc, qid] of [['quiz-긴문제', longQ], ['quiz-긴해설', longE]]) {
      let r = null;
      try {
        r = await rig(ctx, { kind: 'quiz', n: 3, engine: eng, env: en, tag: 'rv', chat: 6, nicks: [longNick(), longNick(), longNick()], pNick: longNick() });
        await fetch(`${BASE}/debug/next-questions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ roomId: r.room.code, ids: [qid] }) });
        if (!(await goScene(ctx, r, 'quiz'))) throw new Error('문제 화면 못 만남');
        await sleep(600);
        const ans = await ctx.withPg(async (c) => (await c.query(`SELECT answer_text FROM question_answers WHERE question_id = $1 ORDER BY is_primary DESC, id LIMIT 1`, [qid])).rows[0]?.answer_text ?? '');
        r.bots[1].emit('chat.send', { text: ans, epoch: r.bots[1].epoch ?? r.M.epoch });
        const got = await r.P.waitFor("document.querySelector('.q-foot .next-dots') !== null", 12000);
        if (!got) throw new Error('정답 공개 · 넘김 점 못 만남');
        await sleep(400);
        await judge(r.P, eng, en, sc, qid);
      } catch (e) { fail += 1; n += 1; rows.push(`| ${eng} | ${en} | ${sc} | ${qid} | 오류 ${String(e.message).slice(0, 80)} | | | | 미측정 |`); }
      finally { await r?.close().catch(() => {}); }
    }
    // 혼자 하기 — 포기 → 정답 + 해설(가장 긴 문제 → 가장 긴 해설)
    let P = null;
    try {
      P = await openPage(eng, en, 'rv-solo', { base: BASE });
      await signUpApi(P, BASE, `${ctx.ACCOUNT_PREFIX}_rs${stamp()}`.toLowerCase(), longNick());
      await P.goto(`${BASE}/`);
      const acc = await P.evaluate("fetch('/api/auth/me').then((r) => r.json()).then((j) => j?.account?.accountId ?? null)");
      await fetch(`${BASE}/debug/solo-next`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ accountId: acc, ids: [soloQ, soloE] }) });
      await P.goto(`${BASE}/`);
      await P.waitFor("document.querySelector('[data-gb-solo]') !== null", 10000);
      await P.tap('[data-gb-solo]');
      await P.waitFor("document.querySelector('[data-solo-start]') !== null", 8000);
      await P.tap('[data-solo-start]');
      for (const [sc, qid] of [['solo-긴문제', soloQ], ['solo-긴해설', soloE]]) {
        const okQ = await P.waitFor("document.querySelector('[data-solo-q]')?.dataset.soloPhase === 'question' && !!document.querySelector('[data-solo-q] .q-text')", 25000);
        if (!okQ) throw new Error(`혼자 하기 문제 못 만남(${sc})`);
        await sleep(500);
        for (let i = 0; i < 2; i += 1) { await P.evaluate("document.querySelector('[data-solo-giveup]')?.click()"); await sleep(350); }
        const okR = await P.waitFor("document.querySelector('[data-solo-q]')?.dataset.soloPhase !== 'question' && !!document.querySelector('[data-solo-reveal]')", 8000);
        if (!okR) throw new Error(`혼자 하기 공개 못 만남(${sc})`);
        // 일시정지 = 공개 화면 그대로 멈춤(다음 문제로 넘어가지 않게)
        await P.evaluate("document.querySelector('[data-solo-pause]')?.click()");
        await sleep(700);
        await judge(P, eng, en, sc, qid);
        await P.evaluate("document.querySelector('[data-solo-resume]')?.click()");
        await sleep(300);
        await P.evaluate("document.querySelector('[data-solo-next-btn]')?.click()");
      }
    } catch (e) { fail += 1; n += 1; rows.push(`| ${eng} | ${en} | solo | - | 오류 ${String(e.message).slice(0, 80)} | | | | 미측정 |`); }
    finally { await P?.close().catch(() => {}); }
  }
  rows.unshift(`R146 A7 정답 공개(${T}) — 칸 ${n} · 실패/미측정 ${fail} · 같이 하기 긴 문제 ${longQ} · 긴 해설 ${longE} · 혼자 하기 긴 문제 ${soloQ} · 긴 해설 ${soloE}`, '');
  writeTable(tdir(ROOT), `${T}-reveal${process.env.R146_SUFFIX ?? ''}.md`, rows);
  console.log(`[r146 reveal] ${T} 칸 ${n} 실패 ${fail}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// B — 묻는 창 [하는 일] 단추 색(빨강 · 보라 둘 · 주황 0) — 창을 실제로 열어 꼴(tone) · 계산된 바탕색 · 흰 글 대비(세 테마) · 사진
// ─────────────────────────────────────────────────────────────────────────────
const CONFIRM_JS = `JSON.stringify((() => {
  const m = [...document.querySelectorAll('.confirm-modal')].find((e) => e.getClientRects().length);
  if (!m) return null;
  const lum = (c) => { const v = (c.match(/[\\d.]+/g) || []).slice(0, 3).map(Number).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return Math.round(((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)) * 100) / 100; };
  // 투명 바탕(사무실 테마 = 테두리 단추)이면 실제로 뒤에 칠해진 바탕(가장 가까운 칠한 조상)과 잰다
  const bgOf = (e) => { for (let p = e; p; p = p.parentElement) { const c = getComputedStyle(p).backgroundColor; const a = (c.match(/[\\d.]+/g) || [])[3]; if (c && c !== 'transparent' && !(a !== undefined && Number(a) === 0)) return c; } return 'rgb(255, 255, 255)'; };
  const acts = [...m.querySelectorAll('.confirm-actions button:not([data-confirm-cancel])')].map((b) => { const cs = getComputedStyle(b); const bg = bgOf(b); return { label: b.innerText.trim(), tone: [...b.classList].filter((c) => c.startsWith('tone-')).join(' '), bg: cs.backgroundColor === bg ? bg : cs.backgroundColor + ' (뒤 ' + bg + ')', fg: cs.color, cr: ratio(bg, cs.color) }; });
  return { kind: m.dataset.kind ?? '', acts };
})())`;
const WANT_TONE = { logout: 'danger', 'kick-ban': 'danger', 'host-end': 'danger', 'kick-kick': 'danger', leave: 'danger', 'draw-giveup': 'danger', 'friend-delete': 'danger', 'photo-delete': 'danger', 'solo-quit': 'danger', 'switch-room': 'calm', 'kick-host': 'calm', 'host-skip': 'calm', 'draw-reroll': 'calm', 'quick-near': 'calm', 'quick-none': 'calm', 'gb-note': 'calm' };
async function partB(ctx) {
  const { ROOT, BASE, sleep } = ctx;
  const T = TAG();
  const envs = envList(['pc', 'm360']);
  const rows = ['| 엔진 | 크기 | 창(kind) | 테마 | [하는 일] 단추 | 꼴(tone) | 바탕색 | 글자 대비 | 판정 |', '|---|---|---|---|---|---|---|---|---|'];
  let n = 0, fail = 0;
  const seen = new Set();
  const look = async (P, eng, en, want) => {
    const ok0 = await P.waitFor(`document.querySelector('.confirm-modal[data-kind="${want}"]') !== null`, 4000);
    if (!ok0) { n += 1; fail += 1; rows.push(`| ${eng} | ${en} | ${want} | - | 창 못 엶 | | | | 미측정 |`); return; }
    await sleep(350);
    seen.add(want);
    for (const th of ['pastel', 'night', 'office']) {
      await P.evaluate(`document.documentElement.dataset.theme = ${JSON.stringify(th)}`);
      await sleep(200);
      const c = JSON.parse(await P.evaluate(CONFIRM_JS));
      for (const a of c?.acts ?? []) {
        n += 1;
        const okTone = a.tone === `tone-${WANT_TONE[want] ?? '?'}` || (WANT_TONE[want] === 'calm' && !/tone-(danger|warn)/.test(a.tone));
        const ok = okTone && !/warn/.test(a.tone) && a.cr >= 4.5;
        if (!ok) fail += 1;
        rows.push(`| ${eng} | ${en} | ${want} | ${th} | ${a.label.replace(/\s+/g, ' ')} | ${a.tone || '(기본 = calm 보라)'} | ${a.bg} | ${a.cr}:1 | ${ok ? '통과' : '✗'} |`);
      }
      await shot(P, path.join(sdir(ROOT), 'confirm'), `b-${eng}-${en}-${want}-${th}`);
    }
    await P.evaluate("document.documentElement.dataset.theme = 'pastel'");
    await P.evaluate("document.querySelector('.confirm-modal [data-confirm-cancel]')?.click()");
    await sleep(400);
  };
  for (const eng of engines()) for (const en of envs) {
    // 첫 화면 — 로그아웃 · 친구 지우기 · 혼자 하기 그만
    let P = null;
    try {
      P = await openPage(eng, en, 'b-home', { base: BASE });
      const st = stamp();
      await signUpApi(P, BASE, `${ctx.ACCOUNT_PREFIX}_bh${st}`.toLowerCase(), `색창${st}`.slice(0, 10));
      await P.goto(`${BASE}/`);
      const me = await P.evaluate("fetch('/api/auth/me').then((r) => r.json()).then((j) => j?.account?.accountId ?? null)");
      // 친구 하나(검사 DB 에 바로 — 친구 신청 길은 R043 검사가 본다)
      const fr = await openPage(eng, en, 'b-friend', { base: BASE });
      await signUpApi(fr, BASE, `${ctx.ACCOUNT_PREFIX}_bf${st}`.toLowerCase(), `친구${st}`.slice(0, 10));
      await fr.goto(`${BASE}/`);
      const fid = await fr.evaluate("fetch('/api/auth/me').then((r) => r.json()).then((j) => j?.account?.accountId ?? null)");
      await fr.close();
      await ctx.withPg((c) => c.query(`INSERT INTO friendships (requester_id, addressee_id, status, accepted_at) VALUES ($1, $2, 'accepted', now()) ON CONFLICT DO NOTHING`, [me, fid]));
      await P.goto(`${BASE}/`);
      await P.waitFor("document.querySelector('[data-gb-together]') !== null", 10000);
      await sleep(500);
      await P.tap('#gb-menu-btn');
      await P.waitFor("document.querySelector('[data-menu=\"logout\"]') !== null", 4000);
      await P.tap('[data-menu="logout"]');
      await look(P, eng, en, 'logout');
      await P.pw.keyboard.press('Escape').catch(() => {});
      await sleep(300);
      await P.evaluate("document.querySelector('#friends-btn')?.click()");
      await P.waitFor("document.querySelector('.friends-pop button[aria-label$=\"친구 삭제\"]') !== null", 5000);
      await P.evaluate("document.querySelector('.friends-pop button[aria-label$=\"친구 삭제\"]')?.click()");
      await look(P, eng, en, 'friend-delete');
      await P.pw.keyboard.press('Escape').catch(() => {});
      await sleep(300);
      await P.goto(`${BASE}/`);
      await P.waitFor("document.querySelector('[data-gb-solo]') !== null", 10000);
      await P.tap('[data-gb-solo]');
      await P.waitFor("document.querySelector('[data-solo-start]') !== null", 8000);
      await P.tap('[data-solo-start]');
      await P.waitFor("document.querySelector('[data-solo-q]')?.dataset.soloPhase === 'question'", 20000);
      await P.evaluate("document.querySelector('.solo-quit')?.click()");
      await look(P, eng, en, 'solo-quit');
    } catch (e) { n += 1; fail += 1; rows.push(`| ${eng} | ${en} | 첫 화면 | 오류 ${String(e.message).slice(0, 80)} | | | | | 미측정 |`); }
    finally { await P?.close().catch(() => {}); }
    // 방 — 사람 = 방장(넘겨받음): 내보내기 · 차단 · 방 나가기 · 문제 넘기기 · 게임 끝내기
    let r = null;
    try {
      r = await rig(ctx, { kind: 'quiz', n: 3, engine: eng, env: en, tag: 'bq' });
      r.M.emit('host.transfer', { accountId: r.hId });
      await sleep(900);
      const bid = r.bots[1].snap?.me?.accountId ?? (await ctx.withPg(async (c) => (await c.query(`SELECT id FROM accounts WHERE nickname = $1 ORDER BY id DESC LIMIT 1`, [r.bots[1].nick ?? ''])).rows[0]?.id ?? null));
      const openKick = async (act) => {
        await r.P.evaluate(`(() => { const s = [...document.querySelectorAll('.seat-card.pickable, [data-person]')].find((e) => e.closest('.seat-card') && !e.closest('.seat-card').classList.contains('mine')); (s?.closest('.seat-card') ?? s)?.click(); })()`);
        await r.P.waitFor(`document.querySelector('.person-card [data-act="${act}"]') !== null`, 4000);
        await r.P.evaluate(`document.querySelector('.person-card [data-act="${act}"]')?.click()`);
      };
      void bid;
      await openKick('kick');
      await look(r.P, eng, en, 'kick-kick');
      await closeTopB(r.P);
      await openKick('ban');
      await look(r.P, eng, en, 'kick-ban');
      await closeTopB(r.P);
      await r.P.evaluate("document.querySelector('button[aria-label=\"나가기\"]')?.click()");
      await look(r.P, eng, en, 'leave');
      // 판 — 사람(방장)이 시작
      // 방장이 된 사람이 시작(화면 단추)
      await r.P.evaluate("document.querySelector('[data-start-btn]')?.click()");
      const started = await r.P.waitFor("document.querySelector('.question-card .q-text') !== null", 25000);
      if (started) {
        await sleep(600);
        await r.P.evaluate("document.querySelector('[data-host-next]')?.click()");
        await look(r.P, eng, en, 'host-skip');
        await r.P.evaluate("window.dispatchEvent(new CustomEvent('qw:host-end'))");
        await look(r.P, eng, en, 'host-end');
      } else { n += 1; fail += 1; rows.push(`| ${eng} | ${en} | host-skip · host-end | 게임 시작 못 함 | | | | | 미측정 |`); }
    } catch (e) { n += 1; fail += 1; rows.push(`| ${eng} | ${en} | 방 | 오류 ${String(e.message).slice(0, 80)} | | | | | 미측정 |`); }
    finally { await r?.close().catch(() => {}); r = null; }
    // 캐치 — 그리는 사람: 다른 제시어 · 포기
    try {
      r = await rig(ctx, { kind: 'draw', n: 3, engine: eng, env: en, tag: 'bd' });
      if (await goScene(ctx, r, 'drawer')) {
        // 다른 제시어는 그린 것이 있을 때만 묻는다(DrawStage onReroll) — 한 획 긋고
        { const b = JSON.parse(await r.P.evaluate("JSON.stringify((() => { const q = document.querySelector('[data-draw-canvas]').getBoundingClientRect(); return { x: q.left + q.width * 0.3, y: q.top + q.height * 0.5, x2: q.left + q.width * 0.6 }; })())"));
          if (r.P.env.touch) await r.P.pw.touchscreen.tap(b.x, b.y); else { await r.P.pw.mouse.move(b.x, b.y); await r.P.pw.mouse.down(); await r.P.pw.mouse.move(b.x2, b.y, { steps: 5 }); await r.P.pw.mouse.up(); }
          await sleep(500); }
        await r.P.evaluate("document.querySelector('[data-draw-reroll]')?.click()");
        await look(r.P, eng, en, 'draw-reroll');
        // 휴대폰 꼴은 [⋯] 안에 있다
        if (!(await r.P.evaluate("!!document.querySelector('[data-draw-giveup-btn]')"))) { await r.P.evaluate("document.querySelector('[data-draw-more-btn]')?.click()"); await sleep(400); }
        await r.P.evaluate("document.querySelector('[data-draw-giveup-btn]')?.click()");
        await look(r.P, eng, en, 'draw-giveup');
      } else { n += 1; fail += 1; rows.push(`| ${eng} | ${en} | 캐치 | 그리는 차례 못 만남 | | | | | 미측정 |`); }
    } catch (e) { n += 1; fail += 1; rows.push(`| ${eng} | ${en} | 캐치 | 오류 ${String(e.message).slice(0, 80)} | | | | | 미측정 |`); }
    finally { await r?.close().catch(() => {}); r = null; }
  }
  rows.unshift(`R146 B 묻는 창 단추 색(${T}) — 단추 칸 ${n} · 실패/미측정 ${fail} · 연 창 ${[...seen].join(' ')}`, '', '기대: 빨강(tone-danger) = 로그아웃 · 차단 · 게임 끝내기 · 내보내기 · 방 나가기 · 캐치 포기 · 친구 지우기 · 사진 지우기 · 혼자 하기 그만 / 보라(tone-calm · 기본) = 방장 넘기기 · 문제 넘기기 · 다른 제시어 · 방 옮기기 · 빠른 입장 · 공방 알림 · 주황(tone-warn) 0 · 흰 글 대비 4.5:1 이상', '');
  writeTable(tdir(ROOT), `${T}-b${process.env.R146_SUFFIX ?? ''}.md`, rows);
  console.log(`[r146 b] ${T} 칸 ${n} 실패 ${fail}`);
}
async function closeTopB(P) {
  await P.evaluate("document.querySelector('.confirm-modal [data-confirm-cancel]')?.click()");
  await new Promise((r) => setTimeout(r, 300));
  await P.pw.keyboard.press('Escape').catch(() => {});
  await new Promise((r) => setTimeout(r, 300));
}

// ─────────────────────────────────────────────────────────────────────────────
// C — 태블릿 가로 + 캐치 + 내가 그리는 차례 + 키보드: 그림판 · 도구 줄을 건드리면 키보드가 내려간다(전이 표) · 다른 꼴은 그대로(내리지 않음)
// ─────────────────────────────────────────────────────────────────────────────
const BOARD_JS = `JSON.stringify((() => {
  const c = document.querySelector('[data-draw-canvas]'); const r = c ? c.getBoundingClientRect() : null;
  const a = document.activeElement;
  return { board: r ? { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) } : null, focus: !!a && /INPUT|TEXTAREA/.test(a.tagName), kbOpen: document.documentElement.classList.contains('kb-open'), form: document.documentElement.dataset.form ?? null, hash: window.__drawGridHash ? window.__drawGridHash() : null, drops: Number(document.documentElement.dataset.kbBoardDrop ?? 0), tool: document.querySelector('[data-draw-tools]')?.dataset.tool ?? null };
})())`;
async function partC(ctx) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  const envs = envList(['ipadmini-l', 'ipad-l', 'tab-l', 'ipadmini-p', 'fold', 'm360']);
  const rows = ['| 엔진 | 크기 | 꼴 | 역할 | 길 | 그림판(전 → 뒤) | 키보드 · 초점 | 그림(획) | 기대 | 판정 |', '|---|---|---|---|---|---|---|---|---|---|'];
  let n = 0, fail = 0;
  const fmt = (b) => (b ? `${b.w}×${b.h}@${b.y}` : '-');
  const tapCanvas = async (P) => {
    const box = await P.evaluate("JSON.stringify((() => { const r = document.querySelector('[data-draw-canvas]').getBoundingClientRect(); return { x: r.left + r.width * 0.4, y: r.top + r.height * 0.5, x2: r.left + r.width * 0.7 }; })())").then(JSON.parse);
    if (P.env.touch) { await P.pw.touchscreen.tap(box.x, box.y); }
    else { await P.pw.mouse.move(box.x, box.y); await P.pw.mouse.down(); await P.pw.mouse.move(box.x2, box.y, { steps: 6 }); await P.pw.mouse.up(); }
    await sleep(250);
  };
  // 사람 키보드 흉내: 초점이 빠지면 키보드가 내려간다(사파리 · 안드로이드)
  const settleKb = async (P) => { const f = await P.evaluate("(() => { const a = document.activeElement; return !!a && /INPUT|TEXTAREA/.test(a.tagName); })()"); if (!f && P.kbState?.h) await kb(P, 0, 0); await sleep(500); };
  const row = (eng, en, form, role, path0, a, b, expect, ok, extra = '') => { n += 1; if (!ok) fail += 1; rows.push(`| ${eng} | ${en} | ${form} | ${role} | ${path0} | ${fmt(a.board)} → ${fmt(b.board)} | ${b.kbOpen ? '○' : '×'} · 초점 ${b.focus ? '○' : '×'} | ${a.hash === b.hash ? '그대로' : '바뀜'}${extra} | ${expect} | ${ok ? '통과' : '✗'} |`); };
  for (const eng of engines()) for (const en of envs) {
    for (const role of ['drawer', 'guesser']) {
      if (role === 'guesser' && !['ipadmini-l', 'tab-l'].includes(en)) continue;
      let r = null;
      try {
        r = await rig(ctx, { kind: 'draw', n: 3, engine: eng, env: en, tag: 'c6' });
        if (!(await goScene(ctx, r, role))) throw new Error('장면 못 만남');
        const P = r.P;
        await sleep(800);
        const s0 = JSON.parse(await P.evaluate(BOARD_JS));
        const land = s0.form === 'tablet-land';
        const drawer = role === 'drawer';
        // ① 키보드 올림
        await kbUp(P, '[data-chat-input]');
        await sleep(600);
        const s1 = JSON.parse(await P.evaluate(BOARD_JS));
        row(eng, en, s0.form, role, '① 키보드 올림', s0, s1, '키보드 ○', s1.kbOpen && s1.focus);
        // ② 그림판에 닿음
        await tapCanvas(P);
        await settleKb(P);
        const s2 = JSON.parse(await P.evaluate(BOARD_JS));
        if (land && drawer) {
          const back = s2.board && s0.board && Math.abs(s2.board.w - s0.board.w) <= 1 && Math.abs(s2.board.y - s0.board.y) <= 1;
          row(eng, en, s0.form, role, '② 그림판 닿음', s1, s2, '키보드 내림 · 그림판 = 키보드 없는 크기 ±1 · 닿은 획 안 그림(튐 없음)', !s2.kbOpen && !s2.focus && back && s2.hash === s1.hash, ` · 내린 수 ${s2.drops}`);
        } else {
          // 바꾸지 않는 꼴(맞히는 사람 · 휴대폰 · 태블릿 세로 · 폴드) — 기대 = 옛 빌드와 같은 결과(R146_TAG=before 표와 scripts/r146-cmp-c.mjs 로 견줌) · 새 길(내린 수)이 0 이어야
          row(eng, en, s0.form, role, '② 그림판 닿음', s1, s2, '옛 빌드와 같음(새 길 안 탐 — 내린 수 0)', s2.drops === 0, ` · 내린 수 ${s2.drops}`);
        }
        // ③ 입력칸 다시 누름 → 올라옴 · 그림 그대로
        if (land && drawer) {
          await kbUp(P, '[data-chat-input]');
          await sleep(600);
          const s3 = JSON.parse(await P.evaluate(BOARD_JS));
          const same = s3.board && s1.board && Math.abs(s3.board.w - s1.board.w) <= 1;
          row(eng, en, s0.form, role, '③ 입력칸 다시 누름', s2, s3, '키보드 ○ · 그림판 = ① 크기 ±1 · 그림 그대로', s3.kbOpen && s3.focus && same && s3.hash === s2.hash);
          // ④ 도구 단추(지우개) — 단추 일은 되고 키보드는 내림
          await P.evaluate("document.querySelector('[data-draw-tool=\"eraser\"]')?.click()");
          await settleKb(P);
          const s4 = JSON.parse(await P.evaluate(BOARD_JS));
          row(eng, en, s0.form, role, '④ 도구 단추(지우개)', s3, s4, '지우개로 바뀜 · 키보드 내림', s4.tool === 'eraser' && !s4.kbOpen && !s4.focus);
          await P.evaluate("document.querySelector('[data-draw-tool=\"pen\"]')?.click()");
          // ⑤ 키보드 올린 채 세로로 돌림 → 그림판 닿음 = 내리지 않음(세로) → 다시 가로
          await kbUp(P, '[data-chat-input]');
          await sleep(400);
          if (pairOfEnv(en)) {
            await rotateP(P);
            const s5a = JSON.parse(await P.evaluate(BOARD_JS));
            await tapCanvas(P);
            await settleKb(P);
            const s5 = JSON.parse(await P.evaluate(BOARD_JS));
            row(eng, `${en}→${P.envName}`, s5a.form, role, '⑤ 키보드 올린 채 세로로 → 그림판 닿음', s5a, s5, '세로 = 키보드 그대로', s5.form !== 'tablet-land' && s5.kbOpen && s5.focus);
            await rotateP(P);
            await sleep(400);
            await tapCanvas(P);
            await settleKb(P);
            const s6 = JSON.parse(await P.evaluate(BOARD_JS));
            const back6 = s6.board && s0.board && Math.abs(s6.board.w - s0.board.w) <= 1;
            row(eng, `${P.envName}`, s6.form, role, '⑥ 다시 가로 → 그림판 닿음', s5, s6, '키보드 내림 · 그림판 = 키보드 없는 크기 ±1', !s6.kbOpen && back6);
          }
        }
        await shot(P, path.join(sdir(ROOT), 'c'), `c-${eng}-${en}-${role}`);
      } catch (e) { n += 1; fail += 1; rows.push(`| ${eng} | ${en} | - | ${role} | 오류 ${String(e.message).slice(0, 80)} | | | | | 미측정 |`); }
      finally { await r?.close().catch(() => {}); }
    }
  }
  rows.unshift(`R146 C 태블릿 가로 그림판 → 키보드 내림(${T}) — 칸 ${n} · 실패/미측정 ${fail} · 키보드 흉내(visualViewport 대체 — 초점이 빠지면 흉내 키보드도 내림 · 실기기는 찬종 A 경로)`, '');
  writeTable(tdir(ROOT), `${T}-c${process.env.R146_SUFFIX ?? ''}.md`, rows);
  console.log(`[r146 c] ${T} 칸 ${n} 실패 ${fail}`);
}
const pairOfEnv = (name) => (name.endsWith('-p') ? name.slice(0, -2) + '-l' : name.endsWith('-l') ? name.slice(0, -2) + '-p' : null);
async function rotateP(P) {
  const to = pairOfEnv(P.envName);
  const e = ENVS[to];
  const had = P.kbState?.h ?? 0;
  await P.pw.setViewportSize({ width: e.w, height: e.h });
  P.envName = to; P.env = e;
  await new Promise((r) => setTimeout(r, 600));
  if (had > 0) await kb(P, e.kb ?? had);
  await new Promise((r) => setTimeout(r, 600));
}

// ─────────────────────────────────────────────────────────────────────────────
// kbsheet — 키보드가 뜬 모든 게임 화면을 한 장에 나란히(통일성 ④) + 칸마다 무너짐 측정(A2 — 미니게임 입력 여섯 · 그리는 판 · OX · 블랙잭 · 반응속도)
//   입력칸이 판 안에 있는 게임(사진 · 가격 · 어림 · 찍은 해 · 많이 말하기 · 안 겹치게 · 타자)은 그 입력칸에 초점을 둔다
// ─────────────────────────────────────────────────────────────────────────────
const KB_SCENES = ['quiz', 'song', 'solo', 'draw-guess', 'draw-draw', 'liar', 'mg-photo-play', 'mg-price-play', 'mg-estimate-play', 'mg-photoyear-play', 'mg-many-play', 'mg-unique-play', 'mg-typing-play', 'mg-ox-play', 'mg-angle-play', 'mg-circle-play', 'mg-blackjack-play', 'mg-reaction-play'];
const BOARD_SIZE_JS = `JSON.stringify((() => { const c = document.querySelector('.mg-card'); if (!c) return null; const els = [...c.querySelectorAll('canvas, svg, .ox-btn, .bj-felt, .reaction-pad, .react-pad, button.reaction')].filter((e) => e.getClientRects().length); const big = els.map((e) => e.getBoundingClientRect()).sort((a, b) => b.width * b.height - a.width * a.height)[0]; return big ? Math.round(big.width) + '×' + Math.round(big.height) : null; })())`;
async function partKbsheet(ctx) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  const envs = envList(['m360', 'm360s']);
  const scenes = process.env.R146_SCENES ? process.env.R146_SCENES.split(',') : KB_SCENES;
  const rows = ['| 엔진 | 크기 | 장면 | 장면 기록 | 판 큰 칸(그림판 · 단추) | 걸린 것 |', '|---|---|---|---|---|---|'];
  let n = 0, fail = 0;
  const dir = path.join(sdir(ROOT), 'kbsheet');
  for (const eng of engines()) for (const en of envs) {
    const shots = [];
    for (const scn of scenes) {
      let S = null;
      try {
        S = await openScene(ctx, eng, en, scn);
        if (!S.ok) throw new Error('장면 못 엶');
        const own = await S.P.evaluate("!!document.querySelector('.mg-card input:not([type=range]):not([disabled]), .mg-card textarea')");
        await kbUp(S.P, own ? '.mg-card input:not([type=range]):not([disabled]), .mg-card textarea' : '[data-chat-input], [data-solo-input]');
        await sleep(700);
        const s = await scene(S.P);
        const { bad } = await measure(S.P, true);
        const board = scn.startsWith('mg-') ? JSON.parse(await S.P.evaluate(BOARD_SIZE_JS)) : null;
        n += 1;
        if (bad.length) fail += 1;
        rows.push(`| ${eng} | ${en} | ${scn}${own ? '(판 입력칸)' : ''} | ${sceneLine({ ...s, engine: eng, env: en }).split(' · ').slice(1).join(' · ')} | ${board ?? '-'} | ${bad.join(' · ') || '통과'} |`);
        shots.push([scn, await shot(S.P, dir, `${eng}-${en}-${scn}`)]);
      } catch (e) { n += 1; fail += 1; rows.push(`| ${eng} | ${en} | ${scn} | 오류 ${String(e.message).slice(0, 80)} | | 미측정 |`); }
      finally { await S?.close().catch(() => {}); }
    }
    // 한 장에 나란히(6 열)
    if (shots.length) {
      const pw = await import('playwright');
      const b = await pw.chromium.launch({ headless: true });
      try {
        const W = ENVS[en].w;
        const html = `<html><body style="margin:0;padding:10px;background:#ccc;font:13px sans-serif;display:grid;grid-template-columns:repeat(6, ${W}px);gap:10px">${shots.map(([nm, f]) => `<div><div style="color:#222;margin:0 0 3px">${nm}</div><img src="data:image/png;base64,${readFileSync(f).toString('base64')}" style="display:block;width:${W}px;outline:1px solid #888"></div>`).join('')}</body></html>`;
        const pg = await b.newPage({ viewport: { width: 6 * W + 70, height: 400 } });
        await pg.setContent(html);
        mkdirSync(path.join(sdir(ROOT), '..', 'look'), { recursive: true });
        await pg.screenshot({ path: path.join(sdir(ROOT), '..', 'look', `kbsheet-${T}-${eng}-${en}.png`), fullPage: true });
        await pg.close();
      } finally { await b.close(); }
    }
  }
  rows.unshift(`R146 키보드가 뜬 모든 게임(${T}) — 칸 ${n} · 걸림/미측정 ${fail} · 한 장 사진 docs/design/r146/look/kbsheet-${T}-<엔진>-<크기>.png`, '');
  writeTable(tdir(ROOT), `${T}-kbsheet${process.env.R146_SUFFIX ?? ''}.md`, rows);
  console.log(`[r146 kbsheet] ${T} 칸 ${n} 걸림 ${fail}`);
}

export async function r146Flow(ctx, partArg) {
  const parts = partArg.split(',');
  mkdirSync(tdir(ctx.ROOT), { recursive: true });
  try {
    if (parts.includes('probe')) await partProbe(ctx);
    if (parts.includes('reveal')) await partReveal(ctx);
    if (parts.includes('b')) await partB(ctx);
    if (parts.includes('c')) await partC(ctx);
    if (parts.includes('kbsheet')) await partKbsheet(ctx);
  } finally {
    await closeAll();
  }
}
void ENVS; void kbDown;
