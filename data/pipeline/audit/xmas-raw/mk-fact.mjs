// node mk-fact.mjs <배치> <첫 번호> <몫(개)>
import fs from 'node:fs';
const d = 'data/pipeline/audit/xmas-raw/';
const rd = (f) => JSON.parse(fs.readFileSync(d + f, 'utf8'));
const [b, first, k = '2'] = process.argv.slice(2);
const mat = {}; for (const i of rd(`in-${b}.json`).items) mat[i.key] = i;
const cards = rd(`cards-${b}.json`).cards;
console.log('not ready', cards.filter((c) => c.status !== 'ready').map((c) => `${c.key} ${c.answer} ${c.note}`));
const all = cards.filter((c) => c.status === 'ready').map((c) => { const m = mat[c.key]; return { ...c, material: { core: m.core, story: m.story, hintIdea: m.hintIdea, legend: m.legend, care: m.care } }; });
const s = Math.ceil(all.length / +k);
for (let i = 0; i < +k; i++) fs.writeFileSync(`${d}fact-in-${+first + i}.json`, JSON.stringify({ cards: all.slice(i * s, (i + 1) * s) }, null, 1));
console.log(all.length, s);
