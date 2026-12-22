// G170 ① — V157 인정 답 후보 거르기(DB 안 봄 · tmp/g170/real.json 을 씀) → tmp/g170/cand.json(한 번 읽기에 갈 줄) · gate.json(뺀 줄과 까닭)
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { normalizeAnswer } from '../shared/dist/index.js';
import { flexAnswerSet, flexCanon, flexMatch } from '../shared/dist/answerFlex.js';
import { looseAnswerSet } from '../shared/dist/answerLoose.js';
import { checkHint } from './hint-check.mjs';
const RJ = (f) => JSON.parse(readFileSync(f, 'utf8'));
const V = RJ('data/pipeline/audit/v157-also.json').cards, act = RJ('tmp/g170/real.json').filter((r) => r.act), by = new Map(act.map((r) => [r.id, r]));
const batch = new Map(); for (const f of readdirSync('data/pipeline/audit/v157-also')) { const m = /^b-(\d+)\.json$/.exec(f); if (m) for (const c of RJ('data/pipeline/audit/v157-also/' + f).cards) batch.set(c.id, m[1]); }
const G169 = new Set(RJ('data/pipeline/audit/g169-usage.json').items.flatMap((x) => (x.cut ?? []).map((y) => x.id + '|' + normalizeAnswer(y.t))));
const LOOSE = new Set(['001', '002', '003', '005', '008']);
const own = new Map(); // 글자 → 그 답을 받는 문항들
const add = (k, id) => { if (!k) return; if (!own.has(k)) own.set(k, new Set()); own.get(k).add(id); };
for (const r of act) for (const a of r.v ?? []) { add(a.n, r.id); add(flexCanon(a.t), r.id); }
const cand = [], gate = [];
for (const c of V) {
  const r = by.get(c.id);
  const mk = r && (() => { const n = new Set(r.v.map((x) => x.n)), f = flexAnswerSet(r.v.map((x) => x.t), n); return { n, f, l: looseAnswerSet(r.v.map((x) => x.t), n, f) }; })();
  const seen = new Set();
  for (const a of c.adds) {
    const x = { id: c.id, answer: c.answer, b: batch.get(c.id), cat: c.cat, ...a }, drop = (why) => gate.push({ ...x, why });
    if (!a.sure) { drop('확실치 않음'); continue; }
    if (!r) { drop('쉬는 문항'); continue; }
    if (r.a !== c.answer) { drop('정답이 바뀜'); continue; }
    if (a.kind !== 3 && !a.src) { drop('출처 없음'); continue; }
    if (a.clash) { drop('겹침 표시'); continue; } if (a.hintClash) { drop('힌트 표시'); continue; } if (a.inQuestion) { drop('질문 표시'); continue; }
    if (G169.has(c.id + '|' + normalizeAnswer(a.v))) { drop('G169 가 뺀 말'); continue; }
    const n = normalizeAnswer(a.v), k = flexCanon(a.v);
    if (seen.has(k)) { drop('같은 줄 둘'); continue; }
    if (mk.n.has(n) || flexMatch(a.v, mk.n, mk.f)) { drop('이미 맞음'); continue; }
    if (flexMatch(a.v, new Set(), mk.l)) { drop('느슨한 판정이 받음'); continue; }
    const o = [...new Set([...(own.get(n) ?? []), ...(own.get(k) ?? [])])].filter((i) => i !== c.id);
    if (o.length) { drop('다른 문항 답과 겹침'); continue; }
    if (k.length >= 2 && flexCanon(r.q).includes(k)) { drop('질문에 나옴'); continue; }
    const h0 = checkHint({ hint: r.h, answer: r.a, variants: r.v.map((y) => y.t), question: r.q }).block.length;
    if (checkHint({ hint: r.h, answer: r.a, variants: [...r.v.map((y) => y.t), a.v], question: r.q }).block.length > h0) { drop('힌트에 글자'); continue; }
    seen.add(k); cand.push({ ...x, early: LOOSE.has(x.b) });
  }
}
// 새 줄끼리 — 다른 정답의 카드 둘이 같은 말을 새로 받게 되면 둘 다 뺀다
const nw = new Map(); for (const x of cand) { const k = flexCanon(x.v); (nw.get(k) ?? nw.set(k, []).get(k)).push(x); }
const out = cand.filter((x) => { const g = nw.get(flexCanon(x.v)); if (new Set(g.map((y) => normalizeAnswer(y.answer))).size > 1) { gate.push({ ...x, why: '새 줄끼리 겹침' }); return false; } return true; });
writeFileSync('tmp/g170/cand.json', JSON.stringify(out)); writeFileSync('tmp/g170/gate.json', JSON.stringify(gate));
const cnt = (a, f) => Object.entries(a.reduce((s, x) => (s[f(x)] = (s[f(x)] ?? 0) + 1, s), {})).map((e) => e.join(' ')).join(' · ');
console.log('남음', out.length, '장', new Set(out.map((x) => x.id)).size, '|', cnt(out, (x) => 'k' + x.kind + (x.srcBy ? '/' + x.srcBy : x.src ? '/src' : '')));
console.log('뺌', gate.length, cnt(gate, (x) => x.why)); console.log('출처 없음', cnt(gate.filter((x) => x.why === '출처 없음'), (x) => 'k' + x.kind));
console.log('src 갈래', cnt(out.filter((x) => x.src && x.kind !== 3), (x) => { try { return new URL(x.src).host; } catch { return '꼴 이상'; } }));
