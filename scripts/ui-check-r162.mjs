// =============================================================================
// ★★★ R162 — 손님(게스트) 화면 검사(`ui-check --r162=first,home,gate,signup,room,result,solo,invite`)
//   R162_TAG(기본 after) · R143_ENGINE=chromium|webkit|both(기본 both — 휴대폰 꼴만 webkit 도) · R162_THEMES(기본 pastel,night,office)
//   표 tmp/r162/<tag>-<part>.md · 사진 docs/design/r162/first/(시안) · docs/design/r162/look/(고친 뒤 화면)
//
//   잣대(docs/27 §17 네 가지 · docs/29): 화면 전체 스크롤 0(세로 · 가로) · 단추 · 딱지 · 글 겹침 0 · 잘림 0 · 정해진 글 줄바뀜 0 · 글 넘침 0
//     (ui-check-r145 BREAK_JS) + 정렬 게이트(ALIGN_JS — 가운데 맞춤 A3 · 화면 가장자리 A7 · 잘림 A8) + 있어야 할 것이 있다(손님 딱지 · [가입하기] · 안내 창 제목)
//   가장 긴 상태: 가장 긴 임시 이름(낱말 표의 폭 10 짝 '기지개켜는수리부엉이') · 포인트 5자리(12,345P + 가입 선물) · 띠 이름 가장 긴 것(브라운벨트 III)
// =============================================================================
import path from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';
import { ENVS, kb, kbUp, kbDown, openPage, shot, writeTable } from './ui-check-pw.mjs';
import { BREAK_JS } from './ui-check-r145.mjs';
import { ALIGN_JS } from './ui-check-align.mjs';
import { sockBot } from './ui-check-r139.mjs';
import { toResult } from './ui-check-r154.mjs';

export const TAG = () => process.env.R162_TAG ?? 'after';
const tdir = (ROOT) => path.join(ROOT, 'tmp', 'r162');
// ★★★ R164 2 — 첫 화면은 시안 a 하나(찬종 12-20) · 사진은 R162_FIRST_DIR 이 있으면 거기(R164 = docs/design/r164/first)
const firstDir = (ROOT) => (process.env.R162_FIRST_DIR ? path.resolve(ROOT, process.env.R162_FIRST_DIR) : path.join(ROOT, 'docs', 'design', 'r162', 'first'));
const lookDir = (ROOT) => path.join(ROOT, 'docs', 'design', 'r162', 'look');
const listOr = (k, def) => (process.env[k] ? process.env[k].split(',') : def);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const THEME_JS = (th) => `(() => { try { localStorage.setItem('qw.theme.v1', '${th}'); } catch {} document.documentElement.dataset.theme = '${th}'; window.dispatchEvent(new CustomEvent('qw:theme', { detail: '${th}' })); return document.documentElement.dataset.theme; })()`;
const HIDE_TOAST = "document.querySelectorAll('.toast').forEach((t) => (t.style.visibility = 'hidden'))";

export const LONG_GUEST = '기지개켜는수리부엉이';
// R162_ENVS=m360s,pc 로 크기를 좁혀 돌릴 수 있다(개발 중 · 끝 점검은 전부)
const pick = (l) => (process.env.R162_ENVS ? l.filter((e) => process.env.R162_ENVS.split(',').includes(e)) : l);
const PHONES = pick(['m360s', 'm360', 'm390', 'fold-c', 'ipadmini-p', 'ipadmini-l']);
const PCS = pick(['pc', 'lap', 'pc-fhd', 'pc-q150', 'pc-q125', 'pc-qhd', 'pc-uhd']);
const engOf = (env) => {
  const want = process.env.R143_ENGINE ?? 'both';
  const phone = ENVS[env]?.touch;
  if (want === 'both') return phone ? ['chromium', 'webkit'] : ['chromium'];
  return [want];
};
const themes = () => listOr('R162_THEMES', ['pastel', 'night', 'office']);
let created = []; // 이 검사가 만든 손님 id(끝에 지우기 대상으로 표시)

/** 결과 한 칸 — BREAK + 정렬 + 있어야 할 것 */
async function measure(P, alignSpec, present = []) {
  const b = JSON.parse(await P.evaluate(BREAK_JS));
  const a = alignSpec ? JSON.parse(await P.evaluate(ALIGN_JS(alignSpec))) : { fails: [], n: 0 };
  const miss = [];
  for (const [name, sel, want] of present) {
    // ★ R164 — 셋째 값 0 = 없어야 한다(보이는 것이 하나도 없어야 통과)
    if (want === 0) { const n = await P.evaluate(`[...document.querySelectorAll(${JSON.stringify(sel)})].filter((x) => x.getClientRects().length).length`); if (n) miss.push(`${name} ${n}개 있음`); continue; }
    const ok = await P.evaluate(`(() => { const e = [...document.querySelectorAll(${JSON.stringify(sel)})].find((x) => x.getClientRects().length); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.bottom <= innerHeight + 0.5 && r.right <= innerWidth + 0.5 && r.top >= -0.5; })()`);
    if (!ok) miss.push(name);
  }
  const fails = [];
  if (b.pageV > 0) fails.push(`세로 스크롤 ${b.pageV}`);
  if (b.pageH > 0) fails.push(`가로 스크롤 ${b.pageH}`);
  if (b.nOver) fails.push(`겹침 ${b.over.join(' / ')}`);
  if (b.nClip) fails.push(`잘림 ${b.clip.join(' / ')}`);
  if (b.nWrap) fails.push(`줄바뀜 ${b.wrap.join(' / ')}`);
  if (b.textOver?.length) fails.push(`글 넘침 ${b.textOver.join(' / ')}`);
  for (const f of a.fails) fails.push(`${f.k} ${f.what} ${f.d}`);
  for (const m of miss) fails.push(/있음$/.test(m) ? m : `없음 ${m}`);
  return { ok: fails.length === 0, fails, b, a };
}
const cell = (m) => (m.ok ? '✓' : `✗ ${m.fails.slice(0, 3).join('<br>')}`);

/** 손님 맥락 하나(쿠키가 그 맥락에) — 이름 · 포인트 · 띠를 가장 긴 상태로 바꿀 수 있다 */
async function guestPage(ctx, eng, env, { long = true, points = 0, belt = false, theme = 'pastel', first = true } = {}) {
  const { BASE, withPg } = ctx;
  const P = await openPage(eng, env, `r162-${eng}-${env}`, { base: BASE });
  if (theme !== 'pastel') await P.ctx.addInitScript(`try { localStorage.setItem('qw.theme.v1', '${theme}'); } catch {}`);
  const r = await P.ctx.request.post(`${BASE}/api/auth/guest`);
  const j = await r.json();
  const id = j?.account?.accountId;
  if (!id) throw new Error(`손님 못 만듦 ${r.status()}`);
  created.push(id);
  await withPg(async (c) => {
    if (long) await c.query(`UPDATE accounts SET nickname = $2 WHERE id = $1`, [id, LONG_GUEST]);
    if (points > 0) await c.query(`INSERT INTO point_grants (account_id, amount, reason, note, seen_at) VALUES ($1, $2, 'admin', 'r162 검사', now())`, [id, points]);
    if (belt) {
      await c.query(`INSERT INTO solo_runs (account_id, ramp_version, is_bot, flags, ended_at, correct) VALUES ($1, 1, true, '{}'::jsonb, now(), 42)`, [id]);
      await c.query(`UPDATE accounts SET solo_best = 42 WHERE id = $1`, [id]);
    }
  });
  if (first) {
    await P.goto(BASE);
    await P.waitFor("document.querySelector('[data-gb-home]') !== null", 10000);
    await sleep(700);
  }
  return { P, id };
}

/** 손님 소켓 봇(이 PC 자신은 만들기 한도에서 빠진다) */
async function guestBot(ctx, nick = null) {
  const { BASE, withPg } = ctx;
  const { io: ioc } = await import('socket.io-client');
  const res = await fetch(`${BASE}/api/auth/guest`, { method: 'POST' });
  const cookie = (res.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).find((c) => /^qw_session[^=]*=/.test(c)) ?? '';
  const j = await res.json();
  created.push(j.account.accountId);
  if (nick) await withPg((c) => c.query(`UPDATE accounts SET nickname = $2 WHERE id = $1`, [j.account.accountId, nick]));
  const so = ioc(BASE, { transports: ['websocket'], extraHeaders: { cookie }, reconnection: false });
  await new Promise((r) => so.once('connect', r));
  so.on('room.state', (st) => (so.snap = st));
  so.on('question.started', (q) => (so.epoch = q.epoch));
  so.accountId = j.account.accountId;
  await sleep(150);
  return so;
}

// ─────────────────────────────────────────────────────────────────────────────
// first — 첫 화면 시안 셋(사진 · 잼)
// ─────────────────────────────────────────────────────────────────────────────
// ★★★ R165 1 — 맨 아래 줄(.foot): [테마 · 소리] 알약 · 제보 · ▶ 퀴즈도장 — 세로 가운데 차 · 한 줄 · 아이콘 ↔ 글 틈 · 묶음 사이 · 양끝 여백 · 넘침
const FOOT_JS = `JSON.stringify((() => {
  const f = [...document.querySelectorAll('.foot')].find((e) => e.getClientRects().length);
  if (!f) return { none: true };
  const r1 = (x) => Math.round(x * 10) / 10;
  const glyph = (e) => { const r = document.createRange(); r.selectNodeContents(e); const rs = [...r.getClientRects()].filter((x) => x.width > 0); if (!rs.length) return null; return { l: Math.min(...rs.map((x) => x.left)), r: Math.max(...rs.map((x) => x.right)), t: Math.min(...rs.map((x) => x.top)), b: Math.max(...rs.map((x) => x.bottom)) }; };
  const pill = f.querySelector('.prefs > .prefs-toggle'), rep = f.querySelector('.report-link .link-btn'), yt = f.querySelector('.yt-link');
  const items = [];
  if (pill) { const b = pill.getBoundingClientRect(); items.push(['알약', b.left, b.right, b.top + b.height / 2]); }
  // 제보: 글 칸(밑줄 글) · 퀴즈도장: 아이콘 ~ 글(보이는 것)
  if (rep) { const g = glyph(rep); if (g) items.push(['제보', g.l, g.r, (g.t + g.b) / 2]); }
  if (yt) { const ic = yt.querySelector('svg, .ico'), g = glyph(yt); const ib = ic ? ic.getBoundingClientRect() : null; if (g) { const l = ib ? Math.min(g.l, ib.left) : g.l, r = ib ? Math.max(g.r, ib.right) : g.r; const cy = ib ? ib.top + ib.height / 2 : (g.t + g.b) / 2; items.push(['퀴즈도장', l, r, cy]); } }
  const cs = getComputedStyle(f), fl = f.getBoundingClientRect().left + parseFloat(cs.paddingLeft), fr = f.getBoundingClientRect().right - parseFloat(cs.paddingRight);
  const cys = items.map((x) => x[3]);
  const out = { n: items.length, dy: cys.length ? r1(Math.max(...cys) - Math.min(...cys)) : null, edgeL: items.length ? r1(items[0][1] - fl) : null, edgeR: items.length ? r1(fr - items[items.length - 1][2]) : null, over: r1(f.scrollWidth - f.clientWidth), fw: r1(fr - fl), w: items.map((x) => r1(x[2] - x[1])), gap: parseFloat(cs.columnGap) || 0 };
  // 알약 안: 아이콘 ↔ 제 글 틈(묶음마다) · 묶음 사이(앞 글 끝 → 뒤 아이콘 시작)
  const grps = pill ? [...pill.querySelectorAll('.pt-grp')] : [];
  if (grps.length === 2) {
    const ig = (g) => { const i = g.querySelector('svg, .ico').getBoundingClientRect(), t = glyph(g.querySelector('.pt-lbl')); return { gap: r1(t.l - i.right), il: i.left, tr: t.r }; };
    const a = ig(grps[0]), b = ig(grps[1]);
    out.icoGap = [a.gap, b.gap];
    out.grpGap = r1(b.il - a.tr);
    const pb = pill.getBoundingClientRect();
    out.pillPad = [r1(a.il - pb.left), r1(pb.right - b.tr)];
  } else out.icoGap = null;
  return out;
})())`;
function footBad(ft) {
  if (!ft || ft.none) return ' 아래 줄 없음';
  let s = '';
  if (ft.n !== 3) s += ` 줄 덩어리 ${ft.n}`;
  if (ft.dy === null || ft.dy > 1) s += ` 세로 가운데 차 ${ft.dy}`;
  if (Math.abs(ft.edgeL - ft.edgeR) > 1) s += ` 양끝 여백 ${ft.edgeL}/${ft.edgeR}`;
  if (ft.over > 0) s += ` 넘침 ${ft.over}`;
  if (!ft.icoGap) s += ' 알약 묶음 없음';
  else {
    if (Math.abs(ft.icoGap[0] - ft.icoGap[1]) > 1 || ft.icoGap[0] < 2) s += ` 아이콘 틈 ${ft.icoGap.join('/')}`;
    if (ft.grpGap < Math.max(...ft.icoGap) + 4) s += ` 묶음 사이 ${ft.grpGap}`;
    if (Math.abs(ft.pillPad[0] - ft.pillPad[1]) > 1) s += ` 알약 안 여백 ${ft.pillPad.join('/')}`;
  }
  return s;
}
const footCell = (ft) => (ft && !ft.none ? `가운데 차 ${ft.dy} · 양끝 ${ft.edgeL}/${ft.edgeR} · 아이콘 틈 ${ft.icoGap ? ft.icoGap.join('/') : '-'} · 묶음 사이 ${ft.grpGap ?? '-'} · 알약 안 ${ft.pillPad ? ft.pillPad.join('/') : '-'} · 넘침 ${ft.over} · 폭 ${ft.fw}=${ft.w.join('+')}` : '없음');

async function partFirst(ctx) {
  const { BASE, ROOT } = ctx;
  const rows = ['| 엔진 | 크기 | 테마 | 화면 | [바로 시작] 가운데 차(화면) | 잣대 | 아래 줄(R165) |', '|---|---|---|---|---|---|---|'];
  let bad = 0;
  const shotEnvs = new Set(['m360s', 'fold-c', 'm390', 'ipadmini-p', 'pc', 'pc-fhd', 'pc-qhd', 'pc-uhd']);
  // ★★★ R164 2 — 시안 a 하나(로고 + 큰 [바로 시작] + 작은 [로그인] · [회원가입]) · 시안 b · c 와 qw.r162.first 는 지웠다
  for (const env of [...PHONES, ...PCS]) {
    for (const eng of engOf(env)) {
      for (const th of themes()) {
        // ★ R165 1 — 휴대폰 6 · PC 7 × 3테마 전부(전: 밤 · 사무실은 다섯 크기만)
        const P = await openPage(eng, env, `r162f-${eng}-${env}`, { base: BASE });
        await P.ctx.addInitScript(`try { localStorage.setItem('qw.theme.v1', '${th}'); } catch {}`);
        await P.goto(BASE);
        await P.waitFor("document.querySelector('[data-first-start]') !== null", 10000);
        await sleep(500);
        const m = await measure(
          P,
          { root: '.first-screen', checks: [{ k: 'A3', el: '.first-screen > .brand' }, { k: 'A3', el: '.first-start' }, { k: 'A3', el: '.first-auth' }, { k: 'A8', els: '.first-screen *' }] },
          [['[바로 시작]', '[data-first-start]'], ['[로그인]', '[data-first-login]'], ['[회원가입]', '[data-first-signup]'], ['게임 넷(없어야)', '[data-first-games]', 0], ['숫자 줄(없어야)', '[data-first-live]', 0]],
        );
        const d = await P.evaluate("(() => { const b = document.querySelector('[data-first-start]').getBoundingClientRect(); return Math.round((b.left + b.width / 2 - document.documentElement.clientWidth / 2) * 10) / 10; })()");
        const ft = JSON.parse(await P.evaluate(FOOT_JS));
        const fb = footBad(ft);
        const ok = m.ok && Math.abs(d) <= 1 && !fb;
        if (!ok) bad += 1;
        rows.push(`| ${eng} | ${env} | ${th} | 첫 화면 | ${d} | ${cell(m)}${Math.abs(d) > 1 ? ' · 가운데 아님' : ''} | ${footCell(ft)}${fb ? ` ★${fb}` : ''} |`);
        if (eng === 'chromium' && shotEnvs.has(env)) {
          await P.evaluate(HIDE_TOAST);
          await shot(P, firstDir(ROOT), `a-${env}-${th}`);
        }
        // ★★★ R165 1 — 같은 아래 줄이 있는 로그인 · 회원가입 화면
        for (const [nm, sel] of [['로그인', '[data-first-login]'], ['회원가입', '[data-first-signup]']]) {
          await P.goto(BASE);
          await P.waitFor("document.querySelector('[data-first-start]') !== null", 10000);
          await P.evaluate(`document.querySelector('${sel}')?.click()`);
          const okA = await P.waitFor("document.querySelector('[data-first-start]') === null && document.querySelector('.foot') !== null", 8000);
          await sleep(400);
          const fa = JSON.parse(await P.evaluate(FOOT_JS));
          const ma = await measure(P, null, []);
          const fba = (okA ? '' : ' 화면 못 감') + footBad(fa);
          if (fba || !ma.ok) bad += 1;
          rows.push(`| ${eng} | ${env} | ${th} | ${nm} | - | ${cell(ma)} | ${footCell(fa)}${fba ? ` ★${fba}` : ''} |`);
          if (eng === 'chromium' && shotEnvs.has(env) && (th === 'pastel' || env.startsWith('m'))) { await P.evaluate(HIDE_TOAST); await shot(P, firstDir(ROOT), `${nm === '로그인' ? 'login' : 'signup'}-${env}-${th}`); }
        }
        await P.close();
        // ★★★ R165 1 — 베타 로그인(베타 주소 = split · friend → 첫 화면 없이 로그인 탭 하나 + "베타 주소는 초대받은 계정만" 한 줄) · /api/site 응답만 바꿔 띄운다
        {
          const Q = await openPage(eng, env, `r162b-${eng}-${env}`, { base: BASE });
          await Q.ctx.addInitScript(`try { localStorage.setItem('qw.theme.v1', '${th}'); } catch {}`);
          await Q.ctx.route('**/api/site', async (route) => {
            const res = await route.fetch();
            const j = await res.json();
            await route.fulfill({ response: res, json: { ...j, site: 'friend', split: true, publicUrl: j.publicUrl ?? 'https://quizdojang.com' } });
          });
          await Q.goto(BASE);
          const okB = await Q.waitFor("document.querySelector('[data-beta-hint]') !== null && document.querySelector('.foot') !== null", 10000);
          await sleep(400);
          const fb2 = JSON.parse(await Q.evaluate(FOOT_JS));
          const mb = await measure(Q, null, []);
          const backN = await Q.evaluate("document.querySelectorAll('[data-auth-back]').length"); // 베타는 첫 화면이 없어 [← 뒤로] 없음(R165 — 누르나 마나였다)
          const fbb = (okB ? '' : ' 베타 화면 못 감') + (backN ? ' 뒤로 단추 있음' : '') + footBad(fb2);
          if (fbb || !mb.ok) bad += 1;
          rows.push(`| ${eng} | ${env} | ${th} | 베타 로그인 | - | ${cell(mb)} | ${footCell(fb2)}${fbb ? ` ★${fbb}` : ''} |`);
          if (eng === 'chromium' && shotEnvs.has(env) && (th === 'pastel' || env.startsWith('m'))) { await Q.evaluate(HIDE_TOAST); await shot(Q, firstDir(ROOT), `beta-${env}-${th}`); }
          await Q.close();
        }
      }
    }
  }
  writeTable(tdir(ROOT), `${TAG()}-first.md`, rows);
  console.log(`[r162 first] ${rows.length - 2}칸 · 걸림 ${bad}`);
  return bad;
}

// ─────────────────────────────────────────────────────────────────────────────
// home — 손님 첫 화면(방 목록) 가장 긴 상태 × 크기 × 테마
// ─────────────────────────────────────────────────────────────────────────────
async function partHome(ctx) {
  const { ROOT } = ctx;
  const rows = ['| 엔진 | 크기 | 테마 | 보기 | 손님 줄 글 | 잣대 |', '|---|---|---|---|---|---|'];
  let bad = 0;
  for (const env of [...PHONES, ...PCS]) {
    for (const eng of engOf(env)) {
      const { P } = await guestPage(ctx, eng, env, { long: true, points: 12345, belt: true });
      for (const th of themes()) {
        await P.evaluate(THEME_JS(th));
        await sleep(350);
        const views = ENVS[env].touch && ENVS[env].w < 700 ? ['lobby', 'dir'] : ['lobby'];
        for (const view of views) {
          if (view === 'dir') {
            await P.evaluate("document.querySelector('[data-gb-together]')?.click()");
            await sleep(600);
          }
          const m = await measure(
            P,
            { root: '#root', checks: [{ k: 'A3', el: '.lob2-me', opt: view === 'dir' }, { k: 'A3', el: '[data-gb-guest]', opt: view === 'dir' }, { k: 'A8', els: '.gb-tools > *' }] },
            [['[가입하기]', '[data-guest-signup]'], ...(view === 'lobby' ? [['손님 딱지', '[data-gb-guest] [data-guest-badge]'], ['손님 줄', '[data-gb-guest]']] : [])],
          );
          const txt = view === 'lobby' ? (await P.evaluate("document.querySelector('[data-gb-guest]')?.innerText ?? ''")).replace(/\s+/g, ' ') : '—';
          if (!m.ok) bad += 1;
          rows.push(`| ${eng} | ${env} | ${th} | ${view} | ${txt} | ${cell(m)} |`);
          if (eng === 'chromium' && (th === 'pastel' || ['m360s', 'pc'].includes(env))) await shot(P, lookDir(ROOT), `home-${view}-${env}-${th}`);
          if (view === 'dir') {
            await P.evaluate('history.back()');
            await sleep(500);
          }
        }
      }
      await P.close();
    }
  }
  writeTable(tdir(ROOT), `${TAG()}-home.md`, rows);
  console.log(`[r162 home] ${rows.length - 2}칸 · 걸림 ${bad}`);
  return bad;
}

// ─────────────────────────────────────────────────────────────────────────────
// gate — 막힌 것을 누르면 안내 창(제목 · 받는 것 · [나중에] [가입하기]) · 창 안 스크롤 0 · 화면 안
// ─────────────────────────────────────────────────────────────────────────────
const GATES = [
  { k: 'room', title: '방은 가입하면 만들 수 있어요', go: async (P) => { if (await P.evaluate("!!document.querySelector('[data-gb-home=lobby]')")) { await P.evaluate("document.querySelector('[data-gb-together]')?.click()"); await sleep(600); } return P.evaluate("(() => { const b = [...document.querySelectorAll('button')].find((x) => x.getClientRects().length && /방 만들기/.test(x.innerText)); b?.click(); return !!b; })()"); } },
  { k: 'friend', title: '친구는 가입하면 맺을 수 있어요', go: (P) => P.evaluate("(() => { const b = document.querySelector('#friends-btn'); b?.click(); return !!b; })()") },
  { k: 'shop', title: '포인트샵은 가입하면 쓸 수 있어요', go: async (P) => { await P.evaluate("document.querySelector('#gb-menu-btn')?.click()"); await sleep(400); return P.evaluate("(() => { const b = document.querySelector('[data-menu-shop]'); b?.click(); return !!b; })()"); } },
  { k: 'nickname', title: '고정 닉네임은 가입하면 정할 수 있어요', go: async (P) => { await P.evaluate("document.querySelector('#gb-menu-btn')?.click()"); await sleep(400); return P.evaluate("(() => { const b = document.querySelector('[data-menu=profile]'); b?.click(); return !!b; })()"); } },
  { k: 'item', title: '아이템은 가입하면 살 수 있어요', go: async (P) => { await P.evaluate("document.querySelector('[data-gb-solo]')?.click()"); await P.waitFor("document.querySelector('[data-item-plus]') !== null", 8000); return P.evaluate("(() => { const b = document.querySelector('[data-item-plus]'); b?.click(); return !!b; })()"); } },
];
async function partGate(ctx) {
  const { ROOT } = ctx;
  const rows = ['| 엔진 | 크기 | 테마 | 막힌 것 | 창 제목 | 받는 것 | 창 안 스크롤 | 잣대 |', '|---|---|---|---|---|---|---|---|'];
  let bad = 0;
  for (const env of pick(['m360s', 'm360', 'm390', 'fold-c', 'ipadmini-p', 'ipadmini-l', 'pc', 'pc-qhd', 'pc-uhd'])) {
    for (const eng of engOf(env)) {
      for (const th of ['m360s', 'pc'].includes(env) ? themes() : ['pastel']) {
        for (const g of GATES) {
          const { P } = await guestPage(ctx, eng, env, { long: true, points: 12345, belt: true, theme: th });
          const phone = ENVS[env].touch && ENVS[env].w < 700;
          const clicked = await g.go(P, phone);
          const open = await P.waitFor("document.querySelector('[data-kind=guest-gate]') !== null", 4000);
          await sleep(700); // 휴대폰 창은 아래에서 올라온다(움직임이 끝난 뒤 잰다)
          const info = open
            ? await P.evaluate(`(() => { const m = document.querySelector('[data-kind=guest-gate]'); const r = m.getBoundingClientRect(); return { title: m.querySelector('.confirm-title')?.innerText ?? '', perks: [...m.querySelectorAll('[data-perk]')].map((x) => x.dataset.perk).join(','), sc: m.scrollHeight - m.clientHeight, inView: r.top >= 0 && r.bottom <= innerHeight + 0.5 && r.left >= 0 && r.right <= innerWidth + 0.5 }; })()`)
            : null;
          const m = open ? await measure(P, { root: '[data-kind=guest-gate]', checks: [{ k: 'A3', el: '.confirm-title' }, { k: 'A8', els: '[data-kind=guest-gate] *' }] }, [['[나중에]', '[data-kind=guest-gate] [data-confirm-cancel]'], ['[가입하기]', '[data-kind=guest-gate] .primary']]) : { ok: false, fails: [`창 안 열림(누름 ${clicked})`] };
          const titleOk = info?.title === g.title;
          const ok = m.ok && titleOk && info?.sc <= 0 && info?.inView && /points/.test(info?.perks ?? '') && /belt/.test(info?.perks ?? '');
          if (!ok) bad += 1;
          rows.push(`| ${eng} | ${env} | ${th} | ${g.k} | ${info?.title ?? '—'}${titleOk ? '' : ' ✗'} | ${info?.perks ?? '—'} | ${info?.sc ?? '—'} | ${ok ? '✓' : cell({ ok: false, fails: [...m.fails, ...(info && !info.inView ? ['화면 밖'] : [])] })} |`);
          if (eng === 'chromium' && open && (th === 'pastel' ? ['m360s', 'm390', 'pc', 'pc-qhd'].includes(env) : g.k === 'room')) await shot(P, lookDir(ROOT), `gate-${g.k}-${env}-${th}`);
          await P.close();
        }
      }
    }
  }
  writeTable(tdir(ROOT), `${TAG()}-gate.md`, rows);
  console.log(`[r162 gate] ${rows.length - 2}칸 · 걸림 ${bad}`);
  return bad;
}

// ─────────────────────────────────────────────────────────────────────────────
// signup — 가입 창(받는 것 · 임시 이름이 닉네임 칸에) · 키보드 떠 있는 가입 창(R156 맞춤) · 진짜 가입 → 선물 창 · 이름 · 손님 표시 풀림 · 새로고침해도 회원
// ─────────────────────────────────────────────────────────────────────────────
async function partSignup(ctx) {
  const { ROOT, withPg } = ctx;
  const rows = ['| 엔진 | 크기 | 테마 | 상태 | 값 | 잣대 |', '|---|---|---|---|---|---|'];
  let bad = 0;
  let n = 0;
  for (const env of pick(['m360s', 'm360', 'm390', 'fold-c', 'ipadmini-p', 'ipadmini-l', 'pc', 'pc-qhd'])) {
    for (const eng of engOf(env)) {
      for (const th of ['m360s', 'pc'].includes(env) ? themes() : ['pastel']) {
        const { P, id } = await guestPage(ctx, eng, env, { long: true, points: 12345, belt: true, theme: th });
        await P.evaluate("document.querySelector('[data-guest-signup]')?.click()");
        const open = await P.waitFor("document.querySelector('[data-guest-signup] form, .guest-signup form') !== null", 4000);
        await sleep(700); // 휴대폰 창은 아래에서 올라온다
        const nickPre = open ? await P.evaluate("document.querySelectorAll('.guest-signup input')[1]?.value ?? ''") : '';
        let m = open ? await measure(P, { root: '.guest-signup', checks: [{ k: 'A8', els: '.guest-signup *' }] }, [['받는 것', '.guest-signup [data-guest-perks]'], ['[가입하고 이어 하기]', ".guest-signup button[type='submit']"]]) : { ok: false, fails: ['가입 창 안 열림'] };
        const ok1 = m.ok && nickPre === LONG_GUEST;
        if (!ok1) bad += 1;
        rows.push(`| ${eng} | ${env} | ${th} | 가입 창 | 닉네임 칸 "${nickPre}" | ${ok1 ? '✓' : cell(m)} |`);
        if (eng === 'chromium' && (th === 'pastel' || env === 'm360s')) await shot(P, lookDir(ROOT), `signup-${env}-${th}`);
        // 키보드(휴대폰 · 태블릿) — 칸마다 초점 → 그 칸이 보이는 영역 안 · 화면 스크롤 0
        if (ENVS[env].touch) {
          for (const [i, nm] of [[0, '아이디'], [1, '닉네임'], [2, '비밀번호']]) {
            // 사파리처럼: 초점 칸이 키보드에 가리는 만큼만 밀어 올림(이미 위에 있으면 0) — 흉내 키보드 기본(늘 키보드 높이만큼)은 위쪽 칸을 화면 밖으로 밀었다
            const kh = ENVS[env].kb ?? 300;
            await kb(P, 0, 0);
            const need = await P.evaluate(`(() => { const el = document.querySelectorAll('.guest-signup input')[${i}]; el?.focus(); const r = el.getBoundingClientRect(); return Math.max(0, Math.min(${kh}, Math.ceil(r.bottom + 8 - (innerHeight - ${kh})))); })()`);
            await kb(P, kh, need);
            await sleep(350);
            const v = await P.evaluate(`(() => { const el = document.querySelectorAll('.guest-signup input')[${i}]; const vv = visualViewport; const r = el.getBoundingClientRect(); const se = document.scrollingElement; return { top: Math.round(r.top), bottom: Math.round(r.bottom), vvTop: Math.round(vv.offsetTop), vvBot: Math.round(vv.offsetTop + vv.height), pageV: Math.max(0, se.scrollHeight - innerHeight), focus: document.activeElement === el }; })()`);
            const okk = v.focus && v.top >= v.vvTop - 0.5 && v.bottom <= v.vvBot + 0.5 && v.pageV === 0;
            if (!okk) bad += 1;
            rows.push(`| ${eng} | ${env} | ${th} | 키보드 · ${nm} | 칸 ${v.top}~${v.bottom} · 보이는 ${v.vvTop}~${v.vvBot} · 화면 스크롤 ${v.pageV} | ${okk ? '✓' : '✗'} |`);
            if (eng === 'chromium' && i === 2 && th === 'pastel') await shot(P, lookDir(ROOT), `signup-kb-${env}`);
          }
          await kbDown(P);
        }
        // 진짜 가입(크기마다 한 번 · 파스텔)
        if (th === 'pastel') {
          n += 1;
          // ★ 검사 봇 아이디 모양(uic…)이면 검사 서버가 가입 선물을 주지 않는다(R137) → 봇 모양이 아닌 아이디(r162sg…) · 끝에 지운다
          const login = `r162sg${Date.now().toString(36).slice(-4)}${n}`.toLowerCase();
          const nick = `가입${Date.now().toString(36).slice(-4)}${n}`.slice(0, 10);
          await P.setInput('.guest-signup input:nth-of-type(1)', login);
          await P.evaluate(`(() => { const ins = document.querySelectorAll('.guest-signup input'); const set = (el, v) => { const d = Object.getOwnPropertyDescriptor(el.constructor.prototype, 'value'); d.set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); }; set(ins[0], ${JSON.stringify(login)}); set(ins[1], ${JSON.stringify(nick)}); set(ins[2], 'uic1234'); })()`);
          await P.evaluate("document.querySelector(\".guest-signup button[type='submit']\")?.click()");
          const gift = await P.waitFor('document.querySelector("[data-signup-gift]") !== null', 8000);
          const g = gift ? await P.evaluate("(() => { const m = document.querySelector('[data-signup-gift]'); return { carry: m.querySelector('[data-signup-carry]')?.innerText ?? '', belt: m.querySelector('[data-signup-belt]')?.innerText ?? '', title: m.querySelector('.signup-gift-title')?.innerText ?? '' }; })()") : null;
          // ★ 가입 창이 내려가며 닫히는 동안(밀려 나가는 시트)을 찍지 않는다 — 끝난 뒤 두 단추가 맨 위에 온전히 보이는지 잰다(gpt 사진 10)
          await sleep(700);
          const giftTop = await P.evaluate("(() => [...document.querySelectorAll('[data-signup-gift] .signup-gift-actions button')].every((b) => { const r = b.getBoundingClientRect(); return r.bottom <= innerHeight && [0.2, 0.5, 0.8].every((f) => { const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height * f); return e && b.contains(e); }); }))()");
          if (eng === 'chromium') await shot(P, lookDir(ROOT), `signup-gift-${env}`);
          await P.evaluate("document.querySelector('[data-signup-gift] .ghost')?.click()");
          await sleep(500);
          const after = await P.evaluate("(() => ({ btn: !!document.querySelector('[data-guest-signup]'), badge: !!document.querySelector('[data-gb-guest]'), nick: document.querySelector('[data-gb-me] .nick')?.innerText ?? '' }))()");
          await P.goto(ctx.BASE);
          await P.waitFor("document.querySelector('[data-gb-home]') !== null", 10000);
          const me = await P.evaluate("fetch('/api/auth/me').then((r) => r.json()).then((j) => j.account)");
          const db = await withPg(async (c) => (await c.query(`SELECT is_guest, login_id FROM accounts WHERE id = $1`, [id])).rows[0]);
          const ok = gift && giftTop && /50P/.test(g.title) && /12345P|12,345P/.test(g.carry.replace(/\s/g, '')) && /\+\d+P/.test(g.belt) && !after.btn && !after.badge && after.nick === nick && me.accountId === id && me.isGuest === false && db.is_guest === false && db.login_id === login;
          if (!ok) bad += 1;
          rows.push(`| ${eng} | ${env} | ${th} | 진짜 가입 | 선물 단추 ${giftTop ? '온전' : '가림✗'} · "${g?.title ?? '—'}" · "${g?.carry ?? ''}" · "${g?.belt ?? ''}" · 뒤: 단추 ${after.btn ? '남음✗' : '없음'} · 딱지 ${after.badge ? '남음✗' : '없음'} · 이름 ${after.nick} · 새로고침 회원 ${me.isGuest === false ? '○' : '✗'} · 같은 id ${me.accountId === id ? '○' : '✗'} | ${ok ? '✓' : '✗'} |`);
          created = created.filter((x) => x !== id);
        }
        await P.close();
      }
    }
  }
  writeTable(tdir(ROOT), `${TAG()}-signup.md`, rows);
  console.log(`[r162 signup] ${rows.length - 2}칸 · 걸림 ${bad}`);
  return bad;
}

// ─────────────────────────────────────────────────────────────────────────────
// room — 손님이 섞인 방(회원 방장 + 손님 3 · 10명) — 참가자 칸 · 채팅 줄의 손님 딱지 · 가장 긴 임시 이름 · 겹침 · 스크롤
// ─────────────────────────────────────────────────────────────────────────────
async function roomWithGuests(ctx, eng, env, { total = 4, theme = 'pastel' } = {}) {
  const st = Date.now().toString(36).slice(-4);
  const M = await sockBot(ctx, `r162m${st}`, `방장${st}`.slice(0, 10));
  const room = await new Promise((r) => { M.once('room.state', (s) => r(s.room)); M.emit('room.create', { title: 'R162 손님 방', kind: 'quiz', maxPlayers: 10 }); });
  const bots = [M];
  for (let i = 0; i < total - 2; i += 1) {
    const b = i % 2 === 0 ? await guestBot(ctx, `${LONG_GUEST.slice(0, 8)}${i}`.slice(0, 10)) : await sockBot(ctx, `r162b${i}${st}`, `회원봇${i}${st}`.slice(0, 10));
    b.emit('room.join', { roomId: room.code });
    bots.push(b);
    await sleep(80);
  }
  const { P, id } = await guestPage(ctx, eng, env, { long: true, theme, first: false });
  await P.goto(`${ctx.BASE}/r/${room.code}`);
  if (!(await P.waitFor("document.querySelector('.stage') !== null", 12000))) throw new Error('방에 못 들어감');
  await sleep(500);
  for (let i = 0; i < 6; i += 1) {
    bots[1 + (i % (bots.length - 1))].emit('chat.send', { text: `채팅 ${i + 1} 손님 딱지 확인 줄`, epoch: null });
    await sleep(60);
  }
  await P.evaluate(`(() => { const ws = null; return ws; })()`);
  return { M, bots, P, room, id, close: async () => { for (const b of bots) b.close(); await P.close(); } };
}
async function partRoom(ctx) {
  const { ROOT } = ctx;
  const rows = ['| 엔진 | 크기 | 테마 | 인원 | 손님 딱지(칸 · 채팅) | 잣대 |', '|---|---|---|---|---|---|'];
  let bad = 0;
  for (const env of [...PHONES, ...PCS]) {
    for (const eng of engOf(env)) {
      for (const total of [4, 10]) {
        const r = await roomWithGuests(ctx, eng, env, { total });
        // 내 채팅 한 줄(가장 긴 임시 이름 + 딱지)
        await r.P.evaluate("(() => { const i = document.querySelector('[data-chat-input]'); if (!i) return; const d = Object.getOwnPropertyDescriptor(i.constructor.prototype, 'value'); d.set.call(i, '손님 채팅 한 줄'); i.dispatchEvent(new Event('input', { bubbles: true })); i.form?.requestSubmit?.(); })()");
        await sleep(700);
        for (const th of themes()) {
          if (th !== 'pastel' && !['m360s', 'pc'].includes(env)) continue;
          await r.P.evaluate(THEME_JS(th));
          await sleep(300);
          const badges = await r.P.evaluate("(() => ({ seat: document.querySelectorAll('.seat-card [data-guest-badge], .seat [data-guest-badge]').length, chat: document.querySelectorAll('.chat-line [data-guest-badge]').length, people: document.querySelectorAll('[data-guest-badge]').length }))()");
          const m = await measure(r.P, null, []);
          const nickMin = await r.P.evaluate("(() => { const nn = [...document.querySelectorAll('.seat-nick')].filter((e) => e.getClientRects().length); return Math.min(...nn.map((e) => parseFloat(getComputedStyle(e).fontSize)), 99); })()");
          const ok = m.ok && badges.people > 0 && nickMin >= 11;
          if (!ok) bad += 1;
          rows.push(`| ${eng} | ${env} | ${th} | ${total} | 칸 ${badges.seat} · 채팅 ${badges.chat} · 이름 글자 최소 ${nickMin === 99 ? '—' : nickMin}px | ${ok ? '✓' : cell(m)} |`);
          if (eng === 'chromium' && (th === 'pastel' ? ['m360s', 'm390', 'ipadmini-l', 'pc', 'pc-qhd'].includes(env) : true)) await shot(r.P, lookDir(ROOT), `room-${total}-${env}-${th}`);
        }
        await r.close();
      }
    }
  }
  writeTable(tdir(ROOT), `${TAG()}-room.md`, rows);
  console.log(`[r162 room] ${rows.length - 2}칸 · 걸림 ${bad}`);
  return bad;
}

// ─────────────────────────────────────────────────────────────────────────────
// result — 판 끝 결과 화면의 손님 한 줄(본인에게만 · 가장 긴 글 = 포인트 5자리) · 결과 화면 스크롤 0
// ─────────────────────────────────────────────────────────────────────────────
async function partResult(ctx) {
  const { ROOT, withPg } = ctx;
  const rows = ['| 엔진 | 크기 | 테마 | 인원 | 한 줄 | 잣대 |', '|---|---|---|---|---|---|'];
  let bad = 0;
  for (const env of [...PHONES, ...PCS]) {
    for (const eng of engOf(env)) {
      for (const total of [4, 10]) {
        const r = await roomWithGuests(ctx, eng, env, { total });
        await withPg((c) => c.query(`INSERT INTO point_grants (account_id, amount, reason, note, seen_at) VALUES ($1, 12345, 'admin', 'r162 검사', now())`, [r.id]));
        await toResult(ctx, r);
        for (const th of themes()) {
          if (th !== 'pastel' && !['m360s', 'pc'].includes(env)) continue;
          await r.P.evaluate(THEME_JS(th));
          await sleep(400);
          const line = await r.P.evaluate("document.querySelector('[data-guest-result=game]')?.innerText.replace(/\\s+/g, ' ') ?? ''");
          const m = await measure(r.P, { root: '.result-card', checks: [{ k: 'A8', els: '.guest-result-line *' }] }, []);
          const cut = await r.P.evaluate("(() => { const t = document.querySelector('.guest-result-text'); return t ? t.scrollWidth > t.clientWidth + 1 : true; })()");
          // 보임 — 칸 안 스크롤(결과 카드 맞춤 fit-card)에 가려졌나(가려져도 잣대 걸림은 아님 — 결과 카드의 다른 아래 줄과 같은 규칙 · 보고에 적음)
          const seen = await r.P.evaluate("(() => { const e = document.querySelector('[data-guest-result=game]'); if (!e) return '없음'; const b = e.getBoundingClientRect(); for (let p = e.parentElement; p; p = p.parentElement) { const cs = getComputedStyle(p); if (/auto|scroll|hidden/.test(cs.overflowY)) { const pb = p.getBoundingClientRect(); if (b.bottom > pb.bottom + 1 || b.top < pb.top - 1) return '카드 안 스크롤 아래'; } } return '보임'; })()");
          // 있어야 함: 화면에 보이거나(보임) 결과 카드 안 스크롤로 닿음(카드 안 스크롤 아래 — 결과 카드의 다른 아래 줄과 같은 규칙) · 없음은 걸림
          const ok = m.ok && !cut && /12,3\d\dP|12,395P/.test(line) && seen !== '없음';
          if (!ok) bad += 1;
          rows.push(`| ${eng} | ${env} | ${th} | ${total} | ${line}${cut ? ' ✗ 잘림' : ''} · ${seen} | ${ok ? '✓' : cell(m)} |`);
          if (eng === 'chromium' && (th === 'pastel' ? ['m360s', 'm390', 'pc', 'pc-qhd'].includes(env) : true)) await shot(r.P, lookDir(ROOT), `result-${total}-${env}-${th}`);
        }
        await r.close();
      }
    }
  }
  writeTable(tdir(ROOT), `${TAG()}-result.md`, rows);
  console.log(`[r162 result] ${rows.length - 2}칸 · 걸림 ${bad}`);
  return bad;
}

// ─────────────────────────────────────────────────────────────────────────────
// solo — 혼자 하기 첫 화면(가입하면 ○○벨트 · 아이템 = 가입 안내) · 끝 화면 한 줄
// ─────────────────────────────────────────────────────────────────────────────
async function partSolo(ctx) {
  const { ROOT } = ctx;
  const rows = ['| 엔진 | 크기 | 테마 | 화면 | 글 | 잣대 |', '|---|---|---|---|---|---|'];
  let bad = 0;
  for (const env of [...PHONES, ...PCS]) {
    for (const eng of engOf(env)) {
      const { P } = await guestPage(ctx, eng, env, { long: true, points: 12345, belt: true });
      await P.evaluate("document.querySelector('[data-gb-solo]')?.click()");
      await P.waitFor("document.querySelector('[data-solo=start]') !== null", 8000);
      await sleep(600);
      for (const th of themes()) {
        if (th !== 'pastel' && !['m360s', 'pc'].includes(env)) continue;
        await P.evaluate(THEME_JS(th));
        await sleep(300);
        const txt = await P.evaluate("[document.querySelector('[data-solo-belt]')?.innerText ?? '', document.querySelector('[data-item-sum]')?.innerText ?? ''].join(' / ').replace(/\\s+/g, ' ')");
        const m = await measure(P, null, [['[시작]', '[data-solo-start]']]);
        const ok = m.ok && /가입하면 브라운벨트 III|가입하면 .+벨트/.test(txt) && /가입하면 살 수 있어요/.test(txt);
        if (!ok) bad += 1;
        rows.push(`| ${eng} | ${env} | ${th} | 시작 | ${txt} | ${ok ? '✓' : cell(m)} |`);
        if (eng === 'chromium' && (th === 'pastel' || ['m360s', 'pc'].includes(env))) await shot(P, lookDir(ROOT), `solo-start-${env}-${th}`);
      }
      // 끝 화면 — 포기 셋(목숨 셋)
      await P.evaluate(THEME_JS('pastel'));
      await P.evaluate("document.querySelector('[data-solo-start]')?.click()");
      for (let i = 0; i < 3; i += 1) {
        await P.waitFor("document.querySelector('[data-solo-giveup]') !== null || document.querySelector('[data-solo=end]') !== null", 20000);
        if (await P.evaluate("document.querySelector('[data-solo=end]') !== null")) break;
        await sleep(400);
        await P.evaluate("document.querySelector('[data-solo-giveup]')?.click()");
        await sleep(250);
        await P.evaluate("document.querySelector('[data-solo-giveup]')?.click()");
        await P.waitFor("document.querySelector('[data-solo-next-btn]') !== null || document.querySelector('[data-solo=end]') !== null", 8000);
        await sleep(500);
        await P.evaluate("document.querySelector('[data-solo-next-btn]')?.click()");
        await sleep(600);
      }
      const end = await P.waitFor("document.querySelector('[data-solo=end]') !== null", 30000);
      await sleep(800);
      await P.evaluate("document.querySelectorAll('[data-solo-promo]').forEach((e) => e.remove())");
      const line = end ? await P.evaluate("document.querySelector('[data-guest-result=solo]')?.innerText.replace(/\\s+/g, ' ') ?? ''") : '';
      const m = end ? await measure(P, null, [['손님 한 줄', '[data-guest-result=solo]']]) : { ok: false, fails: ['끝 화면 안 옴'] };
      const ok = m.ok && /가입하면 .*벨트/.test(line);
      if (!ok) bad += 1;
      rows.push(`| ${eng} | ${env} | pastel | 끝 | ${line} | ${ok ? '✓' : cell(m)} |`);
      if (eng === 'chromium') await shot(P, lookDir(ROOT), `solo-end-${env}`);
      await P.close();
    }
  }
  writeTable(tdir(ROOT), `${TAG()}-solo.md`, rows);
  console.log(`[r162 solo] ${rows.length - 2}칸 · 걸림 ${bad}`);
  return bad;
}

// ─────────────────────────────────────────────────────────────────────────────
// invite — 초대 링크로 처음 옴 → 첫 화면(초대 한 줄) → [바로 시작] 한 번에 그 방 · 잠긴 방 6자리 코드 주소 → 비밀번호 창
// ─────────────────────────────────────────────────────────────────────────────
async function partInvite(ctx) {
  const { ROOT, BASE } = ctx;
  const rows = ['| 엔진 | 크기 | 길 | 값 | 잣대 |', '|---|---|---|---|---|'];
  let bad = 0;
  for (const env of pick(['m360s', 'm390', 'pc'])) {
    for (const eng of engOf(env)) {
      const st = Date.now().toString(36).slice(-4);
      const M = await sockBot(ctx, `r162i${st}`, `초대방장${st}`.slice(0, 10));
      const room = await new Promise((r) => { M.once('room.state', (s) => r(s.room)); M.emit('room.create', { title: 'R162 초대', kind: 'quiz', maxPlayers: 8 }); });
      const P = await openPage(eng, env, `r162inv-${eng}-${env}`, { base: BASE });
      await P.goto(`${BASE}/r/${room.id}`);
      await P.waitFor("document.querySelector('[data-first-start]') !== null", 8000);
      const line = await P.evaluate("document.querySelector('.first-invite')?.innerText ?? ''");
      const m0 = await measure(P, null, [['초대 한 줄', '.first-invite'], ['[바로 시작]', '[data-first-start]']]);
      const fi = JSON.parse(await P.evaluate(FOOT_JS));
      const fbi = footBad(fi);
      if (fbi) bad += 1;
      rows.push(`| ${eng} | ${env} | 초대 첫 화면 아래 줄(R165) | ${footCell(fi)} | ${fbi ? `★${fbi}` : '✓'} |`);
      if (eng === 'chromium') await shot(P, lookDir(ROOT), `invite-first-${env}`);
      await P.evaluate("document.querySelector('[data-first-start]')?.click()");
      const inRoom = await P.waitFor("document.querySelector('.stage') !== null", 12000);
      const ok = m0.ok && /초대받은 방/.test(line) && inRoom;
      if (!ok) bad += 1;
      rows.push(`| ${eng} | ${env} | 초대 링크 → [바로 시작] | "${line}" · 방 ${inRoom ? '들어감' : '못 들어감✗'} | ${ok ? '✓' : cell(m0)} |`);
      created.push(await P.evaluate("fetch('/api/auth/me').then((r) => r.json()).then((j) => j.account?.accountId ?? null)"));
      await P.close();
      // 잠긴 방 · 6자리 코드 주소
      const L = await sockBot(ctx, `r162l${st}`, `잠긴방장${st}`.slice(0, 10));
      const lroom = await new Promise((r) => { L.once('room.state', (s) => r(s.room)); L.emit('room.create', { title: 'R162 잠금', kind: 'quiz', maxPlayers: 8, password: '1234' }); });
      const Q = await openPage(eng, env, `r162inv2-${eng}-${env}`, { base: BASE });
      await Q.goto(`${BASE}/r/${lroom.code}`);
      await Q.waitFor("document.querySelector('[data-first-start]') !== null", 8000);
      await Q.evaluate("document.querySelector('[data-first-start]')?.click()");
      const lockAsk = await Q.waitFor("document.querySelector('.locked-join, [data-locked-join], .gb-lock') !== null", 10000);
      if (!lockAsk) bad += 1;
      rows.push(`| ${eng} | ${env} | 잠긴 방 코드 주소 → [바로 시작] | 비밀번호 창 ${lockAsk ? '뜸' : '안 뜸✗'} | ${lockAsk ? '✓' : '✗'} |`);
      if (eng === 'chromium') await shot(Q, lookDir(ROOT), `invite-locked-${env}`);
      created.push(await Q.evaluate("fetch('/api/auth/me').then((r) => r.json()).then((j) => j.account?.accountId ?? null)"));
      await Q.close();
      M.close();
      L.close();
    }
  }
  writeTable(tdir(ROOT), `${TAG()}-invite.md`, rows);
  console.log(`[r162 invite] ${rows.length - 2}칸 · 걸림 ${bad}`);
  return bad;
}

export async function r162Flow(ctx, partArg) {
  const { record, withPg } = ctx;
  mkdirSync(tdir(ctx.ROOT), { recursive: true });
  const parts = partArg.split(',');
  const run = { first: partFirst, home: partHome, gate: partGate, signup: partSignup, room: partRoom, result: partResult, solo: partSolo, invite: partInvite };
  let total = 0;
  for (const p of parts) {
    if (!run[p]) {
      console.log(`[r162] 모르는 갈래 ${p}`);
      continue;
    }
    try {
      const bad = await run[p](ctx);
      total += bad;
      record(`R162 ${p}`, bad === 0, `걸림 ${bad} · 표 tmp/r162/${TAG()}-${p}.md`);
    } catch (err) {
      total += 1;
      record(`R162 ${p}`, false, `멈춤: ${String(err?.message ?? err).slice(0, 200)}`);
      console.log(err);
    }
  }
  // 가입 시험 계정(r162sg… — 판 기록 없음)은 지운다
  await withPg((c) => c.query(`DELETE FROM accounts WHERE login_id LIKE 'r162sg%' AND NOT EXISTS (SELECT 1 FROM game_players g WHERE g.account_id = accounts.id)`)).catch(() => undefined);
  // 이 검사가 만든 손님 — 다음 지우기 대상으로(검사 DB · 30일 넘은 것으로 표시)
  const ids = created.filter(Boolean);
  if (ids.length) await withPg((c) => c.query(`UPDATE accounts SET last_seen_at = now() - interval '40 days' WHERE id = ANY($1::bigint[]) AND is_guest`, [ids])).catch(() => undefined);
  console.log(`[r162] 끝 · 걸림 합 ${total}`);
}
