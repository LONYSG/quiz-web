// G170 — 활성 문항 전부 + 인정 답(읽기만) → 인자로 준 파일
import { writeFileSync } from 'node:fs';
import pg from 'pg';
const c = new pg.Client({ connectionString: process.env.DATABASE_URL }); await c.connect();
const rows = (await c.query(`select q.id::int, source_ref ref, is_active act, score_version sv, category_id::int cid, question_type type, question_text q, display_answer a, general_hint h, explanation e, difficulty_score g, worth w,
 (select json_agg(json_build_object('t',answer_text,'n',answer_norm,'p',is_primary,'note',note) order by id) from question_answers where question_id=q.id) v from questions q order by q.id`)).rows;
writeFileSync(process.argv[2], JSON.stringify(rows)); console.log(rows.length, rows.filter((r) => r.act).length);
await c.end();
