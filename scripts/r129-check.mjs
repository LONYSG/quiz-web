// =============================================================================
// ★★ R129 — 왕도는 있다: 판 끝 · 서버 다시 켬 길을 서버 함수로 직접 시험한다(검사 DB quizweb_test 만)
//   node scripts/r129-check.mjs   (먼저 npm run build — server/dist 를 부른다)
//
//   ① finishSoloRun(skipped 15 · 맞힘 22) → 지급 7P · 내역 글 "혼자 하기 맞힘 7" · 최고 22 · 판 기록 correct 22 · 두 번 불러도 한 줄
//      · 기출 덤은 실제로 푼 것 가운데만(skipped 15 · 맞힘 17 · 기출 5 라고 와도 덤 2) · 맞힘 = 건너뛴 수(15)면 줄 없음
//   ② 서버가 다시 켜져 닫힌 판(closeOpenSoloRuns · server_restart): flags.skipped 15 · 실제 맞힘 2 → 판 correct 17 · 지급 2P(건너뛴 15 는 0P)
//      · 부팅 정리 두 번 = 그대로 · 왕도 값(items.royal.price)은 돌려주지 않고 안 쓴 아이템만 돌려준다(refundRestartedItems)
//   ③ shared soloRunPoints = 판 끝 값(한 식)
// =============================================================================

import pg from 'pg';
import { useTestDb } from './test-db.mjs';

await useTestDb('r129-check');
const { finishSoloRun } = await import('../server/dist/solo/db.js');
// ★★★ R168 — 부팅 정리는 solo/recover.ts 로 옮겼다(resume: false = 이을 수 없을 때의 길 — 기록 넣고 닫음)
const { recoverOpenSoloRuns } = await import('../server/dist/solo/recover.js');
const closeOpenSoloRuns = () => recoverOpenSoloRuns({ resume: false, belt: false });
const { soloRunPoints } = await import('../shared/dist/index.js');

let pass = 0;
let fail = 0;
const ok = (name, cond, detail = '') => {
  if (cond) pass += 1;
  else fail += 1;
  console.log(`  ${cond ? 'OK  ' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
};

const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
await c.connect();
const login = `r129pc_${Date.now().toString(36)}`;
const acc = (await c.query(`INSERT INTO accounts (login_id, password_hash, nickname, solo_best, belt_step) VALUES ($1, 'x', '왕도검사', 15, 5) RETURNING id::text AS id`, [login])).rows[0].id;
const q = (await c.query(`SELECT id FROM questions LIMIT 4`)).rows.map((r) => r.id);
const grants = async () => (await c.query(`SELECT ref_id::text AS ref, amount, note FROM point_grants WHERE account_id = $1 AND reason = 'solo' ORDER BY id`, [acc])).rows;
const mkRun = async (flags) =>
  (await c.query(`INSERT INTO solo_runs (account_id, ramp_version, is_bot, flags) VALUES ($1, 1, true, $2::jsonb) RETURNING id::text AS id`, [acc, JSON.stringify(flags)])).rows[0].id;
const answer = (run, n, correct, items = null) =>
  c.query(`INSERT INTO solo_answers (run_id, n, question_id, grade, text_hash, shown_at, limit_ms, correct, "end", items) VALUES ($1, $2, $3, 2, 'x', now(), 20000, $4, $5, $6)`, [
    run,
    n,
    q[(n - 1) % q.length],
    correct,
    correct ? 'correct' : 'timeout',
    items,
  ]);

try {
  // ① 판 끝
  const r1 = await mkRun({ pays: 1, skipped: 15 });
  const f1 = await finishSoloRun({ runId: r1, accountId: acc, correct: 22, asked: 9, reason: 'lives', flags: {}, belt: false, skipped: 15 });
  const f1b = await finishSoloRun({ runId: r1, accountId: acc, correct: 22, asked: 9, reason: 'lives', flags: {}, belt: false, skipped: 15 });
  let g = await grants();
  const row1 = (await c.query(`SELECT correct, asked, flags FROM solo_runs WHERE id = $1`, [r1])).rows[0];
  ok('① 판 끝 — 15 건너뜀 · 맞힘 22 → 7P 한 줄 · 내역 글 "혼자 하기 맞힘 7"', f1.soloPoints === 7 && g.length === 1 && g[0].amount === 7 && g[0].note === '혼자 하기 맞힘 7', JSON.stringify({ f1: f1.soloPoints, g }));
  ok('① 최고 기록 22(건너뛴 것까지) · 판 기록 correct 22 · flags.skipped 남음', f1.best === 22 && row1.correct === 22 && Number(row1.flags?.skipped) === 15, JSON.stringify({ best: f1.best, row1 }));
  ok('① 판 끝을 두 번 불러도 한 줄(두 번째 0P)', f1b.soloPoints === 0 && (await grants()).length === 1, JSON.stringify({ f1b: f1b.soloPoints }));
  const r2 = await mkRun({ pays: 1, skipped: 15 });
  const f2 = await finishSoloRun({ runId: r2, accountId: acc, correct: 17, asked: 4, reason: 'lives', flags: {}, belt: false, skipped: 15, videoCorrect: 5 });
  ok('① 기출 덤은 실제로 푼 것(2) 가운데만 — 5 라고 와도 2P + 덤 2 = 4P', f2.soloPoints === 4 && f2.videoPoints === 2, JSON.stringify(f2));
  ok('③ shared soloRunPoints = 판 끝 값', soloRunPoints({ correct: 17, skipped: 15, videoCorrect: 5 }).total === f2.soloPoints && soloRunPoints({ correct: 22, skipped: 15 }).total === f1.soloPoints);
  const r3 = await mkRun({ pays: 1, skipped: 15 });
  const f3 = await finishSoloRun({ runId: r3, accountId: acc, correct: 15, asked: 2, reason: 'lives', flags: {}, belt: false, skipped: 15 });
  ok('① 맞힘 = 건너뛴 수(한 문제도 못 맞힘) → 지급 줄 없음 · 최고 그대로 22', f3.soloPoints === 0 && !(await grants()).some((x) => x.ref === r3) && f3.best === 22, JSON.stringify(f3));

  // ② 서버 다시 켬 — 건너뛴 판(15 · 맞힘 2 · 틀림 1 · 힌트 1 씀) · 힌트 2 + 왕도 5 를 한 줄(9P)로 냄
  const spend = (await c.query(`INSERT INTO point_spends (account_id, amount, reason, ref) VALUES ($1, 9, 'solo-item', 'r129-check') RETURNING id::text AS id`, [acc])).rows[0].id;
  const rR = await mkRun({ pays: 1, skipped: 15 });
  await c.query(`UPDATE solo_runs SET items = $2::jsonb WHERE id = $1`, [rR, JSON.stringify({ bought: { hint: 2, initial: 0, skip: 0 }, price: { hint: 1, initial: 5, skip: 10 }, spendId: spend, spent: 9, open: true, royal: { from: 15, price: 5 } })]);
  await answer(rR, 1, true, ['hint']);
  await answer(rR, 2, false);
  await answer(rR, 3, true);
  await closeOpenSoloRuns();
  g = await grants();
  const st = (await c.query(`SELECT end_reason, correct, asked FROM solo_runs WHERE id = $1`, [rR])).rows[0];
  const sp = (await c.query(`SELECT amount FROM point_spends WHERE id = $1`, [spend])).rows[0];
  ok('② 서버 다시 켬 — 판 correct 17(건너뛴 15 + 맞힘 2) · asked 3 · server_restart', st.end_reason === 'server_restart' && st.correct === 17 && st.asked === 3, JSON.stringify(st));
  ok('② 서버 다시 켬 — 지급 2P(건너뛴 15 는 0P) · 내역 글 "혼자 하기 맞힘 2"', g.some((x) => x.ref === rR && x.amount === 2 && x.note === '혼자 하기 맞힘 2'), JSON.stringify(g));
  ok('② 아이템 값 — 쓴 힌트 1 + 왕도 5 = 6P 만 남김(안 쓴 힌트 1P 돌려줌 · 왕도 값은 안 돌려줌)', sp?.amount === 6, JSON.stringify(sp));
  await closeOpenSoloRuns();
  const g2 = await grants();
  const sp2 = (await c.query(`SELECT amount FROM point_spends WHERE id = $1`, [spend])).rows[0];
  ok('② 부팅 정리를 두 번 돌려도 그대로(지급 줄 · 값 줄)', g2.length === g.length && sp2?.amount === 6, `${g.length} → ${g2.length} · ${sp2?.amount}`);
  ok('합 — 이 계정 혼자 하기 포인트 = 7 + 4 + 2', g2.reduce((s, x) => s + x.amount, 0) === 13, JSON.stringify(g2));
} finally {
  await c.query(`DELETE FROM accounts WHERE id = $1`, [acc]);
  await c.end();
  const { getPool } = await import('../server/dist/db/pool.js');
  await getPool().end().catch(() => undefined);
}
console.log(`\n[결과] ${pass}/${pass + fail} 통과`);
process.exit(fail ? 1 : 0);
