// G193 — 재검수 closed.json 의 까닭이 "겹침 NNN" 인 장까지 짝이 켜져 있는지(읽기만)
import fs from 'node:fs'; import { createRequire } from 'node:module';
const pg = createRequire(new URL('../../../../server/package.json', import.meta.url))('pg'), E = JSON.parse(fs.readFileSync(new URL('rest.json', import.meta.url)));
const c = new pg.Client({ connectionString: process.env.DATABASE_URL }); await c.connect(); const out = [];
for (const x of E.cards) { const f = new URL(`../recheck/batch-${x.batch}/closed.json`, import.meta.url); let p = x.pair, w = ''; if (fs.existsSync(f)) { const go = (o) => { if (Array.isArray(o)) o.forEach(go); else if (o && typeof o === 'object') { if (o.id === x.id) w = o.why ?? ''; else Object.values(o).forEach(go); } }; go(JSON.parse(fs.readFileSync(f))); }
  const q = [...w.matchAll(/겹침\s*#?(\d+)/g)].map((m) => +m[1]); for (const i of new Set([p, ...q].filter(Boolean))) out.push([x.id, x.was.a, i, w]); }
const M = new Map((await c.query('select id::int id, is_active act, display_answer a, question_text q, inactive_reason ir from questions where id = any($1::bigint[])', [out.map((o) => o[2])])).rows.map((r) => [r.id, r])); await c.end();
for (const [id, a, p, w] of out) { const r = M.get(p); console.log(`#${id} ${a} ↔ #${p} ${r?.a} ${r?.act ? '켜짐' : '★꺼짐 ' + r?.ir} | ${r?.q.slice(0, 60)} | ${w}`); }
