// =============================================================================
// ★★★ R140 — B · C · E-1 · E-2 · F 검사(ui-check-r140.mjs 의 r140Flow 가 부른다)
// =============================================================================
import { GATE_SIZES } from './ui-check-r139.mjs';
import { TAG, table, dump, mgHarness } from './ui-check-r140.mjs';

// ─────────────────────────────────────────────────────────────────────────────
// C — 휴대폰 캐치 말풍선: 3 · 6 · 10명 방을 잇따라 R140_C_ITER 번(기본 10) — 말풍선 생김/옅어짐/사라짐 시각 · 채팅 도착 시각 · 서버 거부를 기록
// ─────────────────────────────────────────────────────────────────────────────
const BUBBLE_LOG_JS = `(() => {
  window.__bl = [];
  const t0 = performance.timeOrigin;
  const now = () => Math.round(t0 + performance.now());
  const seen = new Map();
  const sample = () => {
    const els = [...document.querySelectorAll('.draw-bubbles:not(.top) .draw-bubble')];
    const ids = new Set();
    for (const e of els) {
      const k = e.innerText;
      ids.add(k);
      const op = Number(getComputedStyle(e).opacity);
      const s = seen.get(k) ?? { add: now(), fade: null };
      if (!seen.has(k)) { seen.set(k, s); window.__bl.push({ t: s.add, ev: 'add', k }); }
      if (s.fade === null && op < 0.95) { s.fade = now(); window.__bl.push({ t: s.fade, ev: 'fade', k }); }
    }
    for (const [k, s] of seen) if (!ids.has(k) && !s.gone) { s.gone = now(); window.__bl.push({ t: s.gone, ev: 'gone', k }); }
  };
  new MutationObserver(sample).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] });
  window.__blTimer = setInterval(sample, 50);
  new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && n.matches?.('.chat-line')) window.__bl.push({ t: now(), ev: 'chat', k: n.innerText.slice(0, 30) }); }).observe(document.body, { childList: true, subtree: true });
  window.__bl.push({ t: now(), ev: 'vis', k: document.visibilityState });
})()`;

export async function partC(ctx) {
  const { browser, BASE, ROOT, sleep, record, newPage, signUp, touchDevice } = ctx;
  const { sockBot } = await import('./ui-check-r139.mjs');
  const iters = Number(process.env.R140_C_ITER ?? 10);
  const ns = (process.env.R140_C_NS ?? '3,6,10').split(',').map(Number);
  const runs = [];
  for (let it = 1; it <= iters; it += 1) {
    for (const n of ns) {
      const stamp = `${it}${Date.now().toString(36).slice(-3)}`;
      const M = await sockBot(ctx, `cm${n}${stamp}`, `방장${n}${stamp}`.slice(0, 10));
      const room = await new Promise((r) => { M.once('room.state', (st) => r(st.room)); M.emit('room.create', { title: `R140 말풍선 ${n}`, kind: 'draw', maxPlayers: 10 }); });
      const bots = [M];
      for (let i = 0; i < n - 2; i += 1) {
        const b = await sockBot(ctx, `cb${n}${i}${stamp}`, `봇${i}${n}${stamp}`.slice(0, 10));
        b.emit('room.join', { roomId: room.code });
        bots.push(b);
        await sleep(60);
      }
      const srv = [];
      for (const b of bots) {
        b.on('draw.state', (p) => p.draw && (b.dv = p.draw));
        b.on('chat.throttled', (e) => srv.push({ t: Date.now(), ev: 'throttled', who: bots.indexOf(b), e }));
        b.on('draw.chatRejected', (e) => srv.push({ t: Date.now(), ev: 'rejected', who: bots.indexOf(b), e }));
      }
      M.on('chat.message', (m) => !m.system && srv.push({ t: Date.now(), ev: 'deliver', k: m.text }));
      const H = await newPage(browser, `r140c${n}`, true);
      await touchDevice(H, 1280, 720, false);
      await signUp(H, `ch${n}${stamp}`, `사람${n}${stamp}`.slice(0, 10));
      await H.goto(`${BASE}/r/${room.code}`);
      await H.waitFor("document.querySelector('.stage') !== null", 10000);
      await sleep(500);
      const hId = await H.evaluate("fetch('/api/auth/me').then((r) => r.ok ? r.json() : null).then((j) => j?.account?.accountId ?? null).catch(() => null)");
      M.emit('lobby.updateSettings', { questionCount: 5, mode: 'draw', minigameRounds: 3 });
      await sleep(400);
      M.emit('game.start', {});
      await H.waitFor("document.querySelector('.draw-card') !== null", 15000);
      const waitPh = async (ph, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (M.dv?.phase === ph) return true; await sleep(100); } return false; };
      await waitPh('draw');
      if (M.dv?.drawer === hId) {
        const other = bots.find((b) => b.snap?.me?.accountId !== hId);
        M.emit('draw.testNextDrawer', { target: other.snap.me.accountId });
        M.emit('draw.testStep', {});
        await waitPh('reveal');
        M.emit('draw.testStep', {});
        await sleep(300);
        await waitPh('draw');
      }
      await touchDevice(H, 360, 640, true);
      await sleep(1500);
      await H.evaluate(BUBBLE_LOG_JS);
      const drawerId = M.dv?.drawer;
      const senders = [];
      const sent = [];
      for (let i = 0; i < 5; i += 1) {
        const b = bots[(i + 1) % bots.length];
        senders.push(b.snap?.me?.accountId === drawerId ? 'drawer' : 'guesser');
        sent.push({ t: Date.now(), k: `혹시 ${n}${i + 1}번 ㅋㅋ` });
        b.emit('chat.send', { text: `혹시 ${n}${i + 1}번 ㅋㅋ`, epoch: null });
        await sleep(150);
      }
      await H.waitFor("document.querySelectorAll('.draw-bubbles:not(.top) .draw-bubble').length >= 4", 2500).catch(() => false);
      const bub = await H.evaluate("document.querySelectorAll('.draw-bubbles:not(.top) .draw-bubble').length");
      await sleep(5200);
      const bl = JSON.parse(await H.evaluate('JSON.stringify(window.__bl)'));
      const t0 = sent[0].t;
      const rel = (a) => a.map((x) => ({ ...x, t: x.t - t0 }));
      const life = [...new Set(bl.filter((x) => x.ev === 'add').map((x) => x.k))].map((k) => { const a = bl.find((x) => x.k === k && x.ev === 'add')?.t; const f = bl.find((x) => x.k === k && x.ev === 'fade')?.t; return f && a ? f - a : null; });
      runs.push({ it, n, bub, senders, phase: M.dv?.phase, life, sent: rel(sent), srv: rel(srv), page: rel(bl) });
      console.log(`  [C] ${it} · ${n}명 — 말풍선 ${bub} · 보낸 사람 ${senders.join(',')} · 단계 ${M.dv?.phase} · 생김→옅어짐 ms ${life.join(',')} · 서버 거부 ${srv.filter((x) => x.ev !== 'deliver').length}`);
      for (const b of bots) b.close();
      H.close();
      await sleep(300);
    }
  }
  dump(ROOT, 'c', runs);
  const fails = runs.filter((r) => r.bub !== 4);
  const rows = ['| 회 | 인원 | 말풍선 | 보낸 봇 | 서버 거부 | 생김 → 옅어짐(ms) |', '|---|---|---|---|---|---|'];
  for (const r of runs) rows.push(`| ${r.it} | ${r.n} | ${r.bub} | ${r.senders.join(' ')} | ${r.srv.filter((x) => x.ev !== 'deliver').length} | ${r.life.join(' · ')} |`);
  table(ROOT, 'c', rows);
  const shortLife = runs.flatMap((r) => r.life).filter((x) => x !== null && x < 3800).length;
  record(`★★★ R140 C 휴대폰 캐치 말풍선 — ${ns.join('·')}명 잇따라 ${iters}번: 4줄 (실패 ${fails.length}/${runs.length})`, fails.length === 0, JSON.stringify(fails.slice(0, 3).map((r) => ({ it: r.it, n: r.n, bub: r.bub, s: r.senders }))));
  record(`★★ R140 C 말풍선 한 줄이 4초 보인 뒤 옅어짐(3.8초 아래로 옅어진 줄 ${shortLife})`, shortLife === 0, '');
}

// ─────────────────────────────────────────────────────────────────────────────
// E-1 — 노래 · 퀴즈 결과: 1위가 있는(우승 띠) 10명 · 가장 긴 닉네임 10자(한글) · 퀴즈 = 공동 우승 둘 · 노래 = 1위 하나 × 다섯 크기
// ─────────────────────────────────────────────────────────────────────────────
const RESULT_JS = `JSON.stringify((() => {
  const rs = [...document.querySelectorAll('.result-card .ranking li')];
  const vis = rs.filter((r) => { const b = r.getBoundingClientRect(); return b.height > 0 && b.top >= -1 && b.bottom <= innerHeight + 1; });
  const ch = document.querySelector('.result-card .champion');
  const nicks = [...document.querySelectorAll('.result-card .ranking li .nick, .result-card .ranking li .name')].map((n) => ({ t: n.innerText, lines: Math.round(n.getBoundingClientRect().height / (parseFloat(getComputedStyle(n).lineHeight) || 20)), clip: n.scrollWidth > n.clientWidth + 1, ell: /…/.test(n.innerText) }));
  const se = document.scrollingElement;
  const rc = document.querySelector('.result-card'); const kids = rc ? [...rc.children].map((k) => (k.className || k.tagName).toString().split(' ')[0] + ':' + Math.round(k.getBoundingClientRect().height)) : []; const chatH = Math.round(document.querySelector('.chat-card')?.getBoundingClientRect().height ?? 0); const room = document.querySelector('.room'); return { kids, chatH, cls: room?.className ?? '', qs: room?.dataset.qs, rows: rs.length, vis: vis.length, champ: ch ? (ch.innerText || '').replace(/\\s+/g, ' ').slice(0, 80) : null, champH: ch ? Math.round(ch.getBoundingClientRect().height) : 0, two: getComputedStyle(document.querySelector('.result-card .ranking') ?? document.body).gridTemplateColumns.split(' ').length > 1, nickBad: nicks.filter((n) => n.lines > (getComputedStyle(document.querySelector('.result-card .ranking') ?? document.body).gridTemplateColumns.split(' ').length > 1 ? 2 : 1) || n.clip || n.ell).map((n) => n.t), sh: se.scrollHeight, ih: innerHeight, ok: se.scrollHeight <= innerHeight + 1 && se.scrollWidth <= innerWidth + 1, chatLines: document.querySelector('.room')?.dataset.fitLines ?? '' };
})())`;

async function realAnswer(BASE, withPg, payload) {
  const id = String(payload.questionId ?? '');
  const real = /^[0-9]+$/.test(id) ? id : (await (await fetch(`${BASE}/debug/alias/question/${encodeURIComponent(id)}`)).json().catch(() => ({}))).real ?? null;
  if (!real) return null;
  if (/^song-/.test(real)) return withPg(async (c) => (await c.query(`SELECT payload->>'title' t FROM minigame_items WHERE item_id = $1`, [real])).rows[0]?.t ?? null);
  return withPg(async (c) => (await c.query(`SELECT answer_text FROM question_answers WHERE question_id = $1 ORDER BY is_primary DESC, id LIMIT 1`, [Number(real)])).rows[0]?.answer_text ?? null);
}

export async function partE1(ctx) {
  const { browser, BASE, ROOT, sleep, record, newPage, signUp, touchDevice, snap, withPg } = ctx;
  const { sockBot } = await import('./ui-check-r139.mjs');
  const rows = ['| 방식 | 크기 | 우승 띠 | 순위 줄(보임/전체) | 닉네임 꺾임 · 잘림 | 스크롤 |', '|---|---|---|---|---|---|'];
  const fails = [];
  const nick10 = (i) => NICK10(i);
  for (const mode of (process.env.R140_E1_MODES ?? 'quiz,song').split(',')) {
    const stamp = Date.now().toString(36).slice(-3);
    nextNickRoom();
    const host = await sockBot(ctx, `e1h${mode}${stamp}`, nick10(0));
    const room = await new Promise((r) => { host.once('room.state', (st) => r(st.room)); host.emit('room.create', { title: `R140 결과 ${mode}`, kind: 'quiz', maxPlayers: 10 }); });
    const guests = [];
    for (let i = 1; i <= 8; i += 1) {
      const g = await sockBot(ctx, `e1g${mode}${i}${stamp}`, nick10(i));
      g.emit('room.join', { roomId: room.code });
      guests.push(g);
      await sleep(100);
    }
    const qs = [];
    host.on('question.started', (q) => qs.push(q));
    const H = await newPage(browser, `r140e1${mode}`, true);
    await touchDevice(H, 1280, 720, false);
    await signUp(H, `e1p${mode}${stamp}`, nick10(9));
    await H.goto(`${BASE}/r/${room.code}`);
    await H.waitFor("document.querySelector('.stage') !== null", 10000);
    await sleep(600);
    host.emit('lobby.updateSettings', mode === 'song' ? { mode: 'song', minigameOnly: false, minigames: false, songCount: 5, questionCount: 5 } : { mode: 'quiz', minigameOnly: false, minigames: false, questionCount: 5 });
    await sleep(500);
    host.result = false;
    host.emit('game.start', {});
    const winners = mode === 'song' ? [guests[0]] : [guests[0], guests[1]];
    const done = new Set();
    const until = Date.now() + 150000;
    while (!host.result && Date.now() < until) {
      const q = qs[qs.length - 1];
      if (q && !done.has(q.epoch)) {
        done.add(q.epoch);
        const idx = done.size - 1;
        await sleep(1200);
        if (idx < winners.length) {
          const ans = await realAnswer(BASE, withPg, q);
          winners[idx].emit('chat.send', { text: ans ?? '', epoch: q.epoch });
          await sleep(1500);
        }
        host.emit('host.forceSkip', { epoch: q.epoch });
      }
      await sleep(150);
    }
    await H.waitFor("document.querySelector('.result-card') !== null", 20000);
    await sleep(1200);
    for (const sz of GATE_SIZES) {
      await touchDevice(H, sz.w, sz.h, !sz.pc);
      await sleep(600);
      const m = JSON.parse(await H.evaluate(RESULT_JS));
      await snap(H, `e1-result-${mode}-${TAG()}-${sz.n}`);
      const ok = m.ok && m.rows >= 10 && m.vis >= 10 && !!m.champ && m.nickBad.length === 0;
      rows.push(`| ${mode === 'song' ? '노래' : '퀴즈'} | ${sz.w}×${sz.h}${m.two ? ' (순위 두 줄)' : ''} | ${m.champ ? `${m.champ.slice(0, 40)}(${m.champH}px)` : '없음 ✗'} | ${m.vis}/${m.rows} | ${m.nickBad.length ? m.nickBad.join(', ') : '0'} | ${m.ok ? '0' : `+${m.sh - m.ih}`} |`);
      if (!ok) fails.push({ mode, sz: sz.n, m });
    }
    await touchDevice(H, 1280, 720, false);
    for (const so of [host, ...guests]) so.close();
    H.close();
  }
  table(ROOT, 'e1', rows);
  dump(ROOT, 'e1', fails);
  record('★★★ R140 E-1 노래 · 퀴즈 결과 — 1위(우승 띠) 있는 10명 · 공동 우승 둘(퀴즈) · 한글 10자 닉네임 × 다섯 크기: 순위 10줄 보임 · 닉네임 한 줄 · 스크롤 0', fails.length === 0, JSON.stringify(fails.slice(0, 4)).slice(0, 1500));
}

// ─────────────────────────────────────────────────────────────────────────────
// E-2 — 휴대폰 키보드가 뜬 높이의 채팅: 입력칸에 초점을 둔 채 보이는 높이를 줄여(360×600 → 360×340 · 390×844 → 390×584) kb-open 을 만든다
// ─────────────────────────────────────────────────────────────────────────────
const KB_LOG_JS = `JSON.stringify((() => { const l = document.querySelector('.chat-card:not([hidden]) .chat-log'); const i = document.querySelector('.chat-card:not([hidden]) .chat-input-row input'); const se = document.scrollingElement; const vv = window.visualViewport; const r = l?.getBoundingClientRect(); const ir = i?.getBoundingClientRect(); return { kb: document.documentElement.classList.contains('kb-open'), fit: !!document.querySelector('.room.kb-fit'), focus: document.activeElement === i, sh: l?.scrollHeight ?? 0, ch: l?.clientHeight ?? 0, top: l ? Math.round(l.scrollTop) : 0, atBottom: l ? l.scrollHeight - l.scrollTop - l.clientHeight < 24 : false, x: r ? Math.round(r.left + r.width / 2) : 0, y: r ? Math.round(r.top + r.height / 2) : 0, h: r ? Math.round(r.height) : 0, down: !!document.querySelector('.chat-down'), sy: Math.round(scrollY), page: { sh: se.scrollHeight, ih: innerHeight, vvh: Math.round(vv?.height ?? 0), vvt: Math.round(vv?.offsetTop ?? 0) }, input: ir ? { top: Math.round(ir.top), bottom: Math.round(ir.bottom), seen: ir.top >= (vv?.offsetTop ?? 0) - 1 && ir.bottom <= (vv?.offsetTop ?? 0) + (vv?.height ?? innerHeight) + 1 } : null }; })())`;

export async function partE2(ctx) {
  const { browser, BASE, ROOT, sleep, record, newPage, signUp, touchDevice, snap } = ctx;
  const { sockBot } = await import('./ui-check-r139.mjs');
  const rows = ['| 화면 | 키보드 높이 | kb-open · kb-fit | 페이지 스크롤(문서/창) | 입력칸 보임 | 채팅 칸(내용/보임) | 끌어 올림 · 페이지 scrollY | 새 글 자리 지킴 · ↓ | ↓ → 맨 아래 | 맨 아래 따라감 |', '|---|---|---|---|---|---|---|---|---|---|'];
  const fails = [];
  const stamp = Date.now().toString(36).slice(-3);
  const M = await sockBot(ctx, `e2m${stamp}`, `방장${stamp}`);
  const room = await new Promise((r) => { M.once('room.state', (st) => r(st.room)); M.emit('room.create', { title: 'R140 키보드 채팅', kind: 'quiz', maxPlayers: 10 }); });
  const bots = [M];
  for (let i = 0; i < 4; i += 1) {
    const b = await sockBot(ctx, `e2b${i}${stamp}`, `채팅봇${i}${stamp}`);
    b.emit('room.join', { roomId: room.code });
    bots.push(b);
    await sleep(80);
  }
  let seq = 0;
  const pour = async (k) => {
    for (let i = 0; i < k; i += 1) {
      seq += 1;
      bots[1 + (seq % 4)].emit('chat.send', { text: `줄 ${seq} 키보드 위에서 올려 본다`, epoch: null });
      if (i % 10 === 9) await sleep(60);
    }
    await sleep(700);
  };
  const H = await newPage(browser, 'r140e2', true);
  await touchDevice(H, 360, 600, true);
  await signUp(H, `e2p${stamp}`, `사람${stamp}`);
  await H.goto(`${BASE}/r/${room.code}`);
  await H.waitFor("document.querySelector('.stage') !== null", 10000);
  await sleep(600);
  const touchDrag = async (x, y, dy) => {
    const T = (yy) => [{ x, y: yy, id: 1 }];
    await H.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: T(y) });
    for (let i = 1; i <= 8; i += 1) { await H.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: T(y + (dy * i) / 8) }); await sleep(16); }
    await H.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(1200);
  };
  const check = async (label, shot) => {
    for (const [w, h, fh] of [[360, 340, 600], [390, 584, 844]]) {
      await touchDevice(H, w, fh, true);
      await sleep(500);
      await H.evaluate("document.querySelector('.chat-card:not([hidden]) .chat-input-row input')?.focus()");
      await sleep(250);
      await touchDevice(H, w, h, true); // 자판이 올라온 것처럼 보이는 높이만 줄인다(초점은 그대로)
      await sleep(700);
      await H.evaluate("document.querySelector('.chat-down')?.click(); (() => { const l = document.querySelector('.chat-card:not([hidden]) .chat-log'); if (l) l.scrollTop = l.scrollHeight; })()");
      await sleep(250);
      const a = JSON.parse(await H.evaluate(KB_LOG_JS));
      await snap(H, `e2-kb-${shot}-${TAG()}-${w}x${h}`);
      await touchDrag(a.x, a.y - a.h / 3, Math.min(a.h * 0.8, 200));
      const b = JSON.parse(await H.evaluate(KB_LOG_JS));
      await pour(2);
      const c = JSON.parse(await H.evaluate(KB_LOG_JS));
      await H.evaluate("document.querySelector('.chat-down')?.click()");
      await sleep(400);
      const d = JSON.parse(await H.evaluate(KB_LOG_JS));
      await pour(2);
      const e = JSON.parse(await H.evaluate(KB_LOG_JS));
      const pageOk = a.page.sh <= a.page.ih + 1;
      const ok = a.kb && pageOk && a.input?.seen && a.sh > a.ch && b.top < a.top - 20 && b.sy === a.sy && Math.abs(c.top - b.top) <= 2 && c.down && d.atBottom && !d.down && e.atBottom && e.focus;
      rows.push(`| ${label} | ${w}×${h} | ${a.kb ? '✓' : '✗'} · ${a.fit ? 'fit' : '없음'} | ${a.page.sh}/${a.page.ih} ${pageOk ? '✓' : '✗'} | ${a.input?.seen ? '✓' : '✗'}(${a.input?.top}~${a.input?.bottom} · 보이는 ${a.page.vvt}~${a.page.vvt + a.page.vvh}) | ${a.sh}/${a.ch} | ${a.top} → ${b.top} · ${b.sy} | ${Math.abs(c.top - b.top) <= 2 ? '✓' : `✗ ${b.top}→${c.top}`} · ${c.down ? '↓' : '✗'} | ${d.atBottom && !d.down ? '✓' : '✗'} | ${e.atBottom ? '✓' : '✗'}${e.focus ? '' : ' (초점 잃음)'} |`);
      if (!ok) fails.push({ label, w, h, a, b, c, d, e });
      await H.evaluate('document.activeElement?.blur()');
      await touchDevice(H, w, fh, true);
      await sleep(400);
    }
  };
  await pour(100);
  await check('방 대기', 'lobby');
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
  table(ROOT, 'e2', rows);
  dump(ROOT, 'e2', fails);
  record('★★★ R140 E-2 키보드가 뜬 높이(360×340 · 390×584) — 방 대기 · 퀴즈 · 라이어: kb-open · 페이지 스크롤 0 · 입력칸 보임 · 채팅 올려 보기 · 새 글 자리 지킴 + ↓ · ↓ → 맨 아래 · 따라감', fails.length === 0, JSON.stringify(fails.slice(0, 2)).slice(0, 1500));
}

// ─────────────────────────────────────────────────────────────────────────────
// F — 순서대로: 판 안내 "n / 5 — 다 눌러야 점수가 나와요" · 공개 "순서가 맞은 쌍 n / 10" — 한 줄 · 넘침 0 · 360×600 겹침 0 × 다섯 크기
// ─────────────────────────────────────────────────────────────────────────────
const LINE_JS = (sel) => `JSON.stringify((() => {
  const e = document.querySelector(${JSON.stringify(sel)});
  if (!e) return null;
  const rg = document.createRange(); rg.selectNodeContents(e);
  const tops = new Set([...rg.getClientRects()].filter((r) => r.width > 0.5).map((r) => Math.round(r.top)));
  const r = e.getBoundingClientRect();
  const card = document.querySelector('.mg-card')?.getBoundingClientRect();
  // 겹침 — 같은 판 덩어리 안의 다른 덩어리 · 그 안의 누르는 것(카드)까지(옛 꼴은 형제 상자만 봐서 눌린 카드가 넘쳐 겹친 것을 못 봤다)
  const stage = e.closest('.quiz-stage, .topic-reveal, .mg-result') ?? e.parentElement;
  const sibs = [...(stage?.querySelectorAll(':scope > *, :scope > * > button, :scope > * > * > button') ?? [])].filter((x) => x !== e && !x.contains(e) && !e.contains(x) && x.getClientRects().length && getComputedStyle(x).position !== 'absolute');
  const hit = sibs.filter((x) => { const b = x.getBoundingClientRect(); return b.bottom > r.top + 1 && b.top < r.bottom - 1; }).map((x) => x.className.split(' ')[0]);
  const se = document.scrollingElement;
  return { text: e.innerText.trim(), lines: tops.size, overX: e.scrollWidth > e.clientWidth + 1, outCard: card ? r.bottom > card.bottom + 1 || r.top < card.top - 1 : null, hit, page: se.scrollHeight <= innerHeight + 1 && se.scrollWidth <= innerWidth + 1 };
})())`;

export async function partF(ctx) {
  const { ROOT, sleep, record, touchDevice, snap } = ctx;
  const h = await mgHarness(ctx, 'r140f');
  const rows = ['| 단계 | 크기 | 글 | 줄 | 가로 넘침 | 카드 밖 | 겹친 덩어리 | 화면 스크롤 |', '|---|---|---|---|---|---|---|---|'];
  const fails = [];
  if (!(await h.open('order'))) { record('R140 F 순서대로 — 퀴즈 판 사이로 안 나옴', false, ''); h.close(); return; }
  const measure = async (label, sel) => {
    for (const sz of GATE_SIZES) {
      await touchDevice(h.H, sz.w, sz.h, !sz.pc);
      await sleep(450);
      const m = JSON.parse(await h.H.evaluate(LINE_JS(sel)));
      await snap(h.H, `f-order-${label}-${TAG()}-${sz.n}`);
      const ok = !!m && m.lines === 1 && !m.overX && !m.outCard && m.hit.length === 0 && m.page && !/·/.test(m.text);
      rows.push(`| ${label} | ${sz.w}×${sz.h} | ${m?.text ?? '없음'} | ${m?.lines ?? '—'} | ${m?.overX ? '✗' : '0'} | ${m?.outCard ? '✗' : '0'} | ${m?.hit.join(',') || '0'} | ${m?.page ? '0' : '✗'} |`);
      if (!ok) fails.push({ label, sz: sz.n, m });
    }
    await touchDevice(h.H, 1280, 720, false);
    await sleep(250);
  };
  for (let guard = 0; guard < 10; guard += 1) {
    const ph = await h.phaseNow();
    if (!ph || ph === 'final') break;
    if (ph === 'play') {
      await sleep(800);
      for (let i = 0; i < 2; i += 1) await h.H.evaluate(`document.querySelectorAll('.order-card:not(.picked)')[0]?.click()`);
      await sleep(300);
      await measure('판', '.quiz-num-help');
      for (let i = 0; i < 3; i += 1) { await h.H.evaluate(`document.querySelectorAll('.order-card:not(.picked)')[0]?.click()`); await sleep(120); }
      await sleep(300);
    }
    if (ph === 'roundResult') {
      await sleep(700);
      await measure('정답 공개', '.order-pairs-big');
      break;
    }
    await h.step(ph);
  }
  await h.toLobby();
  h.close();
  table(ROOT, 'f', rows);
  dump(ROOT, 'f', fails);
  record('★★★ R140 F 순서대로 — 판 안내 · 정답 공개 글 한 줄(계산식 · 가운뎃점 없음) · 넘침 0 · 겹침 0 · 스크롤 0 × 다섯 크기', fails.length === 0 && rows.length === 12, JSON.stringify(fails.slice(0, 4)).slice(0, 1200));
}

// ─────────────────────────────────────────────────────────────────────────────
// B — PC 캐치(그리고 같은 크기의 라이어 · 퀴즈 · 노래 10명): 참여자 칸 닉네임 줄 수 · 잘림 · 입력칸에 보이는 한글 글자 수 · 그림판 한 변 · 세로 간격 · PC 채팅 줄 · 스크롤
// ─────────────────────────────────────────────────────────────────────────────
export const SEAT_JS = `JSON.stringify((() => {
  const seats = [...document.querySelectorAll('.seat-nick')].filter((n) => n.getClientRects().length && n.innerText.trim());
  const nick = seats.map((n) => { const cs = getComputedStyle(n); const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3; return { t: n.innerText.trim(), fs: Math.round(parseFloat(cs.fontSize) * 10) / 10, lines: Math.max(1, Math.round(n.getBoundingClientRect().height / lh)), clip: n.scrollWidth > n.clientWidth + 1, ell: /…/.test(n.innerText) }; });
  const seatW = Math.round(document.querySelector('.seats')?.getBoundingClientRect().width ?? 0);
  const inp = document.querySelector('.chat-card:not([hidden]) .chat-input-row input');
  let chars = null, inW = null;
  if (inp) { const cs = getComputedStyle(inp); const c = document.createElement('canvas').getContext('2d'); c.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily; const g = c.measureText('가나다라마바사아자차').width / 10; inW = Math.round(inp.getBoundingClientRect().width); chars = Math.floor(((inp.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) / g) * 10) / 10; }
  const log = document.querySelector('.center .chat-card .chat-log');
  const room = document.querySelector('.room');
  const lh = (() => { const p = document.createElement('div'); p.style.cssText = 'position:absolute;visibility:hidden;height:var(--chat-line-h)'; room?.appendChild(p); const v = p.getBoundingClientRect().height; p.remove(); return v; })();
  const se = document.scrollingElement;
  return { seatW, nick, maxLines: Math.max(0, ...nick.map((x) => x.lines)), bad: nick.filter((x) => x.clip || x.ell).map((x) => x.t), inW, chars, chatLines: log && lh ? Math.floor((log.clientHeight / lh) * 10) / 10 : null, page: se.scrollHeight <= innerHeight + 1 && se.scrollWidth <= innerWidth + 1, sh: se.scrollHeight };
})())`;

// 한글 10자(넓은 글자) · 방마다 다른 닉네임(닉네임은 서비스 전체에서 유일 — 같은 판에서 방을 여럿 만들면 앞 방 이름과 겹쳐 가입이 실패했다)
const WIDE = '뷁쀍휑쮉뛟꿻꽦뚫쀏뮭껿쀼뛺쒧쮥떍뺿쑒뙇꿹';
let nickRoom = Math.floor(Math.random() * 8000);
const NICK10 = (i) => `${WIDE[nickRoom % 20]}${WIDE[Math.floor(nickRoom / 20) % 20]}${WIDE[(Math.floor(nickRoom / 400) + i) % 20]}넓은닉네임열글`.slice(0, 10);
const nextNickRoom = () => { nickRoom = Math.floor(Math.random() * 8000); };

export async function partB(ctx) {
  const { browser, BASE, ROOT, sleep, record, newPage, signUp, touchDevice, snap } = ctx;
  const { sockBot } = await import('./ui-check-r139.mjs');
  const { MEASURE_JS } = await import('./ui-check-r139-draw.mjs');
  const PCS = GATE_SIZES.filter((s) => s.pc);
  const rows = ['| 화면 | 인원 | 상태 | 크기 | 참여자 칸 폭 | 닉네임 줄(최대) · 글자 크기 | 잘림 · … | 입력칸 폭 · 보이는 한글 | 그림판 | 세로 간격 | PC 채팅 줄 | 스크롤 |', '|---|---|---|---|---|---|---|---|---|---|---|---|'];
  const fails = [];
  const ns = (process.env.R140_B_NS ?? '3,6,10').split(',').map(Number);
  const modes = (process.env.R140_B_MODES ?? 'draw,liar,quiz,song').split(',');
  const maxLinesOk = Number(process.env.R140_B_MAXLINES ?? 1);
  const gate = async (H, mode, n, label, shot, sizes = PCS) => {
    for (const sz of sizes) {
      await touchDevice(H, sz.w, sz.h, !sz.pc);
      await sleep(500);
      const s = JSON.parse(await H.evaluate(SEAT_JS));
      const d = mode === 'draw' ? JSON.parse(await H.evaluate(MEASURE_JS)) : { none: true };
      const fsMin = s.nick.length ? Math.min(...s.nick.map((x) => x.fs)) : 0;
      const king = label === '결과' && mode === 'draw' ? await H.evaluate("document.querySelector('[data-draw-king]') !== null") : null;
      if (!sz.pc) { rows.push(`| ${mode} | ${n} | ${label}${king === null ? '' : king ? ' · 그림왕 줄' : ' · 그림왕 줄 없음 ✗'} | ${sz.w}×${sz.h} | — | — | — | — | — | — | — | ${s.page ? '0' : `✗ ${s.sh}`} |`); if (!s.page || king === false) fails.push({ mode, n, label, sz: sz.n, sh: s.sh, king }); if (shot && n === 10) await snap(H, `b-${mode}-${shot}-${n}p-${TAG()}-${sz.n}`); continue; }
      const ok = (king !== false) && s.page && s.bad.length === 0 && s.maxLines <= maxLinesOk && (s.chars === null || s.chars >= 12) && (mode !== 'draw' || d.none || !d.side || d.side >= 420 || sz.n !== 'pc') && (s.chatLines === null || s.chatLines >= 6);
      rows.push(`| ${mode} | ${n} | ${label} | ${sz.w}×${sz.h} | ${s.seatW} | ${s.maxLines} · ${fsMin}px | ${s.bad.length ? s.bad.join(',') : '0'} | ${s.inW} · ${s.chars} | ${d.none ? '—' : d.side} | ${d.none ? '—' : d.gaps?.join('·')} | ${s.chatLines ?? '—'} | ${s.page ? '0' : `✗ ${s.sh}`} |`);
      if (!ok) fails.push({ mode, n, label, sz: sz.n, s: { ...s, nick: undefined }, d: d.none ? null : { side: d.side, gaps: d.gaps } });
      if (shot && n !== 3) await snap(H, `b-${mode}-${shot}-${n}p-${TAG()}-${sz.n}`);
    }
    await touchDevice(H, 1280, 720, false);
    await sleep(250);
  };
  for (const mode of modes) {
    for (const n of mode === 'draw' ? ns : [10]) {
      const stamp = Date.now().toString(36).slice(-3);
      nextNickRoom();
      const M = await sockBot(ctx, `b${mode[0]}m${n}${stamp}`, NICK10(0));
      const room = await new Promise((r) => { M.once('room.state', (st) => r(st.room)); M.emit('room.create', { title: `R140 B ${mode} ${n}`, kind: mode === 'draw' ? 'draw' : mode === 'liar' ? 'liar' : 'quiz', maxPlayers: 10 }); });
      const bots = [M];
      for (let i = 1; i < n - 1; i += 1) {
        const b = await sockBot(ctx, `b${mode[0]}${n}${i}${stamp}`, NICK10(i));
        b.emit('room.join', { roomId: room.code });
        bots.push(b);
        await sleep(70);
      }
      for (const b of bots) b.on('draw.state', (p) => p.draw && (b.dv = p.draw));
      const H = await newPage(browser, `r140b${mode}${n}`, true);
      await touchDevice(H, 1280, 720, false);
      await signUp(H, `b${mode[0]}p${n}${stamp}`, NICK10(9));
      await H.goto(`${BASE}/r/${room.code}`);
      await H.waitFor("document.querySelector('.stage') !== null", 10000);
      await sleep(600);
      for (let i = 0; i < 8; i += 1) { bots[i % bots.length].emit('chat.send', { text: `안녕 ${i}`, epoch: null }); await sleep(60); }
      const hId = await H.evaluate("fetch('/api/auth/me').then((r) => r.ok ? r.json() : null).then((j) => j?.account?.accountId ?? null).catch(() => null)");
      if (mode !== 'draw') {
        await gate(H, mode, n, '방 대기', 'lobby');
        M.emit('lobby.updateSettings', mode === 'liar' ? { mode: 'liar', minigameRounds: 3, liarMode: 'basic' } : mode === 'song' ? { mode: 'song', minigameOnly: false, minigames: false, songCount: 5, questionCount: 5 } : { mode: 'quiz', minigameOnly: false, minigames: false, questionCount: 5 });
        await sleep(500);
        M.emit('game.start', {});
        await H.waitFor("document.querySelector('.question-card, .liar-card') !== null", 20000).catch(() => false);
        await sleep(1500);
        await gate(H, mode, n, '판', 'play');
        M.emit('host.forceEnd', {});
        await sleep(600);
      } else {
        M.emit('lobby.updateSettings', { questionCount: 5, mode: 'draw', minigameRounds: 3 });
        await sleep(400);
        M.emit('game.start', {});
        await H.waitFor("document.querySelector('.draw-card') !== null", 15000);
        const waitPh = async (ph, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (M.dv?.phase === ph) return true; await sleep(100); } return false; };
        const step = () => M.emit('draw.testStep', {});
        const byId = (id) => bots.find((b) => b.snap?.me?.accountId === id);
        await waitPh('draw');
        if (M.dv?.drawer === hId) { M.emit('draw.testNextDrawer', { target: bots[1]?.snap?.me?.accountId ?? M.snap.me.accountId }); step(); await waitPh('reveal'); step(); await sleep(300); await waitPh('draw'); }
        const D = byId(M.dv?.drawer) ?? bots[0];
        D.emit('draw.stroke', { id: `b${stamp}a`, color: '#111111', width: 8, pts: [200, 700, 350, 500, 500, 350, 700, 250] });
        await sleep(1500);
        await gate(H, mode, n, '맞히는 사람', 'guess');
        M.emit('draw.testNextDrawer', { target: hId });
        const guesser = bots.find((b) => b !== D);
        if (guesser) guesser.emit('chat.send', { text: M.dv?.keyword ?? D.dv?.keyword ?? '', epoch: null });
        await waitPh('reveal', 5000);
        if (M.dv?.phase !== 'reveal') { step(); await waitPh('reveal'); }
        await sleep(800);
        await gate(H, mode, n, '정답 알림', 'reveal');
        step();
        await sleep(300);
        await waitPh('draw');
        await sleep(2600);
        await gate(H, mode, n, '그리는 사람', 'draw');
        for (let g = 0; g < 8 && M.dv?.phase !== 'king'; g += 1) { const cur = byId(M.dv?.drawer); cur?.emit('draw.stroke', { id: `b${stamp}${g}`, color: '#111111', width: 8, pts: [100, 100, 600, 600] }); step(); await sleep(700); }
        await waitPh('king', 8000);
        await sleep(800);
        await gate(H, mode, n, '그림왕 투표', 'king');
        const v = M.dv;
        for (const b of bots) { const mine = (v?.king?.drawings ?? []).filter((x) => x.drawer === b.snap?.me?.accountId).map((x) => x.no); const t = (v?.king?.drawings ?? []).find((x) => !mine.includes(x.no))?.no ?? null; b.emit('draw.kingVote', { no: t }); }
        await H.evaluate("document.querySelector('.king-skip')?.click()");
        await H.waitFor("document.querySelector('.result-card') !== null", 25000).catch(() => false);
        await sleep(1200);
        await gate(H, mode, n, '결과', 'result', GATE_SIZES); // ★ E-3 — 그림왕 줄이 있는 결과 × 다섯 크기
      }
      for (const b of bots) b.close();
      H.close();
      await sleep(300);
    }
  }
  table(ROOT, 'b', rows);
  dump(ROOT, 'b', fails);
  record(`★★★ R140 B PC 참여자 칸 닉네임 ≤ ${maxLinesOk}줄 · 잘림 0 · 입력칸 한글 ≥ 12 · 그림판 ≥ 420(1280×720) · PC 채팅 ≥ 6줄 · 스크롤 0 (나쁜 칸 ${fails.length})`, fails.length === 0, JSON.stringify(fails.slice(0, 4)).slice(0, 1500));
}

// D-1 ② — 노래 판 0% PC 표지: 맞춤(--fit-cut)이 지금 내용보다 많이 줄인 채 남는가(재기만)
export async function partSongCover(ctx) {
  const { browser, BASE, sleep, newPage, signUp, touchDevice, record } = ctx;
  const { sockBot } = await import('./ui-check-r139.mjs');
  const stamp = Date.now().toString(36).slice(-3);
  const M = await sockBot(ctx, `sc${stamp}`, `표지${stamp}`);
  const room = await new Promise((r) => { M.once('room.state', (st) => r(st.room)); M.emit('room.create', { title: 'R140 표지', kind: 'quiz', maxPlayers: 8 }); });
  const H = await newPage(browser, 'r140sc', true);
  await touchDevice(H, 1280, 720, false);
  await signUp(H, `scp${stamp}`, `보는${stamp}`);
  await H.goto(`${BASE}/r/${room.code}`);
  await H.waitFor("document.querySelector('.stage') !== null", 10000);
  M.emit('lobby.updateSettings', { mode: 'song', minigameOnly: false, minigames: false, songCount: 5, questionCount: 5 });
  await sleep(500);
  M.emit('game.start', {});
  await H.waitFor("document.querySelector('[data-song-cover]') !== null", 20000);
  const J = "JSON.stringify((() => { const r = document.querySelector('.room'); const c = document.querySelector('[data-song-cover]'); const log = document.querySelector('.center > .chat-card .chat-log'); return { cut: r?.dataset.fitCut, lines: r?.dataset.fitLines, over: r?.dataset.fitOver, tight: r?.classList.contains('fit-tight'), cover: Math.round(c?.getBoundingClientRect().width ?? 0), chatLog: Math.round(log?.clientHeight ?? 0), card: Math.round(document.querySelector('.center-main')?.getBoundingClientRect().height ?? 0) }; })())";
  const out = [];
  for (const t of [300, 1500, 4000]) { await sleep(t); out.push(['t' + t, JSON.parse(await H.evaluate(J))]); }
  await touchDevice(H, 1281, 720, false); await sleep(300); await touchDevice(H, 1280, 720, false); await sleep(500);
  out.push(['흔든 뒤', JSON.parse(await H.evaluate(J))]);
  console.log('  [songcover]', JSON.stringify(out));
  console.log('  [songcover kids]', await H.evaluate("JSON.stringify([...document.querySelector('.center-main').children].map((c) => ({ c: c.className.split(' ').slice(0, 2).join('.'), h: Math.round(c.getBoundingClientRect().height), sh: c.scrollHeight, kids: [...c.children].map((k) => [k.className.toString().split(' ').slice(0, 2).join('.'), Math.round(k.getBoundingClientRect().height), k.scrollHeight, getComputedStyle(k).position, Math.round(k.getBoundingClientRect().bottom - c.getBoundingClientRect().top)]) })))"));
  // 맞춤이 --fit-cut 을 뺀 순간(맞춤 처음과 같은 상태)의 카드 안 덩어리 — 같은 동기 코드 안에서 재고 되돌린다
  console.log('  [songcover cut0]', await H.evaluate("(() => { const r = document.querySelector('.room'); const cut = r.style.getPropertyValue('--fit-cut'); const tight = r.classList.contains('fit-tight'); r.style.removeProperty('--fit-cut'); r.classList.remove('fit-tight'); const card = document.querySelector('.center-main > .question-card'); const out = { card: Math.round(card.getBoundingClientRect().height), sh: card.scrollHeight, kids: [...card.children].map((k) => [k.className.toString().split(' ').slice(0, 2).join('.'), Math.round(k.getBoundingClientRect().height), k.scrollHeight]), cover: Math.round(document.querySelector('[data-song-cover]').getBoundingClientRect().width), center: Math.round(document.querySelector('.center').clientHeight), chatMin: getComputedStyle(document.querySelector('.center > .chat-card')).minHeight }; r.style.setProperty('--fit-cut', cut); if (tight) r.classList.add('fit-tight'); return JSON.stringify(out); })()"));
  record('R140 D-1 ② 노래 표지 재기', true, JSON.stringify(out));
  M.close(); H.close();
}
