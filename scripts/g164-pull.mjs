// G164 — v153 person_bare 193장의 지금 글(실 DB · 읽기만) → 인자로 준 파일
import { readFileSync, writeFileSync } from 'node:fs';
import pg from 'pg';
const it = JSON.parse(readFileSync('data/pipeline/audit/v153-regrade.json', 'utf8')).items.filter((x) => x.person_bare.length);
const c = new pg.Client({ connectionString: process.env.DATABASE_URL }); await c.connect();
const rows = (await c.query(`select id::int, source_ref, is_active, question_text q, display_answer a, general_hint h, explanation e, difficulty_score g, worth w, updated_at u, (select array_agg(answer_text) from question_answers where question_id=questions.id and not is_primary) v from questions where id=any($1::bigint[]) order by id`, [it.map((x) => x.id)])).rows;
const m = new Map(it.map((x) => [x.id, x.person_bare]));
for (const r of rows) r.names = m.get(r.id);
writeFileSync(process.argv[2], JSON.stringify(rows, null, 1)); console.log(rows.length, rows.filter((r) => !r.is_active).length);
await c.end();
