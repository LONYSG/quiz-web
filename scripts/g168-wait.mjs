// G168 — 실에 열린 판이 0 이 될 때까지 기다림(읽기만 · 20초마다 · 최대 50분) · 0 이면 끝 코드 0
import pg from 'pg';
const c = new pg.Client({ connectionString: process.env.DATABASE_URL }); await c.connect();
const t0 = Date.now(); let first = true;
for (;;) {
  const r = (await c.query('select * from games where ended_at is null')).rows;
  if (first && r.length) { first = false; for (const x of r) console.log('열린 판', x.id, x.mode ?? '', x.started_at ?? x.created_at); }
  if (!r.length) { console.log(`열린 판 0 · 기다린 ${Math.round((Date.now() - t0) / 1000)}초`); await c.end(); process.exit(0); }
  if (Date.now() - t0 > 50 * 60e3) { console.log('50분 넘음', r.length); await c.end(); process.exit(4); }
  await new Promise((s) => setTimeout(s, 20e3));
}
