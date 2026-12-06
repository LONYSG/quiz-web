// =============================================================================
// ★★★ R141 — 나머지 부분(`ui-check --r141=b,f,g,c`) — scripts/ui-check-r141.mjs 가 부른다
//   b  작은 휴대폰 키보드가 뜬 화면(보이는 높이만 줄임 — R140 E-2 길) × 화면 상태 전부 × 360×340 · 360×380 · 390×584
//   f  위 막대 단추 폭 · 높이 × 화면 × 휴대폰 세 크기
//   g  일시정지 화면 × 방장 / 방장 아님 × 인원 × 다섯 크기
//   c  순서대로 설명 화면 × 다섯 크기 + 20종 설명 글 줄 수
// =============================================================================
import { GATE_SIZES, SCROLL_JS, sockBot } from './ui-check-r139.mjs';
import { TAG, table, dump, gbCreateRoom } from './ui-check-r141.mjs';

const SZ = Object.fromEntries(GATE_SIZES.map((s) => [s.n, s]));

/** 키보드가 뜬 화면 잰 값 — 겹침(카드 안 덩어리 · 누르는 것 · 힌트 줄) · 입력칸 보임 · 화면 스크롤 · 채팅 줄 · 빈 테두리 상자 · 가려진 필수 글 */
export const KBX = `JSON.stringify((() => {
  const se = document.scrollingElement; const vv = window.visualViewport;
  const vt = vv ? vv.offsetTop : 0, vb = vv ? vv.offsetTop + vv.height : innerHeight;
  const R = (e) => e.getBoundingClientRect();
  const vis = (e) => { if (!e || !e.getClientRects().length) return false; const cs = getComputedStyle(e); return cs.visibility !== 'hidden' && cs.display !== 'none' && parseFloat(cs.opacity) > 0.05; };
  const input = [...document.querySelectorAll('.chat-card:not([hidden]) .chat-input-row input, [data-solo-input], .liar-dock input, .liar-dock textarea')].find(vis);
  const ir = input ? R(input) : null;
  const card = [...document.querySelectorAll('.center-main > .question-card, .center-main > .liar-card, .center-main > .draw-card, .center-main > .card, .solo-q, [data-solo-q]')].find(vis);
  const cr = card ? R(card) : null;
  // 겹침 — 카드 안 덩어리(직계) + 누르는 것 + 힌트 줄 + 문제 글: 서로 품지 않는 둘이 2px 넘게 겹치면
  const pool = card ? [...new Set([...card.children, ...card.querySelectorAll('button, .q-hint, .q-text, .q-timebar, .reveal, .ceremony, .winner, .liar-say, .liar-vote, input')])].filter(vis) : [];
  const scroller = (e) => { let p = e.parentElement; while (p && p !== card?.parentElement) { const oy = getComputedStyle(p).overflowY; if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight + 1) return p; p = p.parentElement; } return null; };
  const hits = [];
  for (let i = 0; i < pool.length; i += 1) for (let j = i + 1; j < pool.length; j += 1) {
    const a = pool[i], b = pool[j];
    if (a.contains(b) || b.contains(a)) continue;
    // 떠 있는 것 · 붙어 있는 것(sticky — 라이어 투표 줄은 카드 바닥에 붙고 표가 그 아래로 스크롤된다 · R139 2-B)은 겹침이 아니다
    if (/absolute|sticky/.test(getComputedStyle(a).position + getComputedStyle(b).position) || a.closest('.liar-votebar') || b.closest('.liar-votebar')) continue;
    const ra = R(a), rb = R(b);
    const w = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left), h = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
    if (w > 2 && h > 2) hits.push((a.className || a.tagName).toString().split(' ')[0] + '↔' + (b.className || b.tagName).toString().split(' ')[0] + ' ' + Math.round(h));
  }
  // 가려진 필수 글: 문제 글 · 힌트 줄 · 누르는 것이 보이는 영역(키보드 위) 밖이거나 카드 밖으로 잘림(칸 안 스크롤 안이면 됨)
  const need = card ? [...card.querySelectorAll('.q-text, .q-hint, button, .liar-word, .liar-topic')].filter(vis) : [];
  // 카드 자체가 보이는 영역 위 · 아래로 잘림(카드 안 스크롤이 아니라 카드 틀이 밖으로)
  const cardCut = cr ? Math.round(Math.max(vt - cr.top, cr.bottom - vb, 0)) : 0;
  const cut = need.filter((e) => { if (scroller(e)) return false; const r = R(e); return r.top < vt - 1 || r.bottom > vb + 1 || (cr && (r.bottom > cr.bottom + 1 || r.top < cr.top - 1)); }).map((e) => (e.className || e.tagName).toString().split(' ')[0]);
  const log = [...document.querySelectorAll('.chat-card:not([hidden]) .chat-log')].find(vis);
  const lr = log ? R(log) : null;
  const line = log ? (log.querySelector('.chat-line, .chat-system') ? R(log.querySelector('.chat-line, .chat-system')).height : 24) : 24;
  const pad = log ? parseFloat(getComputedStyle(log).paddingTop) + parseFloat(getComputedStyle(log).paddingBottom) : 0;
  const qt = card?.querySelector('.q-text');
  return {
    kb: document.documentElement.classList.contains('kb-open'), fit: !!document.querySelector('.room.kb-fit'),
    page: { sh: se.scrollHeight, ih: innerHeight, ok: se.scrollHeight <= innerHeight + 1 && se.scrollWidth <= innerWidth + 1 },
    input: ir ? { seen: ir.top >= vt - 1 && ir.bottom <= vb + 1, top: Math.round(ir.top), bottom: Math.round(ir.bottom) } : null,
    vv: [Math.round(vt), Math.round(vb)],
    card: cr ? Math.round(cr.height) : 0, cardScroll: card ? card.scrollHeight - card.clientHeight : 0,
    qScroll: qt ? qt.scrollHeight - qt.clientHeight : 0,
    hits: [...new Set(hits)], cut: [...new Set(cut), ...(cardCut > 1 ? ["카드 틀 " + cardCut + "px 밖"] : [])],
    log: lr ? { h: Math.round(lr.height), lines: Math.max(0, Math.floor((lr.height - pad) / Math.max(1, line))), box: lr.height > 0 && lr.height < line + pad } : null,
  };
})())`;

export async function partB(ctx) {
  const { browser, BASE, ROOT, sleep, record, newPage, signUp, touchDevice, snap, realClick } = ctx;
  const rows = ['| 화면 | 높이 | kb-open · kb-fit | 겹침 | 입력칸 보임 | 화면 스크롤 | 가려진 필수 | 채팅 줄 · 빈 상자 | 문제 글 칸 안 스크롤 |', '|---|---|---|---|---|---|---|---|---|'];
  const out = [];
  const stamp = Date.now().toString(36).slice(-3);
  const KBS = [[360, 340, 600, 'm360s-kb'], [360, 380, 640, 'm360g-kb'], [390, 584, 844, 'm390-kb']];
  const M = await sockBot(ctx, `kbm${stamp}`, `방장${stamp}`);
  const room = await new Promise((r) => { M.once('room.state', (st) => r(st.room)); M.emit('room.create', { title: 'R141 키보드', kind: 'quiz', maxPlayers: 10 }); });
  const bots = [M];
  for (let i = 0; i < 3; i += 1) {
    const b = await sockBot(ctx, `kbb${i}${stamp}`, `키보드봇${i}${stamp}`);
    b.emit('room.join', { roomId: room.code });
    bots.push(b);
    await sleep(80);
  }
  for (const b of bots) b.on('liar.state', (p) => (b.lv = p.liar));
  const H = await newPage(browser, 'r141b', true);
  await touchDevice(H, 360, 600, true);
  await signUp(H, `kbp${stamp}`, `사람${stamp}`);
  await H.goto(`${BASE}/r/${room.code}`);
  await H.waitFor("document.querySelector('.stage') !== null", 10000);
  await sleep(600);
  for (let i = 0; i < 30; i += 1) { bots[1 + (i % 3)].emit('chat.send', { text: `채팅 ${i + 1} 키보드 위`, epoch: null }); if (i % 8 === 7) await sleep(400); }
  await sleep(600);
  const check = async (label, shot = false) => {
    for (const [w, h, fh, n] of KBS) {
      await touchDevice(H, w, fh, true);
      await sleep(400);
      const focused = await H.evaluate("(() => { const i = [...document.querySelectorAll('.chat-card:not([hidden]) .chat-input-row input, [data-solo-input], .liar-dock input, .liar-dock textarea')].find((e) => e.getClientRects().length && !e.disabled); if (!i) return false; i.focus(); return document.activeElement === i; })()");
      await sleep(200);
      await touchDevice(H, w, h, true); // 자판이 올라온 것처럼 — 보이는 높이만 줄인다(초점은 그대로)
      await sleep(700);
      const m = JSON.parse(await H.evaluate(KBX));
      out.push({ label, n, w, h, focused, ...m });
      rows.push(`| ${label} | ${w}×${h} | ${m.kb ? '✓' : '✗'} · ${m.fit ? 'fit' : '없음'} | ${m.hits.length ? m.hits.join('<br>') : '0'} | ${m.input ? (m.input.seen ? '✓' : `✗ ${m.input.top}~${m.input.bottom} / ${m.vv.join('~')}`) : '입력칸 없음'} | ${m.page.ok ? '0' : `+${m.page.sh - m.page.ih}`} | ${m.cut.join(',') || '0'} | ${m.log ? `${m.log.lines}줄 ${m.log.h}px${m.log.box ? ' ★빈 상자' : ''}` : '숨김'} | ${m.qScroll > 0 ? `${m.qScroll}px` : '—'} |`);
      if (shot) await snap(H, `b-${label.replace(/\s+/g, '')}-${TAG()}-${w}x${h}`);
      await H.evaluate('document.activeElement?.blur()');
      await touchDevice(H, w, fh, true);
      await sleep(300);
    }
  };
  const answerOf = async (text) => ctx.withPg(async (c) => (await c.query(`SELECT qa.answer_text FROM question_answers qa JOIN questions q ON q.id = qa.question_id WHERE q.question_text = $1 ORDER BY qa.is_primary DESC, qa.id LIMIT 1`, [text])).rows[0]?.answer_text ?? '');
  // ── 방 대기
  await check('방 대기', true);
  // ── 퀴즈(긴 문제 — 검사 서버 길 /debug/next-questions 로 가장 긴 문제를 먼저)
  const longIds = await ctx.withPg(async (c) => (await c.query(`SELECT id::text FROM questions WHERE status = 'approved' AND is_active AND question_type = 'short_answer' ORDER BY char_length(question_text) DESC, id LIMIT 3`)).rows.map((r) => r.id));
  await fetch(`${BASE}/debug/next-questions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ roomId: room.id, ids: longIds }) }).catch(() => null);
  M.emit('lobby.updateSettings', { mode: 'quiz', minigameOnly: false, minigames: false, questionCount: 5 });
  await sleep(400);
  M.emit('game.start', {});
  await H.waitFor("document.querySelector('.question-card .q-text') !== null", 25000).catch(() => false);
  await sleep(600);
  const qlen = await H.evaluate("document.querySelector('.q-text')?.dataset.text?.length ?? 0");
  await check(`퀴즈 문제(${qlen}자)`, true);
  await H.waitFor("document.querySelector('.q-hint-general.open') !== null", 20000).catch(() => false);
  await sleep(400);
  await check('퀴즈 힌트 뒤');
  await H.waitFor("[...document.querySelectorAll('.q-hint.open')].length >= 2", 20000).catch(() => false);
  await sleep(400);
  bots[1].emit('skip.vote', { vote: true, epoch: bots[1].epoch ?? M.epoch ?? null });
  await sleep(500);
  await check('퀴즈 초성 · 넘기기 투표 중', true);
  // 정답 공개 + 세리머니(정답자 소감)
  const text = await H.evaluate("document.querySelector('.q-text')?.dataset.text ?? ''");
  const ans = await answerOf(text);
  bots[2].emit('chat.send', { text: ans, epoch: bots[2].epoch ?? M.epoch ?? null });
  await H.waitFor("document.querySelector('.reveal') !== null", 8000).catch(() => false);
  await sleep(300);
  bots[2].emit('chat.send', { text: '이 정도 길이면 소감 칸은 어떻게 보일까 줄이 바뀌고 넘치면 줄임표로 끝나야 한다', epoch: null });
  await sleep(700);
  await check('퀴즈 정답 공개 · 세리머니', true);
  // 결과
  M.emit('host.forceEnd', {});
  await H.waitFor("document.querySelector('.ranking') !== null", 15000).catch(() => false);
  await sleep(800);
  await check('결과', true);
  M.emit('game.toLobby', {});
  await sleep(1200);
  // ── 노래
  M.emit('lobby.updateSettings', { questionCount: 5, mode: 'song', songCount: 10 });
  await sleep(500);
  M.emit('game.start', {});
  await H.waitFor("document.querySelector('.question-card') !== null", 25000).catch(() => false);
  await sleep(1200);
  await check('노래 판', true);
  M.emit('host.forceEnd', {});
  await sleep(1500);
  M.emit('game.toLobby', {});
  await sleep(1200);
  for (const x of bots) x.close();
  // ── 라이어 · 캐치는 그 종류로 새 방(공방 — 방 종류는 방 관리에서 바꾼다 · 검사는 처음부터 그 종류로 만든다)
  const kindRoom = async (kind, tag) => {
    const M2 = await sockBot(ctx, `kb${tag}m${stamp}`, `${tag}방장${stamp}`.slice(0, 10));
    const rm = await new Promise((r) => { M2.once('room.state', (st) => r(st.room)); M2.emit('room.create', { title: `R141 ${kind}`, kind, maxPlayers: 10 }); });
    const bs = [M2];
    for (let i = 0; i < 3; i += 1) {
      const b = await sockBot(ctx, `kb${tag}${i}${stamp}`, `${tag}봇${i}${stamp}`.slice(0, 10));
      b.emit('room.join', { roomId: rm.code });
      b.on('liar.state', (p) => (b.lv = p.liar));
      bs.push(b);
      await sleep(80);
    }
    // 앞 방에서 먼저 나간다(옛: 사람 화면이 앞 방에 남아 방장을 넘겨받고 새 방에 못 들어갔다 — 캐치 줄이 실제로는 앞 방 대기 화면이었다)
    await touchDevice(H, 1280, 720, false);
    await sleep(300);
    await H.evaluate("document.querySelector('button[aria-label=나가기]')?.click()");
    await H.waitFor("document.querySelector('.confirm-modal[data-kind=leave]') !== null", 3000).catch(() => false);
    await H.evaluate("document.querySelector('.confirm-modal[data-kind=leave] .confirm-actions button.primary')?.click()");
    await sleep(800);
    await H.goto(`${BASE}/r/${rm.code}`);
    await H.waitFor("document.querySelector('.stage') !== null", 10000).catch(() => false);
    await sleep(600);
    for (let i = 0; i < 12; i += 1) { bs[1 + (i % 3)].emit('chat.send', { text: `${kind} 채팅 ${i + 1}`, epoch: null }); await sleep(120); }
    return { M2, bs, rm };
  };
  // 라이어(사람 = 시민 · 단계마다 · 설명은 내 차례일 때)
  {
    const { M2, bs } = await kindRoom('liar', 'lr');
    M2.emit('lobby.updateSettings', { questionCount: 5, mode: 'liar', minigameRounds: 2, liarMode: 'basic' });
    await sleep(500);
    M2.emit('game.start', {});
    await H.waitFor("document.querySelector('.liar-card') !== null", 20000).catch(() => false);
    M2.emit('liar.testNextLiar', { target: bs[3].snap?.me?.accountId });
    await sleep(400);
    const lph = () => H.evaluate("document.querySelector('.liar-card')?.dataset.liarPhase ?? ''");
    const seen = new Set();
    for (let guard = 0; guard < 60; guard += 1) {
      const ph = await lph();
      if (!ph) break;
      const myTurn = await H.evaluate("!!document.querySelector('.liar-dock input:not(:disabled), .liar-dock textarea:not(:disabled)')");
      const key = ph === 'describe' ? (myTurn ? 'describe-me' : 'describe') : ph;
      if (!seen.has(key) && ['describe-me', 'discuss', 'vote', 'defense', 'guess'].includes(key)) {
        seen.add(key);
        await check(`라이어 ${key}`, key !== 'discuss');
      }
      if (seen.has('defense') || ph === 'reveal' || ph === 'final' || ph === 'result') break;
      // 설명 단계 — 봇 차례면 그 봇이 설명을 쳐서 차례를 넘긴다(사람 차례가 오게) · 그 밖은 단계 넘기기
      const turn = bs[0].lv?.phase === 'describe' ? bs[0].lv?.turn : null;
      const turnBot = turn ? bs.find((x) => x.snap?.me?.accountId === turn) : null;
      if (ph === 'describe' && turnBot) turnBot.emit('chat.send', { text: '이건 동그랗게 생겼어요', epoch: null });
      else if (!(ph === 'describe' && !seen.has('describe-me') && turn && !turnBot)) M2.emit('liar.testStep', {});
      await sleep(900);
    }
    if (!seen.has('describe-me')) rows.push('| 라이어 describe-me | — | 내 설명 차례를 못 만남(검사 순서) | | | | | | |');
    M2.emit('host.forceEnd', {});
    await sleep(1000);
    for (const x of bs) x.close();
  }
  // 캐치(사람 = 맞히는 사람)
  {
    const { M2, bs } = await kindRoom('draw', 'dr');
    M2.emit('lobby.updateSettings', { questionCount: 5, mode: 'draw', minigameRounds: 2 });
    await sleep(500);
    M2.emit('game.start', {});
    await H.waitFor("document.querySelector('[data-draw-stage], .draw-stage, .draw-card, canvas') !== null", 20000).catch(() => false);
    await sleep(1500);
    await check('캐치 맞히는 사람', true);
    M2.emit('host.forceEnd', {});
    await sleep(1000);
    for (const x of bs) x.close();
  }
  // ── 혼자 하기 문제
  await touchDevice(H, 360, 600, true);
  await H.goto(`${BASE}/`);
  await H.waitFor("document.querySelector('[data-gb-solo]') !== null", 10000).catch(() => false);
  await sleep(400);
  await realClick(H, '[data-gb-solo]');
  await H.waitFor("document.querySelector('[data-solo-start]') !== null", 8000).catch(() => false);
  await sleep(300);
  await realClick(H, '[data-solo-start]');
  await H.waitFor("document.querySelector('[data-solo-q]')?.dataset.soloPhase === 'question'", 15000).catch(() => false);
  await sleep(500);
  await check('혼자 하기 문제', true);
  H.close();
  table(ROOT, 'b', rows);
  dump(ROOT, 'b', out);
  const bad = out.filter((r) => r.hits.length || (r.input && !r.input.seen) || !r.page.ok || r.cut.length || r.log?.box);
  record(`★★★ R141 B 키보드가 뜬 높이 셋 × 화면 ${new Set(out.map((r) => r.label)).size}가지 — 겹침 0 · 입력칸 보임 · 화면 스크롤 0 · 가려진 필수 0 · 빈 채팅 상자 0(나쁜 칸 ${bad.length})`, bad.length === 0, JSON.stringify(bad.slice(0, 6).map((r) => ({ l: r.label, s: `${r.w}x${r.h}`, hits: r.hits, in: r.input, p: r.page, cut: r.cut, log: r.log }))));
}

// ─────────────────────────────────────────────────────────────────────────────
// F — 위 막대 단추(사람 수 · ☰ · 친구 · 뒤로 …) 폭 · 높이 × 화면(첫 화면 · 방 대기 · 판 · 결과 · 혼자 하기) × 휴대폰 세 크기
// ─────────────────────────────────────────────────────────────────────────────
const BAR_JS = `JSON.stringify((() => {
  const head = [...document.querySelectorAll('.room-head')].find((h) => h.getClientRects().length);
  if (!head) return null;
  const btns = [...head.querySelectorAll('button')].filter((b) => { if (!b.getClientRects().length) return false; const cs = getComputedStyle(b); return cs.display !== 'none' && cs.visibility !== 'hidden'; });
  const h1 = head.querySelector('h1, .room-title h1, .gb-title');
  return { btns: btns.map((b) => { const r = b.getBoundingClientRect(); return { k: b.id || b.getAttribute('aria-label') || b.className.split(' ')[0], w: Math.round(r.width), h: Math.round(r.height), icon: !b.innerText.replace(/\\d+/g, '').trim(), rad: getComputedStyle(b).borderTopLeftRadius }; }),
    title: h1 ? { txt: h1.innerText, cut: h1.scrollWidth > h1.clientWidth + 1 } : null };
})())`;
export async function partF(ctx) {
  const { browser, BASE, ROOT, sleep, record, newPage, signUp, touchDevice, snap, realClick } = ctx;
  const MOB = [[360, 600, 'm360s'], [360, 640, 'm360g'], [390, 844, 'm390']];
  const rows = ['| 화면 | 크기 | 단추(폭×높이) | ☰ 원(폭 = 높이) | 사람 수 알약(폭 ≥ 높이) | 40 이상 | 제목 잘림 |', '|---|---|---|---|---|---|---|'];
  const out = [];
  const stamp = Date.now().toString(36).slice(-3);
  const H = await newPage(browser, 'r141f', true);
  await touchDevice(H, 360, 640, true);
  await signUp(H, `fbp${stamp}`, `막대${stamp}`);
  const measure = async (label) => {
    for (const [w, h, n] of MOB) {
      await touchDevice(H, w, h, true);
      await sleep(450);
      const m = JSON.parse(await H.evaluate(BAR_JS));
      if (!m) { rows.push(`| ${label} | ${n} | 막대 없음 | | | | |`); continue; }
      const menu = m.btns.find((b) => /menu/.test(b.k) || b.k === '메뉴');
      const ppl = m.btns.find((b) => /people/.test(b.k) || b.k === '참여자');
      // ★ R134 D-1 예외(가장 낮은 휴대폰 360×600 결과 화면만 높이 35 — 팀전 결과 넘침) — 그 칸은 35 까지
      const minH = label === '결과' && n === 'm360s' ? 35 : 40;
      const small = m.btns.filter((b) => b.h < minH || b.w < minH);
      const tall = m.btns.filter((b) => b.h > b.w + 1);
      out.push({ label, n, ...m, menu, ppl, small, tall });
      rows.push(`| ${label} | ${n} | ${m.btns.map((b) => `${b.k} ${b.w}×${b.h}`).join('<br>')} | ${menu ? (Math.abs(menu.w - menu.h) <= 1 ? `✓ ${menu.w}×${menu.h}` : `✗ ${menu.w}×${menu.h}`) : '—'} | ${ppl ? (ppl.w >= ppl.h ? `✓ ${ppl.w}×${ppl.h}` : `✗ ${ppl.w}×${ppl.h}`) : '—'} | ${small.length ? `✗ ${small.map((b) => b.k).join(',')}` : '✓'} | ${m.title?.cut ? `✗ ${m.title.txt}` : '0'} |`);
      if (n === 'm360g') await snap(H, `f-bar-${label}-${TAG()}-${n}`);
    }
  };
  // 첫 화면
  await H.goto(`${BASE}/`);
  await H.waitFor("document.querySelector('.room-head') !== null", 10000).catch(() => false);
  await sleep(500);
  await measure('첫 화면');
  // 혼자 하기
  await H.goto(`${BASE}/`);
  await H.waitFor("document.querySelector('[data-gb-solo]') !== null", 10000).catch(() => false);
  await sleep(300);
  await realClick(H, '[data-gb-solo]');
  await H.waitFor("document.querySelector('[data-solo-start]') !== null", 8000).catch(() => false);
  await sleep(300);
  await measure('혼자 하기');
  // 방 대기 · 판 · 결과(손님 화면 · 방장 봇)
  const M = await sockBot(ctx, `fbm${stamp}`, `방장${stamp}`);
  const room = await new Promise((r) => { M.once('room.state', (st) => r(st.room)); M.emit('room.create', { title: '위막대열글자방제목', kind: 'quiz', maxPlayers: 10 }); });
  await H.goto(`${BASE}/r/${room.code}`);
  await H.waitFor("document.querySelector('.stage') !== null", 10000);
  await sleep(600);
  await measure('방 대기');
  M.emit('lobby.updateSettings', { mode: 'quiz', minigameOnly: false, minigames: false, questionCount: 5 });
  await sleep(400);
  M.emit('game.start', {});
  await H.waitFor("document.querySelector('.question-card .q-text') !== null", 25000).catch(() => false);
  await sleep(500);
  await measure('판');
  M.emit('host.forceEnd', {});
  await H.waitFor("document.querySelector('.ranking') !== null", 15000).catch(() => false);
  await sleep(600);
  await measure('결과');
  M.close();
  H.close();
  table(ROOT, 'f', rows);
  dump(ROOT, 'f', out);
  const bad = out.filter((r) => (r.menu && Math.abs(r.menu.w - r.menu.h) > 1) || (r.ppl && r.ppl.w < r.ppl.h) || r.small.length || r.tall.length || r.title?.cut);
  record(`★★★ R141 F 위 막대 단추 × 화면 다섯 × 휴대폰 셋 — ☰ 정원 · 사람 수 알약 · 세로로 긴 단추 0 · 40 이상 · 제목 잘림 0(나쁜 칸 ${bad.length})`, out.length >= 12 && bad.length === 0, JSON.stringify(bad.slice(0, 5).map((r) => ({ l: r.label, n: r.n, menu: r.menu, ppl: r.ppl, small: r.small, tall: r.tall, t: r.title }))));
}

// ─────────────────────────────────────────────────────────────────────────────
// G — 일시정지 화면 × 방장 / 방장 아님 × 1 · 3 · 10명(돌아온 사람 일부 · 전원) × 퀴즈 · 노래 × 다섯 크기
// ─────────────────────────────────────────────────────────────────────────────
const PAUSE_JS = `JSON.stringify((() => {
  const c = document.querySelector('.paused-card');
  if (!c) return null;
  const R = (e) => e.getBoundingClientRect();
  const cr = R(c);
  const mid = (e) => { const r = R(e); return Math.round((r.left + r.right) / 2 - (cr.left + cr.right) / 2); };
  const lines = (e) => { if (!e) return 0; const rg = document.createRange(); rg.selectNodeContents(e); return new Set([...rg.getClientRects()].filter((r) => r.width > 0.5).map((r) => Math.round(r.top))).size; };
  const parts = ['.paused-hero', '.paused-cap', '.paused-what', '.paused-people', '.paused-chip-row .paused-chip', '.paused-actions', '.paused-note'].map((s) => [s, c.querySelector(s)]).filter(([, e]) => e && e.getClientRects().length);
  const se = document.scrollingElement;
  const btns = [...c.querySelectorAll('button')].map((b) => Math.round(R(b).height));
  const minH = parseFloat(c.style.minHeight) || 0;
  return { card: { t: Math.round(cr.top), h: Math.round(cr.height), minH: Math.round(minH) }, mids: Object.fromEntries(parts.map(([s, e]) => [s, mid(e)])), wraps: Object.fromEntries(['.paused-what', '.paused-wait', '.paused-note', '.paused-chip', '.paused-cap'].map((s) => [s, lines(c.querySelector(s))]).filter(([, n]) => n > 0)),
    time: c.querySelector('[data-paused-left]')?.innerText ?? '', people: c.querySelector('[data-paused-people]')?.dataset.pausedPeople ?? '', host: !!c.querySelector('[data-paused-resume]'), wait: c.querySelector('[data-paused-wait]')?.innerText ?? '',
    btnMin: btns.length ? Math.min(...btns) : null, overCard: c.scrollHeight - c.clientHeight, scroll: se.scrollHeight <= innerHeight + 1 && se.scrollWidth <= innerWidth + 1 ? 0 : se.scrollHeight - innerHeight };
})())`;
export async function partG(ctx) {
  const { browser, BASE, ROOT, sleep, record, newPage, signUp, touchDevice, snap, createRoom } = ctx;
  const SIZES = ['m360s', 'm360g', 'm390', 'pc', 'lap'];
  const rows = ['| 방식 | 인원 | 보는 사람 | 돌아온 | 크기 | 남은 시간 | 동그라미 | 가운데 어긋남(최대) | 줄 바꿈 | 단추 높이 | 판 카드 자리(위 · 높이 — 멈추기 전 → 일시정지) | 스크롤 |', '|---|---|---|---|---|---|---|---|---|---|---|---|'];
  const out = [];
  const stamp = Date.now().toString(36).slice(-3);
  const cases = (process.env.R141_G_CASES ?? 'quiz:1:host,quiz:3:host,quiz:3:guest,quiz:10:guest,quiz:10:host,song:3:guest').split(',').map((s) => { const [mode, n, who] = s.split(':'); return { mode, n: Number(n), who }; });
  for (const cs of cases) {
    const H = await newPage(browser, `r141g${cs.mode}${cs.n}${cs.who}`, true);
    await touchDevice(H, 360, 640, true);
    await signUp(H, `g${cs.mode[0]}${cs.n}${cs.who[0]}${stamp}`, `멈${cs.mode[0]}${cs.n}${cs.who[0]}${stamp}`.slice(0, 10));
    const bots = [];
    const tags = [];
    let code;
    if (cs.who === 'host') {
      code = await gbCreateRoom(ctx, H, `R141 멈춤 ${cs.n}`);
    } else {
      const M = await sockBot(ctx, `gm${cs.mode[0]}${cs.n}${stamp}`, `방장${cs.mode[0]}${cs.n}${stamp}`.slice(0, 10));
      tags.push({ tag: `gm${cs.mode[0]}${cs.n}${stamp}`, nick: `방장${cs.mode[0]}${cs.n}${stamp}`.slice(0, 10) });
      bots.push(M);
      code = await new Promise((r) => { M.once('room.state', (st) => r(st.room.code)); M.emit('room.create', { title: `R141 멈춤 ${cs.n}`, kind: 'quiz', maxPlayers: 10 }); });
      await H.goto(`${BASE}/r/${code}`);
    }
    await H.waitFor("document.querySelector('.stage') !== null", 10000).catch(() => false);
    while (bots.length < cs.n - 1) {
      const t = { tag: `gb${cs.mode[0]}${cs.n}${cs.who[0]}${bots.length}${stamp}`, nick: `멈춤${cs.mode[0]}${cs.n}${cs.who[0]}${bots.length}${stamp}`.slice(0, 10) };
      tags.push(t);
      const b = await sockBot(ctx, t.tag, t.nick);
      b.emit('room.join', { roomId: code });
      bots.push(b);
      await sleep(60);
    }
    await sleep(500);
    const hostSock = cs.who === 'host' ? null : bots[0];
    const settings = cs.mode === 'song' ? { questionCount: 5, mode: 'song', songCount: 10 } : { mode: 'quiz', minigames: false, minigameOnly: false, questionCount: 5 };
    if (hostSock) {
      hostSock.emit('lobby.updateSettings', settings);
      await sleep(400);
      hostSock.emit('game.start', {});
    } else {
      if (cs.mode === 'song') record('R141 G — 방장 화면 노래 시작은 화면으로(이 검사는 손님 노래만)', true);
      await H.evaluate("[...document.querySelectorAll('button')].find((b) => b.innerText.trim() === '게임 시작')?.click()");
    }
    await H.waitFor("document.querySelector('.question-card') !== null", 25000).catch(() => false);
    await sleep(900);
    await touchDevice(H, 360, 640, true);
    await sleep(300);
    const before = JSON.parse(await H.evaluate("JSON.stringify((() => { const c = document.querySelector('.center-main > .question-card'); if (!c) return null; const r = c.getBoundingClientRect(); return { t: Math.round(r.top), h: Math.round(r.height) }; })())"));
    // 모두 끊김 → 일시정지 → 사람(H)만 돌아옴
    const url = await H.evaluate('location.href');
    for (const b of bots) b.close();
    await H.goto('about:blank');
    await sleep(1800);
    await H.goto(url);
    await H.waitFor("document.querySelector('.paused-card') !== null", 15000).catch(() => false);
    await sleep(700);
    // 멈추기 직전 판 카드 높이(화면이 기억한 값 — 문제 카드는 힌트 · 공개로 높이가 바뀌므로 맨 앞에서 잰 값이 아니라 끊기기 직전 값)
    const saved = JSON.parse(await H.evaluate("sessionStorage.getItem('qw:gameCardH') ?? 'null'"));
    if (saved && before) before.h = saved.h;
    const measureAll = async (back) => {
      for (const zn of SIZES) {
        const z = SZ[zn];
        await touchDevice(H, z.w, z.h, !z.pc);
        await sleep(450);
        const m = JSON.parse(await H.evaluate(PAUSE_JS));
        if (!m) { rows.push(`| ${cs.mode} | ${cs.n} | ${cs.who} | ${back} | ${zn} | 일시정지 화면 없음 | | | | | | |`); out.push({ ...cs, back, zn, missing: true }); continue; }
        out.push({ ...cs, back, zn, before, ...m });
        const mx = Math.max(...Object.values(m.mids).map((x) => Math.abs(x)));
        rows.push(`| ${cs.mode} | ${cs.n} | ${cs.who === 'host' ? '방장' : '방장 아님'} | ${back} | ${zn} | ${m.time} | ${m.people} | ${mx} | ${Object.entries(m.wraps).filter(([, n]) => n > 1).map(([s, n]) => `${s} ${n}줄`).join(',') || '0'} | ${m.btnMin ?? (m.wait ? `글 "${m.wait}"` : '—')} | ${zn === 'm360g' && before ? `${before.t}·${before.h} → ${m.card.t}·${m.card.h}` : `${m.card.t}·${m.card.h}`} | ${m.scroll} |`);
        if (['m360g', 'pc'].includes(zn) || cs.n === 10) await snap(H, `g-pause-${cs.mode}-${cs.n}p-${cs.who}-${back}-${TAG()}-${zn}`);
      }
      await touchDevice(H, 360, 640, true);
      await sleep(300);
    };
    await measureAll('일부');
    // 전원 돌아옴 — 같은 계정으로 다시 붙는다(sockBot 은 같은 tag 면 로그인 · room.join)
    if (cs.n > 1) {
      const again = [];
      for (const t of tags) {
        const b = await sockBot(ctx, t.tag, t.nick);
        b.emit('room.join', { roomId: code });
        again.push(b);
        await sleep(80);
      }
      await sleep(900);
      await measureAll('전원');
      for (const b of again) b.close();
    }
    H.close();
  }
  table(ROOT, 'g', rows);
  dump(ROOT, 'g', out);
  const bad = out.filter((r) => r.missing || r.scroll || r.overCard > 1 || Math.max(...Object.values(r.mids ?? {}).map((x) => Math.abs(x))) > 1 || Object.entries(r.wraps ?? {}).some(([, n]) => n > 1) || (r.btnMin !== null && r.btnMin < 40) || (r.who === 'host') !== r.host);
  record(`★★★ R141 G 일시정지 화면 ${out.length}칸 — 스크롤 0 · 카드 안 넘침 0 · 가운데(±1) · 정해진 문장 한 줄 · 단추 40 이상 · 방장만 단추(나쁜 칸 ${bad.length})`, out.length > 0 && bad.length === 0, JSON.stringify(bad.slice(0, 5).map((r) => ({ m: r.mode, n: r.n, w: r.who, z: r.zn, miss: r.missing, sc: r.scroll, oc: r.overCard, mids: r.mids, wr: r.wraps, b: r.btnMin }))));
  // 같은 높이: ±2 · 또는 일시정지 내용이 더 커서 더 큼(그때는 내용 높이) · 또는 화면 스크롤을 막으려 덜 받음(최소 높이를 줄인 경우 — 스크롤 0)
  const jump = out.filter((r) => r.zn === 'm360g' && r.before && (Math.abs(r.before.t - r.card.t) > 2 || !(Math.abs(r.before.h - r.card.h) <= 2 || (r.card.h > r.before.h && r.card.h > r.card.minH + 1) || (r.card.minH < r.before.h && r.scroll === 0))));
  record(`★★ R141 G 판 카드 → 일시정지 카드 같은 자리 · 같은 높이(360×640 · 멈추기 직전 판 카드 높이 ±2 — 일시정지 내용이 더 크면 내용 높이 · 스크롤을 막으려 덜 받은 것 표시 · 다른 칸 ${jump.length})`, jump.length === 0, JSON.stringify(jump.map((r) => [r.mode, r.n, r.who, r.before, r.card])));
}

// ─────────────────────────────────────────────────────────────────────────────
// A — 지운 뒤 고를 수 있는 미니게임 수(검사 서버 화면 = 20) · 방 설정 체크 목록 사진(PC · 360×600) · 옛 키 이름("(끝남)")
// ─────────────────────────────────────────────────────────────────────────────
export async function partA(ctx) {
  const { browser, ROOT, sleep, record, newPage, signUp, touchDevice, snap, createRoom } = ctx;
  const sh = await import('../shared/dist/index.js');
  const H = await newPage(browser, 'r141a', true);
  await touchDevice(H, 1280, 720, false);
  await signUp(H, 'r141a', `지움확인${Date.now().toString(36).slice(-3)}`);
  await gbCreateRoom(ctx, H, 'R141 미니게임 목록');
  await sleep(600);
  const rows = ['| 크기 | 체크 목록 수 | 지운 다섯이 목록에 | 요약 칸 글 |', '|---|---|---|---|'];
  const out = [];
  for (const [w, h, mob, n] of [[1280, 720, false, 'pc'], [360, 600, true, 'm360s']]) {
    await touchDevice(H, w, h, mob);
    await sleep(500);
    await H.evaluate("(document.querySelector('[data-sum=\"mg\"]') ?? document.querySelector('[data-sum]'))?.click()");
    await H.waitFor("document.querySelector('.set-sheet') !== null", 4000).catch(() => false);
    await sleep(400);
    if (!(await H.evaluate("document.querySelector('[data-mg-all]') !== null"))) {
      await H.evaluate("document.querySelector('.mg-set-row input[role=switch], .mg-set-row [role=switch]')?.click()");
      await H.waitFor("document.querySelector('[data-mg-all]') !== null", 4000).catch(() => false);
      await sleep(400);
    }
    if (!(await H.evaluate("document.querySelector('[data-mg-list]') !== null"))) {
      await H.evaluate("document.querySelector('[data-mg-all]')?.click()");
      await H.waitFor("document.querySelector('[data-mg-list]') !== null", 4000).catch(() => false);
      await sleep(300);
    }
    const keys = JSON.parse(await H.evaluate("JSON.stringify([...document.querySelectorAll('[data-mg-list] [data-mg-key]')].map((c) => c.dataset.mgKey))"));
    const sum = await H.evaluate("document.querySelector('[data-mg-sum]')?.innerText ?? ''");
    const gone = keys.filter((k) => ['bingo', 'song', 'songyear', 'choice', 'worldprice'].includes(k));
    out.push({ n, keys, gone });
    rows.push(`| ${n} | ${keys.length} | ${gone.join(',') || '없음'} | ${sum} |`);
    await snap(H, `a-mgset-${TAG()}-${n}`);
    await H.evaluate("document.querySelector('.set-sheet .sheet-close')?.click()");
    await sleep(400);
  }
  const names = ['bingo', 'song', 'songyear', 'choice', 'worldprice', 'balloon'].map((k) => `${k} → ${sh.minigameName(k)}`);
  rows.push('', `서버 · 화면 고를 수 있는 수(shared selectableMinigameKeys) = ${sh.selectableMinigameKeys().length}`, '', '옛 키 이름(지난 판 기록 · 제보 맥락 줄 — minigameName):', ...names.map((x) => `- ${x}`));
  table(ROOT, 'a', rows);
  record(`★★★ R141 A 고를 수 있는 미니게임 = 20(검사 서버 화면 PC · 360×600 체크 목록 · shared) · 지운 다섯 0 · 옛 키 = "(끝남)"`, out.every((o) => o.keys.length === 20 && o.gone.length === 0) && sh.selectableMinigameKeys().length === 20 && ['bingo', 'song', 'songyear', 'choice', 'worldprice'].every((k) => /\(끝남\)$/.test(sh.minigameName(k))), JSON.stringify(out.map((o) => [o.n, o.keys.length, o.gone])));
  H.close();
}
