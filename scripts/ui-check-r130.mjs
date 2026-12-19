// =============================================================================
// ★★ R130 — `node scripts/ui-check.mjs --r130[=scroll|clip|family]` · SHOT_DIR=r130
//   서버 스위치: GONGBANG=1 SOLO=1 BELT=1 SOLO_TEST_TIME_MS=20000
//   scroll — 혼자 하기 시작 화면 스크롤 게이트(상태 넷 × 크기 11 × 테마 둘) + 판 중 · 멈춘 화면 · 끝 화면 재기(A-4)
//   clip   — 메뉴 창 · 세부 창의 첫 · 끝 요소를 hover · focus 시킨 채 테두리 · 초점 고리가 창 안에 다 들어오나
//   family — 창마다 대표 요소의 계산된 꼴이 정본(메인 화면 + 게임 진행 중 화면)과 같은가
//
//   ★ scrollGate(page, opts) 는 앞으로 혼자 하기 화면(또는 어느 화면이든)을 바꾸는 라운드가 그대로 부른다:
//     const { scrollGate, GATE_SIZES } = await import('./ui-check-r130.mjs');
//     await scrollGate(page, { label, primary: '[data-solo-start]', record, touchDevice, open: async () => {...}, setTheme })
// =============================================================================

/** docs/16 5-1 의 크기(낮은 화면 포함) — R130 A-2 */
export const GATE_SIZES = [
  { w: 1280, h: 720, n: 'pc', pc: true },
  { w: 1536, h: 730, n: 'lap2', pc: true },
  { w: 1536, h: 864, n: 'lap', pc: true },
  { w: 1920, h: 1080, n: 'fhd', pc: true },
  { w: 1280, h: 600, n: 'pc600', pc: true },
  { w: 1366, h: 620, n: 'pc620', pc: true },
  // ★★★ R161 5-1(찬종 12-20 QHD "모든 해상도/배율에 대해서 테스트 진행한거 아니었어?") — 넓은 모니터: QHD 150% · 125% · 100% · 4K 100%(4K 150% = QHD · 200% = FHD)
  { w: 1707, h: 960, n: 'q150', pc: true },
  { w: 2048, h: 1152, n: 'q125', pc: true },
  { w: 2560, h: 1440, n: 'qhd', pc: true },
  { w: 3840, h: 2160, n: 'uhd', pc: true },
  { w: 360, h: 640, n: 'm360g', pc: false }, // ★ R135 — 찬종의 휴대폰(갤럭시 S25 · 삼성 인터넷 · 주소창 아래)
  { w: 360, h: 600, n: 'm360s', pc: false },
  { w: 360, h: 740, n: 'm360', pc: false },
  { w: 390, h: 660, n: 'm390s', pc: false },
  { w: 390, h: 844, n: 'm390', pc: false },
  { w: 430, h: 932, n: 'm430', pc: false },
];

/** 한 화면 재기 — 페이지 스크롤 · 주 단추 아래 끝(잘라 내는 조상까지) · 안쪽에서 실제로 넘치는 스크롤 칸 */
export const MEASURE_JS = (primary) => `JSON.stringify((() => {
  const se = document.scrollingElement || document.documentElement;
  const ih = window.innerHeight;
  const out = { sh: se.scrollHeight, ih, sw: se.scrollWidth, iw: window.innerWidth, primary: null, clippedBy: null, inner: [] };
  // 주 단추 = 고른 것 가운데 아래 끝이 가장 낮은 것(쉼표로 여럿 — 보이는 것만)
  const btn = ${primary ? `[...document.querySelectorAll(${JSON.stringify(primary)})].filter((b) => b.getClientRects().length > 0).sort((a, b) => b.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom)[0] ?? null` : 'null'};
  if (btn) {
    const r = btn.getBoundingClientRect();
    out.primary = Math.round(r.bottom * 10) / 10;
    // 잘라 내는 조상(overflow hidden/auto/clip) 아래 끝보다 단추가 밑이면 = 안 보인다
    for (let e = btn.parentElement; e && e !== document.body; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (/(hidden|auto|scroll|clip)/.test(cs.overflowY)) {
        const pr = e.getBoundingClientRect();
        if (r.bottom > pr.bottom + 1) { out.clippedBy = (e.className || e.tagName) + ' ' + Math.round(r.bottom - pr.bottom) + 'px'; break; }
      }
    }
  }
  out.cut = [];
  for (const el of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(el);
    // 말줄임(…)으로 글이 잘린 칸 — 한 줄로 줄인 칸이 실제로 다 보이나
    // (일부러 "…" 하는 곳은 뺀다: 모바일 문제 머리 줄의 분류 딱지 — R068 규칙)
    if (cs.textOverflow === 'ellipsis' && !el.closest('.q-head') && el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0) out.cut.push((typeof el.className === 'string' ? el.className.split(/\s+/).slice(0, 2).join('.') : el.tagName) + ' ' + JSON.stringify((el.innerText || '').slice(0, 30)) + ' +' + (el.scrollWidth - el.clientWidth) + 'px');
    if (!/(auto|scroll)/.test(cs.overflowY)) continue;
    if (el.scrollHeight > el.clientHeight + 1 && el.clientHeight > 0) {
      out.inner.push((typeof el.className === 'string' ? el.className.split(/\\s+/).slice(0, 3).join('.') : el.tagName) + ' +' + (el.scrollHeight - el.clientHeight));
    }
  }
  return out;
})())`;

/** 자리를 무엇이 먹나 — 주 단추의 조상 줄(높이 · 위 · 안쪽 여백 · gap)과 그 화면 칸의 자식 높이 */
export const PROBE_JS = (primary) => `(() => {
  const btn = document.querySelector(${JSON.stringify(primary || 'body')});
  if (!btn) return '    (단추 없음)';
  const lines = [];
  const nm = (e) => e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\\s+/).slice(0, 4).join('.') : '');
  for (let e = btn.parentElement; e && e !== document.documentElement; e = e.parentElement) {
    const cs = getComputedStyle(e); const r = e.getBoundingClientRect();
    lines.push('    ' + nm(e) + ' top ' + Math.round(r.top) + ' h ' + Math.round(r.height) + ' pad ' + cs.paddingTop + '/' + cs.paddingBottom + ' gap ' + cs.rowGap + ' minH ' + cs.minHeight + ' ovf ' + cs.overflowY);
  }
  const box = btn.parentElement;
  lines.push('    children: ' + [...box.children].map((c) => nm(c).slice(0, 40) + '=' + Math.round(c.getBoundingClientRect().height)).join(' | '));
  for (const c of box.querySelectorAll(':scope > .card')) lines.push('      ' + nm(c).slice(0, 40) + ' pad ' + getComputedStyle(c).paddingTop + ' : ' + [...c.children].map((x) => Math.round(x.getBoundingClientRect().height)).join(','));
  return lines.join('\\n');
})()`;

export async function measure(page, primary) {
  const m = JSON.parse(await page.evaluate(MEASURE_JS(primary)));
  // ★★★ R135 M — R135_M=1 이면 "보기에 맞는가"(찌그러짐 · 한 줄 단추 · 간격 · 고아 줄 · 창 자리/움직임 · 누르는 넓이 …)를 같이 잰다
  if (process.env.R135_M === '1') {
    const { m135 } = await import('./ui-check-r135.mjs');
    m.m135 = (await m135(page)).all;
  }
  return m;
}

/** 통과 조건: 페이지 스크롤 0(1px 여유) · 주 단추 아래 끝 ≤ 화면 높이 · 잘림 없음 · 안쪽 넘치는 스크롤 칸 0(allowInner 로 "원래 스크롤" 칸을 뺄 수 있다) */
export function gateOk(m, allowInner = []) {
  const inner = m.inner.filter((s) => !allowInner.some((a) => s.includes(a)));
  return m.sh <= m.ih + 1 && (m.primary === null || m.primary <= m.ih + 1) && !m.clippedBy && inner.length === 0 && m.sw <= m.iw + 1 && (m.cut ?? []).length === 0 && (m.m135 ?? []).length === 0;
}

/** 남는 px(음수 = 넘침) — 표에 쓰는 값: min(화면 높이 − 문서 높이, 화면 높이 − 주 단추 아래 끝) */
export function spare(m) {
  // 문서가 화면 높이보다 크면 넘친 만큼(음수) · 아니면 주 단추 아래 끝에서 화면 아래까지(바깥 틀이 min-height 100dvh 라 문서 높이는 늘 화면 높이와 같다)
  if (m.sh > m.ih + 1) return Math.round(m.ih - m.sh);
  return Math.round(m.primary === null ? m.ih - m.sh : m.ih - m.primary);
}

/**
 * ★ 스크롤 게이트 — 크기마다 open() 으로 화면을 다시 열고(상태를 만든 뒤) 테마마다 잰다.
 *   opts: { label, primary, record, touchDevice, setTheme, open(page, size), sizes?, themes?, allowInner?, rows? (표에 모을 배열) , sleep }
 */
export async function scrollGate(page, opts) {
  const envSizes = process.env.R130_SIZES ? GATE_SIZES.filter((z) => process.env.R130_SIZES.split(',').includes(z.n)) : null;
  const { label, primary, record, touchDevice, setTheme, open, sizes = envSizes ?? GATE_SIZES, themes = ['pastel', 'night'], allowInner = [], rows = null, sleep, gate = true } = opts;
  const bad = [];
  for (const sz of sizes) {
    await touchDevice(page, sz.w, sz.h, !sz.pc);
    await open(page, sz);
    for (const t of themes) {
      await setTheme(page, t);
      await sleep(150);
      const m = await measure(page, primary);
      const ok = gateOk(m, allowInner);
      if (process.env.R130_PROBE && t === themes[0]) console.log(`  · ${label} ${sz.w}×${sz.h}\n${await page.evaluate(PROBE_JS(primary))}`);
      if (rows) rows.push({ label, size: `${sz.w}×${sz.h}`, theme: t, sh: m.sh, ih: m.ih, primary: m.primary, spare: spare(m), clippedBy: m.clippedBy, inner: m.inner.join(' ; ') + ((m.cut ?? []).length ? ' 말줄임 ' + m.cut.join(',') : ''), ok });
      if (!ok) bad.push(`${sz.w}×${sz.h} ${t}: sh ${m.sh}/ih ${m.ih} · 단추 ${m.primary} · 잘림 ${m.clippedBy ?? '-'} · 안쪽 ${m.inner.join(',') || '-'}${(m.cut ?? []).length ? ' · 말줄임 ' + m.cut.join(',') : ''}${(m.m135 ?? []).length ? ' · M ' + m.m135.slice(0, 4).join(' | ') : ''}`);
    }
  }
  if (gate) record(`★★ R130 스크롤 게이트 — ${label} (크기 ${sizes.length} × 테마 ${themes.length})`, bad.length === 0, bad.join(' / '));
  return bad;
}

/** 표를 글로(보고서에 붙인다) */
export function rowsTable(rows) {
  const lines = ['| 화면 상태 | 크기 | 테마 | 문서 높이 | 화면 높이 | 주 단추 아래 끝 | 남는 px | 판정 |', '|---|---|---|---|---|---|---|---|'];
  for (const r of rows) lines.push(`| ${r.label} | ${r.size} | ${r.theme} | ${r.sh} | ${r.ih} | ${r.primary ?? '-'} | ${r.spare} | ${r.ok ? 'OK' : 'FAIL'}${r.clippedBy ? ' 잘림 ' + r.clippedBy : ''}${r.inner ? ' 안쪽 ' + r.inner : ''} |`);
  return lines.join('\n');
}

// ─────────────────────────────────────────────────────────────────────────────
export async function r130Flow(ctx, part = 'all') {
  const site = await (await fetch(`${ctx.BASE}/api/site`)).json();
  if (!site.gongbang || !site.solo || !site.belt) {
    ctx.record('★ R130 — 서버 스위치 GONGBANG=1 SOLO=1 BELT=1 로 돌려야 한다', false, JSON.stringify(site));
    return;
  }
  if (part === 'all' || part === 'scroll') await scrollPart(ctx);
  if (part === 'all' || part === 'clip') {
    const m = await import('./ui-check-r130-clip.mjs').catch(() => null);
    if (m) await m.clipPart(ctx);
  }
  if (part === 'all' || part === 'family') {
    const m = await import('./ui-check-r130-family.mjs').catch(() => null);
    if (m) await m.familyPart(ctx);
  }
}

async function scrollPart(ctx) {
  const { browser, BASE, sleep, snap, record, realClick, signUp, newPage, touchDevice, setTheme, withPg, ACCOUNT_PREFIX, ROOT } = ctx;
  const login = `${ACCOUNT_PREFIX}_r130s`;
  const setAcc = async (step, best, points = 200) =>
    withPg(async (c) => {
      const id = (await c.query(`SELECT id FROM accounts WHERE login_id = $1`, [login])).rows[0].id;
      await c.query(`UPDATE accounts SET belt_step = $2, solo_best = $3 WHERE id = $1`, [id, step, best]);
      const bal = Number(
        (
          await c.query(
            `SELECT (SELECT count(*) FROM answer_events WHERE account_id = $1 AND accepted)::int + (SELECT count(*) FROM answer_events WHERE account_id = $1 AND accepted AND video_id IS NOT NULL)::int +
                    (SELECT coalesce(sum(amount), 0) FROM minigame_rewards WHERE account_id = $1)::int + (SELECT coalesce(sum(amount), 0) FROM point_grants WHERE account_id = $1)::int -
                    (SELECT coalesce(sum(amount), 0) FROM point_spends WHERE account_id = $1)::int AS b`,
            [id],
          )
        ).rows[0].b,
      );
      if (points > bal) await c.query(`INSERT INTO point_grants (account_id, amount, reason, note, seen_at) VALUES ($1, $2, 'admin', 'ui r130', now())`, [id, points - bal]);
      if (points < bal) await c.query(`INSERT INTO point_spends (account_id, amount, reason, ref) VALUES ($1, $2, 'bot-adjust', 'ui r130')`, [id, bal - points]);
    });
  const S = await newPage(browser, 'r130-solo', true);
  await touchDevice(S, 1280, 720, false);
  await signUp(S, 'r130s', '스크롤봄');
  /** R130_EMULATE_R129_BEFORE=1 — R129 앞(69447817)의 시작 화면 = 지금 화면에서 왕도 줄만 뺀 것(R129 의 시작 화면 변경은 그 줄 하나 · git diff 로 확인) */
  const before = process.env.R130_EMULATE_R129_BEFORE === '1';
  const openStart = async (page) => {
    await page.goto(`${BASE}/`);
    await page.waitFor("document.querySelector('[data-gb-solo]') !== null", 10000);
    await sleep(400);
    await realClick(page, '[data-gb-solo]');
    await page.waitFor("document.querySelector('[data-solo-start]') !== null", 10000);
    await sleep(500);
    if (before) await page.evaluate("document.querySelector('[data-royal-row]')?.remove()");
  };
  const toggleRoyal = async (page, want) => {
    const cur = await page.evaluate("document.querySelector('[data-royal-toggle]')?.dataset.royalToggle ?? null");
    if ((cur === 'on') !== want && (cur === 'on' || cur === 'off')) {
      await realClick(page, '[data-royal-toggle]');
      await sleep(150);
    }
  };
  const pickAll = async (page) => {
    for (const k of ['hint', 'initial', 'skip']) {
      if (await page.evaluate(`document.querySelector('[data-item-plus="${k}"]') !== null && !document.querySelector('[data-item-plus="${k}"]').disabled && Number(document.querySelector('[data-item-count="${k}"]')?.innerText ?? 0) < 1`)) {
        await realClick(page, `[data-item-plus="${k}"]`);
        await sleep(80);
      }
    }
  };
  const rows = [];
  const states = [
    { label: '시작 · 띠 없음', step: null, best: 0, setup: async () => undefined },
    { label: '시작 · 화이트(잠김)', step: 0, best: 3, setup: async () => undefined },
    { label: '시작 · 블루 끔', step: 5, best: 15, setup: async (p) => toggleRoyal(p, false) },
    { label: '시작 · 블루 켬 + 아이템 3종(가장 긴)', step: 5, best: 15, setup: async (p) => { await toggleRoyal(p, true); await pickAll(p); } },
  ];
  const results = {};
  for (const [si, st] of states.entries()) {
    if (process.env.R130_STATES && !process.env.R130_STATES.split(',').includes(String(si))) continue;
    if (st.step === null) await withPg(async (c) => c.query(`UPDATE accounts SET belt_step = NULL, solo_best = 0 WHERE login_id = $1`, [login]));
    else await setAcc(st.step, st.best);
    const bad = await scrollGate(S, {
      label: st.label + (before ? ' (R129 앞)' : ''),
      primary: '[data-solo-start]',
      record,
      touchDevice,
      setTheme,
      sleep,
      rows,
      open: async (p) => { await openStart(p); await st.setup(p); },
    });
    results[st.label] = bad.length;
  }
  // 사진(docs/16 목록 크기로만 — B): 블루 켬(가장 긴) · 화이트 잠김 × 1280×720 · 1280×600 · 390×660 · 360×600
  if (!before && !process.env.R130_NO_SHOTS) {
    for (const st of [states[3], states[1]]) {
      await setAcc(st.step, st.best);
      for (const sz of [GATE_SIZES[0], GATE_SIZES[4], GATE_SIZES[8], GATE_SIZES[6]]) {
        await touchDevice(S, sz.w, sz.h, !sz.pc);
        await openStart(S);
        await st.setup(S);
        await setTheme(S, 'pastel');
        await sleep(200);
        await snap(S, `r130-start-${st.step === 0 ? 'white' : 'blue-on'}-${sz.w}x${sz.h}`);
      }
    }
  }
  if (!before && !process.env.R130_NO_PLAY) await playStates(ctx, S, { setAcc, openStart, toggleRoyal, rows });
  const { writeFileSync, mkdirSync } = await import('node:fs');
  const path = await import('node:path');
  const dir = path.join(ROOT, 'tmp', 'r130');
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, `scroll-start${before ? '-before' : ''}${process.env.R130_TAG ? '-' + process.env.R130_TAG : ''}.md`), rowsTable(rows) + '\n');
  writeFileSync(path.join(dir, `scroll-start${before ? '-before' : ''}${process.env.R130_TAG ? '-' + process.env.R130_TAG : ''}.json`), JSON.stringify(rows, null, 1));
  console.log(`  ★ 표 → tmp/r130/scroll-start${before ? '-before' : ''}.md`);
  S.close();
}

// ─────────────────────────────────────────────────────────────────────────────
// A-4 — 판 중(문제 · 해설 · 해설 + 영상 줄 + 일시정지 단추) · 멈춘 화면 · 끝 화면(틀린 문제 3 + 포인트 줄 + "n문제 건너뜀")
//   한 판 안에서 크기를 바꿔 가며 잰다(문제마다 크기 하나 — 문제 시간 20초 · 해설 4초 이상 안에서)
async function playStates(ctx, S, { setAcc, openStart, toggleRoyal, rows }) {
  const { sleep, record, touchDevice, setTheme, withPg, snap, realClick } = ctx;
  const sizes = process.env.R130_SIZES ? GATE_SIZES.filter((z) => process.env.R130_SIZES.split(',').includes(z.n)) : GATE_SIZES;
  const VNO = 9130;
  const YT = 'R130scrollA';
  await withPg(async (c) => {
    await c.query(`DELETE FROM videos WHERE id = $1`, [VNO]);
    await c.query(
      `INSERT INTO videos (id, series, series_no, title, youtube_url, youtube_id, publish_at, state)
       VALUES ($1, 'daily', 9130, '스크롤 재기 | 오늘의 상식 26.11.30', 'https://youtu.be/${YT}', '${YT}', now() - interval '1 day', 'uploaded')`,
      [VNO],
    );
    await c.query(
      `INSERT INTO video_questions (video_id, position, question_id, answer_text, t_question)
       SELECT $1, row_number() OVER (ORDER BY q.id), q.id, q.display_answer, (q.id % 400) + 0.5
         FROM questions q WHERE q.status = 'approved' AND q.is_active AND q.question_type = 'short_answer' AND q.id % 2 = 0
           AND q.id NOT IN (SELECT question_id FROM video_questions WHERE question_id IS NOT NULL)`,
      [VNO],
    );
  });
  const ansOf = async (text) =>
    withPg(async (c) => (await c.query(`SELECT qa.answer_text FROM question_answers qa JOIN questions q ON q.id = qa.question_id WHERE q.question_text = $1 ORDER BY qa.is_primary DESC, qa.id LIMIT 1`, [text])).rows[0]?.answer_text ?? '');
  const bad = {};
  const one = async (label, primary, sz, allowInner = []) => {
    for (const t of ['pastel', 'night']) {
      await setTheme(S, t);
      await sleep(120);
      const m = await measure(S, primary);
      const ok = gateOk(m, allowInner);
      rows.push({ label, size: `${sz.w}×${sz.h}`, theme: t, sh: m.sh, ih: m.ih, primary: m.primary, spare: spare(m), clippedBy: m.clippedBy, inner: m.inner.join(' ; ') + ((m.cut ?? []).length ? ' 말줄임 ' + m.cut.join(',') : ''), ok });
      if (!ok) (bad[label] ??= []).push(`${sz.w}×${sz.h} ${t}: sh ${m.sh}/ih ${m.ih} · 단추 ${m.primary} · 잘림 ${m.clippedBy ?? '-'} · 안쪽 ${m.inner.join(',') || '-'}`);
      if (process.env.R130_PROBE && t === 'pastel' && !ok) console.log(`  · ${label} ${sz.w}×${sz.h}\n${await S.evaluate(PROBE_JS(primary.split(',')[0]))}`);
    }
  };
  const resize = async (sz) => {
    await touchDevice(S, sz.w, sz.h, !sz.pc);
    await sleep(300);
  };
  await setAcc(5, 15);
  await resize(GATE_SIZES[0]);
  await openStart(S);
  await toggleRoyal(S, true);
  await realClick(S, '[data-solo-start]');
  let n = 0;
  let idx = 0;
  let pausedDone = false;
  const Q = '[data-solo-input]';
  const EXPL = '[data-solo-next-btn],[data-solo-pause],[data-solo-input]';
  for (let guard = 0; guard < 40 && (idx < sizes.length || !pausedDone); guard += 1) {
    await S.waitFor(`Number(document.querySelector('[data-solo-q]')?.dataset.soloQ ?? 0) > ${n} && document.querySelector('[data-solo-q]')?.dataset.soloPhase === 'question'`, 25000);
    n = Number(await S.evaluate("document.querySelector('[data-solo-q]').dataset.soloQ"));
    const sz = sizes[idx % sizes.length];
    await resize(sz);
    if (idx < sizes.length) await one('판 중 · 문제', Q, sz);
    const text = await S.evaluate("document.querySelector('[data-solo] .q-text')?.dataset.text ?? ''");
    await S.setInput(Q, await ansOf(text));
    await S.key('Enter');
    await S.waitFor("document.querySelector('[data-solo-reveal]') !== null", 6000);
    await S.waitFor("document.querySelector('[data-solo] .yt-line') !== null", 1200).catch(() => false);
    const yt = await S.evaluate("document.querySelector('[data-solo] .yt-line') !== null");
    if (idx < sizes.length) await one(yt ? '판 중 · 해설 + 영상 줄 + 일시정지' : '판 중 · 해설 + 일시정지', EXPL, sz);
    if (idx === 0 && !process.env.R130_NO_SHOTS) await snap(S, `r130-play-explain-${sz.w}x${sz.h}`);
    idx += 1;
    if (yt && !pausedDone && idx >= sizes.length) {
      // 멈춘 화면(해설 + 영상 줄) — 크기 전부
      await realClick(S, '[data-solo-pause]');
      await S.waitFor("document.querySelector('[data-solo-paused]') !== null", 4000);
      for (const z of sizes) {
        await resize(z);
        await one('멈춘 화면(해설 + 영상 줄)', '[data-solo-resume],[data-solo-paused-quit]', z);
      }
      if (!process.env.R130_NO_SHOTS) {
        await resize(GATE_SIZES[8]);
        await snap(S, 'r130-paused-390x660');
      }
      await realClick(S, '[data-solo-resume]');
      pausedDone = true;
    }
  }
  // 틀린 문제 3개 — 시간 끝 셋(목숨 0 → 끝 화면)
  await resize(GATE_SIZES[0]);
  for (let k = 0; k < 3; k += 1) {
    await S.waitFor(`Number(document.querySelector('[data-solo-q]')?.dataset.soloQ ?? 0) > ${n} && document.querySelector('[data-solo-q]')?.dataset.soloPhase === 'question'`, 30000).catch(() => false);
    n = Number(await S.evaluate("document.querySelector('[data-solo-q]')?.dataset.soloQ ?? 0"));
    await S.waitFor("document.querySelector('[data-solo-reveal]') !== null || document.querySelector('[data-solo=\"end\"]') !== null", 30000).catch(() => false);
  }
  await S.waitFor("document.querySelector('[data-solo=\"end\"]') !== null", 40000);
  await S.waitFor("document.querySelector('[data-solo-promo]') === null", 10000).catch(() => false);
  await sleep(500);
  const beltLines = [];
  for (const z of sizes) {
    await resize(z);
    // 틀린 문제 목록은 원래 스크롤 칸(R124 — 틀린 문제 전부 · 낮은 화면에서 목록 안만 스크롤) — 페이지 스크롤 · 단추는 그대로 게이트
    await one('끝 화면(틀린 문제 3 + 포인트 줄 + 건너뜀 줄)', '[data-solo-again],[data-solo-lobby]', z, ['solo-wrongs']);
    // ★ R131 E-2 — "+ 띠 nP" 덩어리가 한 줄인가(조각 상자들의 위 끝이 하나) · 360 폭에서 두 줄로 꺾였다(R130 사진 r130-end-360x600)
    // ★★★ R135 C — 포인트 줄은 "+nP" 칸(내역은 창) → 세 칸이 한 줄 · 띠 줄이 한 줄인가로 잰다
    const nb = await S.evaluate("(() => { const st = [...document.querySelectorAll('.solo-stats > .solo-stat')]; if (!st.length) return -1; const tops = new Set(st.map((e) => Math.round(e.getBoundingClientRect().top))).size; const strip = document.querySelector('.solo-strip'); const sl = strip ? new Set([...strip.children].map((c) => Math.round(c.getBoundingClientRect().top + c.getBoundingClientRect().height / 2) )).size : 1; return tops === 1 && sl <= 2 ? 1 : 2; })()");
    beltLines.push(`${z.w}×${z.h}:${nb}`);
  }
  const met = beltLines.filter((x) => !x.endsWith(':-1'));
  record(`★★ R131 E-2 → R135 C 끝 화면 세 칸 한 줄 · 띠 줄 한 줄(크기 ${met.length})`, met.length > 0 && met.every((x) => x.endsWith(':1')), beltLines.join(' '));
  if (!process.env.R130_NO_SHOTS) {
    for (const z of [GATE_SIZES[0], GATE_SIZES[4], GATE_SIZES[8], GATE_SIZES[6]]) {
      await resize(z);
      await setTheme(S, 'pastel');
      await snap(S, `r130-end-${z.w}x${z.h}`);
    }
  }
  for (const label of ['판 중 · 문제', '판 중 · 해설 + 일시정지', '판 중 · 해설 + 영상 줄 + 일시정지', '멈춘 화면(해설 + 영상 줄)', '끝 화면(틀린 문제 3 + 포인트 줄 + 건너뜀 줄)']) {
    const measured = rows.some((r) => r.label === label);
    record(`★★ R130 스크롤 게이트(A-4) — ${label}${measured ? '' : ' (이번 판에서 못 만남)'}`, measured && !bad[label], (bad[label] ?? []).join(' / '));
  }
  await withPg(async (c) => c.query(`DELETE FROM videos WHERE id = $1`, [VNO])).catch(() => undefined);
}
