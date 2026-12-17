import pg from 'pg';
const c = new pg.Client({ connectionString: process.env.DATABASE_URL }); await c.connect();
const db = new URL(process.env.DATABASE_URL).pathname.slice(1);
const r = (await c.query(`select count(*) filter (where is_active)::int act, max(id)::int mx from questions`)).rows[0];
const g = (await c.query(`select difficulty_score g, count(*)::int n from questions where is_active group by 1 order by 1`)).rows;
console.log(`[count ${db}] 활성 ${r.act} · 최대 id #${r.mx} · 등급 ${g.map((x) => `${x.g}: ${x.n}(${(x.n / r.act * 100).toFixed(1)}%)`).join(' · ')}`);
await c.end();
