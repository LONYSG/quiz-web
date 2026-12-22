// G171 끝 점검(읽기만) — 쉼 · 고침 되돌리기 파일과 DB 맞대기 · 답 넣어 보기 · 대분류 × 등급 표(쉰 뒤 / 실은 뒤)
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { normalizeAnswer } from '../shared/dist/index.js';
import { flexAnswerSet, flexMatch } from '../shared/dist/answerFlex.js';
const db = new URL(process.env.DATABASE_URL).pathname.slice(1);
const J = (f) => JSON.parse(readFileSync(`data/pipeline/audit/${f}`, 'utf8'));
const c = new pg.Client({ connectionString: process.env.DATABASE_URL }); await c.connect();
let bad = 0; const fail = (...x) => { bad++; console.log('틀림', ...x); };
for (const part of ['rest', 'fix']) {
  const items = J(`g171-${part}-${db}.json`).items, by = new Map((await c.query('select * from questions where id = any($1)', [items.map((x) => x.id)])).rows.map((r) => [Number(r.id), r]));
  for (const x of items) { for (const [k, v] of Object.entries(x.after)) if (by.get(x.id)?.[k] !== v) fail(part, x.id, k); if (by.get(x.id)?.is_active !== (part === 'fix')) fail(part, x.id, '활성'); }
  console.log(`[${db}] ${part} ${items.length}장 맞대기 끝`);
}
const ids = J(`g171-plan-${db}.json`).ids;
const TRY = { n16948: [['NG', 'ng', '엔지'], ['뉴 게임 플러스']], n17342: [['백조', '고니'], ['오리', '고누']], n16806: [['몬스터볼', '몬스터 볼'], ['포켓볼']], n17065: [['바가지를 긁다', '바가지 긁다', '바가지를 긁는다'], ['바가지']] };
for (const [k, [yes, no]] of Object.entries(TRY)) {
  const a = (await c.query('select answer_text, answer_norm from question_answers where question_id=$1', [ids[k]])).rows, norm = new Set(a.map((r) => r.answer_norm)), flex = flexAnswerSet(a.map((r) => r.answer_text), norm), ok = (s) => norm.has(normalizeAnswer(s)) || flexMatch(s, norm, flex);
  for (const s of yes) if (!ok(s)) fail(k, `"${s}" 오답`);
  for (const s of no) if (ok(s)) fail(k, `"${s}" 정답이 됨`);
}
const tree = new Map((await c.query('select id::int, name_ko, parent_id::int from categories')).rows.map((r) => [r.id, r]));
const root = (id) => { let x = tree.get(id); while (x?.parent_id) x = tree.get(x.parent_id); return x?.name_ko ?? '?'; };
const rows = (await c.query(`select category_id::int cid, difficulty_score g, source_ref like '%#g171-%' neu, worth, count(*)::int n from questions where is_active group by 1,2,3,4`)).rows;
const table = (name, R) => {
  const T = {}; let all = 0; const G = [0, 0, 0, 0, 0, 0];
  for (const x of R) { const t = (T[root(x.cid)] ??= [0, 0, 0, 0, 0, 0]); t[0] += x.n; t[x.g] += x.n; G[x.g] += x.n; all += x.n; }
  const cell = (n, t) => `${n.toLocaleString()} (${(n / t * 100).toFixed(1)}%)`;
  console.log(`\n${name} — ${all.toLocaleString()}\n| 대분류 | 장수 | 1 | 2 | 3 | 4 | 5 |\n|---|---|---|---|---|---|---|`);
  for (const [k, t] of Object.entries(T).sort((a, b) => b[1][0] - a[1][0])) console.log(`| ${k} | ${t[0].toLocaleString()} | ${t.slice(1).map((n) => cell(n, t[0])).join(' | ')} |`);
  console.log(`| 합 | ${all.toLocaleString()} | ${G.slice(1).map((n) => cell(n, all)).join(' | ')} |`);
};
table(`${db} 쉰 뒤(35차 싣기 전)`, rows.filter((x) => !x.neu)); table(`${db} 끝`, rows);
console.log('알가치', JSON.stringify(rows.reduce((o, x) => ({ ...o, [x.worth]: (o[x.worth] ?? 0) + x.n }), {})), '· 틀림', bad);
await c.end(); process.exit(bad ? 1 : 0);
