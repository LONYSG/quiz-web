// 시범 450장 뽑기 · 가림 묶음 · 판정 묶음 (씨앗 고정)
//   node pilot.mjs                         pilot.json · blind/ 만들기(gold.json · examples.json 이 있어야)
//   node pilot.mjs --judge j-01 <1차 답.json> <2차 답.json>   가림이 끝난 묶음의 13칸 입력(tmp/recheck/in/j-01.json) — 기계 표시 · 겹침 후보는 여기서 처음 나온다
//      가림 답 꼴: {"done":true,"items":[{"t":"k7f2","a":"답 또는 모름","link":"(2차만)"}]}  — 여러 묶음 파일을 쉼표로 이어도 된다
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, DIR, REV, J, W, rng, shuffle, canon } from './lib.mjs';
const SEED = 182, base = J('base.json').cards, by = new Map(base.map((c) => [c.id, c])), flags = new Map(J('flags.json').cards.map((c) => [c.id, c]));
if (process.argv[2] === '--judge') {
  const [, , , tag, f1, f2] = process.argv, P = J('pilot.json'), key = J('blind-key.json').key, ids = P.judge[tag]; if (!ids) throw new Error('묶음 이름? ' + Object.keys(P.judge));
  const read = (l) => { const m = new Map(); for (const f of l.split(',')) { const j = JSON.parse(fs.readFileSync(f, 'utf8')); if (j.done !== true) throw new Error('done 없음 ' + f); for (const x of j.items) m.set(key[x.t], x); } return m; };
  const A = read(f1), B = read(f2), miss = ids.filter((i) => !String(A.get(i)?.a ?? '').trim() || !String(B.get(i)?.a ?? '').trim()); if (miss.length) { console.error('가림 답이 빈 장', miss.join(' ')); process.exit(1); }
  const cards = ids.map((id) => { const c = by.get(id), f = flags.get(id); return { id, blind1: A.get(id).a, blind2: B.get(id).a, blindLink: B.get(id).link ?? '', path: c.path, grade: c.grade, worth: c.worth, question: c.q, answer: c.a, also: c.also, hint: c.hint, explain: c.exp, room: c.room, solo: c.solo, protected: c.protected?.map((p) => ({ field: p.field, text: p.text })), flags: Object.fromEntries(Object.entries(f.flags).filter(([k]) => !['protected', 'video'].includes(k))), machineAlso: (f.also ?? []).filter((x) => !x.inQuestion || x.rule === 'A1'), machineDup: (f.dup ?? []).map((d) => ({ ...d, q: by.get(d.id).q })) }; });
  const out = path.join(ROOT, 'tmp/recheck/in', tag + '.json'); W(out, { rev: REV, batch: tag, cards }); console.log(out, cards.length); process.exit(0);
}
const gold = J('gold.json').cards.map((c) => c.id), ex = new Set(J('examples.json').cards.map((c) => c.id)), G = new Set(gold), rnd = rng(SEED);
if (G.size !== gold.length || gold.some((i) => ex.has(i))) throw new Error('금 표본이 겹치거나 본보기와 겹침');
const cats = ['한국', '인문·사회', '자연과학', '문화·예술', '기술·의학', '생활·상식', '스포츠·게임'], random = [];
const exNorm = new Set([...ex].map((i) => canon(by.get(i).a)));
for (const c of cats) for (let g = 1; g <= 5; g++) { const cell = base.filter((x) => x.path.split(' > ')[0] === c && x.grade === g && !G.has(x.id) && !ex.has(x.id) && !exNorm.has(canon(x.a))).map((x) => x.id); if (cell.length < 10) throw new Error(`${c} ${g} ${cell.length}`); random.push(...shuffle(cell, rnd).slice(0, 10)); }
const all = shuffle([...random, ...gold], rnd), N = Math.round(all.length / 50);
// 판정 묶음: 섞은 차례대로 50장씩
const judge = {}; for (let i = 0; i < N; i++) judge['j-' + String(i + 1).padStart(2, '0')] = all.filter((_, k) => k % N === i);
// 가림 묶음: 같은 정답 · 서로의 정답을 말하는 카드(한쪽만이라도)는 다른 묶음
const ment = JSON.parse(fs.readFileSync(path.join(ROOT, 'tmp/recheck/mentions.json'), 'utf8')), S = new Set(all), conf = new Map(all.map((i) => [i, new Set()])), link = (a, b) => { if (a !== b && S.has(a) && S.has(b)) { conf.get(a).add(b); conf.get(b).add(a); } };
for (const i of all) { for (const o of ment[i] ?? []) link(i, o); for (const d of flags.get(i).dup ?? []) link(i, d.id); }
const groups = Array.from({ length: N }, () => []);
for (const i of [...all].sort((a, b) => conf.get(b).size - conf.get(a).size)) { const g = groups.filter((x) => x.length < 50 && !x.some((y) => conf.get(i).has(y))).sort((a, b) => a.length - b.length)[0]; if (!g) throw new Error('가림 묶음을 못 가름 ' + i); g.push(i); }
const key = {}, used = new Set(), code = () => { let t; do t = Array.from({ length: 4 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(rnd() * 31)]).join(''); while (used.has(t)); used.add(t); return t; };
fs.rmSync(path.join(DIR, 'blind'), { recursive: true, force: true });
const blind = {}; groups.forEach((g, n) => { const nn = String(n + 1).padStart(2, '0'), l = shuffle(g, rnd).map((id) => { const t = code(); key[t] = id; return { t, id }; }); blind['b-' + nn] = l.map((x) => x.id); W(`blind/b-${nn}-1.json`, { batch: 'b-' + nn, step: 1, cards: l.map(({ t, id }) => ({ t, question: by.get(id).q })) }); W(`blind/b-${nn}-2.json`, { batch: 'b-' + nn, step: 2, cards: l.map(({ t, id }) => ({ t, question: by.get(id).q, hint: by.get(id).hint })) }); });
W('blind-key.json', { note: '가림 · 판정 하위 에이전트에게 주지 않는다', key }, 0);
W('pilot.json', { done: true, rev: REV, seed: SEED, count: { random: random.length, gold: gold.length, total: all.length }, note: '어느 장이 금 표본인지는 여기 적지 않는다(gold.json)', judge, blind }, 0);
console.log(random.length, gold.length, all.length, '판정', Object.values(judge).map((x) => x.length).join(' '), '가림', groups.map((x) => x.length).join(' '), '갈라 놓은 짝', [...conf.values()].reduce((a, x) => a + x.size, 0) / 2);
