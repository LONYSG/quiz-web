// G171 — 시작 살피기(읽기만): 쉴 123장의 활성 · 정답 · 영상 · 방 설정 걸림 + 의의 11장 글 뽑기 → tmp/g171-pull.json
import pg from 'pg'; import { readFileSync, writeFileSync } from 'node:fs';
const J = (f) => JSON.parse(readFileSync(f, 'utf8'));
const c = new pg.Client({ connectionString: process.env.DATABASE_URL }); await c.connect();
const V = J('data/pipeline/audit/v158-recut.json').items, rest = [...V.filter((x) => x.rest).map((x) => x.id), 2189], ex = V.filter((x) => x.significance).map((x) => x.id);
const rows = (await c.query(`select q.id::int, source_ref, source_id, question_type, display_answer, question_text, general_hint, explanation, difficulty_score g, difficulty_why, worth, worth_why, is_active, inactive_reason,
  (select array_agg(answer_text order by id) from question_answers a where a.question_id=q.id) answers from questions q where id = any($1)`, [[...rest, ...ex]])).rows;
const by = new Map(rows.map((r) => [r.id, r]));
console.log('줄', rows.length, '· 쉴 것 중 꺼짐', rest.filter((i) => !by.get(i)?.is_active).join() || 0);
for (const x of V.filter((x) => x.rest || x.significance)) if (by.get(x.id)?.display_answer !== x.answer) console.log('정답 다름', x.id, x.answer, by.get(x.id)?.display_answer);
console.log(by.get(2189));
console.log('영상 줄', (await c.query('select * from video_questions where question_id = any($1)', [[...rest, ...ex]])).rows);
console.log('문제 id 를 담는 칸', (await c.query(`select table_name||'.'||column_name x, data_type from information_schema.columns where table_schema='public' and (column_name ~ 'question|qid|pack|bundle|set_id|settings|config|preset')`)).rows.map((r) => `${r.x}(${r.data_type})`).join(' · '));
const ids = new Set(rest), names = new Set(rest.map((i) => by.get(i).display_answer.replace(/\s/g, '')));
for (const f of ['web-desk/vscript/회차.json', 'web-desk/vscript/영상후보.json', 'web-desk/vscript/long-picks-20261218.json', 'web-desk/vscript/긴영상-찬종고름.json', 'web-desk/vscript/상식50-01.json']) {
  const hit = []; const walk = (o) => { if (Array.isArray(o)) return o.forEach(walk); if (o && typeof o === 'object') { if (ids.has(o.id) || ids.has(o.cardId) || (typeof o.answer === 'string' && names.has(o.answer.replace(/\s/g, '')))) hit.push(`${o.id ?? o.cardId} ${o.answer} ${o.state ?? ''}`); Object.values(o).forEach(walk); } };
  walk(J(f)); console.log(f, hit.length, hit.join(' / '));
}
const cats = (await c.query('select id::int, name_ko, parent_id::int, level from categories')).rows, cb = new Map(cats.map((r) => [r.id, r]));
const cnt = (await c.query('select category_id::int cid, count(*) filter (where is_active)::int act, count(*) filter (where is_active and id = any($1))::int cut from questions group by 1', [rest])).rows;
console.log('쉰 뒤 10장 아래 잎', cnt.filter((x) => x.cut && x.act - x.cut < 10).map((x) => `${cb.get(x.cid)?.name_ko} ${x.act}→${x.act - x.cut}`).join(' · ') || '없음');
writeFileSync('tmp/g171-pull.json', JSON.stringify(ex.map((i) => by.get(i)), null, 1));
for (const i of ex) { const r = by.get(i); console.log(`\n#${i} ${r.source_ref} 등급 ${r.g} 알 ${r.worth} (${r.worth_why})\n 답 ${r.answers}\n Q ${r.question_text}\n H ${r.general_hint}\n E ${r.explanation}`); }
await c.end();
