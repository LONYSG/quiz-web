#!/usr/bin/env node
// =============================================================================
// ★★ R137 — 통계 제외 딱지(예외 · 봇) 붙이기 / 떼기 / 목록 (accounts.stat_exclude · 마이그레이션 0046)
//
//   찬종 2026-12-02: "'예외' 라는 딱지를 하나 만들어서 '예외' 딱지 붙은 사람들 기록은 … 통계로 일절 사용하지 않는걸로.
//                     이 예외 처리는 ops.bat 에도 기능 추가해줘. 내가 임의로 추가할 수도 있게 해."
//
//   node scripts/stat-exclude.mjs --find <아이디 또는 닉네임>                    (찾기 — 읽기만)
//   node scripts/stat-exclude.mjs --on <아이디> --kind exception --note "메모"     (보여 주기만 — 쓰기 0 · exit 2)
//   node scripts/stat-exclude.mjs --on <아이디> --kind exception --note "메모" --yes
//   node scripts/stat-exclude.mjs --on <아이디> --kind bot --note "보안 검사 계정" --yes
//   node scripts/stat-exclude.mjs --off <아이디> --yes                              (떼기)
//   node scripts/stat-exclude.mjs --list [--bots]                                   (예외만 · --bots 면 봇까지)
//
// ★ 딱지가 하는 일(shared/src/statExclude.ts): 통계(문항 정답률 · 난이도 · 근접 오답 · 평가 셈 · 사람 수)에서 뺀다.
//   'exception' = 통계에서만 · 'bot' = 그에 더해 포인트 주기 · 평가 채택 거절 · 보고에서 기본 숨김.
//   통계는 늘 accounts 를 이어 붙여 지금 딱지로 거른다 → 떼면 지난 기록이 다시 통계에 든다(지난 줄은 고치지 않는다).
// ★ 포인트 · 띠 · 계정은 건드리지 않는다. 실 서버에서는 ops.bat 이 ssh 로 노트북에서 부른다(remote-run.mjs).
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
const { STAT_EXCLUDE_KINDS, STAT_EXCLUDE_LABEL } = await import('../shared/dist/statExclude.js');

const args = process.argv.slice(2);
const opt = (n) => (args.includes(n) && args[args.indexOf(n) + 1] !== undefined && !args[args.indexOf(n) + 1].startsWith('--') ? args[args.indexOf(n) + 1] : null);
const die = (m, code = 1) => {
  console.error(`[예외] ✘ ${m}`);
  process.exit(code);
};
const FIND = opt('--find');
const ON = opt('--on');
const OFF = opt('--off');
const LIST = args.includes('--list');
const KIND = opt('--kind') ?? 'exception';
const NOTE = opt('--note');
const YES = args.includes('--yes');
const BOTS = args.includes('--bots');
if ([FIND, ON, OFF, LIST || null].filter(Boolean).length !== 1) {
  die('사용: --find <아이디 또는 닉네임> | --on <아이디> --kind exception|bot --note "메모" [--yes] | --off <아이디> [--yes] | --list [--bots]');
}
if (ON && !STAT_EXCLUDE_KINDS.includes(KIND)) die(`--kind 는 ${STAT_EXCLUDE_KINDS.join(' · ')}`);
if (ON && !NOTE) die('--note "메모 한 줄"이 필요하다(왜 붙이는지 — 예: OCR+AI 자동 입력 · 본인 확인 12-02)');
if (NOTE && [...NOTE].length > 200) die('메모는 200자까지');

const label = (k) => (k ? STAT_EXCLUDE_LABEL[k] ?? k : '없음');
const day = (d) => (d ? new Date(new Date(d).getTime() + 9 * 3600_000).toISOString().slice(0, 10) : '-');
const kst = (d) => (d ? new Date(new Date(d).getTime() + 9 * 3600_000).toISOString().slice(0, 16).replace('T', ' ') : '-');

let beltLabel = (s) => (s === null || s === undefined ? '띠 없음' : `띠${s}`);
try {
  beltLabel = (await import('../shared/dist/solo.js')).beltLabel ?? beltLabel;
} catch {
  /* 빌드 전 */
}

const db = new pg.Client({ connectionString: process.env.DATABASE_URL ?? 'postgresql://quiz:quizlocal@localhost:5434/quizweb' });
await db.connect();

/** 계정 줄(보여 주기용) — 아이디 · 닉네임 · 가입일 · 띠 · 혼자 하기 최고 · 판 수 · 지금 딱지 */
const ACCOUNT_SQL = `
  SELECT a.id::text, a.login_id, a.nickname, a.created_at, a.belt_step, a.solo_best,
         a.stat_exclude, a.stat_exclude_note, a.stat_exclude_at,
         (SELECT count(*) FROM game_players gp WHERE gp.account_id = a.id)::int AS games,
         (SELECT count(*) FROM solo_runs s WHERE s.account_id = a.id AND s.ended_at IS NOT NULL)::int AS solos
    FROM accounts a`;
const show = (a) =>
  `  ${a.login_id} · ${a.nickname} · 가입 ${day(a.created_at)} · ${beltLabel(a.belt_step)} · 혼자 최고 ${a.solo_best ?? 0} · 같이 ${a.games}판 · 혼자 ${a.solos}판 · 딱지 ${label(a.stat_exclude)}${a.stat_exclude ? ` (${kst(a.stat_exclude_at)} · ${a.stat_exclude_note ?? '-'})` : ''}`;

try {
  if (FIND) {
    // 아이디(정확히 · 대소문자 무시) 또는 닉네임(정확히 → 없으면 들어 있는 것) — 찬종은 닉네임으로 안다(일본어 · 한글 그대로)
    const term = FIND.trim();
    let rows = (await db.query(`${ACCOUNT_SQL} WHERE a.login_id = lower($1) OR a.nickname = $1 ORDER BY a.id`, [term])).rows;
    if (!rows.length) rows = (await db.query(`${ACCOUNT_SQL} WHERE a.nickname ILIKE '%' || $1 || '%' OR a.login_id ILIKE '%' || $1 || '%' ORDER BY a.id LIMIT 20`, [term])).rows;
    console.log(`[예외] "${term}" 로 찾은 계정 ${rows.length}개${rows.length === 20 ? '(앞 20개만)' : ''}`);
    for (const a of rows) console.log(show(a));
    process.exit(rows.length ? 0 : 3);
  }

  if (LIST) {
    const rows = (await db.query(`${ACCOUNT_SQL} WHERE ${BOTS ? 'a.stat_exclude IS NOT NULL' : `a.stat_exclude = 'exception'`} ORDER BY a.stat_exclude, a.stat_exclude_at DESC NULLS LAST, a.id`)).rows;
    const nBot = (await db.query(`SELECT count(*)::int AS n FROM accounts WHERE stat_exclude = 'bot'`)).rows[0].n;
    console.log(`[예외] 예외 딱지 ${rows.filter((r) => r.stat_exclude === 'exception').length}명 · 봇 딱지 ${nBot}개${BOTS ? '' : '(숨김 — 봇까지 보려면 --bots)'}`);
    for (const a of rows) console.log(show(a));
    if (!rows.length) console.log('  (없음)');
    process.exit(0);
  }

  const login = (ON ?? OFF).trim().toLowerCase();
  const a = (await db.query(`${ACCOUNT_SQL} WHERE a.login_id = $1`, [login])).rows[0];
  if (!a) die(`아이디 ${login} 이 없다(닉네임이면 --find 로 아이디를 먼저 찾는다)`);
  console.log(show(a));

  if (ON) {
    if (a.stat_exclude === KIND) {
      console.log(`[예외] 이미 ${label(KIND)} 딱지가 있다 — 바꾸지 않음`);
      process.exit(0);
    }
    const what = `${a.login_id}(${a.nickname}) 에 ${label(KIND)} 딱지${a.stat_exclude ? `(지금 ${label(a.stat_exclude)} → ${label(KIND)})` : ''} · 메모 "${NOTE}"`;
    if (!YES) {
      console.log(`[예외] 할 것: ${what} — 맞으면 --yes 를 붙여 다시(지금은 쓰지 않았다)`);
      process.exit(2);
    }
    await db.query(`UPDATE accounts SET stat_exclude = $2, stat_exclude_note = $3, stat_exclude_at = now() WHERE id = $1`, [a.id, KIND, NOTE]);
    console.log(`[예외] ✔ ${what} — 이 사람의 지난 기록 · 앞으로의 기록이 통계에서 빠진다(포인트 · 띠 · 계정은 그대로)`);
  } else {
    if (!a.stat_exclude) {
      console.log('[예외] 딱지가 없다 — 바꾸지 않음');
      process.exit(0);
    }
    const what = `${a.login_id}(${a.nickname}) 의 ${label(a.stat_exclude)} 딱지 떼기`;
    if (!YES) {
      console.log(`[예외] 할 것: ${what} — 맞으면 --yes 를 붙여 다시(지금은 쓰지 않았다)`);
      process.exit(2);
    }
    await db.query(`UPDATE accounts SET stat_exclude = NULL, stat_exclude_note = NULL, stat_exclude_at = NULL WHERE id = $1`, [a.id]);
    console.log(`[예외] ✔ ${what} — 지난 기록도 다시 통계에 든다`);
  }
} finally {
  await db.end();
}
