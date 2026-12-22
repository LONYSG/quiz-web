// G167 — 제보 136~147 + 그 문항들의 지금 값(읽기만) → 인자로 준 파일
import { writeFileSync } from 'node:fs';
import pg from 'pg';
const ids = [10123, 1457, 9217, 11628, 1947, 12548, 9436, 11572, 12195, 9908, 10277, 8801, 12882];
const c = new pg.Client({ connectionString: process.env.DATABASE_URL }); await c.connect();
const reports = (await c.query('select * from app_reports where id between 136 and 147 order by id')).rows;
const refs = process.argv[3] ? JSON.parse(process.argv[3]) : null;
const rows = (await c.query(`select q.id::int, source_ref, is_active, score_version, question_text q, display_answer a, general_hint h, explanation e, difficulty_score g, worth w,
 (select json_agg(json_build_object('t',answer_text,'p',is_primary) order by id) from question_answers where question_id=q.id) v from questions q where q.id=any($1::bigint[]) order by id`, [ids])).rows;
const cols = (await c.query(`select column_name, data_type, is_nullable, column_default from information_schema.columns where table_name='question_answers'`)).rows;
writeFileSync(process.argv[2], JSON.stringify({ reports, rows, cols }, null, 1)); console.log(reports.length, rows.length);
await c.end();
