// G169 끝 점검(읽기만) — 되돌리기 파일과 DB 맞대기 · 뺀 말/남긴 말을 판정 코드(flexMatch)에 넣어 봄
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { normalizeAnswer } from '../shared/dist/index.js';
import { flexAnswerSet, flexMatch } from '../shared/dist/answerFlex.js';
import { looseAnswerSet } from '../shared/dist/answerLoose.js';
const c = new pg.Client({ connectionString: process.env.DATABASE_URL }); await c.connect();
const REAL = new URL(process.env.DATABASE_URL).pathname === '/quizweb';
const J = JSON.parse(readFileSync(`data/pipeline/audit/${REAL ? 'g169-answers' : 'g169-undo-quizweb_dev'}.json`, 'utf8'));
const U = JSON.parse(readFileSync('data/pipeline/audit/g169-usage.json', 'utf8')).items;
let bad = 0, n = 0; const fail = (...x) => { bad++; console.log('틀림', ...x); };
for (const x of J.worth) { const r = (await c.query('select worth, worth_why from questions where id=$1', [x.id])).rows[0]; if (r.worth !== 2 || r.worth_why !== x.after.worth_why) fail(x.id, '알가치'); }
for (const x of J.reports) if ((await c.query('select note from app_reports where id=$1', [x.id])).rows[0].note !== x.after) fail(x.id, 'note');
const still = [];
for (const x of J.answers) {
  const a = (await c.query('select answer_text t, answer_norm n, is_primary p from question_answers where question_id=$1', [x.id])).rows, norm = new Set(a.map((r) => r.n)), flex = flexAnswerSet(a.map((r) => r.t), norm);
  const loose = looseAnswerSet(a.map((r) => r.t), norm, flex), ok = (s) => norm.has(normalizeAnswer(s)) || flexMatch(s, norm, flex) || flexMatch(s, new Set(), loose), u = U.find((y) => y.id === (x.realId ?? x.id));
  if (a.filter((r) => r.p).length !== 1) fail(x.id, '대표 정답');
  for (const k of [u.answer, ...u.keep.map((y) => y.t)]) { n++; if (!ok(k)) fail(x.id, `"${k}" 오답이 됨`); }
  for (const k of u.cut) { n++; if (a.some((r) => r.t === k.t)) fail(x.id, `"${k.t}" 줄이 남음`); if (ok(k.t)) still.push(`${u.answer} ← ${k.t}`); }
}
console.log(REAL ? '실' : 'dev', `카드 ${J.answers.length} · 알가치 ${J.worth.length} · 제보 ${J.reports.length} · 넣어 본 답 ${n} · 틀림 ${bad} · 활성 ${(await c.query('select count(*)::int n from questions where is_active')).rows[0].n}`);
console.log(`줄은 뺐지만 느슨한 판정으로 아직 맞는 말 ${still.length}: ${still.join(' / ')}`);
await c.end(); process.exit(bad ? 1 : 0);
