// =============================================================================
// ★★★ R174 — 도중에 들어온 사람의 "구경 중" 알림 · 남는 딱지(`ui-check --r174=mg,liar`)
//   mg   = 미니게임 20종(미니게임만 판 · 게임마다 사람이 새로 들어옴): 알림 글 · 자리 · 저절로 사라짐 · 딱지 · 낼 수 없는 것을 누르면 다시 뜸 · 입력이 서버에 안 들어감 · 끝까지 남음
//   quiz = 퀴즈 사이 미니게임 하나("다음 문제부터")
//   liar = 두 판(첫 판 = "다음 판부터" · 마지막 판 = "다음 게임부터") × 단계마다
//   표 tmp/r174/<R174_SUF>-*.md · 사진 docs/design/r174/ · R174_ENVS · R174_ENGINE
// =============================================================================
import path from 'node:path';
import { rig } from './ui-check-r143.mjs';
import { THEME_JS } from './ui-check-r157.mjs';
import { shot, writeTable, kbUp, kbDown } from './ui-check-pw.mjs';
import { BTN_JS } from './ui-check-btn-lib.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ENGINE = process.env.R174_ENGINE ?? 'chromium';
const SUF = process.env.R174_SUF ?? 'x';
const listOr = (k, d) => (process.env[k] ? process.env[k].split(',') : d);
const PCS = [['1280', 1280, 720], ['1536', 1536, 864], ['q150', 1707, 960], ['fhd', 1920, 1080], ['q125', 2048, 1152], ['qhd', 2560, 1440], ['uhd', 3840, 2160]];
const DEF_ENVS = ['pc', 'm360s', 'm390', 'fold-c', 'ipadmini-p'];
const J = async (P, js) => JSON.parse(await P.evaluate(js));
const CUE = "document.querySelector('[data-spectate-cue]')";

// 알림: 글 · 한 줄 · 잘림 · 판 안 · 화면 안 · 가운데 · 맨 위에 보임
const CUE_JS = `JSON.stringify((() => { const c = ${CUE}; if (!c) return { none: true }; const r = c.getBoundingClientRect(), k = c.closest('.card').getBoundingClientRect(), se = document.scrollingElement;
  const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return { t: c.innerText.trim(), cut: c.scrollWidth > c.clientWidth + 1, in: r.left >= k.left - 0.5 && r.right <= k.right + 0.5 && r.top >= k.top - 0.5 && r.bottom <= k.bottom + 0.5 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, off: Math.round((r.left + r.right - k.left - k.right) / 2), top: t === c, n: document.querySelectorAll('.liar-cue').length, sv: Math.max(0, se.scrollHeight - innerHeight), sh: Math.max(0, se.scrollWidth - innerWidth) }; })())`;
// 머리 줄 딱지: 글 · 넘침 · 형제와 겹침 · 게임 이름 잘림 · 딱지 때문에 머리 줄이 커졌나
const BADGE_JS = `JSON.stringify((() => { const b = document.querySelector('[data-spectate-badge]'); if (!b) return { none: true }; const h = b.closest('.mg-head'), R = (e) => e.getBoundingClientRect(), H = R(h), B = R(b), se = document.scrollingElement;
  const kids = [...h.children].filter((e) => e.getClientRects().length && !e.classList.contains('mg-spacer')), hit = [];
  kids.forEach((a, i) => { const x = R(a); if (x.left < H.left - 0.5 || x.right > H.right + 0.5) hit.push('밖:' + a.className); kids.slice(i + 1).forEach((c) => { const y = R(c); if (Math.min(x.right, y.right) - Math.max(x.left, y.left) > 0.5) hit.push(a.className + '×' + c.className); }); });
  const nm = h.querySelector('.mg-name'), cut = nm.scrollWidth > nm.clientWidth + 1, h1 = H.height; b.style.display = 'none'; const h0 = R(h).height, cut0 = nm.scrollWidth > nm.clientWidth + 1; b.style.display = '';
  return { t: b.innerText.trim().replace(/\\s+/g, ' '), w: Math.round(B.width), h: Math.round(B.height), mid: Math.round(((B.top + B.bottom) / 2 - (H.top + H.bottom) / 2) * 10) / 10, grow: Math.round((h1 - h0) * 10) / 10, hit, cut, cut0, need: nm.scrollWidth - nm.clientWidth, name: nm.innerText, sv: Math.max(0, se.scrollHeight - innerHeight), sh: Math.max(0, se.scrollWidth - innerWidth) }; })())`;
const LINE_JS = `JSON.stringify((() => { const l = [...document.querySelectorAll('[data-spectate-line]')].filter((e) => e.getClientRects().length); if (!l.length) return { none: true }; const e = l[0], p = e.closest('.liar-now') ?? e, r = e.getBoundingClientRect(), k = e.closest('.card').getBoundingClientRect(), se = document.scrollingElement;
  return { t: e.innerText.trim(), n: l.length, cut: p.scrollWidth > p.clientWidth + 1, band: Math.round(e.closest('.liar-band')?.getBoundingClientRect().height ?? 0), in: r.left >= k.left - 0.5 && r.right <= k.right + 0.5 && r.top >= k.top - 0.5 && r.bottom <= k.bottom + 0.5, where: p.className, sv: Math.max(0, se.scrollHeight - innerHeight), sh: Math.max(0, se.scrollWidth - innerWidth) }; })())`;

/** 닉네임 한도(10칸) 안에 들게 환경은 한 글자로 */
const ENV_NO = (env) => Math.max(0, listOr('R174_ENVS', DEF_ENVS).indexOf(env));
function recorder(env) {
  const ev = [], c = { cells: 0, bad: 0 };
  const e = (name, ok, d = '') => { c.cells += 1; if (!ok) c.bad += 1; const t = typeof d === 'string' ? d : JSON.stringify(d); ev.push([env, name, ok ? 'OK' : '★', t]); if (!ok) console.log(`  ★ ${ENGINE}/${env} ${name} ${t}`); return ok; };
  return { ev, c, e };
}
const cueOk = (m, t) => !m.none && m.t === t && !m.cut && m.in && Math.abs(m.off) <= 1 && m.top && m.n === 1 && !m.sv && !m.sh;
const waitCue = (P, on, ms = 4000) => P.waitFor(`(${CUE} !== null) === ${on}`, ms);
const pic = (ctx, P, n) => shot(P, path.join(ctx.ROOT, 'docs', 'design', 'r174'), `${n}${ENGINE === 'webkit' ? '-safari' : ''}`);
const sizesOf = (P, env) => (P.env.form === 'pc' ? PCS : [[env, null, null]]);
async function each(P, env, fn) {
  for (const [zn, w, h] of sizesOf(P, env)) { if (w) { await P.pw.setViewportSize({ width: w, height: h }); await sleep(250); } await fn(zn); }
  if (P.env.form === 'pc') { await P.pw.setViewportSize({ width: 1280, height: 720 }); await sleep(200); }
}
const press = async (P, x, y) => { if (P.env.touch) await P.pw.touchscreen.tap(x, y); else await P.pw.mouse.click(x, y); };

/** 사람을 내보냈다가 다시 들인다(= 도중 입장) */
async function rejoin(ctx, r, sel) {
  await r.P.goto(`${ctx.BASE}/r/${r.room.code}`);
  if (!(await r.P.waitFor(`document.querySelector('${sel}') !== null`, 12000))) throw new Error(`도중 입장 뒤 ${sel} 없음 · ${(await r.P.text()).slice(0, 160)}`);
}
const kick = async (r) => { r.M.emit('host.kick', { accountId: r.hId, ban: false }); await sleep(400); };

async function mgFlow(ctx, env, rec, quiz) {
  const { e } = rec;
  const r = await rig(ctx, { kind: 'quiz', n: 4, engine: ENGINE, env, tag: `s${ENV_NO(env)}`, chat: 2 });
  const { M, P } = r;
  const table = [];
  try {
    let mg = null;
    M.on('minigame.state', (p) => (mg = p.minigame));
    M.on('minigame.ended', () => (mg = null));
    M.on('error', (x) => console.log(`  [${env}] 방장 오류 ${JSON.stringify(x).slice(0, 200)}`));
    const until = async (f, ms = 12000) => { const end = Date.now() + ms; while (!f()) { if (Date.now() > end) throw new Error(`기다림 끝 ${mg?.key} ${mg?.phase}`); await sleep(40); } };
    await kick(r);
    const keys = listOr('R174_KEYS', ['ox', 'order', 'many', 'unique', 'cake', 'balance', 'reaction', 'typing', 'circle', 'angle', 'price', 'photo', 'estimate', 'photoyear', 'which', 'minority', 'oddone', 'gauge', 'blackjack', 'tap']);
    const total = quiz ? 1 : keys.length;
    M.emit('lobby.updateSettings', quiz ? { mode: 'quiz', minigameOnly: false, minigames: true, questionCount: 10, minigameKeys: [process.env.R174_QKEY ?? 'tap'] } : { questionCount: 5, minigameOnly: true, minigameRounds: total, minigameKeys: keys });
    await sleep(400);
    M.emit('game.start', {});
    if (quiz) { const iv = setInterval(() => { if (M.epoch !== M.skipped) M.emit('host.forceSkip', { epoch: (M.skipped = M.epoch) }); }, 100); try { await until(() => mg, 90000); } finally { clearInterval(iv); } }
    for (let i = 1; i <= total; i += 1) {
      await until(() => mg && (quiz || mg.series.index === i));
      const key = mg.key, token = mg.token;
      const want = quiz ? '구경 중! 다음 문제부터 함께해요' : i < total ? '구경 중! 다음 미니게임부터 함께해요' : '구경 중! 다음 게임부터 함께해요';
      const row = [env, key, want.slice(6)];
      await rejoin(ctx, r, '.mg-card');
      if (P.env.form !== 'pc') await P.evaluate("document.querySelectorAll('.toast').forEach((t) => (t.style.visibility = 'hidden'))");
      const c0 = (await waitCue(P, true)) ? await J(P, CUE_JS) : { none: true };
      row.push(e(`${key} 들어오자 알림`, cueOk(c0, want), c0) ? '뜸' : '★');
      if (i <= 2 || i === total) await pic(ctx, P, `${quiz ? 'quiz' : 'mg'}-${i === total && !quiz ? 'last' : key}-cue-${env}`);
      row.push(e(`${key} 저절로 사라짐`, await waitCue(P, false, 4500)) ? '사라짐' : '★');
      // 판 진행까지
      while (mg.phase !== 'play') { const was = mg.phase; M.emit('minigame.testStep', {}); await until(() => mg.phase !== was); }
      await sleep(500);
      await each(P, env, async (zn) => {
        for (const th of i === 1 ? ['pastel', 'night', 'office'] : ['pastel']) {
          if (i === 1) { await P.evaluate(THEME_JS(th)); await sleep(150); }
          const b = await J(P, BADGE_JS), bt = ((await J(P, BTN_JS)).items ?? []).filter((x) => x.bad && /mg-spect/.test(x.b));
          const t = P.env.form === 'pc' ? `구경 중 ${want.slice(6, -5)}` : '구경 중';
          e(`${key} 딱지 ${zn} ${th}`, !b.none && b.t === t && !b.hit.length && b.grow <= 0 && Math.abs(b.mid) <= 1 && (!b.cut || b.cut0) && !b.sv && !b.sh && !bt.length, { ...b, bt });
          if (b.cut) table.push(`${env}/${zn} ${key} 이름 … (딱지 없을 때도 ${b.cut0 ? '…' : '온전'})`);
        }
        if (i === 1) await P.evaluate(THEME_JS('pastel'));
      });
      if (i <= 2) await sleep(450);
      if (i <= 2) await pic(ctx, P, `${quiz ? 'quiz' : 'mg'}-${key}-play-${env}`);
      // 낼 수 없는 것을 누른다 — 판 안 조작 하나하나(없으면 판 가운데)
      const pts = await J(P, `JSON.stringify((() => { const card = document.querySelector('.mg-card'), hb = document.querySelector('.mg-head').getBoundingClientRect(); const vis = (r) => r.width > 4 && r.height > 4 && r.top >= hb.bottom - 1 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth;
        const el = [...card.querySelectorAll('button, input, canvas, svg')].filter((x) => !x.closest('.mg-head') && vis(x.getBoundingClientRect())); const pick = []; for (const s of ['button', 'input', 'canvas', 'svg']) { const x = el.find((y) => y.tagName.toLowerCase() === s); if (x) { const r = x.getBoundingClientRect(); pick.push([s + (x.disabled ? '(꺼짐)' : ''), r.left + r.width / 2, r.top + r.height / 2]); } }
        const k = card.getBoundingClientRect(); pick.push(['판', (k.left + k.right) / 2, (hb.bottom + Math.min(k.bottom, innerHeight)) / 2]); return pick; })())`);
      const got = [];
      for (const [what, x, y] of pts) {
        await press(P, x, y);
        const on = await waitCue(P, true, 1200);
        got.push(`${what}${on ? '○' : '★'}`);
        const m = on ? await J(P, CUE_JS) : { none: true };
        e(`${key} ${what} 누름 → 다시 알림`, cueOk(m, want), m);
        if (on) { const q = await J(P, `JSON.stringify((() => { const r = ${CUE}?.getBoundingClientRect(); return r ? [r.left + r.width / 2, r.top + r.height / 2] : null; })())`); if (q) await press(P, ...q); e(`${key} 알림을 누르면 닫힘`, await waitCue(P, false, 900)); }
      }
      if (P.env.form === 'pc') {
        await P.pw.evaluate('document.activeElement?.blur()');
        await P.pw.keyboard.press('Space');
        const on = await waitCue(P, true, 1200);
        got.push(`스페이스${on ? '○' : '★'}`); e(`${key} 스페이스 → 다시 알림`, on);
      }
      await P.evaluate("document.querySelector('[data-spectate-badge]').click()");
      e(`${key} 딱지 누름 → 알림`, await waitCue(P, true, 1200));
      row.push(got.join(' '));
      const mine = await ctx.withPg(async (c) => (await c.query('SELECT count(*)::int n FROM minigame_players p JOIN minigame_runs r ON r.id = p.run_id WHERE r.seed = $1 AND p.account_id = $2', [token, r.hId])).rows[0].n);
      row.push(e(`${key} 입력이 서버에 안 들어감 · 참가자 아님`, mg.submittedCount === 0 && mine === 0, { sub: mg.submittedCount, mine }) ? '막힘' : '★');
      // 결과 · 최종까지 딱지가 남나
      let kept = true;
      while (mg && mg.token === token && mg.phase !== 'outro') {
        const was = `${mg.phase}${mg.roundIndex}`; M.emit('minigame.testStep', {});
        await until(() => !mg || mg.token !== token || `${mg.phase}${mg.roundIndex}` !== was);
        await sleep(250);
        if (mg?.token === token) { const b = await J(P, BADGE_JS); const ok = !b.none && !b.hit.length && !b.sv && !b.sh; kept &&= ok; if (!ok) e(`${key} ${mg.phase} 딱지`, false, b); }
      }
      row.push(e(`${key} 끝까지 딱지`, kept) ? '남음' : '★');
      table.push(row.join(' | '));
      await kick(r);
      if (i < total) M.emit('minigame.testStep', {});
    }
  } finally { await r.close().catch(() => undefined); }
  return table;
}

async function liarFlow(ctx, env, rec) {
  const { e } = rec;
  const r = await rig(ctx, { kind: 'liar', n: 7, engine: ENGINE, env, tag: `l${ENV_NO(env)}`, chat: 2 });
  const { M, P, bots } = r;
  const seen = [];
  try {
    const V = () => M.lv;
    const until = async (f, ms = 15000) => { const end = Date.now() + ms; while (!f()) { if (Date.now() > end) throw new Error(`기다림 끝 ${V()?.round} ${V()?.phase}`); await sleep(40); } };
    const idOf = (b) => b.snap?.me?.accountId;
    const step = async () => { const w = `${V().round}${V().phase}${V().turn}${V().lap}`; M.emit('liar.testStep', {}); await until(() => `${V().round}${V().phase}${V().turn}${V().lap}` !== w); await sleep(300); };
    await kick(r);
    M.emit('lobby.updateSettings', { questionCount: 5, mode: 'liar', minigameRounds: 2, liarMode: 'basic', liarLaps: 1 });
    await sleep(400);
    M.emit('game.start', {});
    await until(() => V());
    for (const round of [1, 2]) {
      await until(() => V().round === round);
      const want = `구경 중! ${round === 1 ? '다음 판' : '다음 게임'}부터 함께해요`;
      if (round === 2) while (V().phase !== 'discuss') { if (V().phase === 'describe') { bots.find((b) => idOf(b) === V().turn)?.emit('chat.send', { text: '설명이에요', epoch: null }); await sleep(200); } await step(); } // 둘째 판은 토론 중에
      const line = async (nm) => {
        await each(P, env, async (zn) => {
          for (const th of nm === '투표' ? ['pastel', 'night', 'office'] : ['pastel']) {
            await P.evaluate(THEME_JS(th)); await sleep(120);
            const m = await J(P, LINE_JS);
            e(`라이어 ${round}판 ${nm} 남는 글 ${zn} ${th}`, !m.none && m.t === want && m.n === 1 && !m.cut && m.in && !m.sv && !m.sh, m);
            seen.push(`${env}/${zn} | ${round}판 ${nm} | ${m.t ?? '없음'} | ${m.where ?? ''}`);
          }
          await P.evaluate(THEME_JS('pastel'));
        });
        if (round === 1) await sleep(450);
        if (round === 1) await pic(ctx, P, `liar-${nm}-${env}`);
      };
      await rejoin(ctx, r, '.liar-card');
      const c0 = (await waitCue(P, true)) ? await J(P, CUE_JS) : { none: true };
      e(`라이어 ${round}판 들어오자 알림`, cueOk(c0, want), c0);
      // ★ R175 ⑤ — 알림이 떠 있는 동안 남는 글(같은 말)은 숨는다
      if (!c0.none) e(`라이어 ${round}판 알림 동안 같은 글 하나`, await P.evaluate("[...document.querySelectorAll('[data-spectate-line]')].every((x) => getComputedStyle(x).visibility === 'hidden')"));
      await pic(ctx, P, `liar-cue-${round}-${env}`);
      e(`라이어 ${round}판 저절로 사라짐`, await waitCue(P, false, 4500));
      if (V().phase === 'assign') { await line('배정'); await step(); e('단계가 바뀌어도 다시 안 뜸', !(await waitCue(P, true, 700))); }
      if (V().phase === 'describe') {
        await line('설명');
        if (P.env.form === 'phone') { await kbUp(P); await sleep(300); const m = await J(P, LINE_JS); e('라이어 설명 + 키보드 남는 글', !m.none && !m.cut && m.in, m); await pic(ctx, P, `liar-설명-kb-${env}`); await kbDown(P); }
      }
      if (V().phase !== 'discuss' || round === 1) M.emit('liar.hostVote', {}); else M.emit('liar.hostVote', {});
      await until(() => V().phase === 'vote'); await sleep(400);
      await line('투표');
      const at = await J(P, "JSON.stringify((() => { const r = document.querySelector('[data-liar-cell]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })())");
      await press(P, ...at);
      const on = await waitCue(P, true, 1200);
      e(`라이어 ${round}판 찍을 수 없는 칸 누름 → 다시 알림`, on && cueOk(await J(P, CUE_JS), want));
      await waitCue(P, false, 4000);
      const target = idOf(bots[1]);
      for (const b of bots) b.emit('liar.vote', { target: b === bots[1] ? idOf(M) : target });
      await until(() => V().phase === 'defense'); await sleep(400); await line('변론');
      await step(); await line('최종 투표');
      for (const b of bots) if (b !== bots[1]) b.emit('liar.final', { yes: true });
      await until(() => V().phase === 'verdict'); await sleep(400); await line('결과 알림');
      while (V().round === round && V().phase !== 'reveal') { await step(); if (V().phase === 'guess') await line('맞히기'); }
      await line('판 결과');
      await kick(r);
      if (round === 1) { M.emit('liar.testStep', {}); }
    }
  } finally { await r.close().catch(() => undefined); }
  return seen;
}

export async function r174Flow(ctx, partArg) {
  const envs = listOr('R174_ENVS', DEF_ENVS);
  for (const part of partArg.split(',')) {
    const rows = [], ev = [];
    let cells = 0, bad = 0;
    await Promise.all(envs.map(async (env, i) => {
      await sleep(i * 500);
      const rec = recorder(env);
      try { rows.push(...(part === 'liar' ? await liarFlow(ctx, env, rec) : await mgFlow(ctx, env, rec, part === 'quiz')).map((x) => [x])); } catch (err) { rec.e('흐름', false, String(err?.stack ?? err).slice(0, 400)); }
      cells += rec.c.cells; bad += rec.c.bad; ev.push(...rec.ev);
    }));
    writeTable(path.join(ctx.ROOT, 'tmp', 'r174'), `${SUF}-${part}-${ENGINE}`, [['표'], ...rows]);
    writeTable(path.join(ctx.ROOT, 'tmp', 'r174'), `${SUF}-${part}-${ENGINE}-ev`, [['환경', '무엇', '판정', '값'], ...ev]);
    ctx.record(`R174 ${part} ${ENGINE} — ${cells}칸`, bad === 0 && cells > 0, `걸림 ${bad}`);
  }
}
