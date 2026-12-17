// =============================================================================
// ★★★ R159 — ① 노래 화면 넘침 닫기(키보드 없는 맞춤 맨 끝 표지 줄이기 · 안 A) · ② 아래 줄 두 줄 꼴(단추 줄 + 점 줄)
//   `ui-check --r159=scan|rev|skip|look|cmp|cover` · R159_TAG=base|b2|a1 … · 고치기 전 빌드 = CLIENT_DIST=tmp/r158/dist-a3(R158 최종)
//   R143_ENGINE=chromium|webkit · R159_ENV(기본 m360s) · R159_SIZES · R159_N · R159_ROLES · R159_MODES · R159_KB(0|1|both) · R159_FAIL=play · QW_THEME
//   표 tmp/r159/<tag>-<part>[-suffix].md · 값 .json · 사진 docs/design/r159/look/{song,quiz}/
// =============================================================================
import { writeFileSync, mkdirSync, readdirSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { kb, shot, writeTable } from './ui-check-pw.mjs';
import { engines } from './ui-check-r143.mjs';

const TAG = () => process.env.R159_TAG ?? 'a1';
const tdir = (ROOT) => path.join(ROOT, 'tmp', 'r159');
const sdir = (ROOT, sub) => path.join(ROOT, 'docs', 'design', 'r159', 'look', sub);
const SUF = () => (process.env.R159_SUFFIX ? `-${process.env.R159_SUFFIX}` : '');
const listOr = (k, def) => (process.env[k] ? process.env[k].split(',') : def);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const within = (p, ms, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(`${what} 시간 넘음`)), ms).unref?.())]);
const ROOM_MS = 12 * 60 * 1000;
const KBS = () => (process.env.R159_KB === 'both' ? [false, true] : process.env.R159_KB === '1' ? [true] : [false]);
const KB_H = 300;
const SIZES7 = ['320x600', '344x882', '360x600', '360x640', '375x667', '390x844', '412x915'];
const THEME = () => process.env.QW_THEME ?? 'basic';

// 한 장면 잼 — 넘침 · 아래 줄(두 단추 세로 가운데 · 점 줄 왼쪽 선 · 겹침 · 깃발) · 표지 · 입력칸 · 맞춤 꼴
const SCENE_JS = `JSON.stringify((() => {
  const r1 = (v) => Math.round(v * 10) / 10;
  const bx = (e) => { if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return { l: r1(r.left), t: r1(r.top), w: r1(r.width), h: r1(r.height), r: r1(r.right), b: r1(r.bottom), cy: r1(r.top + r.height / 2) }; };
  const ov = (a, b) => { if (!a || !b) return 0; const ox = Math.min(a.r, b.r) - Math.max(a.l, b.l), oy = Math.min(a.b, b.b) - Math.max(a.t, b.t); return ox > 0.5 && oy > 0.5 ? r1(Math.min(ox, oy)) : 0; };
  const se = document.scrollingElement;
  const room = document.querySelector('.room');
  const card = document.querySelector('.center-main > .question-card');
  const foot = card?.querySelector('.action-bar.q-foot');
  const btn = foot?.querySelector('button.skip-btn');
  const dots = foot?.querySelector('.vote-dots');
  const host = foot?.querySelector('button.host-next');
  const st = foot?.querySelector('.skip-status');
  const cov = card?.querySelector('.song-cover');
  const inp = document.querySelector('[data-chat-input]');
  const B = bx(btn), D = bx(dots), H = bx(host), S = bx(st);
  const dl = dots ? [...dots.children].map(bx).filter(Boolean) : [];
  // 깃발(.goal::after) 상자 = 그 점 + ::after 자리(top · left · 크기 계산 값)
  let flag = null, flagHit = 0, flagHitWhat = '';
  const g = dots?.querySelector('i.goal');
  if (g) {
    const cs = getComputedStyle(g, '::after'); const gr = g.getBoundingClientRect();
    if (cs.content && cs.content !== 'none') {
      const l = gr.left + parseFloat(cs.left), t = gr.top + parseFloat(cs.top), w = parseFloat(cs.width) || 0, h = parseFloat(cs.height) || 0;
      flag = { l: r1(l), t: r1(t), w: r1(w), h: r1(h), r: r1(l + w), b: r1(t + h) };
      const others = [...dl.filter((_, i) => dots.children[i] !== g).map((x, i) => ['점', x]), ['넘기기', B], ['방장 넘기기', H]];
      for (const [nm, x] of others) { const o = ov(flag, x); if (o > flagHit) { flagHit = o; flagHitWhat = nm; } }
    }
  }
  // 점끼리 · 단추 · 점 덩어리 겹침
  const parts = [['넘기기', B], ['점', D], ['방장 넘기기', H], ['안내', S]].filter(([, x]) => x);
  let overlap = 0, overlapWhat = '';
  for (let i = 0; i < parts.length; i += 1) for (let j = i + 1; j < parts.length; j += 1) { const o = ov(parts[i][1], parts[j][1]); if (o > overlap) { overlap = o; overlapWhat = parts[i][0] + '/' + parts[j][0]; } }
  for (let i = 0; i < dl.length; i += 1) for (let j = i + 1; j < dl.length; j += 1) { const o = ov(dl[i], dl[j]); if (o > overlap) { overlap = o; overlapWhat = '점/점'; } }
  // 줄 수 · 왼쪽 선은 배치 값(offset — 눌린 점의 scale(1.12) 애니메이션은 빼고)
  const dEls = dots ? [...dots.children] : [];
  const dotRows = new Set(dEls.map((e) => e.offsetTop)).size;
  const dot0L = dots && dEls.length ? r1(dots.getBoundingClientRect().left + (dEls[0].offsetLeft - (dots.offsetParent === dEls[0].offsetParent ? dots.offsetLeft : 0)) - (dots.offsetParent === dEls[0].offsetParent ? 0 : 0)) : null;
  const ir = inp?.getBoundingClientRect();
  return {
    over: Math.max(0, se.scrollHeight - innerHeight), overX: Math.max(0, se.scrollWidth - innerWidth), iw: innerWidth, ih: innerHeight,
    state: room?.dataset.state, qFoot: foot?.dataset.qFoot ?? null, split: foot ? foot.dataset.split !== undefined : null,
    cls: ['fit-snug', 'squeeze', 'squeeze2', 'fit-art-off', 'kb-fit'].filter((c) => room?.classList.contains(c)).join(' '),
    qs: room?.dataset.qs, fitArt: room?.style.getPropertyValue('--fit-art') || '', chat0: room?.dataset.chat0 !== undefined,
    foot: bx(foot), btn: B, dots: D, host: H, status: S, dotsN: dl.length, dotRows, votes: dots?.dataset.votes ?? null, goal: dots?.dataset.threshold ?? null,
    btnHostCy: B && H ? r1(Math.abs(B.cy - H.cy)) : null, btnHostTop: B && H ? r1(Math.abs(B.t - H.t)) : null,
    dotsLeftVsBtn: B && dot0L !== null ? r1(dot0L - B.l) : null,
    flag, flagHit, flagHitWhat, overlap, overlapWhat,
    btnH: B?.h ?? null, hostH: H?.h ?? null, btnTxt: btn?.textContent.trim() ?? null,
    cover: bx(cov), coverOn: !!cov && getComputedStyle(cov).display !== 'none', coverDone: !!cov?.classList.contains('done'),
    card: bx(card), inp: ir ? { t: r1(ir.top), b: r1(ir.bottom) } : null, inpIn: ir ? ir.top >= -0.5 && ir.bottom <= innerHeight + 0.5 : null,
    hints: !!card?.querySelector('.q-hints .q-hint.open'), fail: !!card?.querySelector('.song-sound.failed'),
    song: !!card?.querySelector('.song-play'),
  };
})())`;

const short = (b) => (b ? `${b.l}+${b.w}×${b.h}@${b.t}` : '—');

/** 판 열기(노래 · 퀴즈) + 방장 넘김(사람 방장이면) */
async function openRound(ctx, { eng, mode, n, role, env, tag, fail, count = 5 }) {
  const { rig } = await import('./ui-check-r143.mjs');
  const r = await rig(ctx, { kind: 'quiz', n, engine: eng, env, tag });
  if (fail === 'play') await r.P.evaluate("HTMLMediaElement.prototype.play = function () { return Promise.reject(new DOMException('검사 — 재생 거절', 'NotSupportedError')); }");
  r.M.emit('lobby.updateSettings', { mode, minigameOnly: false, minigames: false, questionCount: count, ...(mode === 'song' ? { songCount: Math.max(5, count) } : {}) });
  await sleep(400);
  r.M.emit('game.start', {});
  if (!(await r.P.waitFor("document.querySelector('.question-card .action-bar.q-foot') !== null", 25000))) throw new Error('판 안 열림');
  if (role === 'host') {
    r.M.emit('host.transfer', { accountId: r.hId });
    if (!(await r.P.waitFor("document.querySelector('button.host-next') !== null", 8000))) throw new Error('방장 안 넘어옴');
  }
  return r;
}

const hideToasts = (P) => P.evaluate("document.querySelectorAll('.toast, .toast-layer').forEach((t) => (t.style.visibility = 'hidden'))").catch(() => {});

/** 판정 한 장면 → 걸림 목록 */
function judge(S, { kbOn }) {
  const f = [];
  if (S.over > 0) f.push(`넘침 ${S.over}`);
  if (S.overX > 0) f.push(`가로 넘침 ${S.overX}`);
  if (S.inpIn === false) f.push('입력칸 화면 밖');
  if (S.qFoot === 'active') {
    if (S.btnHostCy !== null && S.btnHostCy > 1) f.push(`두 단추 세로 가운데 차 ${S.btnHostCy}`);
    if (S.split && S.dotsLeftVsBtn !== null && Math.abs(S.dotsLeftVsBtn) > 1) f.push(`점 줄 왼쪽 선 차 ${S.dotsLeftVsBtn}`);
    if (S.overlap > 0) f.push(`겹침 ${S.overlapWhat} ${S.overlap}`);
    if (S.flagHit > 0) f.push(`깃발 겹침 ${S.flagHitWhat} ${S.flagHit}`);
    if (S.dotRows > 1) f.push(`점 ${S.dotRows}줄`);
    if (S.btnH !== null && S.btnH < 40) f.push(`넘기기 높이 ${S.btnH}`);
    if (S.hostH !== null && S.hostH < 40) f.push(`방장 넘기기 높이 ${S.hostH}`);
  }
  void kbOn;
  return f;
}

// ── scan — 판 하나에서 크기 × 키보드를 공개될 때까지 되풀이해 잰다(듣는 중 → 힌트 뒤 · 30초 넘게 3초 안팎마다 같은 크기가 다시 잡힘)
async function partScan(ctx) {
  const { ROOT, record } = ctx;
  const tag = TAG();
  const env = process.env.R159_ENV ?? 'm360s';
  const sizes = listOr('R159_SIZES', env === 'm360s' ? SIZES7 : ['native']).map((x) => (x === 'native' ? null : x.split('x').map(Number)));
  const modes = listOr('R159_MODES', ['song', 'quiz']);
  const ns = listOr('R159_N', ['3', '6', '10']).map(Number);
  const roles = listOr('R159_ROLES', ['host', 'guest']);
  const fail = process.env.R159_FAIL ?? '';
  const data = [];
  const rows = ['| 엔진 | 놀이 | 명 | 방장 | 크기 | 때 | t(초) | 넘침 | 두 줄 | 줄 높이 | 넘기기 | 점 | 방장 넘기기 | 세로 차 · 점 선 차 · 겹침 · 깃발 | 표지 | 맞춤 | 걸림 |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|'];
  let bad = 0, err = 0, n0 = 0;
  for (const eng of engines()) for (const mode of modes) for (const n of ns) for (const role of roles) {
    let r = null;
    try {
      await within((async () => {
        r = await openRound(ctx, { eng, mode, n, role, env, tag: `s9${eng[0]}`, fail: mode === 'song' ? fail : '' });
        const t0 = Date.now();
        let loops = 0;
        for (;;) {
          for (const sz of sizes) for (const kbOn of KBS()) {
            if (sz) await r.P.pw.setViewportSize({ width: sz[0], height: sz[1] });
            await sleep(sz ? 450 : 200);
            if (kbOn) { await r.P.pw.evaluate("(() => { const i = document.querySelector('[data-chat-input]'); if (i && !i.disabled) i.focus({ preventScroll: true }); })()"); await sleep(120); await kb(r.P, KB_H); await sleep(450); }
            const S = JSON.parse(await r.P.evaluate(SCENE_JS));
            if (kbOn) { await kb(r.P, 0, 0); await r.P.pw.evaluate('document.activeElement?.blur()'); await sleep(300); }
            const when = S.qFoot === 'resolved' ? 'reveal' : S.fail ? 'fail' : S.hints ? 'hint' : 'listen';
            const size = sz ? `${sz[0]}x${sz[1]}` : env;
            const fl = judge(S, { kbOn });
            n0 += 1;
            if (fl.length) bad += 1;
            const t = Math.round((Date.now() - t0) / 100) / 10;
            data.push({ eng, mode, n, role, theme: THEME(), env, size, kb: kbOn, when, loop: loops, t, fails: fl, ...S });
            rows.push(`| ${eng} | ${mode} | ${n} | ${role === 'host' ? '사람' : '손님'} | ${size}${kbOn ? ' ⌨' : ''} | ${when} | ${t} | ${S.over}/${S.overX} | ${S.split ? '예' : '-'} | ${S.foot?.h ?? '—'} | ${short(S.btn)} | ${short(S.dots)} n${S.dotsN}·${S.dotRows}줄 | ${short(S.host)} | ${S.btnHostCy ?? '-'} · ${S.dotsLeftVsBtn ?? '-'} · ${S.overlap} · ${S.flagHit} | ${S.coverOn ? S.cover?.w : '접힘/없음'} | ${S.qs} ${S.cls} ${S.fitArt} | ${fl.join(', ') || '0'} |`);
          }
          loops += 1;
          const resolved = await r.P.evaluate("document.querySelector('.action-bar.q-foot')?.dataset.qFoot === 'resolved'");
          if (resolved || Date.now() - t0 > 75000) break;
        }
      })(), ROOM_MS, '방');
    } catch (e) {
      err += 1;
      rows.push(`| ${eng} | ${mode} | ${n} | ${role} | 오류 ${String(e.message).slice(0, 100)} |`);
    } finally {
      await r?.close().catch(() => {});
    }
  }
  mkdirSync(tdir(ROOT), { recursive: true });
  writeFileSync(path.join(tdir(ROOT), `${tag}-scan${SUF()}.json`), JSON.stringify(data));
  writeTable(tdir(ROOT), `${tag}-scan${SUF()}.md`, [`R159 scan(${tag} · ${env} · 테마 ${THEME()}${fail ? ' · 재생 실패' : ''}) · 장면 ${n0} · 걸린 장면 ${bad} · 오류 ${err}`, '', '단추 = 왼쪽+폭×높이@위 · 세로 차 = [넘기기] ↔ [방장 넘기기] 세로 가운데 · 점 선 차 = 첫 점 왼쪽 − [넘기기] 왼쪽(두 줄일 때) · 깃발 = 깃발 상자가 다른 점 · 단추와 겹친 px', '', ...rows]);
  console.log(`[r159 scan] ${tag} 장면 ${n0} · 걸림 ${bad} · 오류 ${err}`);
  record?.(`R159 scan(${tag}${SUF()})`, err === 0, `장면 ${n0} · 걸림 ${bad} · 오류 ${err}`);
}

// ── rev — 크기 고정 한 판: 시작부터 공개 뒤 6초까지 프레임마다(넘침 · 표지 폭 바뀜 횟수) — 시간 끝까지(곡 30초) 기다려 30초 동안 + 힌트 전이 + 공개 0~6초
const TRACK_JS = `(() => {
  window.__tr = []; window.__rev0 = null; window.__covs = [];
  const r1 = (v) => Math.round(v * 10) / 10; const T0 = performance.now(); let last = null;
  const tick = () => {
    const t = performance.now() - T0;
    const se = document.scrollingElement; const room = document.querySelector('.room'); const card = document.querySelector('.center-main > .question-card');
    const cov = card?.querySelector('.song-cover'); const foot = card?.querySelector('.action-bar.q-foot'); const inp = document.querySelector('[data-chat-input]');
    const on = !!cov && getComputedStyle(cov).display !== 'none';
    const w = on ? r1(cov.getBoundingClientRect().width) : 0;
    const done = !!cov?.classList.contains('done');
    if (window.__rev0 === null && foot?.dataset.qFoot === 'resolved') window.__rev0 = t;
    const key = w + (done ? 'd' : '');
    if (key !== last) { window.__covs.push({ t: Math.round(t), w, done, fitArt: room?.style.getPropertyValue('--fit-art') || '', off: !!room?.classList.contains('fit-art-off') }); last = key; }
    const ir = inp?.getBoundingClientRect();
    window.__tr.push({ t: Math.round(t), over: Math.max(0, se.scrollHeight - innerHeight), w, done, q: foot?.dataset.qFoot ?? null, hint: !!card?.querySelector('.q-hints .q-hint.open'), inpOut: ir ? (ir.top < -0.5 || ir.bottom > innerHeight + 0.5) : null, qs: room?.dataset.qs });
    if (window.__rev0 !== null && t - window.__rev0 > 6200) return;
    if (t > 90000) return;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return true;
})()`;

async function partRev(ctx) {
  const { ROOT, record } = ctx;
  const tag = TAG();
  const env = process.env.R159_ENV ?? 'm360s';
  const sizes = listOr('R159_SIZES', SIZES7).map((x) => x.split('x').map(Number));
  const ns = listOr('R159_N', ['3', '6', '10']).map(Number);
  const roles = listOr('R159_ROLES', ['host', 'guest']);
  const mode = process.env.R159_MODES ?? 'song';
  const out = [];
  const rows = ['| 엔진 | 명 | 방장 | 크기 | 프레임 | 판 중 넘침 최대 | 30초 동안 3초마다 넘침 | 공개 0~6초 넘침 최대 | 입력칸 화면 밖 프레임 | 표지 폭 바뀜(공개 전) · 그 값 | 공개 뒤 표지 | 걸림 |', '|---|---|---|---|---|---|---|---|---|---|---|---|'];
  let bad = 0, err = 0;
  for (const eng of engines()) for (const n of ns) for (const role of roles) for (const [W, Hh] of sizes) {
    let r = null;
    try {
      await within((async () => {
        const { rig } = await import('./ui-check-r143.mjs');
        r = await rig(ctx, { kind: 'quiz', n, engine: eng, env, tag: `r9${eng[0]}` });
        await r.P.pw.setViewportSize({ width: W, height: Hh });
        r.M.emit('lobby.updateSettings', { mode, minigameOnly: false, minigames: false, questionCount: 5 });
        await sleep(500);
        r.M.emit('game.start', {});
        if (!(await r.P.waitFor("document.querySelector('.question-card .action-bar.q-foot') !== null", 25000))) throw new Error('판 안 열림');
        await r.P.evaluate(TRACK_JS);
        if (role === 'host') {
          r.M.emit('host.transfer', { accountId: r.hId });
          if (!(await r.P.waitFor("document.querySelector('button.host-next') !== null", 8000))) throw new Error('방장 안 넘어옴');
        }
        if (!(await r.P.waitFor('window.__rev0 !== null', 80000))) throw new Error('공개 안 옴');
        // R159_SHOT=1 — 공개 2초 뒤 사진(표지가 가장 작아지는 칸을 보고에)
        if (process.env.R159_SHOT) { await sleep(2000); await hideToasts(r.P); await shot(r.P, sdir(ROOT, 'song'), `${tag}-${eng}-${W}x${Hh}-${role}-n${n}-timeout-reveal${SUF()}`); await sleep(4600); } else await sleep(6600);
        const tr = JSON.parse(await r.P.evaluate('JSON.stringify(window.__tr)'));
        const covs = JSON.parse(await r.P.evaluate('JSON.stringify(window.__covs)'));
        const rev0 = await r.P.evaluate('window.__rev0');
        // 첫 1초(판이 열리고 맞춤이 자리 잡는 사이)는 뺀 판 중 · 3초마다 칸 · 공개 0~6초
        const act = tr.filter((f) => f.t < rev0 && f.t >= 1000);
        const actMax = Math.max(0, ...act.map((f) => f.over));
        const every3 = [];
        for (let s = 3000; s < rev0; s += 3000) { const f = tr.find((x) => x.t >= s); if (f) every3.push(f.over); }
        const rv = tr.filter((f) => f.t >= rev0);
        const rvMax = Math.max(0, ...rv.map((f) => f.over));
        const inpOut = tr.filter((f) => f.t >= 1000 && f.inpOut).length;
        // 표지 폭 바뀜 = 첫 1초(판이 열리고 방장이 넘어오는 사이 — 검사 차림) 뒤 ~ 공개 표지(.done) 전 · 공개 표지로 줄어드는 것(R096 끝 크기)은 설계라 따로 적음
        const pre = covs.filter((c) => c.t < rev0 && !c.done);
        const settled = pre.filter((c) => c.t < 1000).at(-1);
        const preChanges = pre.filter((c) => c.t >= 1000).length;
        const post = covs.filter((c) => c.done || c.t >= rev0);
        void settled;
        const fl = [];
        if (actMax > 0) fl.push(`판 중 넘침 ${actMax}`);
        if (rvMax > 0) fl.push(`공개 넘침 ${rvMax}`);
        if (inpOut > 0) fl.push(`입력칸 밖 ${inpOut}프레임`);
        if (preChanges > 2) fl.push(`표지 폭 ${preChanges}번 바뀜`);
        if (fl.length) bad += 1;
        out.push({ eng, n, role, W, H: Hh, rev0, actMax, every3, rvMax, inpOut, covs, frames: tr.length, fails: fl });
        rows.push(`| ${eng} | ${n} | ${role === 'host' ? '사람' : '손님'} | ${W}×${Hh} | ${tr.length} | ${actMax} | ${every3.join(' ')} | ${rvMax} | ${inpOut} | ${preChanges} · ${pre.map((c) => `${c.w}${c.off ? '(접힘)' : ''}@${(c.t / 1000).toFixed(1)}s`).join(' → ')} | ${post.map((c) => `${c.w}${c.done ? 'd' : ''}@${(c.t / 1000).toFixed(2)}s`).join(' → ') || '같음'} | ${fl.join(', ') || '0'} |`);
      })(), ROOM_MS, '노래 방');
    } catch (e) {
      err += 1;
      rows.push(`| ${eng} | ${n} | ${role} | ${W}×${Hh} | 오류 ${String(e.message).slice(0, 100)} |`);
    } finally {
      await r?.close().catch(() => {});
    }
  }
  mkdirSync(tdir(ROOT), { recursive: true });
  writeFileSync(path.join(tdir(ROOT), `${tag}-rev${SUF()}.json`), JSON.stringify(out));
  writeTable(tdir(ROOT), `${tag}-rev${SUF()}.md`, [`R159 rev(${tag} · ${mode}) — 크기 고정 한 판(시작 → 시간 끝 공개 → 6초) · 걸린 판 ${bad} · 오류 ${err}`, '', '판 중 = 첫 1초 뒤 ~ 공개 전 프레임 전부 · 3초마다 = 그 칸의 첫 프레임 · 표지 폭 바뀜 = 첫 1초 뒤 ~ 공개 표지(.done) 전 폭이 바뀐 횟수(2 넘으면 걸림 — 브리프 ⓑ · 첫 1초 = 판 열림 · 방장 넘김 차림) · 공개 뒤 표지 = .done 이 된 뒤의 폭(@초 = 판 시작부터)', '', ...rows]);
  console.log(`[r159 rev] ${tag} 걸림 ${bad} · 오류 ${err}`);
  record?.(`R159 rev(${tag}${SUF()})`, bad === 0 && err === 0, `걸림 ${bad} · 오류 ${err}`);
}

// ── skip — 넘기기 봇: 사람 방장이 [넘기기] → [방장 넘기기](확인) 진짜 누름 / 손님이 [넘기기] 누르고 봇 표가 깃발까지 차면 넘어감 — 끝(결과 화면)까지
async function partSkip(ctx) {
  const { ROOT, record } = ctx;
  const tag = TAG();
  const ns = listOr('R159_N', ['3', '10']).map(Number);
  const modes = listOr('R159_MODES', ['quiz', 'song']);
  const rows = ['| 엔진 | 놀이 | 명 | 사람 | 문제 | 한 것 | 결과 | 걸림 |', '|---|---|---|---|---|---|---|---|'];
  let bad = 0, err = 0, ok = 0;
  for (const eng of engines()) for (const mode of modes) for (const n of ns) for (const role of ['host', 'guest']) {
    let r = null;
    try {
      await within((async () => {
        r = await openRound(ctx, { eng, mode, n, role, env: 'm360s', tag: `k9${eng[0]}`, count: 3 });
        await hideToasts(r.P);
        // 노래는 곡 수 최소 5(SONG_MODE.ROUNDS.MIN) — 끝까지 넘긴다
        const total = mode === 'song' ? 5 : 3;
        for (let q = 1; q <= total; q += 1) {
          if (!(await r.P.waitFor("document.querySelector('.action-bar.q-foot')?.dataset.qFoot === 'active' && document.querySelector('button.skip-btn') !== null", 30000))) throw new Error(`${q}번 문제 안 옴`);
          await sleep(600);
          await hideToasts(r.P);
          const S0 = JSON.parse(await r.P.evaluate(SCENE_JS));
          const fl = judge(S0, { kbOn: false });
          // 사람이 [넘기기] 진짜 누름
          await r.P.pw.click('button.skip-btn');
          const voted = await r.P.waitFor("document.querySelector('.vote-dots')?.dataset.votes === '1' && document.querySelector('button.skip-btn')?.getAttribute('aria-pressed') === 'true'", 5000);
          if (!voted) fl.push('[넘기기] 눌러도 점이 안 참');
          const S1 = JSON.parse(await r.P.evaluate(SCENE_JS));
          fl.push(...judge(S1, { kbOn: false }).map((x) => `누른 뒤 ${x}`));
          const goal = Number(S1.goal);
          let how = '';
          if (role === 'host') {
            await r.P.pw.click('button[data-host-next]');
            await r.P.pw.waitForSelector('.confirm-modal .confirm-actions button.primary', { timeout: 5000 });
            await r.P.pw.click('.confirm-modal .confirm-actions button.primary');
            how = `[넘기기] → 점 ${S1.votes}/${S1.dotsN} 깃발 ${goal} → [방장 넘기기] 확인`;
          } else {
            // 봇 표 — 깃발 하나 전까지는 안 넘어감 · 깃발에서 넘어감
            const ep = Number(await r.P.evaluate("document.querySelector('.room')?.dataset.epoch ?? ''")) || (r.M.snap?.question?.epoch ?? null);
            let early = false;
            // 사람 1표 + 봇 표를 깃발 하나 전(goal − 1)까지 → 안 넘어가야 함 → 마지막 봇 표 = 깃발 → 넘어감
            let bi = 0;
            for (let v = 2; v <= goal - 1; v += 1, bi += 1) {
              r.bots[bi]?.emit('skip.vote', { vote: true, epoch: ep });
              await sleep(350);
            }
            // 표가 다 그려질 때까지(웹킷 10명은 0.35초 간격 표가 늦게 그려져 6/7 에서 읽혔다) — 깃발 하나 전까지 차거나 넘어가 버리면 멈춤
            await r.P.waitFor(`document.querySelector('.action-bar.q-foot')?.dataset.qFoot === 'resolved' || document.querySelector('.vote-dots')?.dataset.votes === '${goal - 1}'`, 8000);
            await sleep(600);
            if (await r.P.evaluate("document.querySelector('.action-bar.q-foot')?.dataset.qFoot === 'resolved'")) early = true;
            const before = await r.P.evaluate("document.querySelector('.vote-dots')?.dataset.votes ?? null");
            if (early) fl.push('깃발 전에 넘어감');
            else if (Number(before) !== goal - 1) fl.push(`깃발 전 점 ${before}(바람 ${goal - 1})`);
            const Sg = JSON.parse(await r.P.evaluate(SCENE_JS));
            fl.push(...judge(Sg, { kbOn: false }).map((x) => `깃발 전 ${x}`));
            r.bots[bi]?.emit('skip.vote', { vote: true, epoch: ep });
            how = `[넘기기] → 봇 표 ${before}/${goal} → 깃발 표`;
          }
          const moved = await r.P.waitFor("document.querySelector('.action-bar.q-foot')?.dataset.qFoot === 'resolved'", 8000);
          if (!moved) fl.push('안 넘어감');
          if (fl.length) bad += 1; else ok += 1;
          rows.push(`| ${eng} | ${mode} | ${n} | ${role === 'host' ? '방장' : '손님'} | ${q} | ${how} | ${moved ? '넘어감' : '—'} | ${fl.join(', ') || '0'} |`);
        }
        if (!(await r.P.waitFor("document.querySelector('.result-card, [data-state=\"RESULT\"], .room[data-state=\"RESULT\"]') !== null", 40000))) { bad += 1; rows.push(`| ${eng} | ${mode} | ${n} | ${role} | 끝 | 결과 화면 안 옴 | | **걸림** |`); }
        else rows.push(`| ${eng} | ${mode} | ${n} | ${role === 'host' ? '방장' : '손님'} | 끝 | 결과 화면 | 옴 | 0 |`);
      })(), ROOM_MS, '방');
    } catch (e) {
      err += 1;
      rows.push(`| ${eng} | ${mode} | ${n} | ${role} | 오류 ${String(e.message).slice(0, 120)} |`);
    } finally {
      await r?.close().catch(() => {});
    }
  }
  writeTable(tdir(ROOT), `${tag}-skip${SUF()}.md`, [`R159 넘기기 봇(${tag}) — 문제 통과 ${ok} · 걸림 ${bad} · 오류 ${err}`, '', ...rows]);
  console.log(`[r159 skip] ${tag} 통과 ${ok} · 걸림 ${bad} · 오류 ${err}`);
  record?.(`R159 넘기기 봇(${tag}${SUF()})`, bad === 0 && err === 0, `통과 ${ok} · 걸림 ${bad} · 오류 ${err}`);
}

// ── look — 사진: 노래 · 퀴즈 × SE · 320 · 375×667 · 390 × 3 · 10명 × 사람 방장/손님 × 듣는 중 · 공개
async function partLook(ctx) {
  const { ROOT, record } = ctx;
  const tag = TAG();
  const modes = listOr('R159_MODES', ['song', 'quiz']);
  const sizes = listOr('R159_SIZES', ['360x600', '320x600', '375x667', '390x844']).map((x) => x.split('x').map(Number));
  let k = 0, err = 0;
  for (const eng of engines()) for (const mode of modes) for (const n of [3, 10]) for (const role of ['host', 'guest']) {
    let r = null;
    try {
      await within((async () => {
        r = await openRound(ctx, { eng, mode, n, role, env: 'm360s', tag: `l9${eng[0]}` });
        await sleep(2500);
        for (const [W, H] of sizes) { await r.P.pw.setViewportSize({ width: W, height: H }); await sleep(700); await hideToasts(r.P); await shot(r.P, sdir(ROOT, mode), `${tag}-${eng}-${W}x${H}-${role}-n${n}-listen`); k += 1; }
        // 공개 — 방장 봇이면 봇이, 사람 방장이면 사람이 [방장 넘기기]
        if (role === 'host') { await r.P.pw.click('button[data-host-next]'); await r.P.pw.waitForSelector('.confirm-modal .confirm-actions button.primary', { timeout: 5000 }); await r.P.pw.click('.confirm-modal .confirm-actions button.primary'); }
        else { const ep = Number(await r.P.evaluate("document.querySelector('.room')?.dataset.epoch ?? ''")) || (r.M.snap?.question?.epoch ?? null); r.M.emit('host.forceSkip', { epoch: ep }); }
        if (!(await r.P.waitFor("document.querySelector('.action-bar.q-foot')?.dataset.qFoot === 'resolved'", 45000))) throw new Error('공개 안 옴');
        await sleep(1500);
        for (const [W, H] of sizes) { await r.P.pw.setViewportSize({ width: W, height: H }); await sleep(600); await hideToasts(r.P); await shot(r.P, sdir(ROOT, mode), `${tag}-${eng}-${W}x${H}-${role}-n${n}-reveal`); k += 1; }
      })(), ROOM_MS, '방');
    } catch (e) { err += 1; console.log(`[r159 look] ${eng} ${mode} n${n} ${role} 오류 ${e.message}`); } finally { await r?.close().catch(() => {}); }
  }
  console.log(`[r159 look] ${tag} 사진 ${k} · 오류 ${err}`);
  record?.(`R159 사진(${tag})`, k > 0 && err === 0, `사진 ${k} · 오류 ${err}`);
}

// ── cmp — 고치기 전(base) ↔ 뒤 scan json 견줌: 원래 안 넘치던 + 한 줄이던 장면은 좌표 전부 같음(1px) · 안 넘치던 + 두 줄이던 장면은 표지가 그대로(① 이 안 걸림)
//   R159_CMP=base:a1 · 같은 열쇠 = 엔진 · 놀이 · 명 · 방장 · 테마 · 크기 · 키보드 · 때 · 되풀이 차례(첫 것)
async function partCmp(ctx) {
  const { ROOT, record } = ctx;
  const [bt, at] = (process.env.R159_CMP ?? 'base:a1').split(':');
  const load = (t) => readdirSync(tdir(ROOT)).filter((f) => f.startsWith(`${t}-scan`) && f.endsWith('.json')).flatMap((f) => JSON.parse(readFileSync(path.join(tdir(ROOT), f), 'utf8')).map((d) => ({ ...d, file: f.replace(`${t}-`, '') })));
  const key = (d) => [d.file, d.eng, d.mode, d.n, d.role, d.theme, d.size, d.kb ? 'kb' : '', d.when].join('|');
  const first = (arr) => { const m = new Map(); for (const d of arr) if (!m.has(key(d))) m.set(key(d), d); return m; };
  const B = first(load(bt)), A = first(load(at));
  const d1 = (a, b) => (a && b ? Math.max(Math.abs(a.l - b.l), Math.abs(a.t - b.t), Math.abs(a.w - b.w), Math.abs(a.h - b.h)) : a || b ? 999 : 0);
  const rows = ['| 장면 | 전 넘침 · 두 줄 | 뒤 넘침 · 두 줄 | 잣대 | 가장 큰 좌표 차(무엇) | 판정 |', '|---|---|---|---|---|---|'];
  const grow = [];
  let same = 0, cov = 0, bad = 0, miss = 0, fixed = 0;
  for (const [k, b] of B) {
    const a = A.get(k);
    if (!a) { miss += 1; continue; }
    const bWrap = b.foot && b.btn && (b.split || (b.dots && b.dots.t > b.btn.b - 1) || (b.host && Math.abs(b.host.cy - b.btn.cy) > 1));
    if (b.over > 0) { fixed += a.over === 0 ? 1 : 0; continue; }
    if (!bWrap) {
      // 판마다 문제(곡)가 무작위라 화면 위 절대 위치는 문제 글 길이로 달라진다 → 아래 줄 안 상대 좌표(줄 왼쪽 위 기준) · 줄 크기 · 표지 크기 · 카드 폭으로 견준다
      const rel = (x, f) => (x && f ? { l: x.l - f.l, t: x.t - f.t, w: x.w, h: x.h } : x ? { l: 0, t: 0, w: x.w, h: x.h } : null);
      const sz = (x) => (x ? { l: 0, t: 0, w: x.w, h: x.h } : null);
      // 줄 위 여백(--gap-block)은 맞춤 단계(문제 글 길이로 4 · 6 · 10)라 뺀다 — 줄 안 덩어리는 [넘기기] 왼쪽 위 기준 · 줄 크기 = 폭 × ([넘기기] 위 ~ 줄 아래)
      const body = (x) => (x.foot && x.btn ? { l: 0, t: 0, w: x.foot.w, h: x.foot.b - x.btn.t } : sz(x.foot));
      const parts = [['줄 크기', d1(body(a), body(b))], ...['dots', 'host', 'status'].map((p) => [p, d1(rel(a[p], a.btn ?? a.foot), rel(b[p], b.btn ?? b.foot))]), ['넘기기 크기 · 줄 왼쪽에서', d1(rel(a.btn, a.foot && { ...a.foot, t: a.btn?.t ?? 0 }), rel(b.btn, b.foot && { ...b.foot, t: b.btn?.t ?? 0 }))], ['표지', a.coverOn === b.coverOn ? d1(sz(a.cover), sz(b.cover)) : 999], ['카드 폭', a.card && b.card ? Math.abs(a.card.w - b.card.w) : 0]];
      const worst = parts.reduce((p, c) => (c[1] > p[1] ? c : p), ['', 0]);
      const okk = worst[1] <= 1 && a.over === 0 && !a.split;
      if (okk) same += 1; else { bad += 1; rows.push(`| ${k} | ${b.over} · - | ${a.over} · ${a.split ? '예' : '-'} | 한 줄 → 좌표 그대로 | ${worst[1]}(${worst[0]}) | **다름** |`); }
    } else {
      // 두 줄이던 장면: ② 로 줄이 낮아져 표지가 커질 수는 있어도(키보드 맞춤 R146 A1 이 덜 줄임) 작아지면 안 됨 · 키보드 없는 장면엔 새 단계(--fit-art)가 안 걸려야 함
      const aw = a.coverOn ? a.cover?.w ?? 0 : 0, bw = b.coverOn ? b.cover?.w ?? 0 : 0;
      const cw = Math.round((aw - bw) * 10) / 10;
      const okk = cw >= -1 && a.over === 0 && (a.kb || !a.fitArt);
      if (okk) { cov += 1; if (cw > 1) grow.push(cw); } else { bad += 1; rows.push(`| ${k} | ${b.over} · 예 | ${a.over} · ${a.split ? '예' : '-'} | 두 줄 → 표지 안 작아짐 · 키보드 없으면 fit-art 없음 | 표지 ${cw} · fit-art ${a.fitArt || '-'} | **다름** |`); }
    }
  }
  writeTable(tdir(ROOT), `cmp-${bt}-${at}.md`, [`R159 견줌 ${bt} → ${at} — 한 줄 장면 좌표 같음 ${same} · 두 줄(안 넘침) 장면 표지 안 작아짐 ${cov}(그중 커짐 ${grow.length} · 최대 +${Math.max(0, ...grow)}) · 넘치던 장면 → 0 ${fixed} · 걸림 ${bad} · 짝 없음 ${miss}`, '', ...rows]);
  console.log(`[r159 cmp] ${bt}→${at} 같음 ${same} · 표지 같음 ${cov} · 넘침→0 ${fixed} · 걸림 ${bad} · 짝 없음 ${miss}`);
  record?.(`R159 견줌 ${bt}→${at}`, bad === 0, `같음 ${same} · 표지 ${cov} · 걸림 ${bad} · 짝 없음 ${miss}`);
}

// ── cover — 표지가 얼마나 작아지나: scan(재생 실패 포함) + rev(공개) json 에서 SE · 320 · 375×667 × 3 · 6 · 10 × 방장/손님 × 듣는 중/힌트 뒤/실패/공개
async function partCover(ctx) {
  const { ROOT } = ctx;
  const tag = TAG();
  const files = readdirSync(tdir(ROOT)).filter((f) => f.startsWith(`${tag}-scan`) && f.endsWith('.json'));
  const all = files.flatMap((f) => JSON.parse(readFileSync(path.join(tdir(ROOT), f), 'utf8'))).filter((d) => d.mode === 'song' && !d.kb && d.theme === 'basic');
  const revs = readdirSync(tdir(ROOT)).filter((f) => f.startsWith(`${tag}-rev`) && f.endsWith('.json')).flatMap((f) => JSON.parse(readFileSync(path.join(tdir(ROOT), f), 'utf8')));
  const rows = ['| 엔진 | 크기 | 명 | 방장 | 듣는 중 | 힌트 뒤 | 실패 꼴 | 공개(끝 폭) |', '|---|---|---|---|---|---|---|---|'];
  let min = 999, minAt = '';
  const fmt = (xs) => { const v = xs.filter((d) => d).map((d) => (d.coverOn ? d.cover?.w : 0)); if (!v.length) return '—'; const m = Math.min(...v); if (m > 0 && m < min) { min = m; } return v.length ? `${Math.min(...v)}${Math.min(...v) !== Math.max(...v) ? `~${Math.max(...v)}` : ''}${v.includes(0) ? '(접힘 있음)' : ''}` : '—'; };
  for (const eng of ['chromium', 'webkit']) for (const size of ['360x600', '320x600', '375x667']) for (const n of [3, 6, 10]) for (const role of ['host', 'guest']) {
    const pick = (when) => all.filter((d) => d.eng === eng && d.size === size && d.n === n && d.role === role && d.when === when);
    const rv = revs.find((x) => x.eng === eng && `${x.W}x${x.H}` === size && x.n === n && x.role === role);
    const before = min;
    const cells = [fmt(pick('listen')), fmt(pick('hint')), fmt(pick('fail'))];
    if (min < before) minAt = `${eng} ${size} ${n}명 ${role}`;
    const last = rv?.covs?.at(-1);
    rows.push(`| ${eng} | ${size} | ${n} | ${role === 'host' ? '사람' : '손님'} | ${cells.join(' | ')} | ${last ? `${last.w}${last.done ? '' : '(공개 전)'}` : '—'} |`);
  }
  writeTable(tdir(ROOT), `${tag}-cover.md`, [`R159 표지 크기(${tag}) — 가장 작은 표지 ${min}px(${minAt}) ${min < 120 ? '· ★ 120 아래 — 보고에 사진' : ''}`, '', '값 = 그 상태에서 잰 표지 폭(px · 정사각형) — 여러 번 잡힌 칸은 최소~최대 · 원래(줄이지 않은) 표지: SE 360×600 ≈ 240 · 375×667 ≈ 267(40vh)', '', ...rows]);
  console.log(`[r159 cover] ${tag} 가장 작은 ${min} (${minAt})`);
}

export async function r159Flow(ctx, part) {
  for (const p of part.split(',')) {
    if (p === 'scan') await partScan(ctx);
    else if (p === 'rev') await partRev(ctx);
    else if (p === 'skip') await partSkip(ctx);
    else if (p === 'look') await partLook(ctx);
    else if (p === 'cmp') await partCmp(ctx);
    else if (p === 'cover') await partCover(ctx);
    else console.log(`[r159] 모르는 칸 ${p}`);
  }
}
