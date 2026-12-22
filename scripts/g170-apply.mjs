#!/usr/bin/env node
// =============================================================================
// G170 — 인정 답 싣기(V157) · 틀린 문항 고침 : 계획 audit/g170-plan.json 그대로
//   실:  node scripts/g125-db.mjs 5435 quizweb -- node scripts/g170-apply.mjs [--apply|--undo] · 되돌리기 audit/g170-undo-quizweb.json
//   dev: node scripts/g125-db.mjs 5434 quizweb_dev -- node scripts/g170-apply.mjs [--apply|--undo] · 짝 = source_ref + 정답
//   넣은 줄 note = '#g170-k<갈래> <근거 주소>' · 이미 있는 줄 · 이미 뺀 줄은 건너뜀(멱등) · 글은 고치기 전 글이 똑같을 때만
// =============================================================================
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { normalizeAnswer } from '../shared/dist/index.js';
import { ROOT, guardNoOpenGames } from './g023-common.mjs';
import { ledgerPut, ledgerRead } from './grade-ledger.mjs';
const mode = process.argv.includes('--undo') ? 'undo' : process.argv.includes('--apply') ? 'apply' : 'dry';
const url = new URL(process.env.DATABASE_URL), db = url.pathname.slice(1), REAL = db === 'quizweb';
if (REAL && url.port !== '5435') throw new Error('실 DB 는 굴 5435 로만');
if (!REAL && db !== 'quizweb_dev') throw new Error('모르는 DB ' + db);
const OUT = path.join(ROOT, `data/pipeline/audit/g170-undo-${db}.json`), COL = ['question_text', 'general_hint', 'explanation'];
const c = new pg.Client({ connectionString: url.toString() }); await c.connect(); console.log(`[G170] ${db} · ${mode}`);
const must = (r, n, w) => { if (r.rowCount !== n) throw new Error(`${w} ${r.rowCount}/${n} — 걷음`); };
const insert = (rows) => c.query(`insert into question_answers (question_id, answer_text, answer_norm, is_primary, note) select * from unnest($1::bigint[],$2::text[],$3::text[],$4::bool[],$5::text[])`, [0, 1, 2, 3, 4].map((i) => rows.map((r) => r[i])));
const del = (rows) => c.query('delete from question_answers a using unnest($1::bigint[],$2::text[]) u(q,t) where a.question_id=u.q and a.answer_text=u.t and not a.is_primary', [rows.map((r) => r[0]), rows.map((r) => r[1])]);
async function setMain(id, from, to) { must(await c.query('update question_answers set is_primary=false where question_id=$1 and is_primary and answer_text=$2', [id, from]), 1, 'main'); must(await c.query('update question_answers set is_primary=true where question_id=$1 and answer_text=$2', [id, to]), 1, 'main'); must(await c.query('update questions set display_answer=$2, updated_at=now() where id=$1 and display_answer=$3', [id, to, from]), 1, 'main'); }
const setText = async (id, col, from, to) => { if (!COL.includes(col)) throw new Error(col); must(await c.query(`update questions set ${col}=$2, updated_at=now() where id=$1 and ${col}=$3`, [id, to, from]), 1, `${id} ${col}`); };
const setGrade = async (id, from, to) => must(await c.query('update questions set difficulty_score=$2, updated_at=now() where id=$1 and difficulty_score=$3', [id, to, from]), 1, `${id} 등급`);

if (mode === 'undo') {
  await guardNoOpenGames(c, 'G170 undo'); const J = JSON.parse(readFileSync(OUT, 'utf8')); await c.query('begin');
  try {
    const back = J.items.flatMap((x) => x.removed.map((r) => [x.id, r.t, r.n, false, r.note])); if (back.length) must(await insert(back), back.length, '되살림');
    for (const x of J.items) { if (x.main) await setMain(x.id, x.main[1], x.main[0]); for (const [k, [a, b]] of Object.entries(x.text)) await setText(x.id, k, b, a); if (x.grade) await setGrade(x.id, x.grade[1], x.grade[0]); }
    const ad = J.items.flatMap((x) => x.added.map((a) => [x.id, a.v])); must(await del(ad), ad.length, '지움'); await c.query('commit');
  } catch (e) { await c.query('rollback'); throw e; }
  if (REAL) ledgerPut(J.items.filter((x) => x.ledger).map((x) => ({ id: x.id, question: x.text.question_text[0], ...x.ledger })));
  console.log('되돌림', J.items.length); await c.end(); process.exit(0);
}
const P = JSON.parse(readFileSync(path.join(ROOT, 'data/pipeline/audit/g170-plan.json'), 'utf8')).items;
const rows = (await c.query('select id::int, source_ref ref, display_answer a, is_active act, question_text, general_hint, explanation, difficulty_score g, worth w from questions')).rows;
const ans = new Map(); for (const r of (await c.query('select question_id::int q, answer_text t, answer_norm n, is_primary p, note from question_answers')).rows) (ans.get(r.q) ?? ans.set(r.q, []).get(r.q)).push(r);
const byRef = new Map(); for (const r of rows) (byRef.get(r.ref) ?? byRef.set(r.ref, []).get(r.ref)).push(r); const byId = new Map(rows.map((r) => [r.id, r]));
const todo = [], miss = [], diff = [];
for (const x of P) {
  const m = (REAL ? [byId.get(x.id)] : byRef.get(x.ref) ?? []).filter((r) => r && r.ref === x.ref && [x.answer, x.main].includes(r.a));
  if (m.length !== 1) { miss.push(x.id); continue; }
  const r = m[0], own = ans.get(r.id) ?? [], have = new Set(own.map((o) => o.n));
  const t = { id: r.id, ...(REAL ? {} : { realId: x.id }), ref: x.ref, answer: r.a, added: [], removed: own.filter((o) => !o.p && x.rm.includes(o.t)).map(({ t, n, note }) => ({ t, n, note })), text: {} };
  for (const a of x.add) { const n = normalizeAnswer(a.v); if (!have.has(n)) { have.add(n); t.added.push({ v: a.v, kind: a.kind, src: a.src ?? null }); } }
  if (x.main && r.a !== x.main) { t.main = [r.a, x.main]; if (!own.some((o) => o.t === x.main)) t.added.push({ v: x.main, kind: 0, src: '대표 정답' }); if (x.rm.includes(r.a)) t.removed.push((({ t, n, note }) => ({ t, n, note }))(own.find((o) => o.p))); }
  for (const [k, [b, a]] of Object.entries(x.text)) { if (r[k] === a) continue; if (r[k] !== b) { diff.push(`${r.id} ${k}`); continue; } t.text[k] = [b, a]; }
  if (t.text.question_text) { const g = x.grade ?? r.g; if (g !== r.g) t.grade = [r.g, g]; t.g = g; t.w = r.w; }
  if (t.added.length || t.removed.length || t.main || Object.keys(t.text).length) todo.push(t);
}
const S = (f) => todo.reduce((s, x) => s + f(x), 0);
console.log(`계획 ${P.length} · 고칠 장 ${todo.length} · 더함 ${S((x) => x.added.length)} · 뺌 ${S((x) => x.removed.length)} · 대표 ${S((x) => (x.main ? 1 : 0))} · 글 ${S((x) => Object.keys(x.text).length)} · 등급 ${S((x) => (x.grade ? 1 : 0))} · 짝 없음 ${miss.length} · 글 다름 ${diff.length}${diff.length ? ' ' + diff.join(', ') : ''}`);
if (miss.length) console.log('  짝 없음', miss.slice(0, 20).join(' '), miss.length > 20 ? '…' : '');
if (mode === 'apply' && todo.length) {
  if (existsSync(OUT)) throw new Error('되돌리기 파일이 이미 있다 — 덮어쓰지 않음');
  await guardNoOpenGames(c, 'G170'); const Lg = REAL ? ledgerRead().items : {};
  for (const x of todo) if (x.text.question_text && Lg[x.id]) x.ledger = { grade: Lg[x.id].grade, worth: Lg[x.id].worth, at: Lg[x.id].at };
  await c.query('begin');
  try {
    const ins = todo.flatMap((x) => x.added.map((a) => [x.id, a.v, normalizeAnswer(a.v), false, `#g170-k${a.kind}${a.src ? ' ' + a.src : ''}`]));
    for (let i = 0; i < ins.length; i += 2000) { const g = ins.slice(i, i + 2000); must(await insert(g), g.length, '더함'); }
    for (const x of todo) { if (x.main) await setMain(x.id, ...x.main); for (const [k, [b, a]] of Object.entries(x.text)) await setText(x.id, k, b, a); if (x.grade) await setGrade(x.id, ...x.grade); }
    const rm = todo.flatMap((x) => x.removed.map((r) => [x.id, r.t])); if (rm.length) must(await del(rm), rm.length, '뺌');
    writeFileSync(OUT, JSON.stringify({ round: 'G170', db, at: new Date().toISOString(), items: todo }).replace(/\},\{"id"/g, '},\n{"id"') + '\n');
    await c.query('commit');
  } catch (e) { await c.query('rollback'); throw e; }
  if (REAL) ledgerPut(todo.filter((x) => x.text.question_text).map((x) => ({ id: x.id, question: x.text.question_text[1], grade: x.g, worth: x.w, at: 'G170' })));
  console.log('씀', todo.length);
}
await c.end();
