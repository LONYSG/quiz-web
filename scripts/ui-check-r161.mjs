// =============================================================================
// ★★★ R161 — 찬종 PC 플레이 피드백 묶음(`ui-check --r161=ime[,…]`)
//
// ime — 한/영 키 먹통 재현 장치(진짜 윈도 한글 입력기 · 운영체제 키 입력)
//   · 화면에 뜨는 진짜 크롬 · 엣지(엔진 'chrome-h' · 'msedge-h' — ui-check-pw.mjs launch) + scripts/ime-rig/keys.cs(SendInput)
//   · ★ 키 하나를 넣기 직전마다 앞 창이 이 검사가 띄운 브라우저 pid 인지 keys.exe 가 확인한다(아니면 넣지 않고 3 · 여기서는 몇 번 다시 앞으로 → 그래도 안 되면 그 시도는 "못 잼")
//   · 판정: 길을 지난 뒤 "rk␣" 를 쳐서 채팅 칸에 '가' 가 들어오는가 → 아니면 한/영 → rk␣ → 또 한/영 → rk␣(사람이 하는 그대로). 셋 다 라틴 글자면 ★먹통
//   · R161_IME_ENGINES=chrome-h,msedge-h · R161_IME_N(길마다 횟수 · 기본 3) · R161_IME_SCENES=guesser,drawer,liar,quiz,solo · R161_IME_PATHS=…
//   · 표 tmp/r161/<tag>-ime.md
// =============================================================================
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { ENVS, kbDown, kbUp, openPage, shot, signUpApi, writeTable } from './ui-check-pw.mjs';
import { rig, goScene } from './ui-check-r143.mjs';
import { openScene } from './ui-check-r146.mjs';
import { BREAK_JS, longNick } from './ui-check-r145.mjs';
import { room157, walkTo, pageEmit, THEME_JS } from './ui-check-r157.mjs';

export const TAG = () => process.env.R161_TAG ?? 'after';
const tdir = (ROOT) => path.join(ROOT, 'tmp', 'r161');
const listOr = (k, def) => (process.env[k] ? process.env[k].split(',') : def);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ─── 운영체제 키 ────────────────────────────────────────────────────────────
let KEYS = null;
const keysExe = (ROOT) => {
  if (KEYS) return KEYS;
  KEYS = path.join(ROOT, 'tmp', 'r161', 'keys.exe');
  try {
    execFileSync('powershell', ['-NoProfile', '-c', `& C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe /nologo /out:${KEYS} ${path.join(ROOT, 'scripts', 'ime-rig', 'keys.cs')}`], { encoding: 'utf8' });
  } catch (e) {
    throw new Error(`keys.exe 빌드 실패: ${e.stdout ?? e.message}`);
  }
  return KEYS;
};
const kx = (...a) => {
  try {
    return { code: 0, out: execFileSync(KEYS, a.map(String), { encoding: 'utf8' }).trim() };
  } catch (e) {
    return { code: e.status ?? 1, out: String(e.stdout ?? '').trim() };
  }
};
/** 앞으로 가져오기(몇 번) — 찬종이 다른 창을 쓰는 중이면 실패 → 기다렸다 다시 */
async function front(pid) {
  for (let i = 0; i < 6; i += 1) {
    if (kx('front', pid).code === 0) return true;
    await sleep(i < 3 ? 1500 : 20000);
  }
  return false;
}
/** 키 보내기 — 앞 창이 아니면(3) 앞으로 가져와 남은 토큰을 다시(이미 들어간 키는 다시 안 넣는다) */
async function send(pid, ...tokens) {
  let rest = tokens;
  for (let i = 0; i < 4 && rest.length; i += 1) {
    const r = kx('send', pid, ...rest);
    if (r.code === 0) return true;
    const m = /notfg at (\d+)/.exec(r.out);
    if (!m) return false;
    rest = rest.slice(Number(m[1]) - 2);
    if (!(await front(pid))) return false;
  }
  return rest.length === 0;
}
/** 요소 가운데(또는 dx/dy)를 진짜 마우스로 누름 */
async function osClick(P, sel, { dx = null, dy = null } = {}) {
  const pt = await P.pw.evaluate(`(() => {
    const el = [...document.querySelectorAll(${JSON.stringify(sel)})].find((e) => e.getClientRects().length);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const d = devicePixelRatio;
    const x = r.left + (${dx === null ? 'r.width / 2' : dx});
    const y = r.top + (${dy === null ? 'r.height / 2' : dy});
    return [Math.round((screenX + (outerWidth - innerWidth) / 2 + x) * d), Math.round((screenY + outerHeight - innerHeight - (outerWidth - innerWidth) / 2 + y) * d)];
  })()`);
  if (!pt) return false;
  for (let i = 0; i < 3; i += 1) {
    const r = kx('click', P.osPid, pt[0], pt[1]);
    if (r.code === 0) return true;
    if (!(await front(P.osPid))) return false;
  }
  return false;
}
const IME = (P) => kx('ime', P.osPid).out;

// ─── 채팅 칸 글 재기 ────────────────────────────────────────────────────────
const CHAT = '[data-chat-input], [data-solo-input]';
const val = (P) => P.pw.evaluate(`(document.querySelector(${JSON.stringify(CHAT)})?.value ?? '')`);
const focusName = (P) => P.pw.evaluate(`(() => { const a = document.activeElement; if (!a || a === document.body) return 'body'; return a.tagName.toLowerCase() + (a.dataset.chatInput !== undefined ? '[chat]' : a.dataset.soloInput !== undefined ? '[solo]' : a.className ? '.' + String(a.className).split(' ')[0] : ''); })()`);
async function clearChat(P) {
  await P.setInput(CHAT.split(', ')[0], '').catch(() => {});
  await P.pw.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(CHAT)}); if (!el || !el.value) return; const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value'); d.set.call(el, ''); el.dispatchEvent(new Event('input', { bubbles: true })); })()`);
}
/** rk + 스페이스(조합 확정) → 채팅 칸에 늘어난 글 */
async function typeRk(P, pre = []) {
  const before = await val(P);
  const ok = await send(P.osPid, ...pre, 'r', 'k', 'WAIT:120', 'SPACE', 'WAIT:180');
  const after = await val(P);
  const d = after.startsWith(before) ? after.slice(before.length).trim() : `?${after.slice(-6)}`;
  return ok ? d : '못넣음';
}
async function ensureHangul(P) {
  await osClick(P, CHAT, { dx: 30 });
  await sleep(150);
  let d = await typeRk(P);
  if (d !== '가') d = await typeRk(P, ['HANGUL', 'WAIT:150']);
  await clearChat(P);
  return d === '가';
}

// ─── 길 ─────────────────────────────────────────────────────────────────────
// 각 길: { id, scenes, note, run(P, r) } — run 이 끝나면 사람이 하는 그대로 rk 를 친다(채팅 칸을 다시 누르지 않고 → 안 들어가면 채팅 칸을 누르고)
const cdp = (P, sel) => P.pw.evaluate(`(() => { const el = [...document.querySelectorAll(${JSON.stringify(sel)})].find((e) => e.getClientRects().length && !e.disabled); if (!el) return false; el.click(); return true; })()`);
const PATHS = [
  { id: 'base', scenes: '*', note: '방 들어옴 → 채팅 칸 → 한/영 → rk', run: async () => {} },
  { id: 'enter-send', scenes: '*', note: '한글로 치고 Enter 로 보냄 → 곧장 다시 침', run: async (P) => { await send(P.osPid, 'r', 'k', 'ENTER', 'WAIT:60', 'ENTER', 'WAIT:250'); } },
  { id: 'enter-fast', scenes: '*', note: '조합 중 Enter 한 번 → 곧장 rk(setDraft("") 가 조합과 겹침)', run: async (P) => { await send(P.osPid, 's', 'k', 'ENTER', 'ENTER'); } },
  { id: 'os-tool', scenes: 'drawer', note: '그리는 사람: 도구 단추(진짜 마우스)', run: async (P) => { await osClick(P, '[data-draw-tool="eraser"], [data-draw-tool]'); await sleep(150); await osClick(P, '[data-draw-tool="pen"], [data-draw-tool]'); } },
  { id: 'os-canvas', scenes: 'drawer', note: '그리는 사람: 그림판 누름(진짜 마우스)', run: async (P) => { await osClick(P, '[data-draw-canvas]'); } },
  { id: 'reroll-cancel', scenes: 'drawer', note: '다른 제시어 → 묻는 창 [취소](그림이 있을 때) → 그대로 침', run: async (P) => { await osClick(P, '[data-draw-canvas]', { dx: 60, dy: 60 }); await sleep(200); await osClick(P, '[data-draw-reroll]'); await sleep(400); await P.click('취소'); await sleep(300); } },
  { id: 'giveup-cancel', scenes: 'drawer', note: '[포기] → 묻는 창 [취소] → 그대로 침', run: async (P) => { await osClick(P, '[data-draw-giveup-btn]'); await sleep(400); await P.click('취소'); await sleep(300); } },
  { id: 'os-chatlog', scenes: '*', note: '채팅 기록을 누름(진짜 마우스)', run: async (P) => { await osClick(P, '.chat-log'); } },
  { id: 'os-seat', scenes: 'guesser,drawer,quiz,liar', note: '참가자 칸을 누름(tabIndex)', run: async (P) => { await osClick(P, '.seat-card:not(.empty)'); await sleep(200); await send(P.osPid, 'ESC', 'WAIT:200'); } },
  { id: 'os-head', scenes: '*', note: '머리 줄(방 제목)을 누름', run: async (P) => { await osClick(P, '.room-head, .solo-head, .top-bar'); } },
  { id: 'os-board', scenes: '*', note: '판 글(문제 · 제시어 · 설명 표)을 누름', run: async (P) => { await osClick(P, '.q-text, .draw-word, .draw-hint, .liar-card, [data-solo-q] .q-text'); } },
  { id: 'hangul-away', scenes: '*', note: '초점이 채팅 칸 밖(판 글)일 때 한/영 → 채팅 칸 누름', run: async (P) => { await osClick(P, '.chat-log, .q-text, .liar-card, .draw-hint, [data-chat-log]'); await sleep(150); await send(P.osPid, 'HANGUL', 'WAIT:200'); await osClick(P, CHAT, { dx: 30 }); } },
  { id: 'alt', scenes: '*', note: 'Alt 만 눌렀다 뗌 → 그대로 침', run: async (P) => { await send(P.osPid, 'ALT', 'WAIT:300'); } },
  { id: 'alt-click', scenes: '*', note: 'Alt 눌렀다 뗌 → 채팅 칸 누름', run: async (P) => { await send(P.osPid, 'ALT', 'WAIT:300'); await osClick(P, CHAT, { dx: 30 }); } },
  { id: 'alt1', scenes: 'guesser,quiz,liar', note: 'Alt+1(이모티콘) → 그대로 침', run: async (P) => { await send(P.osPid, 'ALT+1', 'WAIT:400'); } },
  { id: 'alts', scenes: 'quiz,guesser', note: 'Alt+S(넘기기) → 그대로 침', run: async (P) => { await send(P.osPid, 'ALT+s', 'WAIT:400'); } },
  { id: 'solo-alt1', scenes: 'solo', note: '혼자 하기 Alt+1(힌트) → 그대로 침', run: async (P) => { await send(P.osPid, 'ALT+1', 'WAIT:500'); } },
  { id: 'emoji-pick', scenes: 'guesser,quiz,liar', note: '😊 창을 열어 이모티콘 넣기 → 그대로 침', run: async (P) => { await osClick(P, '.emoji-btn'); await sleep(400); await osClick(P, '.emoji-grid .emoji-cell'); await sleep(300); } },
  { id: 'esc', scenes: '*', note: '판 글 누름 → Esc(채팅 칸으로) → 그대로 침', run: async (P) => { await osClick(P, '.q-text, .draw-hint, .liar-card, .chat-log'); await sleep(150); await send(P.osPid, 'ESC', 'WAIT:200'); } },
  { id: 'compose-phase', scenes: 'liar', note: '라이어: 조합 중("ㄱ")에 단계가 바뀜(placeholder · maxLength · focus)', run: async (P, r) => { await send(P.osPid, 'r', 'WAIT:100'); r.M.emit('liar.testStep', {}); await sleep(900); await send(P.osPid, 'SPACE', 'WAIT:100'); await clearChat(P); } },
  { id: 'compose-q', scenes: 'quiz', note: '퀴즈: 조합 중에 다음 문제', run: async (P, r) => { await send(P.osPid, 'r', 'WAIT:100'); for (const b of r.bots) b.emit('skip.vote', {}); await sleep(2500); await send(P.osPid, 'SPACE', 'WAIT:100'); await clearChat(P); } },
  // ★ 숫자 칸(inputMode="numeric") — 윈도 크롬은 이 칸에 입력기 범위 "숫자"를 알려 한글 입력기를 영문으로 돌린다(가설 · 잰다)
  { id: 'settings-numeric', scenes: 'lobby', note: '방장: 방 설정 숫자 칸(문제 수)에 숫자 → 채팅 칸 누름', run: async (P) => { await osClick(P, '.count-input', { dx: 10 }); await send(P.osPid, '1', '0', 'WAIT:250'); await osClick(P, CHAT, { dx: 30 }); } },
  { id: 'settings-numeric-hangul', scenes: 'lobby', note: '방장: 숫자 칸에서 한/영 누르고 숫자 → 채팅 칸 누름', run: async (P) => { await osClick(P, '.count-input', { dx: 10 }); await send(P.osPid, 'HANGUL', 'WAIT:150', '1', '0', 'WAIT:250'); await osClick(P, CHAT, { dx: 30 }); } },
  { id: 'home-code', scenes: 'quiz', note: '첫 화면 ☰ → 방 코드로 입장(숫자 칸 · 자동 초점)에 6자리 → 방 → 판 → 채팅', run: async (P, r) => {
    await P.goto(P.base + '/');
    await P.waitFor("document.querySelector('#gb-menu-btn') !== null", 10000);
    await P.evaluate("document.querySelector('#gb-menu-btn')?.click()");
    await sleep(400);
    await P.evaluate("document.querySelector('[data-menu=code]')?.click()");
    await P.waitFor("document.querySelector('#join-code') !== null", 5000);
    await sleep(300);
    await osClick(P, '#join-code', { dx: 20 });
    await send(P.osPid, ...String(r.room.code).split(''), 'WAIT:300');
    await P.waitFor("document.querySelector('[data-chat-input]') !== null", 12000);
    await sleep(800);
  } },
  { id: 'resize', scenes: '*', note: '창 크기 바꿈', run: async (P) => { await P.pw.evaluate('0'); const s = await P.pw.evaluate('[outerWidth, outerHeight]'); await P.pw.context().newCDPSession(P.pw).then(async (c) => { const { windowId } = await c.send('Browser.getWindowForTarget'); await c.send('Browser.setWindowBounds', { windowId, bounds: { width: s[0] - 200, height: s[1] - 100 } }); await sleep(500); await c.send('Browser.setWindowBounds', { windowId, bounds: { width: s[0], height: s[1] } }); }); await sleep(500); } },
  { id: 'fullscreen', scenes: '*', note: 'F11 전체 화면 들어갔다 나옴', run: async (P) => { await send(P.osPid, 'F11', 'WAIT:1200', 'F11', 'WAIT:1200'); } },
];

async function openFor(ctx, eng, scn) {
  if (scn === 'solo') {
    const s = await openScene(ctx, eng, 'pc', 'solo');
    return { P: s.P, r: null, close: s.close, ok: s.ok };
  }
  const kind = scn === 'liar' ? 'liar' : scn === 'quiz' || scn === 'lobby' ? 'quiz' : 'draw';
  const r = await rig(ctx, { kind, n: kind === 'liar' ? 4 : 3, engine: eng, env: 'pc', tag: `i1${scn.slice(0, 2)}`, chat: 4 });
  r.P.base = ctx.BASE;
  if (scn === 'lobby') {
    r.M.emit('host.transfer', { accountId: r.hId });
    await r.P.waitFor("document.querySelector('.count-input') !== null", 8000);
    return { P: r.P, r, close: r.close, ok: true };
  }
  const ok = await goScene(ctx, r, scn === 'liar' ? 'liar-me' : scn);
  return { P: r.P, r, close: r.close, ok };
}

async function imeFlow(ctx) {
  const { ROOT } = ctx;
  keysExe(ROOT);
  const N = Number(process.env.R161_IME_N ?? 3);
  const rows = [];
  const want = listOr('R161_IME_PATHS', null);
  for (const eng of listOr('R161_IME_ENGINES', ['chrome-h', 'msedge-h'])) {
    for (const scn of listOr('R161_IME_SCENES', ['guesser', 'drawer', 'liar', 'quiz', 'solo'])) {
      const paths = PATHS.filter((p) => (p.scenes === '*' || p.scenes.split(',').includes(scn)) && (!want || want.includes(p.id)));
      if (!paths.length) continue;
      for (const pth of paths) {
        // 길마다 새 방(앞 길이 남긴 상태가 섞이지 않게) — 같은 방에서 N 번
        let o;
        try {
          o = await openFor(ctx, eng, scn);
        } catch (e) {
          rows.push([eng, scn, pth.id, pth.note, '방 못 엶', String(e.message).slice(0, 60), '', '', '']);
          continue;
        }
        const { P } = o;
        if (process.env.R161_NO_FOCUS_EMU) await (await P.ctx.newCDPSession(P.pw)).send('Emulation.setFocusEmulationEnabled', { enabled: false }).catch(() => {});
        let stuck = 0, outside = 0, okN = 0, miss = 0;
        const samples = [];
        await front(P.osPid);
        for (let i = 0; i < N; i += 1) {
          if (!(await ensureHangul(P))) { miss += 1; samples.push('시작 한글 못 만듦'); continue; }
          await pth.run(P, o.r);
          await sleep(250);
          const f0 = await focusName(P);
          const t1 = await typeRk(P);
          let t2 = '', t3 = '', ime = '', clicked = '';
          if (t1 !== '가') {
            t2 = await typeRk(P, ['HANGUL', 'WAIT:150']);
            ime = IME(P);
            if (t2 !== '가') t3 = await typeRk(P, ['HANGUL', 'WAIT:150']);
          }
          const all = [t1, t2, t3].filter(Boolean);
          let verdict;
          if (all.includes('가')) verdict = 'ok';
          else if (all.every((t) => t === '')) {
            // 글이 채팅 칸에 안 들어감 → 사람이 채팅 칸을 누르고 다시
            await osClick(P, CHAT, { dx: 30 });
            await sleep(150);
            const c1 = await typeRk(P);
            const c2 = c1 === '가' ? '' : await typeRk(P, ['HANGUL', 'WAIT:150']);
            const c3 = c1 === '가' || c2 === '가' ? '' : await typeRk(P, ['HANGUL', 'WAIT:150']);
            clicked = [c1, c2, c3].filter(Boolean).join('/');
            verdict = [c1, c2, c3].includes('가') ? 'outside' : 'stuck';
          } else verdict = all.includes('못넣음') ? 'miss' : 'stuck';
          if (verdict === 'ok') okN += 1;
          else if (verdict === 'outside') outside += 1;
          else if (verdict === 'miss') miss += 1;
          else stuck += 1;
          samples.push(`${f0}:${all.join('/')}${clicked ? ` →누름 ${clicked}` : ''}${ime ? ` (${ime})` : ''}`);
          await clearChat(P);
        }
        console.log(`[r161 ime] ${eng} ${scn} ${pth.id} 먹통 ${stuck}/${N} · 칸밖 ${outside} · 됨 ${okN} · 못잼 ${miss} — ${samples.join(' | ')}`);
        rows.push([eng, scn, pth.id, pth.note, `${stuck}/${N}`, String(outside), String(okN), String(miss), samples.join(' \\| ').slice(0, 300)]);
        await o.close().catch(() => {});
      }
    }
  }
  writeTable(tdir(ROOT), `${TAG()}-ime.md`, [['엔진', '장면', '길', '무엇', '먹통', '칸 밖(채팅 칸 누르면 됨)', '됨', '못 잼', '보기(초점:친 글)'], ...rows]);
  ctx.record?.('R161 ime', rows.every((r) => r[4] === '0/' + N || r[4] === '방 못 엶' ? true : r[4].startsWith('0/')), `${rows.length}길`);
}

// ─── 공용 ──────────────────────────────────────────────────────────────────
const sdir = (ROOT, sub) => path.join(ROOT, 'docs', 'design', 'r161', 'look', TAG(), sub);
const PC7 = [
  ['pc', 1280, 720], ['lap', 1536, 864], ['fhd', 1920, 1080], ['q150', 1707, 960], ['q125', 2048, 1152], ['qhd', 2560, 1440], ['uhd', 3840, 2160],
];
const sizes = (def) => { const want = listOr('R161_SIZES', null); return (want ? PC7.filter((z) => want.includes(z[0])) : PC7.filter((z) => def.includes(z[0]))); };
async function setSize(P, w, h) {
  await P.pw.setViewportSize({ width: w, height: h });
  await sleep(700);
}
async function grantPoints(ctx, P, n = 60) {
  const acc = await P.evaluate("fetch('/api/auth/me').then((r) => r.json()).then((j) => j?.account?.accountId ?? null)");
  if (!acc) return null;
  await ctx.withPg((c) => c.query(`INSERT INTO point_grants (account_id, amount, reason, note) VALUES ($1, $2, 'signup', 'R161 검사')`, [acc, n]));
  return acc;
}
const r1 = (v) => Math.round(v * 10) / 10;

// ─── 2-2 캐치 머리 줄(제시어 변경 단추) ─────────────────────────────────────
const DRAWHEAD_JS = `JSON.stringify((() => {
  const q = (s) => document.querySelector(s);
  const vis = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const head = q('.draw-head'), kw = q('[data-draw-keyword]'), btn = q('[data-draw-reroll]'), card = q('.draw-card'), cv = q('[data-draw-canvas]'), give = q('[data-draw-giveup-btn]');
  if (!head) return { ok: false };
  const R = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height, cx: r.left + r.width / 2 }; };
  const hs = getComputedStyle(head), hr = R(head);
  const headC = hr.l + parseFloat(hs.paddingLeft) + (hr.w - parseFloat(hs.paddingLeft) - parseFloat(hs.paddingRight)) / 2;
  const cr = card ? R(card) : null;
  const atoms = [...head.querySelectorAll('.mg-badge, .draw-round, .draw-mine-chip, [data-draw-keyword], [data-draw-reroll], [data-draw-giveup-btn], [data-play-clock], .draw-hintband')].filter(vis).filter((e) => !e.closest('.ghost'));
  const nm = (e) => (e.dataset.drawReroll !== undefined ? 'reroll' : e.dataset.drawKeyword !== undefined ? 'keyword' : e.dataset.drawGiveupBtn !== undefined ? 'giveup' : String(e.className).split(' ')[0]);
  const over = [];
  for (let i = 0; i < atoms.length; i += 1) for (let j = i + 1; j < atoms.length; j += 1) {
    const a = R(atoms[i]), b = R(atoms[j]);
    const w = Math.min(a.r, b.r) - Math.max(a.l, b.l), h = Math.min(a.b, b.b) - Math.max(a.t, b.t);
    if (w > 0.5 && h > 0.5) over.push(nm(atoms[i]) + '×' + nm(atoms[j]) + ' ' + Math.round(w));
  }
  const out = atoms.filter((e) => { const b = R(e); return b.l < hr.l - 0.5 || b.r > hr.r + 0.5; }).map(nm);
  const se = document.scrollingElement;
  return {
    ok: true, root: parseFloat(getComputedStyle(document.documentElement).fontSize),
    kwOff: kw ? Math.round((R(kw).cx - headC) * 10) / 10 : null, kwOffCard: kw && cr ? Math.round((R(kw).cx - cr.cx) * 10) / 10 : null,
    kwCut: kw ? kw.scrollWidth > kw.clientWidth + 1 : null, kwLen: kw ? [...kw.textContent].length : 0,
    btn: btn ? { w: Math.round(R(btn).w), h: Math.round(R(btn).h), txt: btn.innerText.trim().replace(/\\s+/g, ' '), short: btn.dataset.short === '1', cost: btn.dataset.cost } : null,
    giveH: give ? Math.round(R(give).h) : null, headOver: head.scrollWidth > head.clientWidth + 1, over, out,
    side: cv ? Number(cv.dataset.side) : null, headH: Math.round(hr.h),
    pageV: Math.max(0, se.scrollHeight - innerHeight), pageH: Math.max(0, se.scrollWidth - innerWidth),
  };
})())`;
async function drawFlow(ctx) {
  const { ROOT } = ctx;
  const rows = [['테마', '크기', '상태', '뿌리', '제시어 글자', '제시어 가운데 차(머리 줄)', '(판)', '잘림…', '단추 폭×높이', '단추 글', '[포기] 높이', '겹침', '머리 줄 밖', '그림판', '화면 스크롤']];
  for (const th of listOr('R161_THEMES', ['pastel', 'night', 'office'])) {
    let r;
    try {
      r = await rig(ctx, { kind: 'draw', n: 10, engine: 'chromium', env: 'pc', tag: `d2${th.slice(0, 1)}`, chat: 6, nicks: Array.from({ length: 10 }, () => longNick()), pNick: longNick() });
      await r.P.evaluate(THEME_JS(th));
      if (!(await goScene(ctx, r, 'drawer'))) throw new Error('그리는 사람 못 됨');
      const st = [['보통 제시어', async () => {}, true], ['무료', async () => {}], ['5P-모자람', async () => { await r.P.evaluate("document.querySelector('[data-draw-reroll]')?.click()"); await sleep(700); }], ['5P-넉넉', async () => { await grantPoints(ctx, r.P, 60); await r.P.evaluate("window.dispatchEvent(new Event('focus'))"); await sleep(400); }]];
      for (const [stName, prep, plain] of st) {
        await prep();
        if (!plain) r.M.emit('draw.testLongWord', {});
        await sleep(600);
        for (const [zn, w, h] of sizes(['pc', 'lap', 'fhd', 'q150', 'q125', 'qhd', 'uhd'])) {
          await setSize(r.P, w, h);
          const m = JSON.parse(await r.P.evaluate(DRAWHEAD_JS));
          if (!m.ok) { rows.push([th, zn, stName, '머리 줄 없음']); continue; }
          rows.push([th, zn, stName, m.root, m.kwLen, m.kwOff, m.kwOffCard, m.kwCut ? '…' : '', m.btn ? `${m.btn.w}×${m.btn.h}` : '-', m.btn?.txt ?? '-', m.giveH ?? '-', m.over.join(' ') || '0', m.out.join(' ') || '0', m.side, `${m.pageV}/${m.pageH}`]);
          if (th === 'pastel' || zn === 'qhd') await shot(r.P, sdir(ROOT, 'draw'), `head-${th}-${zn}-${stName}`);
        }
        await setSize(r.P, 1280, 720);
      }
    } catch (e) {
      rows.push([th, '-', '오류', String(e.message).slice(0, 80)]);
    } finally { await r?.close().catch(() => {}); }
  }
  writeTable(tdir(ROOT), `${TAG()}-draw.md`, rows.map((x) => `| ${x.join(' | ')} |`));
  console.log(`[r161 draw] ${rows.length - 1}줄`);
}

// ─── 3 라이어(바로 투표 확인 창 · 결과 알림 · 늘 보이는 줄 · 죽인다/살린다) ────────────
const LIARNOW_JS = `JSON.stringify((() => {
  const q = (s) => document.querySelector(s);
  const vis = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none';
  const card = q('.center-main > .liar-card') || q('.liar-card');
  const now = q('[data-liar-now]'), cue = q('[data-liar-cue]');
  const sys = [...document.querySelectorAll('.chat-log .chat-system')].map((e) => e.innerText.trim()).slice(-2);
  return { phase: card?.dataset.liarPhase ?? null, now: vis(now) ? now.innerText.trim() : null, nowCut: now ? now.scrollWidth > now.clientWidth + 1 : null, cue: cue ? cue.innerText.trim() : null, sys, confirm: !!q('.confirm-modal[data-kind="liar-host-vote"], [data-kind="liar-host-vote"]'), pageV: Math.max(0, document.scrollingElement.scrollHeight - innerHeight), inner: [...document.querySelectorAll('.liar-card *')].filter((e) => { const cs = getComputedStyle(e); return /auto|scroll/.test(cs.overflowY) && e.scrollHeight > e.clientHeight + 1; }).map((e) => String(e.className).split(' ')[0]).join(' '), focus: document.activeElement?.matches?.('[data-chat-input]') ? 'chat' : (document.activeElement?.tagName ?? '').toLowerCase() };
})())`;
const VBTN_JS = `JSON.stringify((() => {
  const y = document.querySelector('[data-liar-yes]'), n = document.querySelector('[data-liar-no]'), box = y?.parentElement;
  if (!y || !n) return null;
  const a = y.getBoundingClientRect(), b = n.getBoundingClientRect(), c = box.getBoundingClientRect(), card = document.querySelector('.liar-card').getBoundingClientRect();
  return { over: Math.round((a.right - b.left) * 10) / 10, wY: Math.round(a.width), wN: Math.round(b.width), out: Math.round(Math.max(c.left - a.left, b.right - c.right) * 10) / 10, center: Math.round(((a.left + b.right) / 2 - (card.left + card.width / 2)) * 10) / 10, root: parseFloat(getComputedStyle(document.documentElement).fontSize) };
})())`;
async function liarFlow(ctx) {
  const { ROOT } = ctx;
  if (process.env.R161_LIAR_VBTN_ONLY) {
    // 3-4 고치기 전 빌드 견줌용 — 최종 투표 화면의 죽인다/살린다만(다른 단계 글은 새 빌드에만 있다)
    const V0 = [['크기', '뿌리', '죽인다×살린다 겹침', '죽인다 폭', '살린다 폭', '상자 밖', '가운데 차']];
    let R;
    try {
      R = await room157(ctx, { eng: 'chromium', env: 'pc', N: 5, role: 'guest', rounds: 2, first: null });
      await walkTo(R, 'defense');
      R.M.emit('liar.testStep', {});
      await R.P.waitFor("document.querySelector('[data-liar-yes]') !== null", 10000);
      for (const [zn, w, h] of sizes(['pc', 'lap', 'fhd', 'q150', 'q125', 'qhd', 'uhd'])) {
        await setSize(R.P, w, h);
        const vb = JSON.parse(await R.P.evaluate(VBTN_JS));
        V0.push([zn, vb?.root, vb?.over, vb?.wY, vb?.wN, vb?.out, vb?.center]);
        await shot(R.P, sdir(ROOT, 'liar'), `final-${zn}`);
      }
    } catch (e) { V0.push(['오류', String(e.message).slice(0, 90)]); } finally { await R?.close().catch(() => {}); }
    writeTable(tdir(ROOT), `${TAG()}-liar-vbtn.md`, V0.map((x) => `| ${x.join(' | ')} |`));
    console.log(`[r161 liar vbtn] ${V0.length - 1}`);
    return;
  }
  const T = [['장면', '단계', '가운데 알림', '늘 보이는 줄', '채팅 시스템 줄', '비고']];
  const V = [['크기', '뿌리', '죽인다×살린다 겹침', '죽인다 폭', '살린다 폭', '상자 밖', '가운데 차']];
  const note = (R, sc, extra = '') => R.P.evaluate(LIARNOW_JS).then((j) => { const m = JSON.parse(j); T.push([sc, m.phase, m.cue ?? '-', m.now ?? '-', m.sys.join(' / ') || '-', `${extra}${m.nowCut ? ' 줄 잘림' : ''}${m.pageV ? ` ★화면 스크롤 ${m.pageV}` : ''}${m.inner ? ` 칸 안 스크롤 ${m.inner}` : ''}`]); return m; });
  // ① 방장(시민) — 바로 투표 확인 창 → 취소 → 넘기기 · 단계마다 글 · 최종 투표 → 죽임(라이어)
  for (const role of listOr('R161_LIAR_ROLES', ['host', 'host-liar'])) {
    let R;
    try {
      R = await room157(ctx, { eng: 'chromium', env: 'pc', N: 6, role, rounds: 2 });
      const v0 = await walkTo(R, 'describe');
      await sleep(400);
      await note(R, role, '설명');
      if (role === 'host') {
        // 3-1 확인 창
        await R.P.evaluate("document.querySelector('[data-liar-host-vote]')?.click()");
        await sleep(500);
        let m = await note(R, role, '바로 투표 누름');
        T.push([role, '확인 창', m.confirm ? '뜸' : '★안 뜸', '', '', R.M.lv?.phase === v0.phase ? '단계 그대로' : '★단계 넘어감']);
        await shot(R.P, sdir(ROOT, 'liar'), `hostvote-ask-${role}`);
        for (const [zn, w, h] of sizes(['fhd', 'qhd', 'uhd'])) {
          await setSize(R.P, w, h);
          const mm = JSON.parse(await R.P.evaluate("JSON.stringify((() => { const m = document.querySelector('.confirm-modal'); if (!m) return null; const r = m.getBoundingClientRect(); const t = m.querySelector('.confirm-title'); const bs = [...m.querySelectorAll('.confirm-actions > button')].map((b) => b.getBoundingClientRect()); const lines = t ? Math.round(t.getBoundingClientRect().height / parseFloat(getComputedStyle(t).lineHeight || '20')) : 0; return { w: Math.round(r.width), title: t?.innerText, titleLines: lines, over: bs.length === 2 ? Math.round(bs[0].right - bs[1].left) : null, root: parseFloat(getComputedStyle(document.documentElement).fontSize) }; })())"));
          T.push([role, `확인 창 ${zn}`, mm ? `폭 ${mm.w} · 뿌리 ${mm.root}` : '★없음', mm ? `제목 ${mm.titleLines}줄` : '', '', mm ? `단추 사이 ${-mm.over}px` : '']);
          await shot(R.P, sdir(ROOT, 'liar'), `hostvote-ask-${zn}`);
        }
        await setSize(R.P, 1280, 720);
        await R.P.click('취소');
        await sleep(400);
        m = await note(R, role, '취소');
        T.push([role, '취소 뒤', m.confirm ? '★창 남음' : '닫힘', '', '', `초점 ${m.focus}`]);
        await R.P.evaluate("document.querySelector('[data-liar-host-vote]')?.click()");
        await sleep(400);
        await R.P.click('넘기기');
        await sleep(900);
        m = await note(R, role, '넘기기');
        T.push([role, '넘기기 뒤', m.phase, '', '', `초점 ${m.focus}`]);
      }
      await walkTo(R, 'vote');
      await sleep(300);
      await note(R, role, '투표');
      await walkTo(R, 'defense');
      await sleep(300);
      await note(R, role, '지목');
      await R.hostEmit('liar.testStep', {});
      await R.P.waitFor("document.querySelector('[data-liar-phase=\"final\"]') !== null", 8000);
      await sleep(400);
      await note(R, role, '최종 투표');
      if (role === 'host') {
        for (const [zn, w, h] of sizes(['pc', 'lap', 'fhd', 'q150', 'q125', 'qhd', 'uhd'])) {
          await setSize(R.P, w, h);
          const vb = JSON.parse(await R.P.evaluate(VBTN_JS));
          V.push([zn, vb?.root, vb?.over, vb?.wY, vb?.wN, vb?.out, vb?.center]);
          await shot(R.P, sdir(ROOT, 'liar'), `final-${zn}`);
        }
        await setSize(R.P, 1280, 720);
      }
      // 모두 죽인다 → 결과 알림
      for (const b of R.bots) b.emit('liar.final', { yes: true });
      await R.P.evaluate("document.querySelector('[data-liar-yes]')?.click()");
      await R.P.waitFor("document.querySelector('[data-liar-phase=\"verdict\"]') !== null", 20000);
      await sleep(250);
      await note(R, role, '결과 알림(죽임)');
      await shot(R.P, sdir(ROOT, 'liar'), `verdict-${role}`);
      await R.P.waitFor("document.querySelector('[data-liar-phase=\"guess\"]') !== null", 20000);
      await sleep(300);
      const gv = R.M.lv;
      await note(R, role, `맞히기(시간 ${gv ? Math.round((gv.phaseEndsAt - gv.phaseStartedAt) / 1000) : '?'}초 — 검사 서버 ×20)`);
    } catch (e) {
      T.push([role, '오류', String(e.message).slice(0, 90), '', '', '']);
    } finally { await R?.close().catch(() => {}); }
  }
  // ② 살림 → 다시 토론 · ③ 재투표 동점 → 못 찾음 · ④ 시민을 죽임
  for (const [path_, env_, N_] of [['alive', 'pc', 5], ['notfound', 'pc', 4], ['notfound', 'pc', 10], ['notfound', 'm360s', 10], ['citizen', 'pc', 5], ['citizen', 'm360s', 5], ['alive', 'm390', 7]]) {
    let R;
    const tag_ = `${path_}-${env_}-${N_}명`;
    try {
      R = await room157(ctx, { eng: 'chromium', env: env_, N: N_, role: 'host', rounds: 2 });
      if (path_ === 'notfound') {
        await walkTo(R, 'discuss');
        await R.hostEmit('liar.testStep', {});
        await R.P.waitFor("document.querySelector('[data-liar-phase=\"vote\"]') !== null", 8000);
        await R.hostEmit('liar.testStep', {}); // 표 없음 → 동점 창
        await R.P.waitFor("document.querySelector('[data-liar-phase=\"tie\"]') !== null", 8000);
        await note(R, tag_, '동점');
        await shot(R.P, sdir(ROOT, 'liar'), `tie-${tag_}`);
        await R.P.waitFor("document.querySelector('[data-liar-phase=\"revote\"]') !== null", 60000);
        await note(R, tag_, '재투표');
        await shot(R.P, sdir(ROOT, 'liar'), `revote-${tag_}`);
        await R.hostEmit('liar.testStep', {});
      } else {
        if (path_ === 'citizen') R.liarId = R.bots[1].snap?.me?.accountId === R.liarId ? R.bots[2].snap?.me?.accountId : R.bots[1].snap?.me?.accountId; // 시민을 찍게
        await walkTo(R, 'defense');
        await R.hostEmit('liar.testStep', {});
        await R.P.waitFor("document.querySelector('[data-liar-phase=\"final\"]') !== null", 8000);
        for (const b of R.bots) b.emit('liar.final', { yes: path_ === 'citizen' });
        await R.P.evaluate(`document.querySelector('${path_ === 'citizen' ? '[data-liar-yes]' : '[data-liar-no]'}')?.click()`);
      }
      await R.P.waitFor("document.querySelector('[data-liar-phase=\"verdict\"]') !== null", 25000);
      await sleep(250);
      await note(R, tag_, '결과 알림');
      await shot(R.P, sdir(ROOT, 'liar'), `verdict-${tag_}`);
      await R.P.waitFor("!document.querySelector('[data-liar-phase=\"verdict\"]')", 25000);
      await sleep(300);
      await note(R, tag_, '다음 단계');
      await shot(R.P, sdir(ROOT, 'liar'), `next-${tag_}`);
    } catch (e) {
      T.push([tag_, '오류', String(e.message).slice(0, 90), '', '', '']);
    } finally { await R?.close().catch(() => {}); }
  }
  writeTable(tdir(ROOT), `${TAG()}-liar.md`, [...T.map((x) => `| ${x.join(' | ')} |`), '', ...V.map((x) => `| ${x.join(' | ')} |`)]);
  console.log(`[r161 liar] 글 ${T.length - 1} · 단추 ${V.length - 1}`);
}

// ─── 4 혼자 하기(문제 칸 스크롤 · [다음 문제] 가운데) ─────────────────────────
const SOLOQ_JS = `JSON.stringify((() => {
  const q = document.querySelector('[data-solo-q]'), t = q?.querySelector('.q-text'), foot = q?.querySelector('[data-solo-giveup]'), inp = document.querySelector('[data-solo-input]');
  if (!q) return null;
  const se = document.scrollingElement;
  const R = (e) => e ? e.getBoundingClientRect() : null;
  const sc = [...q.querySelectorAll('*')].filter((e) => { const cs = getComputedStyle(e); return /auto|scroll/.test(cs.overflowY) && e.scrollHeight > e.clientHeight + 1; }).map((e) => String(e.className).split(' ')[0]);
  return { phase: q.dataset.soloPhase, tSH: t?.scrollHeight ?? null, tCH: t?.clientHeight ?? null, inner: sc, cardH: Math.round(R(q).height), giveY: foot ? Math.round(R(foot).top * 10) / 10 : null, inpY: inp ? Math.round(R(inp).top * 10) / 10 : null, hint: !!q.querySelector('[data-solo-hint]'), init: !!q.querySelector('[data-solo-initial]'), pageV: Math.max(0, se.scrollHeight - innerHeight), pageH: Math.max(0, se.scrollWidth - innerWidth) };
})())`;
const SOLONEXT_JS = `JSON.stringify((() => {
  const q = document.querySelector('[data-solo-q]'), b = document.querySelector('[data-solo-next-btn], [data-solo-resume]');
  if (!q || !b) return null;
  const lab = b.querySelector('.solo-main-label') ?? b;
  const rg = document.createRange(); rg.selectNodeContents(lab); const rr = [...rg.getClientRects()].filter((r) => r.width > 0);
  const tl = Math.min(...rr.map((r) => r.left)), tr = Math.max(...rr.map((r) => r.right));
  const row = b.parentElement.getBoundingClientRect(), cs = getComputedStyle(q), qr = q.getBoundingClientRect();
  const cardC = qr.left + parseFloat(cs.paddingLeft) + (qr.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) / 2;
  // ★★★ R164 0 — 기대가 "카드 가운데"에서 "단추 가운데"로 바뀜(R161 4-2 의 기준이 틀렸다 — 찬종 12-20 사진) · off = 글 가운데 − 단추 가운데 · offCard 는 참고
  const br = b.getBoundingClientRect();
  return { kind: b.dataset.soloNextBtn ?? 'resume', off: Math.round(((tl + tr) / 2 - (br.left + br.width / 2)) * 10) / 10, offCard: Math.round(((tl + tr) / 2 - cardC) * 10) / 10, offRow: Math.round(((tl + tr) / 2 - (row.left + row.width / 2)) * 10) / 10, dots: b.dataset.soloNext ?? '' };
})())`;
async function soloFlow(ctx) {
  const { ROOT, BASE } = ctx;
  const rows = [['환경', '크기', '아이템', 'q-text 높이(스크롤/보임)', '칸 안 스크롤', '카드 높이', '[포기] y', '입력칸 y', '화면 스크롤']];
  const nrows = [['환경', '크기', '단추', '글 가운데 차(단추 — R164)', '(줄)', '점']];
  const pick = (sql) => ctx.withPg(async (c) => (await c.query(sql)).rows[0]?.id);
  const base = `status = 'approved' AND is_active AND question_type = 'short_answer' AND general_hint IS NOT NULL`;
  const longQ = String(await pick(`SELECT id FROM questions WHERE ${base} ORDER BY length(question_text) + length(coalesce(general_hint, '')) DESC, id LIMIT 1`).catch(() => null));
  const envs = listOr('R161_SOLO_ENVS', ['pc', 'm360s', 'm360', 'm390', 'fold-c', 'ipadmini-p', 'ipadmini-l']);
  const ans = await ctx.withPg(async (c) => (await c.query(`SELECT answer_text FROM question_answers WHERE question_id = $1 ORDER BY is_primary DESC, id LIMIT 1`, [longQ])).rows[0]?.answer_text ?? '');
  for (const env of envs) {
    let P;
    try {
      P = await openPage('chromium', env, `r161-solo-${env}`, { base: BASE });
      await signUpApi(P, BASE, `${ctx.ACCOUNT_PREFIX}_s1${Date.now().toString(36).slice(-4)}`.toLowerCase(), longNick());
      const acc = await P.ctx.request.get(`${BASE}/api/auth/me`).then((r) => r.json()).then((j) => j?.account?.accountId ?? null);
      await ctx.withPg((c) => c.query(`INSERT INTO point_grants (account_id, amount, reason, note, seen_at) VALUES ($1, 200, 'signup', 'R161 검사', now())`, [acc]));
      await fetch(`${BASE}/debug/solo-next`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ accountId: acc, ids: Array(12).fill(longQ) }) });
      await P.goto(`${BASE}/`);
      await P.waitFor("document.querySelector('[data-gb-solo]') !== null", 10000);
      await sleep(600);
      await P.evaluate("document.querySelectorAll('.toast, .grant-toast').forEach((t) => t.remove()); document.querySelector('[data-gb-solo]')?.click()");
      if (!(await P.waitFor("document.querySelector('[data-solo-start]') !== null", 8000))) throw new Error('혼자 하기 시작 화면 못 엶');
      for (const k of ['hint', 'initial']) for (let i = 0; i < 4; i += 1) { await P.evaluate(`document.querySelector('[data-item-plus="${k}"]')?.click()`); await sleep(80); }
      await P.evaluate("document.querySelector('[data-solo-start]')?.click()");
      const PCS = env === 'pc' ? sizes(['pc', 'lap', 'fhd', 'q150', 'q125', 'qhd', 'uhd']) : [[env, null, null]];
      const next = async () => {
        // 정답을 쳐서 넘김(목숨이 줄지 않게) → 공개 → [다음 문제]
        await P.setInput('[data-solo-input]', ans);
        await P.evaluate("document.querySelector('[data-solo-input]')?.focus()");
        await P.pw.keyboard.press('Enter');
        await P.waitFor("!!document.querySelector('[data-solo-next-btn]')", 8000);
      };
      let first = true;
      for (const items of ['없음', '힌트', '초성', '둘 다']) {
        if (!first) { await P.evaluate("document.querySelector('[data-solo-next-btn]')?.click()"); }
        first = false;
        if (!(await P.waitFor("document.querySelector('[data-solo-q]')?.dataset.soloPhase === 'question' && !!document.querySelector('[data-solo-q] .q-text')", 25000))) throw new Error(`문제 못 만남(${items})`);
        await sleep(500);
        if (items === '힌트' || items === '둘 다') { await P.pw.keyboard.press('Alt+1'); await sleep(700); }
        if (items === '초성' || items === '둘 다') { await P.pw.keyboard.press('Alt+2'); await sleep(700); }
        for (const [zn, w, h] of PCS) {
          if (w) await setSize(P, w, h);
          const m = JSON.parse(await P.evaluate(SOLOQ_JS));
          rows.push([env, zn, `${items}${m?.hint ? ' h' : ''}${m?.init ? ' i' : ''}`, `${m?.tSH}/${m?.tCH}`, m?.inner.join(' ') || '0', m?.cardH, m?.giveY, m?.inpY, `${m?.pageV}/${m?.pageH}`]);
          await shot(P, sdir(ROOT, 'solo'), `q-${env}-${zn}-${items}`);
        }
        if (ENVS[env]?.touch) {
          // 휴대폰 · 태블릿 키보드(흉내)
          await kbUp(P, '[data-solo-input]');
          await sleep(700);
          const m = JSON.parse(await P.evaluate(SOLOQ_JS));
          rows.push([env, `${env}+키보드`, `${items}${m?.hint ? ' h' : ''}${m?.init ? ' i' : ''}`, `${m?.tSH}/${m?.tCH}`, m?.inner.join(' ') || '0', m?.cardH, m?.giveY, m?.inpY, `${m?.pageV}/${m?.pageH}`]);
          await shot(P, sdir(ROOT, 'solo'), `q-${env}-kb-${items}`);
          await kbDown(P);
          await sleep(400);
        }
        if (w0(PCS)) await setSize(P, 1280, 720);
        await next();
      }
      // 4-2 [다음 문제] — 해설 화면(점 켜지기 전 · 켜진 뒤) · 일시정지
      for (const [zn, w, h] of PCS) {
        if (w) await setSize(P, w, h);
        const m = JSON.parse(await P.evaluate(SOLONEXT_JS));
        nrows.push([env, zn, m?.kind, m?.off, m?.offRow, m?.dots]);
        await shot(P, sdir(ROOT, 'solo'), `next-${env}-${zn}`);
      }
      await P.evaluate("document.querySelector('[data-solo-pause]')?.click()");
      await sleep(600);
      const mp = JSON.parse(await P.evaluate(SOLONEXT_JS));
      nrows.push([env, '일시정지', mp?.kind, mp?.off, mp?.offRow, '']);
      await shot(P, sdir(ROOT, 'solo'), `paused-${env}`);
    } catch (e) {
      rows.push([env, '오류', String(e.message).slice(0, 90)]);
      if (P) await shot(P, sdir(ROOT, 'solo'), `fail-${env}`).catch(() => {});
    } finally { await P?.close().catch(() => {}); }
  }
  writeTable(tdir(ROOT), `${TAG()}-solo.md`, [...rows.map((x) => `| ${x.join(' | ')} |`), '', ...nrows.map((x) => `| ${x.join(' | ')} |`)]);
  console.log(`[r161 solo] ${rows.length - 1} · 다음 ${nrows.length - 1}`);
}
const w0 = (PCS) => PCS.some((z) => z[1]);

// ─── 5-2 넓은 모니터 겹침 쓸기 · 5-3 빈 곳 ────────────────────────────────────
const GAP_JS = `JSON.stringify((() => {
  const vis = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).display !== 'none';
  const R = (e) => { if (!vis(e)) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; };
  const q = (s) => document.querySelector(s);
  const card = [...document.querySelectorAll('.center-main > .card, .center-main > .question-card, .center-main > .liar-card, .center-main > .draw-card, .center-main > .lobby-card, [data-solo-q], .solo-screen')].find(vis);
  const out = { vw: innerWidth, vh: innerHeight, root: parseFloat(getComputedStyle(document.documentElement).fontSize), room: R(q('.room') ?? q('.solo-screen') ?? q('#root > *')), seats: R(q('.seat-col, .players-col, .room-side, .seats')), center: R(q('.center-main')), card: R(card), chat: R(q('.chat-card:not([hidden])')), canvas: R(q('[data-draw-canvas]')) };
  // 판 카드 안 내용의 바깥 상자(자식들 합)
  if (card) { let l = 1e9, t = 1e9, r = -1e9, b = -1e9; for (const k of card.querySelectorAll(':scope > *')) { const x = k.getBoundingClientRect(); if (!x.width) continue; l = Math.min(l, x.left); t = Math.min(t, x.top); r = Math.max(r, x.right); b = Math.max(b, x.bottom); } out.cardContent = [Math.round(l), Math.round(t), Math.round(r - l), Math.round(b - t)]; }
  return out;
})())`;
async function wideFlow(ctx) {
  const { ROOT } = ctx;
  const rows = [['장면', '크기', '뿌리', '겹침', '잘림', '줄바뀜', '글 넘침', '화면 스크롤']];
  const gaps = [['장면', '크기', '방(x,y,w,h)', '참가자 열', '가운데', '판 카드', '판 내용', '채팅', '그림판', '오른쪽 끝 빈 폭', '판 카드 안 좌우 빈 폭']];
  const scenes = listOr('R161_WIDE_SCENES', ['lobby', 'quiz', 'draw-guess', 'draw-draw', 'liar', 'song', 'solo', 'solo-reveal', 'home']);
  const zs = sizes(['fhd', 'q150', 'q125', 'qhd', 'uhd']);
  for (const scn of scenes) {
    let s;
    try {
      s = await openScene(ctx, 'chromium', 'pc', scn, { n: 6 });
      const plan = process.env.R161_PLAN ?? null; // ★ 5-3 배치 안(시험 css · 커밋하지 않음 · tmp/r161/plan-<안>.css) — 페이지에 끼워 넣어 사진만
      if (plan) await s.P.pw.addStyleTag({ content: (await import('node:fs')).readFileSync(path.join(ROOT, 'tmp', 'r161', `plan-${plan}.css`), 'utf8') });
      for (const [zn, w, h] of zs) {
        await setSize(s.P, w, h);
        if (plan) {
          // 그림 카드를 그림판에 맞추는 안: 그림판 한 변 + 카드 좌우 안쪽 = 카드 폭(css 변수) → 다시 잼
          for (let k = 0; k < 2; k += 1) {
            await s.P.evaluate("(() => { const c = document.querySelector('.draw-card'); const cv = document.querySelector('[data-draw-canvas]'); if (!c || !cv) return; const cs = getComputedStyle(c); const w = Number(cv.dataset.side) + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + 2 * parseFloat(cs.borderLeftWidth); document.documentElement.style.setProperty('--plan-card-w', w + 'px'); })()");
            await sleep(500);
          }
        }
        const m = JSON.parse(await s.P.evaluate(BREAK_JS));
        rows.push([scn, zn, '', m.over.join(' ') || '0', m.clip.join(' ') || '0', m.wrap.join(' ') || '0', m.textOver.join(' ') || '0', `${m.pageV}/${m.pageH}`]);
        const g = JSON.parse(await s.P.evaluate(GAP_JS));
        rows[rows.length - 1][2] = g.root;
        const right = g.room ? g.vw - (g.room[0] + g.room[2]) : null;
        const inCard = g.card && g.cardContent ? `${g.cardContent[0] - g.card[0]}/${g.card[0] + g.card[2] - (g.cardContent[0] + g.cardContent[2])}` : '-';
        gaps.push([scn, zn, g.room?.join(',') ?? '-', g.seats?.join(',') ?? '-', g.center?.join(',') ?? '-', g.card?.join(',') ?? '-', g.cardContent?.join(',') ?? '-', g.chat?.join(',') ?? '-', g.canvas?.join(',') ?? '-', right, inCard]);
        await shot(s.P, path.join(ROOT, 'docs', 'design', 'r161', 'wide', plan ? `plan-${plan}` : TAG()), `${scn}-${zn}`);
      }
    } catch (e) {
      rows.push([scn, '오류', String(e.message).slice(0, 90)]);
    } finally { await s?.close().catch(() => {}); }
  }
  writeTable(tdir(ROOT), `${TAG()}-wide.md`, [...rows.map((x) => `| ${x.join(' | ')} |`), '', ...gaps.map((x) => `| ${x.join(' | ')} |`)]);
  console.log(`[r161 wide] ${rows.length - 1}`);
}

// ─── 2-1 Ctrl+Z · Ctrl+Y(진짜 키 · 진짜 입력기) ───────────────────────────────
async function ctrlzFlow(ctx) {
  const { ROOT } = ctx;
  keysExe(ROOT);
  const rows = [['엔진', '경우', '키', '획 전', '획 뒤', '판정', '채팅 칸 글']];
  for (const eng of listOr('R161_IME_ENGINES', ['chrome-h', 'msedge-h'])) {
    let r;
    try {
      r = await rig(ctx, { kind: 'draw', n: 3, engine: eng, env: 'pc', tag: `z1${eng.slice(0, 1)}`, chat: 2 });
      if (!(await goScene(ctx, r, 'drawer'))) throw new Error('그리는 사람 못 됨');
      const P = r.P;
      await front(P.osPid);
      const strokes = () => P.pw.evaluate("Number(document.querySelector('[data-draw-canvas]')?.dataset.strokes ?? -1)");
      const stroke = async (k) => {
        const b = await P.pw.evaluate("(() => { const r = document.querySelector('[data-draw-canvas]').getBoundingClientRect(); return [r.left, r.top, r.width]; })()");
        const y = b[1] + 30 + (k % 8) * (b[2] / 10);
        await P.pw.mouse.move(b[0] + 30, y); await P.pw.mouse.down(); await P.pw.mouse.move(b[0] + b[2] / 2, y + 5, { steps: 6 }); await P.pw.mouse.up();
        await sleep(350);
      };
      for (let k = 0; k < 6; k += 1) await stroke(k);
      const cases = [
        ['채팅 칸 초점', async () => { await osClick(P, CHAT, { dx: 30 }); }, 'CTRL+z', -1],
        ['그림판 누른 뒤', async () => { await stroke(7); }, 'CTRL+z', -1],
        ['도구 단추 누른 뒤', async () => { await osClick(P, '[data-draw-tool="pen"]'); }, 'CTRL+z', -1],
        ['한글 입력 상태', async () => { await ensureHangul(P); }, 'CTRL+z', -1],
        ['Caps Lock', async () => { await osClick(P, CHAT, { dx: 30 }); await send(P.osPid, 'CAPS', 'WAIT:150'); }, 'CTRL+z', -1, async () => { await send(P.osPid, 'CAPS', 'WAIT:150'); }],
        ['다시 실행 Ctrl+Y', async () => { await osClick(P, CHAT, { dx: 30 }); }, 'CTRL+y', +1],
        ['다시 실행 Ctrl+Shift+Z', async () => { await send(P.osPid, 'CTRL+z', 'WAIT:400'); }, 'CTRL+SHIFT+z', +1],
        ['모두 지우기 → 되돌림', async () => { await osClick(P, CHAT, { dx: 30 }); await P.pw.evaluate("document.querySelector('[data-draw-more-btn]')?.click()"); await sleep(300); await P.pw.evaluate("document.querySelector('[data-draw-clear]')?.click()"); await sleep(600); }, 'CTRL+z', 'restore'],
      ];
      for (const [nm, prep, key, want, after] of cases) {
        await prep();
        await sleep(300);
        const before = await strokes();
        const draft0 = await val(P);
        await send(P.osPid, key, 'WAIT:800');
        const aft = await strokes();
        const draft1 = await val(P);
        let ok;
        if (want === 'restore') ok = aft > before;
        else ok = aft - before === want;
        rows.push([eng, nm, key, before, aft, ok ? '됨' : '★안 됨', draft0 === draft1 ? '그대로' : `${draft0}→${draft1}`]);
        if (after) await after();
        await clearChat(P);
      }
    } catch (e) {
      rows.push([eng, '오류', String(e.message).slice(0, 80)]);
    } finally { await r?.close().catch(() => {}); }
    // 맞히는 사람: 채팅 칸 글 되돌리기는 그대로
    let g;
    try {
      g = await rig(ctx, { kind: 'draw', n: 3, engine: eng, env: 'pc', tag: `z2${eng.slice(0, 1)}`, chat: 2 });
      if (!(await goScene(ctx, g, 'guesser'))) throw new Error('맞히는 사람 못 됨');
      await front(g.P.osPid);
      await osClick(g.P, CHAT, { dx: 30 });
      await send(g.P.osPid, 'HANGUL', 'WAIT:150');
      const isK = await typeRk(g.P);
      if (isK !== '가') await send(g.P.osPid, 'HANGUL', 'WAIT:150');
      await clearChat(g.P);
      await send(g.P.osPid, 'HANGUL', 'WAIT:150', 'a', 'b', 'c', 'WAIT:200');
      const v0 = await val(g.P);
      await send(g.P.osPid, 'CTRL+z', 'WAIT:400');
      const v1 = await val(g.P);
      rows.push([eng, '맞히는 사람 채팅 글', 'CTRL+z', '-', '-', v1 !== v0 ? '됨(글 되돌림)' : '★안 됨', `${v0}→${v1}`]);
    } catch (e) {
      rows.push([eng, '맞히는 사람 오류', String(e.message).slice(0, 80)]);
    } finally { await g?.close().catch(() => {}); }
  }
  writeTable(tdir(ROOT), `${TAG()}-ctrlz.md`, rows.map((x) => `| ${x.join(' | ')} |`));
  console.log(`[r161 ctrlz] ${rows.length - 1}`);
}

// 진단: 캐치 머리 줄 칸 좌표(가장 긴 제시어)
async function drawDbg(ctx) {
  const r = await rig(ctx, { kind: 'draw', n: 4, engine: 'chromium', env: 'pc', tag: 'dbg', chat: 2 });
  try {
    await goScene(ctx, r, 'drawer');
    r.M.emit('draw.testLongWord', {});
    await sleep(700);
    for (const [zn, w, h] of sizes(['pc', 'lap', 'fhd'])) {
      await setSize(r.P, w, h);
      const j = await r.P.evaluate(`JSON.stringify((() => { const h = document.querySelector('.draw-head'); const B = (e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.width), Math.round(r.height * 10) / 10]; }; const card = document.querySelector('.draw-card'); const out = { head: B(h), cols: getComputedStyle(h).gridTemplateColumns, card: [...card.children].map((k) => String(k.className).split(' ')[0] + ':' + Math.round(k.getBoundingClientRect().height * 10) / 10).join(' '), side: document.querySelector('[data-draw-canvas]')?.dataset.side }; for (const k of h.children) out[String(k.className).split(' ')[0]] = B(k); const c = h.querySelector('.draw-kw-center'); if (c) out.kwc = [...c.children].map((k) => String(k.className).split(' ').slice(0, 2).join('.') + ':' + B(k).join(',')); return out; })())`);
      console.log('[r161 dbg]', zn, j);
    }
  } finally { await r.close(); }
}

// ─── 4-3 혼자 하기 벗어남 오판(진짜 키 · 화면에 뜨는 브라우저) ───────────────────
async function awayFlow(ctx) {
  const { ROOT, BASE } = ctx;
  keysExe(ROOT);
  const rows = [['엔진', '경우', '횟수', '벗어남', '그 뒤 글 들어감', '비고']];
  const openSolo = async (eng) => {
    const s = await openScene(ctx, eng, 'pc', 'solo');
    // ★ Playwright 는 페이지가 늘 초점을 가진 척한다(포커스 흉내) → 창 blur 가 페이지에 안 온다 — 진짜 창 초점으로(이 검사의 뜻)
    await (await s.P.ctx.newCDPSession(s.P.pw)).send('Emulation.setFocusEmulationEnabled', { enabled: false }).catch(() => {});
    await front(s.P.osPid);
    await osClick(s.P, '[data-solo-input]', { dx: 20 });
    return s;
  };
  const phase = (P) => P.pw.evaluate("JSON.stringify({ ph: document.querySelector('[data-solo-q]')?.dataset.soloPhase ?? null, away: document.querySelector('[data-solo-reveal]')?.dataset.soloReveal ?? null, n: document.querySelector('[data-solo-q]')?.dataset.soloN ?? null })").then(JSON.parse);
  for (const eng of listOr('R161_IME_ENGINES', ['chrome-h', 'msedge-h'])) {
    // ① Alt+1 · Alt+2 · Alt 만 × N — 벗어남 0 · 그 뒤 바로 글이 들어감
    let s;
    try {
      s = await openSolo(eng);
      const P = s.P;
      const N = Number(process.env.R161_AWAY_N ?? 20);
      let away = 0, typed = 0;
      const keys = ['ALT+1', 'ALT+2', 'ALT'];
      for (let i = 0; i < N; i += 1) {
        const k = keys[i % 3];
        const p0 = await phase(P);
        if (p0.ph !== 'question') { await P.evaluate("document.querySelector('[data-solo-next-btn]')?.click()"); await P.waitFor("document.querySelector('[data-solo-q]')?.dataset.soloPhase === 'question'", 15000); await osClick(P, '[data-solo-input]', { dx: 20 }); }
        await send(P.osPid, k, 'WAIT:2600');
        const p1 = await phase(P);
        if (p1.away === 'away') away += 1;
        await P.setInput('[data-solo-input]', '');
        await send(P.osPid, 'x', 'WAIT:150');
        if ((await val(P)).includes('x')) typed += 1;
        await P.setInput('[data-solo-input]', '');
        if (p1.ph !== 'question') { await P.evaluate("document.querySelector('[data-solo-next-btn]')?.click()"); await P.waitFor("document.querySelector('[data-solo-q]')?.dataset.soloPhase === 'question'", 15000); await osClick(P, '[data-solo-input]', { dx: 20 }); }
      }
      rows.push([eng, 'Alt+1 · Alt+2 · Alt 만(돌아가며)', N, away, `${typed}/${N}`, '']);
    } catch (e) { rows.push([eng, '① 오류', String(e.message).slice(0, 80)]); } finally { await s?.close().catch(() => {}); }
    // ② 다른 탭으로 감 · ③ 창 최소화 · ④ 다른 창을 3초 앞에 · ⑤ 다른 창 1초(2초 안 — 벗어남 아님)
    for (const [nm, act, want] of [
      ['다른 탭으로 감(3초)', async (P) => { const t = await P.ctx.newPage(); await t.goto('about:blank'); await t.bringToFront(); await sleep(3000); await t.close(); await P.pw.bringToFront(); }, true],
      ['창 최소화(3초)', async (P) => { const c = await P.ctx.newCDPSession(P.pw); const { windowId } = await c.send('Browser.getWindowForTarget'); await c.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'minimized' } }); await sleep(3000); await c.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal' } }); await front(P.osPid); }, true],
      ['다른 창을 3초 앞에', async (P) => { const b = P.ctx.browser(); const c2 = await b.newContext({ viewport: null }); const w = await c2.newPage(); await w.goto('about:blank'); await w.bringToFront(); await sleep(3000); await c2.close(); await front(P.osPid); }, true],
      ['다른 창을 1초 앞에', async (P) => { const b = P.ctx.browser(); const c2 = await b.newContext({ viewport: null }); const w = await c2.newPage(); await w.goto('about:blank'); await w.bringToFront(); await sleep(1000); await c2.close(); await front(P.osPid); }, false],
    ]) {
      let s2;
      try {
        s2 = await openSolo(eng);
        await act(s2.P);
        await sleep(600);
        const p1 = await phase(s2.P);
        const isAway = p1.away === 'away';
        rows.push([eng, nm, 1, isAway ? 1 : 0, '-', isAway === want ? (want ? '벗어남(맞음)' : '벗어남 아님(맞음)') : '★틀림']);
      } catch (e) { rows.push([eng, `${nm} 오류`, String(e.message).slice(0, 80)]); } finally { await s2?.close().catch(() => {}); }
    }
  }
  writeTable(tdir(ROOT), `${TAG()}-away.md`, rows.map((x) => `| ${x.join(' | ')} |`));
  console.log(`[r161 away] ${rows.length - 1}`);
}

export async function r161Flow(ctx, partArg) {
  const parts = partArg.split(',');
  mkdirSync(tdir(ctx.ROOT), { recursive: true });
  if (parts.includes('ime')) await imeFlow(ctx);
  if (parts.includes('ctrlz')) await ctrlzFlow(ctx);
  if (parts.includes('drawdbg')) await drawDbg(ctx);
  if (parts.includes('away')) await awayFlow(ctx);
  if (parts.includes('draw')) await drawFlow(ctx);
  if (parts.includes('liar')) await liarFlow(ctx);
  if (parts.includes('solo')) await soloFlow(ctx);
  if (parts.includes('wide')) await wideFlow(ctx);
}
