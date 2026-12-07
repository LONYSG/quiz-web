// ★★★ R145 병렬 증명 — 화면 목록 표 두 벌(혼자 한 번 · 둘로 나눠 같이 한 번)을 칸마다 견준다
//   node scripts/r145-cmp-catalog.mjs <혼자 표> <나눈 표 1> [<나눈 표 2> …]   → 칸(줄 · 엔진 · 환경)마다 결과 · 걸린 것이 같은지
import { readFileSync } from 'node:fs';

const [solo, ...parts] = process.argv.slice(2);
const read = (f) => {
  const m = new Map();
  for (const line of readFileSync(f, 'utf8').split('\n')) {
    const c = line.split('|').map((x) => x.trim());
    if (c.length < 8 || c[1] === '줄' || c[1].startsWith('---')) continue;
    const id = c[1].replace(' 📌', '');
    m.set(`${id}|${c[3]}|${c[4]}`, { st: c[5], d: c[6] });
  }
  return m;
};
const A = read(solo);
const B = new Map();
for (const p of parts) for (const [k, v] of read(p)) B.set(k, v);
let same = 0;
const diff = [];
for (const [k, v] of A) {
  const w = B.get(k);
  if (!w) { diff.push(`${k} — 나눈 쪽에 없음`); continue; }
  if (v.st === w.st) same += 1;
  else diff.push(`${k} — 혼자 ${v.st}(${v.d.slice(0, 80)}) · 나눔 ${w.st}(${w.d.slice(0, 80)})`);
}
for (const k of B.keys()) if (!A.has(k)) diff.push(`${k} — 혼자 쪽에 없음`);
console.log(`칸 ${A.size} · 같은 결과 ${same} · 다름 ${diff.length}`);
for (const d of diff) console.log('  ' + d);
