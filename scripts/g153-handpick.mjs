#!/usr/bin/env node
// G153 — 기계 대응이 weak · 없음으로 둔 곡 가운데 GEN 이 눈으로 본 strong(같은 가수 · 같은 곡 · 원곡 판) 13곡을 picked 로 옮김
//   후보 = g153-itunes-picked.json miss 의 near · alts 에 이미 받아 둔 iTunes 결과(새 검색 없음) · 미리듣기 HEAD 만 새로 함
// 사용: node scripts/g153-handpick.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const PF = 'data/pipeline/audit/g153-itunes-picked.json';
const K = JSON.parse(readFileSync(PF, 'utf8'));
const PICK = { // key → trackId (GEN 눈 대조 12-16)
  'g147-0005': 1647285582, 'g147-0149': 294283096, 'g147-0428': 1637073443, 'g147-0701': 1062469154, 'g147-0811': 1852930228,
  'g147-0931': 1647493931, 'g147-0950': 1541588407, 'g147-1103': 1760411225, 'g147-1336': 1700536407, 'g147-1412': 1476479161,
  'g147-1571': 1698337240, 'g147-1781': 1811542468, 'g147-1807': 1208939182,
};
for (const [key, tid] of Object.entries(PICK)) {
  const m = K.miss.find((x) => x.key === key);
  if (!m) { console.log('miss 에 없음', key); continue; }
  const x = [m.near, ...(m.alts ?? [])].find((y) => y?.trackId === tid);
  if (!x) throw new Error(`trackId 없음 ${key}`);
  const r = await fetch(x.previewUrl, { method: 'HEAD' });
  const head = { status: r.status, type: r.headers.get('content-type') };
  await new Promise((s) => setTimeout(s, 1500));
  K.miss = K.miss.filter((y) => y.key !== key);
  K.picked.push({ key, set: 'redo', g147why: m.g147why, match: 'strong', when: 'in', store: 'GEN 손 대조', term: m.term, itunes: x, head, lookup: null });
  console.log(key, m.title, '←', x.trackName, '—', x.artistName, head.status, head.type);
}
K.picked.sort((p, q) => p.key.localeCompare(q.key));
K.runs.push({ set: 'redo-handpick', at: new Date().toISOString(), n: Object.keys(PICK).length });
writeFileSync(PF, JSON.stringify(K, null, 1) + '\n');
