// =============================================================================
// ★★★ R158 — ① 사람 방장 노래 화면 아래 줄(.action-bar.q-foot) 한 줄로 · ② 휴대폰 ≡ 메뉴 "게임 종료" 아이콘(글 시작선)
//   `ui-check --r158=foot|…` · R158_TAG=before|after · 고치기 전 빌드 = CLIENT_DIST=tmp/r158/dist-before
//   R143_ENGINE=chromium|webkit|both · 표 tmp/r158/<tag>-<part>[-suffix].md · 사진 docs/design/r158/look/…
// =============================================================================
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { kb, shot, writeTable } from './ui-check-pw.mjs';
import { engines } from './ui-check-r143.mjs';

export const TAG = () => process.env.R158_TAG ?? 'after';
export const tdir = (ROOT) => path.join(ROOT, 'tmp', 'r158');
export const sdir = (ROOT, sub) => path.join(ROOT, 'docs', 'design', 'r158', 'look', sub);
export const SUF = () => (process.env.R158_SUFFIX ? `-${process.env.R158_SUFFIX}` : '');
export const listOr = (k, def) => (process.env[k] ? process.env[k].split(',') : def);
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const within = (p, ms, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(`${what} 시간 넘음`)), ms).unref?.())]);
const ROOM_MS = 12 * 60 * 1000;
const KBS = () => (process.env.R158_KB === 'both' ? [false, true] : process.env.R158_KB === '1' ? [true] : [false]);
const KB_H = 300; // 아이폰 SE · 갤럭시 키보드 높이 어림(R146 표)

// 아래 줄 잼 — 줄 · 덩어리 폭 · 틈 · 줄 수 · 세로 가운데 · 겹침 · 전체 스크롤
export const FOOT_JS = `JSON.stringify((() => {
  const r1 = (v) => Math.round(v * 10) / 10;
  const bx = (e) => { if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return { l: r1(r.left), t: r1(r.top), w: r1(r.width), h: r1(r.height), r: r1(r.right), b: r1(r.bottom), cy: r1(r.top + r.height / 2) }; };
  const se = document.scrollingElement;
  const room = document.querySelector('.room');
  const card = document.querySelector('.question-card');
  const foot = card?.querySelector('.action-bar.q-foot');
  const fcs = foot ? getComputedStyle(foot) : null;
  const sb = foot?.querySelector('.skip-box');
  const btn = foot?.querySelector('button.skip-btn');
  const dots = foot?.querySelector('.vote-dots');
  const host = foot?.querySelector('button.host-next');
  const st = foot?.querySelector('.skip-status');
  const nx = foot?.querySelector('.reveal-next');
  const bcs = btn ? getComputedStyle(btn) : null, hcs = host ? getComputedStyle(host) : null, scs = sb ? getComputedStyle(sb) : null;
  const els = [btn, dots, st, host].filter((e) => e && e.getClientRects().length).map(bx);
  let overlap = 0; for (let i = 0; i < els.length; i += 1) for (let j = i + 1; j < els.length; j += 1) { const a = els[i], b = els[j]; const ox = Math.min(a.r, b.r) - Math.max(a.l, b.l), oy = Math.min(a.b, b.b) - Math.max(a.t, b.t); if (ox > 0.5 && oy > 0.5) overlap = Math.max(overlap, r1(Math.min(ox, oy))); }
  const cys = els.map((e) => e.cy); const cyd = cys.length ? r1(Math.max(...cys) - Math.min(...cys)) : 0;
  const ts = els.map((e) => e.t); const lines = new Set(els.map((e) => Math.round(e.t / 20))).size;
  return {
    over: Math.max(0, se.scrollHeight - innerHeight), overX: Math.max(0, se.scrollWidth - innerWidth), iw: innerWidth, ih: innerHeight,
    cls: room?.className, fit: JSON.stringify(room?.dataset ?? {}), song: !!card?.querySelector('.song-play'), state: room?.dataset.state,
    foot: bx(foot), footInner: foot ? r1(foot.clientWidth - parseFloat(fcs.paddingLeft) - parseFloat(fcs.paddingRight)) : null, footGap: fcs?.columnGap, footPadT: fcs?.paddingTop, footWrap: fcs?.flexWrap,
    sb: bx(sb), sbGap: scs?.columnGap + '/' + scs?.rowGap, sbWrap: scs?.flexWrap,
    btn: bx(btn), btnFs: bcs?.fontSize, btnPad: bcs ? bcs.paddingLeft + ' ' + bcs.paddingRight : null, btnMin: bcs?.minWidth, btnTxt: btn?.textContent.trim(),
    dots: bx(dots), dotsN: dots ? dots.children.length : 0, status: bx(st),
    host: bx(host), hostFs: hcs?.fontSize, hostPad: hcs ? hcs.paddingLeft + ' ' + hcs.paddingRight : null, next: bx(nx),
    overlap, cyd, lines, minH: els.length ? r1(Math.min(...els.filter((e, i) => [btn, host].filter(Boolean).length).map((e) => e.h))) : null,
    q: card?.dataset.q, hints: !!card?.querySelector('.q-hints')?.textContent.trim(),
  };
})())`;

const short = (b) => (b ? `${b.l}+${b.w}×${b.h}@${b.t}` : '—');

// ① 원인 재기 — 퀴즈 · 노래 × 사람 방장/봇 방장 × 줄 폭(크기) × 듣는 중/힌트 뒤/공개
async function partFoot(ctx) {
  const { ROOT, record } = ctx;
  const { rig } = await import('./ui-check-r143.mjs');
  const tag = TAG();
  const sizes = listOr('R158_SIZES', ['320x600', '344x882', '360x600', '375x667', '390x844', '412x915']).map((x) => x.split('x').map(Number));
  const modes = listOr('R158_MODES', ['song', 'quiz']);
  const rows = ['| 엔진 | 놀이 | 방장 | 크기 | 때 | 넘침 | 줄 높이 · 안 폭 | 넘기기 단추 | 점 | 방장 넘기기 | 줄 수 · 세로 차 · 겹침 | 맞춤 |', '|---|---|---|---|---|---|---|---|---|---|---|---|'];
  const data = [];
  let worst = 0, err = 0;
  for (const eng of engines()) for (const mode of modes) for (const host of [true, false]) {
    let r = null;
    try {
      await within((async () => {
        r = await rig(ctx, { kind: 'quiz', n: Number(process.env.R158_N ?? 3), engine: eng, env: 'm360s', tag: `f8${eng[0]}` });
        r.M.emit('lobby.updateSettings', { mode, minigameOnly: false, minigames: false, questionCount: 5 });
        await sleep(400);
        r.M.emit('game.start', {});
        if (!(await r.P.waitFor("document.querySelector('.question-card .action-bar.q-foot') !== null", 25000))) throw new Error('판 안 열림');
        if (host) { r.M.emit('host.transfer', { accountId: r.hId }); if (!(await r.P.waitFor("document.querySelector('button.host-next') !== null", 8000))) throw new Error('방장 안 넘어옴'); }
        const t0 = Date.now();
        const take = async (when) => {
          for (const [W, H] of sizes) for (const kbOn of KBS()) {
            await r.P.pw.setViewportSize({ width: W, height: H });
            await sleep(450);
            if (kbOn) { await r.P.pw.evaluate("(() => { const i = document.querySelector('[data-chat-input]'); if (i && !i.disabled) i.focus({ preventScroll: true }); })()"); await sleep(120); await kb(r.P, KB_H); await sleep(450); }
            const S = JSON.parse(await r.P.evaluate(FOOT_JS));
            if (kbOn) { await kb(r.P, 0, 0); await r.P.pw.evaluate('document.activeElement?.blur()'); await sleep(300); }
            data.push({ eng, mode, host, size: `${W}x${H}`, when, kb: kbOn, ...S });
            if (S.state === 'QUESTION_ACTIVE' || when !== 'reveal') worst = Math.max(worst, S.over);
            rows.push(`| ${eng} | ${mode} | ${host ? '사람' : '봇'} | ${W}×${H}${kbOn ? ' ⌨' : ''} | ${when} | ${S.over}/${S.overX} | ${S.foot?.h} · ${S.footInner} | ${short(S.btn)} ${S.btnFs} | ${short(S.dots)} n${S.dotsN} | ${short(S.host)} | ${S.lines} · ${S.cyd} · ${S.overlap} | ${S.fit} |`);
          }
        };
        await take('listen');
        // 힌트 뒤 = 첫 힌트가 열리는 15초 뒤
        while (Date.now() - t0 < 17000) await sleep(500);
        await take('hint');
        // 공개 — 방장이 넘김(사람 방장이면 사람 소켓이 아니라 봇은 방장 아님 → 시간 끝까지 기다림)
        if (!(await r.P.waitFor("document.querySelector('.action-bar.q-foot')?.dataset.qFoot === 'resolved'", 40000))) throw new Error('공개 안 옴');
        await sleep(700);
        await take('reveal');
      })(), ROOM_MS, '방');
    } catch (e) {
      err += 1;
      rows.push(`| ${eng} | ${mode} | ${host ? '사람' : '봇'} | 오류 ${String(e.message).slice(0, 100)} |`);
    } finally {
      await r?.close().catch(() => {});
    }
  }
  mkdirSync(tdir(ROOT), { recursive: true });
  writeFileSync(path.join(tdir(ROOT), `${tag}-foot${SUF()}.json`), JSON.stringify(data));
  writeTable(tdir(ROOT), `${tag}-foot${SUF()}.md`, [`R158 ① 아래 줄 잼(${tag}) · 판 중 넘침 최대 ${worst} · 오류 ${err}`, '', '단추 = 왼쪽+폭×높이@위 · 글자 크기', '', ...rows]);
  console.log(`[r158 foot] ${tag} 넘침 최대 ${worst} · 오류 ${err}`);
  record?.(`R158 ① 아래 줄(${tag})`, worst === 0 && err === 0, `넘침 최대 ${worst} · 오류 ${err}`);
}

// ② 메뉴 판정 — R157 메뉴 검사(r157c --r157=menu)를 고치기 전(R157_TAG=r158b) · 뒤(r158a) 빌드로 돌린 json 을 견줌
//   "게임 종료" 줄: 아이콘 왼쪽 선 · 글 시작선 = 초대(1px) · 아이콘 크기 = 초대 · 아이콘 세로 가운데 1px · 높이 44 · 바로 투표 글 시작 = 게임 종료 글 시작
//   + 고치기 전과 같음: 메뉴 줄 이름 · 차례 · 좌표(1px) · 창 위/아래 · 줄 글 꼴(색 · 크기 · 굵기) · 닫은 화면 좌표(B)
async function partMend(ctx) {
  const { ROOT, record } = ctx;
  const { readdirSync, readFileSync } = await import('node:fs');
  const dir = path.join(ROOT, 'tmp', 'r157');
  const load = (tag) => readdirSync(dir).filter((f) => f.startsWith(`${tag}-menu`) && f.endsWith('.json')).flatMap((f) => JSON.parse(readFileSync(path.join(dir, f), 'utf8')));
  const B = load('r158b'), A = load('r158a');
  const key = (d) => [d.eng, d.role, d.size, d.theme, d.want, d.kb ? 'kb' : ''].join('|');
  const bm = new Map(B.map((d) => [key(d), d]));
  const rows = ['| 장면 | 줄 수 전/뒤 | 아이콘 선 차(게임 종료 − 초대) | 글 시작 차 | 바로 투표 ↔ 게임 종료 글 | 아이콘 cy 차 | 높이 | 줄 좌표 가장 큰 차 | 창 위/아래 차 | 닫은 화면 차 | R157 판정 | 판정 |', '|---|---|---|---|---|---|---|---|---|---|---|---|'];
  let n = 0, bad = 0, endN = 0;
  const d1 = (a, b) => Math.abs(a - b);
  for (const a of A) {
    const b = bm.get(key(a));
    const fails = [];
    if (!b) { bad += 1; rows.push(`| ${key(a)} | 짝 없음 | | | | | | | | | | **미측정** |`); continue; }
    n += 1;
    const M = a.M, Mb = b.M;
    let ic = '', tx = '', hv = '', cy = '', hh = '';
    if (a.fails?.length) fails.push(`R157 판정: ${a.fails.join(',')}`);
    // 아이패드도 휴대폰과 같은 ☰ 메뉴(MobileMenu — 이웃 줄이 모두 아이콘 + 글) → 같은 잣대 · PC 는 ⚙ "게임" 탭(혼자 선 줄 — 그대로)
    if (M?.open && M.end && a.grp !== 'pc') {
      endN += 1;
      const e = M.end, f = M.ref;
      if (!e.icon || !e.text || e.icon.l > e.text.l) fails.push('게임 종료 앞 아이콘 없음');
      else if (f?.icon && f?.text) {
        ic = Math.round(((e.icon.l - e.l) - (f.icon.l - f.l)) * 10) / 10; tx = Math.round(((e.text.l - e.l) - (f.text.l - f.l)) * 10) / 10;
        if (Math.abs(ic) > 1) fails.push('아이콘 선');
        if (Math.abs(tx) > 1) fails.push('글 시작선');
        if (d1(e.icon.w, f.icon.w) > 0.5 || d1(e.icon.h, f.icon.h) > 0.5) fails.push('아이콘 크기');
        cy = Math.round((e.icon.cy - e.cy) * 10) / 10; if (Math.abs(cy) > 1) fails.push('아이콘 세로 가운데');
        if (e.text && Math.abs(e.text.cy - e.cy) > 1) fails.push('글 세로 가운데');
      }
      hh = e.h; if (d1(e.h, 44) > 0.5) fails.push(`높이 ${e.h}`);
      if (M.hv?.text && e.text) { hv = Math.round((M.hv.text.l - e.text.l) * 10) / 10; if (Math.abs(hv) > 1) fails.push('바로 투표 ↔ 게임 종료 글'); }
      const eb = Mb?.end;
      if (eb) for (const k of ['fs', 'fw', 'color', 'bg', 'bd', 'rad', 'pl']) if (e[k] !== eb[k]) fails.push(`게임 종료 ${k} 바뀜`);
    } else if (M?.open && M.end && a.grp === 'pc') {
      // PC 메뉴에 게임 종료가 보이면 그대로(아이콘 없음)여야
      if (M.end.icon && M.end.text && M.end.icon.l < M.end.text.l) fails.push('PC 게임 종료에 아이콘');
    }
    // 고치기 전과 같음
    let w = 0, sh = 0, cl = 0;
    if (!!M?.open !== !!Mb?.open) fails.push('메뉴 열림 다름');
    if (M?.open && Mb?.open) {
      const same = M.rows.length === Mb.rows.length && M.rows.every((x, i) => x.k === Mb.rows[i].k);
      if (!same) fails.push('줄 이름 · 차례');
      else M.rows.forEach((x, i) => { const y = Mb.rows[i]; w = Math.max(w, ...['l', 't', 'w', 'h'].map((q) => d1(x[q], y[q]))); });
      if (w > 1) fails.push('줄 좌표');
      sh = Math.max(d1(M.sheet.t, Mb.sheet.t), d1(M.sheet.b, Mb.sheet.b)); if (sh > 1) fails.push('창 자리');
      if (M.pageV || M.pageH) fails.push('전체 스크롤');
    }
    for (const k of Object.keys(a.B ?? {})) { const x = a.B[k], y = b.B?.[k]; if (x && y) cl = Math.max(cl, ...['l', 't', 'w', 'h'].map((q) => d1(x[q], y[q]))); else if (!!x !== !!y) cl = 99; }
    if (cl > 1) fails.push('닫은 화면 좌표');
    if (fails.length) bad += 1;
    rows.push(`| ${key(a)} | ${Mb?.rows?.length ?? '-'}/${M?.rows?.length ?? '-'} | ${ic} | ${tx} | ${hv} | ${cy} | ${hh} | ${Math.round(w * 10) / 10} | ${Math.round(sh * 10) / 10} | ${Math.round(cl * 10) / 10} | ${a.ok ? 'ok' : 'X'} | ${fails.length ? `**${fails.join(' · ')}**` : 'ok'} |`);
  }
  writeTable(tdir(ROOT), `mend${SUF()}.md`, [`R158 ② 메뉴 "게임 종료" 아이콘 · 글 시작선(고치기 전 r158b ↔ 뒤 r158a) · 장면 ${n}(게임 종료 줄 잰 장면 ${endN}) · 걸림 ${bad}`, '', ...rows]);
  console.log(`[r158 mend] 장면 ${n} · 게임 종료 ${endN} · 걸림 ${bad}`);
  record?.('R158 ② 메뉴 게임 종료 아이콘', bad === 0 && n > 0 && endN > 0, `장면 ${n} · 게임 종료 ${endN} · 걸림 ${bad}`);
}

// ② 사진 + PC · 아이패드 ⚙ "게임" 탭 잼(게임 종료 줄이 혼자인지 · 아이콘 없음)
async function partMlook(ctx) {
  const { ROOT, record } = ctx;
  const { room157, walkTo, SIZES, sizeKb, LONGEST_JS } = await import('./ui-check-r157.mjs');
  const { openMenu, closeMenu, MENU_JS } = await import('./ui-check-r157c.mjs');
  const tag = TAG();
  const out = ['| 엔진 | 기기 | 탭 줄 | 게임 종료 아이콘 | 판정 |', '|---|---|---|---|---|'];
  let k = 0, bad = 0;
  for (const eng of engines()) {
    let R = null;
    try {
      await within((async () => {
        R = await room157(ctx, { eng, env: 'm360s', N: 4, role: 'host', laps: 1, mode: 'basic' });
        for (const want of ['describe', 'vote']) {
          await walkTo(R, want);
          await sleep(1400);
          for (const sn of ['m360s', 'fold-c', 'm390']) {
            const s = SIZES.find((x) => x.n === sn);
            await sizeKb(R.P, s, false);
            await R.P.evaluate(LONGEST_JS);
            await openMenu(R.P);
            await shot(R.P, sdir(ROOT, 'menu'), `${tag}-${eng}-${sn}-host-${want}-menu`); k += 1;
            await closeMenu(R.P);
          }
        }
      })(), ROOM_MS, '휴대폰 방');
      // 아이패드(세로 · 가로) — ☰ 메뉴(휴대폰과 같은 부품)
      await R?.close().catch(() => {}); R = null;
      for (const env of ['ipadmini-p', 'ipadmini-l']) {
        R = await room157(ctx, { eng, env, N: 4, role: 'host', laps: 1, mode: 'basic' });
        await walkTo(R, 'describe');
        await sleep(1200);
        await openMenu(R.P);
        await shot(R.P, sdir(ROOT, 'menu'), `${tag}-${eng}-${env}-host-describe-menu`); k += 1;
        await closeMenu(R.P);
        await R.close().catch(() => {}); R = null;
      }
    } catch (e) { bad += 1; out.push(`| ${eng} | 휴대폰 | 오류 ${String(e.message).slice(0, 80)} | | **미측정** |`); } finally { await R?.close().catch(() => {}); R = null; }
    for (const env of ['pc']) {
      try {
        await within((async () => {
          R = await room157(ctx, { eng, env, N: 4, role: 'host', laps: 1, mode: 'basic' });
          await walkTo(R, 'describe');
          await sleep(1200);
          await R.P.evaluate("document.querySelectorAll('.toast-layer, .toast').forEach((t) => { t.style.visibility = 'hidden'; t.style.pointerEvents = 'none'; })");
          await R.P.pw.click('[data-gear-btn]', { timeout: 4000 });
          await sleep(400);
          await R.P.pw.click('[data-gear-tab="manage"]', { timeout: 4000 });
          await sleep(500);
          const G = JSON.parse(await R.P.evaluate(`JSON.stringify((() => { const pop = document.querySelector('.prefs-pop'); if (!pop) return null; const rows = [...pop.querySelectorAll('button.menu-item, .manage-rows > *')].filter((e) => e.getClientRects().length).map((e) => e.dataset.manage || e.dataset.menu || e.className); const end = pop.querySelector('[data-manage="end"]'); const svgs = end ? [...end.querySelectorAll('svg')] : []; const nm = end?.querySelector('.manage-name'); return { rows: [...new Set(rows)], endIcon: svgs.some((s) => nm && s.getBoundingClientRect().right <= nm.getBoundingClientRect().left + 0.5) }; })())`));
          await shot(R.P, sdir(ROOT, 'menu'), `${tag}-${eng}-${env}-host-gear-game`); k += 1;
          const ok = G && G.rows.length === 1 && G.rows[0] === 'end' && !G.endIcon;
          if (!ok) bad += 1;
          out.push(`| ${eng} | ${env} | ${G ? G.rows.join(', ') : '창 없음'} | ${G?.endIcon ? '있음' : '없음'} | ${ok ? 'ok(혼자 · 아이콘 없음 = 그대로)' : '**다름**'} |`);
        })(), ROOM_MS, `${env} 방`);
      } catch (e) { bad += 1; out.push(`| ${eng} | ${env} | 오류 ${String(e.message).slice(0, 80)} | | **미측정** |`); } finally { await R?.close().catch(() => {}); R = null; }
    }
  }
  writeTable(tdir(ROOT), `${tag}-gear${SUF()}.md`, [`R158 ② PC · 아이패드 ⚙ "게임" 탭(${tag}) · 걸림 ${bad} · 사진 ${k}`, '', ...out]);
  console.log(`[r158 mlook] ${tag} 사진 ${k} · 걸림 ${bad}`);
  record?.(`R158 ② 사진 · ⚙ 탭(${tag})`, bad === 0 && k > 0, `사진 ${k} · 걸림 ${bad}`);
}

// ① 사진 — 아이폰 SE · 320 · 390 × 사람 방장 듣는 중 · 공개(고치기 전 · 시험안 짝) · 3명 · 10명
async function partFlook(ctx) {
  const { ROOT, record } = ctx;
  const { rig } = await import('./ui-check-r143.mjs');
  const tag = TAG();
  let k = 0;
  for (const eng of engines()) for (const n of [3, 10]) {
    let r = null;
    try {
      await within((async () => {
        r = await rig(ctx, { kind: 'quiz', n, engine: eng, env: 'm360s', tag: `l8${eng[0]}` });
        r.M.emit('lobby.updateSettings', { mode: 'song', minigameOnly: false, minigames: false, questionCount: 5 });
        await sleep(400);
        r.M.emit('game.start', {});
        if (!(await r.P.waitFor("document.querySelector('.question-card .song-play') !== null", 25000))) throw new Error('노래 판 안 열림');
        r.M.emit('host.transfer', { accountId: r.hId });
        await r.P.waitFor("document.querySelector('button.host-next') !== null", 8000);
        await sleep(3000);
        for (const [W, H] of [[360, 600], [320, 600], [390, 844]]) { await r.P.pw.setViewportSize({ width: W, height: H }); await sleep(600); await r.P.evaluate("document.querySelectorAll('.toast').forEach((t) => (t.style.visibility = 'hidden'))"); await shot(r.P, sdir(ROOT, 'song'), `${tag}-${eng}-${W}x${H}-host-n${n}-listen`); k += 1; }
        if (!(await r.P.waitFor("document.querySelector('.action-bar.q-foot')?.dataset.qFoot === 'resolved'", 45000))) throw new Error('공개 안 옴');
        await sleep(1500);
        for (const [W, H] of [[360, 600], [320, 600], [390, 844]]) { await r.P.pw.setViewportSize({ width: W, height: H }); await sleep(500); await shot(r.P, sdir(ROOT, 'song'), `${tag}-${eng}-${W}x${H}-host-n${n}-reveal`); k += 1; }
      })(), ROOM_MS, '노래 방');
    } catch (e) { console.log(`[r158 flook] ${eng} n${n} 오류 ${e.message}`); } finally { await r?.close().catch(() => {}); }
  }
  console.log(`[r158 flook] ${tag} 사진 ${k}`);
  record?.(`R158 ① 사진(${tag})`, k > 0, `사진 ${k}`);
}

export async function r158Flow(ctx, part) {
  for (const p of part.split(',')) {
    if (p === 'foot') await partFoot(ctx);
    else if (p === 'mend') await partMend(ctx);
    else if (p === 'mlook') await partMlook(ctx);
    else if (p === 'flook') await partFlook(ctx);
    else console.log(`[r158] 모르는 칸 ${p}`);
  }
}
