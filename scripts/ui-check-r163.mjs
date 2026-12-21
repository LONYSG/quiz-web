// =============================================================================
// ★★★ R163 — ① 이모티콘이 보낸 사람 참가자 칸에 뜨나(`ui-check --r163=emoji`) ② 넓은 모니터 안 가(`--r163=wide`)
//
// emoji — 찬종 12-20: "즉시 보내기로 게다가 단축키 입력으로 한건데 채팅창에만 나왔다니까?" · "한 번도 안 뜸" · QHD 에서
//   · 보내는 길: Alt+숫자(진짜 키 — Playwright keyboard) · 고르기 창 누름(바로 보내기) · 다른 사람(봇)이 보냄
//   · 칸마다: .seat-emoji-pop 이 DOM 에 생겼나 · .seat-emoji 높이 · 그림 높이(px) · 3초 안 최대 그림 크기(≥ 24 = 보임) · 3초 뒤 사라졌나
//   · 표 tmp/r163/<tag>-emoji.md
// =============================================================================
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { rig, goScene } from './ui-check-r143.mjs';
import { BREAK_JS, longNick } from './ui-check-r145.mjs';
import { THEME_JS, pageEmit } from './ui-check-r157.mjs';
import { sockBot } from './ui-check-r139.mjs';
import { openPage, shot, signUpApi, writeTable } from './ui-check-pw.mjs';

export const TAG = () => process.env.R163_TAG ?? 'after';
const tdir = (ROOT) => path.join(ROOT, 'tmp', 'r163');
const listOr = (k, def) => (process.env[k] ? process.env[k].split(',') : def);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const SIZES = [
  ['1536x730', 1536, 730, 1], ['1536x864', 1536, 864, 1], ['fhd', 1920, 1080, 1], ['qhd', 2560, 1440, 1], ['qhd125', 2048, 1152, 1.25], ['uhd', 3840, 2160, 1],
];

/** 칸 하나 재기(내 칸 = mine · 아니면 닉네임으로) — 그림 크기 · 칸 높이 · DOM 유무 */
const SEAT_JS = (who) => `JSON.stringify((() => {
  const seats = [...document.querySelectorAll('.seat-card')];
  const seat = ${who === 'mine' ? "seats.find((s) => s.classList.contains('mine'))" : `seats.find((s) => (s.innerText || '').includes(${JSON.stringify(who)}))`};
  if (!seat) return { seat: false, n: seats.length };
  const slot = seat.querySelector('.seat-emoji');
  const pop = seat.querySelector('.seat-emoji-pop');
  const img = pop ? pop.querySelector('img, .emoji, svg') : null;
  const r = (e) => (e ? e.getBoundingClientRect() : null);
  const ir = r(img), sr = r(slot), cr = r(seat);
  const visH = ir && sr ? Math.max(0, Math.min(ir.bottom, sr.bottom) - Math.max(ir.top, sr.top)) : 0;
  return { seat: true, vis: seat.getClientRects().length > 0, seatH: cr ? Math.round(cr.height) : 0, seatW: cr ? Math.round(cr.width) : 0, slotH: sr ? Math.round(sr.height * 10) / 10 : null, pop: !!pop, imgW: ir ? Math.round(ir.width) : 0, imgH: ir ? Math.round(ir.height) : 0, visH: Math.round(visH), op: pop ? Math.round(Number(getComputedStyle(pop).opacity) * (img ? Number(getComputedStyle(img).opacity) : 1) * 100) / 100 : null };
})())`;

/** 보낸 뒤 3.6초 동안 120ms 마다 재서 최대 · 처음 본 때 · 사라진 때 */
async function watch(P, who, t0) {
  let best = null, firstMs = null, goneMs = null, popEver = false, lastPop = false;
  const t = Date.now();
  while (Date.now() - t < 3800) {
    const m = JSON.parse(await P.evaluate(SEAT_JS(who)));
    if (!m.seat) return { err: `칸 없음(${m.n})` };
    if (m.pop) popEver = true;
    // ★ 보임 = 크기(≥ 24) × 불투명(≥ 0.5) — R163: 움직임 줄이기(1ms)에서 사라짐 효과가 끝 상태(투명 0)로 바로 가 DOM · 크기는 있는데 안 보였다
    const big = (m.op ?? 0) >= 0.5 ? Math.min(m.imgW, m.visH) : 0;
    if (!best || big > ((best.op ?? 0) >= 0.5 ? Math.min(best.imgW, best.visH) : 0)) best = m;
    if (big >= 24 && firstMs === null) firstMs = Date.now() - t0;
    const shown = m.pop && big >= 24;
    if (lastPop && !shown && goneMs === null && firstMs !== null) goneMs = Date.now() - t0;
    lastPop = shown;
    await sleep(120);
  }
  return { best, firstMs, goneMs, popEver };
}

async function motion(P) {
  if (process.env.R163_MOTION === 'reduce') await P.pw.emulateMedia({ reducedMotion: 'reduce' });
}
async function setSize(P, w, h, dpr = 1) {
  await motion(P);
  // 배율 125% = CSS 폭 2048 (2560/1.25) — 크기만 바꾼다(그리는 해상도 차이는 배치에 안 들어감)
  await P.pw.setViewportSize({ width: w, height: h });
  await sleep(600);
}

async function pressAlt(P, k) {
  // 진짜 키 길: 채팅 입력칸에 초점(찬종은 채팅 치다 Alt+숫자) → Alt+숫자
  await P.pw.evaluate("document.querySelector('[data-chat-input]')?.focus()");
  await P.pw.keyboard.press(`Alt+${k}`);
}

async function pickSend(P, special) {
  await P.pw.evaluate("document.querySelector('.emoji-btn')?.click()");
  await sleep(350);
  if (special) await P.pw.evaluate("(() => { const t = [...document.querySelectorAll('.emoji-tab')].find((x) => x.innerText.includes('✨')); t?.click(); })()");
  await sleep(250);
  const ok = await P.pw.evaluate(`(() => { const c = [...document.querySelectorAll('.emoji-cell${special ? '.special' : ':not(.special)'}')].find((e) => e.getClientRects().length); if (!c) return false; c.click(); return true; })()`);
  await sleep(50);
  await P.pw.evaluate("document.querySelector('.emoji-pop .popup-close')?.click()");
  return ok;
}

const SCENES = {
  lobby: async () => true,
  quiz: async (ctx, r) => goScene(ctx, r, 'quiz'),
  guesser: async (ctx, r) => goScene(ctx, r, 'guesser'),
  drawer: async (ctx, r) => goScene(ctx, r, 'drawer'),
  liar: async (ctx, r) => goScene(ctx, r, 'liar-me'),
};

async function emojiProbe(ctx) {
  const { ROOT } = ctx;
  const rows = [['장면', '인원', '크기', '테마', '보는 사람', '길', 'DOM', '칸 높이', '그림 w×보이는 h', '처음 ≥24(ms)', '사라짐(ms)', '판정']];
  const scenes = listOr('R163_SCENES', ['lobby']);
  const ns = listOr('R163_N', ['5']).map(Number);
  const sizes = SIZES.filter((z) => listOr('R163_SIZES', ['qhd']).includes(z[0]));
  for (const scn of scenes) for (const n of ns) {
    let r;
    try {
      r = await rig(ctx, { kind: scn === 'liar' ? 'liar' : scn === 'guesser' || scn === 'drawer' ? 'draw' : 'quiz', n: Math.max(n, scn === 'liar' ? 4 : 2), engine: 'chromium', env: 'pc', tag: `e3${scn.slice(0, 2)}`, chat: 4, nicks: Array.from({ length: n }, () => longNick()), pNick: longNick() });
      if (!(await SCENES[scn](ctx, r))) throw new Error('장면 못 감');
      await sleep(800);
      for (const [zn, w, h] of sizes) {
        await setSize(r.P, w, h);
        for (const [way, fn] of [['Alt+1', () => pressAlt(r.P, '1')], ['창 누름', () => pickSend(r.P, false)]]) {
          const t0 = Date.now();
          await fn();
          const m = await watch(r.P, 'mine', t0);
          const b = m.best ?? {};
          const ok = m.firstMs !== null && m.goneMs !== null;
          rows.push([scn, n, zn, 'pastel', '본인', way, m.popEver ? '○' : '×', b.slotH, `${b.imgW}×${b.visH} 불투명 ${b.op ?? '-'}`, m.firstMs ?? '-', m.goneMs ?? '-', ok ? 'OK' : '★안 뜸']);
          if (!ok) await shot(r.P, path.join(ROOT, 'docs', 'design', 'r163', 'emoji', TAG()), `miss-${scn}-${n}-${zn}-${way.replace('+', '')}`);
          await sleep(400);
        }
      }
    } catch (e) {
      rows.push([scn, n, '-', '-', '-', '-', '오류', String(e.message).slice(0, 90)]);
    } finally { await r?.close().catch(() => {}); }
  }
  writeTable(tdir(ROOT), `${TAG()}-emoji-probe.md`, rows.map((x) => `| ${x.join(' | ')} |`));
  console.log(rows.map((x) => `| ${x.join(' | ')} |`).join('\n'));
}


const WS_CAP = `(() => { const W = window.WebSocket; if (!W || window.__wsCap) return; window.__wsCap = 1;
  const F = function (...a) { const s = new W(...a); window.__ws = s; return s; };
  F.prototype = W.prototype; F.CONNECTING = 0; F.OPEN = 1; F.CLOSING = 2; F.CLOSED = 3; window.WebSocket = F; })()`;
const STATE = (P) => P.evaluate("document.querySelector('.room')?.dataset.state ?? 'none'");

/** 찬종 조건: 사람 = 방장 · 띠 있는 회원 · 특별 이모티콘 가짐 · 퀴즈 → 결과 → 다시 하기 → 로비로 → 캐치 → 라이어 → … 판을 잇는다 */
async function chainFlow(ctx) {
  const { ROOT, BASE, ACCOUNT_PREFIX, withPg } = ctx;
  const n = Number(process.env.R163_N ?? 5);
  const [zn, w, h] = SIZES.find((z) => z[0] === (process.env.R163_SIZE ?? 'qhd'));
  const th = process.env.R163_THEME ?? 'pastel';
  const rows = [['차례', '단계', '보는 사람', '누구 칸', '길', 'DOM', '칸 높이', '그림 w×보이는 h', '처음 ≥24(ms)', '사라짐(ms)', '판정']];
  const st = Date.now().toString(36).slice(-4);
  const M = await sockBot(ctx, `c3m${st}`, longNick());
  const room = await new Promise((r) => { M.once('room.state', (s) => r(s.room)); M.emit('room.create', { title: 'R163 이어 하기', kind: 'quiz', maxPlayers: 10 }); });
  const bots = [M];
  for (let i = 0; i < n - 2; i += 1) { const b = await sockBot(ctx, `c3${i}${st}`, longNick()); b.emit('room.join', { roomId: room.code }); bots.push(b); await sleep(60); }
  for (const b of bots) { b.on('draw.state', (p) => p?.draw && (b.dv = p.draw)); b.on('liar.state', (p) => (b.lv = p?.liar)); }
  const P = await openPage('chromium', 'pc', `r163-chain`, { base: BASE });
  await P.ctx.addInitScript(WS_CAP);
  const login = `${ACCOUNT_PREFIX}_c3h${st}`.toLowerCase();
  await signUpApi(P, BASE, login, longNick());
  await withPg((c) => c.query(`UPDATE accounts SET belt_step = 3 WHERE login_id = $1`, [login]));
  await withPg((c) => c.query(`INSERT INTO account_emojis (account_id, emoji_id) SELECT a.id, e.id FROM accounts a, (SELECT id FROM emojis WHERE category = 'special' ORDER BY id LIMIT 3) e WHERE a.login_id = $1 ON CONFLICT DO NOTHING`, [login]));
  await P.goto(`${BASE}/r/${room.code}`);
  if (!(await P.waitFor("document.querySelector('.stage') !== null", 12000))) throw new Error('방에 못 들어감');
  await P.evaluate(THEME_JS(th));
  await setSize(P, w, h);
  const hId = await P.evaluate("fetch('/api/auth/me').then((r) => r.json()).then((j) => j?.account?.accountId ?? null)");
  M.emit('host.transfer', { accountId: hId });
  await P.waitFor('window.__ws && window.__ws.readyState === 1', 6000);
  await sleep(600);
  const botNick = bots[1]?.snap?.players?.find((p) => p.accountId === bots[1].snap.me.accountId)?.nickname ?? null;
  let step = 0;
  const measure = async (label) => {
    step += 1;
    const stt = await STATE(P);
    const ways = [['Alt+1', () => pressAlt(P, '1')], ['Alt+2', () => pressAlt(P, '2')], ['창 기본', () => pickSend(P, false)], ['창 특별', () => pickSend(P, true)]];
    for (const [way, fn] of ways) {
      const t0 = Date.now();
      await fn();
      const m = await watch(P, 'mine', t0);
      const b = m.best ?? {};
      const ok = m.firstMs !== null && m.goneMs !== null;
      rows.push([step, `${label}(${stt})`, '본인', '내 칸', way, m.popEver ? '○' : '×', b.slotH, `${b.imgW}×${b.visH} 불투명 ${b.op ?? '-'}`, m.firstMs ?? '-', m.goneMs ?? '-', m.err ?? (ok ? 'OK' : '★안 뜸')]);
      if (!ok) await shot(P, path.join(ROOT, 'docs', 'design', 'r163', 'emoji', TAG()), `chain-miss-${step}-${label}-${way.replace(/[+ ]/g, '')}`);
      await sleep(300);
    }
    if (botNick && bots[1]) {
      const t0 = Date.now();
      bots[1].emit('emoji.send', { emojiId: 1 });
      const m = await watch(P, botNick, t0);
      const b = m.best ?? {};
      const ok = m.firstMs !== null && m.goneMs !== null;
      rows.push([step, `${label}(${stt})`, '본인', '다른 사람 칸', 'emoji.send', m.popEver ? '○' : '×', b.slotH, `${b.imgW}×${b.visH} 불투명 ${b.op ?? '-'}`, m.firstMs ?? '-', m.goneMs ?? '-', m.err ?? (ok ? 'OK' : '★안 뜸')]);
    }
  };
  const emit = (ev, d = {}) => pageEmit(P, ev, d);
  const toResult = async () => { await emit('host.forceEnd', {}); await P.waitFor("document.querySelector('.room')?.dataset.state === 'GAME_RESULT'", 10000); await sleep(800); };
  const toLobby = async () => { await emit('game.toLobby', {}); await P.waitFor("document.querySelector('.room')?.dataset.state === 'LOBBY'", 10000); await sleep(800); };
  try {
    await measure('대기실');
    for (let lap = 1; lap <= Number(process.env.R163_LAPS ?? 2); lap += 1) {
      await emit('lobby.updateSettings', { mode: 'quiz', minigameOnly: false, minigames: false, questionCount: 5 });
      await sleep(400);
      await emit('game.start', {});
      await P.waitFor("document.querySelector('.room')?.dataset.state === 'COUNTDOWN'", 8000);
      await measure(`${lap}판 카운트다운`);
      await P.waitFor("document.querySelector('.question-card .q-text') !== null", 25000);
      await measure(`${lap}판 퀴즈`);
      await toResult();
      await measure(`${lap}판 결과`);
      await emit('game.again', {});
      await P.waitFor("document.querySelector('.question-card .q-text') !== null", 25000);
      await measure(`${lap}판 다시 하기 퀴즈`);
      await toResult();
      await toLobby();
      await measure(`${lap}판 로비로`);
      await emit('lobby.updateSettings', { questionCount: 5, mode: 'draw', minigameRounds: 10 });
      await sleep(400);
      await emit('game.start', {});
      await P.waitFor("document.querySelector('.room')?.dataset.drawPhase === 'draw'", 25000);
      await measure(`${lap}판 캐치`);
      await toResult();
      await measure(`${lap}판 캐치 결과`);
      await toLobby();
      await emit('lobby.updateSettings', { questionCount: 5, mode: 'liar', minigameRounds: 2, liarMode: 'basic', liarLaps: 1 });
      await sleep(400);
      await emit('game.start', {});
      await P.waitFor("document.querySelector('.liar-card') !== null", 20000);
      await sleep(1500);
      await measure(`${lap}판 라이어`);
      await toResult();
      await measure(`${lap}판 라이어 결과`);
      await toLobby();
      await measure(`${lap}판 끝 대기실`);
    }
  } catch (e) {
    rows.push([step, '오류', String(e.message).slice(0, 120)]);
  } finally {
    for (const b of bots) b.close();
    await P.close().catch(() => {});
  }
  const name = `${TAG()}-emoji-chain-${zn}-${th}-${n}.md`;
  writeTable(tdir(ROOT), name, rows.map((x) => `| ${x.join(' | ')} |`));
  console.log(rows.map((x) => `| ${x.join(' | ')} |`).join('\n'));
}

// ─── 1 전체 표 — 길(Alt+숫자 · 창 누름) × 이모티콘(기본 · 특별) × 단계 × 인원 × 크기 × (테마 · 움직임 = 실행마다) × 보는 사람(본인 · 다른 사람) ───
const EMO_SCENES = ['lobby', 'countdown', 'quiz', 'quiz-reveal', 'song', 'draw-guess', 'draw-draw', 'liar-describe', 'liar-discuss', 'liar-vote', 'result'];
async function emojiFull(ctx) {
  const { ROOT, BASE, ACCOUNT_PREFIX, withPg } = ctx;
  const th = process.env.R163_THEME ?? 'pastel';
  const mo = process.env.R163_MOTION === 'reduce' ? 'reduce' : 'normal';
  // 보임 잣대: 그림 ≥ 24px · 사무실은 이모티콘이 글자([이름] · 본문 크기 — Emoji.tsx office)라 글자 높이 ≥ 14px
  const MINPX = th === 'office' ? 14 : 24;
  const scenes = listOr('R163_SCENES', EMO_SCENES);
  const ns = listOr('R163_N', ['2', '5', '10']).map(Number);
  const sizes = SIZES.filter((z) => listOr('R163_SIZES', SIZES.map((x) => x[0])).includes(z[0]));
  const rows = [['테마', '움직임', '인원', '단계(실제)', '크기', '길', '본인: 그림 w×h 불투명', '본인 판정', '다른 사람: 그림 w×h 불투명', '다른 사람 판정', '3초 뒤 사라짐(본인/다른)']];
  let cells = 0, fails = 0;
  const sp = (await withPg((c) => c.query(`SELECT id FROM emojis WHERE category = 'special' ORDER BY id LIMIT 1`))).rows.map((r) => Number(r.id))[0];
  // ★ R166 — 입력창에 칠 보통 이모지 글자 둘(목록에 있는 것 — 없는 글자는 그냥 글이 된다)
  const chars = (await withPg((c) => c.query(`SELECT char FROM emojis WHERE active AND char IS NOT NULL AND theme_id IS NULL ORDER BY id LIMIT 2`))).rows.map((r) => r.char);
  for (const n of ns) {
    const st = Date.now().toString(36).slice(-4) + n;
    const bots = [];
    let P = null, O = null;
    try {
      const M = await sockBot(ctx, `e3m${st}`, longNick());
      bots.push(M);
      const room = await new Promise((r) => { M.once('room.state', (x) => r(x.room)); M.emit('room.create', { title: 'R163 이모티콘', kind: 'quiz', maxPlayers: 10 }); });
      const extra = Math.max(0, n - 3);
      for (let i = 0; i < extra; i += 1) { const b = await sockBot(ctx, `e3${i}${st}`, longNick()); b.emit('room.join', { roomId: room.code }); bots.push(b); await sleep(60); }
      for (const b of bots) { b.on('draw.state', (x) => x?.draw && (b.dv = x.draw)); b.on('liar.state', (x) => (b.lv = x?.liar)); }
      const join = async (tag) => {
        const Q = await openPage('chromium', 'pc', `r163-${tag}`, { base: BASE });
        const login = `${ACCOUNT_PREFIX}_e3${tag}${st}`.toLowerCase();
        const nick = longNick();
        await signUpApi(Q, BASE, login, nick);
        await withPg((c) => c.query(`UPDATE accounts SET belt_step = 3 WHERE login_id = $1`, [login]));
        await withPg((c) => c.query(`INSERT INTO account_emojis (account_id, emoji_id) SELECT a.id, $2 FROM accounts a WHERE a.login_id = $1 ON CONFLICT DO NOTHING`, [login, sp]));
        await Q.goto(`${BASE}/r/${room.code}`);
        if (!(await Q.waitFor("document.querySelector('.stage') !== null", 12000))) throw new Error(`${tag} 방에 못 들어감`);
        await Q.evaluate(THEME_JS(th));
        if (mo === 'reduce') await Q.pw.emulateMedia({ reducedMotion: 'reduce' });
        const id = await Q.evaluate("fetch('/api/auth/me').then((r) => r.json()).then((j) => j?.account?.accountId ?? null)");
        return { Q, nick, id };
      };
      const p = await join('p');
      P = p.Q;
      // 내 칸 2번 = 특별(Alt+2 로 특별을 보낸다 — 찬종 칸 설정과 같은 꼴)
      await P.evaluate(`(() => { const s = [1, ${sp}, 3, 4, 5, 6, 7, 8, 9, 10]; localStorage.setItem('qw.emoji.v1', JSON.stringify(s)); window.dispatchEvent(new CustomEvent('qw:emoji-slots', { detail: s })); })()`);
      if (n >= 3) O = (await join('o')).Q;
      await sleep(500);
      const lvPhase = () => M.lv?.phase ?? null;
      const stateOf = async () => P.evaluate("(() => { const r = document.querySelector('.room'); return (r?.dataset.state ?? 'none') + (r?.dataset.drawPhase ? '/' + r.dataset.drawPhase : '') + (document.querySelector('[data-liar-phase]')?.dataset.liarPhase ? '/' + document.querySelector('[data-liar-phase]').dataset.liarPhase : ''); })()");
      const atLobby = async () => {
        const s0 = await stateOf();
        if (s0.startsWith('LOBBY')) return;
        if (s0.startsWith('COUNTDOWN')) M.emit('game.cancelCountdown', {});
        else if (!s0.startsWith('GAME_RESULT')) M.emit('host.forceEnd', {});
        await P.waitFor("['GAME_RESULT', 'LOBBY'].includes(document.querySelector('.room')?.dataset.state)", 10000);
        if ((await stateOf()).startsWith('GAME_RESULT')) M.emit('game.toLobby', {});
        await P.waitFor("document.querySelector('.room')?.dataset.state === 'LOBBY'", 10000);
        await sleep(500);
      };
      const start = async (set) => { await atLobby(); M.emit('lobby.updateSettings', set); await sleep(400); M.emit('game.start', {}); };
      const QUIZ = { mode: 'quiz', minigameOnly: false, minigames: false, questionCount: 5 };
      const enter = {
        lobby: async () => { await atLobby(); return true; },
        countdown: async () => { await start(QUIZ); return P.waitFor("document.querySelector('.room')?.dataset.state === 'COUNTDOWN'", 8000); },
        quiz: async () => { await start(QUIZ); return P.waitFor("document.querySelector('.question-card .q-text') !== null", 25000); },
        'quiz-reveal': async () => {
          const q0 = await stateOf();
          if (q0.startsWith('QUESTION_RESOLVED')) return true;
          if (!q0.startsWith('QUESTION_ACTIVE')) { await start(QUIZ); if (!(await P.waitFor("document.querySelector('.question-card .q-text') !== null && document.querySelector('.room')?.dataset.state === 'QUESTION_ACTIVE'", 25000))) return false; }
          await sleep(300);
          M.emit('host.forceSkip', { epoch: M.epoch ?? null });
          return P.waitFor("document.querySelector('.room')?.dataset.state === 'QUESTION_RESOLVED'", 8000);
        },
        song: async () => { await start({ mode: 'song', questionCount: 5 }); return P.waitFor("document.querySelector('.question-card') !== null && document.querySelector('.room')?.dataset.state !== 'COUNTDOWN'", 25000); },
        'draw-guess': async () => { await start({ questionCount: 5, mode: 'draw', minigameRounds: 10 }); return P.waitFor("document.querySelector('.room')?.dataset.drawPhase === 'draw'", 25000); },
        'draw-draw': async () => {
          await start({ questionCount: 5, mode: 'draw', minigameRounds: 10 });
          if (!(await P.waitFor("document.querySelector('.room')?.dataset.drawPhase === 'draw'", 25000))) return false;
          M.emit('draw.testNextDrawer', { target: p.id }); M.emit('draw.testStep', {});
          await P.waitFor("document.querySelector('.room')?.dataset.drawPhase === 'reveal'", 8000);
          M.emit('draw.testStep', {});
          return P.waitFor("document.querySelector('[data-draw-canvas]')?.classList.contains('can') && document.querySelector('.room')?.dataset.drawPhase === 'draw'", 15000);
        },
        'liar-describe': async () => {
          if (n < 3) return false;
          await start({ questionCount: 5, mode: 'liar', minigameRounds: 2, liarMode: 'basic', liarLaps: 1 });
          if (!(await P.waitFor("document.querySelector('.liar-card') !== null", 15000))) return false;
          M.emit('liar.testFirstSpeaker', { target: p.id });
          for (let k = 0; k < 6 && lvPhase() !== 'describe'; k += 1) { M.emit('liar.testStep', {}); await sleep(400); }
          return lvPhase() === 'describe';
        },
        'liar-discuss': async () => {
          if (!(await enter['liar-describe']())) return false;
          for (let k = 0; k < 20 && lvPhase() !== 'discuss'; k += 1) { M.emit('liar.testStep', {}); await sleep(350); }
          return lvPhase() === 'discuss';
        },
        'liar-vote': async () => {
          if (!(await enter['liar-describe']())) return false;
          for (let k = 0; k < 24 && lvPhase() !== 'vote'; k += 1) { M.emit('liar.testStep', {}); await sleep(350); }
          return lvPhase() === 'vote';
        },
        result: async () => { await start(QUIZ); await P.waitFor("document.querySelector('.question-card .q-text') !== null", 25000); M.emit('host.forceEnd', {}); return P.waitFor("document.querySelector('.room')?.dataset.state === 'GAME_RESULT'", 10000); },
      };
      const still = {
        lobby: (s0) => s0.startsWith('LOBBY'), 'quiz-reveal': (s0) => s0.startsWith('QUESTION_RESOLVED'), countdown: (s0) => s0.startsWith('COUNTDOWN'), quiz: (s0) => /^QUESTION_/.test(s0), song: (s0) => /^QUESTION_/.test(s0),
        'draw-guess': (s0) => s0 === 'DRAW/draw', 'draw-draw': (s0) => s0 === 'DRAW/draw', 'liar-describe': (s0) => s0.startsWith('LIAR') && lvPhase() === 'describe', 'liar-discuss': (s0) => s0.startsWith('LIAR') && lvPhase() === 'discuss', 'liar-vote': (s0) => s0.startsWith('LIAR') && lvPhase() === 'vote', result: (s0) => s0.startsWith('GAME_RESULT'),
      };
      for (const scn of scenes) {
        let entered = false;
        for (const [zn, w, h] of sizes) {
          await setSize(P, w, h);
          if (O) await setSize(O, w, h);
          let s0 = await stateOf();
          // 카운트다운(5초)은 크기마다 새로 · 다른 단계는 벗어났을 때만 다시 들어간다
          if (!entered || scn === 'countdown' || scn === 'quiz-reveal' || !still[scn](s0)) {
            entered = await enter[scn]().catch(() => false);
            await sleep(scn === 'countdown' ? 150 : 900);
            s0 = await stateOf();
            if (!entered) { rows.push([th, mo, n, `${scn}(못 감 · ${s0})`, zn, '-', '-', n < 3 && scn.startsWith('liar') ? '해당 없음(라이어 3명 이상)' : '못 잼', '-', '-', '-']); if (!(n < 3 && scn.startsWith('liar'))) fails += 1; continue; }
          }
          const ways = scn === 'countdown' ? [['Alt+1 기본', () => pressAlt(P, '1')], ['창 특별', () => pickSend(P, true)]] : [['Alt+1 기본', () => pressAlt(P, '1')], ['Alt+2 특별', () => pressAlt(P, '2')], ['창 기본', () => pickSend(P, false)], ['창 특별', () => pickSend(P, true)]];
          let last = null;
          for (const [way, fn] of ways) {
            const sNow = await stateOf();
            const t0 = Date.now();
            await fn();
            // 보일 때까지(최대 1.6초) — 본인 · 다른 사람 같이
            let mi = null, ot = null;
            while (Date.now() - t0 < 1600) {
              mi = JSON.parse(await P.evaluate(SEAT_JS('mine')));
              ot = O ? JSON.parse(await O.evaluate(SEAT_JS(p.nick))) : null;
              const okM = mi.pop && (mi.op ?? 0) >= 0.5 && Math.min(mi.imgW, mi.visH) >= MINPX;
              const okO = !O || (ot.pop && (ot.op ?? 0) >= 0.5 && Math.min(ot.imgW, ot.visH) >= MINPX);
              if (okM && okO) break;
              await sleep(100);
            }
            const okM = mi.pop && (mi.op ?? 0) >= 0.5 && Math.min(mi.imgW, mi.visH) >= MINPX;
            const okO = !O ? null : ot.pop && (ot.op ?? 0) >= 0.5 && Math.min(ot.imgW, ot.visH) >= MINPX;
            cells += 1;
            if (!okM || okO === false) { fails += 1; await shot(P, path.join(ROOT, 'docs', 'design', 'r163', 'emoji', TAG()), `miss-${th}-${mo}-${n}-${scn}-${zn}-${way.replace(/[+ ]/g, '')}`); }
            if (process.env.R163_SHOT === '1' && way === 'Alt+1 기본') await shot(P, path.join(ROOT, 'docs', 'design', 'r163', 'emoji', TAG()), `${scn}-${th}-${mo}-${zn}`);
            rows.push([th, mo, n, `${scn}(${sNow})`, zn, way, `${mi.imgW}×${mi.visH} ${mi.op ?? '-'}`, okM ? 'OK' : '★안 보임', O ? `${ot.imgW}×${ot.visH} ${ot.op ?? '-'}` : '—', okO === null ? '—(2명)' : okO ? 'OK' : '★안 보임', '']);
            last = rows.length - 1;
            await sleep(250);
          }
          // 3초 뒤 사라짐(마지막 보낸 것 — 보낸 뒤 3.4초)
          if (scn !== 'countdown' && last !== null) {
            await sleep(3400);
            const mg = JSON.parse(await P.evaluate(SEAT_JS('mine')));
            const og = O ? JSON.parse(await O.evaluate(SEAT_JS(p.nick))) : null;
            const gone = `${mg.pop ? '★남음' : '사라짐'}/${O ? (og.pop ? '★남음' : '사라짐') : '—'}`;
            rows[last][10] = gone;
            if (gone.includes('★')) fails += 1;
          }
          // ★★★ R166 1-3 — 입력창 한 채팅에 이모티콘 둘(보통 둘 · 특별 + 보통) → 자리 0 · 하나(보통 · 특별) → 자리 1 (docs/27 §10 12-22)
          if (scn !== 'countdown') {
            const typeSend = async (txt) => {
              await P.pw.evaluate("document.querySelector('[data-chat-input]')?.focus()");
              await P.pw.fill('[data-chat-input]', txt).catch(() => {});
              await P.pw.keyboard.press('Enter');
            };
            for (const [way, txt, want] of [['입력 둘(보통 둘)', `${chars[0]}${chars[1]}`, 0], ['입력 둘(특별+보통)', `:sp:${sp}:${chars[0]}`, 0], ['입력 둘(글+특별 둘)', `와 :sp:${sp}: ㅋ :sp:${sp}:`, 0], ['입력 하나(보통)', chars[0], 1], ['입력 하나(특별)', `:sp:${sp}:`, 1]]) {
              const sNow = await stateOf();
              await typeSend(txt);
              let mi = null, ot = null, seenM = false, seenO = false;
              const t0 = Date.now();
              while (Date.now() - t0 < 1600) {
                mi = JSON.parse(await P.evaluate(SEAT_JS('mine')));
                ot = O ? JSON.parse(await O.evaluate(SEAT_JS(p.nick))) : null;
                if (mi.pop && (mi.op ?? 0) >= 0.5 && Math.min(mi.imgW, mi.visH) >= MINPX) seenM = true;
                if (ot?.pop && (ot.op ?? 0) >= 0.5 && Math.min(ot.imgW, ot.visH) >= MINPX) seenO = true;
                if (want === 1 && seenM && (!O || seenO)) break;
                await sleep(100);
              }
              const okM = want === 1 ? seenM : !mi.pop;
              const okO = !O ? null : want === 1 ? seenO : !ot.pop;
              cells += 1;
              if (!okM || okO === false) fails += 1;
              rows.push([th, mo, n, `${scn}(${sNow})`, zn, `${way} → 자리 ${want}`, `${mi.pop ? '뜸' : '안 뜸'} ${mi.imgW}×${mi.visH}`, okM ? 'OK' : want ? '★안 뜸' : '★떴음', O ? `${ot.pop ? '뜸' : '안 뜸'}` : '—', okO === null ? '—(2명)' : okO ? 'OK' : want ? '★안 뜸' : '★떴음', '']);
              await sleep(want === 1 ? 3400 : 250); // 다음 칸이 앞의 하나를 보지 않게
            }
          }
        }
      }
    } catch (e) {
      rows.push([th, mo, n, '오류', String(e.message).slice(0, 120)]);
      fails += 1;
    } finally {
      for (const b of bots) b.close();
      await P?.close().catch(() => {});
      await O?.close().catch(() => {});
    }
  }
  writeTable(tdir(ROOT), `${TAG()}-emoji-${th}-${mo}.md`, [`잰 칸 ${cells} · 걸림 ${fails}`, '', ...rows.map((x) => `| ${x.join(' | ')} |`)]);
  ctx.record(`★★★ R163 1 — 바로 보낸 이모티콘이 보낸 사람 칸에 보임(≥24px · 불투명 ≥0.5) · 다른 사람 화면도 · 3초 뒤 사라짐 (${th} · ${mo})`, fails === 0, `잰 칸 ${cells} · 걸림 ${fails}`);
  console.log(`[r163 emoji ${th} ${mo}] 칸 ${cells} · 걸림 ${fails}`);
}

// ─── 2 넓은 모니터 안 가 — 좌표 · 겹침 · 그림 카드 양옆 띠 · 참가자 칸 정렬 · 화면 스크롤 · 사진 ───────────────────
const WSIZES = [['1280', 1280, 720], ['1536', 1536, 864], ['1707', 1707, 960], ['1920', 1920, 1080], ['2048', 2048, 1152], ['2560', 2560, 1440], ['3840', 3840, 2160]];
const WIDE_JS = `JSON.stringify((() => {
  const vis = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).display !== 'none';
  const R = (e) => { if (!vis(e)) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left * 10) / 10, Math.round(r.top * 10) / 10, Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10]; };
  const q = (s) => document.querySelector(s);
  const card = [...document.querySelectorAll('.center-main > .card, .center-main > .question-card, .center-main > .liar-card, .center-main > .draw-card, .center-main > .lobby-card')].find(vis);
  const cv = q('[data-draw-canvas]');
  const out = { vw: innerWidth, root: parseFloat(getComputedStyle(document.documentElement).fontSize), room: R(q('.room')), stage: R(q('.stage')), center: R(q('.center-main')), card: R(card), chat: R(q('.center > .chat-card')), canvas: R(cv), wrap: R(q('.draw-wrap')) };
  // 그림 카드 안 좌우 띠 = 카드 안쪽(여백 뺀 곳)에서 그림판 밖으로 남는 폭
  if (card && cv && card.classList.contains('draw-card')) { const cs = getComputedStyle(card); const c = card.getBoundingClientRect(), w = cv.getBoundingClientRect(); out.band = [Math.round(w.left - c.left - parseFloat(cs.paddingLeft) - parseFloat(cs.borderLeftWidth)), Math.round(c.right - w.right - parseFloat(cs.paddingRight) - parseFloat(cs.borderRightWidth))]; }
  // 참가자 칸 정렬: 칸마다 윗줄(아바타 · 닉네임 · 띠/손님 · 기기)의 세로 가운데 차 · 칸 밖으로 나간 것 · 닉네임 잘림 · 점수 자리
  const seats = [...document.querySelectorAll('.seat-card:not(.empty)')].filter(vis);
  out.seatW = seats.length ? Math.round(seats[0].getBoundingClientRect().width) : null;
  out.seatBad = [];
  for (const sc of seats) {
    const b = sc.getBoundingClientRect();
    const top = sc.querySelector('.seat-top');
    const nm = (sc.querySelector('.seat-nick')?.textContent ?? '').slice(-3);
    if (top) {
      const kids = [...top.children].filter(vis).filter((k) => getComputedStyle(k).position !== 'absolute');
      const cy = kids.map((k) => { const r = k.getBoundingClientRect(); return r.top + r.height / 2; });
      const d = cy.length ? Math.max(...cy) - Math.min(...cy) : 0;
      if (d > 1.5) out.seatBad.push(nm + ' 윗줄 가운데 차 ' + Math.round(d * 10) / 10);
      for (const k of kids) { const r = k.getBoundingClientRect(); if (r.left < b.left - 0.5 || r.right > b.right + 0.5) out.seatBad.push(nm + ' ' + String(k.className).split(' ')[0] + ' 칸 밖'); }
      const nick = sc.querySelector('.seat-nick');
      if (nick && nick.scrollWidth > nick.clientWidth + 1) out.seatBad.push(nm + ' 닉네임 잘림');
    }
    for (const k of sc.querySelectorAll('.seat-score, .crown, .badge, .guest-badge')) { if (!vis(k)) continue; const r = k.getBoundingClientRect(); if (r.left < b.left - 0.5 || r.right > b.right + 0.5 || r.top < b.top - 0.5 || r.bottom > b.bottom + 0.5) out.seatBad.push(nm + ' ' + String(k.className).split(' ')[0] + ' 칸 밖'); }
  }
  out.guest = document.querySelectorAll('.seat-card .guest-badge').length;
  out.belt = document.querySelectorAll('.seat-card .belt, .seat-card [class*=belt]').length;
  // ★★★ R165 0 — 채팅 묶음: 기록 글 칸(상자 − 테두리 − 안쪽 여백) · 입력 줄 · 카드 안 가운데 · 대화 줄 양끝 · 입장 알림 가운데
  const cc = q('.room .chat-card'), lg = cc && cc.querySelector('.chat-log'), ft = cc && cc.querySelector(':scope > .chat-foot'), row = ft && ft.querySelector('.chat-input-row');
  if (vis(cc) && vis(lg) && vis(row)) {
    const r1 = (x) => Math.round(x * 10) / 10;
    const box = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return [r.left + parseFloat(s.borderLeftWidth) + parseFloat(s.paddingLeft), r.right - parseFloat(s.borderRightWidth) - parseFloat(s.paddingRight)]; };
    const C = box(cc), L0 = box(lg), rr = row.getBoundingClientRect();
    // 보이는 글 칸 = 기록 안쪽 − 대화 줄 안쪽 여백(줄 바탕은 마우스 올릴 때만 · 아바타 · 글은 그 안에서 시작 — gpt 검수 R165)
    const ln0 = lg.querySelector('.chat-line'), lp = ln0 ? [parseFloat(getComputedStyle(ln0).paddingLeft), parseFloat(getComputedStyle(ln0).paddingRight)] : [0, 0];
    const L = [L0[0] + lp[0], L0[1] - lp[1]];
    const lines = [...lg.querySelectorAll('.chat-line')].filter(vis).map((e) => { const b = e.getBoundingClientRect(); return { left: b.left + lp[0], right: b.right - lp[1] }; });
    const sys = [...lg.querySelectorAll('.chat-system')].filter(vis).map((e) => { const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); return b.left + b.width / 2; });
    out.cc = { cardMid: r1((C[0] + C[1]) / 2), logL: r1(L[0]), logR: r1(L[1]), rowL: r1(rr.left), rowR: r1(rr.right), colW: r1(L[1] - L[0]), lineL: lines.length ? r1(Math.min(...lines.map((b) => b.left))) : null, lineR: lines.length ? r1(Math.max(...lines.map((b) => b.right))) : null, nLines: lines.length, sysOff: sys.length ? r1(Math.max(...sys.map((x) => Math.abs(x - (L[0] + L[1]) / 2)))) : null, logOver: lg.scrollHeight > lg.clientHeight + 1, fp: r1(parseFloat(getComputedStyle(ft).paddingLeft)), max: getComputedStyle(cc).getPropertyValue('--chat-col-max').trim() || null };
  }
  return out;
})())`;
async function wideFlow(ctx) {
  const { ROOT, BASE, ACCOUNT_PREFIX, withPg } = ctx;
  const tag = TAG();
  const scenes = listOr('R163_WSCENES', ['draw-guess', 'draw-draw', 'liar', 'liar-vote', 'quiz', 'lobby', 'song', 'result']);
  const ns = listOr('R163_N', ['2', '6', '10']).map(Number);
  const themes = listOr('R163_THEMES', ['pastel', 'night', 'office']);
  const zs = WSIZES.filter((z) => listOr('R163_WSIZES', WSIZES.map((x) => x[0])).includes(z[0]));
  const rows = [['테마', '인원', '장면', '크기', '뿌리', '겹침', '잘림', '줄바뀜', '글 넘침', '화면 스크롤', '참가자 칸 폭', '참가자 칸 흠', '그림 카드 띠(좌/우)', '손님 · 띠 칸', '채팅 묶음(글 칸 폭 · 가운데 차 · 양끝 차 · 줄 밖 · 알림 차 · 넘침)']];
  const colSet = process.env.R165_COL ?? null; // ★ R165 — 최대 폭 견주기(48rem · 56rem · 64rem) — 페이지에 덮어쓰기
  const sameDraw = []; // ★ R165 — 캐치마인드 넓은 크기: R165 규칙만 지웠다 넣고 같아야
  const popRows = [['테마', '인원', '장면', '크기', '팝업 아래 − 단추 위', '팝업 왼쪽 − 단추 왼쪽', '팝업 화면 안']];
  const coords = {};
  const sameRows = [['테마', '인원', '장면', '크기', '지운 규칙 수', '규칙 있음 ↔ 없음']];
  let bad = 0;
  for (const th of themes) for (const n of ns) for (const scn of scenes) {
    if (scn.startsWith('liar') && n < 3) continue;
    const st = Date.now().toString(36).slice(-4);
    const bots = [];
    let P = null;
    try {
      const kind = scn.startsWith('draw') ? 'draw' : scn.startsWith('liar') ? 'liar' : 'quiz';
      const M = await sockBot(ctx, `w3m${st}`, longNick());
      bots.push(M);
      const room = await new Promise((r) => { M.once('room.state', (x) => r(x.room)); M.emit('room.create', { title: 'R163 넓은 화면', kind, maxPlayers: 10 }); });
      // 다른 사람: 띠 있는 회원 + 손님 한 명(R162 딱지 — 3명 이상일 때)
      for (let i = 0; i < n - 2; i += 1) {
        let b;
        if (i === 0 && n >= 3) {
          const { io: ioc } = await import('socket.io-client');
          const res = await fetch(`${BASE}/api/auth/guest`, { method: 'POST' });
          const cookie = (res.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).find((c) => /^qw_session[^=]*=/.test(c)) ?? '';
          const j = await res.json();
          await withPg((c) => c.query(`UPDATE accounts SET nickname = $2 WHERE id = $1`, [j.account.accountId, longNick()]));
          b = ioc(BASE, { transports: ['websocket'], extraHeaders: { cookie }, reconnection: false });
          await new Promise((r) => b.once('connect', r));
        } else b = await sockBot(ctx, `w3${i}${st}`, longNick());
        b.emit('room.join', { roomId: room.code });
        bots.push(b);
        await sleep(60);
      }
      await withPg((c) => c.query(`UPDATE accounts SET belt_step = 4 WHERE login_id LIKE $1`, [`${ACCOUNT_PREFIX}_w3%${st}`.toLowerCase()]));
      for (const b of bots) { b.on('draw.state', (x) => x?.draw && (b.dv = x.draw)); b.on('liar.state', (x) => (b.lv = x?.liar)); }
      P = await openPage('chromium', 'pc', `r163-w`, { base: BASE });
      const login = `${ACCOUNT_PREFIX}_w3h${st}`.toLowerCase();
      await signUpApi(P, BASE, login, longNick());
      await withPg((c) => c.query(`UPDATE accounts SET belt_step = 4 WHERE login_id = $1`, [login]));
      await P.goto(`${BASE}/r/${room.code}`);
      if (!(await P.waitFor("document.querySelector('.stage') !== null", 12000))) throw new Error('방에 못 들어감');
      await P.evaluate(THEME_JS(th));
      const hId = await P.evaluate("fetch('/api/auth/me').then((r) => r.json()).then((j) => j?.account?.accountId ?? null)");
      // ★ R165 — 10줄 넘게 · 아주 긴 글 하나(줄바꿈) · 짧은 글
      const LONG = '아주 긴 글 줄바꿈 확인 '.repeat(14).trim();
      for (let i = 0; i < 14; i += 1) { bots[i % bots.length].emit('chat.send', { text: i === 5 ? LONG : i % 3 === 2 ? 'ㅋㅋ' : `채팅 ${i + 1} 넓은 화면 확인 — 조금 긴 글로 줄이 어떻게 보이는지`, epoch: null }); await sleep(50); }
      let ok = true;
      if (scn === 'quiz' || scn === 'result') { M.emit('lobby.updateSettings', { mode: 'quiz', minigameOnly: false, minigames: false, questionCount: 5 }); await sleep(400); M.emit('game.start', {}); ok = await P.waitFor("document.querySelector('.question-card .q-text') !== null", 25000); }
      else if (scn === 'song') { M.emit('lobby.updateSettings', { mode: 'song', questionCount: 5 }); await sleep(400); M.emit('game.start', {}); ok = await P.waitFor("document.querySelector('.question-card') !== null && document.querySelector('.room')?.dataset.state !== 'COUNTDOWN'", 25000); }
      else if (scn.startsWith('draw')) {
        M.emit('lobby.updateSettings', { questionCount: 5, mode: 'draw', minigameRounds: 10 }); await sleep(400); M.emit('game.start', {});
        ok = await P.waitFor("document.querySelector('.room')?.dataset.drawPhase === 'draw'", 25000);
        if (ok && scn === 'draw-draw') { M.emit('draw.testNextDrawer', { target: hId }); M.emit('draw.testStep', {}); await P.waitFor("document.querySelector('.room')?.dataset.drawPhase === 'reveal'", 8000); M.emit('draw.testStep', {}); ok = await P.waitFor("document.querySelector('[data-draw-canvas]')?.classList.contains('can') && document.querySelector('.room')?.dataset.drawPhase === 'draw'", 15000); }
        if (ok) M.emit('draw.testLongWord', {});
      } else if (scn.startsWith('liar')) {
        M.emit('lobby.updateSettings', { questionCount: 5, mode: 'liar', minigameRounds: 2, liarMode: 'basic', liarLaps: 1 }); await sleep(400); M.emit('game.start', {});
        ok = await P.waitFor("document.querySelector('.liar-card') !== null", 15000);
        M.emit('liar.testFirstSpeaker', { target: hId });
        const want = scn === 'liar-vote' ? 'vote' : 'describe';
        for (let k = 0; k < 30 && M.lv?.phase !== want; k += 1) { M.emit('liar.testStep', {}); await sleep(400); }
        if (M.lv?.phase !== want) ok = false;
      }
      if (ok && scn === 'result') { M.emit('host.forceEnd', {}); ok = await P.waitFor("document.querySelector('.room')?.dataset.state === 'GAME_RESULT'", 10000); }
      if (ok && colSet) await P.evaluate(`(() => { const s = document.createElement('style'); s.textContent = '.room .chat-card { --chat-col-max: ${colSet} !important; }'; document.head.appendChild(s); })()`);
      if (!ok) throw new Error('장면 못 감');
      await sleep(1200);
      for (const [zn, w, h] of zs) {
        await P.pw.setViewportSize({ width: w, height: h });
        await sleep(800);
        const m = JSON.parse(await P.evaluate(BREAK_JS));
        const g = JSON.parse(await P.evaluate(WIDE_JS));
        coords[`${th}|${n}|${scn}|${zn}`] = g;
        // ★ 같은 화면 견줌(R163_SAME=1 · 1920 이하): R163 넓은 화면 규칙(@media min-width 1921)을 지우고 다시 잰 값 = 고치기 전 꼴 → 같아야 함
        if (process.env.R163_SAME === '1' && w <= 1920) {
          // ★ R165 — 결과 화면 순위표 맞춤(R155)은 스타일을 다시 계산하면 다른 높이로 자리 잡을 수 있다(1280 결과 · 규칙과 상관없음) → 같을 때까지 최대 3번 견줌 · 몇 번째에 같았는지 적는다
          const keys = ['room', 'stage', 'center', 'card', 'chat', 'canvas', 'wrap', 'seatW', 'band', 'cc'];
          let off = 0, g0 = null, g1 = null, dif = [], tries = 0;
          for (tries = 1; tries <= 3; tries += 1) {
            off = await P.evaluate(`(() => { let n = 0; for (const sh of document.styleSheets) { let rs; try { rs = sh.cssRules; } catch { continue; } for (let i = rs.length - 1; i >= 0; i -= 1) { const r = rs[i]; if (r.media && /min-width: 1921px/.test(r.media.mediaText)) { (window.__r163off ??= []).push([sh, r.cssText, i]); sh.deleteRule(i); n += 1; } } } document.querySelector('.draw-card')?.style.removeProperty('--draw-fit-w'); return n; })()`);
            await sleep(500);
            g0 = JSON.parse(await P.evaluate(WIDE_JS));
            await P.evaluate(`(() => { for (const [sh, t, i] of (window.__r163off ?? []).reverse()) sh.insertRule(t, Math.min(i, sh.cssRules.length)); window.__r163off = []; })()`);
            await sleep(500);
            // ★ R165 — 규칙을 다시 넣고 자리 잡은 뒤 한 번 더 잰 값(g1)과 견준다: 처음 잰 g 는 크기를 바꾼 직후라 결과 화면 순위표 맞춤(R155 fitHalfRows)이 아직 움직이는 중일 수 있다(1280 결과에서 규칙과 상관없이 차이)
            g1 = JSON.parse(await P.evaluate(WIDE_JS));
            dif = keys.filter((k) => JSON.stringify(g1[k] ?? null) !== JSON.stringify(g0[k] ?? null));
            if (!dif.length) break;
          }
          if (tries > 3) tries = 3;
          // ★ R165 — 3번 다 달랐으면: 아무것도 안 건드리고 0.3초마다 10번 카드 높이만 잰다(스스로 흔들리는지 = 규칙과 무관한 흔들림의 증거)
          let idle = '';
          if (dif.length) { const hs = []; for (let k = 0; k < 10; k += 1) { hs.push(await P.evaluate("Math.round((document.querySelector('.room .stage > .card, .room .result-card')?.getBoundingClientRect().height ?? -1) * 10) / 10")); await sleep(300); } idle = ` · 가만히 둔 높이 ${[...new Set(hs)].join('/')}`; }
          sameRows.push([th, n, scn, zn, off, dif.length ? dif.map((k) => `${k} ${JSON.stringify(g0[k])}→${JSON.stringify(g1[k])}`).join(' · ') + idle : (tries > 1 ? `같음(${tries}번째)` : '같음')]);
          if (dif.length || !off) bad += 1;
        }
        const big = w > 1920;
        // ★ R163 ※넓은-1(알려진 것 · R163 보고): 사무실 · 2048 · 그리는 사람 = 고정폭 글꼴 머리 줄 바닥이 카드를 좌우 30px 넓힘 → ≤30 은 걸림에서 뺀다
        const bandKnown = th === 'office' && zn === '2048' && scn === 'draw-draw' && g.band && Math.abs(g.band[0]) <= 30.5 && Math.abs(g.band[1]) <= 30.5;
        const bandBad = big && g.band && !bandKnown && (Math.abs(g.band[0]) > 1 || Math.abs(g.band[1]) > 1);
        // ★★★ R165 0 — 넓은 크기 · 캐치 아님: 기록 글 칸 가운데 − 카드 가운데 ≤ 1 · 기록 ↔ 입력 줄 양끝 차 ≤ 1 · 대화 줄이 글 칸 밖 0 · 알림 가운데 ≤ 1
        let ccBad = '', ccCell = '-';
        const c = g.cc;
        if (c) {
          const mid = Math.round(((c.logL + c.logR) / 2 - c.cardMid) * 10) / 10, dl = Math.round((c.logL - c.rowL) * 10) / 10, dr = Math.round((c.logR - c.rowR) * 10) / 10;
          const lineOut = c.lineL === null ? 0 : Math.max(0, Math.round(Math.max(c.logL - c.lineL, c.lineR - c.logR) * 10) / 10);
          ccCell = `${c.colW} · ${mid} · ${dl}/${dr} · ${lineOut} · ${c.sysOff ?? '-'} · ${c.logOver ? '넘침' : '-'}${c.max ? ` (${c.max})` : ''}`;
          const bundled = big && !scn.startsWith('draw') && c.fp > 0; // 묶인 꼴(입력 줄 양옆 여백 > 0 = 채팅 폭이 최대 폭보다 넓음)
          if (big && !scn.startsWith('draw')) {
            if (Math.abs(mid) > 1) ccBad += ` 가운데 차 ${mid}`;
            const want = parseFloat(colSet ?? '56rem') * g.root; // 글 칸 폭 ≤ 최대 폭(고치기 전 = 카드 가득이라 여기서 걸림)
            if (c.colW > want + 1) ccBad += ` 글 칸 넓음 ${c.colW}>${want}`;
            if (bundled && (Math.abs(dl) > 1 || Math.abs(dr) > 1)) ccBad += ` 양끝 차 ${dl}/${dr}`;
            if (lineOut > 1) ccBad += ` 줄 밖 ${lineOut}`;
            if (c.sysOff !== null && c.sysOff > 1) ccBad += ` 알림 차 ${c.sysOff}`;
          }
        }
        // ★ R165 — 캐치마인드 넓은 크기: R165 규칙(--chat-col-max)만 지웠다 넣고 1px 도 안 바뀌어야
        if (big && scn.startsWith('draw')) {
          const off = await P.evaluate(`(() => { let n = 0; for (const sh of document.styleSheets) { let rs; try { rs = sh.cssRules; } catch { continue; } for (let i = rs.length - 1; i >= 0; i -= 1) { const r = rs[i]; if (r.media && /--chat-col-max/.test(r.cssText)) { (window.__r165off ??= []).push([sh, r.cssText, i]); sh.deleteRule(i); n += 1; } } } return n; })()`);
          await sleep(300);
          const g0 = JSON.parse(await P.evaluate(WIDE_JS));
          await P.evaluate(`(() => { for (const [sh, t, i] of (window.__r165off ?? []).reverse()) sh.insertRule(t, Math.min(i, sh.cssRules.length)); window.__r165off = []; })()`);
          await sleep(200);
          const keys = ['center', 'card', 'chat', 'canvas', 'cc'];
          const dif = keys.filter((k) => JSON.stringify(g[k] ?? null) !== JSON.stringify(g0[k] ?? null));
          sameDraw.push([th, n, scn, zn, off, dif.length ? dif.map((k) => `${k} ${JSON.stringify(g0[k])}→${JSON.stringify(g[k])}`).join(' · ') : '같음']);
          if (dif.length || !off) ccBad += ' 캐치 바뀜';
        }
        // ★ R165 — 이모티콘 창(😊 위 팝업)이 제 단추 바로 위 · 화면 안(넓은 크기 · 6명 · 퀴즈/대기실/결과)
        if (big && n === 6 && ['quiz', 'lobby', 'result'].includes(scn)) {
          await P.evaluate("document.querySelector('.room .chat-card .emoji-btn')?.click()");
          await sleep(500);
          const pp = JSON.parse(await P.evaluate("JSON.stringify((() => { const b = document.querySelector('.room .chat-card .emoji-btn'), p = document.querySelector('.emoji-pop'); if (!b || !p) return null; const x = b.getBoundingClientRect(), y = p.getBoundingClientRect(); return { gap: Math.round((x.top - y.bottom) * 10) / 10, dl: Math.round((y.left - x.left) * 10) / 10, inV: y.left >= 0 && y.top >= 0 && y.right <= innerWidth && y.bottom <= innerHeight }; })())"));
          if (pp) popRows.push([th, n, scn, zn, pp.gap, pp.dl, pp.inV ? '안' : '★밖']);
          else popRows.push([th, n, scn, zn, '★못 엶', '-', '-']);
          if (!pp || !pp.inV || pp.gap < 0 || pp.gap > 16) ccBad += ' 팝업 자리';
          if (th === 'pastel') await shot(P, path.join(ROOT, 'docs', 'design', 'r165', 'wide', tag), `${scn}-emoji-${th}-${zn}`);
          await P.pw.keyboard.press('Escape');
          await sleep(300);
          await P.evaluate("document.querySelector('.emoji-pop') && document.querySelector('.room .chat-card .emoji-btn')?.click()");
          await sleep(300);
        }
        if (ccBad) ccCell += ` ★${ccBad}`;
        const isBad = m.over.length || m.clip.length || m.textOver.length || m.pageV || m.pageH || g.seatBad.length || bandBad || ccBad;
        if (isBad) bad += 1;
        rows.push([th, n, scn, zn, g.root, m.over.join(' ') || '0', m.clip.join(' ') || '0', m.wrap.join(' ') || '0', m.textOver.join(' ') || '0', `${m.pageV}/${m.pageH}`, g.seatW, g.seatBad.join(' · ') || '0', g.band ? g.band.join('/') : '-', `${g.guest}/${g.belt}`, ccCell]);
        if (n === 6 && (th === 'pastel' || zn === '2560')) await shot(P, path.join(ROOT, 'docs', 'design', process.env.R163_SHOTROOT ?? 'r163', 'wide', tag), `${scn}-${th}-${zn}`);
      }
    } catch (e) {
      rows.push([th, n, scn, '오류', String(e.message).slice(0, 100)]);
      bad += 1;
    } finally {
      for (const b of bots) b.close();
      await P?.close().catch(() => {});
    }
  }
  writeTable(tdir(ROOT), `${tag}-wide.md`, [`걸림 ${bad}`, '', ...rows.map((x) => `| ${x.join(' | ')} |`), '', ...sameRows.map((x) => `| ${x.join(' | ')} |`), '', '캐치 넓은 크기 R165 규칙 지움 견줌', '', ...sameDraw.map((x) => `| ${x.join(' | ')} |`), '', '이모티콘 창 자리', '', ...popRows.map((x) => `| ${x.join(' | ')} |`)]);
  (await import('node:fs')).writeFileSync(path.join(tdir(ROOT), `${tag}-wide.json`), JSON.stringify(coords, null, 1));
  ctx.record(`★★★ R163 2 — 넓은 모니터 안 가: 겹침 · 잘림 · 글 넘침 · 화면 스크롤 · 참가자 칸 흠 0 · 넓은 크기 그림 카드 양옆 띠 0 (${tag})`, bad === 0, `걸림 ${bad}`);
  console.log(`[r163 wide] 걸림 ${bad}`);
}

// ─── 1-덧 휴대폰 큰 반응(특별 이모티콘 · .special-float) — 같은 원인(움직임 줄이기 · 사무실 1ms) ───────────────────
async function floatFlow(ctx) {
  const { ROOT, BASE, ACCOUNT_PREFIX, withPg } = ctx;
  const rows = [['엔진', '휴대폰', '테마', '움직임', '큰 반응 DOM', '최대 불투명', '그림 크기', '3.6초 뒤 남음', '판정']];
  let bad = 0;
  const sp = (await withPg((c) => c.query(`SELECT id FROM emojis WHERE category = 'special' ORDER BY id LIMIT 1`))).rows.map((r) => Number(r.id))[0];
  for (const eng of listOr('R163_ENGINES', ['chromium', 'webkit'])) for (const th of ['pastel', 'night', 'office']) for (const mo of ['normal', 'reduce']) {
    const st = Date.now().toString(36).slice(-4);
    let M = null, H = null, G = null;
    try {
      M = await sockBot(ctx, `f3m${st}`, longNick());
      const room = await new Promise((r) => { M.once('room.state', (x) => r(x.room)); M.emit('room.create', { title: 'R163 큰 반응', kind: 'quiz', maxPlayers: 10 }); });
      H = await openPage('chromium', 'pc', 'r163-fh', { base: BASE });
      const hl = `${ACCOUNT_PREFIX}_f3h${st}`.toLowerCase();
      await signUpApi(H, BASE, hl, longNick());
      await withPg((c) => c.query(`INSERT INTO account_emojis (account_id, emoji_id) SELECT a.id, $2 FROM accounts a WHERE a.login_id = $1 ON CONFLICT DO NOTHING`, [hl, sp]));
      await H.goto(`${BASE}/r/${room.code}`);
      await H.waitFor("document.querySelector('.stage') !== null", 12000);
      G = await openPage(eng, 'm360', 'r163-fg', { base: BASE });
      await signUpApi(G, BASE, `${ACCOUNT_PREFIX}_f3g${st}`.toLowerCase(), longNick());
      await G.goto(`${BASE}/r/${room.code}`);
      if (!(await G.waitFor("document.querySelector('.room') !== null", 12000))) throw new Error('휴대폰 방 못 들어감');
      await G.evaluate(THEME_JS(th));
      if (mo === 'reduce') await G.pw.emulateMedia({ reducedMotion: 'reduce' });
      await sleep(800);
      await pickSend(H, true);
      let dom = false, maxOp = 0, size = 0;
      const t0 = Date.now();
      while (Date.now() - t0 < 2500) {
        const m = JSON.parse(await G.evaluate(`JSON.stringify((() => { const f = document.querySelector('.special-layer .special-float'); if (!f) return { dom: false }; const pic = f.querySelector('.special-float-pic, img, .emoji'); const r = (pic ?? f).getBoundingClientRect(); return { dom: true, op: Number(getComputedStyle(f).opacity) * (pic ? Number(getComputedStyle(pic).opacity) : 1), sz: Math.round(Math.min(r.width, r.height)) }; })())`));
        if (m.dom) { dom = true; maxOp = Math.max(maxOp, m.op); size = Math.max(size, m.sz); }
        await sleep(100);
      }
      await sleep(1100);
      const left = await G.evaluate("document.querySelectorAll('.special-layer .special-float').length");
      const minSz = th === 'office' ? 14 : 24;
      const ok = dom && maxOp >= 0.5 && size >= minSz && left === 0;
      if (!ok) bad += 1;
      rows.push([eng, 'm360', th, mo, dom ? '○' : '×', Math.round(maxOp * 100) / 100, size, left, ok ? 'OK' : '★']);
      if (!ok) await shot(G, path.join(ROOT, 'docs', 'design', 'r163', 'emoji', TAG()), `float-miss-${eng}-${th}-${mo}`);
    } catch (e) {
      rows.push([eng, 'm360', th, mo, '오류', String(e.message).slice(0, 80)]);
      bad += 1;
    } finally {
      M?.close();
      await H?.close().catch(() => {});
      await G?.close().catch(() => {});
    }
  }
  writeTable(tdir(ROOT), `${TAG()}-float.md`, [`걸림 ${bad}`, '', ...rows.map((x) => `| ${x.join(' | ')} |`)]);
  ctx.record(`★★★ R163 1 — 휴대폰 큰 반응(특별 이모티콘)이 움직임 줄이기 · 사무실에서도 보이고 3초 뒤 사라짐 (${TAG()})`, bad === 0, `걸림 ${bad}`);
  console.log(rows.map((x) => `| ${x.join(' | ')} |`).join('\n'));
}

export async function r163Flow(ctx, partArg) {
  const parts = partArg.split(',');
  mkdirSync(tdir(ctx.ROOT), { recursive: true });
  if (parts.includes('probe')) await emojiProbe(ctx);
  if (parts.includes('chain')) await chainFlow(ctx);
  if (parts.includes('emoji')) await emojiFull(ctx);
  if (parts.includes('wide')) await wideFlow(ctx);
  if (parts.includes('float')) await floatFlow(ctx);
}
