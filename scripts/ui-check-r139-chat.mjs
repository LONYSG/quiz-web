// =============================================================================
// ★★★ R139 2-E — 휴대폰 채팅 칸 안 스크롤(`ui-check --r139=chat`)
//   방 대기 · 퀴즈(문제) · 노래(듣는 중) · 라이어(설명) × 다섯 크기:
//   채팅 100줄 → 페이지 scrollHeight = clientHeight(화면 스크롤 0) · 채팅 칸만 넘침(scrollHeight > clientHeight) ·
//   칸을 위로 올림(손가락 끌기) → 페이지는 그대로(scrollY 0) · 올려 보는 동안 새 글 → 자리 지킴 + ↓ 단추 · ↓ 누르면 맨 아래 · 맨 아래면 새 글을 따라감
// =============================================================================
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { GATE_SIZES, SCROLL_JS, sockBot } from './ui-check-r139.mjs';

const LOG_JS = `JSON.stringify((() => { const l = document.querySelector('.chat-card:not([hidden]) .chat-log'); if (!l || !l.getClientRects().length) return null; const r = l.getBoundingClientRect(); return { sh: l.scrollHeight, ch: l.clientHeight, top: Math.round(l.scrollTop), atBottom: l.scrollHeight - l.scrollTop - l.clientHeight < 24, x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), h: Math.round(r.height), down: !!document.querySelector('.chat-down'), sy: Math.round(scrollY), lines: l.querySelectorAll('.chat-line').length }; })())`;

export async function chatFlow(ctx) {
  const { browser, BASE, ROOT, sleep, record, newPage, signUp, touchDevice, snap } = ctx;
  const dir = path.join(ROOT, 'tmp', 'r139');
  mkdirSync(dir, { recursive: true });
  const rows = ['| 화면 | 크기 | 페이지 스크롤 | 채팅 칸(내용/보임) | 끌어 올림 뒤 칸 위치 · 페이지 scrollY | 새 글 — 자리 지킴 · ↓ | ↓ 누름 → 맨 아래 | 맨 아래에서 새 글 따라감 |', '|---|---|---|---|---|---|---|---|'];
  const fails = [];
  const stamp = Date.now().toString(36).slice(-3);
  const M = await sockBot(ctx, `cm${stamp}`, `방장${stamp}`);
  const room = await new Promise((r) => {
    M.once('room.state', (st) => r(st.room));
    M.emit('room.create', { title: 'R139 채팅', kind: 'quiz', maxPlayers: 10 });
  });
  const bots = [M];
  for (let i = 0; i < 4; i += 1) {
    const b = await sockBot(ctx, `cb${i}${stamp}`, `채팅봇${i}${stamp}`);
    b.emit('room.join', { roomId: room.code });
    bots.push(b);
    await sleep(80);
  }
  const H = await newPage(browser, 'r139chat', true);
  await touchDevice(H, 360, 640, true);
  await signUp(H, `ch${stamp}`, `사람${stamp}`);
  await H.goto(`${BASE}/r/${room.code}`);
  await H.waitFor("document.querySelector('.stage') !== null", 10000);
  await sleep(600);
  let seq = 0;
  // 봇 넷이 돌아가며(한 사람 5초 5글 — 도배 막기 · 검사 서버는 CHAT_RATE_MAX 를 올린다)
  const pour = async (k) => {
    for (let i = 0; i < k; i += 1) {
      seq += 1;
      bots[1 + (seq % 4)].emit('chat.send', { text: `줄 ${seq} 이전 채팅을 올려 본다`, epoch: null });
      if (i % 10 === 9) await sleep(60);
    }
    await sleep(700);
  };
  const touchDrag = async (x, y, dy) => {
    const T = (yy) => [{ x, y: yy, id: 1 }];
    await H.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: T(y) });
    for (let i = 1; i <= 8; i += 1) {
      await H.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: T(y + (dy * i) / 8) });
      await sleep(16);
    }
    await H.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(1200); // 손을 뗀 뒤 관성 스크롤이 멈출 때까지
  };
  const check = async (label, shotName = null) => {
    for (const sz of GATE_SIZES) {
      await touchDevice(H, sz.w, sz.h, !sz.pc);
      await sleep(400);
      // 맨 아래에서 시작
      await H.evaluate("document.querySelector('.chat-down')?.click(); (() => { const l = document.querySelector('.chat-log'); if (l) l.scrollTop = l.scrollHeight; })()");
      await sleep(200);
      const sc = JSON.parse(await H.evaluate(SCROLL_JS));
      const a = JSON.parse(await H.evaluate(LOG_JS));
      if (!a) {
        rows.push(`| ${label} | ${sz.w}×${sz.h} | ${sc.ok ? '✓' : `✗ ${sc.sh}`} | 채팅 칸 없음 | — | — | — | — |`);
        continue;
      }
      // 손가락으로 칸을 아래로 끌어(내용을 위로) 이전 글을 본다 — 휴대폰은 터치 · PC 는 휠
      if (sz.pc) {
        await H.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: a.x, y: a.y, deltaX: 0, deltaY: -600 });
        await sleep(400);
      } else await touchDrag(a.x, a.y - a.h / 3, Math.min(a.h * 0.8, 260));
      const b = JSON.parse(await H.evaluate(LOG_JS));
      // 올려 보는 동안 새 글 → 자리 지킴 + ↓
      await pour(2);
      const c = JSON.parse(await H.evaluate(LOG_JS));
      // ↓ 누름 → 맨 아래
      await H.evaluate("document.querySelector('.chat-down')?.click()");
      await sleep(400);
      const d = JSON.parse(await H.evaluate(LOG_JS));
      // 맨 아래에서 새 글 → 따라감
      await pour(2);
      const e = JSON.parse(await H.evaluate(LOG_JS));
      const ok = sc.ok && a.sh > a.ch && b.top < a.top - 20 && b.sy === 0 && Math.abs(c.top - b.top) <= 2 && c.down && d.atBottom && !d.down && e.atBottom;
      rows.push(`| ${label} | ${sz.w}×${sz.h} | ${sc.ok ? '✓' : `✗ ${sc.sh}`} | ${a.sh}/${a.ch} | ${a.top} → ${b.top} · ${b.sy} | ${Math.abs(c.top - b.top) <= 2 ? '✓' : `✗ ${b.top}→${c.top}`} · ${c.down ? '↓' : '✗'} | ${d.atBottom && !d.down ? '✓' : '✗'} | ${e.atBottom ? '✓' : '✗'} |`);
      if (!ok) fails.push({ label, sz: sz.n, sc, a, b, c, d, e });
      if (shotName && !sz.pc) {
        await H.evaluate("(() => { const l = document.querySelector('.chat-log'); if (l) l.scrollTop = Math.max(0, l.scrollTop - 200); })()");
        await sleep(300);
        await snap(H, `chat-${shotName}-${sz.n}`);
      }
    }
    await touchDevice(H, 1280, 720, false);
  };
  // ── 방 대기
  await pour(100);
  await sleep(5500); // ★ R141 — 100줄 붓기는 봇 하나당 25줄이라 도배 잠금(5초 · D-228)에 걸린다 → 풀린 뒤 재기(옛: 첫 경우 새 글 두 줄이 버려져 가끔 실패)
  await check('방 대기', 'lobby');
  // ── 퀴즈(문제)
  M.emit('lobby.updateSettings', { mode: 'quiz', minigameOnly: false, questionCount: 5 });
  await sleep(400);
  M.emit('game.start', {});
  await H.waitFor("document.querySelector('.question-card') !== null", 20000).catch(() => false);
  await sleep(800);
  await check('퀴즈 문제', 'quiz');
  M.emit('host.forceEnd', {});
  await sleep(1200);
  M.emit('game.toLobby', {});
  await sleep(1000);
  // ── 노래(듣는 중)
  M.emit('lobby.updateSettings', { mode: 'song', minigameOnly: false, songCount: 5, questionCount: 5 });
  await sleep(400);
  M.emit('game.start', {});
  await H.waitFor("document.querySelector('[data-song-play], .song-card, .question-card') !== null", 20000).catch(() => false);
  await sleep(800);
  await check('노래 듣는 중', 'song');
  M.emit('host.forceEnd', {});
  await sleep(1200);
  M.emit('game.toLobby', {});
  await sleep(1000);
  // ── 라이어(설명)
  M.emit('lobby.updateSettings', { mode: 'liar', minigameRounds: 3, liarMode: 'basic' });
  await sleep(400);
  M.emit('game.start', {});
  await H.waitFor("document.querySelector('.liar-card') !== null", 20000).catch(() => false);
  await sleep(800);
  await check('라이어', 'liar');
  M.emit('host.forceEnd', {});
  await sleep(800);
  for (const b of bots) b.close();
  H.close();
  writeFileSync(path.join(dir, 'after-chat.md'), rows.join('\n') + '\n');
  writeFileSync(path.join(dir, 'after-chat-fails.json'), JSON.stringify(fails, null, 1));
  record('★★★ R139 2-E 채팅 칸 안 스크롤 — 네 화면 × 다섯 크기: 페이지 스크롤 0 · 채팅 칸만 넘침 · 끌어 올림 = 칸만(페이지 0) · 올려 보는 동안 새 글은 자리 지킴 + ↓ · ↓ → 맨 아래 · 맨 아래면 따라감', fails.length === 0, JSON.stringify(fails.slice(0, 3)).slice(0, 1500));
}
