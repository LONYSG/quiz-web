// =============================================================================
// ★★★ R170 — 캐치마인드 제시어 변경: 한 차례에 최대 3번 · 남은 횟수(3/3)와 이번 값 표기(`ui-check --r170=state,forms,guest`)
//   state = 그리는 사람 3/3 → 2/3(모자람 · 넉넉) → 1/3 → 0/3 × 크기 × 테마 셋: 글 넘침 · 단추 글 가운데 · 좌우 같은 폭 · 제시어 가운데 · 겹침 · 화면 스크롤 · 묻는 창 둘 · 0/3 알림 · 휴대폰 키보드
//   forms = 휴대폰 표기 꼴 넷(D = 넣은 꼴)을 같은 상태(1/3 · 10P — 가장 넓다)에서 견줌 + 제시어 칸에 남는 폭 → 실제 제시어 가운데 …로 줄어드는 비율
//   guest = 손님 1/1 → 0/1 · 알림
//   표 tmp/r170/<tag>-*.md · 사진 docs/design/r170/ · R170_TAG · R170_ENVS · R170_POOL · CLIENT_DIST=tmp/r170/dist-before 로 고치기 전 폭
// =============================================================================
import path from 'node:path';
import { rig, goScene } from './ui-check-r143.mjs';
import { THEME_JS } from './ui-check-r157.mjs';
import { ENVS, openPage, kbUp, kbDown, shot, writeTable } from './ui-check-pw.mjs';
import { BTN_JS } from './ui-check-btn-lib.mjs';

const TAG = () => process.env.R170_TAG ?? 'after';
const listOr = (k, def) => (process.env[k] ? process.env[k].split(',') : def);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tdir = (ROOT) => path.join(ROOT, 'tmp', 'r170');
const sdir = (ROOT) => path.join(ROOT, 'docs', 'design', 'r170', ...(TAG() === 'after' ? [] : [TAG()]));
const THEMES = ['pastel', 'night', 'office'];
const PCS = [['1280', 1280, 720], ['1536', 1536, 864], ['q150', 1707, 960], ['fhd', 1920, 1080], ['q125', 2048, 1152], ['qhd', 2560, 1440], ['uhd', 3840, 2160]];
async function pool(items, job, k = Number(process.env.R170_POOL ?? 10)) {
  const q = [...items];
  await Promise.all(Array.from({ length: Math.min(k, q.length) }, async (_, i) => { await sleep(i * 300); while (q.length) await job(q.shift()); }));
}
const setPoints = async (ctx, id, n) => ctx.withPg(async (c) => { await c.query('DELETE FROM point_spends WHERE account_id = $1', [id]); await c.query(`INSERT INTO point_grants (account_id, amount, reason, note) VALUES ($1, $2, 'signup', 'R170 검사')`, [id, n]); });

const HEAD_JS = `JSON.stringify((() => {
  const q = (s) => document.querySelector(s), R = (e) => e.getBoundingClientRect(), r1 = (x) => Math.round(x * 10) / 10;
  const vis = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const head = q('.draw-head'), kw = q('[data-draw-keyword]'), btn = q('[data-draw-reroll]');
  if (!head || !btn || !kw) return { none: true };
  const hr = R(head), br = R(btn), withHint = head.classList.contains('with-hint');
  const slots = [...head.querySelectorAll('.draw-kw-center > .draw-reroll-slot')].filter((e) => e.getClientRects().length).map((e) => r1(R(e).width));
  const atoms = [...head.querySelectorAll('.mg-badge, .draw-round, .draw-mine-chip, [data-draw-keyword], [data-draw-reroll], [data-draw-giveup-btn], [data-play-clock], .draw-hintband')].filter(vis);
  const nm = (e) => (e === btn ? 'reroll' : e === kw ? 'kw' : String(e.className).split(' ')[0]);
  const over = [], out = [];
  atoms.forEach((a, i) => { const x = R(a); if (x.left < hr.left - 0.5 || x.right > hr.right + 0.5) out.push(nm(a)); atoms.slice(i + 1).forEach((b) => { const y = R(b); if (Math.min(x.right, y.right) - Math.max(x.left, y.left) > 0.5 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 0.5) over.push(nm(a) + '×' + nm(b)); }); });
  // 단추 안 글 상자: 넘침 · 가운데 · 가장 작은 글자
  const rg = document.createRange(); let L = 1e9, Rr = 0, T = 1e9, B = 0, fs = 99;
  for (const e of btn.querySelectorAll('svg')) { const b = R(e); L = Math.min(L, b.left); Rr = Math.max(Rr, b.right); T = Math.min(T, b.top); B = Math.max(B, b.bottom); }
  const w = document.createTreeWalker(btn, 4); for (let n; (n = w.nextNode()); ) { if (!vis(n.parentElement)) continue; rg.selectNodeContents(n); const b = rg.getBoundingClientRect(); if (!b.width) continue; L = Math.min(L, b.left); Rr = Math.max(Rr, b.right); T = Math.min(T, b.top); B = Math.max(B, b.bottom); fs = Math.min(fs, parseFloat(getComputedStyle(n.parentElement).fontSize)); }
  const se = document.scrollingElement, c = q('.draw-kw-center'), gap = parseFloat(getComputedStyle(c).columnGap) || 0;
  const lbl = q('.draw-reroll .draw-reroll-text');
  return { left: btn.dataset.left ?? '-', cost: btn.dataset.cost, short: btn.dataset.short === '1', txt: btn.innerText.trim().replace(/\\s+/g, ' '), w: r1(br.width), h: r1(br.height), off: r1((L + Rr) / 2 - (br.left + br.right) / 2), offY: r1((T + B) / 2 - (br.top + br.bottom) / 2),
    txtOver: r1(Math.max(0, br.left - L, Rr - br.right, br.top - T, B - br.bottom)), fs: r1(fs), slots, withHint, kwOff: r1((R(kw).left + R(kw).right) / 2 - (hr.left + hr.right) / 2), kwCut: kw.scrollWidth > kw.clientWidth + 1, kwLen: [...kw.textContent].length, kwRoom: r1(R(q('.draw-head-c')).width - slots.reduce((a, b) => a + b, 0) - gap * slots.length),
    headH: r1(hr.height), over, out, sv: Math.max(0, se.scrollHeight - innerHeight), sh: Math.max(0, se.scrollWidth - innerWidth), side: Number(q('[data-draw-canvas]')?.dataset.side ?? 0), labelled: !!lbl };
})())`;
const MODAL_JS = `JSON.stringify((() => { const m = document.querySelector('.confirm-modal[data-kind="draw-reroll"]'); if (!m) return null; const r = m.getBoundingClientRect(); const bs = [...m.querySelectorAll('.confirm-actions > button')].map((b) => b.getBoundingClientRect()); const lines = (e) => { const g = document.createRange(); g.selectNodeContents(e); return new Set([...g.getClientRects()].map((x) => Math.round(x.top))).size; }; return { title: m.querySelector('.confirm-title').innerText, note: [...m.querySelectorAll('.confirm-note .line')].map((e) => e.innerText), noteLines: [...m.querySelectorAll('.confirm-note .line')].map(lines), btn: [...m.querySelectorAll('.confirm-actions > button')].map((b) => b.innerText).join('|'), btnGap: bs.length === 2 ? Math.round(bs[1].left - bs[0].right) : null, inside: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, over: m.scrollWidth > m.clientWidth + 1 || m.scrollHeight > m.clientHeight + 1 }; })())`;
const NOTE_JS = `JSON.stringify((() => { const n = document.querySelector('[data-draw-short]'); if (!n) return null; const r = n.getBoundingClientRect(); const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { t: n.innerText.trim(), l: Math.round(r.left), r: Math.round(innerWidth - r.right), on: !!at && (n.contains(at) || at === n || getComputedStyle(n).pointerEvents === 'none'), shake: !!document.querySelector('.draw-reroll.shake') }; })())`;
const J = async (P, js) => JSON.parse(await P.evaluate(js));
const clickBtn = (P) => P.evaluate("document.querySelector('[data-draw-reroll]')?.click()");
const confirm = (P) => P.evaluate("document.querySelector('[data-kind=\"draw-reroll\"] .confirm-actions button.primary')?.click()");
const waitLeft = (P, n) => P.waitFor(`document.querySelector('[data-draw-reroll]')?.dataset.left === '${n}'`, 5000);
async function stroke(P) {
  const b = await J(P, "JSON.stringify((() => { const q = document.querySelector('[data-draw-canvas]').getBoundingClientRect(); return { x: q.left + q.width * 0.3, y: q.top + q.height * 0.5, w: q.width }; })())");
  if (P.env.touch) await P.pw.touchscreen.tap(b.x, b.y); else { await P.pw.mouse.move(b.x, b.y); await P.pw.mouse.down(); await P.pw.mouse.move(b.x + b.w * 0.3, b.y + 20, { steps: 4 }); await P.pw.mouse.up(); }
  await P.waitFor("Number(document.querySelector('[data-draw-canvas]')?.dataset.strokes) > 0", 2000);
}

async function stateFlow(ctx) {
  const { ROOT, record } = ctx;
  const H = ['기기', '상태', '테마', '제시어 글자', '단추 글', '단추 w×h', '글 가운데 차 x/y', '글 넘침', '작은 글 px', '좌 · 우 자리', '제시어 가운데 차', '제시어 …', '겹침 · 밖', '머리 줄 h', '그림판', '스크롤', '판정'];
  const rows = [], ev = [];
  let cells = 0, bad = 0;
  const envs = listOr('R170_ENVS', ['pc:1280,1536', 'pc:q150,fhd', 'pc:q125,qhd', 'pc:uhd', 'ipadmini-p', 'ipadmini-l', 'm360s', 'm360', 'm390', 'fold-c']);
  await pool(envs, async (spec) => {
    const [env, only] = spec.split(':');
    const sizesOf = (x) => (x === 'pc' ? PCS.filter((z) => !only || only.split(',').includes(z[0])) : [[x, null, null]]);
    const e = (name, ok, d) => { cells += 1; if (!ok) bad += 1; ev.push([env, name, ok ? 'OK' : '★', typeof d === 'string' ? d : JSON.stringify(d)]); };
    let r;
    try {
      r = await rig(ctx, { kind: 'draw', n: 3, engine: process.env.R170_ENGINE ?? 'chromium', env, tag: `s${envs.indexOf(spec)}`, chat: 3 });
      const { P, M, hId } = r;
      if (!(await goScene(ctx, r, 'drawer'))) throw new Error('그리는 사람 못 됨');
      await setPoints(ctx, hId, 15);
      await sleep(2200);
      const measure = async (st, shots = true) => {
        for (const long of [false, true]) {
          if (long) { M.emit('draw.testLongWord', {}); await sleep(300); }
          for (const [zn, w, h] of sizesOf(env)) {
            if (w) { await P.pw.setViewportSize({ width: w, height: h }); await sleep(350); }
            for (const th of THEMES) {
              await P.evaluate(THEME_JS(th)); await sleep(220);
              const m = await J(P, HEAD_JS);
              const b = await J(P, BTN_JS);
              const bbad = b.items.filter((x) => x.bad && /draw-reroll/.test(x.b));
              const sym = m.withHint || (m.slots?.length === 2 && Math.abs(m.slots[0] - m.slots[1]) <= 1 && Math.abs(m.kwOff) <= 1);
              const ok = !m.none && m.txtOver <= 0 && Math.abs(m.off) <= 1 && Math.abs(m.offY) <= 1.5 && sym && !m.over.length && !m.out.length && !m.sv && !m.sh && !bbad.length;
              cells += 1; if (!ok) bad += 1;
              rows.push([zn, `${st}${long ? ' 긴' : ''}`, th, m.kwLen, m.txt, `${m.w}×${m.h}`, `${m.off}/${m.offY}`, m.txtOver, m.fs, m.slots?.join(' · '), m.withHint ? '—(힌트 줄)' : m.kwOff, m.kwCut ? '…' : '', [...(m.over ?? []), ...(m.out ?? [])].join(' ') || '0', m.headH, m.side, `${m.sv}/${m.sh}`, ok ? 'OK' : `★ ${bbad.map((x) => `${x.off} ${x.out} ${x.intent}`).join()}`]);
              if (shots && !long && th === 'pastel' && ['1280', 'qhd', 'ipadmini-p', 'ipadmini-l', 'm360s', 'm390'].includes(zn)) await shot(P, sdir(ROOT), `${zn}-${st}`);
              if (shots && !long && th !== 'pastel' && st === '2of3' && ['1280', 'm360s'].includes(zn)) await shot(P, sdir(ROOT), `${zn}-${st}-${th}`);
            }
          }
        }
        await P.evaluate(THEME_JS('pastel'));
        if (env === 'pc') { await P.pw.setViewportSize({ width: 1280, height: 720 }); await sleep(300); }
      };
      const kbMeasure = async (st) => {
        if (P.env.form !== 'phone') return;
        await kbUp(P); await sleep(300);
        const m = await J(P, HEAD_JS);
        e(`키보드 ${st}`, !m.none && !m.over.length && !m.out.length && !m.sv && !m.sh && m.txtOver <= 0, m);
        if (env === 'm360s') await shot(P, sdir(ROOT), `${env}-kb-${st}`);
        await kbDown(P); await sleep(300);
      };
      const ask = async (st, want) => {
        await sleep(750);
        for (const [zn, w, h] of sizesOf(env)) {
          if (w) { await P.pw.setViewportSize({ width: w, height: h }); await sleep(300); }
          const m = await J(P, MODAL_JS);
          e(`묻는 창 ${st} ${zn}`, m && m.inside && !m.over && m.noteLines.every((n) => n === 1) && want(m), m);
          if (['1280', 'm360s', 'ipadmini-p'].includes(zn)) await shot(P, sdir(ROOT), `${zn}-ask-${st}`);
        }
        if (env === 'pc') { await P.pw.setViewportSize({ width: 1280, height: 720 }); await sleep(200); }
      };
      // 3/3 — 그림이 있으면 묻는다(무료 = 값 말 없음)
      await measure('3of3');
      await kbMeasure('3of3');
      await stroke(P);
      await clickBtn(P);
      await ask('무료', (m) => m.title === '제시어를 바꿀까요?' && m.note[0] === '그림은 지워져요 (남은 횟수 3/3)');
      await confirm(P);
      e('무료로 바뀜 → 2/3', await waitLeft(P, 2), '');
      await sleep(700);
      await measure('2of3');
      await clickBtn(P);
      await ask('5P', (m) => m.title === '5P를 써서 제시어를 바꿀까요?' && m.note[0] === '남은 횟수 2/3' && /바꾸기 5P/.test(m.btn));
      // 두 번 잇따라 눌러도 한 번만
      await P.evaluate("(() => { const b = document.querySelector('[data-kind=\"draw-reroll\"] .confirm-actions button.primary'); b.click(); b.click(); })()");
      e('5P 로 바뀜 → 1/3', await waitLeft(P, 1), '');
      await sleep(900);
      const s2 = await J(P, HEAD_JS);
      e('두 번 눌러도 한 번만 · 10P 는 낼 수 있음', s2.left === '1' && !s2.short, s2.txt);
      await measure('1of3');
      await kbMeasure('1of3');
      await clickBtn(P); await sleep(500); await confirm(P);
      e('10P 로 바뀜 → 0/3', await waitLeft(P, 0), '');
      const spent = await ctx.withPg(async (c) => (await c.query("SELECT amount FROM point_spends WHERE account_id = $1 AND reason = 'draw-reroll' ORDER BY id", [hId])).rows.map((x) => x.amount));
      e('쓴 포인트 = 5 · 10', spent.join() === '5,10', spent);
      await measure('0of3');
      const kw0 = await P.evaluate("document.querySelector('[data-draw-keyword]').innerText");
      await clickBtn(P); await sleep(150);
      const n2 = await J(P, NOTE_JS);
      if (['pc', 'm360s', 'ipadmini-p', 'fold-c'].includes(env)) await shot(P, sdir(ROOT), `${env}-used-note`);
      e('0/3 누름 → 알림', n2?.t === '이번 차례에는 더 바꿀 수 없어요' && n2.l >= 0 && n2.r >= 0 && kw0 === (await P.evaluate("document.querySelector('[data-draw-keyword]').innerText")), n2);
      // 포인트 0 으로 다시 내 차례 → 무료 한 번 → 2/3 인데 5P 가 모자람: 회색 · 흔들림 · 부족 알림(횟수 · 값은 그대로 보임)
      M.emit('draw.testStep', {}); await P.waitFor("document.querySelector('.room')?.dataset.drawPhase === 'reveal'", 8000);
      M.emit('draw.testNextDrawer', { target: r.bots.at(-1).snap?.me?.accountId ?? hId }); M.emit('draw.testStep', {});
      await P.waitFor("document.querySelector('.room')?.dataset.drawPhase === 'draw'", 8000);
      M.emit('draw.testNextDrawer', { target: hId }); M.emit('draw.testStep', {});
      await P.waitFor("document.querySelector('.room')?.dataset.drawPhase === 'reveal'", 8000);
      M.emit('draw.testStep', {});
      e('다음 내 차례 → 다시 3/3', await waitLeft(P, 3), '');
      await sleep(2300);
      await clickBtn(P); await waitLeft(P, 2); await sleep(900);
      await clickBtn(P); await sleep(150);
      const n1 = await J(P, NOTE_JS), s1 = await J(P, HEAD_JS);
      e('포인트 모자람', s1.short && /포인트 부족/.test(n1?.t ?? '') && n1.shake && /2\/3/.test(s1.txt) && /5P/.test(s1.txt), { n1, t: s1.txt });
      if (['pc', 'm360s'].includes(env)) await shot(P, sdir(ROOT), `${env}-short`);
    } catch (x) { bad += 1; ev.push([env, '오류', '★', String(x.message).slice(0, 200)]); } finally { await r?.close().catch(() => {}); }
  });
  const suf = process.env.R170_SUF ?? '';
  writeTable(tdir(ROOT), `${TAG()}-state${suf}.md`, [`잰 칸 ${cells} · 걸림 ${bad}`, '', ...[H, ...rows].map((x) => `| ${x.join(' | ')} |`), '', ...ev.map((x) => `| ${x.join(' | ')} |`)]);
  console.log(`[r170 state] 잰 칸 ${cells} · 걸림 ${bad}`);
  record(`★★★ R170 제시어 변경 표기 ${cells}칸`, bad === 0, `걸림 ${bad}`);
}

// ── 휴대폰 꼴 견줌(CSS 만 얹어 같은 상태에서) — D = 넣은 꼴
const FLEX = '.draw-reroll.rr-pill{display:inline-flex!important}.draw-reroll.rr-pill .draw-reroll-lines{display:inline-flex!important}.draw-reroll.rr-pill .draw-reroll-meta{display:inline-flex!important;gap:3px!important}';
const DOT = '.draw-reroll.rr-pill .draw-reroll-dot{display:inline!important}';
const FORMS = {
  A: FLEX + '.draw-reroll.rr-pill{padding:1px 6px!important;gap:3px!important;border-radius:99px!important}.draw-reroll.rr-pill .draw-reroll-meta{flex-direction:column!important;gap:0!important}',
  B: FLEX + DOT + '.draw-reroll.rr-pill{padding:1px 6px!important;gap:3px!important;border-radius:99px!important}',
  C: FLEX + DOT + '.draw-reroll-slot.rr-pill{width:44px!important;height:40px!important;align-items:flex-start;justify-content:center}.draw-reroll.rr-pill{width:26px!important;height:26px!important;min-height:0!important;padding:0!important;border-radius:50%!important}.draw-reroll.rr-pill .draw-reroll-lines{position:absolute;top:26px;left:50%;transform:translateX(-50%)}.draw-reroll.rr-pill .draw-reroll-meta{gap:2px!important}',
  D: '',
};
async function formsFlow(ctx) {
  const { ROOT, record } = ctx;
  const words = await ctx.withPg(async (c) => (await c.query("SELECT COALESCE(t.label, t.name) AS w FROM topic_items t JOIN topic_sets s ON s.topic = t.topic WHERE t.active AND t.draw AND s.active AND s.draw AND s.kind = 'open'")).rows.map((x) => x.w));
  const rows = [['기기', '꼴', '단추 자리 폭', '제시어에 남는 폭', '…로 줄어드는 제시어', '비율', '머리 줄 h', '그림판', '겹침 · 밖']];
  const before = TAG() === 'before';
  await pool(listOr('R170_ENVS', ['m360s', 'm360', 'm390', 'fold-c']), async (env) => {
    let r;
    try {
      r = await rig(ctx, { kind: 'draw', n: 3, engine: 'chromium', env, tag: `f${env.slice(-2)}`, chat: 2 });
      const { P, hId } = r;
      await setPoints(ctx, hId, 50);
      if (!(await goScene(ctx, r, 'drawer'))) throw new Error('그리는 사람 못 됨');
      await sleep(2200);
      for (let i = 0; i < 2; i += 1) { await clickBtn(P); await sleep(700); await confirm(P); await sleep(700); }
      r.M.emit('draw.testLongWord', {}); await sleep(400); // 가장 긴 제시어 = 가운데 칸이 끝까지 넓어진 때
      for (const f of before ? ['옛'] : Object.keys(FORMS)) {
        await P.evaluate(`(() => { let s = document.getElementById('r170f'); if (!s) { s = document.createElement('style'); s.id = 'r170f'; document.head.append(s); } s.textContent = ${JSON.stringify(FORMS[f] ?? '')}; window.dispatchEvent(new Event('resize')); })()`);
        await sleep(400);
        const m = await J(P, HEAD_JS);
        const cut = await P.evaluate(`(() => { const k = document.querySelector('[data-draw-keyword]'), c = k.cloneNode(), room = ${m.kwRoom}; c.style.cssText = 'position:absolute;visibility:hidden;max-width:none;width:max-content'; k.parentElement.append(c); let n = 0; for (const w of ${JSON.stringify(words)}) { const l = [...w].length; c.className = 'draw-keyword kw-' + (l >= 10 ? 'xl' : l >= 6 ? 'l' : 's'); c.textContent = w; if (c.getBoundingClientRect().width > room + 0.5) n += 1; } c.remove(); return n; })()`);
        rows.push([env, f, m.slots.join(' · '), m.kwRoom, `${cut}/${words.length}`, `${Math.round((cut / words.length) * 1000) / 10}%`, m.headH, m.side, [...m.over, ...m.out].join(' ') || '0']);
        await shot(P, sdir(ROOT), `form-${f}-${env}`);
      }
    } catch (x) { rows.push([env, '오류', String(x.message).slice(0, 160)]); } finally { await r?.close().catch(() => {}); }
  });
  writeTable(tdir(ROOT), `${TAG()}-forms.md`, rows.map((x) => `| ${x.join(' | ')} |`));
  record('R170 휴대폰 꼴 견줌', rows.every((x) => x[1] !== '오류'), `${rows.length - 1}줄`);
}

/** PC 머리 줄 — "제시어 변경" 글이 든 단추가 들어가는 제시어의 비율(DrawStage fits 와 같은 식 · 제시어 전체) */
async function tierFlow(ctx) {
  const { ROOT, record } = ctx;
  const words = await ctx.withPg(async (c) => (await c.query("SELECT COALESCE(t.label, t.name) AS w FROM topic_items t JOIN topic_sets s ON s.topic = t.topic WHERE t.active AND t.draw AND s.active AND s.draw AND s.kind = 'open'")).rows.map((x) => x.w));
  const rows = [['크기', '글 단추 폭', '제시어에 남는 폭', '글 단추가 들어가는 제시어', '좁은 글 단추 폭', '좁은 글 단추까지 들어가는 제시어', '지금 글 단추인가', '시계 글']];
  const r = await rig(ctx, { kind: 'draw', n: 3, engine: 'chromium', env: 'pc', tag: 'tr', chat: 1 });
  try {
    if (!(await goScene(ctx, r, 'drawer'))) throw new Error('그리는 사람 못 됨');
    await sleep(2200);
    for (const [zn, w, h] of PCS) {
      await r.P.pw.setViewportSize({ width: w, height: h }); await sleep(500);
      const m = await J(r.P, `JSON.stringify((() => { const q = (s) => document.querySelector(s), W = (e) => e.getBoundingClientRect().width; const head = q('.draw-head'), cs = getComputedStyle(head), kwc = q('.draw-kw-center'), btn = q('[data-draw-reroll]'); const nat = (e) => { const p = e.style.cssText; e.style.width = 'max-content'; e.style.minWidth = 'max-content'; const x = W(e); e.style.cssText = p; return x; };
        const had = head.classList.contains('notag'); head.classList.add('notag'); const side = Math.ceil(Math.max(nat(q('.draw-head-l')), nat(q('.draw-head-r')))); head.classList.toggle('notag', had);
        const t = document.createElement('span'); t.className = 'draw-reroll-slot labelled'; t.style.cssText = 'position:absolute;visibility:hidden'; const meta = btn.querySelector('.draw-reroll-meta'); t.innerHTML = '<span class="ghost tiny draw-reroll labelled" style="display:inline-flex">' + btn.querySelector('svg').outerHTML + (meta ? '<span class="draw-reroll-lines"><span class="draw-reroll-text">제시어 변경</span>' + meta.outerHTML + '</span>' : '<span class="draw-reroll-text">제시어 변경</span>') + '</span>'; kwc.append(t); const w = W(t); t.firstChild.classList.add('tight'); t.firstChild.style.display = 'inline-grid'; const wt = meta ? W(t) : w; t.remove();
        const gap = parseFloat(cs.columnGap) || 0, kg = parseFloat(getComputedStyle(kwc).columnGap) || 0; const room = head.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 2 * side - 2 * gap - 2 * w - 2 * kg - 1;
        const k = q('[data-draw-keyword]'), c = k.cloneNode(); c.style.cssText = 'position:absolute;visibility:hidden;max-width:none;width:max-content'; kwc.append(c); let n = 0, nt = 0; for (const x of ${JSON.stringify(words)}) { const l = [...x].length; c.className = 'draw-keyword kw-' + (l >= 10 ? 'xl' : l >= 6 ? 'l' : 's'); c.textContent = x; if (W(c) <= room) n += 1; if (W(c) <= room + 2 * (w - wt)) nt += 1; } c.remove();
        return { wt: Math.round(wt * 10) / 10, nt, w: Math.round(w * 10) / 10, room: Math.round(room), n, lab: btn.classList.contains('tight') ? '좁은 글' : btn.classList.contains('labelled') ? '글' : '아이콘', clock: q('[data-play-clock]')?.innerText.trim() }; })())`);
      rows.push([zn, m.w, m.room, `${Math.round((m.n / words.length) * 1000) / 10}%`, m.wt, `${Math.round((m.nt / words.length) * 1000) / 10}%`, m.lab, m.clock]);
    }
  } finally { await r.close(); }
  writeTable(tdir(ROOT), `${TAG()}-tier.md`, rows.map((x) => `| ${x.join(' | ')} |`));
  record('R170 PC 글 단추', true, '표');
}

async function guestFlow(ctx) {
  const { ROOT, record, BASE } = ctx;
  const out = [];
  await pool(['pc', 'm360s'], async (env) => {
    let r, G;
    try {
      r = await rig(ctx, { kind: 'draw', n: 2, engine: 'chromium', env: 'pc', tag: `g${env.slice(-1)}`, chat: 1 });
      G = await openPage('chromium', env, `r170-g-${env}`, { base: BASE });
      await G.ctx.request.post(`${BASE}/api/auth/guest`);
      await G.goto(`${BASE}/r/${r.room.code}`);
      if (!(await G.waitFor("document.querySelector('.stage') !== null", 12000))) throw new Error('손님 입장');
      const id = await G.evaluate("fetch('/api/auth/me').then((r) => r.json()).then((j) => j?.account?.accountId ?? null)");
      if (!(await goScene(ctx, { ...r, P: G, hId: id }, 'drawer'))) throw new Error('손님이 그리는 사람 못 됨');
      await sleep(2200);
      const a = await J(G, HEAD_JS);
      await shot(G, sdir(ROOT), `${env}-guest-1of1`);
      await clickBtn(G);
      const ok = await waitLeft(G, 0);
      await sleep(500);
      await clickBtn(G); await sleep(150);
      const b = await J(G, HEAD_JS), n = await J(G, NOTE_JS);
      await shot(G, sdir(ROOT), `${env}-guest-0of1`);
      out.push([env, /1\/1/.test(a.txt) && /무료/.test(a.txt) && ok && /0\/1/.test(b.txt) && /한 번만/.test(n?.t ?? '') && n.l >= 0 && n.r >= 0, JSON.stringify([a.txt, b.txt, n])]);
    } catch (x) { out.push([env, false, String(x.message).slice(0, 200)]); } finally { await G?.close().catch(() => {}); await r?.close().catch(() => {}); }
  });
  for (const [env, ok, d] of out) record(`★★ R170 손님 1/1 → 0/1 · 알림 ${env}`, ok, d);
}

export async function r170Flow(ctx, partArg) {
  const parts = partArg.split(',');
  await Promise.all([parts.includes('state') && stateFlow(ctx), parts.includes('forms') && formsFlow(ctx), parts.includes('guest') && guestFlow(ctx), parts.includes('tier') && tierFlow(ctx)]);
}
void ENVS;
