// 제보 묶음 batch-k01 만들기(V177) — 카이지 제보 카드 가운데 001~008 에 실전 장으로 들지 않은 것 + 금 5(010 몫) + 바꾼 사실 4(seeded-010)
//   RECHECK_BASE=1224 node k01.mjs   (tmp/kaiji-1224-where.json · tmp/recheck/k01-report.json 필요)
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, DIR, REV4, J, W, rng, shuffle, canon, judge } from './lib.mjs';
const rd = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const base = J('base.json').cards, by = new Map(base.map((c) => [c.id, c])), flags = new Map(J('flags.json').cards.map((c) => [c.id, c]));
const rep = rd('tmp/recheck/k01-report.json'), ids0 = [...new Set(rd('tmp/kaiji-where.json').rows.map((r) => r[1]))];
const used = new Set(); for (let i = 1; i <= 8; i++) { const n = String(i).padStart(3, '0'); for (const id of Object.values(J(`r4/batch-${n}.json`).judge).flat()) used.add(id); }
const picks = ids0.filter((i) => !used.has(i)), gold = J('r4/gold-plan.json').gold['010'], sdF = J('r4/seeded-010.json'), seeds = sdF.cards.map((c) => c.id), sd = new Map(sdF.cards.map((c) => [c.id, c]));
const all0 = [...picks, ...gold, ...seeds]; if (new Set(all0).size !== all0.length) throw new Error('겹침');
W('r4/seeded-k01.json', { ...sdF, note: 'seeded-010 를 제보 묶음에도 쓴다(싣지 않는다)' });
const text = (id) => { const c = by.get(id), z = sd.get(id)?.changed; return z ? { q: z.question, hint: z.hint, exp: z.explain } : c; };
const rnd = rng(1877), sorted = [...all0].sort((a, b) => by.get(a).path.localeCompare(by.get(b).path, 'ko')), N = 3, jd = {};
for (let i = 0; i < N; i++) jd[`j-k01-0${i + 1}`] = shuffle(sorted.filter((_, k) => Math.floor((k * N) / sorted.length) === i), rnd);
const all = Object.values(jd).flat(), S = new Set(all), ment = rd('tmp/recheck/mentions-1224.json'), conf = new Map(all.map((i) => [i, new Set()])), tie = (a, b) => { if (a !== b && S.has(a) && S.has(b)) { conf.get(a).add(b); conf.get(b).add(a); } };
for (const i of all) { for (const o of ment[i] ?? []) tie(i, o); for (const d of flags.get(i).dup ?? []) tie(i, d.id); }
const G = 2, cap = Math.ceil(all.length / G), groups = Array.from({ length: G }, () => []); for (const i of shuffle(all, rnd).sort((a, b) => conf.get(b).size - conf.get(a).size)) { const g = groups.filter((x) => x.length < cap && !x.some((y) => conf.get(i).has(y))).sort((a, b) => a.length - b.length)[0]; if (!g) throw new Error('가림 묶음을 못 가름 ' + i); g.push(i); }
const key = {}, code = () => { let t; do t = Array.from({ length: 4 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(rnd() * 31)]).join(''); while (key[t]); return t; }, blind = {};
groups.forEach((g, n) => { const b = 'b-0' + (n + 1), l = shuffle(g, rnd).map((id) => { const t = code(); key[t] = id; return { t, id }; }); blind[b] = l.map((x) => x.id); W(`batch-k01/${b}-1.json`, { batch: b, step: 1, cards: l.map(({ t, id }) => ({ t, question: text(id).q })) }); W(`batch-k01/${b}-2.json`, { batch: b, step: 2, cards: l.map(({ t, id }) => ({ t, question: text(id).q, hint: text(id).hint })) }); });
const wr = rd('tmp/recheck/g184-wrong.json'), real = new Map(), put = (id, t, from, n, p) => { if (!S.has(id)) return; const c = by.get(id), x = String(t).normalize('NFC').trim(); if (!/[가-힣A-Za-z]/.test(x) || /[ㄱ-ㅎㅏ-ㅣ]/.test(x) || [...x].length < 2 || [...x].length > 40 || judge([c.a, ...c.also])(x)) return; if (!real.has(id)) real.set(id, new Map()); const m = real.get(id), o = m.get(canon(x)); if (o) { o.n = (o.n ?? 0) + (n ?? 0); if (from === 'report') o.from = 'report'; } else m.set(canon(x), { t: x, from, n, p }); };
for (const x of wr.near ?? []) put(x.id, x.t, 'room', x.n, x.p); for (const x of wr.solo ?? []) put(x.id, x.t, 'solo', x.n, x.p);
for (const [id, l] of Object.entries(rep)) for (const t of l) put(Number(id), t, 'report', undefined, 1);
const cards = all.map((id) => { const f = flags.get(id), r = [...(real.get(id)?.values() ?? [])]; return { id, machine: (f.also ?? []).filter((x) => !x.inQuestion || x.rule === 'A1'), real: [...r.filter((x) => x.from === 'report'), ...r.filter((x) => x.from !== 'report').slice(0, 8)], dup: f.dup ?? [] }; });
W('r4/batch-k01.json', { done: true, rev: REV4, seed: 1877, base: 'base-1224.json', count: { total: all.length }, note: '제보 묶음(V177) · real.from=report 는 카이지 제보의 답', judge: jd, blind, cards }, 0);
W('r4/batch-k01-key.json', { note: '가림 · 판정 · 확인 줄 · 가름에게 주지 않는다', key, gold, seeded: seeds, random: picks }, 0);
console.log('제보 장', picks.length, '전체', all.length, '판정', Object.values(jd).map((x) => x.length), '가림', groups.map((g) => g.length), '제보 후보', cards.reduce((a, c) => a + c.real.filter((x) => x.from === 'report').length, 0));
const miss = picks.filter((i) => !rep[i]); if (miss.length) console.log('제보 답 없는 장', miss.join(' '));
