// =============================================================================
// ★★★ R139 2-D — 캐치마인드 화면 검사(최종본 catch-final.html F1~F8 · `ui-check --r139=draw`)
//   사람 화면 H + 소켓 봇(방장 M 포함) · 검사 서버 MINIGAME_TEST_STEP(draw.testStep · draw.testNextDrawer · draw.testLongWord) ·
//   DRAW_REVEAL_MS · DRAW_KING_MS 를 길게(사진 틈) 두고 testStep 으로 넘긴다.
//   상태마다 다섯 크기: 화면 스크롤 0 · 카드 안 덩어리 겹침 0 · 카드 밖 0 · 채팅 덮음 0 · 누르는 것(휴대폰 40 · PC 28) ·
//   제시어 가운데 x = 카드 가운데 x(차 ≤ 1) · 세로 간격 비(덩어리 사이 · 위아래 끝) · 확대 왕복 · 말풍선 줄 수 · 4초 페이드 · 그림왕 쪽 수
//   인원: DRAW_UI_NS(기본 3,6,10) — 그림 수 = 3명 3장 · 6명 12장 · 10명 20장(그림왕 쪽 나누기)
// =============================================================================
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { GATE_SIZES, SCROLL_JS, sockBot } from './ui-check-r139.mjs';

const SHOT_SIZES = new Set(['pc', 'm360g', 'm360s']);

export const MEASURE_JS = `JSON.stringify((() => {
  const card = document.querySelector('.draw-card');
  if (!card) return { none: true };
  const cr = card.getBoundingClientRect();
  const cs = getComputedStyle(card);
  const top = cr.top + parseFloat(cs.paddingTop) + parseFloat(cs.borderTopWidth);
  const bot = cr.bottom - parseFloat(cs.paddingBottom) - parseFloat(cs.borderBottomWidth);
  const kids = [...card.children].filter((e) => e.getClientRects().length && getComputedStyle(e).position !== 'absolute' && getComputedStyle(e).position !== 'fixed' && !e.classList.contains('sr-only'));
  const R = (e) => e.getBoundingClientRect();
  const over = [];
  for (let i = 0; i + 1 < kids.length; i += 1) { const a = R(kids[i]), b = R(kids[i + 1]); if (b.top < a.bottom - 1) over.push(kids[i].className.split(' ')[0] + '×' + kids[i + 1].className.split(' ')[0] + ' ' + Math.round(a.bottom - b.top)); }
  const outside = kids.filter((e) => R(e).bottom > cr.bottom + 1 || R(e).top < cr.top - 1 || R(e).right > cr.right + 1 || R(e).left < cr.left - 1).map((e) => e.className.split(' ')[0]);
  const gaps = kids.length ? [R(kids[0]).top - top, ...kids.slice(1).map((e, i) => R(e).top - R(kids[i]).bottom), bot - R(kids[kids.length - 1]).bottom].map((x) => Math.round(x)) : [];
  const kw = card.querySelector('.draw-keyword');
  const kwDx = kw ? Math.round(((R(kw).left + R(kw).right) / 2 - (cr.left + cr.right) / 2) * 10) / 10 : null;
  const kwOver = kw ? (kw.scrollWidth > kw.clientWidth + 1 || R(kw).right > R(card.querySelector('.draw-head')).right) : false;
  const chat = document.querySelector('.chat-card');
  const input = document.querySelector('.chat-input-row input, .chat-input-row textarea');
  const chr = chat ? chat.getBoundingClientRect() : null;
  const coverChat = chr ? chr.height > 0 && cr.bottom > chr.top + 1 && cr.top < chr.bottom - 1 && Math.min(cr.right, chr.right) - Math.max(cr.left, chr.left) > 1 : false;
  const mobile = document.documentElement.classList.contains('ui-mobile') || !!document.querySelector('.ui-mobile');
  const minH = mobile ? 40 : 28;
  const small = [...card.querySelectorAll('button')].filter((b) => b.getClientRects().length && !b.disabled && !b.closest('.draw-color-pop') && !b.classList.contains('draw-reroll') && !b.classList.contains('king-dot') && !b.classList.contains('king-tile')).map((b) => ({ t: (b.getAttribute('aria-label') || b.innerText || b.className).slice(0, 14), h: Math.round(R(b).height), w: Math.round(R(b).width) })).filter((x) => x.h < minH - 0.5);
  const reroll = card.querySelector('.draw-reroll');
  const side = Number(card.querySelector('[data-draw-canvas]')?.dataset.side ?? 0);
  return { over, outside, gaps, kwDx, kwOver, coverChat, small, side, inputVisible: input ? R(input).bottom <= innerHeight + 1 : null, reroll: reroll ? Math.round(R(reroll).width) : null };
})())`;

export async function drawFlow(ctx) {
  const { browser, BASE, ROOT, sleep, record, newPage, signUp, touchDevice, snap } = ctx;
  const dir = path.join(ROOT, 'tmp', 'r139');
  mkdirSync(dir, { recursive: true });
  const rows = ['| 인원 | 상태 | 크기 | 스크롤 | 겹침 | 카드 밖 | 채팅 덮음 | 누르는 것 작음 | 제시어 x 차 | 그림판 | 세로 간격(위 → 아래) |', '|---|---|---|---|---|---|---|---|---|---|---|'];
  const fails = [];
  const extra = [];
  const ns = (process.env.DRAW_UI_NS ?? '3,6,10').split(',').map(Number);
  const stamp = Date.now().toString(36).slice(-3);
  for (const n of ns) {
    const rounds = n === 3 ? 3 : n === 6 ? 12 : 20;
    const M = await sockBot(ctx, `dm${n}${stamp}`, `방장${n}${stamp}`.slice(0, 10));
    const room = await new Promise((r) => {
      M.once('room.state', (st) => r(st.room));
      M.emit('room.create', { title: `R139 캐치 ${n}`, kind: 'draw', maxPlayers: 10 });
    });
    const bots = [M];
    for (let i = 0; i < n - 2; i += 1) {
      const b = await sockBot(ctx, `db${n}${i}${stamp}`, `그림봇${n}${i}닉${stamp}`.slice(0, 10) /* ★ R140 C — 옛 `그림봇${i}닉네임${stamp}`.slice(0, 10) 은 인원 · stamp 가 잘려 6명 방과 10명 방 봇 닉네임이 같았다 → 10명 방 봇 넷 가입 실패 · 서버가 끊음 · 말풍선 1줄(잇따라 돌릴 때만) */);
      b.emit('room.join', { roomId: room.code });
      bots.push(b);
      await sleep(80);
    }
    const H = await newPage(browser, `r139draw${n}`, true);
    await touchDevice(H, 1280, 720, false);
    await signUp(H, `dh${n}${stamp}`, `사람열글자닉${n}${stamp}`.slice(0, 10));
    await H.goto(`${BASE}/r/${room.code}`);
    await H.waitFor("document.querySelector('.stage') !== null", 10000);
    await sleep(600);
    for (const b of bots) b.on('draw.state', (p) => p.draw && (b.dv = p.draw));
    for (const b of bots) b.on('error', (e) => console.log(`  [draw ${n}] 봇 오류:`, JSON.stringify(e).slice(0, 160)));
    for (const b of bots) b.on('disconnect', (why) => console.log(`  [draw ${n}] 봇 끊김:`, b === M ? '방장' : '봇', why));
    for (const b of bots) b.on('draw.chatRejected', (e) => console.log(`  [draw ${n}] 봇 글 거부:`, JSON.stringify(e).slice(0, 160)));
    let hChats = 0;
    await H.evaluate("window.__chatN = 0");
    const hId = await H.evaluate("fetch('/api/auth/me').then((r) => r.ok ? r.json() : null).then((j) => j?.account?.accountId ?? null).catch(() => null)");
    const idOf = (b) => b.snap?.me?.accountId ?? null;
    const byId = (id) => bots.find((b) => idOf(b) === id) ?? null;
    const dv = () => M.dv;
    const step = () => M.emit('draw.testStep', {});
    const phase = () => H.evaluate("document.querySelector('.draw-card')?.dataset.drawPhase ?? ''");
    const waitRound = async (r, ph, ms = 15000) => {
      const t0 = Date.now();
      while (Date.now() - t0 < ms) {
        const v = dv();
        if (v && v.round === r && v.phase === ph) return true;
        if (ph === 'king' && v?.phase === 'king') return true;
        await sleep(100);
      }
      return false;
    };
    const gate = async (label, { name = null, sizes = GATE_SIZES } = {}) => {
      for (const sz of sizes) {
        await touchDevice(H, sz.w, sz.h, !sz.pc);
        await sleep(380);
        const sc = JSON.parse(await H.evaluate(SCROLL_JS));
        const m = JSON.parse(await H.evaluate(MEASURE_JS));
        if (m.none) {
          // 결과 화면 등 — 스크롤만
          rows.push(`| ${n} | ${label} | ${sz.w}×${sz.h} | ${sc.ok ? '✓' : `✗ ${sc.sh}`} | — | — | — | — | — | — | — |`);
          if (!sc.ok) fails.push({ n, label, sz: sz.n, sc, m: { over: [], outside: [], small: [] } });
          if (name && SHOT_SIZES.has(sz.n) && (n !== 3 || sz.n === 'm360s')) await snap(H, `catch-final-${name}-${n}p-${sz.n}`);
          continue;
        }
        const kwOk = m.kwDx === null || Math.abs(m.kwDx) <= 1;
        const ok = sc.ok && m.over.length === 0 && m.outside.length === 0 && !m.coverChat && m.small.length === 0 && kwOk && !m.kwOver;
        rows.push(`| ${n} | ${label} | ${sz.w}×${sz.h} | ${sc.ok ? '✓' : `✗ ${sc.sh}`} | ${m.over.join('; ') || '0'} | ${m.outside.join(',') || '0'} | ${m.coverChat ? '✗' : '0'} | ${m.small.map((x) => `${x.t}:${x.h}`).join(',') || '0'} | ${m.kwDx ?? '—'}${m.kwOver ? ' 넘침' : ''} | ${m.side} | ${m.gaps.join(' · ')} |`);
        if (!ok) fails.push({ n, label, sz: sz.n, sc, m });
        if (name && SHOT_SIZES.has(sz.n) && (n !== 3 || sz.n === 'm360s')) await snap(H, `catch-final-${name}-${n}p-${sz.n}`);
      }
      await touchDevice(H, 1280, 720, false);
      await sleep(250);
    };
    const quickShot = async (name, sz = { w: 360, h: 640, pc: false, n: 'm360g' }) => {
      await touchDevice(H, sz.w, sz.h, !sz.pc);
      await sleep(250);
      await snap(H, `catch-final-${name}-${n}p-${sz.n}`);
    };
    // 그림판에 선 하나(사람 손 — 마우스 · PC)
    const mouseStroke = async () => {
      const c = JSON.parse(await H.evaluate("JSON.stringify((() => { const r = document.querySelector('[data-draw-canvas]').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width }; })())"));
      const pts = [[0.2, 0.7], [0.35, 0.5], [0.5, 0.35], [0.7, 0.25]].map(([a, b]) => ({ x: c.x + c.w * a, y: c.y + c.w * b }));
      await H.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pts[0].x, y: pts[0].y, button: 'left', buttons: 1, clickCount: 1 });
      for (const p of pts.slice(1)) {
        await H.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p.x, y: p.y, button: 'left', buttons: 1 });
        await sleep(60);
      }
      await H.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pts[3].x, y: pts[3].y, button: 'left', buttons: 0, clickCount: 1 });
      await sleep(250);
    };
    const botStroke = (b, id) => b.emit('draw.stroke', { id, color: '#111111', width: 8, pts: [200, 700, 350, 500, 500, 350, 700, 250, 760, 300] });

    M.emit('lobby.updateSettings', { questionCount: 5, mode: 'draw', minigameRounds: rounds });
    await sleep(500);
    M.emit('game.start', {});
    await H.waitFor("document.querySelector('.draw-card') !== null", 15000);
    await waitRound(1, 'draw');
    // ── 첫 그림: 사람이 그리는 사람이면 넘긴다(맞히는 사람 화면을 먼저)
    if (dv().drawer === hId) {
      M.emit('draw.testNextDrawer', { target: idOf(bots[1] ?? M) });
      step();
      await waitRound(1, 'reveal');
      step();
      await waitRound(2, 'draw');
    }
    let r = dv().round;
    // ══ 맞히는 사람(F3 · F5 남 차례)
    const turnOther = await H.evaluate("document.querySelector('[data-draw-turn=\"other\"]') !== null");
    record(`★★ R139 2-D F5 남의 차례 — 작게 알림 ${n}명`, turnOther, '');
    if (turnOther && n === 6) await quickShot('F5-2');
    M.emit('draw.testNextDrawer', { target: hId }); // 다음 차례 = 사람
    const D = byId(dv().drawer);
    botStroke(D, `b${r}a`);
    await sleep(2300);
    await gate('F3 맞히는 사람 · 힌트 없음', { name: 'F3-1' });
    const none = await H.evaluate("document.querySelector('[data-draw-hint-none]') !== null");
    const bandH0 = await H.evaluate("Math.round(document.querySelector('[data-draw-hintband]').getBoundingClientRect().height)");
    for (const k of ['topic', 'initial']) D.emit('draw.hint', { kind: k });
    await sleep(500);
    const bandH1 = await H.evaluate("Math.round(document.querySelector('[data-draw-hintband]').getBoundingClientRect().height)");
    record(`★★★ R139 2-D F3 힌트 띠 — 힌트 없을 때 "힌트 없음" · 힌트가 와도 같은 높이(${bandH0} → ${bandH1}) ${n}명`, none && bandH0 === bandH1, '');
    await gate('F3 맞히는 사람 · 짧은 힌트', { name: 'F3-2' });
    // 말풍선(휴대폰): 다섯 줄 → 4줄만 · 4초 뒤 옅어짐
    await touchDevice(H, 360, 640, true);
    await sleep(1500);
    for (let i = 0; i < 5; i += 1) {
      bots[(i + 1) % bots.length].emit('chat.send', { text: `혹시 ${n}${i + 1}번 ㅋㅋ`, epoch: null });
      await sleep(150);
    }
    await H.waitFor("document.querySelectorAll('.draw-bubbles:not(.top) .draw-bubble').length >= 4", 2500).catch(() => false);
    const bub = await H.evaluate("document.querySelectorAll('.draw-bubbles:not(.top) .draw-bubble').length");
    if (n === 6) await snap(H, `catch-final-F3-bubbles-${n}p-m360g`);
    await sleep(4600);
    const bub2 = await H.evaluate("[...document.querySelectorAll('.draw-bubble')].filter((e) => getComputedStyle(e).opacity > 0.05).length");
    record(`★★★ R139 2-D 휴대폰 말풍선 — 새 채팅 다섯 → 4줄(넘치면 오래된 것부터) · 4초 뒤 옅어져 0 ${n}명`, bub === 4 && bub2 === 0, JSON.stringify({ bub, bub2 }));
    // 긴 제시어 → 긴 힌트(휴대폰 9글자부터 줄여 쓰고 누르면 창)
    M.emit('draw.testLongWord', {});
    await sleep(400);
    for (const k of ['topic', 'initial']) D.emit('draw.hint', { kind: k });
    await sleep(500);
    const more = await H.evaluate("document.querySelector('[data-draw-hint-more]') !== null");
    if (more) {
      await H.evaluate("document.querySelector('[data-draw-hint-more]').click()");
      await sleep(400);
    }
    const sheet = await H.evaluate("document.querySelector('[data-draw-hint-sheet], .draw-hint-sheet') !== null");
    if (n === 6) await snap(H, `catch-final-F3-longhint-${n}p-m360g`);
    await H.evaluate("document.querySelector('.draw-hint-sheet .draw-giveup-wide')?.click()");
    await sleep(300);
    record(`★★ R139 2-D F3 긴 힌트(휴대폰) — 줄여 쓴 단추 · 누르면 전체 창 ${n}명`, more && sheet, JSON.stringify({ more, sheet }));
    await touchDevice(H, 1280, 720, false);
    await gate('F3 맞히는 사람 · 긴 힌트', { name: 'F3-3', sizes: GATE_SIZES.filter((z) => z.pc || z.n === 'm360s') });
    // 정답 → 정답 알림(다음 차례 = 사람)
    // 맞히는 봇은 돌아가며(방금 말풍선 채팅을 친 봇은 도배 막기에 걸릴 수 있다)
    for (const sv of bots.filter((b) => b !== D).reverse()) {
      sv.emit('chat.send', { text: D.dv?.keyword ?? '', epoch: null });
      if (await waitRound(r, 'reveal', 2500)) break;
    }
    await sleep(500);
    const rv = JSON.parse(await H.evaluate("JSON.stringify({ k: document.querySelector('[data-draw-reveal]')?.dataset.drawReveal ?? '', next: document.querySelector('[data-draw-next]')?.dataset.drawNext ?? '' })"));
    record(`★★★ R139 2-D F4 정답 알림 — 그림판 전체가 바뀜 · 맞힌 사람 · 다음 차례(사람) 작게 ${n}명`, rv.k === 'solved' && rv.next === hId, JSON.stringify(rv));
    await gate('F4 정답 알림(맞힘)', { name: 'F4-1' });
    step();
    await waitRound(r + 1, 'draw');
    r += 1;
    // ══ 그리는 사람(F1 · F2 · F5 내 차례 · F6)
    const turnMine = await H.evaluate("document.querySelector('[data-draw-turn=\"mine\"]') !== null");
    record(`★★★ R139 2-D F5 내 차례 — 크게 알림 ${n}명`, turnMine, '');
    if (turnMine && n === 6) await quickShot('F5-1', { w: 360, h: 600, pc: false, n: 'm360s' });
    await sleep(2300);
    await gate('F1 그리는 사람(빈 그림)', { name: 'F1-0' });
    await mouseStroke();
    await gate('F1 그리는 사람', { name: 'F1-1' });
    const cost0 = await H.evaluate("document.querySelector('[data-draw-reroll]')?.dataset.cost ?? ''");
    // F2 색 단추 → 팔레트
    await H.evaluate("document.querySelector('[data-draw-color-dot]').click()");
    await sleep(300);
    const pal = await H.evaluate("document.querySelector('[data-draw-color-pop]') !== null");
    if (n === 6) await snap(H, `catch-final-F2-1-${n}p-pc`);
    await H.evaluate("document.querySelector('[data-draw-color-dot]').click()");
    record(`★★ R139 2-D F2 색 단추(팔레트 그림 + 지금 색 점) → 팔레트 창 ${n}명`, pal, '');
    // F6 다른 제시어 — 그림이 있으면 한 번 묻고 바꿈(무료) · 그림 지움
    const kwA = await H.evaluate("document.querySelector('[data-draw-keyword]')?.innerText ?? ''");
    await H.evaluate("document.querySelector('[data-draw-reroll]').click()");
    await sleep(400);
    const ask = await H.evaluate("document.querySelector('.confirm-modal[data-kind=\"draw-reroll\"], [data-kind=\"draw-reroll\"]') !== null");
    if (n === 6) await quickShot('F6-1', { w: 1280, h: 720, pc: true, n: 'pc' });
    await H.evaluate("document.querySelector('[data-kind=\"draw-reroll\"] .confirm-actions button.primary')?.click()");
    await sleep(700);
    const kwB = await H.evaluate("document.querySelector('[data-draw-keyword]')?.innerText ?? ''");
    const strokesB = await H.evaluate("Number(document.querySelector('[data-draw-canvas]')?.dataset.strokes ?? -1)");
    const cost1 = await H.evaluate("document.querySelector('[data-draw-reroll]')?.dataset.cost ?? ''");
    record(`★★★ R139 2-D F6 다른 제시어 — 처음 무료 · 그림이 있으면 "그림이 지워져요" 묻고 바꿈 · 그림 지움 · 다음 3P ${n}명`, cost0 === '0' && ask && kwB !== kwA && strokesB === 0 && cost1 === '3', JSON.stringify({ cost0, ask, kwA, kwB, strokesB, cost1 }));
    // 포인트 모자람 → 회색 · 누르면 빨강 흔들림 + "포인트 부족"(남은 포인트는 안 보임)
    // 새 계정 = 0P → 3P 는 모자람
    await mouseStroke();
    await H.evaluate("document.querySelector('[data-draw-reroll]').click()");
    await sleep(500);
    await H.evaluate("document.querySelector('[data-kind=\"draw-reroll\"] .confirm-actions button.primary')?.click()");
    await sleep(900);
    const st = JSON.parse(await H.evaluate("JSON.stringify({ cost: document.querySelector('[data-draw-reroll]')?.dataset.cost ?? '', short: document.querySelector('[data-draw-reroll]')?.dataset.short ?? '', w: Math.round(document.querySelector('[data-draw-reroll]')?.getBoundingClientRect().width ?? 0) })"));
    if (st.short === '1') {
      await H.evaluate("document.querySelector('[data-draw-reroll]').click()");
      await sleep(150);
    }
    const shortNote = await H.evaluate("document.querySelector('[data-draw-short]')?.innerText ?? ''");
    const shook = await H.evaluate("document.querySelector('.draw-reroll.shake') !== null");
    if (n === 6) await quickShot('F6-2', { w: 360, h: 640, pc: false, n: 'm360g' });
    extra.push(`- ${n}명 다른 제시어 단추: ${JSON.stringify(st)} · 알림 "${shortNote}" · 흔들림 ${shook}`);
    record(`★★ R139 2-D F6 포인트 모자람 — 회색(data-short) · 누르면 흔들림 + "포인트 부족" · 단추 폭 그대로(28) ${n}명`, st.short === '1' && /포인트 부족/.test(shortNote) && shook && st.w === 28, JSON.stringify({ st, shortNote, shook }));
    // 힌트 주기(같은 폭 셋) → 하나 줌
    const hintW = JSON.parse(await H.evaluate("JSON.stringify([...document.querySelectorAll('[data-draw-hint-btn]')].map((b) => Math.round(b.getBoundingClientRect().width)))"));
    record(`★★ R139 2-D F1 힌트 주기 — 같은 폭 단추 셋 ${n}명`, hintW.length === 3 && Math.max(...hintW) - Math.min(...hintW) <= 1, JSON.stringify(hintW));
    // 휴대폰 [⋯] · 확대(그리는 사람만)
    await touchDevice(H, 360, 640, true);
    await sleep(400);
    await H.evaluate("document.querySelector('[data-draw-more-btn]')?.click()");
    await sleep(400);
    const moreSheet = await H.evaluate("document.querySelector('[data-draw-more-pop]') !== null && document.querySelectorAll('[data-draw-more-pop] button').length === 4 && document.querySelector('.draw-more-sheet [data-draw-giveup-btn]') !== null");
    if (n === 6) await snap(H, `catch-final-F1-more-${n}p-m360g`);
    await H.evaluate("document.querySelector('.draw-more-sheet [data-popup-close], .draw-more-sheet .popup-close')?.click()");
    await sleep(300);
    record(`★★ R139 2-D F1 휴대폰 [⋯] — 채우기 · 색 뽑기 · 다시 실행 · 모두 지우기 + 따로 [이 그림 포기] ${n}명`, moreSheet, '');
    // 확대 왕복: 두 손가락 벌림 → 배율 · 딱지 · [원래대로] · 확대 중 한 손가락 선 = 그림 기준 좌표
    const cv = JSON.parse(await H.evaluate("JSON.stringify((() => { const r = document.querySelector('[data-draw-canvas]').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width }; })())"));
    const cx = cv.x + cv.w / 2;
    const cy = cv.y + cv.w / 2;
    const T = (pts) => pts.map((p, i) => ({ x: p[0], y: p[1], id: i + 1 }));
    await H.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: T([[cx - 20, cy]]) });
    await sleep(30);
    await H.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: T([[cx - 20, cy], [cx + 20, cy]]) });
    for (let i = 1; i <= 10; i += 1) {
      await H.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: T([[cx - 20 - i * 15, cy], [cx + 20 + i * 15, cy]]) });
      await sleep(30);
    }
    await H.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(300);
    const z1 = JSON.parse(await H.evaluate("JSON.stringify({ z: Number(document.querySelector('.draw-wrap')?.dataset.zoom ?? 0), badge: document.querySelector('[data-draw-zoom-badge]')?.innerText ?? '', reset: document.querySelector('[data-draw-zoom-reset]') !== null, strokes: Number(document.querySelector('[data-draw-canvas]')?.dataset.strokes ?? -1) })"));
    if (n === 6) await snap(H, `catch-final-F1-zoom-${n}p-m360g`);
    // 확대 중 한 손가락 선 — 화면 가운데 = 그림의 어디?(받은 조각 좌표로 잰다)
    const got = [];
    const onS = (p) => got.push(p);
    M.on('draw.stroke', onS);
    const rect = JSON.parse(await H.evaluate("JSON.stringify((() => { const r = document.querySelector('[data-draw-canvas]').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width }; })())"));
    const want = (sx, sy) => [Math.round(((sx - rect.x) / rect.w) * 1000), Math.round(((sy - rect.y) / rect.w) * 1000)];
    const path1 = [[cx - 30, cy - 10], [cx, cy], [cx + 30, cy + 10], [cx + 40, cy + 30]];
    await H.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: T([path1[0]]) });
    for (const p of path1.slice(1)) {
      await sleep(60);
      await H.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: T([p]) });
    }
    await sleep(120);
    await H.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(400);
    M.off('draw.stroke', onS);
    const pts = got.flatMap((p) => p.pts);
    const w0 = want(...path1[0]);
    const err = pts.length >= 2 ? Math.max(Math.abs(pts[0] - w0[0]), Math.abs(pts[1] - w0[1])) : null;
    await H.evaluate("document.querySelector('[data-draw-zoom-reset]')?.click()");
    await sleep(300);
    const z2 = Number(await H.evaluate("document.querySelector('.draw-wrap')?.dataset.zoom ?? 0"));
    extra.push(`- ${n}명 확대 왕복: 벌림 → ${z1.z}% (딱지 "${z1.badge}") · 두 손가락에 선 안 생김(선 ${z1.strokes}) · 확대 중 선 첫 점 그림 좌표 오차 ${err} · [원래대로] → ${z2}%`);
    record(`★★★ R139 2-D 휴대폰 확대 — 두 손가락 = 그림판만 확대(배율 딱지 · [원래대로]) · 두 손가락에 선 안 찍힘 · 확대 중 선 = 그림 기준 좌표(오차 ≤ 3) · 원래대로 100 ${n}명`, z1.z > 150 && z1.reset && /%/.test(z1.badge) && err !== null && err <= 3 && z2 === 100, JSON.stringify({ z1, err, z2, pts: pts.slice(0, 4), w0 }));
    // 그리는 사람 말풍선(3줄 · 위)
    for (let i = 0; i < 5; i += 1) {
      bots[(i + 2) % bots.length].emit('chat.send', { text: `그거 ${n}${i + 1}`, epoch: null });
      await sleep(150);
    }
    await H.waitFor("document.querySelectorAll('.draw-bubbles.top .draw-bubble').length >= 3", 2500).catch(() => false);
    const bubTop = await H.evaluate("document.querySelectorAll('.draw-bubbles.top .draw-bubble').length");
    record(`★★ R139 2-D 그리는 사람 말풍선 — 위 3줄(손길은 그림판으로) ${n}명`, bubTop === 3, String(bubTop));
    await touchDevice(H, 1280, 720, false);
    // 포기 → 정답 알림(포기)
    await H.evaluate("document.querySelector('[data-draw-giveup-btn]')?.click()");
    await sleep(300);
    await H.evaluate("document.querySelector('[data-kind=\"draw-giveup\"] .confirm-actions button.primary')?.click()");
    await waitRound(r, 'reveal');
    await sleep(500);
    const gv = await H.evaluate("document.querySelector('[data-draw-reveal]')?.dataset.drawReveal ?? ''");
    record(`★★ R139 2-D F4 포기 → 정답 알림 "포기했어요" ${n}명`, gv === 'gaveup', gv);
    await gate('F4 정답 알림(포기)', { name: 'F4-2' });
    if (r === rounds) {
      // 사람이 마지막 그림을 그렸다 — 마지막 정답 알림은 여기서
      const last0 = await H.evaluate("document.querySelector('[data-draw-next]')?.dataset.drawNext ?? ''");
      record(`★★ R139 2-D F4 마지막 그림 — "그림왕 투표로" ${n}명`, last0 === 'king', last0);
    }
    step();
    // 한 번만 넘기고 단계가 바뀔 때까지(두 번 넘기면 그림왕 투표까지 끝난다)
    for (let w = 0; w < 40 && dv()?.phase === 'reveal' && dv()?.round === r; w += 1) await sleep(100);
    // ══ 남은 그림은 빨리(봇이 맞히거나 사람이 그리면 넘김) · 마지막 정답 알림 = "그림왕 투표로"
    let stuck = 0;
    let lastKey = '';
    for (let g = 0; g < rounds * 12 && dv()?.phase !== 'king'; g += 1) {
      const v = dv();
      // 같은 그림이 오래 안 끝나면(맞힘이 안 먹었거나 사람 차례) 시간 끝으로 넘긴다
      const key = `${v.round}:${v.phase}`;
      stuck = key === lastKey ? stuck + 1 : 0;
      lastKey = key;
      if (v.phase === 'draw' && stuck >= 4) {
        step();
        for (let w = 0; w < 30 && dv()?.phase === 'draw' && dv()?.round === v.round; w += 1) await sleep(100);
        continue;
      }
      if (v.phase === 'draw') {
        const d = byId(v.drawer);
        if (d) {
          botStroke(d, `q${v.round}`);
          await sleep(80);
          // 맞히는 봇은 그림마다 돌아가며(도배 막기)
          const others = bots.filter((b) => b !== d);
          others[v.round % others.length].emit('chat.send', { text: d.dv?.keyword ?? '', epoch: null });
        } else step();
        await sleep(300);
      } else if (v.phase === 'reveal') {
        if (v.round === rounds) {
          await sleep(400);
          console.log(`  [draw ${n}] 마지막 정답 알림:`, JSON.stringify({ m: { r: dv()?.round, ph: dv()?.phase, next: dv()?.nextDrawer }, h: await H.evaluate("(document.querySelector('.draw-card')?.dataset.drawPhase ?? 'none') + ' ' + (document.querySelector('[data-draw-next]')?.dataset.drawNext ?? '-') + ' ' + (document.querySelector('.result-card') ? 'RESULT' : '')") }));
          const last = await H.evaluate("document.querySelector('[data-draw-next]')?.dataset.drawNext ?? ''");
          record(`★★ R139 2-D F4 마지막 그림 — "그림왕 투표로" ${n}명`, last === 'king', last);
          if (n === 6) await quickShot('F4-3', { w: 360, h: 640, pc: false, n: 'm360g' });
        }
        step();
        // 한 번만 넘기고 단계가 바뀔 때까지 기다린다(두 번 넘기면 그림왕 투표까지 끝난다)
        for (let w = 0; w < 30; w += 1) {
          await sleep(100);
          const v2 = dv();
          if (!v2 || v2.phase !== 'reveal' || v2.round !== v.round) break;
        }
      } else await sleep(150);
    }
    console.log(`  [draw ${n}] 빨리 넘기기 끝:`, JSON.stringify({ round: dv()?.round, phase: dv()?.phase, drawer: dv()?.drawer, h: hId, conn: M.connected, hView: await H.evaluate("document.querySelector('.draw-card')?.dataset.drawPhase + ' ' + (document.querySelector('.draw-round')?.innerText ?? '')") }));
    // ══ 그림왕 투표(F7)
    await waitRound(0, 'king');
    await H.waitFor("document.querySelector('.draw-king') !== null", 8000).catch(() => false);
    await sleep(500);
    const pageRows = [];
    for (const sz of GATE_SIZES) {
      await touchDevice(H, sz.w, sz.h, !sz.pc);
      await sleep(400);
      const k = JSON.parse(await H.evaluate("JSON.stringify((() => { const c = document.querySelector('.draw-king'); return { pages: Number(c?.dataset.kingPages ?? 0), per: Number(c?.dataset.kingPer ?? 0), tile: Number(c?.dataset.kingSize ?? 0), areaH: Math.round(document.querySelector('.king-area')?.getBoundingClientRect().height ?? 0), areaW: Math.round(document.querySelector('.king-area')?.getBoundingClientRect().width ?? 0), shown: document.querySelectorAll('[data-king-tile]').length }; })())"));
      pageRows.push({ sz: sz.n, ...k });
    }
    await touchDevice(H, 1280, 720, false);
    extra.push(`- ${n}명 그림왕 그림 ${rounds}장 쪽: ${pageRows.map((p) => `${p.sz} ${p.pages}쪽 · 한 쪽 ${p.per} · 칸 ${p.tile} · 자리 ${p.areaW}×${p.areaH}`).join(' / ')}`);
    const mobileTilesOk = pageRows.filter((p) => p.sz.startsWith('m')).every((p) => p.tile >= 75);
    const pcOne = pageRows.filter((p) => !p.sz.startsWith('m')).every((p) => p.pages === 1);
    record(`★★★ R139 2-D F7 그림왕 — 휴대폰 칸 ≥ 75 · PC 한 쪽(그림 ${rounds}장) ${n}명`, mobileTilesOk && pcOne, JSON.stringify(pageRows));
    await gate('F7 그림왕 투표', { name: 'F7-1' });
    // 내 그림은 못 고름 · 남의 그림 고름 → 체크
    const pick = await H.evaluate("(() => { const b = document.querySelector('[data-king-tile]:not([data-king-own])'); b?.click(); return b?.dataset.kingTile ?? ''; })()");
    await sleep(500);
    const onTile = await H.evaluate("document.querySelector('.king-tile.on .corner-check.on') !== null");
    const ownDis = await H.evaluate("[...document.querySelectorAll('[data-king-own]')].every((b) => b.disabled)");
    record(`★★★ R139 2-D F7 고른 그림 = 보라 테두리 + 모서리 체크 · 내 그림은 흐리고 못 누름 ${n}명`, !!pick && onTile && ownDis, JSON.stringify({ pick, onTile, ownDis }));
    await gate('F7 그림왕 투표(고름)', { name: 'F7-2' });
    // 쪽이 여럿이면 다음 쪽 · 고른 그림이 있는 쪽 점에 체크
    if (pageRows.some((p) => p.pages > 1)) {
      await touchDevice(H, 360, 600, true);
      await sleep(400);
      const pg = await H.evaluate("document.querySelectorAll('.king-dot').length");
      if (pg > 1) {
        await H.evaluate("document.querySelectorAll('.king-dot')[1].click()");
        await sleep(300);
        const picked = await H.evaluate("document.querySelector('.king-dot.picked svg') !== null || document.querySelector('.king-dot.picked') !== null");
        await snap(H, `catch-final-F7-page2-${n}p-m360s`);
        record(`★★ R139 2-D F7 쪽 — 다음 쪽으로 · 고른 그림이 있는 쪽 점에 체크 ${n}명`, picked, '');
      }
      await touchDevice(H, 1280, 720, false);
    }
    // 봇 표 → 결과(F8)
    const v = dv();
    const first = v.king.drawings.find((d) => d.drawer !== idOf(bots[0]))?.no;
    for (const b of bots) {
      const mine = v.king.drawings.filter((d) => d.drawer === idOf(b)).map((d) => d.no);
      const t = v.king.drawings.find((d) => !mine.includes(d.no) && d.no === first) ? first : v.king.drawings.find((d) => !mine.includes(d.no))?.no ?? null;
      b.emit('draw.kingVote', { no: t });
    }
    await H.waitFor("document.querySelector('.result-card') !== null", 10000).catch(() => false);
    await sleep(800);
    const kingLine = await H.evaluate("document.querySelector('[data-draw-king]') !== null");
    record(`★★★ R139 2-D F8 결과 — 순위 + 그림왕 한 줄 ${n}명`, kingLine, '');
    await gate('F8 결과', { name: 'F8-1' });
    for (const b of bots) b.close();
    H.close();
  }
  writeFileSync(path.join(dir, 'after-draw.md'), rows.join('\n') + '\n\n' + extra.join('\n') + '\n');
  writeFileSync(path.join(dir, 'after-draw-fails.json'), JSON.stringify(fails, null, 1));
  record(`★★★ R139 2-D 캐치 — 상태 × 크기 스크롤 0 · 겹침 0 · 카드 밖 0 · 채팅 덮음 0 · 누르는 것 · 제시어 가운데(≤1)`, fails.length === 0, JSON.stringify(fails.slice(0, 5)).slice(0, 1500));
}
