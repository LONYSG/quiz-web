// G181 끝 점검(읽기만) — 글 · 등급 · 정답 · 인정 답 ↔ 계획 · 답 넣어 보기 · 활성 전체 힌트 막힘 · 장부 · 새 힌트 판 수
//   node scripts/g125-db.mjs 5435 quizweb -- node scripts/g181-verify.mjs   (dev 5434 quizweb_dev)
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { normalizeAnswer } from '../shared/dist/index.js';
import { flexAnswerSet, flexMatch } from '../shared/dist/answerFlex.js';
import { looseAnswerSet } from '../shared/dist/answerLoose.js';
import { checkHint } from './hint-check.mjs';
import { ledgerRead, qHash } from './grade-ledger.mjs';
const db = new URL(process.env.DATABASE_URL).pathname.slice(1), REAL = db === 'quizweb';
const J = (f) => JSON.parse(readFileSync(`data/pipeline/audit/${f}`, 'utf8'));
const c = new pg.Client({ connectionString: process.env.DATABASE_URL }); await c.connect();
let bad = 0; const fail = (...x) => { bad++; console.log('틀림', ...x); };
const Q = (await c.query(`select q.id::int, display_answer a, question_text q, general_hint h, general_hint_version v, explanation e, difficulty_score g, difficulty d, worth, is_active act,
  (select coalesce(json_agg(json_build_object('t',answer_text,'n',answer_norm,'p',is_primary)),'[]') from question_answers x where x.question_id=q.id) ans from questions q`)).rows, M = new Map(Q.map((r) => [r.id, r]));
const pilot = new Map(J('g169-hint-pilot.json').cards.map((x) => [x.id, x])), U = J(`g181-undo-${db}.json`).items, id = new Map(U.map((x) => [x.realId, x.id])), Lg = ledgerRead().items;
for (const x of U) {
  const r = M.get(x.id), p = pilot.get(x.realId);
  if (r.h !== p.hint.after || r.v !== 'hint-v8') fail(x.id, '힌트'); if (p.question && r.q !== p.question.after) fail(x.id, '질문'); if (!p.question && r.q !== x.after.question_text) fail(x.id, '질문(그대로)');
  if (r.a !== p.answer || r.ans.filter((y) => y.p).map((y) => y.t).join() !== p.answer) fail(x.id, '정답');
  if (r.g !== x.after.difficulty_score || r.d !== x.after.difficulty || r.worth !== x.after.worth || r.e !== x.after.explanation) fail(x.id, '등급 · 해설');
  if (REAL && (Lg[x.id]?.h !== qHash(r.q) || Lg[x.id].grade !== r.g)) fail(x.id, `장부 ${JSON.stringify(Lg[x.id])}`);
}
const nid = J(`g181-plan-${db}.json`).ids.n19123, L = J(`g181-plan-${db}.json`).load[0], n = M.get(nid);
if (!n?.act || n.q !== L.text.question || n.h !== L.text.hint || n.e !== L.text.explanation || n.g !== 3 || n.worth !== 2 || n.a !== '중우정치') fail('중우정치');
if (n.ans.filter((y) => !y.p).map((y) => y.t).join('|') !== L.variants.join('|')) fail('중우정치 인정 답');
if (REAL && (Lg[nid]?.h !== qHash(n.q) || Lg[nid].grade !== 3)) fail('중우정치 장부');
const mi = M.get(3770); if (mi.a !== '마우이' || mi.ans.filter((y) => y.p).map((y) => y.t).join() !== '마우이') fail('마우이');
const TRY = [[nid, ['중우정치', '중우 정치', '폭민정치'], ['참주정치', '포퓰리즘']], [3770, ['마우이', '마우이 신'], ['모아나']], [id.get(277), ['카프카', '프란츠 카프카'], ['헤르만 헤세']], [id.get(1567), ['쿼티', 'QWERTY'], ['드보락']],
  [id.get(1457), ['트래블링', '트레블링'], ['더블 드리블']], [id.get(2620), ['알안달루스'], ['안달루시아']], [id.get(9156), ['에이리언', '에일리언'], ['프레데터']], [id.get(1764), ['산조'], ['시나위']], [id.get(2005), ['코페르니쿠스'], ['갈릴레이']]];
let tried = 0;
const judge = (i) => { const a = M.get(i).ans, norm = new Set(a.map((y) => y.n)), flex = flexAnswerSet(a.map((y) => y.t), norm), loose = looseAnswerSet(a.map((y) => y.t), norm, flex); return (s) => norm.has(normalizeAnswer(s)) || flexMatch(s, norm, flex) || flexMatch(s, new Set(), loose); };
for (const [i, yes, no] of TRY) { const ok = judge(i); for (const s of yes) { tried++; if (!ok(s)) fail(i, s, '오답'); } for (const s of no) { tried++; if (ok(s)) fail(i, s, '정답이 됨'); } }
const act = Q.filter((r) => r.act), blk = act.filter((r) => r.h && checkHint({ hint: r.h, answer: r.a, variants: r.ans.filter((y) => !y.p).map((y) => y.t), question: r.q, explanation: r.e }).block.length);
console.log(`[${db}] 고친 장 ${U.length} · hint-v8 ${Q.filter((r) => r.v === 'hint-v8').length}(활성 ${act.filter((r) => r.v === 'hint-v8').length}) · 중우정치 #${nid} · 답 ${tried}개 · 활성 ${act.length} · 힌트 막힘 ${blk.length} ${blk.map((r) => `#${r.id} ${r.a}`).join(', ')} · 장부 없음 ${REAL ? act.filter((r) => !Lg[r.id]).length : '-'} · '마우이섬' 판정 ${judge(3770)('마우이섬') ? '정답' : '오답'} · 틀림 ${bad}`);
console.log('등급', JSON.stringify(act.reduce((o, r) => ({ ...o, [r.g]: (o[r.g] ?? 0) + 1 }), {})));
await c.end(); process.exit(bad ? 1 : 0);
