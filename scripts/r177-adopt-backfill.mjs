#!/usr/bin/env node
// =============================================================================
// ★★★ R177 — 카이지(계정 4477)에게 손으로 준 415P(지급 #543)의 제보 83건에 "채택 · 지급 #543"을 적는 한 번짜리
//   node scripts/r177-adopt-backfill.mjs          확인만(쓰기 0 · exit 2)
//   node scripts/r177-adopt-backfill.mjs --yes    적기(DATABASE_URL 로 DB 를 고른다 · 기본 = 이 PC 의 quizweb)
// ★ 적는 것 = adopted_at(지급한 때) · adopted_grant_id 만. 포인트를 주지 않고 처리 표시(handled_at · note)도 안 건드린다.
// ★ 하나라도 어긋나면(지급 금액 · 계정 · 제보 수 · 지급 뒤에 온 제보 · 다른 지급으로 이미 채택) 전부 멈춘다. 두 번 돌려도 같다.
// =============================================================================
import pg from 'pg';
import { adminDb, die } from './points-admin-lib.mjs';

const GRANT = '543', ACCOUNT = '4477', EACH = 5;
const IDS = ['131', ...Array.from({ length: 82 }, (_, i) => String(136 + i))]; // #131 · #136~#217
const db = new pg.Client({ connectionString: adminDb().url });
await db.connect();
try {
  await db.query('BEGIN');
  const g = (await db.query(`SELECT account_id::text, amount, reason, created_at FROM point_grants WHERE id = $1`, [GRANT])).rows[0];
  if (!g || g.account_id !== ACCOUNT || g.reason !== 'admin' || g.amount !== IDS.length * EACH) die(`지급 #${GRANT} 이 기대와 다르다: ${JSON.stringify(g ?? null)}`);
  const rows = (await db.query(`SELECT id::text, account_id::text, created_at, handled_at, adopted_at, adopted_grant_id::text AS gid FROM app_reports WHERE id = ANY($1::bigint[]) ORDER BY id FOR UPDATE`, [IDS])).rows;
  const bad = rows.filter((r) => r.account_id !== ACCOUNT || r.created_at > g.created_at || (r.adopted_at && r.gid !== GRANT));
  if (rows.length !== IDS.length || bad.length) die(`제보가 기대와 다르다: ${rows.length}/${IDS.length}건 · 어긋남 ${bad.map((r) => r.id).join(', ') || '없음'}`);
  const todo = rows.filter((r) => !r.adopted_at).map((r) => r.id);
  console.log(`[r177] 제보 ${rows.length}건 × ${EACH}P = 지급 #${GRANT} ${g.amount}P · 적을 것 ${todo.length} · 이미 적힘 ${rows.length - todo.length} · 아직 처리 전 ${rows.filter((r) => !r.handled_at).length}(그대로 둔다)`);
  if (!process.argv.includes('--yes')) {
    await db.query('ROLLBACK');
    console.log('[r177] ★ 맞으면 --yes 를 붙여 다시(지금은 쓰지 않았다)');
    process.exitCode = 2;
  } else {
    const n = (await db.query(`UPDATE app_reports SET adopted_at = $2, adopted_grant_id = $3 WHERE id = ANY($1::bigint[])`, [todo, g.created_at, GRANT])).rowCount;
    await db.query('COMMIT');
    console.log(`[r177] ✔ ${n}건에 채택 · 지급 #${GRANT} 적음`);
  }
} finally {
  await db.end();
}
