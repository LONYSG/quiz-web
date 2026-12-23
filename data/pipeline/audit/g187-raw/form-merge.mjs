// 두 눈 합치기: node form-merge.mjs <live.json> → form/merged.json(둘 다 같음 · 갈림) + form/in/arb.json(Opus 가 볼 것)
import fs from 'node:fs';
const H = new URL('form/', import.meta.url), R = (f) => JSON.parse(fs.readFileSync(new URL(f, H), 'utf8')), by = new Map(JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).rows.map((c) => [c.id, c]));
const N = fs.readdirSync(new URL('in/', H)).filter((f) => /^chunk-/.test(f)).length, both = [], split = [], miss = []; let read = 0;
for (let n = 1; n <= N; n++) { const k = String(n).padStart(2, '0'), ids = new Set(R(`in/chunk-${k}.json`).map((c) => c.id)), E = [1, 2].map((e) => { try { const j = R(`out/c${k}-${e}.json`); if (j.done !== true || j.read !== ids.size) miss.push(`c${k}-${e} read ${j.read}/${ids.size}`); for (const x of j.cards) if (!ids.has(x.id)) miss.push(`c${k}-${e} 남의 번호 ${x.id}`); return new Map(j.cards.map((x) => [x.id, x])); } catch (e2) { miss.push(`c${k}-${e} 없음`); return null; } });
  if (!E[0] || !E[1]) continue; read += ids.size;
  for (const id of ids) { const a = E[0].get(id), b = E[1].get(id), va = a?.v ?? 'none', vb = b?.v ?? 'none', bad = (v) => v === 'A' || v === 'B'; if (!bad(va) && !bad(vb)) continue; const c = by.get(id), o = { id, a: c.a, also: c.also, q: c.q, grade: c.grade, e1: a ?? null, e2: b ?? null }; if (va === vb && a.todo === b.todo && (a.to ?? '') === (b.to ?? '')) both.push({ ...o, v: va }); else split.push(o); } }
fs.writeFileSync(new URL('merged.json', H), JSON.stringify({ both, split }, null, 1));
console.log({ 덩이: N, 본장: read, 둘다: both.length, 갈림: split.length, 빠짐: miss });
for (const x of both) console.log('=', x.v, x.id, x.a, '|', x.e1.todo, x.e1.to ?? ''); for (const x of split) console.log('≠', x.id, x.a, '|', x.e1?.v ?? '-', x.e1?.todo ?? '', x.e1?.to ?? '', '|', x.e2?.v ?? '-', x.e2?.todo ?? '', x.e2?.to ?? '');
