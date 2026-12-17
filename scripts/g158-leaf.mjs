// G158 — 실 DB 활성 소분류(잎)별 장수 · 등급 1~5 · 읽기만 (g156-leaf-counts 꼴)
import pg from 'pg'; import { writeFileSync } from 'node:fs';
const c = new pg.Client({ connectionString: process.env.DATABASE_URL }); await c.connect();
const db = new URL(process.env.DATABASE_URL).pathname.slice(1);
const tree = (await c.query('select id::int, name_ko, parent_id::int, level from categories')).rows;
const byId = new Map(tree.map((r) => [r.id, r]));
const pathOf = (r) => { const p = []; for (let x = r; x; x = byId.get(x.parent_id)) p.unshift(x.name_ko); return p.join(' > '); };
const cnt = (await c.query('select category_id::int cid, difficulty_score g, count(*)::int n from questions where is_active group by 1,2')).rows;
const hasQ = new Set(cnt.map((x) => x.cid));
const items = tree.filter((r) => r.level === 3 || hasQ.has(r.id)).sort((a, b) => a.id - b.id).map((r) => {
  const grades = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const x of cnt) if (x.cid === r.id) grades[x.g] = (grades[x.g] ?? 0) + x.n;
  return { leaf: pathOf(r), active: Object.values(grades).reduce((s, v) => s + v, 0), grades };
});
const total = cnt.reduce((s, x) => s + x.n, 0), inLeaf = items.reduce((s, x) => s + x.active, 0);
writeFileSync('data/pipeline/audit/g158-leaf-counts.json', JSON.stringify({ round: 'G158', db, at: new Date().toISOString(), note: '실 DB 활성 — 소분류(잎)별 장수 · 등급 1~5 장수 · 읽기만으로 뽑음 · 활성 0 인 잎 포함', totalActive: total, leaves: items.length, items }, null, 1) + '\n');
console.log(`[leaf ${db}] 활성 ${total} · 잎에 든 것 ${inLeaf} · 잎 ${items.length} · 0 인 잎 ${items.filter((x) => !x.active).length}`);
await c.end();
