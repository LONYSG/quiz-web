#!/usr/bin/env node
// =============================================================================
// G164 — 질문 속 사람 이름 풀이(찬종 12-22 "어느 나라의 무슨 직업인 누구") : question_text 만 바꾼다(정답 · 힌트 · 해설 · 등급 · 알가치 그대로)
//   입력 audit/g164-plan.json(g164-build.mjs) · 지금 글이 before 와 한 글자라도 다르면 싣지 않는다
//   실: node scripts/g125-db.mjs 5435 quizweb -- node scripts/g164-apply.mjs [--apply|--undo] · 되돌리기 audit/g164-person.json + 장부 grade-judged(등급 그대로 · 글 해시만)
//   dev: node scripts/g125-db.mjs 5434 quizweb_dev -- node scripts/g164-apply.mjs [--apply|--undo] · 짝 = source_ref + 앞 질문 글 · 되돌리기 audit/g164-undo-quizweb_dev.json
//   멱등 — 이미 after 면 건너뜀
// =============================================================================
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { ROOT, guardNoOpenGames } from './g023-common.mjs';
import { ledgerPut, ledgerRead } from './grade-ledger.mjs';
const a = process.argv.slice(2), mode = a.includes('--undo') ? 'undo' : a.includes('--apply') ? 'apply' : 'dry';
const url = new URL(process.env.DATABASE_URL), db = url.pathname.slice(1), REAL = db === 'quizweb';
if (REAL && url.port !== '5435') throw new Error('실 DB 는 굴 5435 로만');
if (!REAL && db !== 'quizweb_dev') throw new Error('모르는 DB ' + db);
const AUD = (f) => path.join(ROOT, 'data/pipeline/audit', f), J = (f) => JSON.parse(readFileSync(AUD(f), 'utf8'));
const OUT = REAL ? 'g164-person.json' : 'g164-undo-quizweb_dev.json';
const c = new pg.Client({ connectionString: url.toString() }); await c.connect();
console.log(`[G164] ${db} · ${mode}`);
const SQL = 'update questions set question_text=$2, updated_at=now() where id=$1 and question_text=$3';
if (mode === 'undo') {
  await guardNoOpenGames(c, 'G164 undo');
  const it = J(OUT).items; await c.query('begin'); const ok = [];
  for (const x of it) if ((await c.query(SQL, [x.id, x.before, x.after])).rowCount) ok.push(x);
  await c.query('commit');
  if (REAL) ledgerPut(ok.filter((x) => x.ledger).map((x) => ({ id: x.id, question: x.before, ...x.ledger })));
  console.log('되돌림', ok.length); await c.end(); process.exit(0);
}
const plan = J('g164-plan.json');
const rows = (await c.query('select id::int, source_ref, question_text, display_answer, is_active, difficulty_score, worth from questions')).rows;
const byId = new Map(rows.map((r) => [r.id, r])), byRef = new Map();
for (const r of rows) byRef.set(r.source_ref, [...(byRef.get(r.source_ref) ?? []), r]);
const todo = [], done = [], skip = [];
for (const x of plan.items) {
  const r = REAL ? byId.get(x.id) : (byRef.get(x.source_ref) ?? []).length === 1 ? byRef.get(x.source_ref)[0] : null;
  if (!r) skip.push([x.id, '짝 없음']);
  else if (r.question_text === x.after) done.push(x.id);
  else if (r.question_text !== x.before || r.display_answer !== x.answer) skip.push([x.id, '글 다름']);
  else if (!r.is_active) skip.push([x.id, '꺼짐']);
  else todo.push({ x, r });
}
console.log(`계획 ${plan.items.length} · 쓸 것 ${todo.length} · 이미 ${done.length} · 뺌 ${skip.length}`, JSON.stringify(skip));
if (mode === 'apply' && todo.length) {
  await guardNoOpenGames(c, 'G164');
  if (existsSync(AUD(OUT))) throw new Error('되돌리기 파일이 이미 있다 — 덮어쓰지 않음');
  const Lg = REAL ? ledgerRead().items : {};
  const items = todo.map(({ x, r }) => ({ id: r.id, ...(REAL ? {} : { realId: x.id }), source_ref: r.source_ref, answer: r.display_answer, before: x.before, after: x.after, ...(REAL ? { names: x.names, grade: r.difficulty_score, ...(Lg[r.id] ? { ledger: { grade: Lg[r.id].grade, worth: Lg[r.id].worth, at: Lg[r.id].at } } : {}) } : {}) }));
  writeFileSync(AUD(OUT), JSON.stringify({ round: 'G164', db, at: new Date().toISOString(), items, ...(REAL ? { kept: plan.keep } : {}), skip }, null, 1) + '\n');
  await c.query('begin'); let n = 0;
  for (const { x, r } of todo) n += (await c.query(SQL, [r.id, x.after, x.before])).rowCount;
  if (n !== todo.length) { await c.query('rollback'); throw new Error(`수 다름 ${n}/${todo.length} — 걷음`); }
  await c.query('commit');
  if (REAL) ledgerPut(todo.map(({ x, r }) => ({ id: r.id, question: x.after, grade: r.difficulty_score, worth: r.worth, at: 'G164' })));
  console.log('씀', n);
}
await c.end();
