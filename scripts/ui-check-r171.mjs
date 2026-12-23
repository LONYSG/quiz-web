// =============================================================================
// ★★★ R171 — 캐치마인드: 손을 떼지 않고 긋던 선이 최종 그림에 들어가나(`ui-check --r171=end`)
//   그리는 사람 P(누른 채 오른쪽으로 계속 긋는다 · 왕복 지연 R171_LAG×2 ms) · 보는 사람 화면 V · 봇 → 차례가 끝난 뒤 선의 **오른쪽 끝**(그림 좌표 0~1000)을 여섯 곳에서 견준다
//   여섯 곳 = 그리는 사람 그림판 · 보는 사람 그림판 · 서버 선 목록(다시 받은 스냅샷) · 정답 알림의 작은 그림(P · V) · 그림왕 투표 · 결과의 그림왕 그림
//   길 = solved(맞힘) · hold(긋다 멈춘 채 누름) · timeout · giveup · new(끝나기 직전에 시작한 선) · after(서버가 끝낸 뒤 시작한 선 — 150ms 여유를 지나면 안 들어가야 · R171_LAG=250 에서 잼 · 그 안이면 여섯 곳이 같기만) · reroll(누른 채 제시어 변경) · undo · fill · erase · long(점 2,000개 넘는 한 선)
//   표 tmp/r171/<R171_TAG>-end.md · R171_ENVS=pc:mouse,pc:pen,m390:touch,m390:zoom,ipadmini-p:touch,webkit/ipadmini-p:mouse · R171_SETS
// =============================================================================
import path from 'node:path';
import { rig, goScene } from './ui-check-r143.mjs';
import { openPage, signUpApi, shot, writeTable } from './ui-check-pw.mjs';
import { drawThumbDecode } from '../shared/dist/index.js';

const TAG = process.env.R171_TAG ?? 'after';
const LAG = Number(process.env.R171_LAG ?? 80);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SETS = (process.env.R171_SETS ?? 'solved.hold.timeout.giveup,new.after.reroll.undo,fill.erase.long').split(',').map((x) => x.split('.'));
const ENVLIST = (process.env.R171_ENVS ?? 'pc:mouse,pc:pen,m390:touch,m390:zoom,ipadmini-p:touch,webkit/ipadmini-p:mouse').split(',');

const LAG_JS = `(() => { const W = window.WebSocket, D = ${LAG}; window.WebSocket = class extends W {
  send(d) { setTimeout(() => { if (this.readyState === 1) super.send(d); }, D); }
  set onmessage(f) { super.onmessage = f && ((e) => setTimeout(() => f.call(this, e), D)); } get onmessage() { return super.onmessage; } }; })();`;
/** 그은 점(그림 좌표 · 시각)과 화면이 끝을 안 때를 적는다 */
const WATCH_JS = `(() => { const c = document.querySelector('[data-draw-canvas]'); const w = (window.__w = { pts: [], end: 0 });
  const on = (e) => { if (e.target !== c) return; if (!(e.buttons & 1) && e.pointerType !== 'touch') return; const r = c.getBoundingClientRect(); for (const v of (e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e])) w.pts.push([Date.now(), Math.round(((v.clientX - r.left) / r.width) * 1000)]); };
  window.__off?.(); window.addEventListener('pointerdown', on, true); window.addEventListener('pointermove', on, true); window.__off = () => { window.removeEventListener('pointerdown', on, true); window.removeEventListener('pointermove', on, true); };
  w.log = []; for (const t of ['pointerup', 'pointercancel', 'pointerleave', 'lostpointercapture']) c.addEventListener(t, (e) => { if (!w.end) w.log.push(t + ' ' + e.pointerType + ' b' + e.buttons + ' ' + document.querySelectorAll('.confirm-modal').length); });
  const m = new MutationObserver(() => { if (!c.classList.contains('can') && !w.end) { w.end = Date.now(); m.disconnect(); } }); m.observe(c, { attributes: true, attributeFilter: ['class'] }); })()`;
/** 칠한 점의 오른쪽 끝(그림 좌표) — 그림판 또는 정답 알림의 작은 그림 */
const INK_JS = (what) => `(async () => { let s; if (${JSON.stringify(what)} === 'canvas') s = document.querySelector('[data-draw-canvas]'); else { s = document.querySelector('.draw-reveal-img'); if (!s) return null; await s.decode().catch(() => {}); }
  const w = s.naturalWidth || s.width, h = s.naturalHeight || s.height; if (!w) return null; const g = document.createElement('canvas'); g.width = w; g.height = h; const x = g.getContext('2d'); x.drawImage(s, 0, 0); const d = x.getImageData(0, 0, w, h).data;
  for (let i = w - 1; i >= 0; i -= 1) for (let j = 0; j < h; j += 1) { const k = (j * w + i) * 4; if (d[k + 3] > 100 && d[k] + d[k + 1] + d[k + 2] < 380) return Math.round((i / w) * 1000); } return 0; })()`;
const maxX = (pts) => { let m = 0; for (let i = 0; i < pts.length; i += 2) m = Math.max(m, pts[i]); return m; };
const opsMax = (ops) => Math.max(0, ...(ops ?? []).filter((o) => o.kind !== 'fill' && o.color !== 'erase').map((o) => maxX(o.pts)));
const thumbMax = (ops) => Math.max(0, ...(ops ?? []).filter((o) => o.kind !== 'fill' && o.color !== 'erase').map((o) => maxX(drawThumbDecode(o.p)) * 2));
const npts = (ops) => (ops ?? []).reduce((n, o) => n + (o.pts?.length ?? 0) / 2, 0);

async function pointer(P, how) {
  if (how === 'mouse') return { down: (x, y) => P.pw.mouse.move(x, y).then(() => P.pw.mouse.down()), move: (x, y) => P.pw.mouse.move(x, y), up: () => P.pw.mouse.up() };
  const cdp = await P.ctx.newCDPSession(P.pw);
  if (how === 'pen') {
    const s = (type, x, y, buttons) => cdp.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', buttons, clickCount: type === 'mouseMoved' ? 0 : 1, pointerType: 'pen', force: 0.5 });
    let l = [0, 0];
    return { down: (x, y) => s('mousePressed', ...(l = [x, y]), 1), move: (x, y) => s('mouseMoved', ...(l = [x, y]), 1), up: () => s('mouseReleased', ...l, 0) };
  }
  const t = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  return { down: (x, y) => t('touchStart', [{ x, y, id: 1 }]), move: (x, y) => t('touchMove', [{ x, y, id: 1 }]), up: () => t('touchEnd', []), t };
}

async function oneSet(ctx, spec, set, si, rows) {
  const { ROOT, BASE, ACCOUNT_PREFIX } = ctx;
  const [ee, how] = spec.split(':');
  const [engine, env] = ee.includes('/') ? ee.split('/') : ['chromium', ee];
  const label = `${engine === 'webkit' ? '사파리 엔진 ' : ''}${env} ${how}`;
  let r, V;
  const done = [];
  try {
    const u = `${ENVLIST.indexOf(spec)}${si}`;
    r = await rig(ctx, { kind: 'draw', n: 3, engine, env, tag: `e${u}`, chat: 0 });
    const { P, M, hId, bots } = r;
    const B = bots.at(-1);
    V = await openPage('chromium', 'pc', `r171-v${u}`, { base: BASE });
    await signUpApi(V, BASE, `${ACCOUNT_PREFIX}_v${u}${Date.now().toString(36).slice(-4)}`, `보기${u}${Date.now().toString(36).slice(-4)}`);
    await V.goto(`${BASE}/r/${r.room.code}`);
    await P.ctx.addInitScript(LAG_JS);
    await P.goto(`${BASE}/r/${r.room.code}`);
    await P.waitFor("document.querySelector('.stage') !== null", 12000);
    M.on('game.result', (g) => (M.res = g));
    const bId = B.snap.me.accountId;
    if (!(await goScene(ctx, r, 'drawer'))) throw new Error('그리는 사람 못 됨');
    const ptr = await pointer(P, how === 'zoom' ? 'touch' : how);
    for (const [i, sc] of set.entries()) {
      if (i > 0) {
        // 다른 사람 차례 하나를 지나 다시 P
        M.emit('draw.testNextDrawer', { target: bId }); M.emit('draw.testStep', {});
        await P.waitFor("document.querySelector('.room')?.dataset.drawPhase === 'draw'", 8000);
        await sleep(200);
        const held = [await P.evaluate(INK_JS('canvas')), await V.evaluate(INK_JS('canvas')), B.dv.strokes.length];
        if (held.some(Boolean)) rows.push([label, '다음 그림에 섞임', held.join(' / '), '★']);
        M.emit('draw.testNextDrawer', { target: hId }); M.emit('draw.testStep', {});
        await P.waitFor("document.querySelector('.room')?.dataset.drawPhase === 'reveal'", 8000);
        M.emit('draw.testStep', {});
        if (!(await P.waitFor("document.querySelector('[data-draw-canvas]')?.classList.contains('can')", 8000))) throw new Error('다시 차례 안 옴');
      }
      await sleep(2300);
      const box = async () => JSON.parse(await P.evaluate("JSON.stringify((() => { const q = document.querySelector('.draw-wrap').getBoundingClientRect(); return { x: q.left, y: q.top, w: q.width, h: q.height }; })())"));
      const setTool = (l) => P.evaluate(`(async () => { const f = () => [...document.querySelectorAll('button[aria-label], .draw-more-grid button')].find((x) => (x.getAttribute('aria-label') ?? x.innerText).trim().startsWith('${l}')); let t = f(); if (!t) { document.querySelector('[data-draw-more-btn]')?.click(); await new Promise((r) => setTimeout(r, 150)); t = f(); } t?.click(); await new Promise((r) => setTimeout(r, 120)); return document.querySelector('[data-draw-tools]')?.dataset.tool; })()`);
      if (i > 0) await setTool('펜'); // 채우기인 채로 두 손가락을 대면 첫 손가락이 칠한다(전부터) — 확대 앞에 펜으로
      let b = await box();
      const at = (fx, fy) => [b.x + b.w * fx, b.y + b.h * fy];
      if (how === 'zoom') {
        const c = at(0.5, 0.5);
        const two = (d) => [{ x: c[0] - d, y: c[1], id: 1 }, { x: c[0] + d, y: c[1], id: 2 }];
        await ptr.t('touchStart', two(30)); for (let d = 34; d <= 60; d += 4) await ptr.t('touchMove', two(d)); await ptr.t('touchEnd', []);
        await sleep(200);
      }
      const no = B.dv.round;
      const kw = await P.evaluate("document.querySelector('[data-draw-keyword]')?.innerText.trim() ?? ''");
      const end = async () => {
        if (sc === 'timeout') M.emit('draw.testStep', {});
        else if (sc === 'giveup') P.evaluate("(async () => { const w = (ms) => new Promise((r) => setTimeout(r, ms)); let g = document.querySelector('[data-draw-giveup-btn]'); if (!g) { document.querySelector('[data-draw-more-btn]')?.click(); await w(120); g = document.querySelector('[data-draw-giveup-btn]'); } g.click(); await w(60); [...document.querySelectorAll('[data-kind=\"draw-giveup\"] .confirm-actions button')].find((x) => x.innerText.trim().startsWith('포기')).click(); })()").catch((e) => rows.push([label, sc, String(e.message).slice(0, 80), '★']));
        else B.emit('chat.send', { text: kw, epoch: null });
      };
      // 앞서 다 그은 선(짧게 · 왼쪽 위)
      await ptr.down(...at(0.05, 0.1)); await ptr.move(...at(0.08, 0.12)); await ptr.up(); await sleep(250);
      await P.evaluate(WATCH_JS);
      const t0 = Date.now();
      const run = async (until, ms = 2600) => { while (!(await until())) { const k = Math.min(1, (Date.now() - t0) / ms); await ptr.move(...at(0.12 + 0.78 * k, 0.45 + 0.12 * Math.sin(k * 40))); if (Date.now() - t0 > 9000) break; } };
      const ended = () => P.evaluate('window.__w.end > 0');
      const after = (ms) => { const q = Date.now() + ms; return async () => Date.now() > q; };
      let note = '';
      if (sc === 'new' || sc === 'after') {
        if (sc === 'after') { await end(); const q = Date.now() + 1500; while (B.dv.phase !== 'reveal' && Date.now() < q) await sleep(2); await sleep(LAG >= 250 ? 190 : 0); }
        await ptr.down(...at(0.12, 0.45));
        if (sc === 'new') { await run(after(25)); await end(); }
        await run(ended);
      } else if (sc === 'long') {
        await ptr.down(...at(0.12, 0.45));
        for (let k = 0; k < 2600; k += 1) await ptr.move(...at(0.12 + (0.7 * k) / 2600, k % 2 ? 0.45 : 0.47));
        const pts = Number(await P.evaluate('window.__w.pts.length'));
        note = `그은 점 ${pts}`;
        await end();
        await P.waitFor('window.__w.end > 0', 5000);
      } else {
        await ptr.down(...at(0.12, 0.45));
        await run(after(sc === 'hold' ? 420 : 700));
        if (sc === 'hold') { await sleep(400); await end(); await P.waitFor('window.__w.end > 0', 5000); }
        else if (sc === 'reroll') {
          const k0 = kw;
          await P.evaluate("(async () => { const w = (ms) => new Promise((r) => setTimeout(r, ms)); document.querySelector('[data-draw-reroll]').click(); await w(80); document.querySelector('[data-kind=\"draw-reroll\"] .confirm-actions button.primary').click(); })()");
          await run(after(900));
          const kw1 = await P.evaluate("document.querySelector('[data-draw-keyword]')?.innerText.trim() ?? ''");
          const x = [await P.evaluate(INK_JS('canvas')), await V.evaluate(INK_JS('canvas'))];
          rows.push([label, 'reroll 누른 채 제시어 변경', `제시어 바뀜 ${kw1 !== k0} · 새 그림에 이어진 선 P ${x[0]} / V ${x[1]}`, kw1 !== k0 && !x[0] && !x[1] ? 'OK' : '★']);
          await ptr.up(); await sleep(150);
          await ptr.down(...at(0.12, 0.6)); await ptr.move(...at(0.3, 0.6)); await ptr.up(); await sleep(400);
          const y = [await P.evaluate(INK_JS('canvas')), await V.evaluate(INK_JS('canvas'))];
          rows.push([label, 'reroll 뒤 새 선', `P ${y[0]} / V ${y[1]}`, y[0] > 0 && Math.abs(y[0] - y[1]) <= 6 ? 'OK' : '★']);
          B.emit('chat.send', { text: kw1, epoch: null });
          await P.waitFor('window.__w.end > 0', 5000);
          continue;
        } else if (sc === 'undo' || sc === 'fill' || sc === 'erase') {
          // 마지막 순간의 되돌리기 · 채우기 · 지우개 — 여섯 곳이 같은 그림이면 된다(무엇이 남느냐는 서버가 먼저 받은 쪽)
          if (sc === 'undo') { await P.pw.keyboard.press('Control+z'); await end(); await run(ended); }
          else {
            await ptr.up();
            const lbl = await setTool(sc === 'fill' ? '채우기' : '지우개');
            note = `도구 ${lbl}`;
            await end();
            await ptr.down(...at(0.2, 0.45));
            await run(ended);
          }
        } else { await end(); await run(ended); }
      }
      // 끝난 뒤에도 누른 채 더 움직인다 → 더 그어지지 않아야
      const w = JSON.parse(await P.evaluate('JSON.stringify(window.__w)'));
      const cEnd = w.pts.filter((p) => p[0] <= w.end).at(-1)?.[1] ?? 0;
      for (let k = 0; k < 12; k += 1) { await ptr.move(...at(0.92, 0.5 + k * 0.01)); await sleep(10); }
      await sleep(LAG * 2 + 350);
      if (w.log.length && !note) note = w.log.slice(0, 4).join(', ');
      const sEndT = B.dv.phaseStartedAt;
      const sEnd = w.pts.filter((p) => p[0] <= sEndT).at(-1)?.[1] ?? 0;
      const snap = await new Promise((res) => { B.once('room.state', (s) => res(s)); B.emit('room.join', { roomId: r.room.code }); setTimeout(() => res(null), 3000); });
      const srv = snap?.draw?.strokes ?? null;
      const m = { P: await P.evaluate(INK_JS('canvas')), V: await V.evaluate(INK_JS('canvas')), S: srv ? opsMax(srv) : null, iP: await P.evaluate(INK_JS('img')), iV: await V.evaluate(INK_JS('img')) };
      if (process.env.R171_SHOT && sc === 'solved') { await shot(P, path.join(ROOT, 'docs', 'design', 'r171'), `${TAG}-${engine === 'webkit' ? 'wk-' : ''}${env}-${how}-P`); await shot(V, path.join(ROOT, 'docs', 'design', 'r171'), `${TAG}-${env}-${how}-V`); }
      done.push({ sc, no, sEnd, cEnd, m, n: srv ? npts(srv) : null, note, ops: srv });
      await ptr.up().catch(() => {});
      await sleep(80);
    }
    // 그림왕 투표 · 결과
    for (let k = 0; k < 30 && !B.dv.king; k += 1) { M.emit('draw.testStep', {}); await sleep(250); }
    const king = B.dv.king;
    if (king && done.length) {
      for (const x of [M, B]) x.emit('draw.kingVote', { no: done[0].no });
      await sleep(200); M.emit('draw.testStep', {}); await sleep(900);
    }
    const resOps = (() => { let f = null; const dig = (o) => { if (!o || typeof o !== 'object' || f) return; if (Array.isArray(o.ops) && o.round === done[0]?.no) { f = o.ops; return; } Object.values(o).forEach(dig); }; dig(M.res); return f; })();
    for (const [i, d] of done.entries()) {
      const K = thumbMax(king?.drawings.find((x) => x.no === d.no)?.ops), R = i === 0 ? thumbMax(resOps) : null;
      const all = [d.m.P, d.m.V, d.m.S, d.m.iP, d.m.iV, K, ...(R === null ? [] : [R])];
      const same = all.every((x) => x !== null) && Math.max(...all) - Math.min(...all) <= 12; // 선 굵기 절반 + 격자
      const free = ['undo', 'fill', 'erase'].includes(d.sc);
      const ok = d.sc === 'after' ? same && (LAG < 250 || d.sEnd > 0 || d.n === 2) : free ? same : same && d.m.S >= d.sEnd - 4 && d.m.S <= d.cEnd + 4 /* 서버 끝 때까지는 다 · 화면이 바뀐 뒤는 없음 */;
      rows.push([label, d.sc, d.sEnd, d.cEnd, d.m.P, d.m.V, d.m.S, d.m.iP, d.m.iV, K, R ?? '', d.n, d.note, ok ? 'OK' : '★']);
    }
  } catch (x) { rows.push([label, set.join('.'), String(x.message).slice(0, 200), '★']); } finally { await V?.close().catch(() => {}); await r?.close().catch(() => {}); }
}

export async function r171Flow(ctx) {
  const rows = [];
  const jobs = ENVLIST.flatMap((e) => SETS.map((s, i) => [e, s, i]));
  await Promise.all(Array.from({ length: Math.min(Number(process.env.R171_POOL ?? 4), jobs.length) }, async (_, i) => { await sleep(i * 400); while (jobs.length) { const [e, s, si] = jobs.shift(); await oneSet(ctx, e, s, si, rows); } }));
  rows.sort((a, b) => String(a[0] + a[1]).localeCompare(String(b[0] + b[1])));
  const H = ['기기', '길', '서버 끝 때 그은 곳', '화면이 끝을 안 때 그은 곳', '그리는 사람', '보는 사람', '서버', '알림 P', '알림 V', '투표', '결과', '서버 점 수', '', ''];
  const bad = rows.filter((x) => x.at(-1) === '★').length;
  const lines = [H, ...rows].map((x) => `| ${x.join(' | ')} |`);
  writeTable(path.join(ctx.ROOT, 'tmp', 'r171'), `${TAG}-end${process.env.R171_SUF ?? ''}.md`, lines);
  console.log(lines.join('\n'));
  ctx.record(`★★★ R171 누른 채 긋던 선 ${rows.length}칸`, bad === 0, `걸림 ${bad}`);
}
