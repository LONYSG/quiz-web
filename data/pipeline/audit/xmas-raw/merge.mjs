// cards-X + fact-out → merged.json (최종 글)
import fs from 'node:fs';
const d = 'data/pipeline/audit/xmas-raw/';
const rd = (f) => JSON.parse(fs.readFileSync(d + f, 'utf8'));
export function merge(batches, outs, ins) {
  const cards = batches.flatMap((b) => rd(`cards-${b}.json`).cards).filter((c) => c.status === 'ready');
  const fact = new Map();
  for (const n of outs) {
    const want = rd(`fact-in-${n}.json`).cards.map((c) => c.key);
    const got = rd(`fact-out-${n}.json`).cards;
    const keys = got.map((c) => String(c.id_or_key));
    const miss = want.filter((k) => !keys.includes(k)), extra = keys.filter((k) => !want.includes(k));
    if (miss.length || extra.length) console.log('!! fact-out', n, 'miss', miss, 'extra', extra);
    for (const c of got) fact.set(String(c.id_or_key), c);
  }
  return cards.map((c) => {
    const f = fact.get(c.key);
    if (!f) { console.log('!! no fact', c.key); return c; }
    const rm = new Set(f.alsoRemove || []);
    return { ...c, question: f.question || c.question, hint: f.hint || c.hint, explanation: f.explanation || c.explanation,
      also: [...new Set([...(c.also || []).filter((a) => !rm.has(a)), ...(f.alsoAdd || [])])], drop: !!f.drop, dropWhy: f.dropWhy || '' };
  });
}
