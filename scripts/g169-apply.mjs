#!/usr/bin/env node
// =============================================================================
// G169 ① — 출처 없이 넣은 인정 답 빼기(찬종 12-22 "엄밀하게 해. 아닌 건 아닌 거야") · 이름 정답 12장 알가치 1 → 2 · 제보 note 고침(실만)
//   실:  node scripts/g125-db.mjs 5435 quizweb -- node scripts/g169-apply.mjs [--apply|--undo] · 되돌리기 audit/g169-answers.json
//   dev: node scripts/g125-db.mjs 5434 quizweb_dev -- node scripts/g169-apply.mjs [--apply|--undo] · 짝 = source_ref + 정답(실을 먼저) · audit/g169-undo-quizweb_dev.json
//   빼는 것은 note 가 'G167 제보 인정어' · 'G168 인정어' 인 줄만 · 대표 정답은 건드리지 않음 · 멱등
// =============================================================================
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { ROOT, guardNoOpenGames } from './g023-common.mjs';
import { ledgerPut, ledgerRead } from './grade-ledger.mjs';

const RJ = (f) => JSON.parse(readFileSync(path.join(ROOT, f), 'utf8'));
const SRC = RJ('data/pipeline/audit/g169-usage.json').items; // [{id, answer, source_ref, keep:[{t,url,seen}], cut:[{t,why}], note?}]
const EXPLAIN = RJ('data/pipeline/audit/v156-names.json').items.filter((x) => x.verdict === 'explain');
const mode = process.argv.includes('--undo') ? 'undo' : process.argv.includes('--apply') ? 'apply' : 'dry';
const url = new URL(process.env.DATABASE_URL), db = url.pathname.slice(1), REAL = db === 'quizweb';
if (REAL && url.port !== '5435') throw new Error('실 DB 는 굴 5435 로만');
if (!REAL && db !== 'quizweb_dev') throw new Error('모르는 DB ' + db);
const REALF = path.join(ROOT, 'data/pipeline/audit/g169-answers.json'), OUT = REAL ? REALF : path.join(ROOT, 'data/pipeline/audit/g169-undo-quizweb_dev.json');
const c = new pg.Client({ connectionString: url.toString() }); await c.connect();
console.log(`[G169] ${db} · ${mode}`);
const one = async (sql, p, what) => { const r = await c.query(sql, p); if (r.rowCount !== 1) throw new Error(`${what} ${r.rowCount}줄 — 걷음`); };

if (mode === 'undo') {
  await guardNoOpenGames(c, 'G169 undo');
  const J = JSON.parse(readFileSync(OUT, 'utf8'));
  await c.query('begin');
  try {
    for (const x of J.answers) for (const r of x.removed) await one('insert into question_answers (question_id, answer_text, answer_norm, is_primary, note) values ($1,$2,$3,false,$4)', [x.id, r.answer_text, r.answer_norm, r.note], r.answer_text);
    for (const x of J.worth) await one('update questions set worth=$2, worth_why=$3, updated_at=now() where id=$1 and worth=$4 and worth_why=$5', [x.id, x.before.worth, x.before.worth_why, x.after.worth, x.after.worth_why], x.answer);
    for (const x of J.reports) await one('update app_reports set note=$2 where id=$1 and note=$3', [x.id, x.before, x.after], `제보 ${x.id}`);
    await c.query('commit');
  } catch (e) { await c.query('rollback'); throw e; }
  if (REAL) ledgerPut(J.worth.filter((x) => x.ledger).map((x) => ({ id: x.id, question: x.question, ...x.ledger })));
  console.log('되돌림', J.answers.length, J.worth.length, J.reports.length); await c.end(); process.exit(0);
}

const refs = REAL ? null : new Map([...RJ('data/pipeline/audit/g169-answers.json').worth.map((x) => [x.id, x.source_ref]), ...SRC.map((x) => [x.id, x.source_ref])]);
const find = async (id, a) => {
  const r = (await c.query(`select id::int, source_ref, display_answer a, question_text q, worth, worth_why, difficulty_score g, is_active from questions where ${REAL ? 'id=$1' : 'source_ref=$1'} and display_answer=$2`, [REAL ? id : refs.get(id), a])).rows;
  if (r.length !== 1) { console.log(`  짝 ${r.length} — #${id} ${a} 건너뜀`); return null; }
  return r[0];
};
const answers = [], worth = [], reports = [];
for (const s of SRC) {
  const r = await find(s.id, s.answer); if (!r) continue;
  const rows = (await c.query('select answer_text, answer_norm, note, is_primary from question_answers where question_id=$1', [r.id])).rows, removed = [];
  for (const x of s.cut) {
    const m = rows.filter((y) => y.answer_text === x.t);
    if (!m.length) continue; // 이미 뺐다
    if (m.length > 1 || m[0].is_primary || !/^G16[78] /.test(m[0].note ?? '')) { console.log(`  ★ 빼지 않음 #${r.id} ${x.t} — note ${m[0].note}`); continue; }
    removed.push({ answer_text: x.t, answer_norm: m[0].answer_norm, note: m[0].note });
  }
  for (const k of s.keep) if (!rows.some((y) => y.answer_text === k.t)) console.log(`  ★ 남길 말이 없음 #${r.id} ${k.t}`);
  if (removed.length) answers.push({ id: r.id, ...(REAL ? {} : { realId: s.id }), source_ref: r.source_ref, answer: s.answer, removed, kept: s.keep });
  if (REAL && s.report) {
    const b = (await c.query('select note from app_reports where id=$1', [s.report])).rows[0]?.note;
    if (b && !b.includes('G169')) reports.push({ id: s.report, before: b, after: s.reportNote });
  }
}
for (const x of EXPLAIN) {
  const r = await find(x.id, x.answer); if (!r) continue;
  if (r.worth === 2) continue;
  if (r.worth !== 1) { console.log(`  ★ 알가치 ${r.worth} #${r.id} ${r.a}`); continue; }
  worth.push({ id: r.id, ...(REAL ? {} : { realId: x.id }), source_ref: r.source_ref, answer: r.a, question: r.q, grade: r.g, before: { worth: r.worth, worth_why: r.worth_why }, after: { worth: 2, worth_why: `이름(의의) — ${x.significance} — V156 · G169` } });
}
for (const x of answers) console.log(` 뺌 #${x.id} ${x.answer}: ${x.removed.map((r) => r.answer_text).join(' | ')}`);
for (const x of worth) console.log(` 알가치 #${x.id} ${x.answer} → 2 · ${x.after.worth_why}`);
for (const x of reports) console.log(` 제보 ${x.id}: ${x.after}`);
console.log(`인정 답 뺌 ${answers.reduce((s, x) => s + x.removed.length, 0)}(카드 ${answers.length}) · 알가치 ${worth.length} · 제보 ${reports.length}`);
if (mode === 'apply' && answers.length + worth.length + reports.length) {
  if (existsSync(OUT)) throw new Error('되돌리기 파일이 이미 있다 — 덮어쓰지 않음');
  await guardNoOpenGames(c, 'G169');
  const Lg = REAL ? ledgerRead().items : {};
  for (const x of worth) if (Lg[x.id]) x.ledger = { grade: Lg[x.id].grade, worth: Lg[x.id].worth, at: Lg[x.id].at };
  await c.query('begin');
  try {
    for (const x of answers) for (const r of x.removed) await one('delete from question_answers where question_id=$1 and answer_text=$2 and not is_primary and note=$3', [x.id, r.answer_text, r.note], r.answer_text);
    for (const x of worth) await one('update questions set worth=$2, worth_why=$3, updated_at=now() where id=$1 and worth=1', [x.id, x.after.worth, x.after.worth_why], x.answer);
    for (const x of reports) await one('update app_reports set note=$2 where id=$1 and note=$3', [x.id, x.after, x.before], `제보 ${x.id}`);
    writeFileSync(OUT, JSON.stringify({ round: 'G169', db, at: new Date().toISOString(), answers, worth, reports }, null, 1) + '\n');
    await c.query('commit');
  } catch (e) { await c.query('rollback'); throw e; }
  if (REAL) ledgerPut(worth.map((x) => ({ id: x.id, question: x.question, grade: x.grade, worth: 2, at: 'G169' })));
  console.log('씀');
}
await c.end();
