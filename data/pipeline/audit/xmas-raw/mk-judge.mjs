// node mk-judge.mjs <이름> <배치들> <fact 번호들> <몫>
import fs from 'node:fs';
import { merge } from './merge.mjs';
const d = 'data/pipeline/audit/xmas-raw/';
const [name, b, f, k = '2'] = process.argv.slice(2);
const all = merge(b.split(','), f.split(',').map(Number));
fs.writeFileSync(`${d}merged-${name}.json`, JSON.stringify({ cards: all }, null, 1));
const s = Math.ceil(all.length / +k);
for (let i = 0; i < +k; i++) fs.writeFileSync(`${d}judge-in-${name}${i + 1}.json`, JSON.stringify({ cards: all.slice(i * s, (i + 1) * s).map(({ key, answer, also, grade, question, hint, explanation }) => ({ key, answer, also, grade, question, hint, explanation })) }, null, 1));
console.log(all.length, s, 'drop', all.filter((c) => c.drop).map((c) => c.key));
