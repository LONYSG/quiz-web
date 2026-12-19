// =============================================================================
// ★★★ R157 — 라이어 방장 [바로 투표](찬종 12-16 안 1) — 머리 줄 오른쪽 · 판 시계 바로 왼쪽 · 방장에게만 · 설명 · 토론 단계에만
//   `ui-check --r157=space|ui|coords|bot|look` · R157_TAG=before|after · 고치기 전 빌드 = CLIENT_DIST=tmp/r157/dist-before + UICHECK_SERVER_ENTRY=tmp/r157-srv/index.js
//   R143_ENGINE=chromium|webkit|both · 표 tmp/r157/<tag>-<part>[-suffix].md · 사진 docs/design/r157/look/<tag>/…
//
//   방 차림: 봇 M 이 방을 만들고 봇이 들어온 뒤 사람(검사 페이지)이 들어온다. 역할:
//     host = 사람이 방장(M 이 판 전에 방장을 넘김) · 참가자(시민) / host-liar = 방장 · 라이어 / guest = 봇 M 이 방장 · 사람은 참가자 /
//     spec-host = 판이 시작된 뒤 들어온 구경꾼에게 방장을 넘김(판에 안 낀 방장)
//   사람이 방장일 때 검사 손잡이(liar.testStep 등 — 방장만 받음)는 사람 페이지의 소켓으로 보낸다(웹소켓을 붙잡는 첫 스크립트 · 42[이름, 값]).
// =============================================================================
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { randomInt } from 'node:crypto';
import { ENVS, kb, openPage, shot, signUpApi, writeTable } from './ui-check-pw.mjs';
import { engines } from './ui-check-r143.mjs';
import { sockBot } from './ui-check-r139.mjs';

export const TAG = () => process.env.R157_TAG ?? 'after';
export const tdir = (ROOT) => path.join(ROOT, 'tmp', 'r157');
export const sdir = (ROOT, sub = TAG()) => path.join(ROOT, 'docs', 'design', 'r157', 'look', sub);
export const SUF = () => (process.env.R157_SUFFIX ? `-${process.env.R157_SUFFIX}` : '');
export const listOr = (k, def) => (process.env[k] ? process.env[k].split(',') : def);
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ROOM_MS = 14 * 60 * 1000;
export const within = (p, ms, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(`${what} 시간 넘음`)), ms).unref?.())]);

// 닉네임 — 한글 10자(가장 긴 닉네임) · 실행마다 무작위 시작 + 차례(가입 409 겹침 막기 — R153 · R156 함정)
const HANGUL = '가나다라마바사아자차카타파하거너더러머버서어저처커터퍼허';
let nickN = randomInt(0, 20000);
export const nick10 = () => { const L = HANGUL.length; const t = nickN % (L * L * L); nickN += 1; return `가장긴닉네임열${HANGUL[Math.floor(t / (L * L))]}${HANGUL[Math.floor(t / L) % L]}${HANGUL[t % L]}`; };
let stampN = 0;
const stamp = () => { stampN += 1; return `${stampN.toString(36)}${randomInt(0, 46656).toString(36)}`; };

// 웹소켓 붙잡기(첫 스크립트) — 사람 페이지가 방장일 때 검사 손잡이를 보낸다
const WS_CAP = `(() => { const W = window.WebSocket; if (!W || window.__wsCap) return; window.__wsCap = 1;
  const F = function (...a) { const s = new W(...a); window.__ws = s; return s; };
  F.prototype = W.prototype; F.CONNECTING = 0; F.OPEN = 1; F.CLOSING = 2; F.CLOSED = 3; window.WebSocket = F; })()`;
export const pageEmit = (P, ev, data = {}) => P.evaluate(`(() => { const w = window.__ws; if (!w || w.readyState !== 1) return false; w.send('42' + ${JSON.stringify(JSON.stringify([ev, data]))}); return true; })()`);

export const THEME_JS = (th) => `(() => { try { localStorage.setItem('qw.theme.v1', '${th}'); } catch {} document.documentElement.dataset.theme = '${th}'; window.dispatchEvent(new CustomEvent('qw:theme', { detail: '${th}' })); document.querySelectorAll('.toast').forEach((t) => (t.style.visibility = 'hidden')); return document.documentElement.dataset.theme; })()`;

/** 크기 — 이름 · 환경(터치 · 화소 배율이 같은 묶음끼리 한 페이지에서 창 크기만 바꿈) */
export const SIZES = [
  { n: 'fold-c', env: 'fold-c', w: 344, h: 882, grp: 'phone' },
  { n: 'm360s', env: 'm360s', w: 360, h: 600, grp: 'phone' },
  { n: 'm360', env: 'm360', w: 360, h: 640, grp: 'phone' },
  { n: 'm390', env: 'm390', w: 390, h: 844, grp: 'phone' },
  { n: 'ipadmini-p', env: 'ipadmini-p', w: 744, h: 1003, grp: 'tablet' },
  { n: 'ipadmini-l', env: 'ipadmini-l', w: 1133, h: 614, grp: 'tablet' },
  { n: 'pc', env: 'pc', w: 1280, h: 720, grp: 'pc' },
  { n: 'pc1920', env: 'pc', w: 1920, h: 1080, grp: 'pc' },
  // ★★★ R161 5-1 — 넓은 모니터(QHD 150% · 125% · 100% · 4K)
  { n: 'q150', env: 'pc', w: 1707, h: 960, grp: 'pc' },
  { n: 'q125', env: 'pc', w: 2048, h: 1152, grp: 'pc' },
  { n: 'qhd', env: 'pc', w: 2560, h: 1440, grp: 'pc' },
  { n: 'uhd', env: 'pc', w: 3840, h: 2160, grp: 'pc' },
];
export const sizesOf = () => (process.env.R157_SIZES ? SIZES.filter((s) => process.env.R157_SIZES.split(',').includes(s.n)) : SIZES);
const kbOf = (s) => ENVS[s.env]?.kb ?? 0;

/** 창 크기 + 키보드(휴대폰 · 태블릿) */
export async function sizeKb(P, s, kbOn) {
  await kb(P, 0, 0);
  const vp = P.pw.viewportSize();
  if (vp.width !== s.w || vp.height !== s.h) await P.pw.setViewportSize({ width: s.w, height: s.h });
  await sleep(300);
  if (kbOn && kbOf(s)) {
    await P.pw.evaluate("(() => { const i = document.querySelector('[data-chat-input]'); if (i && !i.disabled) i.focus({ preventScroll: true }); })()");
    await sleep(120);
    await kb(P, kbOf(s));
  } else {
    await P.pw.evaluate('document.activeElement?.blur()');
  }
  await sleep(450);
}

/**
 * 방 차림 — role: host | host-liar | guest | spec-host · N = 참가자 수(사람 포함 · spec-host 는 사람 빼고) · laps 1|2 · mode basic|fool
 *   돌려줌: { M, bots, P, hId, liarId, hostEmit(ev, data), lv(), close }
 */
export async function room157(ctx, { eng, env, N = 4, role = 'host', laps = 1, mode = 'basic', rounds = 2, first = 'human', chat = 6 }) {
  const { BASE, ACCOUNT_PREFIX } = ctx;
  const st = stamp();
  const M = await sockBot(ctx, `r7m${st}`, nick10());
  const room = await within(new Promise((r) => { M.once('room.state', (s) => r(s.room)); M.emit('room.create', { title: 'R157', kind: 'liar', maxPlayers: 10 }); }), 15000, '방 만들기');
  const bots = [M];
  const nb = role === 'spec-host' ? Math.min(N - 1, 8) : N - 2;
  for (let i = 0; i < nb; i += 1) { const b = await sockBot(ctx, `r7${i}${st}`, nick10()); b.emit('room.join', { roomId: room.code }); bots.push(b); await sleep(60); }
  for (const b of bots) b.on('liar.state', (p) => (b.lv = p?.liar));
  const P = await openPage(eng, env, `r157-${eng}-${env}`, { base: BASE });
  await P.ctx.addInitScript(WS_CAP);
  await signUpApi(P, BASE, `${ACCOUNT_PREFIX}_r7h${st}`.toLowerCase(), nick10());
  const go = async () => { for (let k = 0; k < 2; k += 1) { await P.goto(`${BASE}/r/${room.code}`); if (await P.waitFor("document.querySelector('.stage') !== null", 12000)) { await sleep(400); return; } } throw new Error('방에 못 들어감'); };
  const hId = await P.ctx.request.get(`${BASE}/api/auth/me`).then((r) => r.json()).then((j) => j?.account?.accountId ?? null);
  if (!hId) throw new Error('사람 계정 id 못 받음');
  if (role !== 'spec-host') await go();
  for (let i = 0; i < chat; i += 1) { bots[1 + (i % Math.max(1, bots.length - 1))]?.emit('chat.send', { text: `채팅 ${i + 1} 바로 투표 확인`, epoch: null }); await sleep(50); }
  const pageHost = role === 'host' || role === 'host-liar';
  if (pageHost) {
    M.emit('host.transfer', { accountId: hId });
    if (!(await P.waitFor('window.__ws && window.__ws.readyState === 1', 6000))) throw new Error('웹소켓 못 잡음');
    await sleep(500);
  }
  let hostIsPage = pageHost;
  const hostEmit = async (ev, data = {}) => { if (hostIsPage) return pageEmit(P, ev, data); M.emit(ev, data); return true; };
  await hostEmit('lobby.updateSettings', { questionCount: 5, mode: 'liar', minigameRounds: rounds, liarMode: mode, liarLaps: laps });
  await sleep(450);
  await hostEmit('game.start', {});
  { const t0 = Date.now(); while (!M.lv && Date.now() - t0 < 10000) await sleep(100); }
  if (!M.lv) throw new Error('라이어 판 안 열림(봇)');
  const liarId = role === 'host-liar' ? hId : bots.at(-1).snap?.me?.accountId;
  await hostEmit('liar.testNextLiar', { target: liarId });
  if (first) await hostEmit('liar.testFirstSpeaker', { target: first === 'human' && role !== 'spec-host' ? hId : bots[1]?.snap?.me?.accountId });
  if (role === 'spec-host') {
    await go();
    M.emit('host.transfer', { accountId: hId });
    if (!(await P.waitFor('window.__ws && window.__ws.readyState === 1', 6000))) throw new Error('웹소켓 못 잡음');
    hostIsPage = true;
    await sleep(500);
  }
  if (!(await P.waitFor("document.querySelector('.liar-card') !== null", 15000))) throw new Error('라이어 판 안 열림(화면)');
  return {
    M, bots, P, hId, liarId, room, hostEmit,
    lv: () => M.lv,
    close: async () => { for (const b of bots) b.close(); await P.close(); },
  };
}

/** 단계까지 걸어가기 — want: describe(첫 차례) | describe2(둘째 차례) | spotlight | discuss | vote | defense … · 설명은 봇 · 사람이 짧게 냄 */
export async function walkTo(R, want, { say = '빨갛고 달아요' } = {}) {
  const { M, P, hId, bots, hostEmit } = R;
  const until = Date.now() + 90_000;
  let turns = 0;
  while (Date.now() < until) {
    const v = M.lv;
    if (!v) { await sleep(150); continue; }
    if (v.phase === want && (want !== 'describe' || true)) {
      if (want === 'describe' && R.wantTurn !== undefined && v.order.indexOf(v.turn) !== R.wantTurn) { /* 다음 차례로 */ } else return v;
    }
    if (v.phase === 'assign' || v.phase === 'spotlight') { await hostEmit('liar.testStep', {}); await sleep(450); continue; }
    if (v.phase === 'describe') {
      const prev = `${v.lap}:${v.turn}:${v.phase}`;
      if (v.turn === hId) {
        await P.evaluate("document.querySelector('[data-chat-input]')?.focus()");
        await P.pw.keyboard.insertText(say);
        await P.pw.keyboard.press('Enter');
      } else {
        const b = bots.find((x) => x.snap?.me?.accountId === v.turn);
        if (b) b.emit('chat.send', { text: say, epoch: null });
        else await hostEmit('liar.testStep', {});
      }
      turns += 1;
      const t0 = Date.now();
      while (Date.now() - t0 < 6000) { const w = M.lv; if (w && `${w.lap}:${w.turn}:${w.phase}` !== prev) break; await sleep(120); }
      continue;
    }
    if (v.phase === 'discuss') { await hostEmit('liar.testStep', {}); await sleep(450); continue; }
    if (v.phase === 'vote' || v.phase === 'revote') {
      // 다 같이 라이어를 찍는다(변론으로)
      for (const b of bots) { const me = b.snap?.me?.accountId; const t = v.participants.find((a) => a !== me && a === R.liarId) ?? v.participants.find((a) => a !== me); if (me && v.participants.includes(me)) b.emit('liar.vote', { target: t }); }
      await sleep(600);
      if (M.lv?.phase === v.phase) await hostEmit('liar.testStep', {});
      await sleep(450);
      continue;
    }
    await hostEmit('liar.testStep', {});
    await sleep(450);
  }
  throw new Error(`${want} 못 감(${M.lv?.phase})`);
}

// ── 머리 줄 잼 — 줄 하나의 칸마다 좌표 · 빈 폭(spacer) · 틈 · 줄 수 · 단추
export const HEAD_JS = `JSON.stringify((() => {
  const vis = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden';
  const card = document.querySelector('.center-main > .liar-card') || document.querySelector('.liar-card');
  const head = card?.querySelector('.liar-head');
  if (!head) return { ok: false };
  const r1 = (v) => Math.round(v * 10) / 10;
  const bx = (e) => { const r = e.getBoundingClientRect(); return { l: r1(r.left), t: r1(r.top), w: r1(r.width), h: r1(r.height), r: r1(r.right), b: r1(r.bottom), cy: r1(r.top + r.height / 2) }; };
  const kids = [...head.children].filter(vis).map((e) => ({ k: (e.className && typeof e.className === 'string' ? e.className.split(' ').filter((c) => !['mono', 'on', 'chip'].includes(c))[0] : e.tagName.toLowerCase()) || e.tagName.toLowerCase(), txt: (e.innerText || '').trim().slice(0, 14), sw: e.scrollWidth, cw: e.clientWidth, ...bx(e) }));
  const hb = bx(head);
  const spacer = head.querySelector('.mg-spacer');
  const clock = head.querySelector('[data-play-clock], .liar-left');
  const btn = head.querySelector('[data-liar-host-vote]');
  const cs = getComputedStyle(head);
  const tops = [...new Set(kids.map((k) => Math.round(k.cy)))];
  const gaps = [];
  for (let i = 1; i < kids.length; i += 1) gaps.push(r1(kids[i].l - kids[i - 1].r));
  const se = document.scrollingElement;
  return {
    ok: true, phase: card.dataset.liarPhase, mobile: card.classList.contains('m'), theme: document.documentElement.dataset.theme || 'pastel',
    head: hb, gap: parseFloat(cs.columnGap) || 0, spacer: spacer ? r1(spacer.getBoundingClientRect().width) : null,
    clock: clock ? bx(clock) : null, btn: btn ? { ...bx(btn), label: vis(btn.querySelector('.liar-hv-label')) , aria: btn.getAttribute('aria-label'), dis: btn.disabled, pressed: btn.getAttribute('aria-pressed') } : null,
    kids, gaps, lines: tops.length > 1 && Math.max(...tops) - Math.min(...tops) > 4 ? 2 : 1,
    shrunk: kids.filter((k) => k.sw > k.cw + 1 && k.k !== 'mg-spacer').map((k) => k.k),
    pageV: Math.max(0, se.scrollHeight - innerHeight), pageH: Math.max(0, se.scrollWidth - innerWidth), winY: Math.round(scrollY),
  };
})())`;

/** 가장 긴 머리 줄로 바꿔 끼우기(글자만 — R153 DOM 바꿔 끼우기): "10 / 10판" · 바보형 딱지(없으면 넣음) · 시계 세 자리(검사 서버 LIAR_SCALE 20 이라 대개 이미 세 자리) */
export const LONGEST_JS = `(() => {
  const head = document.querySelector('.liar-card .liar-head');
  if (!head) return false;
  const round = head.querySelector('.liar-round');
  if (round) round.textContent = '10 / 10판';
  if (!head.querySelector('.liar-mode-chip') && round) { const c = document.createElement('span'); c.className = 'chip liar-mode-chip'; c.dataset.liarMode = 'fool'; c.dataset.r157Fake = '1'; c.textContent = '바보형'; round.after(c); }
  const clk = head.querySelector('[data-play-clock]');
  if (clk && clk.firstChild && clk.firstChild.nodeType === 3 && !/^\\d{3}/.test(clk.textContent)) clk.firstChild.data = '600';
  return true;
})()`;

// ── 1단계 — 머리 줄 빈 폭(고치기 전) → tmp/r157/a-space.md
async function partSpace(ctx) {
  const { ROOT } = ctx;
  const rows = ['| 엔진 | 크기 | 테마 | 단계 | 머리 줄 폭 | 칸(왼→오 · 폭) | 틈 | 빈 폭(spacer) | 줄 | 글 단추 어림(폭) | 아이콘 단추(폭) | 들어감 |', '|---|---|---|---|---|---|---|---|---|---|---|---|'];
  const data = [];
  for (const eng of engines()) for (const grp of ['phone', 'tablet', 'pc']) {
    const sz = sizesOf().filter((s) => s.grp === grp);
    if (!sz.length) continue;
    let R = null;
    try {
      await within((async () => {
        R = await room157(ctx, { eng, env: sz[0].env, N: 4, role: 'host', laps: 2, mode: 'fool' });
        for (const want of ['describe', 'discuss']) {
          await walkTo(R, want);
          await sleep(1800);
          for (const th of ['pastel', 'night', 'office']) {
            await R.P.evaluate(THEME_JS(th));
            for (const s of sz) {
              await sizeKb(R.P, s, false);
              await R.P.evaluate(LONGEST_JS);
              await sleep(250);
              // 글 단추 어림 = [넘기기] 꼴(0.88rem · 700 · 안쪽 14 · 아이콘 1em + 틈 4 · 테두리) — 머리 줄 안에 같은 꼴의 시험 단추를 잠깐 넣어 잰다(잰 뒤 뺌)
              const est = JSON.parse(await R.P.evaluate(`JSON.stringify((() => {
                const head = document.querySelector('.liar-card .liar-head');
                const mk = (txt) => { const b = document.createElement('button'); b.type = 'button'; b.style.cssText = 'margin:0;padding:0 14px;font-size:0.88rem;display:inline-flex;align-items:center;gap:4px;flex:0 0 auto;position:absolute;visibility:hidden;'; b.innerHTML = '<svg width="1em" height="1em" viewBox="0 0 24 24"></svg>' + txt; head.appendChild(b); const w = b.getBoundingClientRect().width; b.remove(); return Math.round(w * 10) / 10; };
                return { text: mk('바로 투표'), icon: mk('') };
              })())`));
              const H = JSON.parse(await R.P.evaluate(HEAD_JS));
              const need = est.text + (H.gap || 8);
              const fits = H.spacer !== null && H.spacer >= need;
              data.push({ eng, size: s.n, theme: th, phase: H.phase, H, est, fits });
              rows.push(`| ${eng} | ${s.n} ${s.w}×${s.h} | ${th} | ${H.phase} | ${H.head.w} | ${H.kids.map((k) => `${k.k}${k.txt ? `「${k.txt}」` : ''} ${k.w}`).join(' · ')} | ${H.gaps.join('/')} | **${H.spacer}** | ${H.lines} | ${est.text} (+틈 ${H.gap} = ${Math.round(need * 10) / 10}) | ${est.icon} | ${fits ? '글 + 아이콘' : '아이콘만'} |`);
            }
          }
          await R.P.evaluate(THEME_JS('pastel'));
        }
      })(), ROOM_MS, '방 하나');
    } catch (e) {
      rows.push(`| ${eng} | ${grp} | — | 오류 ${String(e.message).slice(0, 100)} | | | | | | | | 미측정 |`);
    } finally {
      await R?.close().catch(() => {});
    }
  }
  rows.unshift('R157 1단계 — 머리 줄 빈 폭(고치기 전 빌드 · 가장 긴 상태 = "10 / 10판" · 바보형 · 2바퀴 딱지(설명) · 시계 세 자리) · 방장 화면(고치기 전이라 단추 없음)', '', '빈 폭 = .mg-spacer 폭(머리 줄의 남는 자리) · 글 단추 어림 = [넘기기] 꼴로 "바로 투표" + 아이콘을 잰 폭 · 들어감 = 빈 폭 ≥ 단추 + 틈', '');
  writeTable(tdir(ROOT), `a-space${SUF()}.md`, rows);
  mkdirSync(tdir(ROOT), { recursive: true });
  writeFileSync(path.join(tdir(ROOT), `a-space${SUF()}.json`), JSON.stringify(data));
  console.log(`[r157 space] 칸 ${data.length}`);
  ctx.record?.('R157 1단계 머리 줄 빈 폭', data.length > 0, `칸 ${data.length}`);
}

export async function r157Flow(ctx, part) {
  const parts = part.split(',');
  if (parts.includes('space')) await partSpace(ctx);
  for (const p of parts.filter((x) => x !== 'space')) {
    const m = await import('./ui-check-r157b.mjs');
    await m.run(ctx, p);
  }
}
