#!/usr/bin/env node
// =============================================================================
// ★★ R137 — 계정 목록 · 계정 보기 (ops.bat 메뉴 5 · 6 · 7 이 ssh 로 서버 노트북에서 부른다 — 읽기만)
//   옛: ops.mjs 가 작업 PC 의 DATABASE_URL(옛 Docker 사본)을 직접 읽었다 → 실 DB 는 노트북이라 이 스크립트로 옮겼다.
//
//   node scripts/accounts-list.mjs                       ← 계정 목록(잔액 · 가입 · 마지막 판 · 딱지) — 봇 딱지는 뺀 수만
//   node scripts/accounts-list.mjs --show "a1,b2 c3"     ← 그 아이디들만 한 줄씩(없는 아이디는 ✗ · 하나라도 없으면 exit 3)
// ★ 잔액 = 서버 POINTS_SQL 과 같은 셈(맞힘 + 유튜브 기출 덤 + 미니게임 보상 + 지급 − 씀).
// =============================================================================
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
try {
  process.loadEnvFile?.(path.join(ROOT, '.env'));
} catch {
  /* .env 없음 */
}
const { STAT_EXCLUDE_LABEL } = await import('../shared/dist/statExclude.js');
const args = process.argv.slice(2);
const SHOW = args.includes('--show') ? args[args.indexOf('--show') + 1] ?? '' : null;

const BALANCE = `
  (SELECT count(*) FROM answer_events WHERE account_id = a.id AND accepted)::int
  + (SELECT count(*) FROM answer_events WHERE account_id = a.id AND accepted AND video_id IS NOT NULL)::int
  + (SELECT coalesce(sum(amount),0) FROM minigame_rewards WHERE account_id = a.id)::int
  + (SELECT coalesce(sum(amount),0) FROM point_grants WHERE account_id = a.id)::int
  - (SELECT coalesce(sum(amount),0) FROM point_spends WHERE account_id = a.id)::int`;
const width = (s) => [...String(s)].reduce((n, ch) => n + (/[ᄀ-ᇿ　-〿぀-ヿ一-鿿가-힯＀-￯]/.test(ch) ? 2 : 1), 0);
const pad = (s, n) => String(s) + ' '.repeat(Math.max(0, n - width(s)));
const d = (t) => (t ? new Date(new Date(t).getTime() + 9 * 3600_000).toISOString().slice(0, 10) : '-');
const tag = (k) => (k ? ` [${STAT_EXCLUDE_LABEL[k] ?? k}]` : '');

const db = new pg.Client({ connectionString: process.env.DATABASE_URL ?? 'postgresql://quiz:quizlocal@localhost:5434/quizweb' });
await db.connect();
await db.query('SET SESSION CHARACTERISTICS AS TRANSACTION READ ONLY');
try {
  if (SHOW !== null) {
    const logins = [...new Set(SHOW.split(/[\s,]+/).map((x) => x.trim().toLowerCase()).filter(Boolean))];
    const rows = (await db.query(`SELECT a.login_id, a.nickname, a.created_at, a.stat_exclude, ${BALANCE} AS balance FROM accounts a WHERE a.login_id = ANY($1)`, [logins])).rows;
    const by = new Map(rows.map((r) => [r.login_id, r]));
    let missing = 0;
    for (const l of logins) {
      const a = by.get(l);
      if (!a) {
        missing += 1;
        console.log(`  ✗ 없는 아이디: ${l}`);
      } else console.log(`  → ${a.login_id} (${a.nickname}) · 잔액 ${a.balance}P · 가입 ${d(a.created_at)}${a.stat_exclude === 'bot' ? ' · ★ 봇 딱지(포인트 주기 · 채택 거절)' : a.stat_exclude ? ' · 예외 딱지(통계에서만 빠짐)' : ''}`);
    }
    process.exit(missing ? 3 : 0);
  }
  const r = await db.query(
    `SELECT a.login_id, a.nickname, a.created_at, a.stat_exclude, ${BALANCE} AS balance,
            (SELECT max(started_at) FROM games g JOIN game_players gp ON gp.game_id = g.id WHERE gp.account_id = a.id) AS last_game,
            (SELECT max(started_at) FROM solo_runs s WHERE s.account_id = a.id) AS last_solo
       FROM accounts a ORDER BY a.id`,
  );
  const rows = r.rows.filter((x) => x.stat_exclude !== 'bot');
  console.log(`  계정 ${rows.length}명 (봇 딱지 ${r.rows.length - rows.length}개 뺌 · [예외] = 통계에서만 빠지는 사람)`);
  console.log(`  ${pad('아이디', 16)} ${pad('닉네임', 18)} ${'잔액'.padStart(6)}  가입        마지막 판   마지막 혼자`);
  for (const x of rows) console.log(`  ${pad(x.login_id, 16)} ${pad(x.nickname, 18)} ${String(x.balance).padStart(5)}P  ${d(x.created_at)}  ${d(x.last_game)}  ${d(x.last_solo)}${tag(x.stat_exclude)}`);
} finally {
  await db.end();
}
