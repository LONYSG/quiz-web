import pg from 'pg';
const c = new pg.Client({ connectionString: process.env.DATABASE_URL }); await c.connect();
const r = (await c.query(`with recursive t as (select id, parent_id, name_ko, id root from categories where level=1 union all select c.id,c.parent_id,c.name_ko,t.root from categories c join t on c.parent_id=t.id)
 select (select name_ko from categories where id=t.root) major, q.difficulty_score g, count(*)::int n from questions q join t on t.id=q.category_id where q.is_active group by 1,2 order by 1,2`)).rows;
const m = {}; for (const x of r) { (m[x.major] ??= {})[x.g] = x.n; }
for (const [k, v] of Object.entries(m)) { const s = Object.values(v).reduce((a, b) => a + b, 0); console.log(k, s, [1,2,3,4,5].map((g) => `${g}:${v[g]??0}(${((v[g]??0)/s*100).toFixed(0)}%)`).join(' ')); }
await c.end();
