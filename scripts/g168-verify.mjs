// G168 끝 점검(읽기만) — 되돌리기 파일과 DB 맞대기 · 인정 답을 판정 코드(flexMatch)로 넣어 봄
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { normalizeAnswer } from '../shared/dist/index.js';
import { flexAnswerSet, flexMatch } from '../shared/dist/answerFlex.js';
const c = new pg.Client({ connectionString: process.env.DATABASE_URL }); await c.connect();
const REAL = new URL(process.env.DATABASE_URL).pathname === '/quizweb';
const J = JSON.parse(readFileSync(`data/pipeline/audit/${REAL ? 'g168-rest' : 'g168-undo-quizweb_dev'}.json`, 'utf8'));
const YES = { 9592: ['일렉기타', '일렉 기타', '일렉', '전기기타', '일렉트릭 기타'], 5314: ['VIN', 'vin', '차대번호', '차량식별번호', '차량 식별 번호', '자동차 식별 번호'] }, NO = { 9592: ['기타', '통기타'], 5314: ['자동차 번호'] };
let bad = 0, n = 0; const fail = (...x) => { bad++; console.log('틀림', ...x); };
const kinds = {};
for (const x of J.items) {
  kinds[x.kind] = (kinds[x.kind] ?? 0) + 1;
  const q = (await c.query('select * from questions where id=$1', [x.id])).rows[0], a = (await c.query('select * from question_answers where question_id=$1', [x.id])).rows;
  for (const [k, v] of Object.entries(x.after)) if (q[k] !== v) fail(x.id, k);
  if (q.is_active === (x.kind === 'rest')) fail(x.id, '활성');
  if (x.kind !== 'answers') continue;
  const norm = new Set(a.map((r) => r.answer_norm)), flex = flexAnswerSet(a.map((r) => r.answer_text), norm), ok = (s) => norm.has(normalizeAnswer(s)) || flexMatch(s, norm, flex), id = x.realId ?? x.id;
  for (const s of YES[id]) { n++; if (!ok(s)) fail(id, `"${s}" 오답`); }
  for (const s of NO[id]) { n++; if (ok(s)) fail(id, `"${s}" 정답이 됨`); }
}
console.log(REAL ? '실' : 'dev', JSON.stringify(kinds), `넣어 본 답 ${n} · 틀림 ${bad} · 활성 ${(await c.query('select count(*)::int n from questions where is_active')).rows[0].n}`);
await c.end(); process.exit(bad ? 1 : 0);
