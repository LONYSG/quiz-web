// review-key 와 in/review-NN-1 · -2 · written 이 서로 맞는지
import fs from 'node:fs';
const set = process.argv[2], sub = process.argv[3] ?? '';
const d = `data/pipeline/audit/recheck/${set}/${sub}`, J = (f) => JSON.parse(fs.readFileSync(d + f, 'utf8'));
const K = J('review-key.json').key; let bad = [], n = 0;
for (const f of fs.readdirSync(d + 'in').filter((x) => /^review-\d+-1\.json$/.test(x))) {
  const tag = f.match(/\d+/)[0];
  const W = new Map(J((sub ? '' : '') + (fs.existsSync(d + `written-${tag}.json`) ? `written-${tag}.json` : `out/rw-${tag}.json`)).cards.map((c) => [c.id, c]));
  const two = fs.existsSync(d + `in/review-${tag}-2.json`) ? new Map(J(`in/review-${tag}-2.json`).cards.map((c) => [c.id, c])) : null;
  for (const c of J('in/' + f).cards) for (const p of Object.keys(c.parts)) { n++; const k = K[c.id]?.[p];
    if (c.parts[p][k] !== W.get(c.id)?.[p]) bad.push(`${f} #${c.id} ${p} key↔1차 입력`);
    if (two && two.get(c.id)?.newIs?.[p] !== k) bad.push(`${f} #${c.id} ${p} key↔2차 입력`); }
}
console.log(set, sub, '칸', n, '어긋남', bad.length); console.log(bad.slice(0, 10).join('\n'));
