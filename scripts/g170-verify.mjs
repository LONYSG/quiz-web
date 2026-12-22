// G170 끝 점검(읽기만) — 되돌리기 파일 ↔ DB · 넣은 말/뺀 말을 판정 코드에 · 겹침 · 힌트 · 대표 정답 하나
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { normalizeAnswer } from '../shared/dist/index.js';
import { flexAnswerSet, flexCanon, flexMatch } from '../shared/dist/answerFlex.js';
import { looseAnswerSet } from '../shared/dist/answerLoose.js';
import { checkHint } from './hint-check.mjs';
const db = new URL(process.env.DATABASE_URL).pathname.slice(1), c = new pg.Client({ connectionString: process.env.DATABASE_URL }); await c.connect();
const J = JSON.parse(readFileSync(`data/pipeline/audit/g170-undo-${db}.json`, 'utf8')).items;
const Q = new Map((await c.query('select id::int, display_answer a, question_text, general_hint, explanation, difficulty_score g, is_active act from questions')).rows.map((r) => [r.id, r]));
const A = new Map(); for (const r of (await c.query('select question_id::int q, answer_text t, answer_norm n, is_primary p from question_answers order by id')).rows) (A.get(r.q) ?? A.set(r.q, []).get(r.q)).push(r);
const own = new Map(); for (const [id, r] of Q) if (r.act) for (const a of A.get(id) ?? []) for (const k of new Set([a.n, flexCanon(a.t)])) if (k) (own.get(k) ?? own.set(k, new Set()).get(k)).add(id);
let bad = 0, n = 0; const fail = (...x) => { bad++; if (bad < 25) console.log('틀림', ...x); }, still = [], over = [], hint = [];
for (const x of J) {
  const r = Q.get(x.id), a = A.get(x.id), norm = new Set(a.map((y) => y.n)), flex = flexAnswerSet(a.map((y) => y.t), norm), loose = looseAnswerSet(a.map((y) => y.t), norm, flex);
  const ok = (s) => norm.has(normalizeAnswer(s)) || flexMatch(s, norm, flex) || flexMatch(s, new Set(), loose), main = x.main?.[1] ?? x.answer;
  if (a.filter((y) => y.p).length !== 1 || a.find((y) => y.p).t !== r.a || r.a !== main) fail(x.id, '대표 정답', r.a);
  for (const v of [main, ...x.added.map((y) => y.v)]) { n++; if (!ok(v)) fail(x.id, '오답이 됨', v); }
  for (const v of x.removed) { n++; if (a.some((y) => y.t === v.t)) fail(x.id, '줄이 남음', v.t); if (ok(v.t)) still.push(`${main} ← ${v.t}`); }
  for (const [k, [, t]] of Object.entries(x.text)) if (r[k] !== t) fail(x.id, k); if (x.grade && r.g !== x.grade[1]) fail(x.id, '등급');
  for (const y of x.added) for (const k of new Set([normalizeAnswer(y.v), flexCanon(y.v)])) for (const i of own.get(k) ?? []) if (i !== x.id && y.kind && normalizeAnswer(Q.get(i).a) !== normalizeAnswer(main)) over.push(`${x.id} ${main}←${y.v} = #${i} ${Q.get(i).a}`);
  const H = (vs) => checkHint({ hint: r.general_hint, answer: main, variants: vs, question: r.question_text, explanation: r.explanation }).block.length, all = a.filter((y) => !y.p).map((y) => y.t), add = new Set(x.added.map((y) => y.v));
  if (H(all) > H(all.filter((t) => !add.has(t)))) hint.push(x.id); if (x.text.general_hint && H(all)) hint.push('글 ' + x.id);
}
console.log(db, `장 ${J.length} · 넣어 본 답 ${n} · 틀림 ${bad} · 정답이 다른 카드와 겹침 ${over.length} · 힌트 막힘 ${hint.length} · 활성 ${[...Q.values()].filter((r) => r.act).length}`);
if (over.length) console.log(over.slice(0, 15).join('\n')); if (hint.length) console.log('힌트', hint.slice(0, 15).join(' ')); if (still.length) console.log('뺐는데 아직 맞는 말', still.join(' / '));
await c.end(); process.exit(bad ? 1 : 0);
