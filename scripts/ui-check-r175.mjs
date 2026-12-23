// =============================================================================
// ★★★ R175 — 새벽 업데이트 공지 띠 · 알림(`ui-check --r175=band,mg,notice`)
//   band   = 첫 화면 · 혼자 하기(문제 · 해설 · 끝) · 방 대기 · 퀴즈(문제 · 해설 · 결과) · 캐치(맞힘 · 그림) · 라이어: 띠 없음 → 켬 → 끔
//   mg     = 미니게임 20종(하는 중 · 결과)
//   notice = 알림 글: 게임 시작 · 진행 중인 방 입장 · 10분 전 · 1분 전 · 미뤄짐 · 새로 고침 뒤 띠
//   칸마다: 화면 스크롤 0 · 띠 한 줄(잘림 0) · 띠가 아무것도 안 덮음 · 입력칸이 화면 안 · 끄면 처음과 같음 · 휴대폰 키보드가 뜨면 띠가 없고 문제 화면이 띠 없을 때와 같음
//   표 tmp/r175/<R175_SUF>-*.md · 사진 docs/design/r175/ · R175_ENVS · R175_ENGINE
// =============================================================================
import path from 'node:path';
import { rig, goScene } from './ui-check-r143.mjs';
import { THEME_JS } from './ui-check-r157.mjs';
import { openPage, signUpApi, shot, writeTable, kbUp, kbDown } from './ui-check-pw.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ENGINE = process.env.R175_ENGINE ?? 'chromium';
const SUF = process.env.R175_SUF ?? 'x';
export const R175_SECRET = 'r175-test-secret-r175-test-secret-0';
const listOr = (k, d) => (process.env[k] ? process.env[k].split(',') : d);
const PCS = [['1280', 1280, 720], ['1536', 1536, 864], ['q150', 1707, 960], ['fhd', 1920, 1080], ['q125', 2048, 1152], ['qhd', 2560, 1440], ['uhd', 3840, 2160]];
const ENVS = ['pc', 'm360s', 'm360', 'm390', 'fold-c', 'ipadmini-p', 'ipadmini-l'];
const J = async (P, js) => JSON.parse(await P.evaluate(js));
const click = (P, sel) => P.evaluate(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.click(); return true; })()`);

// ub = 띠 높이 · over = 띠에 걸친 보이는 요소 · box = 입력 · 그림 자리
const M_JS = `JSON.stringify((() => { const R = (e) => e.getBoundingClientRect(), vis = (e) => e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const b = document.querySelector('[data-update-band]'), se = document.scrollingElement, B = b ? R(b) : null, sp = b ? [...b.querySelectorAll('span')].filter(vis) : [];
  const over = b ? [...document.querySelectorAll('.wrap button, .wrap input, .wrap canvas, .wrap h1, .wrap .q-text, .wrap .card, .room-head')].filter((e) => vis(e) && !b.contains(e) && !e.closest('.toast-layer, .modal-back') && R(e).top < B.bottom - 0.5 && R(e).bottom > 0.5).map((e) => e.className || e.tagName) : [];
  const vv = window.visualViewport, end = vv.offsetTop + vv.height, inp = [...document.querySelectorAll('[data-chat-input], [data-solo-input]')].filter(vis).map(R), cv = [...document.querySelectorAll('[data-draw-canvas]')].filter(vis).map(R)[0];
  return { band: b ? sp.map((e) => e.innerText).join('|') : null, h: B ? Math.round(B.height) : 0, one: !b || (sp.length === 1 && R(sp[0]).left >= 0 && R(sp[0]).right <= innerWidth && R(sp[0]).height < B.height + 6), over, sv: Math.max(0, se.scrollHeight - innerHeight), sh: Math.max(0, se.scrollWidth - innerWidth),
    inOk: inp.every((r) => r.bottom <= end + 1 && r.top >= vv.offsetTop - 1), inY: inp.map((r) => Math.round(r.bottom)).join('/'), cv: cv ? Math.round(cv.width) : null,
    q: [...document.querySelectorAll('.q-text')].filter(vis).map((e) => Math.max(0, e.scrollHeight - e.clientHeight))[0] ?? null, rk: (() => { const k = document.querySelector('.ranking'); return k ? Math.round(k.clientHeight) : undefined; })(), sig: [...document.querySelectorAll('.card')].filter(vis).map((e) => { const r = R(e); return [r.top, r.height].map(Math.round).join(':'); }).join(' ') }; })())`;

const push = async (ctx, at, postponed = false) => {
  const r = await fetch(`${ctx.BASE}/internal/admin/update-plan`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-admin-internal': R175_SECRET }, body: JSON.stringify({ at, postponed }) });
  if (!r.ok) throw new Error(`update-plan ${r.status}`);
};
const hideToast = (P) => P.evaluate("document.querySelectorAll('.toast-layer').forEach((t) => (t.style.visibility = 'hidden'))");
/** 서버 하나를 여러 화면이 같이 쓰므로 그 사람에게만 켜고 끈다(진짜 길 /internal/admin/update-plan 은 notice 가 잰다) */
const setBand = async (P, at) => {
  P.acc ??= await P.evaluate("fetch('/api/auth/me').then((r) => r.json()).then((j) => j.account.accountId)");
  const r = await P.ctx.request.post(`${new URL(P.pw.url()).origin}/debug/site-update`, { data: { accountId: P.acc, at } });
  if ((await r.json()).n !== 1) throw new Error('띠를 켤 소켓이 없음');
  await sleep(350); await hideToast(P);
};
const T5 = () => { const d = Math.ceil(Date.now() / 1800_000) * 1800_000 + 1800_000; return d; };
const pic = (ctx, P, n) => shot(P, path.join(ctx.ROOT, 'docs', 'design', 'r175'), `${n}${ENGINE === 'webkit' ? '-safari' : ''}`);

/** ResizeObserver loop = 크기가 바뀐 그림에서 다음 그림으로 미뤘다는 브라우저 알림(오류 아님) */
const errs = (P) => (P.pageErrors ?? []).filter((x) => !/ResizeObserver loop/.test(x));

function recorder(env) {
  const rows = [], c = { cells: 0, bad: 0 };
  const e = (name, ok, d = '') => { c.cells += 1; if (!ok) c.bad += 1; const t = typeof d === 'string' ? d : JSON.stringify(d); rows.push([env, name, ok ? 'OK' : '★', t]); if (!ok) console.log(`  ★ ${ENGINE}/${env} ${name} ${t}`); return ok; };
  return { rows, c, e };
}
/** 지금 화면을 띠 없음 → 켬 → 끔으로 */
async function cell(ctx, P, rec, name, { kb = false, photo = true, themes = false } = {}) {
  const env = P.envName, pc = P.env.form === 'pc';
  for (const [zn, w, h] of pc ? PCS : [[env, null, null]]) {
    if (w) { await P.pw.setViewportSize({ width: w, height: h }); await sleep(300); }
    const a = await J(P, M_JS);
    await setBand(P, T5());
    const b = await J(P, M_JS);
    if (photo && (!pc || ['1280', 'qhd'].includes(zn))) await pic(ctx, P, `${name}-${zn}`);
    if (themes) for (const th of ['night', 'office']) { await P.evaluate(THEME_JS(th)); await sleep(150); const m = await J(P, M_JS); rec.e(`${name} ${zn} ${th}`, m.one && !m.over.length, m); if (!pc || zn === '1280') await pic(ctx, P, `${name}-${zn}-${th}`); await P.evaluate(THEME_JS('pastel')); await sleep(100); }
    await setBand(P, null);
    const z = await J(P, M_JS);
    rec.e(`${name} ${zn}`, !!b.band && b.one && !b.over.length && b.sv <= a.sv && !b.sh && b.sv === 0 && b.inOk && (b.q ?? 0) <= (a.q ?? 0), { 띠: b.band, h: b.h, 스크롤: `${a.sv}→${b.sv}`, 그림판: a.cv ? `${a.cv}→${b.cv}` : undefined, 순위칸: b.rk ? `${a.rk}→${b.rk}` : undefined, 글칸넘침: a.q === null ? undefined : `${a.q}→${b.q}`, 덮음: b.over, 입력: b.inOk });
    rec.e(`${name} ${zn} 끄면 처음과 같음`, z.band === null && z.sig === a.sig && z.sv === a.sv, z.sig === a.sig ? '' : `${a.sig} → ${z.sig}`);
  }
  if (pc) { await P.pw.setViewportSize({ width: 1280, height: 720 }); await sleep(200); }
  if (kb && P.env.touch) {
    await kbUp(P); await sleep(250);
    const a = await J(P, M_JS);
    await setBand(P, T5());
    const b = await J(P, M_JS);
    rec.e(`${name} 키보드`, b.band === null && b.sig === a.sig && b.inOk, { 띠: b.band, 같음: b.sig === a.sig });
    await pic(ctx, P, `${name}-kb-${env}`);
    await kbDown(P); await sleep(350);
    const m = await J(P, M_JS);
    rec.e(`${name} 키보드 내리면 띠가 돌아옴`, !!m.band && !m.sv && !m.over.length, m);
    await setBand(P, null);
  }
}

async function bandHome(ctx, env, rec) {
  const { BASE } = ctx;
  const P = await openPage(ENGINE, env, `r175-${env}`, { base: BASE });
  try {
    const t = Date.now().toString(36).slice(-4), k = env.replace(/\W/g, '');
    await signUpApi(P, BASE, `${ctx.ACCOUNT_PREFIX}_r5${k}${t}`.toLowerCase().slice(0, 20), `띠${k}${t}`.slice(0, 10));
    const acc = await P.ctx.request.get(`${BASE}/api/auth/me`).then((r) => r.json()).then((j) => j.account.accountId);
    const ids = await ctx.withPg(async (c) => (await c.query("SELECT id::text FROM questions WHERE status = 'approved' AND is_active AND question_type = 'short_answer' AND explanation IS NOT NULL ORDER BY char_length(explanation) DESC, id LIMIT 3")).rows.map((r) => r.id));
    await fetch(`${BASE}/debug/solo-next`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ accountId: acc, ids }) });
    await P.goto(`${BASE}/`);
    if (!(await P.waitFor("document.querySelector('[data-gb-solo]') !== null", 12000))) throw new Error('첫 화면 못 만남');
    await sleep(600); await hideToast(P);
    await cell(ctx, P, rec, 'home', { themes: true });
    await click(P, '[data-gb-solo]');
    await P.waitFor("document.querySelector('[data-solo-start]') !== null", 8000); await sleep(300);
    await cell(ctx, P, rec, 'solo-start', { photo: false });
    await click(P, '[data-solo-start]');
    for (let i = 1; i <= 3; i += 1) {
      if (!(await P.waitFor(`document.querySelector('[data-solo-q]')?.dataset.soloPhase === 'question' && document.querySelector('[data-solo-q]').dataset.soloQ === '${i}'`, 25000))) throw new Error(`혼자 하기 ${i} 안 나옴`);
      await sleep(400);
      if (i === 1) await cell(ctx, P, rec, 'solo-q', { kb: true });
      await click(P, '[data-solo-giveup]'); await sleep(150); await click(P, '[data-solo-giveup]');
      await P.waitFor("document.querySelector('[data-solo-reveal]') !== null", 6000); await sleep(300);
      if (i === 1) { await click(P, '[data-solo-pause]'); await P.waitFor("!!document.querySelector('[data-solo-resume]')", 4000); await cell(ctx, P, rec, 'solo-explain'); await click(P, '[data-solo-resume]'); }
    }
    await P.waitFor("document.querySelector('.solo-end') !== null", 25000); await sleep(600);
    await P.evaluate("document.querySelector('[data-solo-promo]')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))"); await sleep(300);
    await cell(ctx, P, rec, 'solo-end');
    if (errs(P).length) rec.e('화면 오류', false, errs(P)[0]);
  } finally { await P.close().catch(() => {}); }
}

async function bandRoom(ctx, env, rec, kind) {
  const n = kind === 'liar' ? 8 : 10;
  const r = await rig(ctx, { kind: kind === 'liar' ? 'liar' : kind === 'draw' ? 'draw' : 'quiz', n, engine: ENGINE, env, tag: `${kind[0]}${ENVS.indexOf(env)}`, chat: 6 });
  const { P, M } = r;
  try {
    await sleep(500); await hideToast(P);
    if (kind === 'quiz') {
      await cell(ctx, P, rec, 'room', { kb: true });
      if (!(await goScene(ctx, r, 'quiz'))) throw new Error('퀴즈 못 감');
      await sleep(400); await cell(ctx, P, rec, 'quiz', { kb: true });
      M.emit('host.forceSkip', { epoch: M.epoch ?? null });
      if (await P.waitFor("document.querySelector('.reveal-card, .reveal') !== null", 6000)) { await sleep(500); await cell(ctx, P, rec, 'quiz-reveal'); }
      for (let i = 0; i < 80 && !M.result; i += 1) { M.emit('host.forceSkip', { epoch: M.epoch ?? null }); await sleep(500); }
      if (!(await P.waitFor("document.querySelector('.result-card, .fb-result-head') !== null", 20000))) throw new Error('결과 못 감');
      await sleep(900); await cell(ctx, P, rec, 'result');
    } else if (kind === 'draw') {
      if (!(await goScene(ctx, r, 'guesser'))) throw new Error('캐치 못 감');
      await cell(ctx, P, rec, 'catch-guess', { kb: true });
      M.emit('draw.testNextDrawer', { target: r.hId }); M.emit('draw.testStep', {});
      await P.waitFor("document.querySelector('.room')?.dataset.drawPhase === 'reveal'", 8000); await sleep(500);
      await cell(ctx, P, rec, 'catch-reveal', { photo: false });
      M.emit('draw.testStep', {});
      if (!(await P.waitFor("document.querySelector('[data-draw-canvas]')?.classList.contains('can') && document.querySelector('.room')?.dataset.drawPhase === 'draw'", 15000))) throw new Error('그리는 차례 못 감');
      await sleep(500); await cell(ctx, P, rec, 'catch-draw');
    } else {
      if (!(await goScene(ctx, r, 'liar-me'))) throw new Error('라이어 못 감');
      await cell(ctx, P, rec, 'liar-say', { kb: true });
      M.emit('liar.hostVote', {});
      if (await P.waitFor("document.querySelector('[data-liar-phase]')?.dataset.liarPhase === 'vote'", 8000)) { await sleep(400); await cell(ctx, P, rec, 'liar-vote'); } else rec.e('라이어 투표 못 감', false);
    }
    if (errs(P).length) rec.e(`${kind} 화면 오류`, false, errs(P)[0]);
  } finally { await r.close().catch(() => {}); }
}

async function mgRoom(ctx, env, rec, keys, no) {
  const r = await rig(ctx, { kind: 'quiz', n: 4, engine: ENGINE, env, tag: `m${ENVS.indexOf(env)}${no}`, chat: 2 });
  const { M, P } = r;
  try {
    let mg = null;
    M.on('minigame.state', (p) => (mg = p.minigame)); M.on('minigame.ended', () => (mg = null));
    const until = async (f, ms = 12000) => { const end = Date.now() + ms; while (!f()) { if (Date.now() > end) throw new Error(`기다림 끝 ${mg?.key} ${mg?.phase}`); await sleep(40); } };
    M.emit('lobby.updateSettings', { questionCount: 5, minigameOnly: true, minigameRounds: keys.length, minigameKeys: keys });
    await sleep(400); M.emit('game.start', {});
    for (let i = 1; i <= keys.length; i += 1) {
      await until(() => mg?.series?.index === i);
      const { key, token } = mg;
      const step = async () => { const w = `${mg.phase}${mg.roundIndex}`; M.emit('minigame.testStep', {}); await until(() => !mg || mg.token !== token || `${mg.phase}${mg.roundIndex}` !== w); await sleep(450); };
      while (mg.phase !== 'play') await step();
      await hideToast(P); await cell(ctx, P, rec, `mg-${key}`, { photo: ['photo', 'blackjack', 'order'].includes(key) });
      let seen = false;
      while (mg && mg.token === token && mg.phase !== 'outro') { await step(); if (!seen && mg?.token === token && mg.phase !== 'play') { seen = true; await cell(ctx, P, rec, `mg-${key}-${mg.phase}`, { photo: false }); } }
      if (i < keys.length) M.emit('minigame.testStep', {});
    }
  } finally { await r.close().catch(() => {}); }
}

/** 진짜 서버 길로 — 이 묶음은 한 환경씩(서버의 공지는 하나) */
async function notice(ctx, env, rec) {
  const toast = async (P) => P.evaluate("document.querySelector('.toast-message')?.innerText ?? null");
  const wait = async (P, re, ms = 8000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) { const t = await toast(P); if (t && re.test(t)) return t; } return (await toast(P)) ?? '없음'; };
  const fits = (P) => J(P, `JSON.stringify((() => { const t = document.querySelector('.toast').getBoundingClientRect(), b = document.querySelector('[data-update-band]')?.getBoundingClientRect(), i = [...document.querySelectorAll('[data-chat-input], [data-solo-input]')].filter((e) => e.getClientRects().length).map((e) => e.getBoundingClientRect()), se = document.scrollingElement; return { in: t.left >= 0 && t.right <= innerWidth && t.top >= 0 && t.bottom <= innerHeight, band: !b || t.top >= b.bottom, input: i.every((r) => t.bottom <= r.top || t.top >= r.bottom), sv: Math.max(0, se.scrollHeight - innerHeight) }; })())`);
  const good = (f) => f.in && f.band && f.input && !f.sv;
  await push(ctx, null);
  const raw = (h, body) => fetch(`${ctx.BASE}/internal/admin/update-plan`, { method: 'POST', headers: { 'content-type': 'application/json', ...h }, body: JSON.stringify(body) }).then((x) => x.status);
  rec.e('비밀값 없으면 404 · 지난 시각은 400', (await raw({}, { at: T5() })) === 404 && (await raw({ 'x-admin-internal': R175_SECRET }, { at: Date.now() - 600_000 })) === 400);
  const r = await rig(ctx, { kind: 'quiz', n: 4, engine: ENGINE, env, tag: `n${ENVS.indexOf(env)}`, chat: 2 });
  const { M, P } = r;
  try {
    const at = T5();
    await push(ctx, at);
    rec.e('서버가 켜면 바로 띠', await P.waitFor("document.querySelector('[data-update-band]') !== null", 3000));
    rec.e('방 대기에서는 알림 없음', (await toast(P)) === null, String(await toast(P)));
    M.emit('lobby.updateSettings', { mode: 'quiz', minigameOnly: false, minigames: false, questionCount: 5 }); await sleep(400);
    M.emit('game.start', {});
    let t = await wait(P, /끝나요/);
    rec.e('게임 시작 → 알림', /시( \d+분)?에 업데이트해요\. 방이 닫히고 진행 중인 게임도 끝나요\.$/.test(t), t);
    let f = await fits(P); rec.e('  자리', good(f), f);
    await P.waitFor("document.querySelector('.question-card .q-text') !== null", 20000);
    await pic(ctx, P, `toast-start-${env}`);
    await P.waitFor("document.querySelector('.toast') === null", 9000);
    await sleep(1200);
    rec.e('같은 게임에서 다시 안 뜸', (await toast(P)) === null, String(await toast(P)));
    await P.goto(P.pw.url());
    t = await wait(P, /끝나요/, 12000);
    rec.e('진행 중인 방에 들어옴(새로 고침) → 띠 + 알림', /끝나요\.$/.test(t) && (await P.evaluate("document.querySelector('[data-update-band]') !== null")), t);
    for (const m of [10, 1]) {
      await push(ctx, Date.now() + m * 60_000 + 4000);
      t = await wait(P, new RegExp(`^${m}분 뒤`), 9000);
      rec.e(`${m}분 전 알림`, t === `${m}분 뒤 업데이트해요. 방이 닫히고 진행 중인 게임도 끝나요.`, t);
      f = await fits(P); rec.e('  자리', good(f), f);
      if (m === 10) await pic(ctx, P, `toast-10min-${env}`);
    }
    await push(ctx, null, true);
    t = await wait(P, /미뤄졌/, 4000);
    rec.e('취소 → 띠 내림 · 미뤄졌어요', t === '업데이트가 미뤄졌어요.' && (await P.evaluate("document.querySelector('[data-update-band]') === null && !document.documentElement.classList.contains('has-ub')")), t);
    await pic(ctx, P, `toast-postponed-${env}`);
    if (errs(P).length) rec.e('화면 오류', false, errs(P)[0]);
  } finally { await r.close().catch(() => {}); await push(ctx, null).catch(() => {}); }
}

const MG = ['ox', 'order', 'many', 'unique', 'cake', 'balance', 'reaction', 'typing', 'circle', 'angle', 'price', 'photo', 'estimate', 'photoyear', 'which', 'minority', 'oddone', 'gauge', 'blackjack', 'tap'];

export async function r175Flow(ctx, partArg) {
  for (const part of partArg.split(',')) {
    const all = [];
    let cells = 0, bad = 0;
    const one = async (env, name, fn) => { const rec = recorder(env); try { await fn(rec); } catch (x) { rec.e(`${name} 흐름`, false, String(x?.stack ?? x).slice(0, 400)); } cells += rec.c.cells; bad += rec.c.bad; all.push(...rec.rows); };
    const envs = listOr('R175_ENVS', part === 'notice' ? ['pc', 'm360s', 'm390'] : ENVS);
    if (part === 'notice') for (const env of envs) await one(env, part, (rec) => notice(ctx, env, rec));
    else {
      // 방마다 따로라 나란히(R175_KEYS · R175_SCENES 로 여러 실행에 나눌 수도 있다)
      const jobs = envs.flatMap((env) => {
        if (part === 'mg') { const ks = listOr('R175_KEYS', MG), n = Math.ceil(ks.length / Number(process.env.R175_CHUNK ?? 5)); return Array.from({ length: n }, (_, i) => () => one(env, `mg${i}`, (rec) => mgRoom(ctx, env, rec, ks.filter((_, j) => j % n === i), i))); }
        return listOr('R175_SCENES', ['home', 'quiz', 'draw', 'liar']).map((k) => () => one(env, k, (rec) => (k === 'home' ? bandHome(ctx, env, rec) : bandRoom(ctx, env, rec, k))));
      });
      await Promise.all(jobs.map(async (j, i) => { await sleep(i * 300); await j(); }));
    }
    writeTable(path.join(ctx.ROOT, 'tmp', 'r175'), `${SUF}-${part}-${ENGINE}.md`, all.map((x) => `| ${x.join(' | ')} |`));
    ctx.record(`R175 ${part} ${ENGINE} — ${cells}칸`, bad === 0 && cells > 0, `걸림 ${bad}`);
  }
}
