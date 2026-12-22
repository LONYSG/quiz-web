// =============================================================================
// ★★★ R127 — 혼자 하기 맞힌 문제 1P: 판 끝 · 서버 다시 켬 길을 서버 함수로 직접 시험한다(검사 DB quizweb_test 만)
//   node scripts/r127-points-check.mjs   (먼저 npm run build — server/dist 를 부른다)
//
//   ① finishSoloRun 을 같은 판에 두 번 불러도 지급 줄은 하나(두 번째는 0P)
//   ② 서버가 다시 켜져 닫힌 판(closeOpenSoloRuns · server_restart): 새 코드가 연 판(flags.pays)은 맞힌 수만큼 한 줄 · 옛 판(pays 없음)은 0
//      · 부팅 정리를 두 번 돌려도 그대로 · 이미 끝난 지난 판은 건드리지 않는다
// =============================================================================

import pg from 'pg';
import { useTestDb } from './test-db.mjs';

await useTestDb('r127-points');
const { finishSoloRun } = await import('../server/dist/solo/db.js');
// ★★★ R168 — 부팅 정리는 solo/recover.ts 로 옮겼다(resume: false = 이을 수 없을 때의 길 — 기록 넣고 닫음)
const { recoverOpenSoloRuns } = await import('../server/dist/solo/recover.js');
const closeOpenSoloRuns = () => recoverOpenSoloRuns({ resume: false, belt: false });

let pass = 0;
let fail = 0;
const ok = (name, cond, detail = '') => {
  if (cond) pass += 1;
  else fail += 1;
  console.log(`  ${cond ? 'OK  ' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
};

const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
await c.connect();
const login = `r127pc_${Date.now().toString(36)}`;
const acc = (await c.query(`INSERT INTO accounts (login_id, password_hash, nickname) VALUES ($1, 'x', '포인트검사') RETURNING id::text AS id`, [login])).rows[0].id;
const q = (await c.query(`SELECT id FROM questions LIMIT 4`)).rows.map((r) => r.id);
const grants = async () => (await c.query(`SELECT ref_id::text AS ref, amount FROM point_grants WHERE account_id = $1 AND reason = 'solo' ORDER BY id`, [acc])).rows;
const mkRun = async (flags, ended = false) =>
  (
    await c.query(
      `INSERT INTO solo_runs (account_id, ramp_version, is_bot, flags, ended_at, correct, asked, end_reason) VALUES ($1, 1, true, $2::jsonb, $3, $4, $5, $6) RETURNING id::text AS id`,
      [acc, JSON.stringify(flags), ended ? new Date() : null, ended ? 4 : 0, ended ? 6 : 0, ended ? 'lives' : null],
    )
  ).rows[0].id;
const answer = (run, n, correct) =>
  c.query(`INSERT INTO solo_answers (run_id, n, question_id, grade, text_hash, shown_at, limit_ms, correct, "end") VALUES ($1, $2, $3, 1, 'x', now(), 20000, $4, $5)`, [run, n, q[(n - 1) % q.length], correct, correct ? 'correct' : 'timeout']);

try {
  // ① 판 끝 두 번
  const r1 = await mkRun({ pays: 1 });
  const f1 = await finishSoloRun({ runId: r1, accountId: acc, correct: 3, asked: 5, reason: 'lives', flags: {}, belt: false });
  const f2 = await finishSoloRun({ runId: r1, accountId: acc, correct: 3, asked: 5, reason: 'lives', flags: {}, belt: false });
  let g = await grants();
  ok('① 판 끝 — 맞힌 3 → 3P 한 줄', f1.soloPoints === 3 && g.length === 1 && g[0].ref === r1 && g[0].amount === 3, JSON.stringify({ f1: f1.soloPoints, g }));
  ok('① 판 끝을 두 번 불러도 한 줄(두 번째 0P)', f2.soloPoints === 0 && g.length === 1, JSON.stringify({ f2: f2.soloPoints }));
  const flags1 = (await c.query(`SELECT flags FROM solo_runs WHERE id = $1`, [r1])).rows[0].flags;
  ok('① 판 끝 뒤에도 flags.pays 가 남는다(끝 기록이 덮지 않는다)', flags1?.pays === 1, JSON.stringify(flags1));
  // 맞힘 0 이면 줄 없음
  const r0 = await mkRun({ pays: 1 });
  const f0 = await finishSoloRun({ runId: r0, accountId: acc, correct: 0, asked: 3, reason: 'lives', flags: {}, belt: false });
  ok('① 맞힘 0 → 지급 줄 없음', f0.soloPoints === 0 && !(await grants()).some((x) => x.ref === r0));

  // ② 서버 다시 켬 — 새 판(pays · 맞힘 2 · 틀림 1) · 옛 판(pays 없음 · 맞힘 2) · 이미 끝난 지난 판(맞힘 4)
  const rNew = await mkRun({ pays: 1 });
  await answer(rNew, 1, true);
  await answer(rNew, 2, false);
  await answer(rNew, 3, true);
  const rPast = await mkRun({}, true);
  // 다른 계정의 열린 판도 닫히므로(검사 DB) — 이 계정 것만 본다
  await closeOpenSoloRuns();
  g = await grants();
  const st = (await c.query(`SELECT id::text AS id, end_reason, correct FROM solo_runs WHERE id = ANY($1::bigint[])`, [[rNew, rPast]])).rows;
  ok('② 서버 다시 켬 — 새 판 닫힘(server_restart · 맞힘 2) → 2P 한 줄', g.some((x) => x.ref === rNew && x.amount === 2) && st.find((x) => x.id === rNew)?.end_reason === 'server_restart', JSON.stringify({ g, st }));
  ok('② 이미 끝난 지난 판은 그대로(지급 없음 · 끝난 까닭 그대로)', !g.some((x) => x.ref === rPast) && st.find((x) => x.id === rPast)?.end_reason === 'lives');
  await closeOpenSoloRuns();
  const g2 = await grants();
  ok('② 부팅 정리를 두 번 돌려도 그대로', g2.length === g.length, `${g.length} → ${g2.length}`);
  ok('합 — 이 계정 혼자 하기 포인트 = 3 + 2', g2.reduce((s, x) => s + x.amount, 0) === 5, JSON.stringify(g2));
} finally {
  await c.query(`DELETE FROM accounts WHERE id = $1`, [acc]);
  await c.end();
  const { getPool } = await import('../server/dist/db/pool.js');
  await getPool().end().catch(() => undefined);
}
console.log(`\n[결과] ${pass}/${pass + fail} 통과`);
process.exit(fail ? 1 : 0);
