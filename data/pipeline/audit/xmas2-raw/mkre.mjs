// node …/mkre.mjs <이름> <fix-out 파일> [장 수 묶음] → re-in-<이름>-k.json (앞 글 · 고친 글 · 확인 줄 · 흠)
import fs from 'node:fs';
const d = 'data/pipeline/audit/xmas2-raw/';
const [name, out, size = '10'] = process.argv.slice(2);
const rd = (f) => JSON.parse(fs.readFileSync(d + f, 'utf8')).cards;
const fix = rd(out);
const fin = rd(out.replace('fix-out', 'fix-in'));
const cards = fix.map((c) => {
  const b = fin.find((x) => x.no === c.no);
  const moved = [['q', 'question'], ['hint', 'hint'], ['exp', 'explanation'], ['answer', 'answer'], ['also', 'also'], ['taste', 'taste']]
    .filter(([, k]) => b && JSON.stringify(b[k]) !== JSON.stringify(c[k])).map(([s]) => s);
  return { no: c.no, key: b?.key, after: { answer: c.answer, also: c.also, question: c.question, hint: c.hint, explanation: c.explanation, taste: c.taste }, before: b && { answer: b.answer, also: b.also, question: b.question, hint: b.hint, explanation: b.explanation }, moved, facts: b?.facts, factNote: b?.factNote, flaws: b?.flaws, writerNote: c.note };
});
let k = 0;
for (let i = 0; i < cards.length; i += +size) fs.writeFileSync(`${d}re-in-${name}-${++k}.json`, JSON.stringify({ cards: cards.slice(i, i + +size) }, null, 1));
console.log(name, cards.length, '장 ·', k, '묶음 · 안 바뀜', cards.filter((c) => !c.moved.length).map((c) => c.no).join(','));
