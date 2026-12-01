// =============================================================================
// ★★ R131 E-3 — R130 에서 기계로 재지 못한 창 아홉을 여는 길 → `--r130=clip` · `--r130=family`(+ 창 스크롤 크기 11)에 넣는다
//   사진 편집(.profile-editor) · 빠른 입장 옵션(.qj-modal) · 알림(.notices-pop) · 잠금 번호(.gb-lock)
//   모드 바꾸기(.gb-mode) · 참여자(.people-modal · 모바일만) · 사람 제보(.gb-report) · 문제 평가(.fb-modal) · 문제 제보(.qreport-modal)
//   준비: 이 쪽 계정(가입) · 방장 봇 H 의 잠긴 방(번호 0042) · 이 쪽이 연 공방 방 + 손님 봇 G · 그 방으로 끝난 판 하나(DB — 지난 판 문제)
//   서버 스위치: GONGBANG=1 SOLO=1 BELT=1 (R130 과 같다)
// =============================================================================
import path from 'node:path';

export const EXTRA_NAMES = ['사진 편집', '빠른 입장 옵션', '알림', '잠금 번호', '모드 바꾸기', '참여자', '사람 제보', '문제 평가', '문제 제보'];
/** 창 안에서 원래 스크롤인 칸(목록) — 창 스크롤 판정에서 뺀다 */
export const EXTRA_ORIGINAL_SCROLL = ['fb-list', 'notices-list', 'notice-list', 'people-list', 'dir-list', 'social-list'];

const ROOTS = {
  '사진 편집': '.profile-editor',
  '빠른 입장 옵션': '.qj-modal',
  알림: '.notices-pop',
  '잠금 번호': '.gb-lock',
  '모드 바꾸기': '.gb-mode',
  참여자: '.people-modal',
  '사람 제보': '.gb-report',
  '문제 평가': '.fb-modal',
  '문제 제보': '.qreport-modal',
};

async function botLogin(BASE, loginId, nickname) {
  let res = await fetch(`${BASE}/api/auth/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId, password: 'uic1234', nickname }) });
  if (res.status !== 200) res = await fetch(`${BASE}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId, password: 'uic1234' }) });
  const cookie = (res.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).find((c) => /^qw_session[^=]*=/.test(c)) ?? '';
  const me = await (await fetch(`${BASE}/api/auth/me`, { headers: { cookie } })).json().catch(() => ({}));
  return { cookie, id: me?.account?.accountId ?? null };
}

/** 준비 한 벌 — 돌려줌: { P, lockedCode, roomCode, gId, close() } */
export async function setupExtra(ctx, tagSuffix) {
  const { browser, BASE, sleep, signUp, newPage, touchDevice, withPg, ACCOUNT_PREFIX, realClick } = ctx;
  const { io: ioc } = await import('socket.io-client');
  const short = String(ACCOUNT_PREFIX).slice(-4);
  const connect = async (cookie) => {
    const s = ioc(BASE, { transports: ['websocket'], extraHeaders: { cookie }, reconnection: false });
    await new Promise((r, j) => {
      s.once('connect', r);
      setTimeout(() => j(new Error('봇 연결 8초')), 8000);
    });
    await sleep(1000); // 멈춘 혼자 하기 판 찾기(busy) 동안 기다린다(R130 clip 과 같은 까닭)
    return s;
  };
  // 방장 봇 H — 잠긴 방(번호 0042)
  const H = await botLogin(BASE, `${ACCOUNT_PREFIX}_r131h${tagSuffix}`.toLowerCase(), `잠금방${short}${tagSuffix}`);
  const hs = await connect(H.cookie);
  const locked = await new Promise((r, j) => {
    hs.once('room.state', (st) => r(st.room));
    hs.once('error', (e) => j(new Error(`잠긴 방 만들기: ${JSON.stringify(e)}`)));
    hs.emit('room.create', { title: '잠긴 검사 방', kind: 'quiz', maxPlayers: 8, password: '0042' });
    setTimeout(() => j(new Error('잠긴 방 8초')), 8000);
  });
  // 첫 화면 쪽(방 밖) — 사진 편집 · 빠른 입장 옵션 · 잠금 번호(방에 있으면 첫 화면이 방으로 돌아간다 → 따로 한 장)
  const PH = await newPage(browser, `r131h${tagSuffix}`, true);
  await touchDevice(PH, 1280, 720, false);
  await signUp(PH, `r131o${tagSuffix}`, `첫화면${short}${tagSuffix}`);
  await PH.waitFor("document.querySelector('[data-gb-home]') !== null", 8000);
  // 방 쪽 — 가입 · 공방 방 만들기(화면에서 · 이 쪽이 방장)
  const P = await newPage(browser, `r131w${tagSuffix}`, true);
  await touchDevice(P, 1280, 720, false);
  await signUp(P, `r131w${tagSuffix}`, `창검사${short}${tagSuffix}`);
  await P.waitFor("document.querySelector('[data-gb-home]') !== null", 8000);
  await sleep(500);
  await realClick(P, '.gb-make');
  await P.waitFor("document.querySelector('[data-gb-title]') !== null", 5000);
  await ctx.realType(P, '[data-gb-title]', '창 검사 방');
  await realClick(P, '.modal .gb-wide');
  await P.waitFor("location.pathname.startsWith('/r/') && document.querySelector('.stage') !== null", 10000);
  const roomCode = await P.evaluate("location.pathname.split('/')[2]");
  // 손님 봇 G — 그 방에
  const G = await botLogin(BASE, `${ACCOUNT_PREFIX}_r131g${tagSuffix}`.toLowerCase(), `손님${short}${tagSuffix}`);
  const gs = await connect(G.cookie);
  gs.emit('room.join', { roomId: roomCode });
  await sleep(1200);
  // 끝난 판 하나(지난 판 문제 · 문제 평가 · 문제 제보) — 이 방 · 이 쪽 계정 · 정답 공개한 문제 셋
  await withPg(async (c) => {
    const me = (await c.query(`SELECT id FROM accounts WHERE login_id = $1`, [`${ACCOUNT_PREFIX}_r131w${tagSuffix}`.toLowerCase()])).rows[0]?.id;
    const room = me ? (await c.query(`SELECT id FROM rooms WHERE created_by = $1 ORDER BY created_at DESC LIMIT 1`, [me])).rows[0]?.id : null;
    if (process.env.R131_PROBE) console.log(`  [R131 준비] 계정 ${me ?? '없음'} · 방 ${room ?? '없음'} · 방 코드 ${roomCode} · 손님 ${G.id}`);
    if (!me || !room) throw new Error(`준비 — 계정 ${me} · 방 ${room}`);
    const g = (
      await c.query(
        `INSERT INTO games (room_id, started_at, ended_at, end_reason, setting_question_count, setting_start_mode, planned_question_count, ended_question_count)
         VALUES ($1, now() - interval '10 minutes', now() - interval '5 minutes', 'completed', 10, 'instant', 3, 3) RETURNING id`,
        [room],
      )
    ).rows[0].id;
    await c.query(`INSERT INTO game_players (game_id, account_id, color_index, final_score, final_rank) VALUES ($1, $2, 0, 2, 1)`, [g, me]);
    const qs = (await c.query(`SELECT id FROM questions WHERE is_active ORDER BY id LIMIT 3`)).rows;
    for (const [i, q] of qs.entries()) {
      await c.query(
        `INSERT INTO game_questions (game_id, question_index, question_id, epoch, started_at, resolved_at, resolution) VALUES ($1, $2, $3, 1, now() - interval '9 minutes', now() - interval '8 minutes', 'timeout')`,
        [g, i + 1, q.id],
      );
    }
  });
  return {
    P,
    PH,
    lockedCode: locked.code,
    roomCode,
    gId: G.id,
    close: () => {
      hs.close();
      gs.close();
      P.close();
      PH.close();
    },
  };
}

/**
 * 지금 화면 크기 · 모드에서 창 아홉을 하나씩 열고 cb(name, root) 를 부른 뒤 닫는다.
 * @param {{ touch: boolean, only?: string[] }} o  · 돌려줌: 연 창 이름들(열지 못한 것은 record FAIL)
 */
export async function eachExtraWindow(ctx, st, o, cb) {
  const { BASE, ROOT, sleep, realClick, record, setTheme } = ctx;
  const HOME_WINDOWS = new Set(['사진 편집', '빠른 입장 옵션', '잠금 번호']);
  let P = st.P;
  const has = (sel) => P.evaluate(`[...document.querySelectorAll(${JSON.stringify(sel)})].some((e) => e.getClientRects().length > 0)`);
  const press = async (key) => {
    await P.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode: key === 'Escape' ? 27 : 0 });
    await P.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: key === 'Escape' ? 27 : 0 });
    await sleep(200);
  };
  const anyOpen = () => P.evaluate("[...document.querySelectorAll('.modal, .sheet[data-sheet], .sheet-frame, .confirm-modal, .person-card, .notices-pop, .social-pop')].some((e) => e.getClientRects().length > 0)");
  const closeAll = async () => {
    for (let i = 0; i < 6 && (await anyOpen()); i += 1) await press('Escape');
  };
  const waitOpen = async (name, ms = 4000) => P.waitFor(`[...document.querySelectorAll(${JSON.stringify(ROOTS[name])})].some((e) => e.getClientRects().length > 0)`, ms);
  const home = async () => {
    await P.goto(`${BASE}/`);
    await P.waitFor("document.querySelector('[data-gb-home]') !== null", 8000);
    await setTheme(P, o.theme ?? 'pastel');
    await sleep(400);
  };
  const toList = async () => {
    if (!(await has('[data-dir-list]')) && (await has('[data-gb-together]'))) {
      await realClick(P, '[data-gb-together]');
      await sleep(600);
    }
  };
  const room = async () => {
    await P.goto(`${BASE}/r/${st.roomCode}`);
    await P.waitFor("document.querySelector('.stage') !== null", 10000);
    await setTheme(P, o.theme ?? 'pastel');
    await sleep(700);
  };
  const OPEN = {
    '사진 편집': async () => {
      await home();
      await realClick(P, '#gb-menu-btn');
      await sleep(300);
      await realClick(P, '[data-menu="profile"]');
      await sleep(500);
      await P.send('DOM.enable');
      const doc = await P.send('DOM.getDocument', { depth: 0 });
      const q = await P.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: '#avatar-file' });
      if (!q?.nodeId) return false;
      await P.send('DOM.setFileInputFiles', { nodeId: q.nodeId, files: [path.join(ROOT, 'client', 'public', 'icon-192.png')] });
      return waitOpen('사진 편집');
    },
    '빠른 입장 옵션': async () => {
      await home();
      await toList();
      if (!(await has('[data-quick-opts]'))) return false;
      await realClick(P, '[data-quick-opts]');
      return waitOpen('빠른 입장 옵션');
    },
    // ★ 알림(.notices-pop)은 R044 A-3(D-214)에서 화면에서 뺐다(Lobby.tsx 의 BellButton 이 주석) — 사람이 열 길이 없다 → 재지 않는다(보고에 적음)
    알림: async () => null,
    '잠금 번호': async () => {
      await home();
      await toList();
      const sel = `.dir-row[data-room-code="${st.lockedCode}"]`;
      if (!(await P.waitFor(`document.querySelector(${JSON.stringify(sel)}) !== null`, 5000))) return false;
      await realClick(P, sel);
      return waitOpen('잠금 번호');
    },
    // ★★★ R135 D-3 · G — 방 종류 바꾸기는 방 관리(휴대폰 ☰ · PC ⚙ 탭)의 "방 종류 ›"
    '모드 바꾸기': async () => {
      await room();
      if (o.touch) {
        await realClick(P, '#menu-btn');
        await sleep(400);
      } else {
        await realClick(P, '[data-gear-btn]');
        await sleep(400);
        if (await has('[data-gear-tab="manage"]')) await realClick(P, '[data-gear-tab="manage"]');
        await sleep(300);
      }
      if (!(await has('[data-manage="kind"]'))) return false;
      await realClick(P, '[data-manage="kind"]');
      return waitOpen('모드 바꾸기');
    },
    참여자: async () => {
      if (!o.touch) return null; // PC 는 참여자 창이 없다(양옆 칸이 늘 보인다)
      await room();
      if (!(await has('#people-btn'))) return false;
      await realClick(P, '#people-btn');
      return waitOpen('참여자');
    },
    '사람 제보': async () => {
      await room();
      const av = `[data-person="${st.gId}"]`;
      if (!(await has(av)) && (await has('#people-btn'))) {
        await realClick(P, '#people-btn');
        await sleep(500);
      }
      if (!(await has(av))) return false;
      await realClick(P, av);
      await sleep(500);
      if (!(await has('.person-card [data-act="report"]'))) return false;
      await realClick(P, '.person-card [data-act="report"]');
      return waitOpen('사람 제보');
    },
    '문제 평가': async () => {
      await room();
      if (!(await P.waitFor("document.querySelector('#feedback-last-btn') !== null", 5000))) return false;
      // ★ R133 A-1 — 휴대폰은 위 막대에 없다(☰ 메뉴 "지난 판 문제" 줄) · PC 는 막대 단추
      if (await P.evaluate("document.querySelector('#feedback-last-btn').getClientRects().length > 0")) await realClick(P, '#feedback-last-btn');
      else {
        await realClick(P, '#menu-btn');
        if (!(await P.waitFor("document.querySelector('[data-menu=\"last-game\"]') !== null", 3000))) return false;
        await realClick(P, '[data-menu="last-game"]');
      }
      if (!(await waitOpen('문제 평가'))) return false;
      await P.waitFor("document.querySelector('.fb-modal .fb-list[data-loaded]') !== null", 5000);
      return true;
    },
    '문제 제보': async () => {
      if (!(await OPEN['문제 평가']())) return false;
      const sel = '.fb-modal [data-qreport]';
      if (!(await has(sel))) {
        // 줄을 펼쳐야 단추가 보이는 꼴이면 첫 줄을 연다
        await realClick(P, '.fb-modal .fb-q').catch(() => undefined);
        await sleep(300);
      }
      if (!(await has(sel))) return false;
      await realClick(P, sel);
      return waitOpen('문제 제보');
    },
  };
  const opened = [];
  for (const name of EXTRA_NAMES) {
    if (o.only && !o.only.includes(name)) continue;
    P = HOME_WINDOWS.has(name) ? st.PH : st.P;
    await closeAll();
    let ok;
    try {
      ok = await OPEN[name]();
    } catch (e) {
      ok = false;
      console.log(`  [R131 창 열기] ${name}: ${e.message}`);
    }
    if (ok === null) continue;
    if (!ok && process.env.R131_PROBE) {
      console.log(`  [R131 탐색] ${name}: ${await P.evaluate("location.pathname + ' | ' + [...document.querySelectorAll('button, [data-person]')].filter((b) => b.getClientRects().length).map((b) => b.id || b.dataset.person || b.className).slice(0, 40).join(', ')")}`);
    }
    if (!ok) {
      record(`★★ R131 E-3 창 열기 — ${name} (${o.label})`, false, `${ROOTS[name]} 가 안 열렸다`);
      continue;
    }
    await sleep(350);
    await cb(name, ROOTS[name], P);
    opened.push(name);
    await closeAll();
  }
  return opened;
}

/** --r130=clip 끝에 — 창 아홉의 잘림(PC 1280 · 모바일 390) */
export async function extraClip(ctx, { clipWindow, rows, STATES }) {
  const { record, sleep, touchDevice } = ctx;
  const st = await setupExtra(ctx, 'c');
  try {
    for (const cf of [
      { n: 'PC 1280', w: 1280, h: 720, touch: false },
      { n: '모바일 390', w: 390, h: 844, touch: true },
    ]) {
      for (const pg of [st.P, st.PH]) await touchDevice(pg, cf.w, cf.h, cf.touch);
      await eachExtraWindow(ctx, st, { touch: cf.touch, label: cf.n }, async (name, root, page) => {
        const { n, bad } = await clipWindow(page, { root, label: `${name} ${cf.n}`, sleep, rows });
        record(`★★ R130 잘림 — ${name} ${cf.n} (요소 ${n} × 상태 ${STATES.length})`, n > 0 && bad.length === 0, n === 0 ? '요소 0' : bad.join(' / '));
      });
    }
  } finally {
    st.close();
  }
}

/** --r130=family 끝에 — 창 아홉의 패밀리룩(PC · 모바일) + 창 스크롤(크기 11) */
export async function extraFamily(ctx, { sigOf, compareFamily, data, fails }) {
  const { record, touchDevice, snap, ROOT } = ctx;
  const st = await setupExtra(ctx, 'f');
  const shots = !process.env.R130_NO_SHOTS;
  try {
    for (const sz of [
      { n: 'pc', w: 1280, h: 720, touch: false },
      { n: 'm390', w: 390, h: 844, touch: true },
    ]) {
      for (const pg of [st.P, st.PH]) await touchDevice(pg, sz.w, sz.h, sz.touch);
      await eachExtraWindow(ctx, st, { touch: sz.touch, label: sz.n }, async (name, root, page) => {
        const sig = await sigOf(page, root);
        const where = `${name} ${sz.n}`;
        data[where] = sig;
        const bad = compareFamily(sig, where);
        record(`★★ R130 패밀리룩 — ${where} (요소 ${sig.length})`, sig.length > 0 && bad.length === 0, sig.length === 0 ? '요소 0' : bad.slice(0, 12).join(' / '));
        if (bad.length) fails.push(where);
        if (shots) await snap(page, `r131-fam-${name.replace(/\s/g, '')}-${sz.n}`);
      });
    }
    if (process.env.R130_WIN_SCROLL === '0') return;
    // 창 스크롤 — 창마다 × 크기 11: 페이지 스크롤 0 · 창 안 스크롤 0(원래 스크롤 칸 빼고) · 가로 넘침 0
    const { GATE_SIZES, measure } = await import('./ui-check-r130.mjs');
    const sizesW = process.env.R130_SIZES ? GATE_SIZES.filter((z) => process.env.R130_SIZES.split(',').includes(z.n)) : GATE_SIZES;
    const winRows = [];
    const badW = {};
    const HOME_WINDOWS = new Set(['사진 편집', '빠른 입장 옵션', '잠금 번호']);
    for (const z of sizesW) {
      for (const pg of [st.P, st.PH]) await touchDevice(pg, z.w, z.h, !z.pc);
      // 밑바탕(창 없음) — 첫 화면 · 방 대기. 창은 "밑바탕보다 길게 만들지 않는가"로 잰다(밑바탕 자체의 스크롤은 따로 적는다)
      const base = {};
      for (const [k, pg, url, ready] of [
        ['home', st.PH, `${ctx.BASE}/`, "document.querySelector('[data-gb-home]') !== null"],
        ['room', st.P, `${ctx.BASE}/r/${st.roomCode}`, "document.querySelector('.stage') !== null"],
      ]) {
        await pg.goto(url);
        await pg.waitFor(ready, 10000);
        await ctx.setTheme(pg, 'pastel');
        await ctx.sleep(600);
        const mm = await measure(pg, null);
        base[k] = mm;
        const nm = k === 'home' ? '(밑바탕) 첫 화면' : '(밑바탕) 방 대기 · 방장 · 공방 퀴즈';
        const ok = mm.sh <= mm.ih + 1 && mm.sw <= mm.iw + 1;
        winRows.push({ name: nm, size: `${z.w}×${z.h}`, sh: mm.sh, ih: mm.ih, inner: mm.inner.join(' ; '), ok });
        if (!ok) (badW[nm] ??= []).push(`${z.w}×${z.h}: sh ${mm.sh}/ih ${mm.ih}`);
        if (!ok && !process.env.R130_NO_SHOTS) await ctx.snap(pg, `r131-base-${k}-${z.n}`);
        if (!ok && process.env.R131_PROBE) console.log(`  [R131 밑바탕 ${k} ${z.n}] ` + (await pg.evaluate(`JSON.stringify([...document.querySelectorAll('.stage > *, .stage > * > *')].filter((e) => e.getClientRects().length).map((e) => (typeof e.className === 'string' ? e.className.split(/\s+/).slice(0, 2).join('.') : e.tagName) + ':' + Math.round(e.getBoundingClientRect().top) + '-' + Math.round(e.getBoundingClientRect().bottom)).slice(0, 30))`)));
      }
      await eachExtraWindow(ctx, st, { touch: !z.pc, label: `${z.w}×${z.h}` }, async (name, _root, page) => {
        const mm = await measure(page, null);
        const inner = mm.inner.filter((x) => !EXTRA_ORIGINAL_SCROLL.some((a) => x.includes(a)));
        const b0 = base[HOME_WINDOWS.has(name) ? 'home' : 'room'];
        const ok = mm.sh <= Math.max(mm.ih, b0.sh) + 1 && inner.length === 0 && mm.sw <= mm.iw + 1;
        winRows.push({ name, size: `${z.w}×${z.h}`, sh: mm.sh, ih: mm.ih, inner: mm.inner.join(' ; '), ok });
        if (!ok) (badW[name] ??= []).push(`${z.w}×${z.h}: sh ${mm.sh}/ih ${mm.ih} · 안쪽 ${inner.join(',') || '-'}${mm.sw > mm.iw + 1 ? ` · 가로 ${mm.sw}/${mm.iw}` : ''}`);
      });
    }
    for (const nm of ['(밑바탕) 첫 화면', '(밑바탕) 방 대기 · 방장 · 공방 퀴즈', ...EXTRA_NAMES]) {
      const n = winRows.filter((r) => r.name === nm).length;
      if (n) record(`★★ R130 창 스크롤 — ${nm} (크기 ${n})`, !badW[nm], (badW[nm] ?? []).join(' / '));
    }
    const { writeFileSync, mkdirSync } = await import('node:fs');
    mkdirSync(path.join(ROOT, 'tmp', 'r130'), { recursive: true });
    const tag = process.env.R130_TAG ?? 'family';
    writeFileSync(
      path.join(ROOT, 'tmp', 'r130', `win-scroll-r131-${tag}.md`),
      ['| 창 | 크기 | 문서 높이 | 화면 높이 | 안쪽 스크롤 | 판정 |', '|---|---|---|---|---|---|', ...winRows.map((r) => `| ${r.name} | ${r.size} | ${r.sh} | ${r.ih} | ${r.inner || '-'} | ${r.ok ? 'OK' : 'FAIL'} |`)].join('\n') + '\n',
    );
    console.log(`  ★ R131 창 스크롤 표 → tmp/r130/win-scroll-r131-${tag}.md (${winRows.length}줄)`);
  } finally {
    st.close();
  }
}
