// 그물 + 손으로 더한 것 → 150장 덩이(답이 비슷한 것이 몰리지 않게 섞음)
import fs from 'node:fs'; import { shuffle, rng } from '../recheck/lib.mjs';
const [, , LIVE, NET] = process.argv, rows = JSON.parse(fs.readFileSync(LIVE, 'utf8')).rows, m = new Map(rows.map((c) => [c.id, c])), net = JSON.parse(fs.readFileSync(NET, 'utf8')), ex = new Set(JSON.parse(fs.readFileSync(new URL('extra.json', import.meta.url), 'utf8')));
const ids = new Set(net.cand.map((x) => x.id)); const n0 = ids.size; for (const c of rows) if (ex.has(c.a) && !/이모지/.test(c.q)) ids.add(c.id);
const l = shuffle([...ids].sort((a, b) => a - b), rng(187)); let k = 0; const N = Math.ceil(l.length / 150);
for (let i = 0; i < N; i++) fs.writeFileSync(new URL(`form/in/chunk-${String(i + 1).padStart(2, '0')}.json`, import.meta.url), '[\n' + l.filter((_, j) => j % N === i).map((id) => { const c = m.get(id); k++; return JSON.stringify({ id, a: c.a, also: c.also, q: c.q }); }).join(',\n') + '\n]\n');
console.log({ 그물: n0, 손으로: ids.size - n0, 덩이: N, 장: k, 있어야함: [12817, 2194].map((i) => ids.has(i)) });
