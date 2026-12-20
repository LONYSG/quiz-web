// =============================================================================
// ★★★ R164 0-1 — 앱 전체 단추 글 가운데 쓸기(`ui-check --r164=btn`) — 공통 재기 함수 = ui-check-btn-lib.mjs BTN_JS
//   ① 화면 목록(scripts/ui-catalog.json — 첫 화면 · ☰ · 설정 · 프로필 · 코드 · 로그아웃 · 공방 목록 · 대기실 · 퀴즈 문제/힌트/넘김/공개/결과 ·
//      캐치 맞히기/그리기/색/공개 · 라이어 · 미니게임 · 블랙잭 · 혼자 하기 문제) — catalogFlow 의 장면마다 ctx.onMeasure
//   ② 그 밖: 로그인 전 첫 화면(시안 a) · 로그인 · 회원가입 · 손님 시작 → 손님 홈 · 손님 가입 안내 창 · 포인트샵 · 방 만들기 창 → 방장 대기실 ·
//      나가기 묻는 창 · 노래(듣는 중 · 공개) · 라이어 단계 전부(설명 · 토론 · 투표 · 변론 · 최종 · 판정 · 추측 · 결과) · 캐치 제시어 변경
//   · 환경 R164_BTN_ENVS(기본 pc,pc-fhd,pc-qhd,m360s,m390) · 엔진 chromium · 누른 뒤(disabled)는 장면 안 단추가 이미 그 꼴이면 같이 잰다
// =============================================================================
import { openPage, signUpApi } from './ui-check-pw.mjs';
import { longNick } from './ui-check-r145.mjs';

const listOr = (k, def) => (process.env[k] ? process.env[k].split(',') : def);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const stamp = () => Date.now().toString(36).slice(-5);

export async function btnFlow(ctx, { sweep, shot, sdir }) {
  const { BASE } = ctx;
  const envs = listOr('R164_BTN_ENVS', ['pc', 'pc-fhd', 'pc-qhd', 'm360s', 'm390']);
  const parts = listOr('R164_BTN_PARTS', ['catalog', 'extra']);
  const log = (m) => console.log(`  [r164 btn] ${m}`);
  const step = async (label, fn) => { try { await fn(); } catch (e) { log(`${label} 멈춤: ${String(e.message).slice(0, 140)}`); } };
  const look = async (P, scene, env) => { const n = await sweep(P, scene, env); if (n) await shot(P, sdir('btn'), `${scene}-${env}`).catch(() => {}); };

  // ① 화면 목록
  if (parts.includes('catalog')) {
    const m = await import('./ui-check-r143.mjs');
    process.env.R147_DIM ??= '0';
    await m.catalogFlow({ ...ctx, onMeasure: (P, id, en) => look(P, `cat:${id}`, en) }, { env: envs.join(','), engine: 'chromium' });
  }
  if (!parts.includes('extra')) return;
  const { rig, goScene } = await import('./ui-check-r143.mjs');
  for (const env of envs) {
    // ② 로그인 전 · 손님
    await step(`${env} 첫 화면`, async () => {
      const P = await openPage('chromium', env, `r164b-first-${env}`, { base: BASE });
      try {
        await P.goto(`${BASE}/`);
        await P.waitFor("document.querySelector('[data-first-start]') !== null", 10000);
        await sleep(500);
        await look(P, 'first', env);
        await P.evaluate("document.querySelector('[data-first-login]')?.click()");
        await sleep(600);
        await look(P, 'login', env);
        await P.goto(`${BASE}/`);
        await P.waitFor("document.querySelector('[data-first-signup]') !== null", 10000);
        await P.evaluate("document.querySelector('[data-first-signup]')?.click()");
        await sleep(600);
        await look(P, 'signup', env);
        // 손님으로 시작 → 손님 홈 → 가입 안내 창(포인트샵을 누름)
        await P.goto(`${BASE}/`);
        await P.waitFor("document.querySelector('[data-first-start]') !== null", 10000);
        await P.evaluate("document.querySelector('[data-first-start]')?.click()");
        if (await P.waitFor("document.querySelector('[data-gb-together]') !== null", 10000)) {
          await sleep(700);
          await P.evaluate("document.querySelectorAll('.toast, .grant-toast').forEach((t) => t.remove())");
          await look(P, 'guest-home', env);
          await P.evaluate("document.querySelector('#gb-menu-btn')?.click()");
          await sleep(400);
          await P.evaluate("document.querySelector('[data-menu-shop]')?.click()");
          await sleep(800);
          await look(P, 'guest-gate', env);
        }
      } finally { await P.close(); }
    });
    // 회원 — 포인트샵 · 방 만들기 창 → 방장 대기실 · 나가기 묻는 창
    await step(`${env} 회원`, async () => {
      const P = await openPage('chromium', env, `r164b-mem-${env}`, { base: BASE });
      try {
        const st = stamp();
        await signUpApi(P, BASE, `${ctx.ACCOUNT_PREFIX}_b4${st}`.toLowerCase(), longNick());
        await P.goto(`${BASE}/`);
        await P.waitFor("document.querySelector('[data-gb-together]') !== null", 10000);
        await sleep(600);
        await P.evaluate("document.querySelectorAll('.toast, .grant-toast').forEach((t) => t.remove())");
        await P.evaluate("document.querySelector('#gb-menu-btn')?.click()");
        await sleep(400);
        await P.evaluate("document.querySelector('[data-menu-shop]')?.click()");
        await sleep(900);
        await look(P, 'shop', env);
        await P.pw.keyboard.press('Escape');
        await sleep(400);
        await P.evaluate("document.querySelector('[data-gb-me]')?.click()");
        await sleep(700);
        await look(P, 'person-card', env);
        await P.pw.keyboard.press('Escape');
        await sleep(400);
        await P.evaluate("document.querySelector('[data-gb-together]')?.click()");
        await P.waitFor("document.querySelector('[data-gb-make]') !== null", 8000);
        await P.evaluate("document.querySelector('[data-gb-make]')?.click()");
        await sleep(800);
        await look(P, 'make-room', env);
        await P.evaluate("document.querySelector('[data-gb-create]')?.click()");
        if (await P.waitFor("document.querySelector('.stage') !== null", 10000)) {
          await sleep(900);
          await P.evaluate("document.querySelectorAll('.toast').forEach((t) => t.remove())");
          await look(P, 'lobby-host', env);
          // 나가기 묻는 창 — 방 머리의 뒤로/나가기
          await P.pw.keyboard.press('Alt+X');
          await sleep(800);
          await look(P, 'leave-ask', env);
        }
      } finally { await P.close(); }
    });
    // 노래
    await step(`${env} 노래`, async () => {
      const r = await rig(ctx, { kind: 'quiz', n: 3, engine: 'chromium', env, tag: 'b4s' });
      try {
        r.M.emit('lobby.updateSettings', { mode: 'song', minigameOnly: false, minigames: false, questionCount: 5 });
        await sleep(400);
        r.M.emit('game.start', {});
        if (!(await r.P.waitFor("document.querySelector('.question-card .song-play') !== null", 25000))) throw new Error('노래 판 안 열림');
        r.M.emit('host.transfer', { accountId: r.hId });
        await r.P.waitFor("document.querySelector('button.host-next') !== null", 8000);
        await sleep(2500);
        await look(r.P, 'song-listen', env);
        if (await r.P.waitFor("document.querySelector('.action-bar.q-foot')?.dataset.qFoot === 'resolved'", 45000)) { await sleep(1200); await look(r.P, 'song-reveal', env); }
      } finally { await r.close(); }
    });
    // 캐치 그리는 사람 — 제시어 변경
    await step(`${env} 캐치`, async () => {
      const r = await rig(ctx, { kind: 'draw', n: 3, engine: 'chromium', env, tag: 'b4d' });
      try {
        await goScene(ctx, r, 'drawer');
        await look(r.P, 'draw-drawer', env);
        await r.P.evaluate("document.querySelector('[data-draw-reroll], .draw-reroll')?.click()");
        await sleep(600);
        await look(r.P, 'draw-reroll', env);
      } finally { await r.close(); }
    });
    // 라이어 단계 전부(사람 = 방장 · 첫 차례)
    await step(`${env} 라이어`, async () => {
      const { room157, walkTo } = await import('./ui-check-r157.mjs');
      const R = await room157(ctx, { eng: 'chromium', env, N: 4, role: 'host', laps: 1, mode: 'basic', rounds: 1 });
      try {
        const seen = new Set();
        for (const want of ['describe', 'discuss', 'vote', 'defense', 'final', 'verdict', 'guess', 'reveal']) {
          try {
            const v = await walkTo(R, want);
            if (!v || seen.has(v.phase)) continue;
            seen.add(v.phase);
            await sleep(500);
            await look(R.P, `liar-${v.phase}`, env);
          } catch (e) { log(`${env} 라이어 ${want} 못 감: ${String(e.message).slice(0, 60)}`); }
        }
      } finally { await R.close(); }
    });
  }
}
