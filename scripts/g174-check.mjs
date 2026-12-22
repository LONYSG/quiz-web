// G174 끝 점검(읽기만) — 답 넣어 보기 · 대분류 × 등급 표(싣기 전 / 끝)
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { normalizeAnswer } from '../shared/dist/index.js';
import { flexAnswerSet, flexMatch } from '../shared/dist/answerFlex.js';
import { looseAnswerSet } from '../shared/dist/answerLoose.js';
import { checkHint } from './hint-check.mjs';
import { ledgerRead } from './grade-ledger.mjs';
const db = new URL(process.env.DATABASE_URL).pathname.slice(1);
const J = (f) => JSON.parse(readFileSync(`data/pipeline/audit/${f}`, 'utf8'));
const c = new pg.Client({ connectionString: process.env.DATABASE_URL }); await c.connect();
let bad = 0; const fail = (...x) => { bad++; console.log('틀림', ...x); };
const ids = J(`g174-plan-${db}.json`).ids;
const TRY = { n18343: [['인덕션', '인덕션 레인지'], ['유도가열', '가스레인지']], n17482: [['복싱', '권투'], ['킥복싱', '레슬링']], n17523: [['부심', '선심'], ['주심']], n18227: [['대웅전', '대웅보전'], ['극락전']], n18541: [['삼원색', '빛의 삼원색'], ['색의 삼원색', '무지개']], n18544: [['그라데이션', '그러데이션', '바림'], ['명암']], n18266: [['초성체'], ['초성', '받침']], n17505: [['스틸', '가로채기'], ['도루', '블록']] };
for (const [k, [yes, no]] of Object.entries(TRY)) {
  const a = (await c.query('select answer_text, answer_norm from question_answers where question_id=$1', [ids[k]])).rows, norm = new Set(a.map((r) => r.answer_norm)), flex = flexAnswerSet(a.map((r) => r.answer_text), norm), loose = looseAnswerSet(a.map((r) => r.answer_text), norm, flex), ok = (s) => norm.has(normalizeAnswer(s)) || flexMatch(s, norm, flex) || flexMatch(s, new Set(), loose);
  for (const s of yes) if (!ok(s)) fail(k, `"${s}" 오답`);
  for (const s of no) if (ok(s)) fail(k, `"${s}" 정답이 됨`);
}
const act = (await c.query("select q.id::int, display_answer a, question_text q, general_hint h, explanation e, difficulty_score g, (select coalesce(array_agg(answer_text) filter (where not is_primary), '{}') from question_answers x where x.question_id=q.id) v, (select count(*)::int from question_answers x where x.question_id=q.id and is_primary) p from questions q where is_active")).rows;
const neu = new Set(Object.values(ids)), hint = [], noL = [], Lg = ledgerRead().items;
for (const r of act) {
  if (r.p !== 1 && neu.has(r.id)) fail(r.id, '대표 정답 수', r.p);
  if (r.h && checkHint({ hint: r.h, answer: r.a, variants: r.v, question: r.q, explanation: r.e }).block.length) hint.push(`#${r.id} ${r.a}`);
  if (db === 'quizweb') { const l = Lg[String(r.id)]; if (!l) noL.push(r.id); else if (neu.has(r.id) && Number(l.grade ?? l.g) !== r.g) fail(r.id, '장부 등급', JSON.stringify(l)); }
}
console.log(`[${db}] 새 장 ${neu.size} · id ${Math.min(...neu)}~${Math.max(...neu)} · 힌트 막힘 ${hint.length} ${hint.join(' ')} · 장부 없음 ${noL.length}`);
const tree = new Map((await c.query('select id::int, name_ko, parent_id::int from categories')).rows.map((r) => [r.id, r]));
const root = (id) => { let x = tree.get(id); while (x?.parent_id) x = tree.get(x.parent_id); return x?.name_ko ?? '?'; };
const rows = (await c.query(`select category_id::int cid, difficulty_score g, source_ref like '%#g174-%' neu, worth, count(*)::int n from questions where is_active group by 1,2,3,4`)).rows;
const table = (name, R) => {
  const T = {}; let all = 0; const G = [0, 0, 0, 0, 0, 0];
  for (const x of R) { const t = (T[root(x.cid)] ??= [0, 0, 0, 0, 0, 0]); t[0] += x.n; t[x.g] += x.n; G[x.g] += x.n; all += x.n; }
  const cell = (n, t) => `${n.toLocaleString()} (${(n / t * 100).toFixed(1)}%)`;
  console.log(`\n${name} — ${all.toLocaleString()}\n| 대분류 | 장수 | 1 | 2 | 3 | 4 | 5 |\n|---|---|---|---|---|---|---|`);
  for (const [k, t] of Object.entries(T).sort((a, b) => b[1][0] - a[1][0])) console.log(`| ${k} | ${t[0].toLocaleString()} | ${t.slice(1).map((n) => cell(n, t[0])).join(' | ')} |`);
  console.log(`| 합 | ${all.toLocaleString()} | ${G.slice(1).map((n) => cell(n, all)).join(' | ')} |`);
};
table(`${db} 싣기 전`, rows.filter((x) => !x.neu)); table(`${db} 끝`, rows);
console.log('알가치', JSON.stringify(rows.reduce((o, x) => ({ ...o, [x.worth]: (o[x.worth] ?? 0) + x.n }), {})), '· 틀림', bad);
await c.end(); process.exit(bad ? 1 : 0);
