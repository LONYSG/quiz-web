// =============================================================================
// ★★★ R128 — 영상 DB · 기출 뜻 · 혼자 하기 기출 덤을 서버 함수로 직접 시험한다(검사 DB quizweb_test 만)
//   node scripts/r128-check.mjs   (먼저 npm run build — server/dist · shared/dist 를 부른다)
//
//   ① video-sync — 장부 1~6회(진짜 장부에서 떼어 낸 임시 장부)를 검사 DB 에 넣고 다시 돌려 바뀌는 줄 0(--check 끝 코드 0)
//      · 영상 줄 6 · 연결 줄 = 그 영상들의 문제 수 · 시각 = 설명글(m:ss → 초) · 장부에서 영상을 빼면 그 줄이 지워진다
//   ② 기출 뜻(airedVideoOf) — 주소 없는 영상 · 공개 시각이 내일인 영상의 문제는 기출 아님 · 어제 공개면 기출 ·
//      여러 영상에 걸리면 가장 먼저 공개된 daily · daily 가 없으면 가장 먼저 공개된 것 · 링크 = youtu.be/<id>?t=<내림 초>
//   ③ 혼자 하기 기출 덤 — finishSoloRun(맞힘 5 · 기출 2) = 7P 한 줄(같은 줄 · 두 번 불러도 한 줄) ·
//      부팅 정리(server_restart) = 맞힘 + 기출 덤(solo_answers.video_id) · 멈춘 판(paused_at)은 닫지 않는다
// =============================================================================

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { useTestDb } from './test-db.mjs';

await useTestDb('r128-check');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { ensureVideoMap, airedVideoOf, videoLinkOf, resetVideoMapForTest } = await import('../server/dist/db/videos.js');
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
const sync = (ledger, ...extra) =>
  spawnSync(process.execPath, [path.join(ROOT, 'scripts/video-sync.mjs'), '--ledger', ledger, '--quiet', ...extra], { env: { ...process.env }, encoding: 'utf8' });

const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
await c.connect();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'r128-'));
const TEST_IDS = [9201, 9202, 9203, 9204];
try {
  // ── ① video-sync ───────────────────────────────────────────────────────────
  const real = JSON.parse(fs.readFileSync(path.join(ROOT, 'web-desk/vscript/회차.json'), 'utf8'));
  // ★ R131 D-4 — 4회는 11-30 에 올라갔다(장부 uploaded) → "안 올린 영상" 경우는 임시 장부에서 4회의 주소를 떼어 만든다(진짜 장부 상태에 기대지 않는다)
  const notUp = (e) => (e.no === 4 ? { ...e, state: '완성', uploaded: undefined, url: undefined } : e);
  const six = { ...real, episodes: real.episodes.filter((e) => e.no >= 1 && e.no <= 6).map(notUp) };
  const L6 = path.join(tmp, '회차-1-6.json');
  fs.writeFileSync(L6, JSON.stringify(six, null, 1) + '\n');
  // 검사 DB 의 영상을 비우고 시작(봇 검사 영상 · 지난 판 그대로 둔 것)
  await c.query(`DELETE FROM videos`);
  const a1 = sync(L6, '--apply');
  ok('① video-sync --apply(장부 1~6) 끝 코드 0', a1.status === 0, a1.stderr.slice(-300));
  const ck = sync(L6, '--check');
  ok('① 다시 돌리면 바뀌는 줄 0(--check 끝 코드 0 · 멱등)', ck.status === 0, (ck.stdout + ck.stderr).slice(-400));
  const nv = (await c.query(`SELECT count(*)::int AS n FROM videos`)).rows[0].n;
  const nq = (await c.query(`SELECT count(*)::int AS n FROM video_questions`)).rows[0].n;
  ok('① 영상 6 · 연결 줄 30(설명글 시각이 다 있다)', nv === 6 && nq === 30, `영상 ${nv} · 연결 ${nq}`);
  const t1 = (await c.query(`SELECT t_question::float AS t, answer_text FROM video_questions WHERE video_id = 1 ORDER BY position`)).rows;
  ok('① 시각 = 설명글 "0:12 1번 피사의 사탑" → 12초 · 5번 펄서 5:40 → 340초', t1[0]?.t === 12 && t1[4]?.t === 340 && t1[0]?.answer_text === '피사의 사탑', JSON.stringify(t1.map((x) => x.t)));
  const v1 = (await c.query(`SELECT youtube_id, state, series, series_no, to_char(publish_at AT TIME ZONE 'Asia/Seoul', 'YYYY-MM-DD HH24:MI') AS p, length_sec FROM videos WHERE id = 1`)).rows[0];
  ok('① 영상 1 — 영상 id JVQoCBaQ5E4 · 올림 · daily 1회 · 공개 11-24 07:00(한국) · 길이 444초', v1?.youtube_id === 'JVQoCBaQ5E4' && v1.state === 'uploaded' && v1.series === 'daily' && v1.series_no === 1 && v1.p === '2026-11-24 07:00' && v1.length_sec === 444, JSON.stringify(v1));
  const v4 = (await c.query(`SELECT youtube_url, youtube_id, state FROM videos WHERE id = 4`)).rows[0];
  ok('① 영상 4(안 올림) — 주소 · 영상 id 비어 있음 · 완성', v4?.youtube_url === null && v4.youtube_id === null && v4.state === 'done', JSON.stringify(v4));
  // 장부에서 영상 하나 빼기 → 그 줄 지움
  const five = { ...real, episodes: real.episodes.filter((e) => e.no >= 1 && e.no <= 5).map(notUp) };
  const L5 = path.join(tmp, '회차-1-5.json');
  fs.writeFileSync(L5, JSON.stringify(five, null, 1) + '\n');
  sync(L5, '--apply');
  const after5 = (await c.query(`SELECT (SELECT count(*) FROM videos)::int AS v, (SELECT count(*) FROM video_questions)::int AS q`)).rows[0];
  ok('① 장부에서 6회를 빼면 DB 에서도 영상 · 연결 줄이 지워진다(장부가 정본)', after5.v === 5 && after5.q === 25, JSON.stringify(after5));
  sync(L6, '--apply');

  // ── ② 기출 뜻 ─────────────────────────────────────────────────────────────
  const qs = (await c.query(`SELECT id::text AS id FROM questions WHERE status = 'approved' AND is_active AND question_type = 'short_answer' AND id NOT IN (SELECT question_id FROM video_questions WHERE question_id IS NOT NULL) ORDER BY id LIMIT 3`)).rows.map((r) => r.id);
  const [Q1, Q2, Q3] = qs;
  await c.query(`DELETE FROM videos WHERE id = ANY($1::int[])`, [TEST_IDS]);
  const mk = (id, series, url, pub) =>
    c.query(`INSERT INTO videos (id, series, title, youtube_url, youtube_id, publish_at, state) VALUES ($1, $2, $3, $4, $5, ${pub}, 'uploaded')`, [id, series, `검사 영상 ${id} | 오늘의 상식 26.11.30`, url, url ? 'Vid' + id + 'xx' : null]);
  await mk(9201, 'daily', 'https://youtu.be/Vid9201xx', `now() + interval '1 day'`); // 공개 내일
  await mk(9202, 'daily', null, `now() - interval '1 day'`); // 주소 없음
  await mk(9203, 'collection', 'https://youtu.be/Vid9203xx', `now() - interval '3 days'`); // 모음집(먼저 공개)
  await mk(9204, 'daily', 'https://youtu.be/Vid9204xx', `now() - interval '1 day'`); // daily(나중 공개)
  const link = (vid, pos, qid, t) => c.query(`INSERT INTO video_questions (video_id, position, question_id, answer_text, t_question) VALUES ($1, $2, $3, 'x', $4)`, [vid, pos, qid, t]);
  await link(9201, 1, Q1, 30.7);
  await link(9202, 1, Q1, 40);
  await link(9203, 1, Q2, 61.9);
  await link(9204, 1, Q2, 75.4);
  await link(9203, 2, Q3, 99.9);
  resetVideoMapForTest();
  await ensureVideoMap();
  ok('② 공개 시각이 내일인 영상 · 주소 없는 영상의 문제 → 기출 아님', airedVideoOf(Q1) === null, JSON.stringify(airedVideoOf(Q1)));
  const r2 = airedVideoOf(Q2);
  ok('② 여러 영상 — 모음집이 먼저 공개됐어도 대표는 daily(9204)', r2?.no === 9204, JSON.stringify(r2));
  ok('② 링크 = youtu.be/<id>?t=<내림 초>(75.4 → 75)', r2 && videoLinkOf(r2) === 'https://youtu.be/Vid9204xx?t=75', r2 ? videoLinkOf(r2) : '');
  ok('② daily 가 없으면 가장 먼저 공개된 것(모음집 9203)', airedVideoOf(Q3)?.no === 9203, JSON.stringify(airedVideoOf(Q3)));
  ok('② 공개 시각이 지나면 기출이 된다(같은 한 벌 · 내일 시각으로 물으면)', airedVideoOf(Q1, Date.now() + 2 * 86400_000)?.no === 9201, JSON.stringify(airedVideoOf(Q1, Date.now() + 2 * 86400_000)));
  const v1q = (await c.query(`SELECT question_id::text AS id FROM video_questions WHERE video_id = 1 AND question_id IS NOT NULL LIMIT 1`)).rows[0]?.id;
  if (v1q) ok('② 장부 1회(올림 · 11-24 공개)의 문제 → 기출(영상 1)', airedVideoOf(v1q)?.no === 1, JSON.stringify(airedVideoOf(v1q)));
  const v4q = (await c.query(`SELECT question_id::text AS id FROM video_questions WHERE video_id = 4 AND question_id IS NOT NULL LIMIT 1`)).rows[0]?.id;
  if (v4q) ok('② 장부 4회(주소 없음)의 문제 → 기출 아님', airedVideoOf(v4q) === null, JSON.stringify(airedVideoOf(v4q)));

  // ── ③ 혼자 하기 기출 덤 ───────────────────────────────────────────────────
  const acc = (await c.query(`INSERT INTO accounts (login_id, password_hash, nickname) VALUES ($1, 'x', '기출검사') RETURNING id::text AS id`, [`r128c_${Date.now().toString(36)}`])).rows[0].id;
  const grants = async () => (await c.query(`SELECT ref_id::text AS ref, amount, note FROM point_grants WHERE account_id = $1 AND reason = 'solo' ORDER BY id`, [acc])).rows;
  const mkRun = async (flags, paused = false) =>
    (await c.query(`INSERT INTO solo_runs (account_id, ramp_version, is_bot, flags, paused_at, pause_state) VALUES ($1, 1, true, $2::jsonb, $3, $4) RETURNING id::text AS id`, [acc, JSON.stringify(flags), paused ? new Date() : null, paused ? JSON.stringify({ v: 1 }) : null])).rows[0].id;
  const qa = (await c.query(`SELECT id FROM questions LIMIT 4`)).rows.map((r) => r.id);
  const answer = (run, n, correct, vid) =>
    c.query(`INSERT INTO solo_answers (run_id, n, question_id, grade, text_hash, shown_at, limit_ms, correct, "end", video_id) VALUES ($1, $2, $3, 1, 'x', now(), 20000, $4, $5, $6)`, [run, n, qa[(n - 1) % qa.length], correct, correct ? 'correct' : 'timeout', vid]);
  try {
    const r1 = await mkRun({ pays: 1 });
    const f1 = await finishSoloRun({ runId: r1, accountId: acc, correct: 5, asked: 7, reason: 'lives', flags: {}, belt: false, videoCorrect: 2 });
    const f2 = await finishSoloRun({ runId: r1, accountId: acc, correct: 5, asked: 7, reason: 'lives', flags: {}, belt: false, videoCorrect: 2 });
    const g1 = await grants();
    ok('③ 판 끝 — 맞힘 5(기출 2) → 7P 한 줄 · 덤 2 · 내역 글에 갈래', f1.soloPoints === 7 && f1.videoPoints === 2 && g1.length === 1 && g1[0].amount === 7 && /유튜브 기출 2/.test(g1[0].note), JSON.stringify({ f1, g1 }));
    ok('③ 판 끝 두 번 — 한 줄 그대로(두 번째 0P)', f2.soloPoints === 0 && f2.videoPoints === 0 && (await grants()).length === 1);
    // 부팅 정리 — 열린 판(맞힘 3 · 그중 기출 1) · 멈춘 판(맞힘 2)
    const rOpen = await mkRun({ pays: 1 });
    await answer(rOpen, 1, true, 77);
    await answer(rOpen, 2, true, null);
    await answer(rOpen, 3, false, null);
    await answer(rOpen, 4, true, null);
    const rPaused = await mkRun({ pays: 1 }, true);
    await answer(rPaused, 1, true, 77);
    await answer(rPaused, 2, true, null);
    await closeOpenSoloRuns();
    const g2 = await grants();
    const st = (await c.query(`SELECT id::text AS id, ended_at IS NULL AS open, end_reason FROM solo_runs WHERE id = ANY($1::bigint[])`, [[rOpen, rPaused]])).rows;
    ok('③ 부팅 정리 — 열린 판 맞힘 3(기출 1) → 4P 한 줄', g2.some((x) => x.ref === rOpen && x.amount === 4), JSON.stringify(g2));
    ok('③ 부팅 정리 — 멈춘 판(paused_at)은 닫지 않는다 · 지급도 없다(이어 할 판)', st.find((x) => x.id === rPaused)?.open === true && !g2.some((x) => x.ref === rPaused), JSON.stringify(st));
    await closeOpenSoloRuns();
    ok('③ 부팅 정리 두 번 — 그대로', (await grants()).length === g2.length);
    // 지난 기록은 영상이 바뀌어도 그대로(맞힌 그때 video_id) — 영상 77 이 없어도 덤은 남는다
    ok('③ 기출 덤은 맞힌 그때 기록(video_id 77 — 영상 줄이 없어도) 그대로 센다', g2.find((x) => x.ref === rOpen)?.amount === 4);
  } finally {
    await c.query(`DELETE FROM accounts WHERE id = $1`, [acc]);
  }
} finally {
  await c.query(`DELETE FROM videos WHERE id = ANY($1::int[])`, [TEST_IDS]).catch(() => undefined);
  await c.end();
  fs.rmSync(tmp, { recursive: true, force: true });
  const { getPool } = await import('../server/dist/db/pool.js');
  await getPool().end().catch(() => undefined);
}
console.log(`\n[r128-check] ${pass} 통과 · ${fail} 실패`);
process.exit(fail ? 1 : 0);
