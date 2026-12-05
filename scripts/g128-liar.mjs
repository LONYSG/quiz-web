#!/usr/bin/env node
// =============================================================================
// G128 1부 C — 라이어 제시어의 다른 표기(R139 3-C · 찬종 12-06 "다 넣어") → data/minigame/topics/liar-*.json 의 items[].variants
//   입력 ai-out/R139-liar-variants.md 의 표 전부(제시어 30 · 후보 41) · 새 후보는 찾지 않는다
//   더하기만(이미 있는 변형은 그대로) · 같은 세트의 다른 제시어 name/변형과 정규화로 같아지는 후보는 넣지 않고 보고(topics-check canonStrict · canon)
//   파일만 쓴다 → DB 는 topics-load(dev → 실) · 보고 data/pipeline/audit/g128-liar-variants.json
// 사용: node scripts/g128-liar.mjs [--apply]
// =============================================================================
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { canon, canonStrict } from './topics-check.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'data/minigame/topics');
const APPLY = process.argv.includes('--apply');
const md = readFileSync(path.join(ROOT, 'ai-out/R139-liar-variants.md'), 'utf8');
const rows = md.split('\n').filter((l) => /^\| [^-주]/.test(l)).map((l) => l.split('|').map((s) => s.trim()).filter((_, i, a) => i > 0 && i < a.length - 1))
  .map(([topic, name, , add]) => ({ topic, name, add: add.split('·').map((s) => s.trim()).filter(Boolean) }));
const files = readdirSync(DIR).filter((f) => /^liar-.*\.json$/.test(f)).map((f) => ({ f, j: JSON.parse(readFileSync(path.join(DIR, f), 'utf8')) }));
const res = { round: 'G128', at: new Date().toISOString(), rows: rows.length, cand: rows.reduce((s, r) => s + r.add.length, 0), added: [], already: [], cut: [] };
const touched = new Set();
for (const r of rows) {
  const F = files.find((x) => x.j.nameKo === r.topic); if (!F) { for (const v of r.add) res.cut.push({ ...r, v, why: '주제 세트 없음' }); continue; }
  const it = F.j.items.find((x) => x.name === r.name); if (!it) { for (const v of r.add) res.cut.push({ topic: r.topic, name: r.name, v, why: '제시어 없음' }); continue; }
  for (const v of r.add) {
    if ([it.name, ...it.variants].some((x) => canonStrict(x) === canonStrict(v))) { res.already.push({ topic: r.topic, name: r.name, v }); continue; }
    const other = F.j.items.find((x) => x !== it && [x.name, ...x.variants].some((y) => canonStrict(y) === canonStrict(v) || canon(y) === canon(v)));
    if (other) { res.cut.push({ topic: r.topic, name: r.name, v, why: `같은 세트의 ${other.id} '${other.name}' 과 정규화로 같음` }); continue; }
    it.variants.push(v); touched.add(F.f); res.added.push({ topic: r.topic, file: F.f, id: it.id, name: r.name, v });
  }
}
console.log(`[g128-liar] 줄 ${res.rows} · 후보 ${res.cand} · 더함 ${res.added.length} · 이미 ${res.already.length} · 뺌 ${res.cut.length}`);
for (const x of res.cut) console.log('  뺌', x.topic, x.name, '←', x.v, ':', x.why);
for (const x of res.already) console.log('  이미', x.topic, x.name, '←', x.v);
if (APPLY) {
  for (const F of files) if (touched.has(F.f)) writeFileSync(path.join(DIR, F.f), JSON.stringify(F.j, null, 1) + '\n');
  writeFileSync(path.join(ROOT, 'data/pipeline/audit/g128-liar-variants.json'), JSON.stringify(res, null, 1) + '\n');
  console.log('썼다 —', [...touched].join(' · '));
} else console.log('확인만 — --apply 로 씀');
