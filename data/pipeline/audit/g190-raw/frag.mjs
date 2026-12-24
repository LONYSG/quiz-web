// 힌트 막힘 "정답 조각" 규칙 재기(G190 ①-4 · 규칙은 바꾸지 않는다 — 읽기만): node frag.mjs <live.json>
import fs from 'node:fs'; import { J, DIR } from '../recheck/lib.mjs'; import { checkHint } from '../../../../scripts/hint-check.mjs'; import { planCard } from '../recheck/load.mjs'; import { norm, canon } from '../recheck/lib.mjs';
const L = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).filter((x) => x.act), st = (s) => norm(s).replace(/[^0-9a-z가-힣]/g, ''), words = (a) => String(a).split(/[\s·\-]+/).map(st).filter(Boolean);
const df = new Map(); for (const c of L) for (const w of new Set([c.a, ...c.also].flatMap(words))) df.set(w, (df.get(w) ?? 0) + 1); // 그 낱말이 답에 든 켜진 카드 수
export const RULES = {
  '가 변형에서만 온 조각': (x, c) => !words(c.a).some((w) => w.includes(x.frag)),
  '나 답 낱말 전체 · 켜진 카드 5장 이상의 답에 듦': (x) => words(x.of).includes(x.frag) && (df.get(x.frag) ?? 0) >= 5,
  '다 낱말 앞머리의 절반 이하(우연)': (x) => !words(x.of).includes(x.frag) && words(x.of).some((w) => w.startsWith(x.frag) && x.frag.length * 2 <= w.length),
};
const hits = (c) => checkHint({ hint: c.h, answer: c.a, variants: c.also, question: c.q, explanation: c.e }).block, R = Object.entries(RULES), sets = [[0], [1], [2], [0, 1], [1, 2], [0, 1, 2]];
const bad = L.map((c) => ({ c, b: hits(c) })).filter((x) => x.b.length), part = bad.filter((x) => x.b.every((y) => y.kind === 'partial'));
console.log(`켜진 ${L.length} · 지금 규칙에 걸리는 장 ${bad.length}(통째로 든 것 ${bad.length - part.length} · 조각만 ${part.length})`);
const free = (x, s) => x.b.every((y) => y.kind === 'partial' && s.some((i) => R[i][1](y, x.c)));
for (const s of sets) console.log(' ', s.map((i) => R[i][0]).join(' + '), '→ 풀리는 장', part.filter((x) => free(x, s)).length);
if (process.argv[3] === 'show') for (const [i] of R.entries()) { console.log('\n##', R[i][0]); const f = part.filter((x) => free(x, [i])); for (let k = 0; k < f.length; k += Math.max(1, Math.floor(f.length / 25))) console.log(`#${f[k].c.id} [${f[k].c.a}] ${f[k].b.map((y) => `${y.frag}←${y.of}`).join(' · ')} | ${f[k].c.h.slice(0, 90)}`); }
// 004~007 에서 막힌 자리
const out = []; for (const b of ['004', '005', '006', '007']) { const base = new Map(JSON.parse(fs.readFileSync(`${DIR}/${b === '007' ? 'base-1224' : 'base'}.json`, 'utf8')).cards.map((c) => [c.id, c])), P = J(`load/batch-${b}-plan-quizweb.json`), g = (f) => new Map(J(`batch-${b}/${f}`).cards.map((c) => [c.id, c])), F = g('final.json'), Z = g('closure.json'), K = g('closed.json');
  for (const t of [...P.cut, ...P.gated]) { if (!/힌트 막힘/.test(t.why)) continue; const B = base.get(t.id), S = planCard(B, K.get(t.id), F.get(t.id), Z.get(t.id)).set, c = { id: t.id, a: S.a, also: S.also, q: S.q, h: S.h, e: S.e }, old = new Set(hits({ ...B, h: B.hint, e: B.exp }).map((x) => x.frag)), h = hits(c).filter((x) => !old.has(x.frag)); out.push({ b, id: t.id, a: S.a, newHint: S.h !== B.hint, q: S.q, h: S.h, frags: [...new Set(h.map((x) => x.frag))], lostHint: /힌트 ←/.test(t.why), free: R.map(([n, f]) => h.every((x) => f(x, c))), any: h.every((x) => x.kind === 'partial' && R.some(([, f]) => f(x, c))), df: [...new Set(h.map((x) => `${x.frag} ${df.get(x.frag) ?? 0}`))] }); } }
fs.writeFileSync(new URL('frag.json', import.meta.url), JSON.stringify(out, null, 1)); console.log(`\n004~007 막힌 장 ${out.length} · 새 힌트가 안 실린 장 ${out.filter((x) => x.lostHint).length}`); for (const x of out) console.log(`${x.b} #${x.id} [${x.a}] ${x.df.join(',')} | ${x.free.map((v) => (v ? 'O' : '-')).join('')} ${x.any ? '풀림' : '막힘'} ${x.lostHint ? '힌트' : '답'}`);
