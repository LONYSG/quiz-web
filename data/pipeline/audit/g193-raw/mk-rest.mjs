// G193 A — docs/34 20번 줄 ⓑ 의 82장 → rest.json (실 DB 를 읽기만)
//   node scripts/g125-db.mjs 5435 quizweb -- node data/pipeline/audit/g193-raw/mk-rest.mjs
import fs from 'node:fs'; import { createRequire } from 'node:module';
const pg = createRequire(new URL('../../../../server/package.json', import.meta.url))('pg');
const G = {
  '첫 묶음(12-23)': '8782 12019 10872 10777', '둘째 묶음(12-23)': '4350 4349 4224 9817 9815 7828 5045',
  '009': '7495 7547 668 7597 4160', '011': '4048 12913 7005 6708 4179', '014': '7561 7546 8230 2583 1506 1594 10580 2362 5917 9529',
  '010': '8567 4218 7975 5023 4170 4173 5560 13772 423', '013': '8952 4530 13807 1180', '012': '8210 14', '015': '8572 4172 7754',
  '016': '7544 8579 1639 5146', '020': '2653 2481', '018': '4087 7914 2273', '017': '10453 1419 5337 8468 297', '019': '10967 7971 4533',
  '021': '4227 2568 7507 4190 4192 10786', 'G192 가': '10820 10399 9648', 'G192 나': '12067 12812 8787 9814 11113 11568 2552' };
// 겹침 — 쉬는 쪽: 켜 둘 짝(줄 · V 보고에 적힌 것)
const PAIR = { 9529: 633, 5560: 2468, 13772: 1739, 423: 3475, 1180: 2247, 1639: 5790, 5146: 1640, 297: 9677 };
const ids = Object.entries(G).flatMap(([g, l]) => l.split(' ').map((i) => [Number(i), g])), all = new Set(ids.map((x) => x[0]));
const c = new pg.Client({ connectionString: process.env.DATABASE_URL }); await c.connect(); await c.query('begin transaction read only');
const get = async (l) => new Map((await c.query(`select q.id::int id, q.source_id sid, q.source_ref ref, question_text q, general_hint h, explanation e, display_answer a, difficulty_score::int g, is_active act, inactive_reason ir, (select coalesce(json_agg(x.answer_text order by x.id) filter (where not x.is_primary),'[]') from question_answers x where x.question_id=q.id) also from questions q where id = any($1::bigint[])`, [l])).rows.map((r) => [r.id, r]));
const M = await get([...all]), P = await get(Object.values(PAIR)); await c.query('rollback'); await c.end();
const cards = [], skip = [];
for (const [id, batch] of ids) { const r = M.get(id), p = PAIR[id] && P.get(PAIR[id]);
  if (!r) { skip.push({ id, batch, why: '번호가 없음' }); continue; }
  if (!r.act) { skip.push({ id, batch, a: r.a, why: `이미 꺼짐(${r.ir})` }); continue; }
  if (PAIR[id] && (!p?.act || all.has(PAIR[id]))) { skip.push({ id, batch, a: r.a, why: `짝 #${PAIR[id]} 이 꺼져 있음` }); continue; }
  const { sid, ref, q, h, e, a, also, g, act } = r; cards.push({ id, act: 'rest', batch, ...(p ? { pair: p.id, pairA: p.a } : {}), why: `쉼 후보 권장대로(12-31 찬종) · 묶음 ${batch}${p ? ` · #${p.id} 과 겹침` : ''}`, was: { sid, ref, q, h, e, a, also, g, act } }); }
fs.writeFileSync(new URL('rest.json', import.meta.url), JSON.stringify({ done: true, cards, skip }, null, 1));
console.log('대상', ids.length, '다른 번호', all.size, '쉼', cards.length, '건너뜀', skip.length); for (const s of skip) console.log(s);
for (const x of cards) console.log(x.id, x.batch, x.was.a, x.pair ? `↔ ${x.pair} ${x.pairA}` : '', '|', x.was.g, x.was.q.slice(0, 70));
