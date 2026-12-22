// =============================================================================
// ★★★ R143 — 새 검사 모델(docs/30) 첫 판: 두 엔진 · 태블릿 · 가로 · 키보드 전이(`ui-check --r143=engines,kb,…` · R143_TAG=before|after)
//   표 tmp/r143/<tag>-<part>.md · 사진 docs/design/r143/<tag>/…
//   서버(ui-check.mjs 가 --r143 · --catalog 일 때 넣는다): GONGBANG · SOLO · BELT · DRAW_TURN_ORDER=join · MINIGAME_TEST_STEP · 단계 ×20 · LIAR_SCALE 20 · DRAW_REVEAL_MS 길게
//   엔진: R143_ENGINE=chromium|webkit|both(기본 both)
// =============================================================================
import { existsSync, mkdirSync, writeFileSync, appendFileSync } from 'node:fs';
import path from 'node:path';
import { ENVS, closeAll, kb, kbDown, kbUp, openPage, pairOf, resize, rotate, scene, sceneCheck, sceneLine, shot, signUpApi, writeTable } from './ui-check-pw.mjs';
import { sockBot } from './ui-check-r139.mjs';
import { presentAt, presentLine } from './ui-check-present.mjs';
import { ALIGN_JS } from './ui-check-align.mjs';
import { readFileSync } from 'node:fs';

/** ★★★ R146 D1 — 폴드 접기 ↔ 펼치기: 창 크기와 화면(screen) 크기가 같이 바뀐다(Playwright 맥락의 screen 은 고정이라 페이지 안에서 덮어쓴다 — 두 엔진 같은 길) */
async function foldTo(P, to) {
  const e = ENVS[to];
  await P.pw.evaluate(`(() => { for (const [k, v] of [['width', ${e.w}], ['height', ${e.h}], ['availWidth', ${e.w}], ['availHeight', ${e.h}]]) Object.defineProperty(window.screen, k, { configurable: true, get: () => v }); })()`);
  await P.pw.setViewportSize({ width: e.w, height: e.h });
  P.envName = to;
  P.env = e;
  await new Promise((r) => setTimeout(r, 900));
}

export const TAG = () => process.env.R143_TAG ?? 'after';
const stamp = () => Date.now().toString(36).slice(-3);
export const engines = () => {
  const e = process.env.R143_ENGINE ?? 'both';
  return e === 'both' ? ['chromium', 'webkit'] : e.split(',');
};
const tdir = (ROOT) => path.join(ROOT, 'tmp', 'r143');
const sdir = (ROOT) => path.join(ROOT, 'docs', 'design', 'r143', TAG());

// ─────────────────────────────────────────────────────────────────────────────
// 방 차리기 — 봇 방장 M + 봇 + 사람 P(지정 엔진 · 환경)
// ─────────────────────────────────────────────────────────────────────────────
let rigN = 0;
export async function rig(ctx, { kind = 'quiz', n = 4, engine, env, tag = 'x', chat = 6, nicks = null, pNick = null }) {
  const { BASE, sleep, ACCOUNT_PREFIX } = ctx;
  rigN += 1;
  const st = stamp() + (rigN % 36).toString(36);
  const M = await sockBot(ctx, `${tag}m${st}`, nicks?.[0] ?? `방${tag}${st}`.slice(0, 10));
  const room = await new Promise((r) => { M.once('room.state', (s) => r(s.room)); M.emit('room.create', { title: `R143 ${tag}`, kind, maxPlayers: 10 }); });
  const bots = [M];
  for (let i = 0; i < n - 2; i += 1) {
    const b = await sockBot(ctx, `${tag}b${i}${st}`, nicks?.[i + 1] ?? `봇${tag}${i}${st}`.slice(0, 10));
    b.emit('room.join', { roomId: room.code });
    bots.push(b);
    await sleep(60);
  }
  for (const b of bots) {
    b.on('draw.state', (p) => p?.draw && (b.dv = p.draw));
    b.on('liar.state', (p) => (b.lv = p?.liar));
  }
  const P = await openPage(engine, env, `${tag}-${engine}-${env}`, { base: BASE });
  await signUpApi(P, BASE, `${ACCOUNT_PREFIX}_${tag}h${st}`.toLowerCase(), pNick ?? `사람${tag}${st}`.slice(0, 10));
  await P.goto(`${BASE}/r/${room.code}`);
  const ok = await P.waitFor("document.querySelector('.stage') !== null", 12000);
  if (!ok) throw new Error(`[r143 rig] 방에 못 들어감 ${engine}/${env}: ${(await P.text().catch(() => '')).slice(0, 120)}`);
  await sleep(500);
  const hId = await P.evaluate("fetch('/api/auth/me').then((r) => r.ok ? r.json() : null).then((j) => j?.account?.accountId ?? null).catch(() => null)");
  for (let i = 0; i < chat; i += 1) { bots[(i % Math.max(1, bots.length - 1)) + (bots.length > 1 ? 1 : 0)]?.emit('chat.send', { text: `채팅 ${i + 1} 아이패드 확인`, epoch: null }); await sleep(60); }
  const close = async () => { for (const b of bots) b.close(); await P.close(); };
  return { M, bots, P, room, hId, close };
}

/** 장면으로 가기 — 'lobby' | 'quiz' | 'drawer' | 'guesser' | 'reveal' | 'liar-me' */
export async function goScene(ctx, r, sc) {
  const { sleep } = ctx;
  const { M, P, hId } = r;
  if (sc === 'lobby') return true;
  if (sc === 'quiz') {
    M.emit('lobby.updateSettings', { mode: 'quiz', minigameOnly: false, minigames: false, questionCount: 5 });
    await sleep(400);
    M.emit('game.start', {});
    return P.waitFor("document.querySelector('.question-card .q-text') !== null", 25000);
  }
  if (sc === 'guesser' || sc === 'drawer' || sc === 'reveal') {
    M.emit('lobby.updateSettings', { questionCount: 5, mode: 'draw', minigameRounds: 10 });
    await sleep(400);
    M.emit('game.start', {});
    if (!(await P.waitFor("document.querySelector('.draw-card') !== null", 20000))) return false;
    // 첫 그림 = 방장(입장순) → 사람은 맞히는 사람 · 그리기 단계까지
    await P.waitFor("document.querySelector('.room')?.dataset.drawPhase === 'draw'", 15000);
    await sleep(400);
    if (sc === 'guesser') return true;
    M.emit('draw.testNextDrawer', { target: hId });
    M.emit('draw.testStep', {}); // → 정답 알림(방장 그림)
    await P.waitFor("document.querySelector('.room')?.dataset.drawPhase === 'reveal'", 8000);
    if (sc === 'reveal') { await sleep(500); return true; }
    M.emit('draw.testStep', {}); // → 다음 그림(사람)
    const ok = await P.waitFor("document.querySelector('[data-draw-canvas]')?.classList.contains('can') && document.querySelector('.room')?.dataset.drawPhase === 'draw'", 15000);
    await sleep(500);
    return ok;
  }
  if (sc === 'liar-me') {
    M.emit('lobby.updateSettings', { questionCount: 5, mode: 'liar', minigameRounds: 2, liarMode: 'basic', liarLaps: 1 });
    await sleep(400);
    M.emit('game.start', {});
    if (!(await P.waitFor("document.querySelector('.liar-card') !== null", 15000))) return false;
    M.emit('liar.testNextLiar', { target: r.bots.at(-1).snap?.me?.accountId });
    M.emit('liar.testFirstSpeaker', { target: hId });
    await sleep(300);
    M.emit('liar.testStep', {});
    const ok = await P.waitFor("document.querySelector('[data-liar-chat-mode=\"say\"]') !== null", 15000);
    await sleep(300);
    return ok;
  }
  throw new Error(`장면 없음 ${sc}`);
}
const SCENE_EXPECT = {
  lobby: { screen: 'room', state: 'LOBBY' },
  quiz: { screen: 'room', state: ['QUESTION_ACTIVE', 'QUESTION_RESOLVED'] },
  guesser: { screen: 'room', state: 'DRAW', role: 'guesser', drawPhase: 'draw' },
  drawer: { screen: 'room', state: 'DRAW', role: 'drawer', drawPhase: 'draw' },
  reveal: { screen: 'room', state: 'DRAW', drawPhase: 'reveal' },
  'liar-me': { screen: 'room', state: 'LIAR', liarMyTurn: true },
};

// ─────────────────────────────────────────────────────────────────────────────
// 자리값(전이 검사의 기준 · docs/30 §3) — 판 · 그림판 · 정답 알림 · 입력칸 · 전송 단추 · 보이는 영역 · 화면 스크롤
// ─────────────────────────────────────────────────────────────────────────────
export const LAYOUT_JS = `JSON.stringify((() => {
  const vv = window.visualViewport; const vt = vv.offsetTop, vb = vv.offsetTop + vv.height;
  const vis = (e) => { if (!e || !e.getClientRects().length) return false; const cs = getComputedStyle(e); return cs.visibility !== 'hidden' && cs.display !== 'none' && parseFloat(cs.opacity) > 0.05; };
  const q = (s) => [...document.querySelectorAll(s)].find(vis) ?? null;
  const box = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.left * 10) / 10, y: Math.round(r.top * 10) / 10, w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10 }; };
  const se = document.scrollingElement;
  const input = q('.chat-card:not([hidden]) [data-chat-input], [data-chat-input], .liar-dock input');
  const send = q('.chat-card:not([hidden]) .send-btn, .send-btn');
  const inV = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return r.top >= vt - 1 && r.bottom <= vb + 1 && r.height > 0; };
  // 가려짐: 입력칸 가운데 점이 자기/자식인가
  const hit = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!t && (t === e || e.contains(t) || t.contains(e)); };
  return {
    board: box(q('.draw-wrap, .center-main > .question-card, .center-main > .liar-card, .center-main > .lobby-card, .center-main > .mg-card')),
    card: box(q('.center-main > .draw-card, .center-main > .question-card, .center-main > .liar-card, .center-main > .lobby-card')),
    reveal: box(q('[data-draw-reveal]')),
    // 그림판 안쪽(테두리 안 — 알림 칸이 덮는 자리)
    boardIn: (() => { const w = q('.draw-wrap'); if (!w) return null; const r = w.getBoundingClientRect(); return { x: Math.round((r.left + w.clientLeft) * 10) / 10, y: Math.round((r.top + w.clientTop) * 10) / 10, w: Math.round(w.clientWidth * 10) / 10, h: Math.round(w.clientHeight * 10) / 10 }; })(),
    room: box(document.querySelector('.room')),
    input: box(input), inputIn: inV(input), inputHit: hit(input),
    send: box(send), sendIn: inV(send),
    vv: [Math.round(vt), Math.round(vb)],
    page: se.scrollHeight <= innerHeight + 1 && se.scrollWidth <= innerWidth + 1 ? 0 : Math.max(se.scrollHeight - innerHeight, se.scrollWidth - innerWidth),
    kbOpen: document.documentElement.classList.contains('kb-open'),
    fit: !!document.querySelector('.room.kb-fit'),
    // 잘림 — 판 카드 안 필수 덩어리(머리 줄 · 도구 줄 · 그림판 · 힌트 줄)가 카드 밖 · 보이는 영역 밖으로
    cut: (() => { const card = q('.center-main > .card'); if (!card) return []; const cr = card.getBoundingClientRect(); return [...card.querySelectorAll('.draw-head, .draw-toolrow, .draw-wrap, .q-head, .q-text, .liar-head, .mg-head')].filter(vis).filter((e) => { const r = e.getBoundingClientRect(); return r.bottom > cr.bottom + 1 || r.top < cr.top - 1 || r.bottom > vb + 1 || r.top < vt - 1; }).map((e) => String(e.className).split(' ')[0]); })(),
  };
})())`;
const layout = async (P) => JSON.parse(await P.evaluate(LAYOUT_JS));
const same = (a, b, keys = ['x', 'y', 'w', 'h']) => {
  if (!a && !b) return { ok: true, d: 0 };
  if (!a || !b) return { ok: false, d: Infinity };
  const d = Math.max(...keys.map((k) => Math.abs(a[k] - b[k])));
  return { ok: d <= 1, d: Math.round(d * 10) / 10 };
};
const fmtBox = (b) => (b ? `${b.x},${b.y} ${b.w}×${b.h}` : '없음');

// ─────────────────────────────────────────────────────────────────────────────
// 0-2 엔진 — 두 엔진에서 같은 방 · 실제 크기 · 터치 · 보이는 영역 · 키보드 흉내가 visualViewport 를 바꾸는지
// ─────────────────────────────────────────────────────────────────────────────
async function partEngines(ctx) {
  const { ROOT, sleep, record } = ctx;
  const rows = ['| 엔진 | 환경 | 장면 기록 | 크기 바꾸기(setViewportSize)로 키보드 | 대체(visualViewport)로 키보드 | 앱 kb-open |', '|---|---|---|---|---|---|'];
  for (const engine of engines()) {
    for (const env of ['ipadmini-l', 'ipadmini-p', 'm360']) {
      const r = await rig(ctx, { kind: 'quiz', n: 3, engine, env, tag: 'en' });
      const P = r.P;
      const s0 = await scene(P);
      // ① 크기 바꾸기(옛 안드로이드 꼴)
      const e = ENVS[env];
      await resize(P, e.w, e.h - (e.kb ?? 300));
      const a = await P.evaluate('JSON.stringify({ ih: innerHeight, vvh: Math.round(visualViewport.height) })').then(JSON.parse);
      await resize(P, e.w, e.h);
      // ② 대체 — 초점 + visualViewport 만 줄임
      await kbUp(P);
      const s1 = await scene(P);
      await kbDown(P);
      const s2 = await scene(P);
      rows.push(`| ${engine} | ${env} | ${sceneLine({ ...s0, engine, env })} | innerHeight ${e.h}→${a.ih} · vv ${a.vvh} (둘 다 줆 = 사파리 꼴 아님) | innerHeight ${s1.ih} 그대로 · vv ${s1.vvh}@${s1.vvt} | 올림 ${s1.kbOpen ? '○' : '×'} → 내림 ${s2.kbOpen ? '○' : '×'} |`);
      record(`R143 0-2 ${engine}/${env} — 키보드 흉내(대체)가 visualViewport 만 바꾸고 앱이 kb-open 으로 받음`, s1.ih === s0.ih && s1.vvh < s0.vvh && s1.kbOpen && !s2.kbOpen, `${s0.vvh}→${s1.vvh} kb ${s1.kbOpen}/${s2.kbOpen}`);
      await r.close();
      await sleep(200);
    }
  }
  writeTable(tdir(ROOT), `${TAG()}-engines.md`, rows);
}

// ─────────────────────────────────────────────────────────────────────────────
// D — 키보드 전이 표(docs/30 §3): 바로 연 판(기준) → 올림 · 내림 · 초점 남긴 내림 · 회전 · 올린 채 회전 · 다시 올림 · 다시 접속
// ─────────────────────────────────────────────────────────────────────────────
const D_ENVS = () => (process.env.R143_D_ENVS ?? 'ipadmini-l,ipadmini-p,ipad-l,ipad-p').split(',');
const D_SCENES = () => (process.env.R143_D_SCENES ?? 'drawer,guesser,reveal,quiz,liar-me,lobby').split(',');

async function partKb(ctx) {
  const { ROOT, sleep, record } = ctx;
  const rows = ['| 엔진 | 환경 | 장면 | 길 | 장면 기록 맞음 | kb-open | 입력칸 보임(보이는 영역 안 · 가려짐 없음) | 판(그림판) 기준과 차 | 정답 알림 ↔ 그림판 | 화면 스크롤 | 판정 |', '|---|---|---|---|---|---|---|---|---|---|---|'];
  const fails = [];
  for (const engine of engines()) {
    for (const env of D_ENVS()) {
      for (const sc of D_SCENES()) {
        const kind = sc === 'quiz' || sc === 'lobby' ? 'quiz' : sc === 'liar-me' ? 'liar' : 'draw';
        let r;
        try {
          r = await rig(ctx, { kind, n: sc === 'liar-me' ? 4 : 3, engine, env, tag: 'kb' });
        } catch (e) {
          rows.push(`| ${engine} | ${env} | ${sc} | — | ✗ 방 못 차림 ${String(e.message).slice(0, 60)} | | | | | | 미측정 |`);
          continue;
        }
        const P = r.P;
        const reached = await goScene(ctx, r, sc);
        const expect = SCENE_EXPECT[sc];
        const sc0 = await sceneCheck(P, expect);
        if (!reached || !sc0.ok) {
          rows.push(`| ${engine} | ${env} | ${sc} | 바로 연 판 | ✗ ${sc0.diff.join(' ')} | | | | | | 미측정 |`);
          fails.push(`${engine}/${env}/${sc} 장면 못 만남`);
          await r.close();
          continue;
        }
        const bases = { [P.envName]: await layout(P) };
        // 회전한 방향의 기준 = 그 방향으로 **바로 연** 같은 장면(다른 방 · 같은 인원 · 같은 역할) — 같은 사람이 새로고침하면 그리는 차례 · 설명 차례가 넘어간다(게임 규칙)
        // ★★★ R146 D1 — 폴드는 회전 대신 접기 ↔ 펼치기(짝 크기 · 화면 크기도 바뀜) · 휴대폰은 회전 = "세로로 돌려 달라는 화면" → 다시 세로면 원래 자리
        const isPhone = ENVS[env]?.form === 'phone' && env !== 'fold-c';
        const foldPair = env === 'fold' ? 'fold-c' : env === 'fold-c' ? 'fold' : null;
        const pairEnv = foldPair ?? (isPhone ? null : pairOf(env));
        if (pairEnv) {
          try {
            const r2 = await rig(ctx, { kind, n: sc === 'liar-me' ? 4 : 3, engine, env: pairEnv, tag: 'kq' });
            if (await goScene(ctx, r2, sc)) bases[pairEnv] = await layout(r2.P);
            await r2.close();
          } catch (e) {
            console.log(`  [kb] 기준 방 못 엶 ${pairEnv} ${sc}: ${e.message}`);
          }
        }
        const turnScene = sc === 'drawer' || sc === 'liar-me';
        // 퀴즈 · 방 대기 카드는 글 높이(힌트가 열리면 자람) — 판 자리 비교는 가로(x · 폭)와 입력칸 자리만 · 그림판 · 라이어 표는 위치 · 크기 전부
        const keys = sc === 'quiz' || sc === 'lobby' ? ['x', 'w'] : ['x', 'y', 'w', 'h'];
        const name = `${engine}-${env}-${sc}`;
        await shot(P, sdir(ROOT), `kb-${name}-0base`);
        const reopen = async () => { await P.pw.reload(); await P.waitFor("document.querySelector('.stage') !== null", 12000); await sleep(1100); };
        const steps = [
          ['키보드 올림', async () => kbUp(P), { kbOpen: true }],
          ['키보드 내림(입력칸 밖 누름)', async () => kbDown(P), { kbOpen: false, back: true }],
          ['다시 올림', async () => kbUp(P), { kbOpen: true }],
          ['내림(키보드 단추 · 초점 남음)', async () => kbDown(P, { keepFocus: true }), { kbOpen: false, back: true }],
          ...(foldPair
            ? [
                [`접기 ↔ 펼치기(${foldPair})`, async () => { await P.evaluate('document.activeElement?.blur()'); await foldTo(P, foldPair); }, { kbOpen: false, back: true }],
                ['바뀐 채 올림', async () => kbUp(P), { kbOpen: true }],
                [`내리고 되돌림(${env})`, async () => { await kbDown(P); await foldTo(P, env); }, { kbOpen: false, back: true }],
              ]
            : isPhone
              ? [
                  ['회전 — 가로(세로로 돌려 달라는 화면)', async () => { await P.evaluate('document.activeElement?.blur()'); await rotate(P); }, { rotateAsk: true }],
                  ['가로에서 입력칸 누름(입력칸 없음 — 돌려 달라는 화면 그대로)', async () => kbUp(P), { rotateAsk: true }],
                  ['다시 세로로', async () => { await kbDown(P); await rotate(P); }, { kbOpen: false, back: true }],
                ]
              : [
                  ['회전', async () => { await P.evaluate('document.activeElement?.blur()'); await rotate(P); }, { kbOpen: false, back: true }],
                  ['회전한 채 올림', async () => kbUp(P), { kbOpen: true }],
                  ['올린 채 되돌려 회전', async () => rotate(P), { kbOpen: true }],
                ]),
          ['내림(초점 남음)', async () => kbDown(P, { keepFocus: true }), { kbOpen: false, back: true }],
          ['하드웨어 키보드(초점만 · 높이 그대로)', async () => { await P.evaluate("document.querySelector('[data-chat-input]')?.focus()"); await kb(P, 0, 0); }, { kbOpen: false, back: true }],
          ...(turnScene ? [] : [['다시 접속(새로고침)', async () => { await P.evaluate('document.activeElement?.blur()'); await kb(P, 0, 0); await reopen(); }, { kbOpen: false, back: true }]]),
        ];
        for (let si = 0; si < steps.length; si += 1) {
          const [label, run, exp] = steps[si];
          await run();
          await sleep(500);
          if (exp.rotateAsk) {
            // 휴대폰 가로 — 돌려 달라는 화면 하나 · 화면 스크롤 0(입력칸 · 판은 뒤에 숨음 — 다시 세로가 되면 원래 자리인지 다음 줄이 본다)
            const s9 = await scene(P);
            const pg = await P.evaluate('Math.max(0, document.scrollingElement.scrollHeight - innerHeight)');
            const ok9 = s9.rotate && pg === 0 && !s9.kbOpen;
            rows.push(`| ${engine} | ${P.envName}(가로 ${P.pw.viewportSize().width}×${P.pw.viewportSize().height}) | ${sc} | ${label} | ✓ | ${s9.kbOpen ? '○ ✗' : '×'} | 돌려 달라는 화면 ${s9.rotate ? '○' : '✗ 없음'} | — | — | ${pg ? '✗ ' + pg : '0'} | ${ok9 ? '통과' : '실패'} |`);
            if (!ok9) fails.push(`${engine}/${P.envName}/${sc} ${label}`);
            await shot(P, sdir(ROOT), `kb-${name}-${si + 1}`);
            continue;
          }
          const chk = await sceneCheck(P, expect);
          const m = await layout(P);
          const ref = bases[P.envName];
          const dd = same(m.board, ref?.board, keys);
          const kbOk = m.kbOpen === exp.kbOpen;
          const inOk = exp.kbOpen ? m.inputIn && m.inputHit && m.sendIn !== false : m.inputIn !== false;
          const backOk = exp.back ? dd.ok : true;
          const rv = m.reveal && m.boardIn ? same(m.reveal, m.boardIn) : null;
          const ok = kbOk && inOk && backOk && m.page === 0 && !m.cut.length;
          rows.push(`| ${engine} | ${P.envName} | ${sc} | ${label} | ${chk.ok ? '✓' : '✗ ' + chk.diff.join(' ')} | ${m.kbOpen ? '○' : '×'}${kbOk ? '' : ' ✗'} | ${m.input ? (m.inputIn ? '✓' : `✗ 입력칸 ${Math.round(m.input.y)}~${Math.round(m.input.y + m.input.h)} / 보이는 ${m.vv.join('~')}`) + (m.inputHit === false ? ' 가려짐' : '') : '입력칸 없음'} | ${exp.back ? (dd.ok ? '✓' : `✗ ${dd.d}px (${fmtBox(m.board)} ↔ ${fmtBox(ref?.board)})`) : fmtBox(m.board)} | ${rv ? (rv.ok ? '✓ 같음' : `✗ ${rv.d}px (${fmtBox(m.reveal)})`) : '—'} | ${m.page ? '✗ ' + m.page : '0'}${m.cut.length ? ' · 잘림 ' + m.cut.join(',') : ''} | ${chk.ok ? (ok ? '통과' : '실패') : '미측정'} |`);
          if (chk.ok && !ok) fails.push(`${engine}/${P.envName}/${sc} ${label}`);
          if (!chk.ok) fails.push(`${engine}/${P.envName}/${sc} ${label} 미측정(${chk.diff.join(' ')})`);
          if (!/하드웨어|접속/.test(label)) await shot(P, sdir(ROOT), `kb-${name}-${si + 1}`);
        }
        await r.close();
      }
    }
  }
  rows.push('', `실패 · 미측정 ${fails.length}: ${fails.join(' / ') || '없음'}`);
  writeTable(tdir(ROOT), `${TAG()}-kb.md`, rows);
  record(`★★★ R143 D 키보드 전이 표 — 실패 · 미측정 0`, fails.length === 0, `${fails.length}건 · tmp/r143/${TAG()}-kb.md`);
}

// ─────────────────────────────────────────────────────────────────────────────
// B — 투표로 넘긴 화면 위 알림 띠(R142 사진 dots-vote-skip-after-m360g): 다른 사람 표로 넘어간 순간 내가 [넘기기]를 누름(사람도 만드는 길)
// ─────────────────────────────────────────────────────────────────────────────
const TOAST_JS = `JSON.stringify((() => {
  const t = [...document.querySelectorAll('.toast')].find((e) => e.getClientRects().length);
  const card = document.querySelector('.center-main > .question-card');
  if (!t) return { toast: null };
  const a = t.getBoundingClientRect(), b = card ? card.getBoundingClientRect() : null;
  const head = card?.querySelector('.q-head')?.getBoundingClientRect() ?? null;
  const ov = (x, y) => x && y ? Math.max(0, Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top)) * (Math.min(x.right, y.right) > Math.max(x.left, y.left) ? 1 : 0) : 0;
  return { toast: t.innerText.replace(/\s+/g, ' ').slice(0, 40), overCard: Math.round(ov(a, b)), overHead: Math.round(ov(a, head)) };
})())`;
async function partB(ctx) {
  const { ROOT, sleep, record } = ctx;
  const rows = ['| 엔진 | 환경 | 길 | 장면 | 알림 띠 | 카드 머리와 겹침 | 판정 |', '|---|---|---|---|---|---|---|'];
  let bad = 0;
  for (const engine of engines()) {
    for (const env of ['m360', 'pc']) {
      const r = await rig(ctx, { kind: 'quiz', n: 3, engine, env, tag: 'bs' });
      const { M, bots, P } = r;
      await goScene(ctx, r, 'quiz');
      for (const path of ['다른 사람 표로 넘어간 순간 내가 누름', '내가 누르고 곧 넘어감']) {
        await P.waitFor("document.querySelector('.q-foot')?.dataset.qFoot === 'active' && !!document.querySelector('.skip-btn')", 20000);
        await sleep(800);
        const ep = M.epoch ?? bots[0].epoch;
        if (path.startsWith('다른')) {
          for (const b of bots) b.emit('skip.vote', { epoch: ep, vote: true });
          await P.tap('.skip-btn');
        } else {
          await P.tap('.skip-btn');
          for (const b of bots) b.emit('skip.vote', { epoch: ep, vote: true });
          await P.tap('.skip-btn').catch(() => null); // 빠르게 두 번(취소 · 다시) — 단계 이동은 한 번
        }
        await P.waitFor("document.querySelector('.q-foot')?.dataset.qFoot === 'resolved'", 8000);
        await sleep(400);
        const sc = await scene(P);
        const t = JSON.parse(await P.evaluate(TOAST_JS));
        await shot(P, sdir(ROOT), `b-skip-${engine}-${env}-${path.startsWith('다른') ? 'late' : 'double'}`);
        const ok = !t.toast;
        if (!ok) bad += 1;
        rows.push(`| ${engine} | ${env} | ${path} | ${sc.state} | ${t.toast ?? '없음'} | ${t.toast ? t.overHead + 'px' : '—'} | ${ok ? '통과' : '실패'} |`);
        // 다음 문제까지
        await P.waitFor("document.querySelector('.q-foot')?.dataset.qFoot === 'active'", 15000);
        await sleep(300);
      }
      await r.close();
    }
  }
  writeTable(tdir(ROOT), `${TAG()}-b.md`, rows);
  record(`★★★ R143 B 투표로 넘긴 화면 — 판을 가리는 알림 띠 0`, bad === 0, `${bad}건 · tmp/r143/${TAG()}-b.md`);
}

// ─────────────────────────────────────────────────────────────────────────────
// A — 판 시계 표(전 → 후): 게임마다 "남은 초 숫자" · "줄어드는 막대"의 자리(y px) · 게임끼리 숫자 자리(오른쪽 끝 · 세로 가운데) 차
// ─────────────────────────────────────────────────────────────────────────────
export const CLOCK_JS = `JSON.stringify((() => {
  const vis = (e) => { if (!e || !e.getClientRects().length) return false; const cs = getComputedStyle(e); return cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const num = [...document.querySelectorAll('.q-timer.mono, [data-draw-left], [data-liar-left], .mg-left.mono')].filter(vis);
  const bar = [...document.querySelectorAll('.q-timebar, .liar-timebar, .draw-timebar, .mg-card .circle-bar')].filter(vis);
  // 판 카드 기준 자리 — 오른쪽 끝 = 카드 안쪽 오른쪽 끝과의 차 · 세로 가운데 = 카드 위 끝에서
  const f = (e) => { const r = e.getBoundingClientRect(); const c = e.closest('.card'); const cr = c ? c.getBoundingClientRect() : { top: 0, right: innerWidth }; const cs = c ? getComputedStyle(c) : null; const inR = cr.right - (cs ? parseFloat(cs.borderRightWidth) + parseFloat(cs.paddingRight) : 0); return { y: Math.round(r.top), h: Math.round(r.height), right: Math.round((inR - r.right) * 10) / 10, cy: Math.round((r.top + r.height / 2 - cr.top) * 10) / 10, fs: getComputedStyle(e).fontSize, cls: String(e.className).split(' ')[0] }; };
  const head = num[0] ? num[0].closest('.q-head, .draw-head, .liar-head, .mg-head, header') : null;
  const hb = head ? head.getBoundingClientRect() : null;
  const c0 = num[0]?.closest('.card'); const cr0 = c0?.getBoundingClientRect(); const cs0 = c0 ? getComputedStyle(c0) : null;
  const geo = c0 && hb ? { cardPad: Math.round((parseFloat(cs0.borderTopWidth) + parseFloat(cs0.paddingTop)) * 10) / 10, headTop: Math.round((hb.top - cr0.top) * 10) / 10, headH: Math.round(hb.height * 10) / 10, numH: Math.round(num[0].getBoundingClientRect().height * 10) / 10, headCls: String(head.className).split(' ')[0], cardCls: String(c0.className).split(' ').slice(0, 3).join('.') } : null;
  return { num: num.map(f), bar: bar.map(f), headTop: hb ? Math.round(hb.top) : null, inHead: num.length ? num[0].getBoundingClientRect().top - (hb ? hb.top : 0) : null, geo };
})())`;
const A_SIZES = process.env.R143_A_FAST ? { pc: [['pc', 1280, 720]], m360: [['m360g', 360, 640], ['m390', 390, 844]] } : { pc: [['pc', 1280, 720], ['lap', 1536, 864]], m360: [['m360g', 360, 640], ['m360s', 360, 600], ['m390', 390, 844], ['m360s-kb', 360, 340], ['m360g-kb', 360, 380], ['m390-kb', 390, 584]] };
async function partA(ctx) {
  const { ROOT, sleep, record, BASE } = ctx;
  const out = [];
  const eng = engines()[0];
  for (const fam of ['pc', 'm360']) {
    const games = [
      ['퀴즈 같이 하기', async () => { const r = await rig(ctx, { kind: 'quiz', n: 3, engine: eng, env: fam, tag: 'aq' }); await goScene(ctx, r, 'quiz'); return r; }],
      ['노래 방', async () => { const r = await rig(ctx, { kind: 'quiz', n: 3, engine: eng, env: fam, tag: 'as' }); r.M.emit('lobby.updateSettings', { mode: 'song', questionCount: 5 }); await sleep(500); r.M.emit('game.start', {}); await r.P.waitFor("document.querySelector('.question-card') !== null", 25000); await sleep(800); return r; }],
      ['라이어(내 설명 차례)', async () => { const r = await rig(ctx, { kind: 'liar', n: 4, engine: eng, env: fam, tag: 'al' }); await goScene(ctx, r, 'liar-me'); return r; }],
      ['캐치(맞히는 사람)', async () => { const r = await rig(ctx, { kind: 'draw', n: 3, engine: eng, env: fam, tag: 'ad' }); await goScene(ctx, r, 'guesser'); return r; }],
      ['미니게임 OX 설명', async () => {
        const r = await rig(ctx, { kind: 'quiz', n: 3, engine: eng, env: fam, tag: 'am' });
        r.M.emit('lobby.updateSettings', { mode: 'quiz', minigameOnly: false, questionCount: 5, minigames: true, minigameKeys: ['ox'] });
        await sleep(400);
        r.M.emit('game.start', {});
        const skipped = new Set(); const until = Date.now() + 70000;
        while (Date.now() < until && !(await r.P.evaluate("document.querySelector('.mg-card') !== null"))) { if (r.M.epoch != null && !skipped.has(r.M.epoch)) { skipped.add(r.M.epoch); r.M.emit('host.forceSkip', { epoch: r.M.epoch }); } await sleep(200); }
        for (let g = 0; g < 4 && (await r.P.evaluate("document.querySelector('.mg-card')?.dataset.phase ?? ''")) !== 'rules'; g += 1) { r.M.emit('minigame.testStep', {}); await sleep(600); }
        return r;
      }],
      ['미니게임 OX 판', null],
    ];
    let mgRig = null;
    for (const [name, open] of games) {
      let r = null;
      try {
        if (open) r = await open();
        else if (mgRig) {
          r = mgRig;
          for (let g = 0; g < 4 && (await r.P.evaluate("document.querySelector('.mg-card')?.dataset.phase ?? ''")) !== 'play'; g += 1) { r.M.emit('minigame.testStep', {}); await sleep(600); }
          await sleep(500);
        }
      } catch (e) { out.push({ name, fam, err: String(e.message).slice(0, 80) }); continue; }
      if (!r) continue;
      for (const [zn, w, h] of A_SIZES[fam]) {
        const kbz = zn.endsWith('-kb');
        if (kbz) { await resize(r.P, w, h === 340 ? 600 : h === 380 ? 640 : 844); await kbUp(r.P, '[data-chat-input]', (h === 340 ? 600 : h === 380 ? 640 : 844) - h); }
        else await resize(r.P, w, h);
        await sleep(350);
        const m = JSON.parse(await r.P.evaluate(CLOCK_JS));
        const sc = await scene(r.P);
        out.push({ name, fam, zn, m, sc: `${sc.state ?? sc.screen}${sc.liarMyTurn ? ' 내 차례' : ''}${sc.role ? ' ' + sc.role : ''}${sc.mg ? ' ' + sc.mg : ''}` });
        if (kbz) await kbDown(r.P);
        if (zn === 'pc' || zn === 'm360g') await shot(r.P, sdir(ROOT), `a-clock-${name.replace(/[^가-힣A-Za-z]/g, '')}-${zn}`);
      }
      if (name === '미니게임 OX 설명') { mgRig = r; continue; }
      await r.close();
    }
    if (mgRig) await mgRig.close();
  }
  // 혼자 하기
  for (const fam of ['pc', 'm360']) {
    const P = await openPage(eng, fam, 'a-solo', { base: BASE });
    const st = stamp();
    await signUpApi(P, BASE, `${ctx.ACCOUNT_PREFIX}_as${fam === 'pc' ? 'p' : 'm'}${st}`.toLowerCase(), `혼자${st}${fam === 'pc' ? 'p' : 'm'}`.slice(0, 10));
    await P.goto(`${BASE}/`);
    await P.waitFor("document.querySelector('[data-gb-solo]') !== null", 10000);
    await P.tap('[data-gb-solo]');
    await P.waitFor("document.querySelector('[data-solo-start]') !== null", 8000);
    await P.tap('[data-solo-start]');
    const okSolo = await P.waitFor("document.querySelector('[data-solo-q]')?.dataset.soloPhase === 'question' && !!document.querySelector('[data-solo-q] .q-text')", 20000);
    await sleep(500);
    await shot(P, sdir(ROOT), `a-clock-solo-${fam}`);
    if (!okSolo) { out.push({ name: '혼자 하기', fam, err: `문제 화면 못 만남(${(await P.text()).replace(/\s+/g, ' ').slice(0, 60)})` }); await P.close(); continue; }
    for (const [zn, w, h] of A_SIZES[fam].filter(([z]) => !z.endsWith('-kb'))) {
      await resize(P, w, h);
      await sleep(300);
      out.push({ name: '혼자 하기', fam, zn, m: JSON.parse(await P.evaluate(CLOCK_JS)), sc: 'solo' });
    }
    await P.close();
  }
  const rows = ['| 게임 | 크기 | 장면 | 남은 초 숫자(y · 판 카드 안쪽 오른쪽 끝까지 · 카드 위에서 세로 가운데 · 글자) | 줄어드는 막대(y · 높이) |', '|---|---|---|---|---|'];
  for (const x of out) {
    if (x.err) { rows.push(`| ${x.name} | ${x.fam} | ✗ ${x.err} | | |`); continue; }
    rows.push(`| ${x.name} | ${x.zn} | ${x.sc} | ${x.m.num.map((n) => `${n.cls} y${n.y} 카드 끝까지${n.right} 카드 위에서 가운데${n.cy} ${n.fs}`).join(' / ') || '없음'} | ${x.m.bar.map((b) => `${b.cls} y${b.y} h${b.h}`).join(' / ') || '없음'} |${x.m.geo ? ` ${JSON.stringify(x.m.geo)}` : ''}`);
  }
  // 게임끼리(같은 크기): 숫자 오른쪽 끝 · 세로 가운데 차
  rows.push('', '| 크기 | 게임끼리 숫자 오른쪽 끝 차 | 세로 가운데 차 | 숫자 0 또는 2개 이상 · 막대 남음 |', '|---|---|---|---|');
  let bad = 0;
  const zns = [...new Set(out.filter((x) => !x.err).map((x) => x.zn))];
  for (const zn of zns) {
    const xs = out.filter((x) => x.zn === zn && !x.err);
    const one = xs.filter((x) => x.m.num.length === 1);
    const rs = one.map((x) => x.m.num[0].right), cs = one.map((x) => x.m.num[0].cy);
    const dr = rs.length ? Math.max(...rs) - Math.min(...rs) : 0, dc = cs.length ? Math.max(...cs) - Math.min(...cs) : 0;
    const odd = xs.filter((x) => x.m.num.length !== 1 || x.m.bar.length > 0).map((x) => `${x.name}(숫자 ${x.m.num.length} · 막대 ${x.m.bar.length})`);
    if (odd.length || dr > 1 || dc > 1) bad += 1;
    rows.push(`| ${zn} | ${Math.round(dr * 10) / 10} (${one.map((x) => x.name.slice(0, 4) + ' ' + x.m.num[0].right).join(' · ')}) | ${Math.round(dc * 10) / 10} (${one.map((x) => x.name.slice(0, 4) + ' ' + x.m.num[0].cy).join(' · ')}) | ${odd.join(' · ') || '0'} |`);
  }
  writeTable(tdir(ROOT), `${TAG()}-a.md`, rows);
  record(`★★★ R143 A 판 시계 — 게임마다 숫자 하나 · 막대 0 · 게임끼리 자리 차 ≤ 1px`, bad === 0, `${bad}개 크기 · tmp/r143/${TAG()}-a.md`);
}

// ─────────────────────────────────────────────────────────────────────────────
// E — 휴대폰 가로: 세로 → 가로(안내만 · 스크롤 0 · 게임은 그대로 흐름) → 세로(판이 바로 연 판과 같은 자리 ± 1px)
// ─────────────────────────────────────────────────────────────────────────────
async function partE(ctx) {
  const { ROOT, sleep, record } = ctx;
  const rows = ['| 엔진 | 휴대폰 | 장면 | 길 | 안내 화면 | 화면 스크롤 | 판(기준과 차) | 판정 |', '|---|---|---|---|---|---|---|---|'];
  let bad = 0;
  for (const engine of engines()) {
    for (const [env, land] of [['m360', [640, 360]], ['m390', [844, 390]]]) {
      for (const sc of ['lobby', 'quiz', 'guesser']) {
        const r = await rig(ctx, { kind: sc === 'guesser' ? 'draw' : 'quiz', n: 3, engine, env, tag: 'er' });
        const P = r.P;
        await goScene(ctx, r, sc);
        await sleep(400);
        const base = await layout(P);
        const e0 = ENVS[env];
        const keys = sc === 'quiz' || sc === 'lobby' ? ['x', 'w'] : ['x', 'y', 'w', 'h'];
        const look = async (label, expectAsk) => {
          const m = await layout(P);
          const s1 = await scene(P);
          const pg = JSON.parse(await P.evaluate("JSON.stringify({ ok: document.scrollingElement.scrollHeight <= innerHeight + 1 && document.scrollingElement.scrollWidth <= innerWidth + 1, sh: document.scrollingElement.scrollHeight, ih: innerHeight })"));
          const dd = expectAsk ? { ok: true } : same(m.board, base.board, keys);
          const ok = s1.rotate === expectAsk && pg.ok && dd.ok;
          if (!ok) bad += 1;
          rows.push(`| ${engine} | ${env} | ${sc} | ${label} | ${s1.rotate ? '보임' : '없음'}${s1.rotate === expectAsk ? '' : ' ✗'} | ${pg.ok ? '0' : '✗ ' + (pg.sh - pg.ih)} | ${expectAsk ? '—' : dd.ok ? '✓' : `✗ ${dd.d}px (${fmtBox(m.board)} ↔ ${fmtBox(base.board)})`} | ${ok ? '통과' : '실패'} |`);
          await shot(P, sdir(ROOT), `e-${engine}-${env}-${sc}-${label.replace(/[^가-힣a-z0-9]/gi, '')}`);
        };
        await P.pw.setViewportSize({ width: land[0], height: land[1] });
        await sleep(700);
        await look('가로로 돌림', true);
        await sleep(1500); // 게임은 뒤에서 그대로 흐른다
        await P.pw.setViewportSize({ width: e0.w, height: e0.h });
        await sleep(800);
        await look('세로로 되돌림', false);
        // 글을 치는 중 가로(안드로이드 옛 꼴 키보드처럼 창만 낮아짐) — 휴대폰 세로 그대로(안내 없음)
        await P.evaluate("document.querySelector('[data-chat-input]')?.focus()");
        await P.pw.setViewportSize({ width: e0.w, height: Math.round(e0.h * 0.5) });
        await sleep(600);
        const s2 = await scene(P);
        const ok2 = !s2.rotate;
        if (!ok2) bad += 1;
        rows.push(`| ${engine} | ${env} | ${sc} | 치는 중 창이 낮아짐(${e0.w}×${Math.round(e0.h * 0.5)}) | ${s2.rotate ? '보임 ✗' : '없음'} | — | — | ${ok2 ? '통과' : '실패'} |`);
        await P.evaluate('document.activeElement?.blur()');
        await r.close();
      }
    }
  }
  writeTable(tdir(ROOT), `${TAG()}-e.md`, rows);
  record(`★★★ R143 E 휴대폰 가로 안내 — 실패 0`, bad === 0, `${bad}건 · tmp/r143/${TAG()}-e.md`);
}

// 탐침 — 화면을 넘는 요소(아래 끝이 가장 큰 것들)와 그 높이 규칙(R143_PROBE_ENV · R143_PROBE_AT=home|gb)
const OVER_JS = `JSON.stringify((() => { const out = []; for (const e of document.querySelectorAll('body *')) { const r = e.getBoundingClientRect(); if (!r.height || r.bottom <= innerHeight + 1) continue; const cs = getComputedStyle(e); out.push({ el: e.tagName.toLowerCase() + '.' + String(e.className).split(' ').slice(0, 2).join('.'), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), disp: cs.display, height: cs.height, minH: cs.minHeight, maxH: cs.maxHeight, pos: cs.position, ov: cs.overflowY, flex: cs.flex }); } return { ih: innerHeight, sh: document.scrollingElement.scrollHeight, over: out.slice(0, 25) }; })())`;
async function partProbe(ctx) {
  const { ROOT, BASE, sleep } = ctx;
  const keep = [];
  for (let i = 0; i < Number(process.env.R143_PROBE_ROOMS ?? 0); i += 1) {
    const st = stamp();
    const M = await sockBot(ctx, `pr${i}${st}`, `방탐${i}${st}`.slice(0, 10));
    await new Promise((r) => { M.once('room.state', r); M.emit('room.create', { title: `R143 탐침 ${i}`, kind: 'quiz', maxPlayers: 10 }); });
    keep.push(M);
  }
  for (const eng of engines()) {
    for (const env of (process.env.R143_PROBE_ENV ?? 'pc').split(',')) {
      const P = await openPage(eng, env, 'probe', { base: BASE });
      const st = stamp();
      await signUpApi(P, BASE, `${ctx.ACCOUNT_PREFIX}_pb${st}`.toLowerCase(), `탐침${st}`.slice(0, 10));
      await P.goto(`${BASE}/`);
      await P.waitFor("document.querySelector('[data-gb-together]') !== null", 10000);
      await sleep(800);
      if ((process.env.R143_PROBE_AT ?? 'home') === 'gb') { await P.tap('[data-gb-together]'); await P.waitFor("document.querySelector('[data-gb-make]') !== null", 8000); await sleep(800); }
      const m = JSON.parse(await P.evaluate(OVER_JS));
      console.log(`  [probe] ${eng}/${env} ih ${m.ih} sh ${m.sh}`);
      for (const o of m.over) console.log(`    ${o.el} ${o.top}~${o.bottom} h${o.h} disp ${o.disp} height ${o.height} minH ${o.minH} maxH ${o.maxH} pos ${o.pos} ov ${o.ov} flex ${o.flex}`);
      await shot(P, sdir(ROOT), `probe-${eng}-${env}`);
      await P.close();
    }
  }
  for (const M of keep) M.close();
}

export async function r143Flow(ctx, partArg) {
  const parts = partArg.split(',');
  try {
    if (parts.includes('engines')) await partEngines(ctx);
    if (parts.includes('kb')) await partKb(ctx);
    if (parts.includes('b')) await partB(ctx);
    if (parts.includes('a')) await partA(ctx);
    if (parts.includes('e')) await partE(ctx);
    if (parts.includes('probe')) await partProbe(ctx);
  } finally {
    await closeAll();
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 0-5 화면 목록(docs/30 §5 · scripts/ui-catalog.json) — `ui-check --catalog [--env pc|m360|ipadmini-l|all] [--engine chromium|webkit|both]`
//   줄마다 예정 → 도달(장면 기록이 기대와 맞음) → 측정(있다 · 보인다 · 스크롤) → 실패 / 미측정. 핵심 칸 부분 사진 docs/design/r143/<tag>/cat-…
// ─────────────────────────────────────────────────────────────────────────────
const closeTop = async (P) => {
  await P.evaluate("(document.querySelector('.confirm-modal [data-confirm-cancel]') ?? [...document.querySelectorAll('.popup-close, [data-liar-pop-close], [data-liar-pop-cancel]')].filter((b) => b.getClientRects().length).pop())?.click()");
  await new Promise((r) => setTimeout(r, 250));
  await P.pw.keyboard.press('Escape').catch(() => {});
  await new Promise((r) => setTimeout(r, 350));
};
export async function catalogFlow(ctx, { env = 'all', engine = 'both' }) {
  const { ROOT, BASE, sleep, record } = ctx;
  const cat = JSON.parse(readFileSync(path.join(ROOT, 'scripts', 'ui-catalog.json'), 'utf8'));
  // ★ R145 F4 — `--env all` = 대표 3크기(pc · m360 · ipadmini-l — 24줄 × 3 × 두 엔진 = 144칸) · `--env every` = 모든 크기(R145 부터 폴드 접은 화면 fold-c 를 더해 15크기)
  //   `--env zoom` = 브라우저 배율 125 · 150%(PC 두 크기) · 쉼표로 이름을 늘어놓아도 된다
  const NEW_ENVS = ['ipadmini-p', 'ipadmini-l', 'ipad-p', 'ipad-l', 'tab-p', 'tab-l', 'fold', 'fold-c', 'iphone-l', 'galaxy-l'];
  const ZOOM_ENVS = ['pc-z125', 'pc-z150', 'lap-z125', 'lap-z150'];
  const envs = env === 'all' ? ['pc', 'm360', 'ipadmini-l'] : env === 'new' ? NEW_ENVS : env === 'every' ? ['pc', 'lap', 'm360', 'm360s', 'm390', ...NEW_ENVS] : env === 'zoom' ? ZOOM_ENVS : env.split(',');
  const phoneLand = (en) => ENVS[en].form === 'phone' && ENVS[en].w > ENVS[en].h;
  const engs = engine === 'both' ? ['chromium', 'webkit'] : engine.split(',');
  const res = [];
  const T = TAG();
  const { DIM_JS } = await import('./ui-check-r147.mjs');
  const dimLog = [];
  // ★★★ R150 C — R150_CONTRAST=1: 보이는 글 전부 · 점선 테두리 대비(테마는 QW_THEME — openPage 가 첫 그림 전에 넣음)
  const { CONTRAST_JS } = await import('./ui-check-r150.mjs');
  const conLog = [];
  try {
    for (const eng of engs) {
      for (const en of envs) {
        const done = new Set();
        const measure = async (P, id, extraExpect = {}) => {
          const row = cat.rows.find((r) => r.id === id);
          if (!row) return;
          done.add(id);
          const chk = await sceneCheck(P, phoneLand(en) ? { rotate: true } : { ...(row.scene ?? {}), ...extraExpect });
          if (!chk.ok) {
            res.push({ id, eng, en, st: '미측정', d: `장면 다름 ${chk.diff.join(' ')}`, sc: sceneLine(chk.scene) });
            return;
          }
          let items = [...row.must];
          if (row.clock) items.push(cat.clock, cat.bars, cat.clock2, ...(cat.clockPart ? [cat.clockPart] : [])); // ★ R145 — 같은 부품(PlayClock)
          // 휴대폰 가로 = 세로로 돌려 달라는 화면만(R143 E) — 그 화면 하나가 보이고 뒤 화면은 숨김 · 화면 스크롤 0
          if (phoneLand(en)) items = [{ name: '세로로 돌려 달라는 화면', sel: '[data-rotate-ask]', count: 1 }, { name: '안내 글', sel: '.rotate-ask-text', count: 1, contrast: true }, { name: '뒤 화면 숨김', sel: '#root > *', count: 0 }];
          const m = await presentAt(P, { items, scrollAllow: row.scrollAllow ?? [] });
          // 게이트 A(정렬 · 여백) — 줄에 align 이 있으면
          let al = null;
          if (row.align && !phoneLand(en)) {
            al = JSON.parse(await P.evaluate(ALIGN_JS(row.align)));
            if (al.fails.length) m.fails += 1;
          }
          if (al?.fails.length) m.items.push({ name: '게이트 A', n: al.n, vis: al.n, fails: al.fails.slice(0, 4).map((f) => `${f.k} ${f.what} ${f.d}`) });
          // ★★★ R147 H — 흐린 글(--text-dim) 대비: 그 테마의 흐린 글색으로 계산되는 보이는 글 전부(4.5 · 큰 글 3) — 꺼진 것(투명도 < 0.95)은 따로 셈 · R147_DIM=0 이면 끔
          if (process.env.R147_DIM !== '0' && !phoneLand(en)) {
            const d = JSON.parse(await P.evaluate(DIM_JS));
            dimLog.push({ id, eng, en, ...d });
            if (d.fails.length) { m.fails += 1; m.items.push({ name: '흐린 글 대비', n: d.n, vis: d.n, fails: d.fails.slice(0, 4).map((f) => `${f.el} '${f.text}' ${f.ratio} ${f.on} ${f.bg}`) }); }
          }
          if (process.env.R150_CONTRAST === '1' && !phoneLand(en)) {
            // ★ R151 C — 들어오는 움직임(채팅 줄 · 이름 칸 투명도 0→1 등)이 끝난 뒤에 잰다(끝이 있는 움직임만 · 3초까지) — R150 파스텔 표의 "투명도 0.27~0.91" 채팅 줄은 움직이는 중에 잰 값이었다
            await P.evaluate("Promise.race([Promise.all(document.getAnimations().filter((a) => a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming?.().endTime)).map((a) => a.finished.catch(() => {}))), new Promise((r) => setTimeout(r, 3000))]).then(() => true)").catch(() => {});
            const d0 = JSON.parse(await P.evaluate(CONTRAST_JS));
            // 끝없이 도는 움직임(깜빡임 등) 안의 글은 따로 셈(anim) — 걸림에 넣지 않는다
            const d = { ...d0, fails: d0.fails.filter((f) => !(f.anim && f.o < 0.95)), animFails: d0.fails.filter((f) => f.anim && f.o < 0.95).length };
            conLog.push({ id, eng, en, ...d0 });
            if (d.fails.length) { m.fails += 1; m.items.push({ name: `대비(${d.theme})`, n: d.n + d.borders, vis: d.n + d.borders, fails: d.fails.slice(0, 4).map((f) => `${f.k} ${f.el} '${f.text}' ${f.ratio}<${f.need} ${f.fg}/${f.bg}${f.o < 0.95 ? ' 투명도 ' + f.o : ''}`) }); }
          }
          // ★★★ R164 0-1 — 단추 글 가운데 쓸기(ctx.onMeasure 가 있으면 — ui-check --r164=btn)
          if (ctx.onMeasure) await ctx.onMeasure(P, id, en).catch((e) => console.log(`  [catalog] onMeasure ${id} ${String(e.message).slice(0, 80)}`));
          const file = await shot(P, sdir(ROOT), `cat-${eng}-${en}-${id}`);
          void file;
          res.push({ id, eng, en, st: m.fails ? '실패' : '측정', d: presentLine(m), sc: sceneLine(chk.scene) });
        };
        const tryStep = async (label, fn) => {
          try {
            await fn();
          } catch (e) {
            console.log(`  [catalog] ${eng}/${en} ${label} 멈춤: ${String(e.message).slice(0, 120)}`);
          }
        };
        // ── 첫 화면 · 창
        await tryStep('home', async () => {
          const P = await openPage(eng, en, `cat-home-${eng}-${en}`, { base: BASE });
          const st = stamp();
          await signUpApi(P, BASE, `${ctx.ACCOUNT_PREFIX}_ch${st}`.toLowerCase(), `목록${st}`.slice(0, 10));
          await P.goto(`${BASE}/`);
          await P.waitFor("document.querySelector('[data-gb-together]') !== null", 10000);
          await sleep(500);
          await measure(P, 'home');
          for (const [id, item] of [['menu', null], ['settings', 'settings'], ['profile', 'profile'], ['code', 'code'], ['logout', 'logout']]) {
            await P.tap('#gb-menu-btn');
            await P.waitFor("document.querySelector('.menu-item') !== null", 4000);
            await sleep(300);
            if (item) {
              await P.tap(`[data-menu="${item}"]`);
              await sleep(700);
            }
            await measure(P, id);
            await closeTop(P);
            await closeTop(P);
          }
          await P.tap('[data-gb-together]');
          await P.waitFor("document.querySelector('[data-gb-make]') !== null", 8000);
          await sleep(500);
          await measure(P, 'gb-list');
          // 혼자 하기
          await P.goto(`${BASE}/`);
          await P.waitFor("document.querySelector('[data-gb-solo]') !== null", 10000);
          await P.tap('[data-gb-solo]');
          await P.waitFor("document.querySelector('[data-solo-start]') !== null", 8000);
          await P.tap('[data-solo-start]');
          await P.waitFor("document.querySelector('[data-solo-q]')?.dataset.soloPhase === 'question' && !!document.querySelector('[data-solo-q] .q-text')", 20000);
          await sleep(600);
          await measure(P, 's-question' === 'x' ? '' : 'solo-q');
          await P.close();
        });
        // ── 퀴즈 방(손님)
        await tryStep('quiz', async () => {
          const r = await rig(ctx, { kind: 'quiz', n: 3, engine: eng, env: en, tag: 'cq' });
          const { M, bots, P } = r;
          await measure(P, 'lobby-guest');
          await goScene(ctx, r, 'quiz');
          await sleep(500);
          await measure(P, 'quiz-q');
          // 투표로 넘김(다른 사람 표로 넘어간 순간 내가 누름 — 사람도 만드는 길 · R143 B)
          const ep = M.epoch;
          for (const b of bots) b.emit('skip.vote', { epoch: ep, vote: true });
          await P.tap('.skip-btn');
          await P.waitFor("document.querySelector('.q-foot .next-dots') !== null", 9000);
          await sleep(300);
          await measure(P, 'quiz-skip');
          // 다음 문제 — 힌트(남은 30초)
          await P.waitFor("document.querySelector('.q-foot')?.dataset.qFoot === 'active'", 15000);
          // ★ R145 F1 — 일반 힌트가 있는 문제는 10초(남은 30초)에, 없는 문제는 초성이 25초에 열린다(Question.tsx) → 30초까지 기다린다.
          //   옛 16초 대기는 "힌트 없는 문제"가 뽑히면 0 으로 재서 실패로 셌다(V127 — 144칸 중 2 · 672칸 중 9 흔들림 · 화면 결함 아님).
          //   그래도 안 열리면 실패가 아니라 미측정(까닭과 함께).
          const hintOpen = await P.waitFor("document.querySelector('.q-hint.open') !== null", 30000);
          await sleep(400);
          if (hintOpen) await measure(P, 'quiz-hint');
          else {
            done.add('quiz-hint');
            const why = await P.evaluate("JSON.stringify({ state: document.querySelector('.room')?.dataset.state ?? null, hint: [...document.querySelectorAll('.q-hint')].map((h) => h.className).join('|'), clock: document.querySelector('.q-clock, [data-clock]')?.textContent ?? null })").catch(() => '');
            res.push({ id: 'quiz-hint', eng, en, st: '미측정', d: `30초 안에 힌트(일반 · 초성)가 안 열림 ${why}`, sc: '' });
          }
          // 정답 공개(봇이 맞힘)
          const text = await P.evaluate("document.querySelector('.q-text')?.dataset.text ?? ''");
          const ans = await ctx.withPg(async (c) => (await c.query(`SELECT qa.answer_text FROM question_answers qa JOIN questions q ON q.id = qa.question_id WHERE q.question_text = $1 ORDER BY qa.is_primary DESC, qa.id LIMIT 1`, [text])).rows[0]?.answer_text ?? '');
          bots[1].emit('chat.send', { text: ans, epoch: bots[1].epoch ?? M.epoch });
          await P.waitFor("document.querySelector('.q-foot .next-dots') !== null", 9000);
          await sleep(300);
          await measure(P, 'quiz-reveal');
          M.emit('host.forceEnd', {});
          await P.waitFor("document.querySelector('.result-card') !== null", 10000);
          await sleep(800);
          await measure(P, 'result');
          await r.close();
        });
        // ── 캐치
        await tryStep('draw', async () => {
          const r = await rig(ctx, { kind: 'draw', n: 3, engine: eng, env: en, tag: 'cd' });
          const { M, P, hId } = r;
          await goScene(ctx, r, 'guesser');
          await measure(P, 'draw-guess');
          M.emit('draw.testNextDrawer', { target: hId });
          M.emit('draw.testStep', {});
          await P.waitFor("document.querySelector('.room')?.dataset.drawPhase === 'reveal'", 8000);
          await sleep(500);
          await measure(P, 'draw-reveal');
          M.emit('draw.testStep', {});
          await P.waitFor("document.querySelector('[data-draw-canvas]')?.classList.contains('can') && document.querySelector('.room')?.dataset.drawPhase === 'draw'", 15000);
          await sleep(500);
          await measure(P, 'draw-draw');
          await P.tap('[data-draw-color-dot]');
          await P.waitFor("document.querySelector('[data-draw-color-pop]') !== null", 4000);
          await sleep(400);
          await measure(P, 'draw-colors');
          await r.close();
        });
        // ── 라이어
        await tryStep('liar', async () => {
          const r = await rig(ctx, { kind: 'liar', n: 4, engine: eng, env: en, tag: 'cl' });
          await goScene(ctx, r, 'liar-me');
          await measure(r.P, 'liar-me');
          // ★★★ R146 — "내 차례! 설명하세요" 가운데 알림(1.5초 · 그대로 두기로 함 — 찬종 12-08)이 사라진 뒤 누른다(낮은 화면에서 그 알림이 둘째 칸 위에 떠 알림이 눌렸다)
          await sleep(1900);
          await r.P.tap('.liar-cell:not(.mine)');
          await r.P.waitFor("document.querySelector('[data-liar-pop]') !== null", 4000);
          await sleep(300);
          await measure(r.P, 'liar-people');
          await r.close();
        });
        // ── 미니게임(OX)
        await tryStep('minigame', async () => {
          const r = await rig(ctx, { kind: 'quiz', n: 3, engine: eng, env: en, tag: 'cm' });
          const { M, P } = r;
          M.on('minigame.state', (v) => (M.mg = v));
          M.emit('lobby.updateSettings', { mode: 'quiz', minigameOnly: false, questionCount: 5, minigames: true, minigameKeys: ['ox'] });
          await sleep(400);
          M.emit('game.start', {});
          const skipped = new Set();
          const until = Date.now() + 70000;
          while (Date.now() < until && !(await P.evaluate("document.querySelector('.mg-card') !== null"))) {
            if (M.epoch != null && !skipped.has(M.epoch)) { skipped.add(M.epoch); M.emit('host.forceSkip', { epoch: M.epoch }); }
            await sleep(200);
          }
          const phase = () => P.evaluate("document.querySelector('.mg-card')?.dataset.phase ?? ''");
          for (let g = 0; g < 4 && (await phase()) !== 'rules'; g += 1) { M.emit('minigame.testStep', {}); await sleep(600); }
          await sleep(400);
          await measure(P, 'mg-rules');
          for (let g = 0; g < 4 && (await phase()) !== 'play'; g += 1) { M.emit('minigame.testStep', {}); await sleep(600); }
          await sleep(500);
          await measure(P, 'mg-play');
          await r.close();
        });
        // ── 미니게임(블랙잭) — 판 · 결과(찬종이 잡았던 결과 줄 · 고정 줄)
        await tryStep('blackjack', async () => {
          const r = await rig(ctx, { kind: 'quiz', n: 4, engine: eng, env: en, tag: 'cb' });
          const { M, P } = r;
          M.emit('lobby.updateSettings', { mode: 'quiz', minigameOnly: false, questionCount: 5, minigames: true, minigameKeys: ['blackjack'] });
          await sleep(400);
          M.emit('game.start', {});
          const skipped = new Set();
          const until = Date.now() + 70000;
          while (Date.now() < until && !(await P.evaluate("document.querySelector('.mg-card') !== null"))) {
            if (M.epoch != null && !skipped.has(M.epoch)) { skipped.add(M.epoch); M.emit('host.forceSkip', { epoch: M.epoch }); }
            await sleep(200);
          }
          const phase = () => P.evaluate("document.querySelector('.mg-card')?.dataset.phase ?? ''");
          for (let g = 0; g < 5 && (await phase()) !== 'play'; g += 1) { M.emit('minigame.testStep', {}); await sleep(700); }
          await sleep(900);
          await measure(P, 'bj-play');
          for (let g = 0; g < 3 && (await phase()) !== 'roundResult'; g += 1) { M.emit('minigame.testStep', {}); await sleep(1500); }
          await sleep(600 + 600 * 7);
          await measure(P, 'bj-result');
          await r.close();
        });
        for (const row of cat.rows) if (!done.has(row.id)) res.push({ id: row.id, eng, en, st: '미측정', d: '여는 길에서 멈춤(로그)', sc: '' });
      }
    }
  } finally {
    if (!ctx.keepOpen) await closeAll();
  }
  // 표
  const rows = ['| 줄 | 화면 | 엔진 | 환경 | 결과 | 걸린 것 | 장면 기록 |', '|---|---|---|---|---|---|---|'];
  for (const x of res) rows.push(`| ${x.id}${cat.rows.find((r) => r.id === x.id)?.pinned ? ' 📌' : ''} | ${cat.rows.find((r) => r.id === x.id)?.screen ?? ''} | ${x.eng} | ${x.en} | ${x.st} | ${x.st === '측정' ? '✓' : x.d} | ${x.sc} |`);
  const cnt = (st) => res.filter((x) => x.st === st).length;
  const plan = cat.rows.length * engs.length * envs.length;
  const reached = res.filter((x) => x.st !== '미측정').length;
  const head = [`화면 목록 ${T} — 예정 ${plan} / 도달 ${reached} / 측정(통과) ${cnt('측정')} / 실패 ${cnt('실패')} / 미측정 ${cnt('미측정')}`, ''];
  writeTable(tdir(ROOT), `${T}-catalog-${engs.join('+')}-${envs.join('+')}.md`, [...head, ...rows]);
  if (conLog.length) writeFileSync(path.join(tdir(ROOT), `${T}-contrast-${engs.join('+')}-${envs.join('+')}.json`), JSON.stringify(conLog));
  if (dimLog.length) writeFileSync(path.join(tdir(ROOT), `${T}-dim-${engs.join('+')}-${envs.join('+')}.json`), JSON.stringify(dimLog));
  console.log(`  [catalog] ${head[0]}`);
  record(`★★★ R143 0-5 화면 목록 — 실패 0 · 미측정 0`, cnt('실패') === 0 && cnt('미측정') === 0, head[0]);
}
