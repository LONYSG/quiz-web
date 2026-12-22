// G180 ③ 마무리 표(읽기만 · 실) — 꼬리표 '#g171-'~'#g180-' 합 · 실 활성 등급/알가치 · 싣지 않고 남은 것(재료 600~725 의 카드 · 판정) → audit/g180-table.json
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import pg from 'pg';
const J = (f) => JSON.parse(readFileSync(f, 'utf8').replace(/^\uFEFF/, ''));
const c = new pg.Client({ connectionString: process.env.DATABASE_URL }); await c.connect();
const tree = new Map((await c.query('select id::int, name_ko n, parent_id::int p from categories')).rows.map((r) => [r.id, r]));
const root = (id) => { let x = tree.get(id); while (x?.p) x = tree.get(x.p); return x?.n ?? '?'; };
const rows = (await c.query(`select id::int, category_id::int cid, difficulty_score g, worth w, is_active a, source_ref r, display_answer d from questions`)).rows;
await c.end();
const tagOf = (r) => r.r?.match(/#(g17[1-9]|g180)-(n\d+)$/);
const cnt = (R, f) => R.reduce((o, x) => { const k = f(x); o[k] = (o[k] ?? 0) + 1; return o; }, {});
const N = rows.filter((r) => tagOf(r)), A = rows.filter((r) => r.a), GT = { 1: 15, 2: 25, 3: 30, 4: 20, 5: 10 };
console.log('밤', N.length, '꺼짐', N.filter((x) => !x.a).length, '꼬리표', cnt(N, (x) => tagOf(x)[1]), '등급', cnt(N, (x) => x.g), '알가치', cnt(N, (x) => x.w));
console.log('밤 대분류×등급'); for (const k of Object.keys(cnt(N, (x) => root(x.cid)))) { const R = N.filter((x) => root(x.cid) === k); console.log(k, R.length, [1, 2, 3, 4, 5].map((g) => R.filter((x) => x.g === g).length).join('/')); }
console.log('밤 등급×알가치'); for (const g of [1, 2, 3, 4, 5]) console.log(g, [1, 2, 3].map((w) => N.filter((x) => x.g === g && x.w === w).length).join('/'));
console.log('활성', A.length); for (const g of [1, 2, 3, 4, 5]) { const R = A.filter((x) => x.g === g), o = R.filter((x) => x.w === 1).length; console.log(g, R.length, (R.length / A.length * 100).toFixed(1), '목표 차', (R.length / A.length * 100 - GT[g]).toFixed(1), Math.round(R.length - A.length * GT[g] / 100), '알1', o, (o / R.length * 100).toFixed(1)); }
const o1 = A.filter((x) => x.w === 1).length; console.log('알1 전체', o1, (o1 / A.length * 100).toFixed(1), '알가치 없음', A.filter((x) => !x.w).length);
// 남은 것
const all = new Map(rows.map((r) => [r.r?.match(/-(n\d+)$/)?.[1], r]));
const last = new Map();
const files = readdirSync('data/pipeline/audit').filter((f) => /^v1(5[89]|6\d)-(newcards|fix\d+)\.json$/.test(f)).sort((a, b) => a.slice(1, 4) - b.slice(1, 4) || (a.includes('fix') ? 1 : 0) - (b.includes('fix') ? 1 : 0));
for (const f of files) for (const x of J('data/pipeline/audit/' + f).cards) last.set(x.key, { f, v: x.verdict, a: x.answer?.main, why: x.why || x.advice || x.note });
const cards = new Map(), left = [];
const dir = 'web-desk/tone/받은것/';
for (const f of readdirSync(dir)) { const m = f.match(/^새카드-(\d+)\.json$/); if (!m || m[1] < 600 || m[1] > 725) continue; for (const x of J(dir + f).cards) cards.set(x.key, { ...x, chunk: m[1] }); }
for (const n of [35, 36, 37, 38, 39, 40, 41, 42, 43, 44]) for (const x of J(`${dir}새카드-고침-${n}.json`).cards) if (cards.has(x.key)) cards.set(x.key, { ...cards.get(x.key), fix: n, fstatus: x.status, fnote: x.note });
for (const [k, x] of cards) { if (all.has(k)) continue; const l = last.get(k); left.push({ key: k, chunk: x.chunk, answer: x.answer, status: x.fstatus ?? x.status, note: x.fnote || x.note, last: l?.f, verdict: l?.v, why: l?.why }); }
for (const [k, l] of last) if (!cards.has(k) && !all.has(k)) left.push({ key: k, answer: l.a, last: l.f, verdict: l.v, why: l.why, note: '묶음 밖' });
console.log('카드', cards.size, '묶음', new Set([...cards.values()].map((x) => x.chunk)).size, '남음', left.length, cnt(left, (x) => `${x.status}/${x.verdict}`));
writeFileSync('data/pipeline/audit/g180-table.json', JSON.stringify({ left }, null, 1) + '\n');
for (const x of left.sort((a, b) => a.key < b.key ? -1 : 1)) console.log([x.key, x.chunk, x.answer, x.status, x.last, x.verdict, (x.note ?? '').slice(0, 220), '//', (x.why ?? '').slice(0, 220)].join(' | '));
