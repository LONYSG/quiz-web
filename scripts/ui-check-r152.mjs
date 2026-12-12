// =============================================================================
// ★★★ R152 B — 사람 이름 색(--p0~p9) 대비 · 10명 방
//   `ui-check --r152=b` · R152_TAG=before|after · R143_ENGINE=chromium|webkit|both · R152_ENVS=… · R152_THEMES=…
//   고치기 전 빌드 = CLIENT_DIST=tmp/r152/dist-before · 표 tmp/r152/<tag>-b.md · 사진 docs/design/r152/look/<tag>/b-*
//   장면: 대기 방 10명(자리 카드 · 채팅 10명) · 퀴즈 정답 공개 10명(자리 순위 · 채팅) · 결과 10명(순위 줄) · 라이어 10명(설명 줄)
//   잣대 = R150 C 대비(CONTRAST_JS · R152 C 그라데이션 끝점 포함) — 사람 색으로 칠한 글(이름 · 프사 글)만 골라 4.5(큰 글 3) 아래 짝을 센다
//   + 그 장면의 다른 대비 걸림도 같이 센다(사람 색이 바뀌어 다른 것이 새로 걸리지 않았나)
// =============================================================================
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { shot, writeTable } from './ui-check-pw.mjs';
import { rig, goScene, engines } from './ui-check-r143.mjs';
import { CONTRAST_JS } from './ui-check-r150.mjs';

export const TAG = () => process.env.R152_TAG ?? 'after';
// R153 B — 다음 판이 같은 잣대로 잴 때 표 · 사진 폴더를 판 이름으로(R152_DIR=r153 → tmp/r153 · docs/design/r153/look/<tag>)
const RD = () => process.env.R152_DIR ?? 'r152';
const tdir = (ROOT) => path.join(ROOT, 'tmp', RD());
const sdir = (ROOT) => path.join(ROOT, 'docs', 'design', RD(), 'look', TAG());
const listOr = (k, def) => (process.env[k] ? process.env[k].split(',') : def);
const THEME_JS = (th) => `(() => { try { localStorage.setItem('qw.theme.v1', '${th}'); } catch {} document.documentElement.dataset.theme = '${th}'; window.dispatchEvent(new CustomEvent('qw:theme', { detail: '${th}' })); return document.documentElement.dataset.theme; })()`;
// 그 테마의 사람 색 열(계산된 값) — 글 색이 이 중 하나면 사람 색 글
const PCOL_JS = `JSON.stringify((() => { const cs = getComputedStyle(document.documentElement); return Array.from({ length: 10 }, (_, i) => cs.getPropertyValue('--p' + i).trim().toLowerCase()); })())`;
const WAIT_ANIM = "Promise.race([Promise.all(document.getAnimations().filter((a) => a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming?.().endTime)).map((a) => a.finished.catch(() => {}))), new Promise((r) => setTimeout(r, 3000))]).then(() => true)";
const norm = (h) => (h.length === 4 ? '#' + [...h.slice(1)].map((c) => c + c).join('') : h).toLowerCase();
const near = (a, b) => { const x = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)), y = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16)); return x.every((v, i) => Math.abs(v - y[i]) <= 3); };

// ★★★ R155 B ② — 한 화면에 같이 나오는 사람 색 글 ↔ 뜻 색(--warn · --ok · --bad 글 · --ok 바탕) — 짝마다 가장 가까운 두 상자의 거리(px)와 예
//   R152_MEAN=1 일 때만 · 표 <tag>-b-mean.md
const MEAN_JS = "JSON.stringify((() => {" +
  "const cs = getComputedStyle(document.documentElement); const v = (k) => cs.getPropertyValue(k).trim().toLowerCase();" +
  "const hex = (c) => { const m = c.match(/rgba?\\(([^)]+)\\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); if (p.length > 3 && p[3] < 0.95) return null; return '#' + p.slice(0, 3).map((x) => Math.round(x).toString(16).padStart(2, '0')).join(''); };" +
  "const nm = (h) => (h && h.length === 4 ? '#' + [...h.slice(1)].map((c) => c + c).join('') : h);" +
  "const P = Array.from({ length: 10 }, (_, i) => nm(v('--p' + i))); const M = { warn: nm(v('--warn')), ok: nm(v('--ok')), bad: nm(v('--bad')) };" +
  "const near = (a, b) => { if (!a || !b) return false; const x = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)), y = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16)); return x.every((q, i) => Math.abs(q - y[i]) <= 3); };" +
  "const per = [], mean = [];" +
  "for (const el of document.querySelectorAll('body *')) {" +
  "  const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim()); const st = getComputedStyle(el);" +
  "  if (st.visibility !== 'visible' || st.display === 'none' || +st.opacity < 0.5) continue; const r = el.getBoundingClientRect(); if (r.width < 1 || r.height < 1 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue;" +
  "  const box = [r.left, r.top, r.right, r.bottom]; const txt = (el.textContent || '').trim().slice(0, 16);" +
  "  const fg = hex(st.color), bg = hex(st.backgroundColor);" +
  "  if (own) { const pi = P.findIndex((p) => p !== M.warn && p !== M.ok && p !== M.bad ? near(fg, p) : near(fg, p) && el.closest('.nick, .avatar, .fit-text, .winner-name, .chat-nick, [class*=nick]')); if (pi >= 0 && !(near(fg, M.warn) && !el.closest('[class*=nick], .avatar, .winner-name')) && !(near(fg, M.ok) && !el.closest('[class*=nick], .avatar, .winner-name'))) per.push({ pi, box, txt });" +
  "    for (const k of ['warn', 'ok', 'bad']) if (near(fg, M[k]) && !el.closest('[class*=nick], .avatar, .winner-name')) mean.push({ k: k + ' 글', box, txt }); }" +
  "  if (near(bg, M.ok)) mean.push({ k: 'ok 바탕', box, txt });" +
  "}" +
  "const gap = (a, b) => { const dx = Math.max(0, a[0] - b[2], b[0] - a[2]), dy = Math.max(0, a[1] - b[3], b[1] - a[3]); return Math.round(Math.hypot(dx, dy)); };" +
  "const best = {};" +
  "for (const p of per) for (const m of mean) { const k = 'p' + p.pi + ' ↔ ' + m.k; const d = gap(p.box, m.box); if (!best[k] || d < best[k].d) best[k] = { d, a: p.txt, b: m.txt }; }" +
  "return { P, M, nPer: per.length, nMean: mean.length, best };" +
  "})())";

async function partB(ctx) {
  const { ROOT, sleep } = ctx;
  const T = TAG();
  mkdirSync(sdir(ROOT), { recursive: true });
  const rows = ['| 엔진 | 크기 | 장면 | 테마 | 사람 색 글 수 | 사람 색 걸린 짝 · 가장 낮은 값 | 다른 대비 걸림 | 화면 스크롤 | 판정 |', '|---|---|---|---|---|---|---|---|---|'];
  const pairAll = new Map();
  const meanRows = [];
  let n = 0, fail = 0;
  const themes = listOr('R152_THEMES', ['pastel', 'night', 'office']);
  const measure = async (P, eng, en, scene) => {
    // ★ R155 B — 후보 색 사진: R152_VARS='--p1=#a74601'(쉼표로 여럿) → 뿌리 요소 style 로 덮어 칠함(CSSOM — CSP 걸림 없음 · 빌드 없이 · R152_THEMES=pastel 로만)
    if (process.env.R152_VARS) await P.evaluate("(() => { const d = document.documentElement; " + process.env.R152_VARS.split(',').map((kv) => { const [k, v] = kv.split('='); return `d.style.setProperty(${JSON.stringify(k)}, ${JSON.stringify(v)});`; }).join(' ') + " return true; })()");
    for (const th of themes) {
      await P.evaluate(THEME_JS(th));
      await sleep(350);
      await P.evaluate(WAIT_ANIM).catch(() => {});
      const pcol = JSON.parse(await P.evaluate(PCOL_JS)).map(norm);
      const d = JSON.parse(await P.evaluate(CONTRAST_JS));
      // 사람 색 글: pairs 에서 글 색이 사람 색 열 중 하나(투명도 1)인 것 — 이름 · 프사 글(흰 글 / 사람 색 바탕)
      let pn = 0; const pf = [];
      for (const [k, v] of Object.entries(d.pairs)) {
        const m = k.match(/^글 (#[0-9a-f]{6}) \/ (#[0-9a-f]{6})$/); if (!m) continue;
        const fgP = pcol.findIndex((p) => near(m[1], p)), bgP = pcol.findIndex((p) => near(m[2], p));
        if (fgP < 0 && bgP < 0) continue;
        pn += 1;
        const key = `${th} | ${fgP >= 0 ? 'p' + fgP + ' 글' : 'p' + bgP + ' 바탕(프사)'} | ${m[1]} / ${m[2]}`;
        const o = pairAll.get(key) ?? { min: 99, need: v[1], ex: new Set(), sc: new Set() }; o.min = Math.min(o.min, v[0]); o.ex.add(v[2]); o.sc.add(scene); pairAll.set(key, o);
        if (v[0] < v[1]) pf.push(`${fgP >= 0 ? 'p' + fgP : 'p' + bgP + '바탕'} ${v[0]}`);
      }
      const other = d.fails.filter((f) => !(f.anim && f.o < 0.95)).filter((f) => !(pcol.some((p) => near(f.fg, p) || near(f.bg, p))));
      const sc = JSON.parse(await P.evaluate('JSON.stringify({ v: document.scrollingElement.scrollHeight > innerHeight + 1, h: document.scrollingElement.scrollWidth > innerWidth + 1 })'));
      n += 1;
      const bad = [...(pf.length ? [`사람 색 ${pf.length}`] : []), ...(other.length ? [`다른 대비 ${other.length}`] : []), ...(sc.v || sc.h ? ['화면 스크롤'] : [])];
      if (bad.length) fail += 1;
      rows.push(`| ${eng} | ${en} | ${scene} | ${th} | ${pn} | ${pf.length ? pf.slice(0, 8).join(' · ') : '0'} | ${other.length ? other.slice(0, 3).map((f) => `${f.el} '${f.text}' ${f.ratio}<${f.need} ${f.fg}/${f.bg}`).join(' · ') : '0'} | ${sc.v ? '세로★' : '0'}/${sc.h ? '가로★' : '0'} | ${bad.length ? '✗ ' + bad.join(' · ') : '통과'} |`);
      if (process.env.R152_MEAN && th !== 'office') { const mm = JSON.parse(await P.evaluate(MEAN_JS)); meanRows.push({ eng, en, scene, th, mm }); }
      if (th !== 'office') await shot(P, sdir(ROOT), `b-${scene}-${th}-${eng}-${en}`);
    }
    await P.evaluate(THEME_JS('pastel'));
  };
  const allChat = async (r, k) => { for (let i = 0; i < r.bots.length; i += 1) { r.bots[i].emit('chat.send', { text: `${k} ${i + 1}번 인사`, epoch: r.bots[i].epoch ?? null }); await sleep(70); } };
  for (const eng of engines()) for (const en of listOr('R152_ENVS', ['pc', 'm360s'])) {
    // ① 대기 방 10명 → ② 퀴즈 정답 공개 → ③ 결과
    let r = null;
    try {
      r = await rig(ctx, { kind: 'quiz', n: 10, engine: eng, env: en, tag: `p${n % 10}q`, chat: 0 });
      await allChat(r, '대기');
      await r.P.evaluate("document.querySelector('[data-chat-input]') && (document.querySelector('[data-chat-input]').blur(), true)");
      await sleep(900);
      await measure(r.P, eng, en, 'lobby10');
      await goScene(ctx, r, 'quiz');
      await sleep(600);
      const text = await r.P.evaluate("document.querySelector('.q-text')?.dataset.text ?? ''");
      const ans = await ctx.withPg(async (c) => (await c.query(`SELECT qa.answer_text FROM question_answers qa JOIN questions q ON q.id = qa.question_id WHERE q.question_text = $1 ORDER BY qa.is_primary DESC, qa.id LIMIT 1`, [text])).rows[0]?.answer_text ?? '');
      // 여럿이 채팅(오답 · 정답) — 이름 색이 채팅 칸에 고루 깔리게
      for (let i = 1; i < r.bots.length; i += 1) { r.bots[i].emit('chat.send', { text: i === r.bots.length - 1 ? ans : `아마 ${i}번?`, epoch: r.bots[i].epoch ?? r.M.epoch }); await sleep(80); }
      await r.P.waitFor("document.querySelector('.q-foot .next-dots') !== null", 9000);
      await sleep(500);
      await measure(r.P, eng, en, 'reveal10');
      r.M.emit('host.forceEnd', {});
      await r.P.waitFor("document.querySelector('.result-card') !== null", 10000);
      await sleep(900);
      await measure(r.P, eng, en, 'result10');
    } catch (e) { n += 1; fail += 1; rows.push(`| ${eng} | ${en} | 퀴즈 10명 | — | | 오류 ${String(e.message).split('\n')[0].slice(0, 90)} | | | 미측정 |`); }
    finally { await r?.close().catch(() => {}); }
    // ④ 라이어 10명 — 남 차례(설명 줄 10개)
    let L = null;
    try {
      L = await rig(ctx, { kind: 'liar', n: 10, engine: eng, env: en, tag: `p${n % 10}l`, chat: 0 });
      L.M.emit('lobby.updateSettings', { questionCount: 5, mode: 'liar', minigameRounds: 2, liarMode: 'basic', liarLaps: 1 });
      await sleep(400);
      L.M.emit('game.start', {});
      if (!(await L.P.waitFor("document.querySelector('.liar-card') !== null", 15000))) throw new Error('라이어 안 열림');
      L.M.emit('liar.testNextLiar', { target: L.bots.at(-1).snap?.me?.accountId });
      L.M.emit('liar.testFirstSpeaker', { target: L.bots[1].snap?.me?.accountId });
      await sleep(300);
      L.M.emit('liar.testStep', {});
      if (!(await L.P.waitFor("document.querySelector('.liar-cell.turn') !== null", 15000))) throw new Error('설명 차례 안 옴');
      await allChat(L, '라이어');
      await sleep(1500);
      await measure(L.P, eng, en, 'liar10');
    } catch (e) { n += 1; fail += 1; rows.push(`| ${eng} | ${en} | 라이어 10명 | — | | 오류 ${String(e.message).split('\n')[0].slice(0, 90)} | | | 미측정 |`); }
    finally { await L?.close().catch(() => {}); }
  }
  const pt = ['| 테마 | 사람 색 | 글 / 바탕 | 기준 | 가장 낮은 값 | 장면 | 예 |', '|---|---|---|---|---|---|---|'];
  for (const [k, o] of [...pairAll].sort((a, b) => a[1].min - b[1].min)) pt.push(`| ${k} | ${o.need} | ${o.min}${o.min < o.need ? ' ✗' : ''} | ${[...o.sc].join(',')} | ${[...o.ex].slice(0, 2).join(' / ').replace(/\|/g, '/')} |`);
  rows.unshift(`R152 B 사람 이름 색 · 10명 방(${T}) — 칸 ${n} · 걸림 ${fail} · 사람 색 짝 ${pairAll.size}(걸린 짝 ${[...pairAll.values()].filter((o) => o.min < o.need).length}) · 사진 ${path.relative(ROOT, sdir(ROOT))}/b-*`, '');
  writeTable(tdir(ROOT), `${T}-b.md`, [...rows, '', '## 사람 색 짝(테마 · 색 · 글/바탕 — 가장 낮은 값)', '', ...pt]);
  writeFileSync(path.join(tdir(ROOT), `${T}-b-pairs.json`), JSON.stringify([...pairAll].map(([k, o]) => ({ k, min: o.min, need: o.need })), null, 1));
  if (process.env.R152_MEAN) writeFileSync(path.join(tdir(ROOT), `${T}-b-mean.json`), JSON.stringify(meanRows, null, 1));
  console.log(`[r152 b] ${T} 칸 ${n} 걸림 ${fail} · 사람 색 걸린 짝 ${[...pairAll.values()].filter((o) => o.min < o.need).length}`);
}

export async function r152Flow(ctx, part) {
  const parts = part.split(',');
  if (parts.includes('b')) await partB(ctx);
}
