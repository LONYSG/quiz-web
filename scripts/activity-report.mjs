#!/usr/bin/env node
// =============================================================================
// ★★ R131 C-3 — 기록 요약(찬종이 없는 사이의 플레이를 나중에 본다) — DB 를 **읽기만** 한다
//
//   찬종 2026-11-30 저녁: "내가 모르는 사이에도 다른 사람이 플레이 할 수도 있으니까 플레이 기록들 확인할 일이 많아질거야"
//   → 설계 창에 "기록 보여 줘" 하면 설계 창이 서버 노트북에서 이 명령을 돌려 그대로 보여 준다(관리 화면 · 매일 파일은 만들지 않는다).
//
//   npm run activity                                   ← 최근 7일
//   npm run activity -- --days 3
//   npm run activity -- --since "2026-11-30 16:00"     ← 한국 시각부터(날짜만 써도 된다)
//   npm run activity -- --account 12 | --account chulsoo   ← 한 사람만(계정 번호 또는 아이디)
//   npm run activity -- --limit 50                     ← 판 · 혼자 하기 목록 줄 수(기본 30)
//   npm run activity -- --with-bots                    ← 봇 딱지 계정도 넣는다(기본은 뺀다 — accounts.stat_exclude = 'bot' · R137)
//   ★ R137 — 예외 딱지(stat_exclude = 'exception') 사람은 목록에 보이고 닉네임 뒤 "(예외)" · 사람 수 합계(접속 · 사람별 N명)에서는 뺀다
//   서버 노트북: cd /srv/quizdojang/current && node scripts/activity-report.mjs --days 1
//
//   내는 것(쉬운 한국어 표 · 창 너비 100자 안):
//     1. 날마다 — 접속 계정 · 새 가입 · 같이 하기 판(모드별) · 혼자 하기 · 미니게임 · 번/쓴 포인트 · 제보 · 로그인 실패
//     2. 같이 하기 판 목록 — 시작 · 걸린 시간 · 모드 · 방 제목 · 사람들(닉네임 점수 순위) · 끝난 까닭
//     3. 혼자 하기 목록 — 시각 · 닉네임 · 맞힌 수 · 띠 · 쓴 아이템 · 번 포인트
//     4. 사람별 — 닉네임 · 마지막 접속 · 기간 안 판 수 · 포인트(번/쓴/잔액)
//     5. 눈에 띄는 것 — 한 시간에 유난히 많이 번 포인트 · 로그인 실패가 몰린 아이디/IP · 새 제보(자세히는 npm run reports:report)
//   ★ "접속" = 그날 로그인(auth_events) · 같이 하기 판 · 혼자 하기 · 미니게임에 나온 계정(세션의 last_seen_at 은 15일에 한 번만 갱신돼 쓰지 않는다)
//   ★ 노래 맞히기 = games.mode 'minigame' + minigame_runs 'song'(R096 · D-353) → 모드 "노래" 로 센다
//   ★ 문항별 실측은 npm run play:stats · 제보 내용은 npm run reports:report(같은 셈을 두 번 짜지 않는다)
// =============================================================================

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
try {
  process.loadEnvFile?.(path.join(ROOT, '.env'));
} catch {
  /* .env 없음 — 셸의 DATABASE_URL */
}
const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error('DATABASE_URL 이 없습니다(.env 또는 셸).');
  process.exit(1);
}

const args = process.argv.slice(2);
const opt = (n, d = null) => (args.includes(n) && args[args.indexOf(n) + 1] !== undefined ? args[args.indexOf(n) + 1] : d);
const DAYS = Number(opt('--days', '7'));
const SINCE_RAW = opt('--since');
const ACCOUNT = opt('--account');
const LIMIT = Number(opt('--limit', '30'));
const WITH_BOTS = args.includes('--with-bots');
if (!(DAYS > 0) || !(LIMIT > 0)) {
  console.error('--days · --limit 은 1 이상');
  process.exit(1);
}

/** 한국 시각 글 → Date */
function kstToDate(s) {
  const m = /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{1,2}):(\d{2}))?$/.exec(s.trim());
  if (!m) return null;
  return new Date(`${m[1]}T${(m[2] ?? '0').padStart(2, '0')}:${m[3] ?? '00'}:00+09:00`);
}
const since = SINCE_RAW ? kstToDate(SINCE_RAW) : new Date(Date.now() - DAYS * 86_400_000);
if (!since || Number.isNaN(since.getTime())) {
  console.error('--since 는 "YYYY-MM-DD" 또는 "YYYY-MM-DD HH:MM"(한국 시각)');
  process.exit(1);
}

let beltLabel = (step) => (step === null || step === undefined ? '-' : `띠${step}`);
try {
  beltLabel = (await import('../shared/dist/solo.js')).beltLabel ?? beltLabel;
} catch {
  /* 빌드 전 — 기본값 */
}

// ── 글자 폭(한글 · 이모지 2칸) — 창 너비 100자 안에 맞춘다
const W = 100;
const cw = (ch) => {
  const c = ch.codePointAt(0);
  return c >= 0x1100 && (c <= 0x115f || (c >= 0x2e80 && c <= 0xa4cf) || (c >= 0xac00 && c <= 0xd7a3) || (c >= 0xf900 && c <= 0xfaff) || (c >= 0xfe30 && c <= 0xfe4f) || (c >= 0xff00 && c <= 0xff60) || (c >= 0xffe0 && c <= 0xffe6) || c >= 0x1f300) ? 2 : 1;
};
const width = (s) => [...String(s)].reduce((n, ch) => n + cw(ch), 0);
function cut(s, w) {
  s = String(s ?? '');
  if (width(s) <= w) return s;
  let out = '';
  let n = 0;
  for (const ch of s) {
    if (n + cw(ch) > w - 1) break;
    out += ch;
    n += cw(ch);
  }
  return `${out}…`;
}
const pad = (s, w, right = false) => {
  const t = cut(s, w);
  const sp = ' '.repeat(Math.max(0, w - width(t)));
  return right ? sp + t : t + sp;
};
/** 표: cols = [{ h, w, r? }] · rows = 배열의 배열 */
function table(cols, rows) {
  const line = (cells) => cells.map((c, i) => pad(c, cols[i].w, cols[i].r)).join(' ').trimEnd();
  console.log(line(cols.map((c) => c.h)));
  console.log(line(cols.map((c) => '─'.repeat(c.w))));
  for (const r of rows) console.log(line(r));
  if (!rows.length) console.log('  (없음)');
}
const kst = (d) => (d ? new Date(new Date(d).getTime() + 9 * 3600_000).toISOString().slice(5, 16).replace('T', ' ') : '-');
const kstDay = (d) => new Date(new Date(d).getTime() + 9 * 3600_000).toISOString().slice(0, 10);
const mins = (a, b) => (a && b ? `${Math.max(0, Math.round((new Date(b) - new Date(a)) / 60_000))}분` : '-');
const MODE = { quiz: '퀴즈', minigame: '미니게임', draw: '그림', liar: '라이어', song: '노래' };
const END = {
  completed: '끝까지',
  force_ended: '방장이 끝냄',
  abandoned: '다 나감',
  server_restart: '서버 다시 켬',
  quit: '그만둠',
  timeout: '시간 끝',
  lost: '틀려서 끝',
  wrong: '틀려서 끝',
};
const endText = (r) => (r ? END[r] ?? r : '진행 중?');
const h = (title) => {
  console.log('');
  console.log(`■ ${title}`);
};

const client = new pg.Client({ connectionString: DATABASE_URL });
await client.connect();
// ★ 읽기만 — 이 연결의 모든 트랜잭션을 읽기 전용으로(실수로라도 쓰지 못한다)
await client.query('SET SESSION CHARACTERISTICS AS TRANSACTION READ ONLY');
const q = async (sql, params = []) => (await client.query(sql, params)).rows;

try {
  const hasAuth = (await q(`SELECT to_regclass('public.auth_events') IS NOT NULL AS ok`))[0].ok;

  // ── 대상 계정(봇 빼기 · --account)
  let accountFilter = null;
  if (ACCOUNT) {
    const r = await q(`SELECT id::text FROM accounts WHERE id::text = $1 OR login_id = lower($1)`, [ACCOUNT]);
    if (!r.length) {
      console.error(`계정을 찾을 수 없습니다: ${ACCOUNT}`);
      process.exit(1);
    }
    accountFilter = r[0].id;
  }
  const people = await q(
    `SELECT id::text, login_id, nickname, stat_exclude FROM accounts
      WHERE ($1::boolean OR stat_exclude IS DISTINCT FROM 'bot') AND ($2::bigint IS NULL OR id = $2)`,
    [WITH_BOTS, accountFilter],
  );
  const ids = people.map((p) => p.id);
  // ★ R137 — 닉네임 뒤 딱지 표시 · 사람 수 합계는 딱지 없는 사람만(counted)
  const nick = new Map(people.map((p) => [p.id, `${p.nickname}${p.stat_exclude === 'exception' ? ' (예외)' : p.stat_exclude === 'bot' ? ' 🤖' : ''}`]));
  const counted = new Set(people.filter((p) => !p.stat_exclude).map((p) => p.id));
  const P = [since, ids]; // $1 = 시작 · $2 = 계정들

  console.log(`퀴즈도장 기록 요약 — ${kst(since)} 부터 지금까지(한국 시각)${accountFilter ? ` · 계정 #${accountFilter} ${nick.get(accountFilter) ?? ''}` : ''}${WITH_BOTS ? ' · 봇 포함' : ' · 봇 딱지 계정 뺌'} · 사람 수 합계 = 딱지(예외 · 봇) 없는 사람만`);
  if (!hasAuth) console.log('  ★ auth_events 표가 아직 없다(마이그레이션 0045 전) — 로그인 · 가입 · 실패 칸은 비어 있다');

  // ── 같이 하기 판(봇만 있는 판은 뺀다 — 대상 계정이 한 명이라도 있는 판)
  const games = await q(
    `SELECT g.id::text, g.started_at, g.ended_at, g.end_reason, g.site, r.title,
            CASE WHEN g.mode = 'minigame' AND EXISTS (SELECT 1 FROM minigame_runs m WHERE m.game_id = g.id AND m.minigame_key = 'song') THEN 'song' ELSE g.mode END AS mode,
            (SELECT json_agg(json_build_object('a', gp.account_id::text, 's', gp.final_score, 'k', gp.final_rank) ORDER BY gp.final_rank NULLS LAST, gp.final_score DESC NULLS LAST)
               FROM game_players gp WHERE gp.game_id = g.id) AS players
       FROM games g LEFT JOIN rooms r ON r.id = g.room_id
      WHERE g.started_at >= $1 AND EXISTS (SELECT 1 FROM game_players gp WHERE gp.game_id = g.id AND gp.account_id::text = ANY($2))
      ORDER BY g.started_at DESC`,
    P,
  );
  const solos = await q(
    `SELECT s.id::text, s.account_id::text AS a, s.started_at, s.ended_at, s.correct, s.end_reason, s.belt_before, s.belt_after, s.items,
            (SELECT coalesce(sum(amount), 0) FROM point_grants g WHERE g.reason = 'solo' AND g.ref_type = 'solo_run' AND g.ref_id = s.id)::int AS pts
       FROM solo_runs s WHERE s.started_at >= $1 AND s.account_id::text = ANY($2)
      ORDER BY s.started_at DESC`,
    P,
  );
  // 미니게임 판(같이 하기 판 안의 미니게임 + 따로 연 미니게임 — 연습 제외 · 노래는 위 판으로 셌다)
  const mgRuns = await q(
    `SELECT m.id::text, m.started_at, m.minigame_key FROM minigame_runs m
      WHERE m.started_at >= $1 AND NOT m.practice AND m.minigame_key <> 'song'
        AND EXISTS (SELECT 1 FROM minigame_players p WHERE p.run_id = m.id AND p.account_id::text = ANY($2))`,
    P,
  );
  // 포인트 — 번 것(맞힘 + 기출 덤 · 미니게임 보상 · 지급(혼자 하기 · 띠 · 제보 채택 …)) · 쓴 것
  const earnRows = await q(
    `SELECT account_id::text AS a, at, amount FROM (
        SELECT account_id, received_at AS at, (CASE WHEN video_id IS NOT NULL THEN 2 ELSE 1 END) AS amount FROM answer_events WHERE accepted AND received_at >= $1
        UNION ALL SELECT account_id, created_at, amount FROM minigame_rewards WHERE created_at >= $1
        UNION ALL SELECT account_id, created_at, amount FROM point_grants WHERE created_at >= $1
     ) x WHERE account_id::text = ANY($2)`,
    P,
  );
  const spendRows = await q(`SELECT account_id::text AS a, created_at AS at, amount FROM point_spends WHERE created_at >= $1 AND account_id::text = ANY($2)`, P);
  const reports = await q(
    `SELECT id::text, created_at, kind, screen, left(text, 60) AS text, account_id::text AS a, handled_at FROM app_reports
      WHERE created_at >= $1 AND (account_id IS NULL OR account_id::text = ANY($2)) ORDER BY created_at DESC`,
    P,
  );
  const auth = hasAuth
    ? await q(
        `SELECT at, kind, account_id::text AS a, login_id, ip FROM auth_events
          WHERE at >= $1 AND (account_id IS NULL OR account_id::text = ANY($2)) ${accountFilter ? 'AND account_id IS NOT NULL' : ''} ORDER BY at`,
        P,
      )
    : [];
  const signups = await q(`SELECT id::text AS a, created_at FROM accounts WHERE created_at >= $1 AND id::text = ANY($2)`, P);

  // ── 1. 날마다
  const days = new Map();
  const day = (d) => {
    const k = kstDay(d);
    if (!days.has(k)) days.set(k, { who: new Set(), signup: 0, modes: {}, solo: 0, mg: 0, earn: 0, spend: 0, reports: 0, fail: 0 });
    return days.get(k);
  };
  for (const g of games) {
    const d = day(g.started_at);
    d.modes[g.mode] = (d.modes[g.mode] ?? 0) + 1;
    for (const p of g.players ?? []) if (counted.has(p.a)) d.who.add(p.a);
  }
  for (const s of solos) {
    const d = day(s.started_at);
    d.solo += 1;
    if (counted.has(s.a)) d.who.add(s.a);
  }
  for (const m of mgRuns) day(m.started_at).mg += 1;
  for (const e of earnRows) day(e.at).earn += Number(e.amount);
  for (const e of spendRows) day(e.at).spend += Number(e.amount);
  for (const r of reports) day(r.created_at).reports += 1;
  for (const s of signups) day(s.created_at).signup += 1;
  for (const a of auth) {
    const d = day(a.at);
    if (a.kind === 'login_fail') d.fail += 1;
    if ((a.kind === 'login' || a.kind === 'signup') && a.a && counted.has(a.a)) d.who.add(a.a);
  }
  h('날마다');
  const modeText = (m) => Object.entries(m).map(([k, n]) => `${MODE[k] ?? k}${n}`).join(' ') || '-';
  table(
    [{ h: '날짜', w: 10 }, { h: '접속', w: 4, r: true }, { h: '가입', w: 4, r: true }, { h: '같이 하기 판(모드별)', w: 26 }, { h: '혼자', w: 4, r: true }, { h: '미니', w: 4, r: true }, { h: '번P', w: 6, r: true }, { h: '쓴P', w: 6, r: true }, { h: '제보', w: 4, r: true }, { h: '로그인실패', w: 10, r: true }],
    [...days.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([k, d]) => [k, d.who.size, d.signup, modeText(d.modes), d.solo, d.mg, d.earn, d.spend, d.reports, hasAuth ? d.fail : '-']),
  );

  // ── 2. 같이 하기 판 목록
  h(`같이 하기 판 ${games.length}개${games.length > LIMIT ? ` (최근 ${LIMIT}개만 — --limit)` : ''}`);
  const playersText = (ps) => (ps ?? []).map((p) => `${nick.get(p.a) ?? `#${p.a}`} ${p.s ?? 0}${p.k ? `(${p.k}등)` : ''}`).join(' · ');
  table(
    [{ h: '시작', w: 11 }, { h: '시간', w: 5, r: true }, { h: '모드', w: 6 }, { h: '방 제목', w: 14 }, { h: '사람들(점수 · 순위)', w: 46 }, { h: '끝난 까닭', w: 12 }],
    games.slice(0, LIMIT).map((g) => [kst(g.started_at), mins(g.started_at, g.ended_at), MODE[g.mode] ?? g.mode, g.title ?? '-', playersText(g.players), endText(g.end_reason)]),
  );

  // ── 3. 혼자 하기 목록
  h(`혼자 하기 ${solos.length}판${solos.length > LIMIT ? ` (최근 ${LIMIT}판만)` : ''}`);
  const itemText = (it) => {
    const used = it?.used ?? {};
    const parts = [['hint', '힌트'], ['initial', '초성'], ['skip', '넘기기']].filter(([k]) => Number(used[k] ?? 0) > 0).map(([k, l]) => `${l}${used[k]}`);
    return parts.join(' ') || '-';
  };
  const beltText = (s) => (s.belt_after !== null && s.belt_after !== s.belt_before ? `${beltLabel(s.belt_before)}→${beltLabel(s.belt_after)}` : beltLabel(s.belt_after ?? s.belt_before));
  table(
    [{ h: '시각', w: 11 }, { h: '닉네임', w: 12 }, { h: '맞힘', w: 4, r: true }, { h: '띠', w: 24 }, { h: '쓴 아이템', w: 18 }, { h: '번P', w: 5, r: true }, { h: '끝', w: 10 }],
    solos.slice(0, LIMIT).map((s) => [kst(s.started_at), nick.get(s.a) ?? `#${s.a}`, s.correct ?? 0, beltText(s), itemText(s.items), s.pts, endText(s.end_reason)]),
  );

  // ── 4. 사람별
  const per = new Map();
  const pp = (a) => {
    if (!per.has(a)) per.set(a, { last: null, games: 0, solo: 0, earn: 0, spend: 0 });
    return per.get(a);
  };
  const seen = (a, at) => {
    const p = pp(a);
    if (!p.last || new Date(at) > new Date(p.last)) p.last = at;
  };
  for (const g of games) for (const p of g.players ?? []) if (ids.includes(p.a)) {
    pp(p.a).games += 1;
    seen(p.a, g.ended_at ?? g.started_at);
  }
  for (const s of solos) {
    pp(s.a).solo += 1;
    seen(s.a, s.ended_at ?? s.started_at);
  }
  for (const a of auth) if (a.a && (a.kind === 'login' || a.kind === 'signup' || a.kind === 'logout')) seen(a.a, a.at);
  for (const e of earnRows) pp(e.a).earn += Number(e.amount);
  for (const e of spendRows) pp(e.a).spend += Number(e.amount);
  const balances = per.size
    ? new Map(
        (
          await q(
            `SELECT a.id::text AS a,
                    ((SELECT count(*) FROM answer_events e WHERE e.account_id = a.id AND e.accepted)
                     + (SELECT count(*) FROM answer_events e WHERE e.account_id = a.id AND e.accepted AND e.video_id IS NOT NULL)
                     + (SELECT coalesce(sum(amount), 0) FROM minigame_rewards r WHERE r.account_id = a.id)
                     + (SELECT coalesce(sum(amount), 0) FROM point_grants g WHERE g.account_id = a.id)
                     - (SELECT coalesce(sum(amount), 0) FROM point_spends s WHERE s.account_id = a.id))::int AS bal
               FROM accounts a WHERE a.id::text = ANY($1)`,
            [[...per.keys()]],
          )
        ).map((r) => [r.a, r.bal]),
      )
    : new Map();
  const perCounted = [...per.keys()].filter((a) => counted.has(a)).length;
  h(`사람별 ${perCounted}명${per.size > perCounted ? ` (+ 딱지 ${per.size - perCounted}명 — 합계에서 뺌)` : ''}`);
  table(
    [{ h: '닉네임', w: 14 }, { h: '번호', w: 6, r: true }, { h: '마지막 접속', w: 11 }, { h: '같이', w: 4, r: true }, { h: '혼자', w: 4, r: true }, { h: '기간 번P', w: 8, r: true }, { h: '기간 쓴P', w: 8, r: true }, { h: '잔액', w: 7, r: true }],
    [...per.entries()]
      .sort((a, b) => new Date(b[1].last ?? 0) - new Date(a[1].last ?? 0))
      .map(([a, p]) => [nick.get(a) ?? '-', `#${a}`, kst(p.last), p.games, p.solo, p.earn, p.spend, balances.get(a) ?? '-']),
  );

  // ── 5. 눈에 띄는 것
  h('눈에 띄는 것');
  let notes = 0;
  // 한 계정이 한 시간에 번 포인트 — 150P 넘으면(보통 판 하나 10~40P · 혼자 하기 한 판 수십 P)
  const HOUR_LIMIT = 150;
  const hourly = new Map();
  for (const e of earnRows) {
    const k = `${e.a}|${new Date(e.at).toISOString().slice(0, 13)}`;
    hourly.set(k, (hourly.get(k) ?? 0) + Number(e.amount));
  }
  for (const [k, n] of [...hourly.entries()].filter(([, n]) => n > HOUR_LIMIT).sort((a, b) => b[1] - a[1]).slice(0, 10)) {
    const [a, hr] = k.split('|');
    console.log(`  · 포인트 많이 범: ${nick.get(a) ?? `#${a}`}(#${a}) ${kst(`${hr}:00:00Z`)} 한 시간에 ${n}P (기준 ${HOUR_LIMIT}P)`);
    notes += 1;
  }
  if (hasAuth) {
    const failById = new Map();
    const failByIp = new Map();
    for (const a of auth.filter((x) => x.kind === 'login_fail')) {
      failById.set(a.login_id ?? '-', (failById.get(a.login_id ?? '-') ?? 0) + 1);
      failByIp.set(a.ip ?? '-', (failByIp.get(a.ip ?? '-') ?? 0) + 1);
    }
    for (const [id, n] of [...failById].filter(([, n]) => n >= 5).sort((a, b) => b[1] - a[1]).slice(0, 10)) {
      console.log(`  · 로그인 실패가 몰린 아이디: ${id} ${n}번`);
      notes += 1;
    }
    for (const [ip, n] of [...failByIp].filter(([, n]) => n >= 10).sort((a, b) => b[1] - a[1]).slice(0, 10)) {
      console.log(`  · 로그인 실패가 몰린 IP: ${ip} ${n}번`);
      notes += 1;
    }
    const locks = auth.filter((x) => x.kind === 'locked');
    if (locks.length) {
      console.log(`  · 잠김 ${locks.length}번: ${[...new Set(locks.map((x) => x.login_id ?? `#${x.a}`))].slice(0, 8).join(', ')}`);
      notes += 1;
    }
  }
  const open = reports.filter((r) => !r.handled_at);
  if (open.length) {
    console.log(`  · 새 제보 ${open.length}건(처리 안 함) — 자세히는 npm run reports:report`);
    for (const r of open.slice(0, 5)) console.log(`      ${kst(r.created_at)} [${r.kind}] ${cut(r.screen ?? '-', 12)} ${cut(nick.get(r.a) ?? (r.a ? `#${r.a}` : '로그인 전'), 12)}: ${cut((r.text ?? '').replace(/\s+/g, ' '), 52)}`);
    notes += 1;
  }
  if (!notes) console.log('  (없음)');
  console.log('');
} finally {
  await client.end();
}
