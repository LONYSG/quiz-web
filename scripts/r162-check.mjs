// =============================================================================
// ★★★ R162 — 손님(게스트) 서버 시험(검사 DB quizweb_test · 검사 서버를 따로 띄움 · 실 서버 · dev DB 를 건드리지 않는다)
//   node scripts/r162-check.mjs            (먼저 npm run build — server/dist · shared/dist 를 부른다)
//   node scripts/r162-check.mjs --only=A   (A 서버 함수 · B HTTP/소켓 — 한 갈래만)
//
//   A. 서버 함수 직접: 이름 뽑기(다 쓰임 → 색) · 손님 판 띠 안 줌 · 포인트 못 씀(spendPoints · 뽑기) · 가입 붙이기(accountId 같음 · 포인트 ·
//      띠 · 선물) · 두 번 받기 없음(동시 둘) · 지우기(통계 그대로 · 고아 0 · 회원 하나도 안 건드림 · 바쁜 계정 건너뜀 · 최근 손님 그대로)
//   B. 검사 서버(HTTP · 소켓): [바로 시작] · 있는 접속 돌려줌 · IP 한도(1시간 10) · 막기 표 전부 · 방 들어가기 · 손님 딱지 · 방 색 ·
//      방장 넘겨받기(회원 먼저) · 차단 IP · 가입 붙이기(쿠키 새로 · 옛 쿠키 끊김 · 방에 퍼짐 · 소켓 안 끊김) · 남의 이름 · 회원 이름 바꾸기 ·
//      로그인하면 손님 버림 · 보안(손님 쿠키로 회원 API · 연타)
// =============================================================================

import pg from 'pg';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { io } from 'socket.io-client';
import { useTestDb } from './test-db.mjs';

const ONLY = process.argv.find((a) => a.startsWith('--only='))?.slice(7) ?? null;
await useTestDb('r162-check');
process.env.GONGBANG = '1';
process.env.SOLO = '1';
process.env.BELT = '1';

const shared = await import('../shared/dist/index.js');
const guest = await import('../server/dist/auth/guest.js');
const points = await import('../server/dist/db/points.js');
const soloDb = await import('../server/dist/solo/db.js');

let pass = 0;
let fail = 0;
const rows = [];
const ok = (name, cond, detail = '') => {
  if (cond) pass += 1;
  else fail += 1;
  rows.push(`| ${cond ? 'OK' : 'FAIL'} | ${name} | ${String(detail).replace(/\|/g, '/').slice(0, 160)} |`);
  console.log(`  ${cond ? 'OK  ' : 'FAIL'}  ${name}${detail ? `  — ${String(detail).slice(0, 200)}` : ''}`);
};

const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
await c.connect();
const tag = Date.now().toString(36);
const memberHash = async () => {
  const r = await c.query(`SELECT id, login_id, password_hash, nickname, created_at, prefs, solo_best, belt_step, stat_exclude, signed_up_at, is_guest FROM accounts WHERE NOT is_guest ORDER BY id`);
  return createHash('sha256').update(JSON.stringify(r.rows)).digest('hex') + ` (${r.rows.length})`;
};
const balance = async (id) => (await points.getPoints(id)).balance;
const mkGuestDb = async (nick, color = 0) =>
  (await c.query(`INSERT INTO accounts (login_id, password_hash, nickname, is_guest, guest_color, signed_up_at) VALUES (NULL, NULL, $1, true, $2, NULL) RETURNING id::text AS id`, [nick, color])).rows[0].id;
const mkMemberDb = async (login, nick) =>
  (await c.query(`INSERT INTO accounts (login_id, password_hash, nickname) VALUES ($1, 'x', $2) RETURNING id::text AS id`, [login, nick])).rows[0].id;

// ─────────────────────────────────────────────────────────────────────────────
// A. 서버 함수
// ─────────────────────────────────────────────────────────────────────────────
if (!ONLY || ONLY === 'A') {
  console.log('\n[A] 서버 함수 (검사 DB)');
  // A1 이름 — 실제 DB 로 뽑기 · 작은 표 다 쓰임
  const n1 = await guest.pickGuestName();
  ok('A1 이름 뽑기 — 살아 있는 계정과 안 겹침 · 폭 10 · 금칙어 없음', !n1.shared && shared.guestNameOk(n1.nickname) && (await c.query(`SELECT 1 FROM accounts WHERE nickname = $1`, [n1.nickname])).rowCount === 0, n1.nickname);
  const tinyA = [`검사${tag.slice(-3)}가`, `검사${tag.slice(-3)}나`];
  const tinyN = ['수달', '고래'];
  const madeTiny = [];
  for (const a of tinyA) for (const n of tinyN) madeTiny.push(await mkGuestDb(a + n, 0));
  // 이름 셋은 회원이 씀(손님 줄을 회원처럼) — 하나만 손님 이름
  await c.query(`UPDATE accounts SET is_guest = false, login_id = $2 || id, password_hash = 'x', signed_up_at = now() WHERE id = ANY($1::bigint[])`, [madeTiny.slice(0, 3), `r162m_${tag}_`]);
  const colors = new Set();
  let sameName = true;
  for (let i = 0; i < 9; i += 1) {
    const p = await guest.pickGuestName(undefined, tinyA, tinyN);
    sameName &&= p.shared && p.nickname === `${tinyA[1]}고래`;
    colors.add(p.color);
    await mkGuestDb(p.nickname, p.color);
  }
  ok('A2 작은 표 다 쓰임 → 회원 이름은 안 줌 · 같은 이름 손님 10명이 색 10개를 하나씩(새 색 없음 · --p0~p9)', sameName && colors.size === 9 && ![...colors].includes(0), `색 ${[...colors].sort().join(',')}`);

  // A3 손님 혼자 하기 — 띠를 주지 않음(최고는 남김)
  const g = await mkGuestDb(`A손님${tag}`.slice(0, 10), 3);
  const run = (await c.query(`INSERT INTO solo_runs (account_id, ramp_version, is_bot, flags) VALUES ($1, 1, false, '{}'::jsonb) RETURNING id::text AS id`, [g])).rows[0].id;
  const f = await soloDb.finishSoloRun({ runId: run, accountId: g, correct: 16, asked: 19, reason: 'lives', flags: {}, belt: true });
  const ga = (await c.query(`SELECT solo_best, belt_step FROM accounts WHERE id = $1`, [g])).rows[0];
  const beltG = (await c.query(`SELECT count(*)::int n FROM point_grants WHERE account_id = $1 AND reason = 'belt'`, [g])).rows[0].n;
  ok('A3 손님 혼자 하기 — 최고 16 남김 · 띠 칸 그대로 없음 · 띠 포인트 0 · 맞힘 포인트는 쌓임', ga.solo_best === 16 && ga.belt_step === null && beltG === 0 && f.isGuest === true && f.soloPoints === 16, JSON.stringify({ ga, f: { pts: f.points, solo: f.soloPoints } }));

  // A4 손님은 못 씀 — spendPoints(제시어 변경 · 아이템) 거절 · 잔액 그대로
  const before = await balance(g);
  const sp = await points.spendPoints(g, 3, 'draw-reroll', null);
  ok('A4 손님 포인트 쓰기 거절(spendPoints → guest) · 잔액 그대로', !sp.ok && sp.reason === 'guest' && (await balance(g)) === before, JSON.stringify(sp));

  // A5 가입 붙이기 — accountId 같음 · 포인트 · 띠 · 선물 · 한 줄 내역
  const beforeHash = await memberHash();
  const convLogin = `r162c_${tag}`;
  const conv = await guest.convertGuest(g, convLogin, 'hash-x', `A가입${tag}`.slice(0, 10));
  const acc = (await c.query(`SELECT id::text, is_guest, login_id, signed_up_at, belt_step, guest_color FROM accounts WHERE id = $1`, [g])).rows[0];
  const grants = (await c.query(`SELECT reason, amount, note FROM point_grants WHERE account_id = $1 ORDER BY id`, [g])).rows;
  const wantBelt = shared.nextBeltStep(null, 16);
  ok('A5 가입 붙이기 — 같은 accountId · 회원(아이디 · 가입 시각) · 손님 색 비움', conv.ok && acc.id === g && !acc.is_guest && acc.login_id === convLogin && acc.signed_up_at && acc.guest_color === null, JSON.stringify(acc));
  ok(`A5 띠 — 손님 때 최고 16 → 칸 ${wantBelt} · 띠 포인트 한꺼번에(${shared.beltPointsDue(wantBelt, 0)}P)`, conv.ok && conv.beltAfter === wantBelt && acc.belt_step === wantBelt && conv.beltPoints === shared.beltPointsDue(wantBelt, 0), JSON.stringify(conv));
  ok('A5 내역 — "가입 선물 50P" 한 줄 + "손님 때 모은 포인트 16P" 한 줄(금액 0) · 잔액 = 16 + 50 + 띠', grants.some((x) => x.reason === 'signup' && x.amount === 50) && grants.some((x) => x.reason === 'guest' && x.amount === 0 && x.note === '손님 때 모은 포인트 16P') && (await balance(g)) === 16 + 50 + conv.beltPoints, JSON.stringify(grants));
  const again = await guest.convertGuest(g, `${convLogin}b`, 'hash-y', `A다시${tag}`.slice(0, 10));
  ok('A6 두 번 받기 없음 — 이미 회원인 줄에 다시 붙이면 not_guest · 선물 한 줄 그대로', !again.ok && again.conflict === 'not_guest' && (await c.query(`SELECT count(*)::int n FROM point_grants WHERE account_id = $1 AND reason = 'signup'`, [g])).rows[0].n === 1);
  // 동시 둘
  const g2 = await mkGuestDb(`A동시${tag}`.slice(0, 10), 1);
  const [x1, x2] = await Promise.all([guest.convertGuest(g2, `r162d1_${tag}`, 'h', `A동1${tag}`.slice(0, 10)), guest.convertGuest(g2, `r162d2_${tag}`, 'h', `A동2${tag}`.slice(0, 10))]);
  const gifts2 = (await c.query(`SELECT count(*)::int n FROM point_grants WHERE account_id = $1 AND reason = 'signup'`, [g2])).rows[0].n;
  ok('A6 동시에 두 번(탭 둘) — 하나만 됨 · 선물 한 줄', [x1, x2].filter((x) => x.ok).length === 1 && gifts2 === 1, JSON.stringify([x1, x2].map((x) => x.ok || x.conflict)));
  // 남의 이름
  const g3 = await mkGuestDb(`A남이름${tag}`.slice(0, 10), 1);
  const g4 = await mkGuestDb(`A다른${tag}`.slice(0, 10), 2);
  const taken = await guest.convertGuest(g3, `r162e_${tag}`, 'h', `A다른${tag}`.slice(0, 10));
  const own = await guest.convertGuest(g3, `r162f_${tag}`, 'h', `A남이름${tag}`.slice(0, 10));
  ok('A7 다른 손님이 쓰는 이름으로 가입 → 거절 · 자기 임시 이름은 그대로 가져감', !taken.ok && taken.conflict === 'nickname' && own.ok, JSON.stringify([taken, own.ok]));
  // 회원 줄은 가입 붙이기에서 안 바뀜(A5 · A6 · A7 의 대상 말고)
  const afterHash = await memberHash();
  ok('A8 가입 붙이기가 다른 회원 줄을 건드리지 않음(회원 해시 — 새로 가입한 셋만 늘어남)', afterHash.split(' ')[1] === `(${Number(beforeHash.split('(')[1].slice(0, -1)) + 3})`, `${beforeHash} → ${afterHash}`);
  void g4;

  // A9 지우기
  console.log('  — 지우기');
  const game = (await c.query(`SELECT g.id::text AS id, gq.question_id::text AS q FROM games g JOIN game_questions gq ON gq.game_id = g.id LIMIT 1`)).rows[0];
  const sw1 = await mkGuestDb(`A지움1${tag}`.slice(0, 10), 4); // 판 기록 있음 → 빈 줄로
  const sw2 = await mkGuestDb(`A지움2${tag}`.slice(0, 10), 5); // 아무것도 없음 → 줄째
  const sw3 = await mkGuestDb(`A지움3${tag}`.slice(0, 10), 6); // 같은 판 둘째 손님(PK 겹침 없음 확인)
  const swBusy = await mkGuestDb(`A바쁨${tag}`.slice(0, 10), 7);
  const swRecent = await mkGuestDb(`A최근${tag}`.slice(0, 10), 8);
  const mOld = await mkMemberDb(`r162old_${tag}`, `A옛회원${tag}`.slice(0, 10));
  for (const id of [sw1, sw3]) {
    await c.query(`INSERT INTO game_players (game_id, account_id, color_index, final_score, final_rank) VALUES ($1, $2, 1, 3, 2)`, [game.id, id]);
    await c.query(
      `INSERT INTO answer_events (game_id, question_index, question_id, account_id, submitted_seq, response_ms, matched, was_eligible, accepted, text_raw)
       VALUES ($1, 1, $2, $3, 1, 1000, true, true, false, '답')`,
      [game.id, game.q, id],
    ).catch(async () => {
      await c.query(`INSERT INTO answer_events (game_id, question_index, question_id, account_id, submitted_seq, response_ms, matched, was_eligible, accepted) VALUES ($1, 1, $2, $3, 1, 1000, true, true, false)`, [game.id, game.q, id]);
    });
  }
  await c.query(`INSERT INTO sessions (account_id, token_hash, expires_at) VALUES ($1, $2, now() + interval '1 day')`, [sw1, `r162-${tag}-a`]);
  await c.query(`INSERT INTO point_grants (account_id, amount, reason, note) VALUES ($1, 5, 'solo', 'r162')`, [sw1]);
  await c.query(`INSERT INTO solo_runs (account_id, ramp_version, is_bot, flags, ended_at) VALUES ($1, 1, false, '{}'::jsonb, now())`, [sw1]);
  await c.query(`INSERT INTO app_reports (account_id, kind, text) VALUES ($1, 'bug', 'r162 손님 제보')`, [sw1]).catch(() => undefined);
  await c.query(`UPDATE accounts SET last_seen_at = now() - interval '40 days' WHERE id = ANY($1::bigint[])`, [[sw1, sw2, sw3, swBusy, mOld]]);
  await c.query(`UPDATE accounts SET last_seen_at = now() - interval '29 days' WHERE id = $1`, [swRecent]);
  const statSql = `SELECT (SELECT count(*) FROM answer_events WHERE question_id = $1)::int AS ans, (SELECT count(*) FILTER (WHERE accepted) FROM answer_events WHERE question_id = $1)::int AS acc,
                          (SELECT count(*) FROM game_players WHERE game_id = $2)::int AS gp, (SELECT count(*) FROM answer_events)::int AS all_ans, (SELECT count(*) FROM game_players)::int AS all_gp`;
  const stat0 = (await c.query(statSql, [game.q, game.id])).rows[0];
  const hash0 = await memberHash();
  const res = await guest.sweepGuests((id) => id === swBusy);
  const after = (await c.query(`SELECT id::text, nickname, guest_swept_at IS NOT NULL AS swept FROM accounts WHERE id = ANY($1::bigint[])`, [[sw1, sw2, sw3, swBusy, swRecent, mOld]])).rows;
  const byId = new Map(after.map((r) => [r.id, r]));
  const stat1 = (await c.query(statSql, [game.q, game.id])).rows[0];
  ok('A9 지우기 — 판 기록 있는 손님 둘 = 빈 줄("지운손님") · 없는 손님 = 줄째 지움', byId.get(sw1)?.swept && byId.get(sw1)?.nickname === '지운손님' && byId.get(sw3)?.swept && !byId.has(sw2), JSON.stringify({ res, sw1: byId.get(sw1), sw2: byId.has(sw2) }));
  ok('A9 바쁜 계정(방 · 소켓 · 혼자 하기) · 29일 손님 · 회원(40일)은 그대로', !byId.get(swBusy)?.swept && !byId.get(swRecent)?.swept && byId.get(mOld) && !byId.get(mOld).swept);
  ok('A9 남은 통계 숫자 = 지우기 전(문항 답 수 · 정답 수 · 판 사람 수 · 전체)', JSON.stringify(stat0) === JSON.stringify(stat1), `${JSON.stringify(stat0)} → ${JSON.stringify(stat1)}`);
  ok('A9 회원 줄 하나도 안 바뀜(해시)', hash0 === (await memberHash()), hash0);
  const own1 = (await c.query(`SELECT (SELECT count(*) FROM sessions WHERE account_id = $1)::int s, (SELECT count(*) FROM point_grants WHERE account_id = $1)::int g, (SELECT count(*) FROM solo_runs WHERE account_id = $1)::int r, (SELECT count(*) FROM app_reports WHERE account_id = $1)::int rep`, [sw1])).rows[0];
  ok('A9 본인 것(접속 · 포인트 내역 · 혼자 하기 · 쓴 제보의 이름)은 지움', own1.s === 0 && own1.g === 0 && own1.r === 0 && own1.rep === 0, JSON.stringify(own1));
  const orphan = (await c.query(`SELECT (SELECT count(*) FROM answer_events e LEFT JOIN accounts a ON a.id = e.account_id WHERE a.id IS NULL)::int AS ae, (SELECT count(*) FROM game_players e LEFT JOIN accounts a ON a.id = e.account_id WHERE a.id IS NULL)::int AS gp`)).rows[0];
  ok('A9 고아 줄 0', orphan.ae === 0 && orphan.gp === 0, JSON.stringify(orphan));
  const res2 = await guest.sweepGuests(() => false);
  ok('A9 두 번 돌려도 지운 줄을 다시 세지 않음(바쁨 풀린 손님 하나만)', res2.swept === 1, JSON.stringify(res2));
  const loginAs = (await c.query(`SELECT count(*)::int n FROM accounts WHERE guest_swept_at IS NOT NULL AND (login_id IS NOT NULL OR password_hash IS NOT NULL)`)).rows[0].n;
  ok('A9 빈 줄은 로그인할 길 없음(아이디 · 비밀번호 없음)', loginAs === 0);
}

// ─────────────────────────────────────────────────────────────────────────────
// B. 검사 서버(HTTP · 소켓)
// ─────────────────────────────────────────────────────────────────────────────
let server = null;
if (!ONLY || ONLY === 'B') {
  console.log('\n[B] 검사 서버 (HTTP · 소켓)');
  const PORT = Number(process.env.R162_PORT ?? 3162);
  const BASE = `http://localhost:${PORT}`;
  let out = '';
  server = spawn(process.execPath, ['server/dist/index.js'], {
    env: { ...process.env, PORT: String(PORT), SEC_LOCAL_EXEMPT: '0', GUEST_SWEEP: '0', SEC_SESSION_RECHECK_MS: '2000', SEC_SIGNUP_PER_IP_HOUR: '100', SEC_SIGNUP_PER_IP_DAY: '200', SEC_SIGNUP_TRY_PER_IP_HOUR: '200' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stdout.on('data', (d) => (out += d));
  server.stderr.on('data', (d) => (out += d));
  for (let i = 0; i < 80; i += 1) {
    try {
      if ((await fetch(`${BASE}/healthz`)).ok) break;
    } catch {
      /* 아직 */
    }
    await sleep(250);
  }

  let ipN = 0;
  const newIp = () => `10.162.${Math.floor(++ipN / 250)}.${(ipN % 250) + 1}`;
  /** 브라우저 하나(쿠키 · IP) */
  const browser = (ip = newIp()) => {
    const b = { ip, cookie: '' };
    b.req = async (method, path, body, type = 'application/json') => {
      const r = await fetch(`${BASE}${path}`, {
        method,
        headers: { 'content-type': type, 'cf-connecting-ip': b.ip, ...(b.cookie ? { cookie: b.cookie } : {}) },
        body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
      });
      const sc = r.headers.get('set-cookie');
      if (sc) {
        const m = /qw_session=([^;]*)/.exec(sc);
        if (m) b.cookie = m[1] ? `qw_session=${m[1]}` : '';
      }
      let json = null;
      try {
        json = await r.json();
      } catch {
        /* 비었음 */
      }
      return { status: r.status, json, setCookie: sc };
    };
    b.sock = () =>
      new Promise((resolve) => {
        const s = io(BASE, { transports: ['websocket'], extraHeaders: { cookie: b.cookie, 'cf-connecting-ip': b.ip }, reconnection: false, forceNew: true });
        s.events = [];
        s.onAny((ev, p) => s.events.push([ev, p]));
        s.on('session.established', () => resolve(s));
        s.on('connect_error', () => resolve(s));
        setTimeout(() => resolve(s), 4000);
      });
    return b;
  };
  const waitEv = async (s, ev, pred = () => true, ms = 4000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      const hit = s.events.find(([e, p]) => e === ev && pred(p));
      if (hit) return hit[1];
      await sleep(50);
    }
    return null;
  };
  const errOf = (s, code) => waitEv(s, 'error', (p) => p?.code === code);
  const signupBody = (login, nickname) => ({ loginId: login, password: 'pw1234', nickname });

  // B1 [바로 시작]
  const g1 = browser();
  const r1 = await g1.req('POST', '/api/auth/guest');
  ok('B1 [바로 시작] — 손님 계정 + 쿠키 · 임시 이름(폭 10 · 금칙어 없음) · 손님 색', r1.status === 200 && r1.json?.account?.isGuest === true && g1.cookie && shared.guestNameOk(r1.json.account.nickname) && r1.json.account.guestColor >= 0, JSON.stringify(r1.json));
  const g1id = r1.json?.account?.accountId;
  const r1b = await g1.req('POST', '/api/auth/guest');
  ok('B1 이미 접속이 있으면 새로 안 만들고 그것(같은 accountId)', r1b.json?.existing === true && r1b.json?.account?.accountId === g1id);
  const me1 = await g1.req('GET', '/api/auth/me');
  ok('B1 /me — 손님 · 쿠키를 30일로 다시 구움(Set-Cookie)', me1.json?.account?.isGuest === true && /qw_session=/.test(me1.setCookie ?? '') && /Expires=/i.test(me1.setCookie ?? ''), me1.setCookie?.slice(0, 80));
  const row1 = (await c.query(`SELECT login_id, password_hash, signed_up_at, is_guest, (SELECT count(*) FROM point_grants WHERE account_id = a.id)::int AS grants FROM accounts a WHERE id = $1`, [g1id])).rows[0];
  ok('B1 DB — 아이디 · 비밀번호 · 가입 시각 없음 · 가입 선물 아직 없음', row1 && row1.login_id === null && row1.password_hash === null && row1.signed_up_at === null && row1.is_guest && row1.grants === 0, JSON.stringify(row1));
  // B2 IP 한도
  const ipLim = newIp();
  const codes = [];
  for (let i = 0; i < 11; i += 1) codes.push((await browser(ipLim).req('POST', '/api/auth/guest')).status);
  const su = await browser(ipLim).req('POST', '/api/auth/signup', signupBody(`r162ip_${tag}`, `IP회원${tag}`.slice(0, 10)));
  ok('B2 같은 IP 1시간 10개 — 11번째 429 · 같은 IP 의 가입은 그대로 됨', codes.slice(0, 10).every((x) => x === 200) && codes[10] === 429 && su.status === 200, `${codes.join(',')} · 가입 ${su.status}`);
  const other = await browser().req('POST', '/api/auth/guest');
  ok('B2 다른 IP 는 그대로', other.status === 200);

  // B3 막기 표(HTTP)
  const blocks = [
    ['PATCH', '/api/auth/nickname', { nickname: '바꿀이름' }, 'nickname'],
    ['PUT', '/api/avatar', 'x', 'avatar', 'image/png'],
    ['DELETE', '/api/avatar', undefined, 'avatar'],
    ['POST', '/api/shop/draw', { themeKey: 'chiikawa' }, 'shop'],
    ['PATCH', '/api/auth/password', { currentPassword: 'a', newPassword: 'bbbb' }, 'signup'],
  ];
  for (const [m, p, b, what, type] of blocks) {
    const r = await g1.req(m, p, b, type);
    ok(`B3 손님 ${m} ${p} → 403 GUEST(${what})`, r.status === 403 && r.json?.code === 'GUEST' && r.json?.what === what, `${r.status} ${JSON.stringify(r.json)?.slice(0, 80)}`);
  }
  for (const [m, p] of [['GET', '/api/me/points'], ['GET', '/api/solo/me'], ['GET', '/api/auth/prefs'], ['GET', '/api/shop']]) {
    const r = await g1.req(m, p);
    ok(`B3 손님 ${m} ${p} → 됨(보기)`, r.status === 200, String(r.status));
  }

  // 회원 방장 + 손님들
  const host = browser();
  const hostSu = await host.req('POST', '/api/auth/signup', signupBody(`r162h_${tag}`, `방장${tag}`.slice(0, 10)));
  const hostId = hostSu.json?.account?.accountId;
  const hs = await host.sock();
  const gs1 = await g1.sock();
  // B4 소켓 막기
  gs1.emit('room.create', { title: '손님방', kind: 'quiz', maxPlayers: 8 });
  const eCreate = await errOf(gs1, 'GUEST');
  ok('B4 손님 room.create → GUEST(room) · 방 안 생김', eCreate?.detail === 'room' && eCreate?.message === shared.GUEST_GATE.room, JSON.stringify(eCreate));
  gs1.events.length = 0;
  gs1.emit('friends.request', { accountId: hostId });
  const eFr = await errOf(gs1, 'GUEST');
  ok('B4 손님 friends.request → GUEST(friend)', eFr?.detail === 'friend');
  gs1.events.length = 0;
  gs1.emit('friends.invite', { accountId: hostId });
  ok('B4 손님 friends.invite → GUEST(invite)', (await errOf(gs1, 'GUEST'))?.detail === 'invite');
  gs1.events.length = 0;
  gs1.emit('friends.respond', { accountId: hostId, accept: true });
  ok('B4 손님 friends.respond → GUEST(friend)', (await errOf(gs1, 'GUEST'))?.detail === 'friend');
  hs.emit('friends.request', { accountId: g1id });
  const frRes = await waitEv(hs, 'friends.result', (p) => p?.action === 'request');
  ok('B4 회원 → 손님 친구 신청 → "손님에게는 친구 신청을 보낼 수 없어요"', frRes?.ok === false && frRes?.message === shared.GUEST_NO_FRIEND, JSON.stringify(frRes));
  gs1.events.length = 0;
  gs1.emit('solo.start', { items: { hint: 1, initial: 0, skip: 0 } });
  const eSolo = await errOf(gs1, 'GUEST', 6000);
  ok('B4 손님 혼자 하기 아이템 사기 → GUEST(item) · 판 안 열림', eSolo?.detail === 'item', JSON.stringify(eSolo));

  // B5 방 — 회원 방장이 만들고 손님 셋이 들어감
  hs.emit('room.create', { title: `r162방${tag}`.slice(0, 20), kind: 'quiz', maxPlayers: 8 });
  const created = await waitEv(hs, 'room.created');
  const st = await waitEv(hs, 'room.state');
  const code = st?.room?.code;
  gs1.emit('room.join', { roomId: code });
  const g2b = browser();
  await g2b.req('POST', '/api/auth/guest');
  const gs2 = await g2b.sock();
  gs2.emit('room.join', { roomId: code });
  const g3b = browser();
  await g3b.req('POST', '/api/auth/guest');
  const gs3 = await g3b.sock();
  gs3.emit('room.join', { roomId: code });
  await sleep(800);
  const pl = lastPlayersOf(gs3);
  const guestsIn = pl.filter((p) => p.guest === true);
  ok('B5 손님 셋이 있는 방에 들어감(코드) · 사람 칸에 guest 표시 · 띠 null', Boolean(created) && guestsIn.length === 3 && guestsIn.every((p) => p.belt === null || p.belt === undefined) && pl.find((p) => p.accountId === hostId && !p.guest), JSON.stringify(pl.map((p) => [p.nickname, p.guest ?? false, p.colorIndex])));
  ok('B5 방 색 — 사람마다 다름', new Set(pl.map((p) => p.colorIndex)).size === pl.length);

  // B6 방장 넘겨받기 — 회원이 없으면 손님 · 손님 방장 일(설정)은 됨
  const memB = browser();
  await memB.req('POST', '/api/auth/signup', signupBody(`r162m2_${tag}`, `회원둘${tag}`.slice(0, 10)));
  const ms = await memB.sock();
  ms.emit('room.join', { roomId: code });
  await sleep(500);
  hs.emit('room.leave', {});
  await sleep(700);
  const hostAfter = lastPlayersOf(gs1).find((p) => p.isHost);
  ok('B6 방장이 나가면 회원에게 먼저(먼저 들어온 손님보다)', hostAfter?.accountId === memB_id(), JSON.stringify(hostAfter));
  ms.emit('room.leave', {});
  await sleep(700);
  const hostAfter2 = lastPlayersOf(gs1).find((p) => p.isHost);
  ok('B6 회원이 없으면 가장 먼저 들어온 손님이 방장(방이 살아 있음)', hostAfter2?.accountId === g1id, JSON.stringify(hostAfter2));
  // 손님 방장이 다른 손님을 차단 → 같은 IP 새 손님 못 들어옴 · 다른 IP 는 됨
  gs1.emit('host.kick', { accountId: g3id(), ban: true });
  await sleep(600);
  const g3again = browser(g3b.ip); // 쿠키 없이 같은 IP
  await g3again.req('POST', '/api/auth/guest');
  const gs3b = await g3again.sock();
  gs3b.emit('room.join', { roomId: code });
  const eBan = await errOf(gs3b, 'BANNED');
  ok('B6 손님 방장이 내보내기(차단) 됨 · 차단된 손님 IP 의 새 손님(쿠키 지움)은 못 들어옴', Boolean(eBan), JSON.stringify(eBan));
  const g4b = browser();
  await g4b.req('POST', '/api/auth/guest');
  const gs4 = await g4b.sock();
  gs4.emit('room.join', { roomId: code });
  await sleep(500);
  ok('B6 다른 IP 손님은 들어옴', lastPlayersOf(gs1).some((p) => p.accountId === gs4.accountId || p.nickname === g4nick()), '');

  // B7 가입 붙이기(방 안 대기실) — 쿠키 새로 · 옛 쿠키 끊김 · 방에 퍼짐 · 소켓 안 끊김
  await c.query(`INSERT INTO point_grants (account_id, amount, reason, note) VALUES ($1, 7, 'team_win', 'r162')`, [g1id]);
  const oldCookie = g1.cookie;
  const nickNew = `손님가입${tag}`.slice(0, 10);
  const conv = await g1.req('POST', '/api/auth/signup', signupBody(`r162g_${tag}`, nickNew));
  ok('B7 손님 → 가입: 같은 accountId · 손님 포인트 7 · 선물 50', conv.status === 200 && conv.json?.account?.accountId === g1id && conv.json?.fromGuest?.carry === 7 && conv.json?.fromGuest?.gift === 50, JSON.stringify(conv.json));
  ok('B7 쿠키를 새로 돌림(세션 고정 막기)', g1.cookie && g1.cookie !== oldCookie);
  const oldB = browser(g1.ip);
  oldB.cookie = oldCookie;
  ok('B7 옛 손님 쿠키는 끊김(/me 401)', (await oldB.req('GET', '/api/auth/me')).status === 401);
  const me2 = await g1.req('GET', '/api/auth/me');
  ok('B7 새 쿠키 = 회원(isGuest false · 새 이름)', me2.json?.account?.isGuest === false && me2.json?.account?.nickname === nickNew);
  await sleep(600);
  const meInRoom = lastPlayersOf(gs2).find((p) => p.accountId === g1id);
  ok('B7 방 사람들 화면 — 이름 · 손님 딱지 바로 바뀜', meInRoom && meInRoom.nickname === nickNew && !meInRoom.guest, JSON.stringify(meInRoom));
  await sleep(4500); // 세션 다시 확인(2초) 두 번
  ok('B7 가입한 소켓이 끊기지 않음(세션 다시 확인이 옛 세션으로 끊지 않음)', gs1.connected && !gs1.events.some(([e]) => e === 'session.revoked'));
  const dbl = await g1.req('POST', '/api/auth/signup', signupBody(`r162g2_${tag}`, `또가입${tag}`.slice(0, 10)));
  ok('B7 회원이 된 뒤 가입을 또 보내면 새 계정이 따로 생길 뿐 같은 줄에 두 번 붙지 않음(선물 한 줄)', (await c.query(`SELECT count(*)::int n FROM point_grants WHERE account_id = $1 AND reason = 'signup'`, [g1id])).rows[0].n === 1, String(dbl.status));
  // 동시 가입 두 번(같은 손님 쿠키)
  const gD = browser();
  await gD.req('POST', '/api/auth/guest');
  const dId = (await gD.req('GET', '/api/auth/me')).json?.account?.accountId;
  const same = gD.cookie;
  const mk = (l) => fetch(`${BASE}/api/auth/signup`, { method: 'POST', headers: { 'content-type': 'application/json', cookie: same, 'cf-connecting-ip': gD.ip }, body: JSON.stringify(signupBody(l, `동시${l.slice(-4)}`)) }).then((r) => r.status);
  const st2 = await Promise.all([mk(`r162x1_${tag}`), mk(`r162x2_${tag}`)]);
  const dGifts = (await c.query(`SELECT count(*)::int n FROM point_grants WHERE account_id = $1 AND reason = 'signup'`, [dId])).rows[0].n;
  ok('B8 같은 손님 쿠키로 가입 두 번 동시 → 하나만 됨 · 선물 한 줄', st2.filter((x) => x === 200).length === 1 && dGifts === 1, st2.join(','));
  // 다른 손님 이름으로 가입 · 회원 이름 바꾸기
  const gE = browser();
  const eNick = (await gE.req('POST', '/api/auth/guest')).json?.account?.nickname;
  const gF = browser();
  await gF.req('POST', '/api/auth/guest');
  const takeOther = await gF.req('POST', '/api/auth/signup', signupBody(`r162y_${tag}`, eNick));
  ok('B9 다른 손님이 쓰는 임시 이름으로 가입 → 409 닉네임', takeOther.status === 409 && takeOther.json?.field === 'nickname', JSON.stringify(takeOther.json));
  const ren = await host.req('PATCH', '/api/auth/nickname', { nickname: eNick });
  ok('B9 회원이 다른 손님 이름으로 바꾸기 → 409', ren.status === 409, String(ren.status));
  const fresh = await browser().req('POST', '/api/auth/signup', signupBody(`r162z_${tag}`, eNick));
  ok('B9 손님 없이 바로 가입(옛 길)도 손님 이름은 못 씀 · 다른 이름은 됨', fresh.status === 409 && (await browser().req('POST', '/api/auth/signup', signupBody(`r162z2_${tag}`, `새회원${tag}`.slice(0, 10)))).status === 200);

  // B10 로그인하면 손님 버림
  const gL = browser();
  await gL.req('POST', '/api/auth/guest');
  const lId = (await gL.req('GET', '/api/auth/me')).json?.account?.accountId;
  const lin = await gL.req('POST', '/api/auth/login', { loginId: `r162h_${tag}`, password: 'pw1234' });
  const lRow = (await c.query(`SELECT is_guest, last_seen_at < now() - interval '30 days' AS old, (SELECT count(*) FROM sessions WHERE account_id = a.id)::int AS s FROM accounts a WHERE id = $1`, [lId])).rows[0];
  ok('B10 손님이 있는 계정으로 로그인 → 회원 · 손님 접속 지움 · 손님 줄은 다음 지우기 대상', lin.status === 200 && lin.json?.account?.accountId === hostId && lRow?.s === 0 && lRow?.old === true && lRow?.is_guest === true, JSON.stringify(lRow));

  // B11 보안 — 손님 쿠키로 남의 줄 · 회원 줄에 붙을 길 없음 · 연타
  const gS = browser();
  await gS.req('POST', '/api/auth/guest');
  const spoof = await gS.req('POST', '/api/auth/signup', { ...signupBody(`r162s_${tag}`, `보안${tag}`.slice(0, 10)), accountId: hostId });
  const sId = spoof.json?.account?.accountId;
  ok('B11 가입 요청에 남의 accountId 를 넣어도 내 손님 줄만 바뀜(서버는 쿠키 세션에서만 꺼냄)', spoof.status === 200 && sId !== hostId && (await c.query(`SELECT login_id FROM accounts WHERE id = $1`, [hostId])).rows[0].login_id === `r162h_${tag}`);
  const burstIp = newIp();
  const burst = await Promise.all(Array.from({ length: 25 }, () => browser(burstIp).req('POST', '/api/auth/guest').then((r) => r.status)));
  ok('B11 손님 만들기 연타 25 → 10 만 됨 · 나머지 429 · 서버 살아 있음', burst.filter((x) => x === 200).length === 10 && burst.filter((x) => x === 429).length === 15 && (await fetch(`${BASE}/healthz`)).ok, burst.join(''));
  const garbage = await browser().req('POST', '/api/auth/guest', '{"a":');
  ok('B11 망가진 몸통도 서버가 안 죽음', (await fetch(`${BASE}/healthz`)).ok, String(garbage.status));
  // 로그 — 닉네임 · IP 안 남김
  const guestLines = out.split('\n').filter((l) => l.includes('[guest]') || /손님 (시작|가입)/.test(l));
  ok('B12 서버 기록 [guest] new · signup 줄이 있고 닉네임 · IP 가 없음', guestLines.some((l) => l.includes('[guest] new')) && guestLines.some((l) => l.includes('[guest] signup')) && !guestLines.some((l) => /10\.162\./.test(l) || (eNick && l.includes(eNick))), guestLines.slice(0, 3).join(' / '));

  for (const s of [hs, gs1, gs2, gs3, ms, gs3b, gs4]) s?.close();

  // 이 갈래가 쓰는 작은 도우미(위에서 이름으로 부른다)
  function lastPlayersOf(s) {
    const evs = s.events.filter(([e]) => e === 'room.playersUpdated' || e === 'room.state');
    return evs[evs.length - 1]?.[1]?.players ?? [];
  }
  function memB_id() {
    return ms.events.find(([e]) => e === 'session.established')?.[1]?.accountId;
  }
  function g3id() {
    return gs3.events.find(([e]) => e === 'session.established')?.[1]?.accountId;
  }
  function g4nick() {
    return gs4.events.find(([e]) => e === 'session.established')?.[1]?.nickname;
  }
}

if (server) server.kill();
await c.end();
console.log(`\n[결과] ${pass} 통과 · ${fail} 실패`);
const fs = await import('node:fs');
fs.mkdirSync('tmp/r162', { recursive: true });
fs.writeFileSync(`tmp/r162/check-${ONLY ?? 'all'}.md`, `# R162 서버 시험 (${new Date().toISOString()})\n\n| 결과 | 시험 | 값 |\n|---|---|---|\n${rows.join('\n')}\n\n${pass} 통과 · ${fail} 실패\n`);
process.exit(fail > 0 ? 1 : 0);
