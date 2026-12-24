// ③ 숨긴 금이라 안 실린 제보 카드 → gold-reports.json. 판정은 그 묶음의 closed · final 그대로, 글은 지금 실 DB(tmp/g190/live.json) 위에
import fs from 'node:fs'; import { J, ctxOf, check } from '../g188-raw/gate.mjs'; import { canon } from '../recheck/lib.mjs';
const A = 'data/pipeline/audit/', live = J('tmp/g190/live.json'), M = new Map(live.map((r) => [r.id, r])), rows = live.filter((r) => r.act), ctx = ctxOf(rows);
const B = { 13547: '001', 2157: '001', 10166: '001', 12333: '002', 12251: '003', 1477: '004', 13392: '004', 6489: '005', 2092: '006', 407: '008' }, cards = [], none = [];
const was = (r) => ({ q: r.q, h: r.h, e: r.e, a: r.a, also: r.also, g: r.g, act: r.act, ref: r.ref, sid: r.sid });
const push = (r, S, why) => { const bad = check({ id: r.id, a: r.a, also: r.also, q: r.q, hint: r.h, exp: r.e, grade: r.g, path: '' }, S, ctx); if (bad.length) console.log('걸림', r.id, bad); cards.push({ id: r.id, act: 'edit', was: was(r), set: S, why }); console.log(r.id, r.a, why, '| 더함', S.also.filter((t) => !r.also.includes(t)).join(' · ') || '-', '| 뺌', r.also.filter((t) => !S.also.includes(t)).join(' · ') || '-'); };
for (const [i, b] of Object.entries(B)) { const r = M.get(+i), g = (f) => J(`${A}recheck/batch-${b}/${f}`).cards.find((c) => c.id === +i), k = g('closed.json'), f = g('final.json'), S = { q: r.q, h: r.h, e: r.e, a: r.a, also: [...r.also], g: r.g }, p = [];
  for (const [part, x] of [['question', 'q'], ['hint', 'h'], ['explain', 'e']]) { const y = f?.parts?.[part]; if (y?.result !== 'pass') continue; if (f.before[part] !== r[x]) { console.log('★ 흠을 본 글이 지금 글과 다름 — 두기', i, part); continue; } S[x] = y.text; p.push({ q: '질문', h: '힌트', e: '해설' }[x]); }
  if (p.includes('질문')) S.g = f.newGrade ?? r.g; const out = new Set((k.values.removeAlso ?? []).map(canon)); S.also = [...S.also.filter((t) => !out.has(canon(t))), ...(k.values.addAlso ?? [])];
  if (!p.length && !k.values.addAlso?.length && !out.size) { none.push(`#${i} ${r.a}`); continue; } push(r, S, `제보(재검수 ${b}) 판정대로 — ${[...p, '인정 답'].join(' · ')}`); }
const x = J(A + 'g190-raw/2459.json'), r = M.get(2459); push(r, { q: x.q, h: r.h, e: r.e, a: r.a, also: r.also, g: r.g }, '질문이 "경기"를 묻던 것을 고침');
fs.writeFileSync(A + 'g190-raw/gold-reports.json', JSON.stringify({ done: true, none, cards }, null, 1)); console.log('장', cards.length, '바꿀 것 없음', none.join(' · '));
