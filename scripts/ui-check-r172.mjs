// =============================================================================
// ★★★ R172 — 제보 "내 답도 정답 같아요" 화면(`ui-check --r172=solo,room`)
//   solo = 혼자 하기 해설 [피드백] → 창: 낸 답 0 · 1 · 6(긴 답) → 보내기 → DB · 일시정지 · 글 치는 Enter 가 판을 넘기지 않음 · 끝 화면 틀린 문제 [피드백]
//   room = 같이 하기 해설(메뉴 → 최근 목록) · 결과 화면(이번 판 문제) · 로비(지난 판)에서 지난 문제를 골라도 그 문제에 낸 답이 붙나
//   창마다 크기(PC 일곱) × 테마 셋: 화면 스크롤 0 · 창이 화면 안 · 창 안 스크롤 0 · 글 넘침 · 단추 글 가운데(BTN_JS)
//   표 tmp/r172/<R172_SUF>-*.md · 사진 docs/design/r172/ · R172_ENVS · R172_ENGINE
// =============================================================================
import path from 'node:path';
import { rig, goScene } from './ui-check-r143.mjs';
import { THEME_JS } from './ui-check-r157.mjs';
import { openPage, signUpApi, kbUp, kbDown, shot, writeTable } from './ui-check-pw.mjs';
import { BTN_JS } from './ui-check-btn-lib.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ENGINE = process.env.R172_ENGINE ?? 'chromium';
const SUF = process.env.R172_SUF ?? 'x';
const THEMES = ['pastel', 'night', 'office'];
const PCS = [['1280', 1280, 720], ['1536', 1536, 864], ['q150', 1707, 960], ['fhd', 1920, 1080], ['q125', 2048, 1152], ['qhd', 2560, 1440], ['uhd', 3840, 2160]];
const LONG = '정답인 줄 알고 끝까지 길게 적어 본 답이라 마흔 글자에 가까운 긴 글';
const listOr = (k, d) => (process.env[k] ? process.env[k].split(',') : d);

const WIN_JS = `JSON.stringify((() => {
  const m = document.querySelector('.qreport-modal'); if (!m) return { none: true };
  const vv = window.visualViewport, vb = vv.offsetTop + vv.height, R = (e) => e.getBoundingClientRect(), r = R(m), se = document.scrollingElement;
  const send = R(m.querySelector('.report-actions button.primary'));
  const kids = [...m.querySelectorAll('.fb-chip, .my-answers, .my-answers-input, .my-answers-t, .report-text, .report-actions button')].filter((e) => e.getClientRects().length);
  const chips = [...m.querySelectorAll('[data-my-answer]')], inp = m.querySelector('.my-answers-input'), box = m.querySelector('.my-answers');
  const sib = [...m.children].filter((e) => e.getClientRects().length).map(R), gaps = sib.slice(1).map((b, i) => Math.round((b.top - sib[i].bottom) * 10) / 10);
  return { w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), room: Math.round(vb - r.bottom), sv: Math.max(0, se.scrollHeight - innerHeight), sh: Math.max(0, se.scrollWidth - innerWidth),
    inScroll: Math.max(0, m.scrollHeight - m.clientHeight), inX: Math.max(0, m.scrollWidth - m.clientWidth),
    out: kids.filter((e) => { const b = R(e); return b.left < r.left - 0.5 || b.right > r.right + 0.5; }).length, sendIn: send.bottom <= vb + 1,
    n: chips.length, state: box?.dataset.myAnswers ?? '-', cut: chips.filter((e) => { const s = e.querySelector('span'); return s.scrollWidth > s.clientWidth + 1; }).length,
    boxAlign: box ? Math.abs(R(box).left - R(m.querySelector('.report-text')).left) <= 1 && Math.abs(R(box).right - R(m.querySelector('.report-text')).right) <= 1 : true,
    pad: box && inp ? [Math.round(R(inp).left - R(box).left), Math.round(R(box).right - R(inp).right)] : null, gaps, reasons: m.querySelectorAll('[data-reason]').length, sendOn: !m.querySelector('.report-actions button.primary').disabled };
})())`;
const J = async (P, js) => JSON.parse(await P.evaluate(js));
const click = (P, sel) => P.evaluate(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.click(); return true; })()`);
const last = (ctx, id) => ctx.withPg(async (c) => (await c.query('SELECT reasons, screen, game_id::text g, question_id::text q, submitted_answers s FROM app_reports WHERE account_id = $1 ORDER BY id DESC LIMIT 1', [id])).rows[0]);

function recorder() {
  const rows = [['환경', '크기', '상태', '테마', '창 w×h', '위 · 아래 남음', '화면 스크롤', '창 안 스크롤', '밖', '답 칩', '… 칩', '칸 안 여백', '사이', '걸린 단추', '판정']], ev = [];
  const c = { cells: 0, bad: 0 };
  const e = (env, name, ok, d = '') => { c.cells += 1; if (!ok) c.bad += 1; ev.push([env, name, ok ? 'OK' : '★', typeof d === 'string' ? d : JSON.stringify(d)]); if (!ok) console.log(`  ★ ${env} ${name} ${typeof d === 'string' ? d : JSON.stringify(d)}`); };
  return { rows, ev, c, e };
}
async function sweep(ctx, P, rec, env, st, photo = true) {
  const pc = P.env.form === 'pc';
  for (const [zn, w, h] of pc ? PCS : [[env, null, null]]) {
    if (w) { await P.pw.setViewportSize({ width: w, height: h }); await sleep(250); }
    for (const th of THEMES) {
      await P.evaluate(THEME_JS(th)); await sleep(150);
      const m = await J(P, WIN_JS), b = await J(P, BTN_JS);
      const bb = (b.items ?? []).filter((x) => x.bad && /fb-chip|primary|ghost|qreport/.test(x.b));
      const ok = !m.none && !m.sv && !m.sh && !m.inScroll && !m.inX && !m.out && m.sendIn && m.top >= 0 && m.room >= 0 && m.boxAlign && (!m.pad || Math.abs(m.pad[0] - m.pad[1]) <= 1) && !bb.length;
      rec.c.cells += 1; if (!ok) { rec.c.bad += 1; console.log(`  ★ ${env}/${zn} ${st} ${th} ${JSON.stringify(m)} ${JSON.stringify(bb.slice(0, 3))}`); }
      rec.rows.push([env, zn, st, th, `${m.w}×${m.h}`, `${m.top} · ${m.room}`, `${m.sv}/${m.sh}`, m.inScroll, m.out, m.n, m.cut, m.pad?.join('/') ?? '-', m.gaps?.join(' '), bb.map((x) => x.b).join(' '), ok ? 'OK' : '★']);
      if (photo && (th === 'pastel' ? !pc || ['1280', 'qhd'].includes(zn) : ['1280', 'm360s'].includes(zn))) await shot(P, path.join(ctx.ROOT, 'docs', 'design', 'r172'), `${st}-${zn}${ENGINE === 'webkit' ? '-safari' : ''}${th === 'pastel' ? '' : `-${th}`}`);
    }
  }
  await P.evaluate(THEME_JS('pastel'));
  if (pc) { await P.pw.setViewportSize({ width: 1280, height: 720 }); await sleep(200); }
}

async function soloOne(ctx, env, rec) {
  const { BASE, ROOT } = ctx;
  const e = (...a) => rec.e(env, ...a);
  let P;
  try {
    P = await openPage(ENGINE, env, `r172-${env}`, { base: BASE });
    const login = `${ctx.ACCOUNT_PREFIX}_r2${env.replace(/\W/g, '')}${Date.now().toString(36).slice(-4)}`.toLowerCase().slice(0, 20);
    await signUpApi(P, BASE, login, `이${env.replace(/\W/g, '')}${Date.now().toString(36).slice(-4)}`.slice(0, 10));
    const acc = await P.ctx.request.get(`${BASE}/api/auth/me`).then((r) => r.json()).then((j) => j.account.accountId);
    const ids = await ctx.withPg(async (c) => (await c.query(`SELECT id::text FROM questions WHERE status = 'approved' AND is_active AND question_type = 'short_answer' AND explanation IS NOT NULL ORDER BY char_length(explanation) DESC, id LIMIT 3`)).rows.map((r) => r.id));
    await fetch(`${BASE}/debug/solo-next`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ accountId: acc, ids }) });
    await P.goto(`${BASE}/`);
    await P.waitFor("document.querySelector('[data-gb-solo]') !== null", 12000);
    await sleep(500);
    await P.evaluate("document.querySelectorAll('.toast, .grant-toast').forEach((t) => t.remove())");
    await click(P, '[data-gb-solo]');
    await P.waitFor("document.querySelector('[data-solo-start]') !== null", 8000);
    await click(P, '[data-solo-start]');
    const answers = [[], ['나이키 조던'], ['하나', '둘째 답', LONG, `${LONG}`.replace('정답', '또답'), '다섯 번째로 낸 답', '여섯']];
    for (let i = 0; i < 3; i += 1) {
      if (!(await P.waitFor(`document.querySelector('[data-solo-q]')?.dataset.soloPhase === 'question' && document.querySelector('[data-solo-q]').dataset.soloQ === '${i + 1}'`, 25000))) throw new Error(`문제 ${i + 1} 안 나옴`);
      await sleep(400); // 문제가 뜬 그 순간(0초)에 치면 사파리 엔진에서 입력칸이 새 문제로 비워지며 글이 없어진다 — 사람 손으로는 못 하는 빠르기
      for (const t of answers[i]) {
        await P.pw.fill('[data-solo-input]', t);
        await P.pw.press('[data-solo-input]', 'Enter');
        await sleep(120);
      }
      await click(P, '[data-solo-giveup]'); await sleep(150); await click(P, '[data-solo-giveup]');
      if (!(await P.waitFor("document.querySelector('[data-solo-reveal]') !== null && document.querySelector('.solo-q .q-head .qreport-btn:not([disabled])') !== null", 6000))) throw new Error('해설 · 피드백 단추 못 만남');
      if (i < 2) { await click(P, '[data-solo-pause]'); await P.waitFor("!!document.querySelector('[data-solo-resume]')", 4000); }
      if (i === 0) {
        // 해설 카드: 단추가 붙어도 머리 줄 높이 · 스크롤 그대로
        for (const [zn, w, h] of P.env.form === 'pc' ? PCS : [[env, null, null]]) {
          if (w) { await P.pw.setViewportSize({ width: w, height: h }); await sleep(250); }
          const m = await J(P, `JSON.stringify((() => { const R = (x) => x.getBoundingClientRect(), hd = document.querySelector('.solo-q .q-head'), b = hd.querySelector('.qreport-btn'), H = R(hd), B = R(b), se = document.scrollingElement;
            const h1 = H.height; b.style.display = 'none'; const h0 = R(hd).height; b.style.display = ''; const kids = [...hd.children].filter((x) => x !== b).map(R);
            return { grow: Math.round((h1 - h0) * 10) / 10, right: Math.round((H.right - B.right) * 10) / 10, mid: Math.round(((B.top + B.bottom) / 2 - (H.top + H.bottom) / 2) * 10) / 10, hit: kids.some((k) => k.right > B.left + 0.5), w: Math.round(B.width), h: Math.round(B.height), sv: Math.max(0, se.scrollHeight - innerHeight), sh: Math.max(0, se.scrollWidth - innerWidth) }; })())`);
          e(`해설 머리 줄 ${zn}`, m.grow <= 1 && Math.abs(m.right) <= 1 && Math.abs(m.mid) <= 1 && !m.hit && !m.sv && !m.sh, m);
          if (['1280', 'qhd', 'm360s', 'm390', 'ipadmini-p'].includes(zn)) await shot(P, path.join(ROOT, 'docs', 'design', 'r172'), `solo-explain-${zn}${ENGINE === 'webkit' ? '-safari' : ''}`);
        }
        if (P.env.form === 'pc') { await P.pw.setViewportSize({ width: 1280, height: 720 }); await sleep(200); }
      }
      await click(P, '.solo-q .q-head .qreport-btn');
      if (!(await P.waitFor("document.querySelector('.qreport-modal') !== null", 3000))) throw new Error('제보 창 안 열림');
      if (i === 0) {
        const m0 = await J(P, WIN_JS);
        e('사유 여덟 · 아무것도 안 고르면 못 보냄', m0.reasons === 8 && !m0.sendOn, m0.reasons);
      }
      const asked = await P.evaluate("document.querySelector('.solo-q .q-head .qreport-btn').dataset.qreport");
      await sleep(750); // 휴대폰 창은 아래에서 올라온다
      await click(P, '[data-reason="my_answer"]');
      await P.waitFor("document.querySelector('[data-my-answers]')?.dataset.myAnswers !== 'wait'", 4000);
      const m = await J(P, WIN_JS);
      e(`낸 답 ${answers[i].length}개가 그대로 뜸 · 고르기 전에는 못 보냄`, m.n === answers[i].length && !m.sendOn, { n: m.n, state: m.state, 서버가받은틀린답: await ctx.withPg(async (c) => (await c.query('SELECT sa.wrong_count w, sa.wrong_texts t FROM solo_answers sa JOIN solo_runs r ON r.id = sa.run_id WHERE r.account_id = $1 ORDER BY sa.n DESC LIMIT 1', [acc])).rows[0]) });
      await sweep(ctx, P, rec, env, `solo-${answers[i].length}`);
      if (P.env.form !== 'pc') {
        await kbUp(P, '[data-my-answer-typed]'); await sleep(350);
        const k = await J(P, WIN_JS);
        e(`키보드 — [보내기]가 보이고 화면 스크롤 0(${answers[i].length}개)`, k.sendIn && !k.sv && !k.sh, { sendIn: k.sendIn, inScroll: k.inScroll, h: k.h });
        if (env === 'm360s' && i !== 1) await shot(P, path.join(ROOT, 'docs', 'design', 'r172'), `solo-${answers[i].length}-kb-${env}`);
        await kbDown(P); await sleep(250);
      }
      if (i === 0) {
        await P.pw.fill('[data-my-answer-typed]', '직접 적은 답');
        await P.pw.press('[data-my-answer-typed]', 'Enter'); await sleep(300);
        e('글칸의 Enter — 창 그대로 · 판도 안 넘어감', await P.evaluate("document.querySelector('.qreport-modal') !== null && document.querySelector('[data-solo-resume]') !== null"));
      } else {
        await click(P, '[data-my-answer]'); // 새것
        if (i === 2) await P.evaluate("[...document.querySelectorAll('[data-my-answer]')].at(-1).click()");
      }
      await sleep(120);
      e('고르면 보낼 수 있음', (await J(P, WIN_JS)).sendOn);
      if (env === 'm360s' || env === 'pc') await shot(P, path.join(ROOT, 'docs', 'design', 'r172'), `solo-${answers[i].length}-picked-${env}`);
      await click(P, '.qreport-modal .report-actions button.primary');
      await P.waitFor("document.querySelector('.qreport-modal') === null", 5000);
      const row = await last(ctx, acc);
      const want = [[{ t: '직접 적은 답', sent: false }], [{ t: '나이키 조던', sent: true }], [{ t: '여섯', sent: true }, { t: '하나', sent: true }]][i];
      e(`저장 = 고른 답만(${answers[i].length}개 가운데)`, JSON.stringify(row?.s) === JSON.stringify(want) && row.q === asked && row.g === null && row.screen === 'solo:play' && row.reasons.join() === 'my_answer', row);
      if (i < 2) await click(P, '[data-solo-resume]');
    }
    // 끝 화면 — 틀린 문제마다 [피드백]
    if (!(await P.waitFor("document.querySelector('[data-solo-wrongs]') !== null", 25000))) throw new Error('끝 화면 못 만남');
    await sleep(2500);
    await P.evaluate("document.querySelector('[data-solo-promo]')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))"); await sleep(300);
    for (const [zn, w, h] of P.env.form === 'pc' ? PCS : [[env, null, null]]) {
      if (w) { await P.pw.setViewportSize({ width: w, height: h }); await sleep(250); }
      const m = await J(P, `JSON.stringify((() => { const R = (x) => x.getBoundingClientRect(), se = document.scrollingElement; const l = [...document.querySelectorAll('.solo-wq')].map((q) => { const b = q.querySelector('.qreport-btn'), a = q.querySelector('.solo-wq-ans b'); return b ? { r: Math.round((R(q).right - R(b).right) * 10) / 10, mid: Math.round(((R(b).top + R(b).bottom) - (R(a).top + R(a).bottom)) / 2 * 10) / 10 } : null; }); return { l, sv: Math.max(0, se.scrollHeight - innerHeight), sh: Math.max(0, se.scrollWidth - innerWidth) }; })())`);
      e(`끝 화면 ${zn} — 틀린 문제 셋마다 단추 · 오른쪽 끝 한 줄`, m.l.length === 3 && m.l.every((x) => x && Math.abs(x.r) <= 1 && Math.abs(x.mid) <= 1.5) && !m.sv && !m.sh, m);
      if (['1280', 'm360s', 'm390', 'ipadmini-p'].includes(zn)) await shot(P, path.join(ROOT, 'docs', 'design', 'r172'), `solo-end-${zn}`);
    }
    if (P.env.form === 'pc') { await P.pw.setViewportSize({ width: 1280, height: 720 }); await sleep(200); }
    await click(P, '[data-wq="3"] .qreport-btn');
    await P.waitFor("document.querySelector('.qreport-modal') !== null", 3000);
    await click(P, '[data-reason="my_answer"]');
    await P.waitFor("document.querySelector('[data-my-answers]')?.dataset.myAnswers === '6'", 4000);
    e('끝 화면에서 고른 지난 문제에도 그 문제에 낸 답', (await J(P, WIN_JS)).n === 6);
    if (P.pageErrors?.length) e('화면 오류 없음', false, P.pageErrors[0]);
  } catch (x) { rec.e(env, '오류', false, String(x.message).slice(0, 200)); } finally { await P?.close().catch(() => {}); }
}

let roomN = 0;
async function roomOne(ctx, env, rec) {
  const e = (...a) => rec.e(`${env} 같이`, ...a);
  let r;
  try {
    r = await rig(ctx, { kind: 'quiz', n: 3, engine: ENGINE, env, tag: `q${(roomN += 1)}`, chat: 0 });
    const { P, M, hId, bots } = r;
    if (!(await goScene(ctx, r, 'quiz'))) throw new Error('문제 못 만남');
    const qids = [];
    let seen = null;
    const say = async (t) => { await P.pw.fill('[data-chat-input]', t); await P.pw.press('[data-chat-input]', 'Enter'); await sleep(200); };
    for (let i = 1; i <= 2; i += 1) {
      for (let k = 0; k < 250 && (M.epoch ?? null) === seen; k += 1) await sleep(100); // 다음 문제가 정말 나올 때까지
      seen = M.epoch;
      await P.waitFor(`document.querySelector('.question-card .q-text') !== null && document.querySelector('.room')?.dataset.state !== 'x' && !document.querySelector('.reveal-card')`, 20000);
      await sleep(500);
      for (const t of i === 1 ? ['첫 문제 틀린 답', 'ㅋㅋㅋ', '첫 문제 둘째'] : ['둘째 문제 답']) await say(t);
      bots.at(-1).emit('chat.send', { text: '남이 낸 답', epoch: bots.at(-1).epoch ?? null });
      await sleep(200);
      const ep = await new Promise((res) => { M.once('question.resolved', (p) => res(p)); M.emit('host.forceSkip', { epoch: M.epoch ?? null }); setTimeout(() => res(null), 6000); });
      if (!ep) throw new Error('방장 넘기기 안 됨');
      qids.push(String(ep.questionId));
      if (i === 1) {
        await sleep(900);
        // 해설 화면에서 메뉴 → 최근 목록
        await P.pw.keyboard.press('Alt+KeyB'); await sleep(500);
        await click(P, '[data-report-pick="recent"]');
        await P.waitFor(`document.querySelector('[data-recent="${qids[0]}"]') !== null`, 4000);
        await click(P, `[data-recent="${qids[0]}"]`);
        await P.waitFor("document.querySelector('.qreport-modal') !== null", 3000);
        await sleep(750);
        await click(P, '[data-reason="my_answer"]');
        await P.waitFor("document.querySelector('[data-my-answers]')?.dataset.myAnswers === '2'", 4000);
        const l = await J(P, "JSON.stringify([...document.querySelectorAll('[data-my-answer]')].map((x) => x.dataset.myAnswer))");
        e('해설 화면(메뉴 → 최근 목록) = 내 답 둘 · 잡담 · 남의 답 없음', l.join('|') === '첫 문제 둘째|첫 문제 틀린 답', l);
        await sweep(ctx, P, rec, env, 'room-2', env !== 'pc' || true);
        await click(P, '[data-my-answer="첫 문제 틀린 답"]');
        await sleep(100);
        await click(P, '.qreport-modal .report-actions button.primary');
        await P.waitFor("document.querySelector('.qreport-modal') === null", 5000);
        const row = await last(ctx, hId);
        e('저장 = 고른 답 · 그 판', JSON.stringify(row?.s) === JSON.stringify([{ t: '첫 문제 틀린 답', sent: true }]) && row.q === qids[0] && !!row.g, row);
      }
      if (i === 1) await P.waitFor("!document.querySelector('.reveal-card') && document.querySelector('.question-card .q-text') !== null", 25000);
    }
    // 결과 화면까지 — 남은 문제를 방장이 넘긴다
    const done = new Promise((res) => M.once('game.result', () => res(true)));
    let over = false; void done.then(() => (over = true));
    for (let i = 0; i < 60 && !over; i += 1) { M.emit('host.forceSkip', { epoch: M.epoch ?? null }); await sleep(700); }
    if (!over) throw new Error('결과 화면 못 감');
    await P.waitFor("document.querySelector('.fb-result-head') !== null", 20000);
    await sleep(600);
    if (await P.evaluate("document.querySelector('.fb-result-head')?.getAttribute('aria-expanded') !== 'true'")) await click(P, '.fb-result-head');
    await P.waitFor(`document.querySelector('[data-qreport="${qids[1]}"]') !== null`, 5000);
    await click(P, `[data-qreport="${qids[1]}"]`);
    await click(P, '[data-reason="my_answer"]').catch(() => {});
    await P.waitFor("document.querySelector('[data-reason=\"my_answer\"]') !== null", 3000);
    if (!(await P.evaluate("document.querySelector('[data-my-answers]') !== null"))) await click(P, '[data-reason="my_answer"]');
    await P.waitFor("document.querySelector('[data-my-answers]')?.dataset.myAnswers === '1'", 4000);
    e('결과 화면(이번 판 문제) = 그 문제에 낸 답 하나', (await P.evaluate("document.querySelector('[data-my-answer]')?.dataset.myAnswer")) === '둘째 문제 답');
    if (P.pageErrors?.length) e('화면 오류 없음', false, P.pageErrors[0]);
  } catch (x) { e('오류', false, String(x.message).slice(0, 200)); } finally { await r?.close().catch(() => {}); }
}

export async function r172Flow(ctx, part) {
  const parts = part.split(',');
  const rec = recorder();
  const jobs = [];
  if (parts.includes('solo')) for (const env of listOr('R172_ENVS', ['pc', 'm360s', 'm390', 'fold-c', 'ipadmini-p', 'ipadmini-l'])) jobs.push(() => soloOne(ctx, env, rec));
  if (parts.includes('room')) for (const env of listOr('R172_ROOM_ENVS', ['pc', 'm360s', 'ipadmini-p'])) jobs.push(() => roomOne(ctx, env, rec));
  await Promise.all(jobs.map(async (j, i) => { await sleep(i * 300); await Promise.race([j(), new Promise((_, no) => setTimeout(() => no(new Error('4분 넘음')), 240_000).unref())]).catch((x) => rec.e(`일 ${i}`, '끝나지 않음', false, x.message)); }));
  writeTable(path.join(ctx.ROOT, 'tmp', 'r172'), `ui-${SUF}.md`, [`잰 칸 ${rec.c.cells} · 걸림 ${rec.c.bad}`, '', ...rec.rows.map((x) => `| ${x.join(' | ')} |`), '', ...rec.ev.map((x) => `| ${x.join(' | ')} |`)]);
  ctx.record(`★★★ R172 제보 낸 답 ${rec.c.cells}칸`, rec.c.bad === 0, `걸림 ${rec.c.bad}`);
}
