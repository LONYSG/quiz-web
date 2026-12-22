// 실 DB 에 열린 판 수(읽기만) — 0 이면 끝 코드 0
import pg from 'pg';
const c = new pg.Client({ connectionString: process.env.DATABASE_URL }); await c.connect();
const { n } = (await c.query('select count(*)::int n from games where ended_at is null')).rows[0];
await c.end(); console.log(`열린 판 ${n}`); process.exit(n ? 3 : 0);
