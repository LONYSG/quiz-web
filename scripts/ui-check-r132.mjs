// =============================================================================
// ★★ R132 — `node scripts/ui-check.mjs --r132[=scroll|room|screens]` · SHOT_DIR=r132
//   서버 스위치: GONGBANG=1 SOLO=1 BELT=1 SOLO_TEST_TIME_MS=20000 (코드 방 = GONGBANG 없이 한 번 더 — 그때는 방 대기만)
//   room    — A: 방 대기 화면의 상태 전부 × 크기 11 × 테마 둘(scrollGate · R130) · 주 단추 아래 끝 표
//   screens — B: 아직 크기 11 로 안 잰 화면(첫 화면 · 가입 · 로그인 · 공방 목록 · 방 만들기 · 퀴즈 판 · 결과 · 미니게임 · 라이어 · 캐치 · 끊김 …)
//   scroll  — room + screens(이 표 전체가 게이트)
//   R132_SIG=<tag> — 높은 화면(1536×864 · 1920×1080 · 360×740 · 390×844 · 430×932)의 방 대기 요소 자리 · 계산된 값을 tmp/r132/sig-<tag>.json 에
//   R132_SIG_BASE=<tag> — 그 파일과 같은지(A-3 "높은 화면 그대로") 게이트
//   R132_STATES=이름,이름 · R130_SIZES=pc,m360s 로 좁혀 돌린다
// =============================================================================
import path from 'node:path';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { GATE_SIZES, measure, gateOk, spare, rowsTable, PROBE_JS } from './ui-check-r130.mjs';

const TALL = new Set(['lap', 'fhd', 'm360', 'm390', 'm430']);
/** 원래 스크롤인 칸(그 칸 안 스크롤이 맞다) — 채팅 목록 · 방 목록 · 지난 판 목록 */
export const ORIGINAL_SCROLL = ['chat-log', 'dir-list', 'gb-list', 'fb-list', 'people-list', 'social-list', 'notices-list', 'ach-all', 'wrong-list',
  // ★★ R134 — 휴대폰 미니게임 판 결과 순위표 · 문항별 정리 · 답 목록(판 칸이 모자라면 그 칸 안에서 — PC 결과 순위 R066 · R102 와 같은 뜻 · docs/10 89장)
  'mg-table', 'ox-answers', 'choice-answers', 'which-summary', 'many-people', 'order-answer', 'wp-table', 'topic-missed'];

async function botLogin(BASE, loginId, nickname) {
  let res = await fetch(`${BASE}/api/auth/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId, password: 'uic1234', nickname }) });
  if (res.status !== 200) res = await fetch(`${BASE}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId, password: 'uic1234' }) });
  const cookie = (res.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).find((c) => /^qw_session[^=]*=/.test(c)) ?? '';
  return { cookie };
}

function sizesOf() {
  return process.env.R130_SIZES ? GATE_SIZES.filter((z) => process.env.R130_SIZES.split(',').includes(z.n)) : GATE_SIZES;
}

/** 높은 화면 비교용 — 방 대기 화면 요소의 자리 · 크기 · 여백(계산된 값) */
const SIG_JS = `JSON.stringify((() => {
  const pick = ['.room-head', '.lobby-card', '.settings', '.settings > *', '[data-start-btn]', '.start-area', '.start-wait', '.chat-card', '.chat-log', '.chat-foot', '.seats', '.center', '.stage', '.countdown-box'];
  const out = {};
  for (const sel of pick) {
    [...document.querySelectorAll(sel)].forEach((e, i) => {
      if (!e.getClientRects().length) return;
      const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
      out[sel + '#' + i] = [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height), cs.paddingTop, cs.paddingBottom, cs.rowGap, cs.marginTop, cs.fontSize].join(' ');
    });
  }
  return out;
})())`;

// ─────────────────────────────────────────────────────────────────────────────
export async function r132Flow(ctx, part = 'scroll') {
  const site = await (await fetch(`${ctx.BASE}/api/site`)).json();
  const rows = [];
  const results = [];
  if (part === 'scroll' || part === 'room') await roomPart(ctx, site, rows, results);
  if ((part === 'scroll' || part === 'screens') && site.gongbang) {
    const m = await import('./ui-check-r132-screens.mjs');
    await m.screensPart(ctx, site, rows, results);
  }
  const dir = path.join(ctx.ROOT, 'tmp', 'r132');
  mkdirSync(dir, { recursive: true });
  const tag = process.env.R132_TAG ?? (site.gongbang ? part : `${part}-code`);
  writeFileSync(path.join(dir, `scroll-${tag}.md`), rowsTable(rows) + '\n');
  writeFileSync(path.join(dir, `scroll-${tag}.json`), JSON.stringify(rows, null, 1));
  // 화면 × 가장 빠듯한 곳 요약
  const byLabel = new Map();
  for (const r of rows) {
    const cur = byLabel.get(r.label);
    if (!cur || r.spare < cur.spare) byLabel.set(r.label, r);
  }
  const sum = ['| 화면 · 상태 | 판정 | 가장 빠듯한 곳 | 남는 px | 안쪽 스크롤 |', '|---|---|---|---|---|'];
  for (const [label, r] of byLabel) {
    const bad = rows.filter((x) => x.label === label && !x.ok).length;
    sum.push(`| ${label} | ${bad ? `FAIL ${bad}` : '통과'} | ${r.size} ${r.theme} | ${r.spare} | ${r.inner || '-'} |`);
  }
  writeFileSync(path.join(dir, `summary-${tag}.md`), sum.join('\n') + '\n');
  console.log(`  ★ R132 표 → tmp/r132/scroll-${tag}.md · summary-${tag}.md (${rows.length}줄)`);
}

// ─────────────────────────────────────────────────────────────────────────────
// A — 방 대기 화면
async function roomPart(ctx, site, rows) {
  const { browser, BASE, sleep, record, signUp, newPage, touchDevice, setTheme, realType, realClick, snap, ACCOUNT_PREFIX, ROOT } = ctx;
  const { io: ioc } = await import('socket.io-client');
  const short = String(ACCOUNT_PREFIX).slice(-4);
  const code = !site.gongbang;
  const sfx = code ? 'c' : 'g';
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
  // 방장 = 이 쪽 화면(P) · 손님 = 화면(G) · 나머지 = 봇
  const P = await newPage(browser, `r132h${sfx}`, true);
  await touchDevice(P, 1280, 720, false);
  await signUp(P, `r132h${sfx}`, `방장${short}${sfx}`);
  let roomCode;
  if (code) {
    await P.waitFor("document.querySelector('.card input') !== null", 8000);
    await P.setInput('.card input', '대기 화면 검사 방');
    await sleep(150);
    await P.click('만들기');
  } else {
    await P.waitFor("document.querySelector('[data-gb-home]') !== null", 8000);
    await sleep(500);
    await realClick(P, '.gb-make');
    await P.waitFor("document.querySelector('[data-gb-title]') !== null", 5000);
    await realType(P, '[data-gb-title]', '대기 화면 검사 방');
    await realClick(P, '.modal .gb-wide');
  }
  await P.waitFor("location.pathname.startsWith('/r/') && document.querySelector('.stage') !== null", 10000);
  roomCode = await P.evaluate("location.pathname.split('/')[2]");
  const G = await newPage(browser, `r132g${sfx}`, true);
  await touchDevice(G, 1280, 720, false);
  await signUp(G, `r132g${sfx}`, `손님${short}${sfx}`);

  const bots = [];
  const addBots = async (n) => {
    while (bots.length < n) {
      const i = bots.length;
      const b = await botLogin(BASE, `${ACCOUNT_PREFIX}_r132b${sfx}${i}`.toLowerCase(), `봇${i}${short}${sfx}`);
      const s = await connect(b.cookie);
      s.emit('room.join', { roomId: roomCode });
      await sleep(500);
      bots.push(s);
    }
  };
  const chatFill = async () => {
    for (let round = 0; round < 4; round += 1) {
      for (const [i, s] of bots.entries()) s.emit('chat.send', { text: `대기 중 채팅 ${round + 1}-${i + 1} 이런저런 이야기를 길게 써 봅니다`, epoch: null });
      await sleep(250);
    }
    await sleep(600);
  };
  const clickP = async (sel) => {
    const ok = await P.evaluate(`(() => { const b = document.querySelector(${JSON.stringify(sel)}); if (!b || b.disabled) return false; b.click(); return true; })()`);
    await sleep(500);
    return ok;
  };
  const setCount = async (n) => {
    await P.setInput('.settings .count-input:not(.mg-rounds-input)', String(n));
    await sleep(700);
  };
  /** ★★★ R135 E — 방식 · 대결 · 미니게임 · 분야는 "방 설정" 창 안(요약 칸이 연다 · 코드 방의 방식 줄은 카드에 그대로) */
  const clickSet = async (sel) => {
    const here = await P.evaluate(`(() => { const b = document.querySelector(${JSON.stringify(sel)}); return !!(b && b.getClientRects().length); })()`);
    let opened = false;
    if (!here && (await P.evaluate("document.querySelector('[data-sum]') !== null"))) {
      await P.evaluate("document.querySelector('[data-sum]')?.click()");
      await P.waitFor("document.querySelector('.set-sheet') !== null", 3000).catch(() => false);
      await sleep(300);
      opened = true;
    }
    const ok = await clickP(sel);
    if (opened) {
      await P.evaluate("document.querySelector('.set-sheet .sheet-close')?.click()");
      await sleep(300);
    }
    return ok;
  };
  const mgCheck = async (want) => {
    if (!(await P.evaluate("document.querySelector('[data-sum=\"mg\"]') !== null || document.querySelector('.mg-set-row') !== null"))) return;
    const now = await P.evaluate("(document.querySelector('[data-sum=\"mg\"] b')?.innerText ?? '').trim()");
    if ((now !== '끔' && now !== '') === want) return; // ★ R138 D — 켠 값은 '켬' 또는 'n개'
    await clickSet('.mg-set-row .switch input');
  };
  /** ★★★ R135 D-3 · G — 방 종류는 방 관리(휴대폰 ☰ · PC ⚙ 탭) "방 종류 ›" */
  const toKind = async (k) => {
    if (code) {
      await clickP(`[data-mode="${k === 'draw' ? 'draw' : k}"]`);
      return;
    }
    if (await P.evaluate(`document.querySelector('.room-head')?.dataset.roomKind === '${k}'`)) return;
    if (await P.evaluate("document.documentElement.classList.contains('ui-mobile')")) await clickP('#menu-btn');
    else {
      await clickP('[data-gear-btn]');
      await clickP('[data-gear-tab="manage"]');
    }
    await clickP('[data-manage="kind"]');
    await P.waitFor('document.querySelector("[data-gb-mode-pop]") !== null', 3000);
    await clickP(`[data-gb-mode-pop] [data-kind="${k}"]`);
    await clickP('[data-gb-mode-go]');
    await sleep(500);
  };
  const toMode = async (m) => {
    await toKind('quiz');
    if (await P.evaluate(`document.querySelector('.settings')?.dataset.settingsMode === '${m}'`)) return;
    await clickSet(`[data-mode="${m}"]`);
  };
  const team = async (on) => {
    const now = await P.evaluate("(document.querySelector('[data-sum=\"team\"] b')?.innerText ?? '').trim()");
    if (now && (now === '팀전') === on) return;
    await clickSet(on ? '[data-team-toggle]' : '[data-team-solo]');
  };
  const songOn = !(site.hidden?.modes ?? []).includes('song');

  const openRoom = (page) => async () => {
    await page.goto(`${BASE}/r/${roomCode}`);
    await page.waitFor("document.querySelector('.stage') !== null && document.querySelector('.lobby-card') !== null", 10000);
    await sleep(500);
  };
  // 카운트다운(5초) — 먼저 앞 카운트다운을 취소하고(새로 읽기 전에 · 5초가 지나 판이 시작되지 않게) 그 화면만 새로 읽은 뒤 시작
  const countdownOpen = (page) => async () => {
    await cancelCountdown();
    await openRoom(page)();
    await P.waitFor("document.querySelector('[data-start-btn]') !== null", 5000);
    await clickP('[data-start-btn]');
    await page.waitFor("document.querySelector('.room')?.dataset.state === 'COUNTDOWN'", 4000);
    await sleep(300);
  };
  async function cancelCountdown() {
    const had = await P.evaluate("(() => { const b = [...document.querySelectorAll('.countdown-box button')].find((x) => x.innerText.includes('취소')); if (b) b.click(); return Boolean(b); })()");
    if (had) await P.waitFor("document.querySelector('.room')?.dataset.state === 'LOBBY'", 4000);
    await sleep(300);
  }

  // 상태 목록 — 코드에서 꼴이 달라지는 것(GameSettings · Lobby): 방장/손님 · 종류(퀴즈 · 미니게임만 · 노래 · 캐치 · 라이어) · 대결(개인/팀) · 미니게임 포함 · 문제 모자람 · 카운트다운 · 사람 1/8 · 채팅
  const S = [];
  const H = (label, setup, extra = {}) => S.push({ label: `방장 · ${label}`, page: P, primary: '[data-start-btn]', setup, ...extra });
  const Gs = (label, setup, extra = {}) => S.push({ label: `손님 · ${label}`, page: G, primary: '.start-wait', setup, ...extra });
  H('퀴즈 · 1명', async () => { await toMode('quiz'); await team(false); await mgCheck(false); await setCount(20); });
  H('퀴즈 · 미니게임 포함', async () => mgCheck(true));
  H('퀴즈 · 팀전 · 1명(시작 막힘 줄)', async () => { await mgCheck(false); await team(true); });
  H('퀴즈 · 팀전 + 미니게임 포함 + 문제 수 200(가장 긴)', async () => { await team(true); await mgCheck(true); await setCount(200); });
  H('미니게임만', async () => { await setCount(20); await team(false); await toMode('minigame'); });
  if (songOn) H('노래', async () => toMode('song'));
  H('캐치마인드 · 1명(인원 막힘 줄)', async () => toKind('draw'));
  H('라이어 · 1명', async () => toKind('liar'));
  // 설정 카드 안 알림 줄(조건이 맞을 때만 뜬다) — 분야 하나 + 200(문제 모자람) · 마지막 분야 끄기 · 미니게임 포함 + 문제 3(미니게임 안 나옴) · 문제 수 비움(잘못된 값)
  // ★ R133 — 분야는 창 안(PC = 분야 줄 · 휴대폰 = "자세히" 줄이 연다) — 고르기 전에 연다 · 다 고른 뒤 닫는다
  const openTopics = async () => {
    if (await P.evaluate("document.querySelector('[data-topic]') !== null")) return;
    // ★★★ R135 E-2 — 요약 칸 "분야" → 방 설정 창 · "전체" 스위치가 켜져 있으면 꺼서 목록을 편다(끄기만으로는 안 보낸다)
    await P.evaluate("document.querySelector('[data-sum=\"topics\"]')?.click()");
    await P.waitFor("document.querySelector('[data-topic-all]') !== null", 3000);
    if (!(await P.evaluate("document.querySelector('[data-topic]') !== null"))) await P.evaluate("document.querySelector('[data-topic-all]')?.click()");
    await P.waitFor("document.querySelector('[data-topic]') !== null", 3000);
    await sleep(250);
  };
  const closeTopics = async () => {
    await P.evaluate("document.querySelector('.sheet .sheet-close, .sheet .popup-close')?.click()");
    await sleep(300);
  };
  const oneTopic = async (keep) => {
    await openTopics();
    const js = `(() => { for (const b of document.querySelectorAll('[data-topic]')) if (b.dataset.topic !== ${JSON.stringify(keep)} && b.getAttribute('aria-pressed') === 'true') { b.click(); return true; } return false; })()`;
    for (let i = 0; i < 10 && (await P.evaluate(js)); i += 1) await sleep(450);
    await sleep(500);
    await closeTopics();
  };
  // 화면에만 있는 상태(서버로 안 감 — 다시 읽으면 사라진다): 크기마다 다시 읽은 뒤 다시 건다
  const reopenWith = (act) => async () => {
    await openRoom(P)();
    await act();
  };
  const lastTopicAct = async () => {
    await openTopics();
    // 켜진 분야를 하나만 남기고(앞 상태가 몇 개를 켜 두었든) 그 하나를 다시 누른다 → "하나는 남겨야" 안내
    const on = JSON.parse(await P.evaluate("JSON.stringify([...document.querySelectorAll('[data-topic][aria-pressed=\"true\"]')].map((b) => b.dataset.topic))"));
    for (const t of on.slice(1)) {
      await P.evaluate(`document.querySelector('[data-topic=${JSON.stringify(t)}]')?.click()`);
      await sleep(350);
    }
    await P.evaluate(`document.querySelector('[data-topic=${JSON.stringify(on[0])}]')?.click()`);
    await sleep(400);
  };
  const emptyCountAct = async () => {
    await P.setInput('.settings .count-input:not(.mg-rounds-input)', '');
    await sleep(500);
  };
  const allTopics = async () => {
    await openTopics();
    await P.evaluate("(() => { const s = document.querySelector('[data-topic-all]'); if (s && !s.checked) s.click(); })()");
    await sleep(600);
    await closeTopics();
  };
  const smallTopic = async () => {
    await openTopics();
    return P.evaluate("[...document.querySelectorAll('[data-topic]')].map((b) => b.dataset.topic).pop()");
  };
  // 문제 모자람: 분야 하나 + 고급에서 "최대 (N)" 이 200 보다 작은 분야를 찾아 N+1 로(시험 DB 에서 고를 수 있는 수보다 많게)
  // ★★ R134 D-3 — 시험 DB 는 분야마다 200 문제가 넘어 이 상태를 못 만들었다(R132 · R135) → 이 실행의 계정 전부가 "이미 본 문제"를
  //   분류마다 둘만 남기고 넣는다(낼 수 있는 수 = 참가자 전원이 본 문제를 뺀 수 — countAvailableQuestions) · 다 재면 지운다(after) · 계정을 지우면 같이 지워진다(ON DELETE CASCADE)
  const SEEN_SQL = `INSERT INTO question_experiences (account_id, question_id)
    SELECT a.id, q.id FROM accounts a
      JOIN (SELECT id FROM (SELECT q.id, row_number() OVER (PARTITION BY q.category_id ORDER BY q.id) AS rn
                              FROM questions q WHERE q.status = 'approved' AND q.is_active AND q.question_type = 'short_answer') x WHERE rn > 2) q ON true
     WHERE a.login_id LIKE $1
    ON CONFLICT DO NOTHING`;
  const seedSeen = async () => ctx.withPg(async (c) => (await c.query(SEEN_SQL, [`${String(ACCOUNT_PREFIX).toLowerCase()}%`])).rowCount);
  const unseedSeen = async () => ctx.withPg(async (c) => (await c.query(`DELETE FROM question_experiences WHERE first_game_id IS NULL AND account_id IN (SELECT id FROM accounts WHERE login_id LIKE $1)`, [`${String(ACCOUNT_PREFIX).toLowerCase()}%`])).rowCount);
  const shortage = async () => {
    const n0 = await seedSeen();
    console.log(`  · R134 D-3 — 본 문제 씨앗 ${n0}줄(분류마다 둘만 남김)`);
    await toMode('quiz');
    await team(false);
    await mgCheck(false);
    await clickP('[data-level="advanced"]');
    await openTopics();
    const topicsAll = await P.evaluate("JSON.stringify([...document.querySelectorAll('[data-topic]')].map((b) => b.dataset.topic))");
    await closeTopics();
    for (const t of JSON.parse(topicsAll).reverse()) {
      await allTopics();
      await oneTopic(t);
      const n = Number(await P.evaluate("(([...document.querySelectorAll('.settings .preset')].find((b) => b.innerText.startsWith('최대'))?.innerText ?? '').match(/\\d+/) ?? ['0'])[0]"));
      if (n > 0 && n < 200) {
        await setCount(n + 1);
        return;
      }
    }
  };
  H('퀴즈 · 분야 하나 + 고급 + 낼 수 있는 수보다 많이(문제 모자람 알림)', shortage, {
    ready: "document.querySelector('[data-notice=\"avail\"], .avail-line') !== null",
    after: async () => {
      const n = await unseedSeen();
      console.log(`  · R134 D-3 — 본 문제 씨앗 지움 ${n}줄`);
      await allTopics();
    },
  });
  H('퀴즈 · 마지막 분야 끄기(알림)', async () => setCount(20), { open: reopenWith(lastTopicAct), ready: "document.querySelector('[data-notice-for=\"last-topic\"]') !== null" /* ★ R133 — 안내는 분야 창 안 */ });
  H('퀴즈 · 미니게임 포함 + 문제 수 3(미니게임 안 나옴 알림)', async () => { await allTopics(); await clickP('[data-level="intermediate"]'); await mgCheck(true); await setCount(3); }, { ready: "[...document.querySelectorAll('.settings .notice-line')].some((e) => e.innerText.includes('5개 이상'))" });
  H('퀴즈 · 문제 수 비움(잘못된 값 알림)', async () => mgCheck(false), { open: reopenWith(emptyCountAct), ready: "[...document.querySelectorAll('.settings .notice-line')].some((e) => e.innerText.trim().length > 0 && e.classList.contains('tone-bad'))" });
  H('퀴즈 · 8명 · 채팅 가득', async () => { await toMode('quiz'); await team(false); await mgCheck(false); await setCount(20); await addBots(7); await chatFill(); });
  H('퀴즈 · 8명 · 팀전 · 채팅', async () => { await team(true); await clickP('[data-team-auto]'); });
  H('라이어 · 8명 · 채팅', async () => { await team(false); await toKind('liar'); });
  H('캐치마인드 · 8명', async () => toKind('draw'));
  // 머리 줄에 [지난 판] 단추가 붙는 꼴(내가 참가한 끝난 판이 있을 때 — R131 이 390×660 에서 본 4px) — DB 에 끝난 판 하나(R131 setupExtra 와 같은 길)
  H('퀴즈 · 8명 · 팀전 + 미니게임 포함 + 200 + 지난 판 단추(가장 긴 머리 줄)', async () => {
    await ctx.withPg(async (c) => {
      const me = (await c.query(`SELECT id FROM accounts WHERE login_id = $1`, [`${ACCOUNT_PREFIX}_r132h${sfx}`.toLowerCase()])).rows[0]?.id;
      const room = (await c.query(`SELECT id FROM rooms WHERE created_by = $1 ORDER BY created_at DESC LIMIT 1`, [me])).rows[0]?.id;
      const g = (await c.query(`INSERT INTO games (room_id, started_at, ended_at, end_reason, setting_question_count, setting_start_mode, planned_question_count, ended_question_count) VALUES ($1, now() - interval '10 minutes', now() - interval '5 minutes', 'completed', 10, 'instant', 3, 3) RETURNING id`, [room])).rows[0].id;
      await c.query(`INSERT INTO game_players (game_id, account_id, color_index, final_score, final_rank) VALUES ($1, $2, 0, 2, 1)`, [g, me]);
      const qs = (await c.query(`SELECT id FROM questions WHERE is_active ORDER BY id LIMIT 3`)).rows;
      for (const [i, q] of qs.entries()) await c.query(`INSERT INTO game_questions (game_id, question_index, question_id, epoch, started_at, resolved_at, resolution) VALUES ($1, $2, $3, 1, now() - interval '9 minutes', now() - interval '8 minutes', 'timeout')`, [g, i + 1, q.id]);
    });
    await toMode('quiz');
    await team(true);
    await mgCheck(true);
    await setCount(200);
  }, { ready: "document.querySelector('#feedback-last-btn') !== null" /* ★ R133 — 모바일은 막대에서 숨김(☰ 안 줄) → 단추가 DOM 에 있는지로 */ });
  H('퀴즈 · 카운트다운', async () => { await toMode('quiz'); }, { primary: '.start-area button', open: countdownOpen(P), after: cancelCountdown });
  // 손님 — 봇 하나를 빼고 G 를 넣는다(정원 8)
  Gs('퀴즈 · 8명 · 채팅', async () => {
    const b = bots.pop();
    b.emit('room.leave', {});
    await sleep(600);
    b.close();
    // 앞 상태(지난 판 · 카운트다운)가 켠 설정을 되돌린다 — 손님 첫 꼴 = 퀴즈 · 개인전 · 미니게임 끔 · 20문제(고치기 전 표와 같은 상태)
    await toMode('quiz');
    await team(false);
    await mgCheck(false);
    await setCount(20);
    await openRoom(G)();
    await chatFill();
  });
  Gs('퀴즈 · 팀전', async () => team(true));
  Gs('퀴즈 · 미니게임 포함 + 문제 모자람', async () => { await team(false); await mgCheck(true); await setCount(200); });
  Gs('미니게임만', async () => { await setCount(20); await mgCheck(false); await toMode('minigame'); });
  if (songOn) Gs('노래', async () => toMode('song'));
  Gs('캐치마인드', async () => toKind('draw'));
  Gs('라이어', async () => toKind('liar'));
  Gs('퀴즈 · 카운트다운', async () => toMode('quiz'), { primary: '.start-area .countdown-box, .start-area', open: countdownOpen(G), after: cancelCountdown });

  const only = process.env.R132_STATES ? process.env.R132_STATES.split(',') : null;
  const sigTag = process.env.R132_SIG;
  const sigBase = process.env.R132_SIG_BASE ? JSON.parse(readFileSync(path.join(ROOT, 'tmp', 'r132', `sig-${process.env.R132_SIG_BASE}${code ? '-code' : ''}.json`), 'utf8')) : null;
  const sig = {};
  const sigBad = [];
  const titleCut = new Set();
  const shots = !process.env.R130_NO_SHOTS;
  for (const st of S) {
    try {
      // ★ R133 — 휴대폰 방 설정은 방식 · 대결 · 분야 · 미니게임이 "자세히" 창 안이다 → 설정을 바꾸는 준비는 PC 크기(줄이 다 보인다)에서
      await touchDevice(P, 1280, 720, false);
      await touchDevice(G, 1280, 720, false);
      await sleep(300);
      await st.setup();
    } catch (e) {
      record(`★★ R132 방 대기 — ${st.label} 준비`, false, String(e?.message ?? e));
      continue;
    }
    const lab = `${code ? '코드 방' : '공방'} · ${st.label}`;
    if (only && !only.some((o) => lab.includes(o))) continue;
    const open = st.open ?? openRoom(st.page);
    const bad = [];
    for (const sz of sizesOf()) {
      await touchDevice(st.page, sz.w, sz.h, !sz.pc);
      await open();
      if (st.ready && !(await st.page.waitFor(st.ready, 5000))) bad.push(`${sz.w}×${sz.h}: 상태가 안 됨(${st.ready.slice(0, 40)})`);
      for (const t of ['pastel', 'night']) {
        await setTheme(st.page, t);
        await sleep(150);
        const m = await measure(st.page, st.primary);
        // 방 제목(모바일 두 줄까지 · 그 너머 줄임 — R039 판단 규칙)은 게이트에서 빼고 따로 적는다(머리 줄 단추가 많으면 제목 칸이 좁아진다 — 보고 "덤")
        const tcut = (m.cut ?? []).filter((c) => c.includes('"대기 화면 검사 방'));
        if (tcut.length) titleCut.add(`${sz.w}×${sz.h} ${st.label}`);
        m.cut = (m.cut ?? []).filter((c) => !c.includes('"대기 화면 검사 방'));
        const ok = gateOk(m, ORIGINAL_SCROLL);
        if (process.env.R130_PROBE && t === 'pastel' && !ok) console.log(`  · ${lab} ${sz.w}×${sz.h}\n${await st.page.evaluate(PROBE_JS(st.primary.split(',')[0]))}`);
        if (process.env.R132_DUMP && t === 'pastel') console.log(`  · ${lab} ${sz.w}×${sz.h} 줄 높이: ` + (await st.page.evaluate(`[...document.querySelectorAll('.room-head, .lobby-card > *, .settings > *, .chat-card, .chat-card > *')].filter((e) => e.getClientRects().length).map((e) => { const r = e.getBoundingClientRect(); return (typeof e.className === 'string' ? e.className.split(/\\s+/).slice(0, 2).join('.') : e.tagName) + ' ' + Math.round(r.top) + '+' + Math.round(r.height); }).join(' | ')`)));
        rows.push({ label: lab, size: `${sz.w}×${sz.h}`, theme: t, sh: m.sh, ih: m.ih, primary: m.primary, spare: spare(m), clippedBy: m.clippedBy, inner: m.inner.join(' ; ') + ((m.cut ?? []).length ? ' 말줄임 ' + m.cut.join(',') : ''), ok });
        if (!ok) bad.push(`${sz.w}×${sz.h} ${t}: sh ${m.sh}/ih ${m.ih} · 단추 ${m.primary} · 잘림 ${m.clippedBy ?? '-'} · 안쪽 ${m.inner.join(',') || '-'}${(m.cut ?? []).length ? ' · 말줄임 ' + m.cut.join(',') : ''}${(m.m135 ?? []).length ? ' · M ' + m.m135.slice(0, 4).join(' | ') : ''}`);
        if (TALL.has(sz.n) && (sigTag || sigBase) && !st.open) {
          const k = `${lab}|${sz.n}|${t}`;
          const v = JSON.parse(await st.page.evaluate(SIG_JS));
          sig[k] = v;
          if (sigBase?.[k]) {
            const diff = Object.keys({ ...v, ...sigBase[k] }).filter((x) => v[x] !== sigBase[k][x]);
            if (diff.length) sigBad.push(`${k}: ${diff.slice(0, 4).map((x) => `${x} ${sigBase[k][x] ?? '-'} → ${v[x] ?? '-'}`).join(' / ')}`);
          }
        }
      }
      if (shots && (sz.n === 'm360s' || sz.n === 'pc600' || sz.n === 'm390s' || sz.n === 'pc') && /가장 긴|8명 · 채팅 가득|손님 · 퀴즈 · 8명/.test(st.label)) {
        await setTheme(st.page, 'pastel');
        await sleep(150);
        await snap(st.page, `r132-room-${st.label.includes('손님') ? 'guest' : 'host'}-${/지난 판/.test(st.label) ? 'longhead' : /가장 긴/.test(st.label) ? 'long' : 'chat'}-${process.env.R132_SHOT_TAG ?? 'after'}-${sz.w}x${sz.h}`);
      }
    }
    if (st.after) await st.after();
    record(`★★ R132 방 대기 — ${lab} (크기 ${sizesOf().length} × 테마 2)`, bad.length === 0, bad.slice(0, 6).join(' / '));
  }
  if (sigTag) {
    mkdirSync(path.join(ROOT, 'tmp', 'r132'), { recursive: true });
    writeFileSync(path.join(ROOT, 'tmp', 'r132', `sig-${sigTag}${code ? '-code' : ''}.json`), JSON.stringify(sig, null, 1));
    console.log(`  ★ 높은 화면 값 → tmp/r132/sig-${sigTag}${code ? '-code' : ''}.json (${Object.keys(sig).length})`);
  }
  if (sigBase) record(`★★ R132 A-3 — 높은 화면(1536×864 · 1920×1080 · 360×740 · 390×844 · 430×932) 방 대기 계산된 값 그대로 (${Object.keys(sig).length})`, sigBad.length === 0, sigBad.slice(0, 8).join(' // '));
  if (titleCut.size) console.log(`  ★ (덤 · 게이트 밖) 방 제목이 두 줄로도 다 안 들어가 줄임(…): ${[...titleCut].join(' / ')}`);
  for (const s of sockets) s.close();
  P.close();
  G.close();
}
