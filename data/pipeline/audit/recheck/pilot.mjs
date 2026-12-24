// 시범 450장 뽑기 · 가림 묶음 · 판정 묶음 (씨앗 고정)
//   node pilot.mjs                         pilot.json · blind/ 만들기(gold.json · examples.json 이 있어야)
//   node pilot.mjs --judge j-01 <1차 답.json> <2차 답.json>   가림이 끝난 묶음의 13칸 입력(tmp/recheck/in/j-01.json) — 기계 표시 · 겹침 후보는 여기서 처음 나온다
//      가림 답 꼴: {"done":true,"items":[{"t":"k7f2","a":"답 또는 모름","link":"(2차만)"}]}  — 여러 묶음 파일을 쉼표로 이어도 된다
//   node pilot.mjs --set retest             재시험 100장(판 r3.1 · docs/33 6절 11) → retest.json · retest/rb-NN-1.json … (시범 파일은 건드리지 않는다)
//   node pilot.mjs --set retest --judge rj-01 <1차 답.json> <2차 답.json>   → tmp/recheck/in/rj-01.json
//   node pilot.mjs --set batch-001 [--judge j-001-01 <1차 답들> <2차 답들>]   판 r4 의 묶음(batch.mjs)
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, DIR, REV, REV31, J, W, rng, shuffle, canon } from './lib.mjs';
if (process.argv[2] === '--set' && /^batch-(\d+|k\d+)$/.test(process.argv[3] ?? '')) { await import('./batch.mjs'); process.exit(0); } // 판 r4 의 묶음
const SEED = 182, base = J('base.json').cards, by = new Map(base.map((c) => [c.id, c])), flags = new Map(J('flags.json').cards.map((c) => [c.id, c]));
const RT = process.argv[2] === '--set' && process.argv[3] === 'retest'; if (process.argv[2] === '--set' && !RT) throw new Error('--set retest 만 있음'); if (RT) process.argv.splice(2, 2);
if (process.argv[2] === '--judge') {
  const [, , , tag, f1, f2] = process.argv, P = J(RT ? 'retest.json' : 'pilot.json'), key = J(RT ? 'retest-key.json' : 'blind-key.json').key, ids = P.judge[tag]; if (!ids) throw new Error('묶음 이름? ' + Object.keys(P.judge));
  const read = (l) => { const m = new Map(); for (const f of l.split(',')) { const j = JSON.parse(fs.readFileSync(f, 'utf8')); if (j.done !== true) throw new Error('done 없음 ' + f); for (const x of j.items) m.set(key[x.t], x); } return m; };
  const A = read(f1), B = read(f2), miss = ids.filter((i) => !String(A.get(i)?.a ?? '').trim() || !String(B.get(i)?.a ?? '').trim()); if (miss.length) { console.error('가림 답이 빈 장', miss.join(' ')); process.exit(1); }
  const cards = ids.map((id) => { const c = by.get(id), f = flags.get(id); return { id, blind1: A.get(id).a, ...(RT && A.get(id).other ? { blind1Other: A.get(id).other } : {}), blind2: B.get(id).a, blindLink: B.get(id).link ?? '', path: c.path, grade: c.grade, worth: c.worth, question: c.q, answer: c.a, also: c.also, hint: c.hint, explain: c.exp, room: c.room, solo: c.solo, protected: c.protected?.map((p) => ({ field: p.field, text: p.text })), flags: Object.fromEntries(Object.entries(f.flags).filter(([k]) => !['protected', 'video'].includes(k))), machineAlso: (f.also ?? []).filter((x) => !x.inQuestion || x.rule === 'A1'), machineDup: (f.dup ?? []).map((d) => ({ ...d, q: by.get(d.id).q })) }; });
  const out = path.join(ROOT, 'tmp/recheck/in', tag + '.json'); W(out, { rev: RT ? REV31 : REV, batch: tag, cards }); console.log(out, cards.length); process.exit(0);
}
if (RT) { retest(); process.exit(0); }
function retest() {
  const G = J('gold-r3.1.json').cards, gid = new Set(G.map((c) => c.id)), pl = new Set(Object.values(J('pilot.json').judge).flat()), sd = new Set(J('pilot/seeded.json').cards.map((c) => c.id)), ex = new Set(J('examples.json').cards.map((c) => c.id)), rnd = rng(183);
  // 금 표본 60 — 고른 까닭별(정답표는 gold-r3.1.json 에만)
  const pick = { missed: [12251, 6271, 6490, 9533, 9015, 10576, 11453, 2020, 10872, 12538, 9688, 10820, 9696, 9646, 12965, 1195, 11993, 1477, 3744, 6489, 9062, 12661, 11867, 13392, 10307, 4431], wrongAccept: [12173, 10374], fact: [12878, 8355, 5467, 3775, 11319, 4862], decided: [4594, 119, 854, 13194, 13582, 9021, 6022, 1788], clean: [1166, 2519, 6912, 13243, 13268, 13342, 13359, 13830], harm: [322, 1125, 1428, 4502, 8766, 9102, 13211, 13213], other: [720, 12333] }, gold = Object.values(pick).flat();
  if (new Set(gold).size !== 60 || gold.some((i) => !gid.has(i) || ex.has(i))) throw new Error('금 60 이 아님 ' + new Set(gold).size);
  // 새 무작위 40 — 대분류 7 × 등급 5 에서 한 장씩 + 등급마다 하나 더(대분류를 돌려 가며) · 이모지 4장은 서로 다른 등급에서
  const rules = J('base.json').cards.filter((c) => /^(NG|핫 핸드|줄-톰슨 효과|폴리 베르제르|심전도|장미 전쟁|털공 정리|무게중심|솔라닌|국제고정력)$/.test(c.a)).map((c) => c.id), no = new Set([...gid, ...pl, ...sd, ...ex, ...rules]), used = new Set([...no].map((i) => canon(by.get(i).a))), top = ['한국', '인문·사회', '자연과학', '문화·예술', '기술·의학', '생활·상식', '스포츠·게임'], emo = (c) => /이모지가/.test(c.q), random = [];
  const cell = (c, g, e) => shuffle(base.filter((x) => x.path.split(' > ')[0] === c && x.grade === g && emo(x) === e && !no.has(x.id) && !used.has(canon(x.a))), rnd)[0], take = (x) => { if (!x) return false; random.push(x.id); used.add(canon(x.a)); no.add(x.id); return true; };
  const slots = [...top.flatMap((c) => [1, 2, 3, 4, 5].map((g) => [c, g])), ...[1, 2, 3, 4, 5].map((g, i) => [top[(i * 3) % 7], g])], es = []; for (const s of shuffle(slots.map((_, i) => i), rnd)) { const [c, g] = slots[s]; if (es.length < 4 && !es.some((i) => slots[i][1] === g || slots[i][0] === c) && cell(c, g, true)) es.push(s); }
  slots.forEach(([c, g], i) => { if (!take(cell(c, g, es.includes(i)))) throw new Error('빈 칸 ' + c + g); });
  const all = shuffle([...gold, ...random], rnd), judge = {}, blind = {}, key = {}; if (new Set(all).size !== 100) throw new Error('100장이 아님');
  // 판정 묶음 25장씩 — 금 · 새것이 고르게(15 + 10)
  const gs = all.filter((i) => gid.has(i)), rs = all.filter((i) => !gid.has(i)); for (let n = 0; n < 4; n++) judge['rj-0' + (n + 1)] = shuffle([...gs.filter((_, k) => k % 4 === n), ...rs.filter((_, k) => k % 4 === n)], rnd);
  // 가림 묶음 50장씩 — 서로의 정답을 말하는 짝은 가른다
  const ment = JSON.parse(fs.readFileSync(path.join(ROOT, 'tmp/recheck/mentions.json'), 'utf8')), S = new Set(all), conf = new Map(all.map((i) => [i, new Set()])), tie = (a, b) => { if (a !== b && S.has(a) && S.has(b)) { conf.get(a).add(b); conf.get(b).add(a); } }; for (const i of all) { for (const o of ment[i] ?? []) tie(i, o); for (const d of flags.get(i).dup ?? []) tie(i, d.id); }
  const groups = [[], []]; for (const i of [...all].sort((a, b) => conf.get(b).size - conf.get(a).size)) { const g = groups.filter((x) => x.length < 50 && !x.some((y) => conf.get(i).has(y))).sort((a, b) => a.length - b.length)[0]; if (!g) throw new Error('가림 묶음을 못 가름 ' + i); g.push(i); }
  const code = () => { let t; do t = Array.from({ length: 4 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(rnd() * 31)]).join(''); while (key[t]); return t; };
  groups.forEach((g, n) => { const b = 'rb-0' + (n + 1), l = shuffle(g, rnd).map((id) => { const t = code(); key[t] = id; return { t, id }; }); blind[b] = l.map((x) => x.id); W(`retest/${b}-1.json`, { batch: b, step: 1, cards: l.map(({ t, id }) => ({ t, question: by.get(id).q })) }); W(`retest/${b}-2.json`, { batch: b, step: 2, cards: l.map(({ t, id }) => ({ t, question: by.get(id).q, hint: by.get(id).hint })) }); });
  W('retest-key.json', { note: '가림 · 판정 하위 에이전트에게 주지 않는다', key, pick, random }, 0);
  W('retest.json', { done: true, rev: REV31, seed: 183, count: { gold: 60, random: 40, total: 100, emoji: all.filter((i) => emo(by.get(i))).length }, note: '어느 장이 금 표본인지는 여기 적지 않는다(retest-key.json · gold-r3.1.json 은 설계 · 채점만)', judge, blind }, 0);
  const cnt = (l, f) => l.reduce((a, i) => { const k = f(by.get(i)); a[k] = (a[k] ?? 0) + 1; return a; }, {}); console.log('금 60', Object.entries(pick).map(([k, v]) => k + ' ' + v.length).join(' · '), '\n새 40 등급', cnt(random, (c) => c.grade), '대분류', cnt(random, (c) => c.path.split(' > ')[0]), '이모지', random.filter((i) => emo(by.get(i))).join(' '), '\n판정', Object.values(judge).map((x) => x.length + '(금 ' + x.filter((i) => gid.has(i)).length + ')').join(' '), '가림', groups.map((x) => x.length).join(' '), '가른 짝', [...conf.values()].reduce((a, x) => a + x.size, 0) / 2, '받아야 할 새 답', G.filter((c) => S.has(c.id)).flatMap((c) => c.words.filter((w) => w.mustFind)).length);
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
