import fs from 'node:fs';
const R = (p) => JSON.parse(fs.readFileSync(p, 'utf8').replace(/^﻿/, ''));
const j = R('data/pipeline/audit/v147-newcards.json');
const f2 = R('data/pipeline/audit/v147-fix28.json');
const cs = j.cards;
const CH = ['517', '518', '519', '520', '521', '522'];
const NEED = { 517: 1 };
const lab = { 517: '교육 제도 · 인구 · 통계 개념', 518: '경제사 · 금융 상품 · 시장', 519: '프로그래밍 용어 · 소프트웨어 · 운영체제', 520: '실생활 화학 · 주기율표', 521: '고대 · 중세 전쟁 · 냉전 이후', 522: '일본사 · 인도 · 동남아' };
const pct = (a, b) => (100 * a / b).toFixed(1) + '%';
let o = '';
o += '## 묶음별 표 (재료 · ready · need · ok · fix)\n| 묶음 | 갈래 | 재료 | ready | need | ok | fix |\n|---|---|---|---|---|---|---|\n';
let T = [0, 0, 0, 0, 0, 0];
for (const n of CH) {
  const a = cs.filter((c) => c.chunk === n); const fx = a.filter((c) => c.verdict === 'fix'); const nd = NEED[n] || 0;
  o += `| ${n} | ${lab[n]} | ${a.length + nd} | ${a.length} | ${nd} | ${a.length - fx.length} | ${fx.length}${fx.length ? ' (' + fx.map((c) => c.key).join(' · ') + ')' : ''} |\n`;
  T = [T[0] + a.length + nd, T[1] + a.length, T[2] + nd, T[3] + a.length - fx.length, T[4] + fx.length];
}
o += `| 합 | | ${T[0]} | ${T[1]} | ${T[2]} | ${T[3]} | ${T[4]} |\n`;
o += '\n## fix 마다 한 줄 (키 · 정답 · 칸 · 꼴 · 구절 · 까닭 · 맞는 값)\n| 키 | 정답 | 칸 | 꼴 | 구절 | 까닭 | 맞는 값 |\n|---|---|---|---|---|---|---|\n';
const sh = (s, n) => String(s || '').replace(/\|/g, '/').replace(/\s+/g, ' ').slice(0, n);
for (const c of cs) for (const f of c.fixes) o += `| ${c.key} | ${c.answer.main} | ${f.field === 'explanation' ? '해설' : f.field === 'question' ? '질문' : f.field === 'hint' ? '힌트' : f.field} | ${f.kind} | "${sh(f.span, 60)}" | ${sh(f.why, 230)} | ${sh(f.right, 230)} |\n`;
o += '\n## 등급 표 (목표 5 → 판정)\n| 목표 → 판정 | 장수 |\n|---|---|\n';
for (const g of [5, 4, 3, 2, 1]) { const k = cs.filter((c) => c.grade === g).length; if (k) o += `| 5 → ${g} | ${k} |\n`; }
o += ` · 파일별(목표 전부 5):\n`;
for (const n of CH) o += `   - **${n}**(${lab[n]} · ${cs.filter((c) => c.chunk === n).length}장) [${cs.filter((c) => c.chunk === n).map((c) => c.grade + (c.verdict === 'fix' ? '*' : '')).join(',')}]\n`;
o += ` · **목표 5 인데 3 이하 목록(소분류별 한 줄 — 다음 재료 계획용)** — ${cs.filter((c) => c.grade <= 3).length}장:\n`;
for (const n of CH) { const a = cs.filter((c) => c.chunk === n && c.grade <= 3); if (a.length) o += `   - ${n}(${lab[n]}): ${a.map((c) => c.answer.main + ' ' + c.grade).join(' · ')}\n`; }
o += ' · 등급 장별 한 줄(키 · 정답 · 등급 · 알가치):\n';
for (const n of CH) o += ` ${n} ` + cs.filter((c) => c.chunk === n).map((c) => `${c.key} ${c.answer.main} ${c.grade}·${c.worth}`).join(' / ') + '\n';
o += `\n## 알가치 분포 · smallName\n · 알가치 3 · 2 · 1 = **${cs.filter((c) => c.worth === 3).length} · ${cs.filter((c) => c.worth === 2).length} · ${cs.filter((c) => c.worth === 1).length}**(1 = ${pct(cs.filter((c) => c.worth === 1).length, cs.length)}). 종류: ` + Object.entries(cs.reduce((a, c) => (a[c.worthKind] = (a[c.worthKind] || 0) + 1, a), {})).map(([k, v]) => k + ' ' + v).join(' · ') + '\n';
o += ` · 알가치 3(오~ 이런 개념이): ${cs.filter((c) => c.worth === 3).map((c) => c.answer.main + '(' + c.worthWhy + ')').join(' · ')}\n`;
o += ` · 알가치 1(전공 용어 표 — 빼자고 하지 않음) ${cs.filter((c) => c.worth === 1).length}장:\n`;
for (const n of CH) { const a = cs.filter((c) => c.chunk === n && c.worth === 1); if (a.length) o += `   - ${n}(${lab[n]}) ${a.length}/${cs.filter((c) => c.chunk === n).length}: ${a.map((c) => c.answer.main + '(' + c.worthKind + ' · ' + c.worthWhy + ')').join(' · ')}\n`; }
o += '\n## 부록 · 고침-28 표 (키 · 정답 · 고친 칸 · 판정 · 고쳐졌나 · 비고)\n| 키 | 정답 | 고친 칸 | 판정 | 고쳐졌나 | 비고 |\n|---|---|---|---|---|---|\n';
for (const c of f2.cards) o += `| ${c.key} | ${c.answer.main} | ${c.changed.join('·')} | ${c.verdict} | ${c.pointed.map((p) => p.field + ' 예').join(' · ')} | ${sh(c.pointed.map((p) => p.note).join(' / '), 200)} — ${sh(c.note, 330)} |\n`;
fs.writeFileSync('tmp/v147/report-tables.txt', o);
console.log(o.length);
