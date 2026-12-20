// =============================================================================
// ★★★ R164 — 단추 정렬(`ui-check --r164=solo|btn`)
//
// solo — 혼자 하기 단추(찬종 12-19 · 12-20 "포기 버튼이 좌우 중앙정렬 안된거" · "이어하기도 텍스트 중앙정렬이 안되어있는데" · "다음 문제 버튼도")
//   · [포기] 단추 상자 가운데 − 문제 카드 안쪽 가운데 ≤ 1px(평소 · armed · 누른 뒤 disabled)
//   · [다음 문제](화살표 · 점) · 누른 뒤 · [결과 보기] · 일시정지 [다시하기][▶ 이어 하기]: 글 묶음 가운데 − 단추 가운데 ≤ 1px · 꼬리와 겹침 0 · 단추 밖 0
//   · PC 일곱 크기(1280~3840 · 125% · 150%) × 휴대폰(아이폰 SE ~ 폴드 · 키보드 없음/있음) · 아이패드 × 세 테마 · 화면마다 BTN_JS 쓸기도 같이
//   · 표 tmp/r164/<tag>-solo.md · 사진 docs/design/r164/solo/<tag>/
// btn — 앱 전체 단추 글 가운데 쓸기(공통 함수 scripts/ui-check-btn-lib.mjs BTN_JS)
//   · R164_BTN_ENVS(기본 pc,pc-fhd,pc-qhd,m360s,m390) · 표 tmp/r164/<tag>-btn.md
// =============================================================================
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { ENVS, kbDown, kbUp, openPage, shot, signUpApi, writeTable } from './ui-check-pw.mjs';
import { longNick } from './ui-check-r145.mjs';
import { THEME_JS } from './ui-check-r157.mjs';
import { BTN_JS, btnLines } from './ui-check-btn-lib.mjs';

export const TAG = () => process.env.R164_TAG ?? 'after';
const tdir = (ROOT) => path.join(ROOT, 'tmp', 'r164');
const sdir = (ROOT, sub) => path.join(ROOT, 'docs', 'design', 'r164', sub, TAG());
const listOr = (k, def) => (process.env[k] ? process.env[k].split(',') : def);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const THEMES = () => listOr('R164_THEMES', ['pastel', 'night', 'office']);
const PC7 = [
  ['1280', 1280, 720], ['1536', 1536, 864], ['fhd', 1920, 1080], ['150%', 1707, 960], ['125%', 2048, 1152], ['qhd', 2560, 1440], ['uhd', 3840, 2160],
];
async function setSize(P, w, h) {
  await P.pw.setViewportSize({ width: w, height: h });
  await sleep(600);
}
async function theme(P, th) {
  await P.evaluate(THEME_JS(th));
  await sleep(250);
}

// ─── 재는 것 ────────────────────────────────────────────────────────────────
/** [포기] 단추 상자 가운데 − 문제 카드 안쪽 가운데 · 글 묶음 가운데 − 단추 가운데 */
const GIVE_JS = `JSON.stringify((() => {
  const q = document.querySelector('[data-solo-q]'), b = q?.querySelector('[data-solo-giveup]');
  if (!q || !b) return null;
  const R = (e) => e.getBoundingClientRect();
  const cs = getComputedStyle(q), qr = R(q), br = R(b);
  const cardC = qr.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft) + (q.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) / 2;
  // 보이는 내용 묶음(글 · 아이콘 · kbd — 숨은 변형 글 빼고)
  let L = Infinity, Rr = -Infinity;
  const add = (r) => { if (r.width > 0.5) { L = Math.min(L, r.left); Rr = Math.max(Rr, r.right); } };
  const walk = (el) => { for (const c of el.childNodes) { if (c.nodeType === 3) { if (!c.textContent.trim()) continue; const rg = document.createRange(); rg.selectNodeContents(c); [...rg.getClientRects()].forEach(add); } else if (c.nodeType === 1) { const cs = getComputedStyle(c); if (cs.visibility === 'hidden' || cs.display === 'none') continue; if (c.tagName.toLowerCase() === 'kbd') continue; if (c.tagName.toLowerCase() === 'svg') add(R(c)); else { if (parseFloat(cs.borderTopWidth) > 0 || parseFloat(cs.borderBottomWidth) > 0) add(R(c)); walk(c); } } } };
  walk(b);
  const vr = { left: L, right: Rr, width: Rr - L };
  const v = b.querySelector('.skip-btn-var:not(.skip-btn-alt)') ?? b.querySelector('.skip-btn-label > span:not(.skip-btn-alt)') ?? b;
  const se = document.scrollingElement;
  return { st: b.dataset.soloGiveup + (b.disabled ? '+dis' : ''), text: v.innerText.replace(/\\s+/g, ' ').trim(), x: Math.round(br.left * 10) / 10, w: Math.round(br.width * 10) / 10, off: Math.round((br.left + br.width / 2 - cardC) * 10) / 10, inner: Math.round((vr.left + vr.width / 2 - (br.left + br.width / 2)) * 10) / 10, out: Math.round(Math.max(0, br.left - vr.left, vr.right - br.right) * 10) / 10, page: Math.max(0, se.scrollHeight - innerHeight) + '/' + Math.max(0, se.scrollWidth - innerWidth) };
})())`;
/** 해설 단추 줄 — 주 단추 글 묶음 가운데 − 단추 가운데 · 꼬리 겹침 · 단추 밖 */
const MAIN_JS = `JSON.stringify((() => {
  const b = document.querySelector('[data-solo-next-btn], [data-solo-resume]');
  if (!b) return null;
  const R = (e) => e.getBoundingClientRect();
  const lab = b.querySelector('.solo-main-label');
  const parts = [];
  for (const c of lab.childNodes) {
    if (c.nodeType === 3) { if (!c.textContent.trim()) continue; const rg = document.createRange(); rg.selectNodeContents(c); parts.push(...[...rg.getClientRects()].filter((r) => r.width > 0)); }
    else if (c.nodeType === 1) parts.push(R(c));
  }
  const L = Math.min(...parts.map((r) => r.left)), Rr = Math.max(...parts.map((r) => r.right));
  const br = R(b), tail = b.querySelector('.solo-main-tail');
  const tr = tail && tail.getClientRects().length ? R(tail) : null;
  const side = b.parentElement.querySelector('.solo-side-btn');
  return { kind: b.dataset.soloNextBtn ?? 'resume', dots: b.dataset.soloNext ?? '', dis: b.disabled, side: side ? Math.round(R(side).width) : 0, w: Math.round(br.width), labW: Math.round(Rr - L), off: Math.round(((L + Rr) / 2 - (br.left + br.width / 2)) * 10) / 10, gap: tr ? Math.round((tr.left - Rr) * 10) / 10 : null, out: Math.round(Math.max(0, br.left - L, Rr - br.right) * 10) / 10 };
})())`;

const btnAll = { fails: [], intent: [], rows: [] };
async function sweep(P, scene, env) {
  const m = JSON.parse(await P.evaluate(BTN_JS));
  const l = btnLines(scene, env, m);
  btnAll.fails.push(...l.fails);
  btnAll.intent.push(...l.intent);
  btnAll.rows.push(...l.rows);
  return l.fails.length;
}
const okGive = (m) => m && Math.abs(m.off) <= 1 && Math.abs(m.inner) <= 1 && m.out <= 1;
const okMain = (m) => m && Math.abs(m.off) <= 1 && m.out <= 1 && (m.gap === null || m.gap >= 0);

// ─── solo ──────────────────────────────────────────────────────────────────
async function soloFlow(ctx) {
  const { ROOT, BASE } = ctx;
  const G = [['환경', '크기', '테마', '상태', '글', '단추 x/w', '가운데 차(카드)', '글 묶음 차(단추)', '단추 밖', '화면 스크롤', '판정']];
  const N = [['환경', '크기', '테마', '단추', '점', '곁 단추 폭', '단추 폭', '글 폭', '글 가운데 차', '꼬리 틈', '단추 밖', '판정']];
  const pick = (sql) => ctx.withPg(async (c) => (await c.query(sql)).rows[0]?.id);
  const base = `status = 'approved' AND is_active AND question_type = 'short_answer' AND general_hint IS NOT NULL`;
  const qid = String(await pick(`SELECT id FROM questions WHERE ${base} ORDER BY id LIMIT 1`));
  const ans = await ctx.withPg(async (c) => (await c.query(`SELECT answer_text FROM question_answers WHERE question_id = $1 ORDER BY is_primary DESC, id LIMIT 1`, [qid])).rows[0]?.answer_text ?? '');
  const envs = listOr('R164_SOLO_ENVS', ['pc', 'm360s', 'm360', 'm390', 'fold-c', 'ipadmini-p', 'ipadmini-l']);
  for (const env of envs) {
    let P;
    const pc = env === 'pc';
    const SZ = pc ? PC7.filter((z) => listOr('R164_SIZES', PC7.map((x) => x[0])).includes(z[0])) : [[env, null, null]];
    try {
      P = await openPage('chromium', env, `r164-solo-${env}`, { base: BASE });
      await signUpApi(P, BASE, `${ctx.ACCOUNT_PREFIX}_s4${Date.now().toString(36).slice(-5)}`.toLowerCase(), longNick());
      const acc = await P.ctx.request.get(`${BASE}/api/auth/me`).then((r) => r.json()).then((j) => j?.account?.accountId ?? null);
      await fetch(`${BASE}/debug/solo-next`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ accountId: acc, ids: Array(12).fill(qid) }) });
      await P.goto(`${BASE}/`);
      await P.waitFor("document.querySelector('[data-gb-solo]') !== null", 10000);
      await sleep(600);
      await P.evaluate("document.querySelectorAll('.toast, .grant-toast').forEach((t) => t.remove()); document.querySelector('[data-gb-solo]')?.click()");
      if (!(await P.waitFor("document.querySelector('[data-solo-start]') !== null", 8000))) throw new Error('혼자 하기 시작 화면 못 엶');
      await sleep(500);
      for (const [zn, w, h] of SZ) { if (w) await setSize(P, w, h); await sweep(P, 'solo-start', `${env}${w ? '/' + zn : ''}`); }
      await shot(P, sdir(ROOT, 'solo'), `start-${env}`);
      if (pc) await setSize(P, 1280, 720);
      await P.evaluate("document.querySelector('[data-solo-start]')?.click()");
      const waitQ = () => P.waitFor("document.querySelector('[data-solo-q]')?.dataset.soloPhase === 'question' && !!document.querySelector('[data-solo-giveup]')", 25000);
      if (!(await waitQ())) throw new Error('문제 못 만남');
      await sleep(500);
      // ① [포기] — 평소 · armed(크기 · 테마 전부)
      const giveRows = async (label) => {
        for (const [zn, w, h] of SZ) {
          if (w) await setSize(P, w, h);
          for (const th of THEMES()) {
            await theme(P, th);
            const m = JSON.parse(await P.evaluate(GIVE_JS));
            G.push([env, zn, th, label, m?.text, `${m?.x}/${m?.w}`, m?.off, m?.inner, m?.out, m?.page, okGive(m) ? '통과' : '걸림']);
          }
          await theme(P, 'pastel');
          if (label === '평소') await sweep(P, 'solo-q', `${env}${w ? '/' + zn : ''}`);
          if (label === '평소' && (zn === 'qhd' || zn === 'fhd' || !w)) await shot(P, sdir(ROOT, 'solo'), `give-${env}-${zn}`);
        }
        if (pc) await setSize(P, 1280, 720);
      };
      await giveRows('평소');
      if (ENVS[env]?.touch) {
        await kbUp(P, '[data-solo-input]');
        await sleep(700);
        for (const th of THEMES()) {
          await theme(P, th);
          const m = JSON.parse(await P.evaluate(GIVE_JS));
          G.push([env, `${env}+키보드`, th, '평소', m?.text, `${m?.x}/${m?.w}`, m?.off, m?.inner, m?.out, m?.page, okGive(m) ? '통과' : '걸림']);
        }
        await theme(P, 'pastel');
        await sweep(P, 'solo-q+kb', env);
        await shot(P, sdir(ROOT, 'solo'), `give-${env}-kb`);
        await kbDown(P);
        await sleep(400);
      }
      // armed — 2초 안에 다 재야 한다: 잴 때마다 armed 가 아니면 다시 누른다(크기 바꿈은 짧게)
      for (const [zn, w, h] of SZ) {
        if (w) { await P.pw.setViewportSize({ width: w, height: h }); await sleep(150); }
        for (const th of THEMES()) {
          await P.evaluate(THEME_JS(th));
          let m = JSON.parse(await P.evaluate(GIVE_JS));
          if (m?.st !== 'armed') { await P.evaluate("document.querySelector('[data-solo-giveup]')?.click()"); await sleep(120); m = JSON.parse(await P.evaluate(GIVE_JS)); }
          G.push([env, zn, th, 'armed', m?.text, `${m?.x}/${m?.w}`, m?.off, m?.inner, m?.out, m?.page, okGive(m) && m.st === 'armed' ? '통과' : '걸림']);
          if (th === 'pastel' && (zn === 'qhd' || !w)) await shot(P, sdir(ROOT, 'solo'), `give-armed-${env}-${zn}`);
        }
        await P.evaluate(THEME_JS('pastel'));
      }
      if (pc) await setSize(P, 1280, 720);
      await sleep(2300); // armed 풀림
      // 누른 뒤 disabled — armed 를 확인한 뒤 한 번 더 누르고 disabled 가 보일 때까지 프레임마다(목숨 −1)
      const giveNow = async () => {
        for (let k = 0; k < 4; k += 1) {
          const st = await P.evaluate("document.querySelector('[data-solo-giveup]')?.dataset.soloGiveup ?? null");
          if (st === 'armed' || st === null) break;
          await P.evaluate("document.querySelector('[data-solo-giveup]')?.click()");
          await sleep(150);
        }
        return JSON.parse(await P.evaluate(`new Promise((res) => { const b = document.querySelector('[data-solo-giveup]'); b?.click(); const t0 = performance.now(); const tick = () => { const m = ${GIVE_JS}; const j = m && JSON.parse(m); if ((j && /dis/.test(j.st)) || !j || performance.now() - t0 > 1500) res(m); else requestAnimationFrame(tick); }; Promise.resolve().then(tick); })`));
      };
      const pressMain = (sel) => P.evaluate(`new Promise((res) => { const b = document.querySelector('${sel}'); b?.click(); const t0 = performance.now(); const tick = () => { const m = ${MAIN_JS}; const j = m && JSON.parse(m); if (!j || j.dis || performance.now() - t0 > 800) res(m); else requestAnimationFrame(tick); }; Promise.resolve().then(tick); })`).then(JSON.parse);
      const md = await giveNow();
      G.push([env, pc ? '1280' : env, 'pastel', '누른 뒤', md?.text, `${md?.x}/${md?.w}`, md?.off, md?.inner, md?.out, md?.page, okGive(md) ? (/dis/.test(md.st) ? '통과' : '통과(disabled 순간 — 곧장 해설)') : md ? '걸림' : '못 잼(바로 넘어감)']);
      const mainRows = async (label, shotName, fast = false) => {
        for (const [zn, w, h] of SZ) {
          if (w) { await P.pw.setViewportSize({ width: w, height: h }); await sleep(fast ? 150 : 500); }
          for (const th of fast ? ['pastel'] : THEMES()) {
            await P.evaluate(THEME_JS(th));
            if (!fast) await sleep(150);
            const m = JSON.parse(await P.evaluate(MAIN_JS));
            N.push([env, zn, th, `${label}(${m?.kind})`, m?.dots || (m?.kind === 'resume' ? '' : '화살표'), m?.side, m?.w, m?.labW, m?.off, m?.gap, m?.out, okMain(m) ? '통과' : '걸림']);
          }
          await P.evaluate(THEME_JS('pastel'));
          if (!fast) await sweep(P, `solo-${label}`, `${env}${w ? '/' + zn : ''}`);
          if (shotName && (zn === 'qhd' || zn === 'fhd' || zn === '1280' || !w)) await shot(P, sdir(ROOT, 'solo'), `${shotName}-${env}-${zn}`);
        }
        if (pc) await setSize(P, 1280, 720);
      };
      // ② 해설 — [일시정지][다음 문제] 화살표(해설 시간 4~12초 안에 — 크기만 · 짧게)
      if (!(await P.waitFor("!!document.querySelector('[data-solo-next-btn]')", 8000))) throw new Error('해설 못 만남');
      await sleep(200);
      await mainRows('해설', 'next', true);
      await sweep(P, 'solo-해설', `${env}${pc ? '/1280' : ''}`);
      // 일시정지 — [다시하기][▶ 이어 하기]
      await P.evaluate("document.querySelector('[data-solo-pause]')?.click()");
      if (!(await P.waitFor("!!document.querySelector('[data-solo-resume]')", 5000))) throw new Error('일시정지 못 함');
      await sleep(400);
      await mainRows('일시정지', 'paused');
      if (ENVS[env]?.touch) {
        // 키보드 있음 — 해설 화면엔 입력칸이 없어 흉내 키보드만 올린다
        await kbUp(P, '[data-solo-input]');
        await sleep(500);
        const m = JSON.parse(await P.evaluate(MAIN_JS));
        N.push([env, `${env}+키보드`, 'pastel', `일시정지(${m?.kind})`, '', m?.side, m?.w, m?.labW, m?.off, m?.gap, m?.out, okMain(m) ? '통과' : '걸림']);
        await kbDown(P);
      }
      // 이어 하기 = 다음 문제로(누른 뒤 disabled 를 같이 잰다)
      const mr = await pressMain('[data-solo-resume]');
      if (mr) N.push([env, pc ? '1280' : env, 'pastel', `누른 뒤(${mr.kind})`, '', mr.side, mr.w, mr.labW, mr.off, mr.gap, mr.out, okMain(mr) ? '통과' : '걸림']);
      // ③ 둘째 문제: 포기(목숨 1) → 점(세는 중) → [다음 문제] 누른 뒤
      if (!(await waitQ())) throw new Error('둘째 문제 못 만남');
      await sleep(300);
      await giveNow();
      if (await P.waitFor("!!document.querySelector('[data-solo-next-btn][data-solo-next]')", 20000)) await mainRows('세는 중', 'dots', true);
      else N.push([env, '', '', '세는 중', '', '', '', '', '', '', '', '못 만남']);
      const mn = await pressMain('[data-solo-next-btn]');
      if (mn) N.push([env, pc ? '1280' : env, 'pastel', `누른 뒤(${mn.kind})`, mn.dots, mn.side, mn.w, mn.labW, mn.off, mn.gap, mn.out, okMain(mn) ? '통과' : '걸림']);
      // ④ 셋째 문제: 포기(목숨 0) → [결과 보기]
      if (!(await waitQ())) throw new Error('셋째 문제 못 만남');
      await sleep(300);
      await giveNow();
      if (await P.waitFor("!!document.querySelector('[data-solo-next-btn=\"end\"]')", 10000)) {
        await sleep(400);
        await mainRows('마지막', 'end-btn', true); // 마지막 해설은 몇 초 뒤 결과로 넘어간다 → 크기만 짧게
        await P.evaluate("document.querySelector('[data-solo-next-btn]')?.click()");
        await sleep(2500);
        for (const [zn, w, h] of SZ) { if (w) await setSize(P, w, h); await sweep(P, 'solo-end', `${env}${w ? '/' + zn : ''}`); if (!w || zn === 'qhd' || zn === '1280') await shot(P, sdir(ROOT, 'solo'), `end-${env}-${zn}`); }
      } else N.push([env, '', '', '마지막([결과 보기])', '', '', '', '', '', '', '', '못 만남']);
    } catch (e) {
      G.push([env, '오류', String(e.message).slice(0, 90)]);
      if (P) await shot(P, sdir(ROOT, 'solo'), `fail-${env}`).catch(() => {});
    } finally { await P?.close().catch(() => {}); }
  }
  const nb = (T) => T.slice(1).filter((r) => !String(r.at(-1)).startsWith('통과')).length;
  writeTable(tdir(ROOT), `${TAG()}-solo.md`, [`# R164 solo (${TAG()}) — [포기] 걸림 ${nb(G)}/${G.length - 1} · 해설 단추 걸림 ${nb(N)}/${N.length - 1}`, '', ...G.map((x) => `| ${x.join(' | ')} |`), '', ...N.map((x) => `| ${x.join(' | ')} |`)]);
  console.log(`[r164 solo] [포기] 걸림 ${nb(G)}/${G.length - 1} · 해설 단추 걸림 ${nb(N)}/${N.length - 1}`);
}

function writeBtn(ROOT, name) {
  const H = ['| 화면 | 환경 | 단추 | 글 가운데 차 | 단추 밖 | 안쪽 여백 L/R | 맞춤 | 상태 |', '|---|---|---|---|---|---|---|---|'];
  const uniq = (rows) => { const s = new Set(); return rows.filter((r) => { const k = r.join('|'); if (s.has(k)) return false; s.add(k); return true; }); };
  writeTable(tdir(ROOT), name, [
    `# R164 단추 글 가운데 쓸기 (${TAG()}) — 걸림 ${btnAll.fails.length}`, '', ...H, ...uniq(btnAll.fails).map((x) => `| ${x.join(' | ')} |`), '',
    '## 뜻이 가운데가 아닌 단추(왼쪽 · 퍼짐 · 오른쪽 — 걸림 아님 · 눈으로 가른다)', '', '| 화면 | 환경 | 단추 | 뜻 | 차 | 맞춤 |', '|---|---|---|---|---|---|', ...uniq(btnAll.intent).map((x) => `| ${x.join(' | ')} |`), '',
    '## 한 줄에 단추 하나 — 줄 가운데와 차(걸림 아님 · 눈으로 가른다)', '', '| 화면 | 환경 | 단추 | 부모 | 차 | 단추/줄 폭 |', '|---|---|---|---|---|---|', ...uniq(btnAll.rows).map((x) => `| ${x.join(' | ')} |`),
  ]);
  console.log(`[r164 btn] 걸림 ${btnAll.fails.length} · 뜻 ${btnAll.intent.length} · 한 줄 하나 ${btnAll.rows.length}`);
}

export async function r164Flow(ctx, part) {
  const parts = part.split(',');
  mkdirSync(tdir(ctx.ROOT), { recursive: true });
  if (parts.includes('solo')) {
    await soloFlow(ctx);
    writeBtn(ctx.ROOT, `${TAG()}-solo-btn.md`);
  }
  if (parts.includes('btn')) {
    btnAll.fails.length = 0; btnAll.intent.length = 0; btnAll.rows.length = 0;
    await (await import('./ui-check-r164-btn.mjs')).btnFlow(ctx, { sweep, shot, sdir: (s) => sdir(ctx.ROOT, s) });
    writeBtn(ctx.ROOT, `${TAG()}-btn.md`);
  }
}
