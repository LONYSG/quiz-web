// =============================================================================
// ★★ R132 B — 아직 크기 11 로 안 잰 화면 전부(재기 · 넘치면 고친 뒤 다시) — `ui-check --r132=screens`
//   R130 · R131 이 크기 11 로 잰 것(혼자 하기 시작 · 판 · 멈춤 · 끝 · 메뉴 창 · 세부 창 여덟)은 뺀다.
//   서버: GONGBANG=1 SOLO=1 BELT=1 SOLO_TEST_TIME_MS=20000 RESOLVED_WAIT_MS=20000(정답 공개 동안 크기 11 을 다 잰다)
//   판 화면(문제 · 정답 공개 · 미니게임 · 라이어 · 캐치)은 다시 읽지 않고 크기만 바꿔 잰다(시간이 흐르는 화면).
//   R132_SCREENS=이름,이름 으로 좁힌다(auth · home · dir · create · terminated · quiz · team · result · minigame · liar · draw · song · missing · pause)
// =============================================================================
import { GATE_SIZES, measure, gateOk, spare, PROBE_JS } from './ui-check-r130.mjs';
import { ORIGINAL_SCROLL } from './ui-check-r132.mjs';

/** R132_TREE=1 — 넘칠 때 .stage 아래 4단까지 높이(16px 이상) · 여백 */
const TREE_JS = `(() => { const out = []; const walk = (el, d) => { if (d > 5) return; for (const c of el.children) { const r = c.getBoundingClientRect(); if (r.height < 16) continue; const cs = getComputedStyle(c); out.push('  '.repeat(d) + c.tagName.toLowerCase() + '.' + [...c.classList].slice(0, 3).join('.') + ' h ' + Math.round(r.height) + ' m ' + cs.marginTop + '/' + cs.marginBottom + ' p ' + cs.paddingTop + '/' + cs.paddingBottom + ' g ' + cs.rowGap + ' fs ' + cs.fontSize); walk(c, d + 1); } }; const st = document.querySelector('.stage') || document.querySelector('.wrap') || document.body; if (st) walk(st, 0); return out.join('\\n'); })()`;
/**
 * ★★ R133 C-1 — docs/26 1~5 를 한 화면에 대 본다(R132_AUDIT=1 · 390×844 · 360×600 에서만 · 표 tmp/r132/audit-<tag>.md)
 *   위 막대(머리 줄): 단추 높이 · 세로 가운데 어긋남 · 모바일 글자 단추 · 제목 잘림/꺾임 · 알약 묶음 3줄 이상 · 40px 아래 단추 수 · 가장 큰 덩어리(주인공 후보)와 비율
 */
const AUDIT_JS = `JSON.stringify((() => {
  const vis = (e) => { const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; const cs = getComputedStyle(e); return cs.visibility !== 'hidden' && cs.display !== 'none' && cs.opacity !== '0'; };
  const name = (e) => ((e.innerText || e.getAttribute('aria-label') || e.title || e.tagName).trim().replace(/\s+/g, ' ').slice(0, 10));
  const heads = [...document.querySelectorAll('.room-head, .gb-head, .solo-head, .home-bar, .gb-top, header')].filter(vis).filter((h) => h.getBoundingClientRect().top < 80);
  const head = heads[0] ?? null;
  let bar = null;
  if (head) {
    const btns = [...head.querySelectorAll('button, a.btn')].filter(vis).filter((b) => !b.closest('.sheet, .modal, [role=dialog]'));
    const hs = btns.map((b) => b.getBoundingClientRect().height);
    const cys = btns.map((b) => { const r = b.getBoundingClientRect(); return r.top + r.height / 2; });
    const txt = btns.filter((b) => /[가-힣A-Za-z]{2,}/.test((b.innerText || '').trim())).map(name);
    const h1 = head.querySelector('h1, .room-title h1, .gb-title, .brand-name');
    const cut = h1 ? (h1.scrollWidth > h1.clientWidth + 1 ? '잘림…' : '') + (h1.getBoundingClientRect().height > parseFloat(getComputedStyle(h1).fontSize) * 1.9 ? '꺾임' : '') : '';
    bar = { cls: (head.className || head.tagName).toString().split(' ')[0], n: btns.length, hDiff: hs.length ? Math.round((Math.max(...hs) - Math.min(...hs)) * 10) / 10 : 0, cyDiff: cys.length ? Math.round((Math.max(...cys) - Math.min(...cys)) * 10) / 10 : 0, txt, title: h1 ? (h1.innerText || '').trim().slice(0, 12) : '-', cut };
  }
  const groups = [...document.querySelectorAll('.preset-row, .chip-row, .topic-row')].filter(vis).map((g) => {
    const cs = [...g.children].filter(vis).map((c) => { const r = c.getBoundingClientRect(); return { cy: r.top + r.height / 2, h: r.height }; }).sort((a, b) => a.cy - b.cy);
    const rows = []; for (const c of cs) { const l = rows[rows.length - 1]; if (!l || c.cy - l.cy > Math.min(l.h, c.h) / 2) rows.push(c); }
    return { label: (g.closest('.set-row')?.querySelector('.set-label')?.innerText ?? g.className.split(' ')[0]).trim(), rows: rows.length };
  }).filter((g) => g.rows > 2);
  const taps = [...document.querySelectorAll('button, input:not([type=checkbox]):not([type=hidden]), select, a[href]')].filter(vis).filter((e) => !e.closest('.chat-log'));
  const small = taps.filter((e) => e.getBoundingClientRect().height < 39.5);
  const cards = [...document.querySelectorAll('.card, .modal, .sheet, .gb-sheet, .solo-screen, .mg-card, .question-card, .result-card, .lobby-card, .chat-card')].filter(vis);
  let big = null; for (const c of cards) { const r = c.getBoundingClientRect(); const a = Math.min(r.height, innerHeight) * Math.min(r.width, innerWidth); if (!big || a > big.a) big = { a, cls: c.className.toString().split(' ').filter((x) => x !== 'card').slice(0, 2).join('.') || 'card', ratio: Math.round((Math.min(r.height, innerHeight) / innerHeight) * 100) }; }
  return { bar, groups, small: small.length, smallNames: [...new Set(small.map(name))].slice(0, 6), big };
})())`;
function sizesOf() {
  return process.env.R130_SIZES ? GATE_SIZES.filter((z) => process.env.R130_SIZES.split(',').includes(z.n)) : GATE_SIZES;
}
const want = (k) => !process.env.R132_SCREENS || process.env.R132_SCREENS.split(',').includes(k);

async function botLogin(BASE, loginId, nickname) {
  let res = await fetch(`${BASE}/api/auth/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId, password: 'uic1234', nickname }) });
  if (res.status !== 200) res = await fetch(`${BASE}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId, password: 'uic1234' }) });
  const cookie = (res.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).find((c) => /^qw_session[^=]*=/.test(c)) ?? '';
  return { cookie };
}

export async function screensPart(ctx, site, rows) {
  const { browser, BASE, sleep, record, signUp, newPage, touchDevice, setTheme, realClick, realType, snap, withPg, ACCOUNT_PREFIX } = ctx;
  const { io: ioc } = await import('socket.io-client');
  const short = String(ACCOUNT_PREFIX).slice(-4);
  const sockets = [];
  const connect = async (cookie) => {
    const s = ioc(BASE, { transports: ['websocket'], extraHeaders: { cookie }, reconnection: false });
    await new Promise((r, j) => {
      s.once('connect', r);
      setTimeout(() => j(new Error('봇 연결 8초')), 8000);
    });
    await sleep(800);
    sockets.push(s);
    return s;
  };
  const shots = !process.env.R130_NO_SHOTS;
  const audit = [];
  const AUDIT = process.env.R132_AUDIT === '1';

  /** 한 상태를 크기 11 × 테마 2 로 — reload 가 있으면 크기마다 다시 열고, 없으면 크기만 바꾼다. sizes 를 주면 그 크기만(시간이 흐르는 화면을 나눠 잴 때) */
  const gate = async (page, label, primary, { reload = null, sizes = sizesOf(), allowInner = ORIGINAL_SCROLL, note = null, shot = null } = {}) => {
    const bad = [];
    for (const sz of sizes) {
      await touchDevice(page, sz.w, sz.h, !sz.pc);
      if (reload) await reload(sz);
      else await sleep(250);
      for (const t of ['pastel', 'night']) {
        await setTheme(page, t);
        await sleep(120);
        const m = await measure(page, primary);
        const ok = gateOk(m, allowInner);
        const tag = note ? await note() : '';
        if (process.env.R132_TREE && t === 'pastel' && (!ok || process.env.R132_TREE === 'all')) console.log(`  · 트리 ${label} ${sz.w}×${sz.h}
${await page.evaluate(TREE_JS)}`);
        if (process.env.R130_PROBE && t === 'pastel' && !ok) console.log(`  · ${label} ${sz.w}×${sz.h} ${tag}\n${await page.evaluate(PROBE_JS(primary?.split(',')[0] ?? 'body'))}`);
        rows.push({ label, size: `${sz.w}×${sz.h}`, theme: t, sh: m.sh, ih: m.ih, primary: m.primary, spare: spare(m), clippedBy: m.clippedBy, inner: m.inner.join(' ; ') + ((m.cut ?? []).length ? ' 말줄임 ' + m.cut.join(',') : '') + (tag ? ` [${tag}]` : ''), ok });
        if (!ok) bad.push(`${sz.w}×${sz.h} ${t}${tag ? ` [${tag}]` : ''}: sh ${m.sh}/ih ${m.ih} · 단추 ${m.primary} · 잘림 ${m.clippedBy ?? '-'} · 안쪽 ${m.inner.join(',') || '-'}${(m.cut ?? []).length ? ' · 말줄임 ' + m.cut.join(',') : ''}${m.sw > m.iw + 1 ? ` · 가로 ${m.sw}/${m.iw}` : ''}${(m.m135 ?? []).length ? ` · M ${m.m135.slice(0, 4).join(' | ')}` : ''}`);
      }
      if (AUDIT && (sz.n === 'm390' || sz.n === 'm360s')) {
        await setTheme(page, 'pastel');
        await sleep(100);
        const a = JSON.parse(await page.evaluate(AUDIT_JS));
        audit.push({ label, size: `${sz.w}×${sz.h}`, ...a });
        if (shots) await snap(page, `r133c-${label.replace(/[^가-힣A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)}-${sz.w}x${sz.h}`);
      }
      if (shot && shots && !AUDIT && (sz.n === 'm360s' || sz.n === 'pc600')) {
        await setTheme(page, 'pastel');
        await snap(page, `r132-${shot}-${process.env.R132_SHOT_TAG ?? 'after'}-${sz.w}x${sz.h}`);
      }
    }
    return bad;
  };
  const rec = (label, bad, n) => record(`★★ R132 화면 — ${label} (크기 ${n} × 테마 2)`, bad.length === 0, bad.slice(0, 6).join(' / '));

  // ── 로그인 전: 로그인 · 가입
  if (want('auth')) {
    const A = await newPage(browser, 'r132auth', true);
    await touchDevice(A, 1280, 720, false);
    const open = (tab) => async () => {
      await A.goto(`${BASE}/`);
      await A.waitFor(`[...document.querySelectorAll('button')].some((b) => b.innerText.trim() === '회원가입')`, 10000);
      if (tab === 'signup') {
        await A.click('회원가입');
        await sleep(300);
      }
    };
    rec('로그인', await gate(A, '로그인', 'form button[type=submit]', { reload: open('login'), shot: 'login' }), sizesOf().length);
    rec('가입', await gate(A, '가입', 'form button[type=submit]', { reload: open('signup'), shot: 'signup' }), sizesOf().length);
    A.close();
  }

  // ── 비밀번호 새로 정하기(관리자 초기화 뒤 · must_change_password)
  const H = await newPage(browser, 'r132scr', true);
  await touchDevice(H, 1280, 720, false);
  await signUp(H, 'r132s', `화면${short}`);
  if (want('auth')) {
    const login = `${ACCOUNT_PREFIX}_r132s`.toLowerCase();
    await withPg(async (c) => c.query(`UPDATE accounts SET must_change_password = true WHERE login_id = $1`, [login]));
    const bad = await gate(H, '비밀번호 새로 정하기', 'form button[type=submit]', {
      reload: async () => {
        await H.goto(`${BASE}/`);
        await H.waitFor("document.querySelector('form button[type=submit]') !== null", 10000);
      },
      shot: 'pwchange',
    });
    rec('비밀번호 새로 정하기', bad, sizesOf().length);
    await withPg(async (c) => c.query(`UPDATE accounts SET must_change_password = false WHERE login_id = $1`, [login]));
  }

  // 방 여러 개(공방 목록이 차게) — 봇 12 이 방을 하나씩
  const roomBots = [];
  if (want('home') || want('dir')) {
    for (let i = 0; i < 12; i += 1) {
      const b = await botLogin(BASE, `${ACCOUNT_PREFIX}_r132r${i}`.toLowerCase(), `목록${i}${short}`);
      const s = await connect(b.cookie);
      const kind = ['quiz', 'draw', 'liar'][i % 3];
      s.emit('room.create', { title: `목록 검사 방 ${i + 1} 조금 긴 제목`, kind, maxPlayers: 8, ...(i % 4 === 0 ? { password: '1234' } : {}) });
      await sleep(250);
      roomBots.push(s);
    }
    await sleep(800);
  }
  const goHome = async () => {
    await H.goto(`${BASE}/`);
    await H.waitFor("document.querySelector('[data-gb-home]') !== null", 10000);
    await sleep(500);
  };
  if (want('home')) {
    // 첫 화면(로그인 뒤) — 주 단추 = [같이 하기] · [혼자 하기] 중 아래 것
    rec('첫 화면(로그인 뒤)', await gate(H, '첫 화면(로그인 뒤)', '[data-gb-together], [data-gb-solo]', { reload: goHome, shot: 'home' }), sizesOf().length);
  }
  if (want('dir')) {
    // 공방 목록(방 12) — 모바일은 [같이 하기] 로 들어간 목록 칸 · PC 는 첫 화면 오른쪽. 주 단추 = [방 만들기]
    const openDir = async (sz) => {
      await goHome();
      if (!sz.pc) {
        await realClick(H, '[data-gb-together]');
        await H.waitFor("document.querySelector('[data-gb-home=\"dir\"]') !== null", 5000);
      }
      await H.waitFor("document.querySelectorAll('.dir-list button, .dir-list [data-room-code], .dir-list li').length > 0", 5000);
      await sleep(400);
    };
    rec('공방 목록(방 12)', await gate(H, '공방 목록(방 12)', '[data-gb-make]', { reload: openDir, shot: 'dir' }), sizesOf().length);
    // 방 만들기 창
    const openCreate = async (sz) => {
      await openDir(sz);
      await realClick(H, '[data-gb-make]');
      await H.waitFor("document.querySelector('[data-gb-create]') !== null", 5000);
      await sleep(300);
    };
    rec('방 만들기 창', await gate(H, '방 만들기 창', '[data-gb-create] .gb-wide', { reload: openCreate, shot: 'create' }), sizesOf().length);
  }
  for (const s of roomBots) s.close();

  // ── 없는 방 주소로 들어감(/r/999999) — 뜨는 화면
  if (want('missing')) {
    const bad = await gate(H, '없는 방 주소', null, {
      reload: async () => {
        await H.goto(`${BASE}/r/999998`);
        await sleep(1500);
      },
      note: async () => (await H.evaluate("(document.querySelector('.entering') ? '들어가는 중' : document.querySelector('[data-gb-home]') ? '첫 화면' : '?') + ' · ' + (document.querySelector('.notice-line, .toast')?.innerText ?? '').slice(0, 20)")),
    });
    rec('없는 방 주소', bad, sizesOf().length);
    // ── 방에 들어가는 중(접속이 아직 안 붙은 동안 — 따로 된 "다시 붙는 중" 화면은 코드에 없다: 끊기면 소켓이 조용히 다시 붙고 방은 그대로) — 소켓 주소를 막아 그 화면에 세운다
    await H.send('Network.enable', {});
    await H.send('Network.setBlockedURLs', { urls: ['*socket.io*'] });
    const badE = await gate(H, '방에 들어가는 중(접속 전)', null, {
      reload: async () => {
        await H.goto(`${BASE}/r/999997`);
        await H.waitFor("document.querySelector('.entering') !== null", 6000);
        await sleep(300);
      },
      note: async () => (await H.evaluate("document.querySelector('.entering') ? '들어가는 중' : '다른 화면'")),
    });
    await H.send('Network.setBlockedURLs', { urls: [] });
    rec('방에 들어가는 중(접속 전)', badE, sizesOf().length);
    await H.goto(`${BASE}/`);
    await sleep(1500);
  }

  // ── 연결 종료(같은 계정이 다른 곳에서 접속)
  if (want('terminated')) {
    const T = await newPage(browser, 'r132term', true);
    await touchDevice(T, 1280, 720, false);
    await signUp(T, 'r132t', `종료${short}`);
    await T.waitFor("document.querySelector('[data-gb-home]') !== null", 8000);
    const b = await botLogin(BASE, `${ACCOUNT_PREFIX}_r132t`.toLowerCase(), '');
    const s = await connect(b.cookie);
    const ok = await T.waitFor("document.querySelector('.terminated') !== null", 6000);
    if (!ok) record('★★ R132 화면 — 연결 종료 화면 열기', false, '다른 곳 접속으로 .terminated 가 안 뜸');
    else rec('연결 종료', await gate(T, '연결 종료', '.terminated button', { shot: 'terminated' }), sizesOf().length);
    s.close();
    T.close();
  }

  // ── 판 화면 — 방을 종류마다 새로(퀴즈 · 라이어 · 캐치는 H 가 방장 · 미니게임은 봇이 방장이고 H 는 손님)
  const needGame = ['quiz', 'team', 'result', 'pause', 'song', 'minigame', 'liar', 'draw'].some(want);
  if (needGame) {
    const stateOf = () => H.evaluate("document.querySelector('.room')?.dataset.state ?? ''");
    const clickH = async (sel) => {
      const ok = await H.evaluate(`(() => { const b = document.querySelector(${JSON.stringify(sel)}); if (!b || b.disabled) return false; b.click(); return true; })()`);
      await sleep(500);
      return ok;
    };
    /** ★★★ R135 E — 대결 · 방식은 "방 설정" 창 안(요약 칸이 연다) */
    const clickSetH = async (sel) => {
      const here = await H.evaluate(`(() => { const b = document.querySelector(${JSON.stringify(sel)}); return !!(b && b.getClientRects().length); })()`);
      let opened = false;
      if (!here && (await H.evaluate("document.querySelector('[data-sum]') !== null"))) {
        await H.evaluate("document.querySelector('[data-sum]')?.click()");
        await H.waitFor("document.querySelector('.set-sheet') !== null", 3000).catch(() => false);
        await sleep(300);
        opened = true;
      }
      const ok = await clickH(sel);
      if (opened) {
        await H.evaluate("document.querySelector('.set-sheet .sheet-close')?.click()");
        await sleep(300);
      }
      return ok;
    };
    const guests = [];
    for (let i = 0; i < 3; i += 1) {
      const b = await botLogin(BASE, `${ACCOUNT_PREFIX}_r132q${i}`.toLowerCase(), `판봇${i}${short}`);
      guests.push(await connect(b.cookie));
    }
    const joinBots = async (code) => {
      for (const s of guests) {
        s.emit('room.join', { roomId: code });
        await sleep(500);
      }
    };
    const leaveBots = async () => {
      for (const s of guests) s.emit('room.leave', {});
      await sleep(600);
    };
    /** H 가 방을 만든다(화면에서) — 돌려줌: 방 코드 */
    const makeRoom = async (kind, title) => {
      // ★ R133 — 휴대폰 방 설정은 방식 · 대결이 "자세히" 창 안 → 방을 만들고 설정을 바꾸는 동안은 PC 크기
      await touchDevice(H, 1280, 720, false);
      await sleep(300);
      await goHome();
      const pc = await H.evaluate("document.documentElement.classList.contains('ui-pc')");
      if (!pc) await realClick(H, '[data-gb-together]');
      await H.waitFor("document.querySelector('[data-gb-make]') !== null", 5000);
      await H.evaluate("document.querySelector('[data-gb-make]').click()");
      await H.waitFor("document.querySelector('[data-gb-title]') !== null", 5000);
      await H.evaluate(`document.querySelector('[data-gb-create] [data-kind="${kind}"]')?.click()`);
      await sleep(200);
      await realType(H, '[data-gb-title]', title);
      await realClick(H, '.modal .gb-wide');
      await H.waitFor("location.pathname.startsWith('/r/') && document.querySelector('.stage') !== null", 10000);
      return H.evaluate("location.pathname.split('/')[2]");
    };
    const leaveH = async () => {
      await H.evaluate(`document.querySelector('.room-tools [aria-label="나가기"]')?.click()`);
      await sleep(400);
      await H.evaluate("[...document.querySelectorAll('.confirm-modal button')].find((b) => b.innerText.trim() === '나가기')?.click()");
      await H.waitFor("document.querySelector('[data-gb-home]') !== null", 8000);
      await sleep(400);
    };
    const fitNote = async () => `${await stateOf()} ${await H.evaluate("(() => { const r = document.querySelector('.room'); const a = document.activeElement; const ex = document.querySelector('.reveal-main .explain, .reveal-main [class*=expl]'); return `해설 ${(ex?.innerText ?? '').length}자 qs ${r?.dataset.qs} over ${r?.dataset.fitOver} sq ${r?.classList.contains('squeeze') ? 1 : 0}${r?.classList.contains('squeeze2') ? 2 : ''} focus ${a?.tagName ?? '-'}`; })()")}`;
    const qElapsed = () => H.evaluate("(document.querySelector('.q-timer, .timer, [data-q-left]')?.innerText ?? '').trim().slice(0, 6)");
    const answerNow = async () => {
      const text = await H.evaluate("document.querySelector('.q-text')?.dataset.text ?? ''");
      const ans = await withPg(async (c) => (await c.query(`SELECT qa.answer_text FROM question_answers qa JOIN questions q ON q.id = qa.question_id WHERE q.question_text = $1 ORDER BY qa.is_primary DESC, qa.id LIMIT 1`, [text])).rows[0]?.answer_text ?? '');
      const epoch = Number(await H.evaluate("document.querySelector('.room')?.dataset.epoch ?? 0"));
      if (ans) guests[0].emit('chat.send', { text: ans, epoch });
      return ans;
    };
    const toLobby = async () => {
      if ((await stateOf()) === 'LOBBY') return;
      await H.evaluate("[...document.querySelectorAll('button')].find((b) => b.innerText.trim() === '로비로')?.click()");
      await H.waitFor("document.querySelector('.room')?.dataset.state === 'LOBBY'", 8000);
      await sleep(500);
    };
    const setCount = async (n) => {
      await H.setInput('.settings .count-input:not(.mg-rounds-input)', String(n));
      await sleep(700);
    };
    const chatAll = async () => {
      for (const [i, s] of guests.entries()) s.emit('chat.send', { text: `판 중 채팅 ${i + 1} 길게 써 보는 말입니다`, epoch: null });
      await sleep(400);
    };

    if (want('quiz') || want('team') || want('result') || want('pause')) {
      const code = await makeRoom('quiz', '판 화면 검사 방');
      await joinBots(code);
      /** 한 판: 문제 셋 — 문제마다 힌트 둘이 다 열린 뒤(30초~) 크기를 나눠 · 첫 정답 공개(해설) 때 크기 11 · 끝나면 결과 */
      const quizGame = async (label, { team }) => {
        await touchDevice(H, 1280, 720, false);
        await sleep(300);
        await toLobby();
        await clickSetH('[data-team-solo]');
        if (team) {
          await clickSetH('[data-team-toggle]');
          await clickH('[data-team-auto]');
        }
        await setCount(3);
        await clickH('[data-start-btn]');
        const all = sizesOf();
        const parts = [all.slice(0, 4), all.slice(4, 8), all.slice(8)];
        const badQ = [];
        const badR = [];
        for (let qi = 0; qi < 3; qi += 1) {
          const ok = await H.waitFor("document.querySelector('.room')?.dataset.state === 'QUESTION_ACTIVE' && document.querySelector('.q-text') !== null", 25000);
          if (!ok) {
            badQ.push(`문제 ${qi + 1} 안 뜸(${await stateOf()})`);
            break;
          }
          await chatAll();
          await H.waitFor("document.querySelectorAll('.q-hints .q-hint:not(.none)').length >= 2", 33000);
          await sleep(600);
          if (parts[qi].length) badQ.push(...(await gate(H, `${label} · 문제(힌트 둘 열림)`, '.chat-foot', { sizes: parts[qi], note: async () => `${await stateOf()} ${await qElapsed()}`, shot: qi === 1 && !team ? 'quiz-q' : null })));
          await answerNow();
          const r = await H.waitFor("document.querySelector('.room')?.dataset.state === 'QUESTION_RESOLVED'", 12000);
          // ★ 해설 길이가 문제마다 달라 넘침도 문제마다 다르다 → 첫 문제는 크기 11 · 다음 문제들은 낮은 휴대폰(높이 700 이하)만 다시
          const lowMobile = all.filter((z) => !z.pc && z.h <= 700);
          if (r && (qi === 0 || lowMobile.length)) {
            await sleep(500);
            badR.push(...(await gate(H, `${label} · 정답 공개 + 해설`, '.chat-foot', { sizes: qi === 0 ? all : lowMobile, note: fitNote, shot: qi === 0 && !team ? 'quiz-reveal' : null })));
          }
        }
        rec(`${label} · 문제(힌트 둘 열림)`, badQ, all.length);
        rec(`${label} · 정답 공개 + 해설`, badR, all.length);
        const done = await H.waitFor("document.querySelector('.room')?.dataset.state === 'GAME_RESULT'", 45000);
        if (!done) record(`★★ R132 화면 — ${label} 결과 화면 안 뜸`, false, await stateOf());
        else {
          await sleep(800);
          rec(`${label} · 결과`, await gate(H, `${label} · 결과`, '.next-row button', { note: stateOf, shot: team ? 'result-team' : 'result', allowInner: [...ORIGINAL_SCROLL, 'ranking'] /* ★ 순위 목록 = R066 · R102 가 정한 안쪽 스크롤(PC 낮은 화면 3.5줄 · 채팅 6줄이 먼저) — 뜻에 맞는 스크롤 목록 */ }), all.length);
        }
      };
      if (want('quiz') || want('result')) await quizGame('퀴즈 판 · 방장 · 4명', { team: false });
      if (want('team')) await quizGame('퀴즈 판 · 팀전 · 4명', { team: true });
      await toLobby();
      await clickSetH('[data-team-solo]');
      // ── 일시정지(모두 끊김 → 방장이 돌아옴)
      if (want('pause')) {
        await setCount(2);
        await clickH('[data-start-btn]');
        await H.waitFor("document.querySelector('.room')?.dataset.state === 'QUESTION_ACTIVE'", 25000);
        for (const s of guests) s.disconnect();
        // ★ 모두 나감(봇 끊김 + 방장 탭이 다른 주소로) → 활성 0명 = 즉시 일시정지 → 방장이 방 주소로 돌아온다(CDP 오프라인은 열린 웹소켓을 안 끊었다 — 첫 실행 QUESTION_ACTIVE 그대로)
        const roomUrl = await H.evaluate('location.href');
        await H.goto('about:blank');
        await sleep(2500);
        await H.goto(roomUrl);
        await H.waitFor("document.querySelector('.room') !== null", 10000);
        const p = await H.waitFor("document.querySelector('.room')?.dataset.state === 'PAUSED'", 20000);
        if (!p) record('★★ R132 화면 — 방 일시정지 화면 열기', false, `상태 ${await stateOf()}`);
        else rec('방 일시정지(방장 · 재개 단추)', await gate(H, '방 일시정지(방장 · 재개 단추)', '.paused-actions button.primary', { note: stateOf, shot: 'paused' }), sizesOf().length);
        for (const s of guests) s.connect();
        await sleep(2000);
      }
      await leaveH();
      await leaveBots();
    }

    // ── 노래 판(퀴즈 방 · 방식 노래 · 4명) — 곡 문제 · 정답 공개(가수 · 표지 자리) — 노래가 숨겨진 사이트면 건너뜀(보고에 적힘)
    if (want('song')) {
      if ((site.hidden?.modes ?? []).includes('song')) record('★★ R132 화면 — 노래 판(이 사이트에서 숨김)', true, '건너뜀');
      else {
        const code = await makeRoom('quiz', '노래 판 검사 방');
        await joinBots(code);
        await clickSetH('[data-mode="song"]');
        await sleep(600);
        await clickH('[data-start-btn]');
        const ok = await H.waitFor("document.querySelector('.room')?.dataset.state === 'QUESTION_ACTIVE' && document.querySelector('.song-play') !== null", 25000);
        if (!ok) record('★★ R132 화면 — 노래 판 열기', false, `상태 ${await stateOf()} · ${await H.evaluate("(document.querySelector('.notice-line, .toast')?.innerText ?? '').slice(0, 60)")}`);
        else {
          await chatAll();
          await sleep(800);
          rec('노래 판 · 곡 문제', await gate(H, '노래 판 · 곡 문제', '.chat-foot', { note: fitNote, shot: 'song-q' }), sizesOf().length);
          const r = await H.waitFor("document.querySelector('.room')?.dataset.state === 'QUESTION_RESOLVED'", 60000);
          if (r) {
            await sleep(600);
            rec('노래 판 · 정답 공개', await gate(H, '노래 판 · 정답 공개', '.chat-foot', { note: fitNote, shot: 'song-reveal' }), sizesOf().length);
          } else record('★★ R132 화면 — 노래 판 정답 공개 열기', false, await stateOf());
        }
        await leaveH();
        await leaveBots();
      }
    }

    // ── 라이어 판(4명) · 캐치마인드 판(4명)
    const kindGame = async (kind, label, shot) => {
      const code = await makeRoom(kind, `${label} 검사`);
      await joinBots(code);
      await clickH('[data-start-btn]');
      const st = kind === 'liar' ? 'LIAR' : 'DRAW';
      const ok = await H.waitFor(`document.querySelector('.room')?.dataset.state === '${st}'`, 15000);
      if (!ok) record(`★★ R132 화면 — ${label} 열기`, false, await stateOf());
      else {
        await sleep(1500);
        await chatAll();
        const note = async () => `${await stateOf()} ${await H.evaluate("(() => { const c = document.querySelector('.liar-card, .draw-card'); return c ? (c.dataset.phase ?? c.className.split(' ').slice(0, 3).join('.')) : ''; })()")}`;
        rec(label, await gate(H, label, '.chat-foot', { note, shot }), sizesOf().length);
      }
      await leaveH();
      await leaveBots();
    };
    if (want('liar')) await kindGame('liar', '라이어 판 · 4명', 'liar');
    if (want('draw')) await kindGame('draw', '캐치마인드 판 · 4명', 'draw');

    // ── 미니게임 판(연습) — 방장 봇 M 이 방을 만들고 연습을 연다 · H 는 손님(사람이 보는 화면과 같다)
    if (want('minigame')) {
      const sharedMod = await import('../shared/dist/index.js');
      const keys = sharedMod.MINIGAMES.map((m) => m.key).filter((k) => sharedMod.minigameSelectable(k) && !(site.hidden?.minigames ?? []).includes(k));
      const M = guests[0];
      const room = await new Promise((r, j) => {
        M.once('room.state', (st) => r(st.room));
        M.emit('room.create', { title: '미니게임 검사 방', kind: 'quiz', maxPlayers: 8 });
        setTimeout(() => j(new Error('미니게임 방 8초')), 8000);
      });
      guests[1].emit('room.join', { roomId: room.code });
      await sleep(500);
      await H.goto(`${BASE}/r/${room.code}`);
      await H.waitFor("document.querySelector('.stage') !== null", 10000);
      await sleep(800);
      for (const key of keys) {
        M.emit('minigame.practice', { key });
        const on = await H.waitFor("document.querySelector('.mg-card') !== null", 6000);
        if (!on) {
          record(`★★ R132 화면 — 미니게임 ${key} 연습 열기`, false, '안 뜸');
          continue;
        }
        await H.waitFor("document.querySelector('.mg-card')?.dataset.phase === 'play'", 9000);
        const name = sharedMod.minigameInfo(key).name;
        const lab = `미니게임 ${name}(${key})`;
        rec(lab, await gate(H, lab, null, { note: async () => await H.evaluate("document.querySelector('.mg-card')?.dataset.phase ?? '끝'") }), sizesOf().length);
        await H.waitFor("document.querySelector('.mg-card') === null", 90000);
        await sleep(600);
      }
      await leaveH();
    }
  }
  if (AUDIT && audit.length) {
    const { mkdirSync: mk, writeFileSync: wf } = await import('node:fs');
    const pth = await import('node:path');
    const d = pth.join(ctx.ROOT, 'tmp', 'r132');
    mk(d, { recursive: true });
    const t = ['| 화면 | 크기 | 가장 큰 덩어리(비율) | 위 막대 | 단추 높이 차 | 가운데 차 | 막대 글자 단추 | 제목 | 알약 3줄 이상 | 40px 아래 단추 |', '|---|---|---|---|---|---|---|---|---|---|'];
    for (const a of audit) t.push(`| ${a.label} | ${a.size} | ${a.big ? `${a.big.cls} ${a.big.ratio}%` : '-'} | ${a.bar?.cls ?? '-'} (${a.bar?.n ?? 0}) | ${a.bar?.hDiff ?? '-'} | ${a.bar?.cyDiff ?? '-'} | ${a.bar?.txt.join(',') || '-'} | ${a.bar ? `${a.bar.title} ${a.bar.cut}` : '-'} | ${a.groups.map((g) => `${g.label} ${g.rows}`).join(',') || '-'} | ${a.small} ${a.smallNames.join(',')} |`);
    const tg = process.env.R132_TAG ?? 'audit';
    wf(pth.join(d, `audit-${tg}.md`), t.join(String.fromCharCode(10)) + String.fromCharCode(10));
    console.log(`  ★ R133 C-1 표 → tmp/r132/audit-${tg}.md (${audit.length}줄)`);
  }
  for (const s of sockets) s.close();
  H.close();
}
