// 60장 고르기 → final-in-1..3.json
import fs from 'node:fs';
const d = 'data/pipeline/audit/xmas-raw/';
const all = JSON.parse(fs.readFileSync(d + 'all.json', 'utf8'));
export const PICK = [
  '#1954', '#5418', '#11817', '#6395', '#2852', '#11435', '#4803', '#4596', '#1506', '#512', '#2535', '#13684',
  ...'24001 24102 24107 24100 24101 24403 24405 24409 24600 24605 24601 24200 24201 24204 24206 24209 24308 24401'.split(' ').map((x) => 'n' + x),
  ...'24902 24900 24901 24909 24908 24907 24905 24904 24800 24802 24803 24804 24805 24806 24807 25004 25005 25006 25007 25100 25101 25102 25103 25104 25105 25106 25107 25108 25109 25001'.split(' ').map((x) => 'n' + x),
];
const sel = PICK.map((k) => { const c = all.find((x) => x.key === k); if (!c || c.drop) console.log('!!', k); return c; });
console.log(sel.length, new Set(PICK).size, new Set(sel.map((c) => c.answer)).size);
for (let i = 0; i < 3; i++) fs.writeFileSync(`${d}final-in-${i + 1}.json`, JSON.stringify({ cards: sel.slice(i * 20, i * 20 + 20).map(({ key, answer, also, grade, question, hint, explanation, taste, sources }) => ({ key, answer, also, grade, question, hint, explanation, taste, sources })) }, null, 1));
