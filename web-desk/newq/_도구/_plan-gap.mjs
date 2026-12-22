// web-desk/newq — 분야마다 모자란 난이도부터 채우는 조각 계획(2026-12-06 · 찬종 "단순히 난이도로 나눌게 아니라
//   특정 분야에서 부족한 난이도를 먼저 채우는 느낌으로. 안 그러면 특정 카테고리만 어려운 게 몰리고 특정 카테고리는 쉬운 것만 몰릴 수도")
//   node web-desk/newq/_도구/_plan-gap.mjs <조각 수> <첫 번호> [--skip _plan-151-175.json]   → 표(대분류 × 등급 지금 · 목표 · 모자람) + _plan-<첫>-<끝>.json
//   목표 = 등급 1: 15 · 2: 25 · 3: 30 · 4: 20 · 5: 10%(찬종 · feedback-grade-distribution-target) — **대분류마다** 같은 목표.
//   나누기: (대분류, 등급) 칸마다 모자람에 비례해 조각 수(가장 큰 나머지 방식). 수집 길은 등급 1 · 4 · 5 만
//   (2 · 3 은 이미 목표보다 많다 — 넘친 것은 새로 모으지 않는 것으로만 줄인다).
//   조각 안 두 소분류 = 그 대분류에서 그 등급이 가장 모자란 소분류 둘(같은 중분류 둘은 피함 · 이번 계획에서 이미 쓴 소분류는 뒤로).
import { writeFileSync, readFileSync } from 'node:fs';
import { psql } from './_db.mjs';

const N = +process.argv[2] || 25, FROM = +process.argv[3] || 151;
const TARGET = { 1: 0.15, 2: 0.25, 3: 0.30, 4: 0.20, 5: 0.10 };
const li = process.argv.indexOf('--lanes');
const LANES = li > 0 ? process.argv[li + 1].split(',').map(Number) : [4, 5]; // --lanes 1,4 (12-22 찬종: 쉬운 문제도 다시 모은다) // 12-07 찬종: 쉬움(1등급) 조각은 접는다
const PER = 10;

const rows = psql(`select g.name_ko, m.name_ko, s.name_ko, coalesce(q.difficulty_score, 0), count(q.id)
  from categories s join categories m on m.id = s.parent_id join categories g on g.id = m.parent_id
  left join questions q on q.category_id = s.id and q.is_active
  where s.level = 3 group by 1, 2, 3, 4;`).split('\n').map((l) => l.split('\t'));

const maj = new Map(); // 대 → { n, g:{1..5}, subs: Map(경로 → { mid, n, g }) }
for (const [g, m, s, gr, c] of rows) {
  const M = maj.get(g) || { n: 0, g: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, subs: new Map() }; maj.set(g, M);
  const k = `${g} > ${m} > ${s}`;
  const S = M.subs.get(k) || { mid: m, n: 0, g: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } }; M.subs.set(k, S);
  const n = +c, grade = +gr;
  if (grade >= 1 && grade <= 5) { M.n += n; M.g[grade] += n; S.n += n; S.g[grade] += n; }
}

const need = (have, n, grade) => Math.round(TARGET[grade] * n) - have;
console.log('대분류 | 문항 | ' + [1, 2, 3, 4, 5].map((g) => `등급${g} 지금%(모자람)`).join(' | '));
for (const [g, M] of [...maj].sort((a, b) => b[1].n - a[1].n)) {
  console.log(`${g} | ${M.n} | ` + [1, 2, 3, 4, 5].map((x) => `${(100 * M.g[x] / M.n).toFixed(1)}(${need(M.g[x], M.n, x)})`).join(' | '));
}

// 조각 수 나누기 = 모자람에 비례(가장 큰 나머지 방식) — 한 묶음 안에서도 모자란 칸 전부에 고루(맨 큰 칸에 몰지 않는다)
const cells = [];
for (const [g, M] of maj) for (const x of LANES) { const gap = need(M.g[x], M.n, x); if (gap > 0) cells.push({ g, grade: x, gap }); }
const tot = cells.reduce((a, c) => a + c.gap, 0);
for (const c of cells) { c.q = (N * c.gap) / tot; c.k = Math.floor(c.q); }
let rest = N - cells.reduce((a, c) => a + c.k, 0);
for (const c of [...cells].sort((a, b) => (b.q - b.k) - (a.q - a.k))) { if (rest <= 0) break; c.k++; rest--; }
const used = new Set();
// --skip <앞 계획.json>[,…] : 앞 묶음이 이미 판 소분류(아직 DB 에 안 실려 모자람 수에 안 잡힌다)는 뒤로 돌린다
const si = process.argv.indexOf('--skip');
if (si > 0) for (const f of process.argv[si + 1].split(',')) for (const p of JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'))) p.subs.forEach((k) => used.add(k + '|' + p.grade));
// ★ 12-08: 앞 계획이 판 것은 (소분류, 등급) 짝으로 본다 — 소분류만 보면 한국처럼 소분류를 한 번씩 다 판 분야가 같은 두 칸만 되풀이했다. 이번 계획 안에서는 한 소분류 한 번(후보 파일의 열쇠가 소분류 이름)
const inPlan = new Set();
const plan = [];
for (const c of [...cells].sort((a, b) => b.gap - a.gap)) {
  for (let j = 0; j < c.k; j++) {
    const subs = [...maj.get(c.g).subs].filter(([, S]) => S.n >= 8) // 아주 작은 칸(문항 8개 미만)은 목표 % 가 뜻이 없다
      .map(([k, S]) => ({ k, mid: S.mid, gap: need(S.g[c.grade], S.n, c.grade), have: S.g[c.grade], n: S.n }))
      .sort((a, b) => (inPlan.has(a.k) - inPlan.has(b.k)) || (used.has(a.k + '|' + c.grade) - used.has(b.k + '|' + c.grade)) || (b.gap - a.gap) || (b.n - a.n));
    const pick = [subs[0]];
    const second = subs.find((s) => s !== subs[0] && s.mid !== subs[0].mid && !inPlan.has(s.k) && !used.has(s.k + '|' + c.grade)) || subs.find((s) => s !== subs[0] && !inPlan.has(s.k)) || subs[1];
    if (second) pick.push(second);
    pick.forEach((s) => { inPlan.add(s.k); used.add(s.k + '|' + c.grade); });
    plan.push({ nn: String(FROM + plan.length), lane: c.grade === 1 ? 'easy' : 'hard', grade: c.grade, subs: pick.map((s) => s.k),
      why: `${c.g} 등급${c.grade} 모자람 ${c.gap} · ` + pick.map((s) => `${s.k.split(' > ')[2]} ${s.have}/${s.n}`).join(' · ') });
  }
}
const out = `_plan-${FROM}-${FROM + plan.length - 1}.json`;
writeFileSync(new URL(out, import.meta.url), JSON.stringify(plan, null, 1));
console.log(`\n조각 ${plan.length}개 → ${out}`);
for (const p of plan) console.log(`${p.nn} | 등급${p.grade} | ${p.why}`);
const per = {}; for (const p of plan) { const k = `${p.subs[0].split(' > ')[0]} 등급${p.grade}`; per[k] = (per[k] || 0) + 1; }
console.log('\n칸별 조각 수: ' + Object.entries(per).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(' · '));
