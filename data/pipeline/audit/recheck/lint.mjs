// 받은 결과를 바로 꼴 검사(G185 · docs/33 §8 "작업을 받을 때 바로 검사 · 걸린 것만 다시") — 하위 에이전트가 저장한 뒤 스스로 돌려도 된다(꼴만 말하고 답은 말하지 않는다)
//   node lint.mjs batch-002 j-002-01-A fact-03 also-01 arb-02 counter-01 …   걸린 자리만 줄로 · 하나라도 있으면 끝 코드 1
import fs from 'node:fs';
import path from 'node:path';
import { DIR, J, canon } from './lib.mjs';
import { problems, evidence, pagesOf, cardsForCheck, withSeeds, s, list } from './check.mjs';
import { factProblems, arbProblems, counterProblems } from './merge.mjs';
import { checkDecision } from './decide.mjs';
export function lintOne(name, inp, out, get, P) {
  const bad = [], M = new Map(list(out.cards).map((c) => [c.id, c])), kind = name.split('-')[0]; if (out.done !== true) bad.push('done 없음');
  if (list(out.cards).length !== inp.cards.length) bad.push(`받은 장 ${inp.cards.length} ↔ 적은 장 ${list(out.cards).length}`);
  for (const c of inp.cards) { const o = M.get(c.id), say = (x) => bad.push(`#${c.id} ${x}`); if (!o) { say('답 없음'); continue; } const card = get(c.id);
    if (kind === 'j') for (const p of problems(o, card, P)) say(p);
    else if (kind === 'fact') { const by = new Map(list(o.items).map((x) => [x.key, x])); for (const it of c.items) for (const p of factProblems(it, by.get(it.key), P)) say(`${it.key} ${p}`); }
    else if (kind === 'arb') { const by = new Map(list(o.items).map((x) => [x.n, x])); for (const q of c.asks) for (const p of arbProblems(q, by.get(q.n), card, P).p) say(`${q.n} ${q.k}${q.t ? ` "${q.t}"` : ''} ${p}`); }
    else if (kind === 'counter') for (const p of counterProblems(o, P)) say(p);
    else if (kind === 'also') { const by = new Set(list(o.items).map((x) => canon(x.t))); for (const i of c.items) if (!by.has(canon(i.t))) say(`"${i.t}" 답 없음`); if (!['tail', 'trans', 'form'].every((k) => Array.isArray(o.dig?.[k]) || s(o.dig?.[k]))) say('후보 발굴 세 길(dig) 없음');
      for (const x of list(o.items)) { const src = c.items.find((i) => canon(i.t) === canon(x.t)); if (!src && !['found', 'dig'].includes(x.src)) { say(`"${x.t}" 어디서 온 후보인지(src) 없음`); continue; } for (const p of checkDecision(x, card, P, { kind: src?.kind ?? 'candidate' }).p) say(p); } }
    else throw new Error('모르는 이름 ' + name); }
  return bad;
}
if (process.argv[1]?.endsWith('lint.mjs') && !process.argv[1].endsWith('handoff-lint.mjs')) {
  const [set, ...names] = process.argv.slice(2), dir = path.join(process.env.RECHECK_ROOT ?? DIR, set ?? ''), sf = path.join(DIR, `r4/seeded-${String(set).replace('batch-', '')}.json`), sd = new Map(fs.existsSync(sf) ? J(sf).cards.map((c) => [c.id, c]) : []), get = withSeeds(cardsForCheck(), sd), P = pagesOf(), rd = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); let n = 0;
  if (!names.length) throw new Error('node lint.mjs <묶음> <이름 …>');
  for (const name of names) { if (!fs.existsSync(path.join(dir, `out/${name}.json`))) { console.log(name, '아직 없음'); n++; continue; } const bad = lintOne(name, rd(`in/${name.replace(/-[AB]$/, '')}.json`), rd(`out/${name}.json`), get, P); n += bad.length; console.log(name, bad.length ? `걸림 ${bad.length}` : '통과'); for (const b of bad) console.log('  ' + b); }
  process.exit(n ? 1 : 0);
}
