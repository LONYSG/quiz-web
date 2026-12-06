// =============================================================================
// ★★★ R139 2-B — 라이어 화면 검사(최종본 liar-final.html F1~F11 의 상태를 실제 화면으로 · `ui-check --r139=liar`)
//   사람 화면 H(손님 · 참가자) + 소켓 봇(방장 M 포함) · 검사 서버 LIAR_SCALE(단계를 늘림) · MINIGAME_TEST_STEP(liar.testStep · liar.testNextLiar)
//   상태마다 다섯 크기(360×600 · 360×640 · 390×844 · 1280×720 · 1536×864): 화면 스크롤 0 · 카드 안 덩어리 겹침 0 · 카드가 채팅을 덮지 않음 ·
//   누르는 것 ≥ 40 · 휴대폰 채팅 기록 줄 수(3~5) · 누른 뒤 단추 글 가운데 x 차 0 · 사진(PC · 360×640 · 360×600 — 최종본 사진 이름 그대로)
//   인원: LIAR_UI_NS(기본 3,6,10)
// =============================================================================
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { GATE_SIZES, SCROLL_JS, sockBot } from './ui-check-r139.mjs';

const SHOT_SIZES = new Set(['pc', 'm360g', 'm360s']);

/** 라이어 카드 재기 — 덩어리 겹침 · 카드 밖 · 채팅 덮음 · 누르는 것 크기 · 채팅 줄 */
const MEASURE_JS = `JSON.stringify((() => {
  const card = document.querySelector('.liar-card');
  if (!card) return { none: true };
  const cr = card.getBoundingClientRect();
  const R = (e) => { const b = e.getBoundingClientRect(); return { t: b.top, b: b.bottom, l: b.left, r: b.right, h: b.height }; };
  const blocks = [...card.querySelectorAll(':scope > .liar-head, :scope > .liar-timebar, :scope > .liar-band, :scope > .liar-body > *, .liar-votebar, .liar-bubble, .liar-sayboxes, .liar-def-who, .liar-cells, .liar-scores')].filter((e) => e.getClientRects().length && !e.closest('.liar-pop-back'));
  // 카드 안 스크롤(휴대폰 낮은 화면 — 내용만 스크롤 · 투표 줄은 바닥에 붙음): 스크롤 내용이 바닥 투표 줄 밑으로 지나가는 것은 겹침 · 카드 밖에서 뺀다(스크롤로 닿는다) · 투표 줄 · 머리는 카드 안이어야 한다
  const inScroll = card.scrollHeight > card.clientHeight + 1 && getComputedStyle(card).overflowY === 'auto';
  const over = [];
  for (let i = 0; i < blocks.length; i += 1) for (let j = i + 1; j < blocks.length; j += 1) {
    const a = blocks[i], b = blocks[j];
    if (a.contains(b) || b.contains(a)) continue;
    if (inScroll && (!!a.closest('.liar-votebar') !== !!b.closest('.liar-votebar'))) continue; // 바닥 투표 줄 ↔ 그 밑으로 지나가는 내용
    const x = R(a), y = R(b);
    const ov = Math.min(x.b, y.b) - Math.max(x.t, y.t);
    const ovx = Math.min(x.r, y.r) - Math.max(x.l, y.l);
    if (ov > 1 && ovx > 1) over.push((a.className + ' × ' + b.className).slice(0, 80) + ' ' + Math.round(ov));
  }
  const outside = blocks.filter((e) => !inScroll || e.classList.contains('liar-votebar') || e.classList.contains('liar-head')).filter((e) => { const b = R(e); return b.b > cr.bottom + 1 || b.t < cr.top - 1; }).map((e) => e.className.slice(0, 30));
  const chat = document.querySelector('.chat-card');
  const chatTop = chat ? chat.getBoundingClientRect().top : null;
  const coverChat = chatTop !== null && cr.bottom > chatTop + 1 && cr.top < chatTop;
  const small = [...card.querySelectorAll('button')].filter((b) => b.getClientRects().length && !b.disabled && getComputedStyle(b).visibility !== 'hidden').map((b) => ({ t: (b.innerText || b.getAttribute('aria-label') || '').trim().slice(0, 10), h: Math.round(b.getBoundingClientRect().height) })).filter((x) => x.h < 40);
  const log = document.querySelector('.chat-log');
  let lines = null;
  if (log) { const lr = log.getBoundingClientRect(); lines = [...log.querySelectorAll('.chat-line, .chat-system')].filter((l) => { const b = l.getBoundingClientRect(); return b.top >= lr.top - 1 && b.bottom <= lr.bottom + 1 && b.height > 0; }).length; }
  const input = document.querySelector('[data-chat-input]');
  const inputBottom = input ? Math.round(input.getBoundingClientRect().bottom) : null;
  const chatH = chat ? Math.round(chat.getBoundingClientRect().height) : null;
  const logH = log ? Math.round(log.getBoundingClientRect().height) : null;
  const overBy = Math.max(0, card.scrollHeight - card.clientHeight);
  const chain = []; for (let e = card; e && e !== document.body; e = e.parentElement) { const r = e.getBoundingClientRect(); chain.push((e.className || e.tagName).toString().split(' ').slice(0, 2).join('.') + ':' + Math.round(r.top) + '-' + Math.round(r.bottom) + (e.scrollHeight > e.clientHeight + 1 ? '!' + e.scrollHeight + '/' + e.clientHeight : '')); }
  const cen = card.closest('.center');
  const cb = cen ? cen.getBoundingClientRect().bottom : 0;
  const pokes = cen ? [...cen.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().bottom > cb + 1 && e.getClientRects().length).slice(0, 6).map((e) => (e.className?.baseVal ?? e.className ?? e.tagName).toString().split(' ')[0] + ':' + Math.round(e.getBoundingClientRect().bottom - cb) + ':' + getComputedStyle(e).position) : [];
  const sib = cen ? [...cen.children].map((e) => (e.className || e.tagName).toString().split(' ')[0] + ':' + Math.round(e.getBoundingClientRect().height)) : [];
  const cc = chat ? [...chat.querySelectorAll(':scope > *')].map((e) => (e.className || e.tagName).toString().split(' ')[0] + ':' + Math.round(e.getBoundingClientRect().height)) : [];
  return { pokes, chain, sib, cc, over, outside, coverChat, small, lines, inputBottom, ih: innerHeight, overBy, chatH, logH, cardH: Math.round(cr.height) };
})())`;

export async function liarFlow(ctx) {
  const { browser, BASE, ROOT, sleep, record, newPage, signUp, touchDevice, snap, realClick } = ctx;
  const dir = path.join(ROOT, 'tmp', 'r139');
  mkdirSync(dir, { recursive: true });
  const rows = ['| 인원 | 상태 | 크기 | 스크롤 | 겹침 | 카드 밖 | 채팅 덮음 | 40 아래 | 채팅 줄 |', '|---|---|---|---|---|---|---|---|---|'];
  const fails = [];
  const ns = (process.env.LIAR_UI_NS ?? '3,6,10').split(',').map(Number);
  const stamp = Date.now().toString(36).slice(-3);
  for (const n of ns) {
    const shots = n !== 3;
    // ── 방: 방장 봇 M · 봇 n-2 · 사람 H
    const M = await sockBot(ctx, `lm${n}${stamp}`, `방장${n}${stamp}`.slice(0, 10));
    const room = await new Promise((r) => {
      M.once('room.state', (st) => r(st.room));
      M.emit('room.create', { title: `R139 라이어 ${n}`, kind: 'liar', maxPlayers: 10 });
    });
    const bots = [M];
    for (let i = 0; i < n - 2; i += 1) {
      const b = await sockBot(ctx, `lb${n}${i}${stamp}`, `봇${n}${i}닉네임${stamp}`.slice(0, 10) /* ★ R140 C — 인원을 넣지 않아 3 · 6 · 10명 방 봇 닉네임이 겹쳐 뒤 방 봇이 가입에 실패했다 */);
      b.emit('room.join', { roomId: room.code });
      bots.push(b);
      await sleep(80);
    }
    const H = await newPage(browser, `r139liar${n}`, true);
    await touchDevice(H, 1280, 720, false);
    await signUp(H, `lh${n}${stamp}`, `사람열글자닉${n}${stamp}`.slice(0, 10));
    await H.goto(`${BASE}/r/${room.code}`);
    await H.waitFor("document.querySelector('.stage') !== null", 10000);
    await sleep(600);
    for (const b of bots) b.on('liar.state', (p) => (b.lv = p.liar));
    // 채팅 몇 줄(채팅 줄 수를 재려고)
    for (let i = 0; i < 8; i += 1) {
      bots[i % bots.length].emit('chat.send', { text: `채팅 ${i + 1} 누가 라이어야`, epoch: null });
      await sleep(90);
    }
    const idOf = async (so) => so.snap?.me?.accountId ?? null;
    const hId = await H.evaluate("fetch('/api/auth/me').then((r) => r.ok ? r.json() : null).then((j) => j?.account?.accountId ?? null).catch(() => null)");
    const startGame = async (mode) => {
      M.emit('lobby.updateSettings', { questionCount: 5, mode: 'liar', minigameRounds: 3, liarMode: mode });
      await sleep(500);
      if (M.snap?.room?.settings?.liarMode !== undefined && M.snap.room.settings.liarMode !== mode) console.log('  [liar] 설정 안 바뀜:', M.snap.room.settings.liarMode, M.snap.room.state);
      M.emit('game.start', {});
      await H.waitFor("document.querySelector('.liar-card') !== null", 15000);
    };
    const phase = () => H.evaluate("document.querySelector('.liar-card')?.dataset.liarPhase ?? ''");
    const waitPh = (ph, ms = 30000) => H.waitFor(`document.querySelector('.liar-card')?.dataset.liarPhase === '${ph}'`, ms);
    const step = () => M.emit('liar.testStep', {});
    const lv = () => M.lv ?? null;
    const gate = async (label, { name = null, sizes = GATE_SIZES } = {}) => {
      for (const sz of sizes) {
        await touchDevice(H, sz.w, sz.h, !sz.pc);
        await sleep(350);
        const sc = JSON.parse(await H.evaluate(SCROLL_JS));
        const m = JSON.parse(await H.evaluate(MEASURE_JS));
        if (m.none) continue;
        const okLines = sz.pc || m.lines === null || (m.lines >= 3 && m.lines <= 8) /* ★ R142 D13 — 휴대폰 라이어 채팅 기록 최대 5 → 8줄 */;
        const ok = sc.ok && m.over.length === 0 && m.outside.length === 0 && !m.coverChat && m.small.length === 0;
        rows.push(`| ${n} | ${label} | ${sz.w}×${sz.h} | ${sc.ok ? '✓' : `✗ ${sc.sh}`} | ${m.over.length ? m.over.join('; ') : '0'} | ${m.outside.join(',') || '0'}${m.overBy ? ` (카드 안 스크롤 ${m.overBy} · 카드 ${m.cardH} · 채팅 ${m.chatH}/${m.logH})` : ''} | ${m.coverChat ? '✗' : '0'} | ${m.small.map((x) => `${x.t}:${x.h}`).join(',') || '0'} | ${sz.pc ? '—' : m.lines} |`);
        if (!ok) fails.push({ n, label, sz: sz.n, sc, m });
        if (!okLines) fails.push({ n, label, sz: sz.n, lines: m.lines });
        if (shots && name && SHOT_SIZES.has(sz.n)) await snap(H, `${name}-${n}p-${sz.n}`);
      }
      await touchDevice(H, 1280, 720, false);
      await sleep(250);
    };
    // 봇 하나가 말하기(차례면)
    const botSay = async (b, text) => b.emit('chat.send', { text, epoch: null });
    const turnBot = () => {
      const v = lv();
      if (!v || v.phase !== 'describe') return null;
      return bots.find((b) => b.snap?.me?.accountId === v.turn) ?? null;
    };

    // ══ 1판: H = 시민
    await startGame('basic');
    const liarBot = bots[bots.length - 1];
    M.emit('liar.testNextLiar', { target: liarBot.snap?.me?.accountId });
    await sleep(300);
    await gate('F1 배정(시민)', { name: 'liar-final-F1-1' });
    step();
    await waitPh('describe');
    // 첫 차례 봇은 안 냄(미제출) — 넘기기
    let firstSkipped = false;
    let shotOther = false;
    let shotMine = false;
    for (let guard = 0; guard < n * 8; guard += 1) {
      const ph = await phase();
      if (ph === 'discuss') break;
      if (ph === 'spotlight') {
        await sleep(200);
        step();
        await sleep(400);
        continue;
      }
      if (ph !== 'describe') {
        await sleep(200);
        continue;
      }
      const v = lv();
      if (v?.turn && v.turn !== (await H.evaluate("document.querySelector('[data-liar-cell][data-liar-turn]')?.dataset.liarCell ?? ''")) && false) continue;
      const tb = turnBot();
      if (tb) {
        if (!firstSkipped) {
          firstSkipped = true;
          step();
          await sleep(500);
          continue;
        }
        if (!shotOther && (lv()?.says?.length ?? 0) >= 2) {
          shotOther = true;
          await gate('F2 남의 차례', { name: 'liar-final-F2-1' });
        }
        await botSay(tb, guard % 3 === 0 ? '어묵이랑 같이 나오고 남은 국물에 튀김을 찍어 먹으면 정말 최고인 그 음식' : `설명 ${guard}`);
        await sleep(450);
        if (!shotMine && (await phase()) === 'spotlight' && shotOther) {
          await gate('F2 설명 완료 강조(사람 창)', { name: 'liar-final-F2-3', sizes: GATE_SIZES.filter((z) => SHOT_SIZES.has(z.n)) });
        }
        step();
        await sleep(400);
      } else {
        // H 차례 — 채팅 칸이 설명 모드
        const modeOk = await H.waitFor("document.querySelector('[data-liar-chat-mode=\"say\"]') !== null && document.activeElement?.matches('[data-chat-input]')", 3000);
        record(`★★★ R139 2-B F2 내 차례 — 채팅 칸이 설명 모드(분홍 · 딱지 · [설명 내기]) · 커서 저절로 ${n}명`, modeOk, '');
        await H.evaluate("(() => { const i = document.querySelector('[data-chat-input]'); const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value'); d.set.call(i, '빨갛고 매콤'); i.dispatchEvent(new Event('input', { bubbles: true })); })()");
        await gate('F2 내 차례(설명 모드)', { name: 'liar-final-F2-2' });
        shotMine = true;
        await realClick(H, '[data-liar-send="say"]');
        await sleep(400);
        const spot = await H.evaluate("document.querySelector('[data-liar-pop=\"spot\"]') !== null");
        record(`★★★ R139 2-B 설명 완료 → 내 사람 창이 모두에게(강조) ${n}명`, spot, '');
        step();
        await sleep(400);
      }
    }
    await waitPh('discuss', 15000);
    await sleep(300);
    // 사람 창 ⓑ — 칸을 눌러 봄 → 2초 뒤에도 떠 있음 · 닫기
    await H.evaluate("document.querySelector('[data-liar-cell]')?.click()");
    await sleep(2300);
    const seeKept = await H.evaluate("document.querySelector('[data-liar-pop=\"see\"]') !== null");
    record(`★★★ R139 2-B 사람 창 ⓑ — 눌러 연 창은 2초 뒤에도 떠 있음(닫기 · 창 밖까지) ${n}명`, seeKept, '');
    await gate('F2 사람 창(눌러 봄)', { name: 'liar-final-F2-4', sizes: GATE_SIZES.filter((z) => SHOT_SIZES.has(z.n)) });
    await H.evaluate("document.querySelector('[data-liar-pop-close]')?.click()");
    await sleep(300);
    // F3 토론 — [토론 끝] 누르기 전/후 가운데 x
    const cx = () => H.evaluate("(() => { const b = document.querySelector('[data-liar-discuss-end]'); const l = b?.querySelector('.liar-vbtn-label'); if (!b || !l) return null; const x = l.getBoundingClientRect(); const bb = b.getBoundingClientRect(); const v = Math.round(((x.left + x.right) / 2 - (bb.left + bb.right) / 2) * 10) / 10; return v === 0 ? 0 : v; })()");
    await gate('F3 토론', { name: 'liar-final-F3-1' });
    const c0 = await cx();
    await realClick(H, '[data-liar-discuss-end]');
    await sleep(400);
    const c1 = await cx();
    record(`★★★ R139 2-B 토론 끝 누른 뒤 단추 글 가운데 x 차 0(체크는 모서리) ${n}명`, c0 !== null && c1 !== null && Math.abs(c0 - c1) < 0.6, JSON.stringify({ c0, c1 }));
    await gate('F3 토론(누름)', { name: 'liar-final-F3-2' });
    for (const b of bots) b.emit('liar.discussEnd', { on: true });
    await waitPh('vote', 8000);
    await sleep(300);
    // F4 지목 — 칸 누름 → 사람 창(투표하기)
    await gate('F4 지목 투표', { name: 'liar-final-F4-1' });
    const target = bots[0].snap?.me?.accountId;
    await H.evaluate(`document.querySelector('[data-liar-cell="${target}"]')?.click()`);
    await sleep(300);
    await gate('F4 사람 창(투표)', { name: 'liar-final-F4-2', sizes: GATE_SIZES.filter((z) => SHOT_SIZES.has(z.n)) });
    await realClick(H, '[data-liar-pop-vote]');
    await sleep(400);
    const checked = await H.evaluate(`document.querySelector('[data-liar-cell="${target}"] .corner-check.on') !== null`);
    record(`★★★ R139 2-B 지목 — 찍은 칸에 모서리 체크 ${n}명`, checked, '');
    await gate('F4 찍은 뒤', { name: 'liar-final-F4-3' });
    // 동점 만들기: 봇들 돌려 찍기
    const ids = [...bots.map((b) => b.snap?.me?.accountId), hId].filter(Boolean);
    bots.forEach((b, i) => {
      const me = b.snap?.me?.accountId;
      const t = ids[(ids.indexOf(me) + 1) % ids.length];
      b.emit('liar.vote', { target: t === me ? ids[0] : t });
    });
    const tie = await waitPh('tie', 8000);
    if (tie) {
      await sleep(300);
      await gate('F5 동점 창', { name: 'liar-final-F5-1', sizes: GATE_SIZES.filter((z) => SHOT_SIZES.has(z.n)) });
      step();
      await waitPh('revote', 8000);
      await sleep(300);
      await gate('F5 다시 투표', { name: 'liar-final-F5-2' });
    } else record(`R139 2-B 동점 창을 못 봄 ${n}명`, false, await phase());
    // 재투표 — 전원 라이어 봇 지목
    const L = liarBot.snap?.me?.accountId;
    await H.evaluate(`document.querySelector('[data-liar-cell="${L}"]')?.click()`);
    await sleep(250);
    await H.evaluate("document.querySelector('[data-liar-pop-vote]')?.click()");
    for (const b of bots) b.emit('liar.vote', { target: b === liarBot ? ids[0] : L });
    if (process.env.R142_DEBUG) { await sleep(600); console.log('  [dbg] 재투표 뒤', JSON.stringify({ ph: await phase(), voted: M.lv?.votedCount, el: M.lv?.voteEligible, pop: await H.evaluate("!!document.querySelector('[data-liar-pop]')"), cue: await H.evaluate("document.querySelector('[data-liar-cue]')?.innerText ?? null"), cell: await H.evaluate(`!!document.querySelector('[data-liar-cell="${L}"]')`), L, ids })); }
    await waitPh('defense', 8000);
    liarBot.emit('chat.send', { text: '아니 진짜 나 아니야', epoch: null });
    await sleep(200);
    liarBot.emit('chat.send', { text: '뜨거울 때 먹는 건 맞잖아', epoch: null });
    await sleep(200);
    liarBot.emit('chat.send', { text: '다른 사람이 더 수상해', epoch: null });
    await sleep(500);
    await gate('F6 변론', { name: 'liar-final-F6-1' });
    if (process.env.R142_DEBUG) M.on('error', (e) => console.log('  [dbg] M 오류', JSON.stringify(e).slice(0, 200)));
    if (process.env.R142_DEBUG) console.log('  [dbg] 방장', JSON.stringify({ host: M.snap?.room?.hostAccountId, me: M.snap?.me?.accountId }));
    step();
    if (process.env.R142_DEBUG) { await sleep(1500); console.log('  [dbg] 변론 넘김 뒤', JSON.stringify({ dom: await phase(), srv: M.lv?.phase, ends: M.lv ? M.lv.phaseEndsAt - Date.now() : null, conn: M.connected })); }
    await waitPh('final', 8000);
    await sleep(300);
    await gate('F7 최종 투표', { name: 'liar-final-F7-1' });
    const kx = () => H.evaluate("(() => { const b = document.querySelector('[data-liar-yes]'); const l = b?.querySelector('.liar-vbtn-label'); if (!b || !l) return null; const x = l.getBoundingClientRect(); const bb = b.getBoundingClientRect(); const v = Math.round(((x.left + x.right) / 2 - (bb.left + bb.right) / 2) * 10) / 10; return v === 0 ? 0 : v; })()");
    const k0 = await kx();
    if (k0 === null || k0 === undefined) console.log('  [liar] 죽인다 단추:', await H.evaluate("JSON.stringify({ has: !!document.querySelector('[data-liar-yes]'), ph: document.querySelector('.liar-card')?.dataset.liarPhase, txt: document.querySelector('[data-liar-yes]')?.innerText })"));
    await realClick(H, '[data-liar-yes]');
    await sleep(400);
    const k1 = await kx();
    record(`★★★ R139 2-B 죽인다 누른 뒤 글 가운데 x 차 0 ${n}명`, k0 !== null && k1 !== null && Math.abs(k0 - k1) < 0.6, JSON.stringify({ k0, k1 }));
    const same = await H.evaluate("(() => { const a = document.querySelector('[data-liar-yes]')?.getBoundingClientRect(); const b = document.querySelector('[data-liar-no]')?.getBoundingClientRect(); return a && b ? Math.abs(a.width - b.width) < 1 : false; })()");
    record(`★★ R139 2-B 죽인다 · 살린다 같은 너비 ${n}명`, same, '');
    await gate('F7 죽인다 누름', { name: 'liar-final-F7-2' });
    for (const b of bots) if (b !== liarBot) b.emit('liar.final', { yes: true });
    await waitPh('guess', 8000);
    await sleep(300);
    await gate('F8 맞히기(보는 사람)', { name: 'liar-final-F8-1' });
    liarBot.emit('chat.send', { text: '떡뽀끼ㅋㅋ', epoch: null });
    await waitPh('appeal', 8000);
    liarBot.emit('liar.appeal', {});
    await waitPh('appealVote', 8000);
    await sleep(300);
    await gate('F10 이의제기(보는 사람)', { name: 'liar-final-F10-1' });
    await realClick(H, '[data-liar-appeal-yes]');
    for (const b of bots) if (b !== liarBot) b.emit('liar.appealVote', { yes: false });
    await waitPh('reveal', 8000);
    await sleep(400);
    await gate('F9 결과(시민 승)', { name: 'liar-final-F9-1' });
    const noWho = await H.evaluate("!/→/.test(document.querySelector('.liar-card')?.innerText ?? '')");
    record(`★★ R139 2-B 결과 — 누가 누구를 찍었는지 없음 ${n}명`, noWho, '');
    step();
    // ══ 2판: H = 라이어
    await waitPh('assign', 15000);
    if (n !== 3 || true) {
      // 다음 판 라이어는 지금 판 배정 뒤에 정해도 늦다 → 이번 판은 정한 사람이 아닐 수 있다: 3판째를 위해 미리
      M.emit('liar.testNextLiar', { target: hId });
    }
    step();
    // 2판은 빨리 넘김(설명 · 토론 · 투표)
    for (let guard = 0; guard < n * 4; guard += 1) {
      const ph = await phase();
      if (ph === 'reveal') break;
      if (ph === 'describe' || ph === 'spotlight' || ph === 'discuss' || ph === 'tie' || ph === 'defense' || ph === 'final' || ph === 'guess' || ph === 'appeal') step();
      if (ph === 'vote' || ph === 'revote') step();
      await sleep(350);
    }
    await waitPh('reveal', 20000);
    step();
    // ══ 3판: H = 라이어(정해 둠)
    await waitPh('assign', 15000);
    await sleep(300);
    const liarAssign = await H.evaluate("(document.querySelector('.liar-assign-word')?.innerText ?? '').trim()");
    record(`★★★ R139 2-B 배정(라이어) — "당신은 라이어입니다." ${n}명`, liarAssign === '당신은 라이어입니다.', liarAssign);
    await gate('F1 배정(라이어)', { name: 'liar-final-F1-2' });
    step();
    // 설명은 봇들 + H 빨리
    for (let guard = 0; guard < n * 8; guard += 1) {
      const ph = await phase();
      if (ph === 'discuss') break;
      const tb = turnBot();
      if (ph === 'describe' && tb) {
        await botSay(tb, '빨개요');
        await sleep(300);
      } else if (ph === 'describe') {
        await H.evaluate("(() => { const i = document.querySelector('[data-chat-input]'); const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value'); d.set.call(i, '맛있어요'); i.dispatchEvent(new Event('input', { bubbles: true })); })()");
        await H.evaluate("document.querySelector('[data-liar-send]')?.click()");
        await sleep(300);
      } else step();
      await sleep(300);
    }
    await waitPh('discuss', 10000);
    for (const b of bots) b.emit('liar.discussEnd', { on: true });
    await H.evaluate("document.querySelector('[data-liar-discuss-end]')?.click()");
    await waitPh('vote', 8000);
    for (const b of bots) b.emit('liar.vote', { target: hId });
    await H.evaluate(`document.querySelector('[data-liar-cell]:not([disabled])')?.click()`);
    await sleep(200);
    await H.evaluate("document.querySelector('[data-liar-pop-vote]')?.click()");
    await waitPh('defense', 8000);
    await sleep(300);
    const defMode = await H.evaluate("document.querySelector('[data-liar-chat-mode=\"defense\"]') !== null");
    record(`★★★ R139 2-B 지목된 나 — 채팅 칸이 "내 변론" 모드 ${n}명`, defMode, '');
    await gate('F6 변론(나)', { name: 'liar-final-F6-2' });
    step();
    await waitPh('final', 8000);
    await sleep(200);
    const noBtn = await H.evaluate("document.querySelector('[data-liar-yes]') === null && document.querySelector('.liar-dots') !== null");
    record(`★★ R139 2-B 최종 투표 — 지목된 나에게는 단추 없이 동그라미만 ${n}명`, noBtn, '');
    for (const b of bots) b.emit('liar.final', { yes: true });
    await waitPh('guess', 8000);
    await sleep(400);
    const gMode = await H.evaluate("document.querySelector('[data-liar-chat-mode=\"guess\"]') !== null");
    record(`★★★ R139 2-B 잡힌 라이어인 나 — 채팅 칸이 "키워드 맞히기" 모드 ${n}명`, gMode, '');
    await gate('F8 맞히기(라이어인 나)', { name: 'liar-final-F8-2' });
    await H.evaluate("(() => { const i = document.querySelector('[data-chat-input]'); const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value'); d.set.call(i, '절대아닌답'); i.dispatchEvent(new Event('input', { bubbles: true })); })()");
    await H.evaluate("document.querySelector('[data-liar-send]')?.click()");
    await waitPh('appeal', 8000);
    await sleep(300);
    await gate('F10 이의제기(라이어인 나)', { name: 'liar-final-F10-2' });
    step();
    await waitPh('reveal', 8000);
    await sleep(300);
    await gate('F9 결과(라이어 짐 · 나)', { name: 'liar-final-F9-2' });
    // 판 끝 → 결과 화면
    step();
    await H.waitFor("document.querySelector('.liar-card') === null", 20000).catch(() => false);
    await sleep(500);

    // ══ 바보형(6명만 — F11)
    if (n === 6) {
      // 남은 판(3판 중)을 넘겨 게임 끝까지(game.result) — room.state 는 판 중에 다시 오지 않아 라이어 상태(lv) · 결과 신호로 본다
      M.result = false;
      for (let i = 0; i < 300 && !M.result; i += 1) {
        if (lv()?.phase === 'final') for (const b of bots) b.emit('liar.final', { yes: false });
        step();
        await sleep(200);
      }
      M.emit('game.toLobby', {});
      await H.waitFor("document.querySelector('.liar-card') === null", 10000).catch(() => false);
      await sleep(800);
      await startGame('fool');
      for (let i = 0; i < 20 && !(M.lv?.round === 1 && M.lv?.mode); i += 1) await sleep(150);
      record('R139 2-B 바보형 판으로 시작', M.lv?.mode === 'fool', String(M.lv?.mode));
      // 1판 배정 — 다음 판 라이어 = H 로 정하고 1판은 넘김
      M.emit('liar.testNextLiar', { target: hId });
      // 1판을 넘겨 2판 배정까지(2판 라이어 = H)
      for (let guard = 0; guard < 120; guard += 1) {
        const v = lv();
        if (v && v.round >= 2 && v.phase === 'assign') break;
        if (guard === 119) console.log('  [liar] 바보형 2판까지 못 감:', JSON.stringify({ round: v?.round, phase: v?.phase }));
        step();
        await sleep(250);
      }
      await waitPh('assign', 15000);
      await sleep(300);
      const foolAssign = await H.evaluate("(document.querySelector('.liar-assign-word')?.innerText ?? '').trim()");
      record('★★★ R139 2-B F11 바보형 — 라이어도 시민과 같은 꼴(낱말 · "라이어" 글 없음)', foolAssign.length > 0 && !/라이어/.test(foolAssign), foolAssign);
      const chip = await H.evaluate("document.querySelector('[data-liar-mode=\"fool\"]') !== null");
      record('★★ R139 2-B F11 머리 줄 "바보형" 딱지', chip, '');
      await gate('F11 배정(바보형 라이어)', { name: 'liar-final-F11-1' });
      step();
      await waitPh('describe', 8000);
      for (let guard = 0; guard < 40; guard += 1) {
        const ph = await phase();
        if (ph === 'vote') break;
        if (ph === 'discuss') {
          for (const b of bots) b.emit('liar.discussEnd', { on: true });
          await H.evaluate("document.querySelector('[data-liar-discuss-end]')?.click()");
        } else step();
        await sleep(300);
      }
      await waitPh('vote', 8000);
      for (const b of bots) b.emit('liar.vote', { target: hId });
      await H.evaluate(`document.querySelector('[data-liar-cell]:not([disabled])')?.click()`);
      await sleep(200);
      await H.evaluate("document.querySelector('[data-liar-pop-vote]')?.click()");
      await waitPh('defense', 8000);
      step();
      await waitPh('final', 8000);
      for (const b of bots) b.emit('liar.final', { yes: true });
      await waitPh('guess', 8000);
      await sleep(500);
      const foolReveal = await H.evaluate("JSON.stringify({ word: document.querySelector('[data-liar-band=\"liar-guess\"] .liar-band-word')?.innerText ?? '', struck: document.querySelector('[data-liar-fool-struck]')?.innerText ?? '' })").then(JSON.parse);
      record('★★★ R139 2-B F11 정체 공개(라이어 본인) — "당신이 라이어였습니다." + 받았던 낱말 줄 그음', foolReveal.word === '당신이 라이어였습니다.' && foolReveal.struck.length > 0, JSON.stringify(foolReveal));
      await gate('F11 정체 공개(나)', { name: 'liar-final-F11-2' });
      step();
      await waitPh('reveal', 8000);
      await sleep(400);
      const cells = await H.evaluate("document.querySelector('[data-liar-result-cells]')?.dataset.liarResultCells ?? ''");
      record('★★★ R139 2-B F11 결과 네 칸(라이어 · 키워드 · 받은 단어 · 라이어의 답)', cells === '4', cells);
      await gate('F11 결과 네 칸', { name: 'liar-final-F11-3' });

      // ══ ★ 2부 점검 — 다음 바퀴(살린다가 이김): 2바퀴 토론 · 사람 창 꼴
      M.result = false;
      for (let i = 0; i < 300 && M.lv && !(M.lv.round === M.lv.rounds && M.lv.phase === 'reveal'); i += 1) {
        if (lv()?.phase === 'final') for (const b of bots) b.emit('liar.final', { yes: false });
        step();
        await sleep(150);
      }
      step();
      await H.waitFor("document.querySelector('.liar-card') === null", 15000).catch(() => false);
      M.emit('game.toLobby', {});
      await sleep(1200);
      await startGame('basic');
      for (let i = 0; i < 20 && !(M.lv?.round === 1 && M.lv?.phase); i += 1) await sleep(150);
      const sayRound = async (bout) => {
        for (let guard = 0; guard < n * 8; guard += 1) {
          const v = lv();
          if (!v || v.phase === 'discuss') break;
          if (v.phase === 'describe' && v.bout === bout) {
            const tb = bots.find((b) => b.snap?.me?.accountId === v.turn);
            if (tb) {
              await botSay(tb, `${bout}바퀴 설명 ${guard}`);
              await sleep(350);
            } else step();
          } else step();
          await sleep(250);
        }
      };
      step(); // 배정 → 설명
      await waitPh('describe', 8000);
      await sayRound(1);
      await waitPh('discuss', 8000);
      for (const b of bots) b.emit('liar.discussEnd', { on: true });
      await H.evaluate("document.querySelector('[data-liar-discuss-end]')?.click()");
      await waitPh('vote', 8000);
      const tgt = bots[1].snap?.me?.accountId;
      for (const b of bots) b.emit('liar.vote', { target: b === bots[1] ? M.snap?.me?.accountId : tgt });
      await H.evaluate(`document.querySelector('[data-liar-cell="${tgt}"]')?.click()`);
      await sleep(250);
      await H.evaluate("document.querySelector('[data-liar-pop-vote]')?.click()");
      await waitPh('defense', 8000);
      step();
      await waitPh('final', 8000);
      for (const b of bots) b.emit('liar.final', { yes: false });
      await H.evaluate("document.querySelector('[data-liar-no]')?.click()");
      // 살린다가 이기면 다음 바퀴 = 짧은 토론 → 다시 투표(설명은 다시 하지 않는다 — server nextBout) — 2바퀴 토론 화면에서 사람 창
      await H.waitFor("document.querySelector('.liar-card')?.dataset.liarBout === '2'", 10000).catch(() => false);
      await sleep(400);
      const who = bots.map((b) => b.snap?.me?.accountId).find((id) => (lv()?.says ?? []).some((x) => x.accountId === id && x.kind === 'say' && !x.missing));
      await H.evaluate(`document.querySelector('[data-liar-cell="${who}"]')?.click()`);
      await sleep(400);
      const tags = await H.evaluate("[...document.querySelectorAll('[data-liar-pop] .liar-saybox-tag')].map((e) => e.innerText).join(',')");
      const bout = await H.evaluate("document.querySelector('.liar-card')?.dataset.liarBout ?? ''");
      record('★★ R139 2-B 다음 바퀴(살린다 승) — 2바퀴 토론 · 사람 창은 1바퀴 설명 상자 그대로("설명")', bout === '2' && tags === '설명', JSON.stringify({ bout, tags }));
      await gate('2바퀴 토론 · 사람 창', { name: 'liar-final-bout2' });
    }
    for (const b of bots) b.close();
    H.close();
  }
  writeFileSync(path.join(dir, 'after-liar.md'), rows.join('\n') + '\n');
  writeFileSync(path.join(dir, 'after-liar-fails.json'), JSON.stringify(fails, null, 1));
  record(`★★★ R139 2-B 라이어 — 상태 × 크기 스크롤 0 · 겹침 0 · 카드 밖 0 · 채팅 덮음 0 · 40 아래 0 · 휴대폰 채팅 줄 3~8`, fails.length === 0, JSON.stringify(fails.slice(0, 6)).slice(0, 1500));
}
