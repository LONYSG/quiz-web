#!/usr/bin/env node
// =============================================================================
// G163 — 등급 4 → 5(찬종 12-22 "4 → 5 만 적용"): V153 이 v3 = 5 로 본 등급 4 카드 591장에서 KEEP(방에서 누군가 댈 만함)을 뺀 것
//   입력 audit/v153-regrade.json · 쓰는 칸 = difficulty_score · difficulty · difficulty_why · score_version · scored_at(카드 글 · 알가치 · 인정 답 그대로)
//   실: node scripts/g125-db.mjs 5435 quizweb -- node scripts/g163-apply.mjs [--apply|--undo] · 되돌리기 audit/g163-grade.json · 장부 grade-judged 도 같이
//   dev: node scripts/g125-db.mjs 5434 quizweb_dev -- node scripts/g163-apply.mjs [--apply|--undo] · 짝 = g163-grade.json 의 source_ref(실을 먼저) · 되돌리기 audit/g163-undo-quizweb_dev.json
//   멱등 — 이미 #g163 이면 건너뜀
// =============================================================================
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { ROOT, guardNoOpenGames } from './g023-common.mjs';
import { ledgerPut, ledgerRead } from './grade-ledger.mjs';

const KEEP = {
  '사람이 방에서 맞힌 기록 있음': [1252, 3034, 3061, 4431, 5163, 4320, 1523, 2262, 1365, 5696, 1429, 4608, 12647],
  '한국사 · 문학 · 학교 교과에서 이름을 배움': [9124, 4965, 4995, 5406, 5443, 5906, 5907, 2009, 9060, 10400, 9812, 10414, 10522, 10574, 10575, 10745, 11106, 11133, 11154, 11170, 11482, 11642, 11728, 11758, 11885, 11931, 11938, 12100, 12256, 12454, 12497, 12700, 12778, 439],
  '답의 열쇠가 질문에 있거나 풀이에서 짐작됨': [5242, 5287, 5687, 3727, 11715, 9247, 9787, 9913, 10438, 10481, 10592, 10748, 10802, 10910, 10913, 11023, 11208, 11222, 11253, 11254, 11274, 11458, 11498, 11588, 11825, 11837, 11911, 12017, 12081, 12636, 12904, 10228],
  '대중문화 · 스포츠 · 게임에서 유명함': [5762, 5986, 6540, 6696, 6699, 6063, 9862, 4237, 4586, 10341, 10347, 10454, 10584, 10585, 10846, 11042, 11079, 11116, 11124, 11525, 11559, 11710, 11793, 11922, 12029, 12084, 12926],
  '널리 알려진 상식 · 뉴스 말(망설여져 4 로 둠)': [9850, 1952, 4582, 4879, 10265, 9057, 4569, 9255, 9447, 9507, 9551, 9646, 9831, 10006, 10016, 10118, 10213, 10271, 10408, 10649, 10654, 10916, 11031, 11273, 11535, 11616, 11659, 11720, 11741, 12096, 12112, 12126, 12133, 12245, 12696],
};
const a = process.argv.slice(2);
const mode = a.includes('--undo') ? 'undo' : a.includes('--apply') ? 'apply' : 'dry';
const url = new URL(process.env.DATABASE_URL);
const db = url.pathname.slice(1), REAL = db === 'quizweb';
if (REAL && url.port !== '5435') throw new Error('실 DB 는 굴 5435 로만');
if (!REAL && db !== 'quizweb_dev') throw new Error('모르는 DB ' + db);
const AUD = (f) => path.join(ROOT, 'data/pipeline/audit', f);
const J = (f) => JSON.parse(readFileSync(AUD(f), 'utf8'));
const MARK = '#g163', OUT = 'g163-grade.json', DEVUNDO = 'g163-undo-quizweb_dev.json';
const F = ['difficulty_score', 'difficulty', 'difficulty_why', 'score_version', 'scored_at'];
const c = new pg.Client({ connectionString: url.toString() }); await c.connect();
console.log(`[G163] ${db} · ${mode}`);
const finish = async (code = 0) => { await c.end(); process.exit(code); };

if (mode === 'undo') {
  await guardNoOpenGames(c, 'G163 undo');
  const items = REAL ? J(OUT).items : J(DEVUNDO).items;
  await c.query('begin'); let n = 0;
  for (const x of items) n += (await c.query(`update questions set difficulty_score=$2,difficulty=$3,difficulty_why=$4,score_version=$5,scored_at=$6,updated_at=now() where id=$1 and difficulty_why like '%${MARK}'`, [x.id, ...F.map((f) => x.before[f])])).rowCount;
  await c.query('commit');
  if (REAL) ledgerPut(items.filter((x) => x.ledger).map((x) => ({ id: x.id, question: x.question, ...x.ledger })));
  console.log('되돌림', n); await finish();
}

const keep = new Map(Object.entries(KEEP).flatMap(([w, ids]) => ids.map((i) => [i, w])));
const cand = J('v153-regrade.json').items.filter((x) => x.old === 4 && x.v3 === 5);
const ids = new Set(cand.map((x) => x.id));
for (const i of keep.keys()) if (!ids.has(i)) throw new Error('KEEP 에 후보 아닌 id ' + i);
if (keep.size !== Object.values(KEEP).flat().length) throw new Error('KEEP 중복');
const up = cand.filter((x) => !keep.has(x.id));
const rows = (await c.query(`select id::int, source_ref, question_text, display_answer, is_active, worth, ${F.join(',')} from questions`)).rows;
let find;
if (REAL) { const m = new Map(rows.map((r) => [r.id, r])); find = (x) => m.get(x.id); }
else {
  const src = new Map(J(OUT).items.map((x) => [x.id, x])); const m = new Map();
  for (const r of rows) m.set(r.source_ref, m.has(r.source_ref) ? null : r);
  find = (x) => { const s = src.get(x.id); const r = s && m.get(s.source_ref); return r && r.question_text === s.question ? r : null; };
}
const todo = [], done = [], skip = [];
for (const x of up) {
  const r = find(x);
  if (!r) skip.push([x.id, '짝 없음 / 글 다름']);
  else if (r.difficulty_why?.endsWith(MARK)) done.push(r.id);
  else if (!r.is_active || r.difficulty_score !== 4) skip.push([x.id, `활성 ${r.is_active} · 등급 ${r.difficulty_score}`]);
  else todo.push({ x, r });
}
console.log(`후보 ${cand.length} · 남김 ${keep.size} · 올릴 것 ${up.length} · 쓸 것 ${todo.length} · 이미 ${done.length} · 뺌 ${skip.length}`, JSON.stringify(skip.slice(0, 60)));
if (mode === 'apply' && todo.length) {
  await guardNoOpenGames(c, 'G163');
  const Lg = REAL ? ledgerRead().items : {};
  const items = todo.map(({ x, r }) => ({ id: r.id, ...(REAL ? {} : { realId: x.id }), source_ref: r.source_ref, question: r.question_text, answer: r.display_answer, from: 4, to: 5, why: x.why, before: Object.fromEntries(F.map((f) => [f, r[f]])), ...(REAL && Lg[r.id] ? { ledger: { grade: Lg[r.id].grade, worth: Lg[r.id].worth, at: Lg[r.id].at } } : {}) }));
  const file = AUD(REAL ? OUT : DEVUNDO);
  if (existsSync(file)) throw new Error('되돌리기 파일이 이미 있다 — 덮어쓰지 않음');
  const nameOf = new Map(rows.map((r) => [r.id, r.display_answer]));
  writeFileSync(file, JSON.stringify({ round: 'G163', db, at: new Date().toISOString(), items, ...(REAL ? { kept: [...keep].map(([id, why]) => ({ id, answer: nameOf.get(id), why })), skip } : {}) }, null, 1) + '\n');
  await c.query('begin'); let n = 0;
  for (const { x, r } of todo) n += (await c.query(`update questions set difficulty_score=5,difficulty='hard',difficulty_why=$2,score_version='v153',scored_at=now(),updated_at=now() where id=$1 and is_active and difficulty_score=4`, [r.id, `5 — ${x.why} — ${MARK}`])).rowCount;
  if (n !== todo.length) { await c.query('rollback'); throw new Error(`수 다름 ${n}/${todo.length} — 걷음`); }
  await c.query('commit');
  if (REAL) ledgerPut(todo.map(({ r }) => ({ id: r.id, question: r.question_text, grade: 5, worth: r.worth, at: 'G163' })));
  console.log('씀', n);
}
console.log('활성 등급', (await c.query('select difficulty_score g,count(*)::int n from questions where is_active group by 1 order by 1')).rows.map((r) => `${r.g}: ${r.n}`).join(' · '));
await finish();
