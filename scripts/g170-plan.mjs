// G170 — 싣기 계획(DB 안 봄 · tmp/g170/real.json) → audit/g170-plan.json · 마지막 게이트(겹침 · 힌트 · 질문 드러남 · 질문 꼴)
import { readFileSync, writeFileSync } from 'node:fs';
import { normalizeAnswer } from '../shared/dist/index.js';
import { flexCanon } from '../shared/dist/answerFlex.js';
import { checkAnswerSet } from '../pipeline/lib/answer-rules.mjs';
import { blankCheck, lengthCheck } from '../pipeline/lib/question-checks.mjs';
import { checkHint } from './hint-check.mjs';
import { formHit } from './form-scan.mjs';
import { FIX, GPT } from './g170-fixes.mjs';
const RJ = (f) => JSON.parse(readFileSync(f, 'utf8'));
const act = RJ('tmp/g170/real.json').filter((r) => r.act), by = new Map(act.map((r) => [r.id, r])), gpt = new Map(RJ('data/pipeline/audit/g170-gpt.json').cards.map((c) => [c.id, c]));
const items = new Map(), get = (id) => { const r = by.get(id); if (!r) throw new Error('없음 ' + id); if (!items.has(id)) items.set(id, { id, ref: r.ref, answer: r.a, rm: [], add: [], text: {} }); return items.get(id); };
for (const f of FIX) { const x = get(f.id), r = by.get(f.id); x.flaw = true; x.src = f.src; x.rm.push(...(f.rm ?? []));
  if (f.main) x.main = f.main; for (const v of f.add ?? []) x.add.push({ v, kind: 2, src: f.src, flaw: true });
  for (const [k, c] of [['q', 'question_text'], ['h', 'general_hint'], ['e', 'explanation']]) if (f[k]) x.text[c] = [r[k], r[k].replace(f[k][0], f[k][1])]; }
for (const id of GPT) { const x = get(id), r = by.get(id), g = gpt.get(id); x.flaw = true; x.src = g.why; x.grade = g.grade;
  for (const [k, c, n] of [['q', 'question_text', 'question'], ['h', 'general_hint', 'hint'], ['e', 'explanation', 'explanation']]) if (g[n] && g[n] !== r[k]) x.text[c] = [r[k], g[n]];
  for (const v of g.add ?? []) x.add.push({ v, kind: 2, src: g.src, flaw: true }); }
for (const p of RJ('tmp/g170/pick.json').out) get(p.id).add.push({ v: p.v, kind: p.kind, src: p.src ?? null, ev: p.ev, srcBy: p.srcBy });
const cut = [], own = new Map(), put = (t, id) => { for (const k of new Set([normalizeAnswer(t), flexCanon(t)])) if (k) (own.get(k) ?? own.set(k, new Set()).get(k)).add(id); };
for (const r of act) { const x = items.get(r.id); for (const v of r.v) if (!x?.rm.includes(v.t)) put(v.t, r.id); if (x?.main) put(x.main, r.id); }
let warn = 0;
for (const x of items.values()) {
  const r = by.get(x.id), q = x.text.question_text?.[1] ?? r.q, h = x.text.general_hint?.[1] ?? r.h, e = x.text.explanation?.[1] ?? r.e, main = x.main ?? r.a, keep = r.v.map((v) => v.t).filter((t) => !x.rm.includes(t) && t !== main);
  const H = (vs) => checkHint({ hint: h, answer: main, variants: vs, question: q, explanation: e }).block, b0 = H(keep).length, seen = new Set([main, ...keep].map(normalizeAnswer));
  const A0 = checkAnswerSet(q, main, keep, normalizeAnswer, { originalTitles: keep }), bad0 = new Set([...A0.blocked, ...A0.dropped].map((b) => b.answer));
  if (x.flaw && (Object.keys(x.text).length || x.main)) { const f = [b0 && '힌트 ' + JSON.stringify(H(keep)), bad0.size && '정답 ' + [...bad0], x.text.question_text && [!blankCheck(q, main).ok && '빈칸', !lengthCheck(q).ok && '길이', formHit(q)].filter(Boolean).join()].filter(Boolean); if (f.length) { warn++; console.log('★ 고친 장', x.id, main, f.join(' / ')); } }
  const add = x.add; x.add = []; const G = checkAnswerSet(q, main, [...keep, ...add.map((a) => a.v)], normalizeAnswer, { originalTitles: [...keep, ...add.map((a) => a.v)] }) /* 영문은 한 번 읽기에서 상표 · 작품 · 약어만 남긴 목록 */, gb = new Map([...G.blocked, ...G.dropped].map((b) => [b.answer, b.why]));
  for (const a of add) { const n = normalizeAnswer(a.v), no = (why) => cut.push({ id: x.id, answer: main, ...a, why });
    if (seen.has(n)) { no('이미 있음'); continue; }
    if (gb.has(a.v)) { no('싣기 게이트: ' + gb.get(a.v)); continue; }
    if ([n, flexCanon(a.v)].some((k) => [...(own.get(k) ?? [])].some((i) => i !== x.id))) { no('다른 문항 답과 겹침'); continue; }
    if (H([...keep, a.v]).length > b0) { no('힌트에 글자'); continue; }
    seen.add(n); x.add.push(a); }
}
const out = [...items.values()].filter((x) => x.add.length || x.rm.length || x.main || Object.keys(x.text).length);
writeFileSync('data/pipeline/audit/g170-plan.json', JSON.stringify({ round: 'G170', items: out, cut }, null, 0).replace(/\},\{"id"/g, '},\n{"id"') + '\n');
const cnt = (a, f) => Object.entries(a.reduce((s, x) => (s[f(x)] = (s[f(x)] ?? 0) + 1, s), {})).map((e) => e.join(' ')).join(' · '), adds = out.flatMap((x) => x.add);
console.log('장', out.length, '더함', adds.length, cnt(adds, (a) => 'k' + a.kind), '| 뺌', out.reduce((s, x) => s + x.rm.length, 0), '· 대표 바꿈', out.filter((x) => x.main).length, '· 글 고침', out.filter((x) => Object.keys(x.text).length).length, '| 막힌 줄', cut.length, cnt(cut, (c) => c.why.slice(0, 22)), '| 걸린 고친 장', warn);
