// G167 끝 점검(읽기만) — 되돌리기 파일과 DB 맞대기 · 제보에 적힌 답을 판정 코드(flexMatch)로 넣어 봄 · 아니어야 할 답도 넣어 봄
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { normalizeAnswer } from '../shared/dist/index.js';
import { flexAnswerSet, flexMatch } from '../shared/dist/answerFlex.js';
const c = new pg.Client({ connectionString: process.env.DATABASE_URL }); await c.connect();
const REAL = new URL(process.env.DATABASE_URL).pathname === '/quizweb';
const J = JSON.parse(readFileSync(`data/pipeline/audit/${REAL ? 'g167-reports' : 'g167-undo-quizweb_dev'}.json`, 'utf8'));
const YES = { 10123: ['조던', '에어조던', '조던1'], 1457: ['트래블', '워킹'], 9217: ['초유체', '초유동'], 11628: ['제4아웃', '네번째 아웃', '4번째 아웃'], 1947: ['VIN', '차대번호', '차량식별번호'], 12548: ['용원성', '용원', '용원주기'], 9436: ['푸르키네 현상', '푸르키녜 현상', '푸르키녜 효과'], 11572: ['부정위타격', '부정위타자'], 12195: ['롭', '알오비', 'ROB', 'R.O.B.'], 9908: ['에잇퀸', '8퀸', '8 퀸 문제', '에잇 퀸 퍼즐'], 10277: ['세케시오', '성산사건'], 8801: ['명암법'], 12882: ['별의 반짝임', '반짝임'] };
const NO = { 9217: ['이상유체', '완전유체', '비점성유체'], 12195: ['로봇'], 11628: ['어필 아웃'] };
let bad = 0; const fail = (...x) => { bad++; console.log('틀림', ...x); };
const load = async (id) => ({ q: (await c.query('select * from questions where id=$1', [id])).rows[0], a: (await c.query('select * from question_answers where question_id=$1', [id])).rows });
const map = new Map(J.items.map((x) => [x.realId ?? x.id, x.id]));
if (REAL) { map.set(8801, 8801); map.set(12882, 12882); }
for (const x of J.items) {
  const { q, a } = await load(x.id);
  for (const v of x.added) if (a.filter((r) => r.answer_text === v && r.answer_norm === normalizeAnswer(v) && !r.is_primary).length !== 1) fail(x.id, v);
  if (a.filter((r) => r.is_primary).length !== 1 || a.find((r) => r.is_primary).answer_text !== q.display_answer) fail(x.id, '대표 정답');
  if (x.question && q.question_text !== x.question.after) fail(x.id, '질문');
}
let n = 0;
for (const [rid, id] of map) {
  const { a } = await load(id); const norm = new Set(a.map((r) => r.answer_norm)), flex = flexAnswerSet(a.map((r) => r.answer_text), norm);
  const ok = (s) => norm.has(normalizeAnswer(s)) || flexMatch(s, norm, flex);
  for (const s of YES[rid] ?? []) { n++; if (!ok(s)) fail(rid, `"${s}" 오답`); }
  for (const s of NO[rid] ?? []) { n++; if (ok(s)) fail(rid, `"${s}" 정답이 됨`); }
}
console.log(`문항 ${J.items.length} · 넣어 본 답 ${n} · 틀림 ${bad} · 활성 ${(await c.query('select count(*)::int n from questions where is_active')).rows[0].n}`);
await c.end(); process.exit(bad ? 1 : 0);
