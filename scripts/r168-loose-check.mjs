// ★★★ R168 — 너그러운 판정(shared answerLoose) 재기: 규칙마다 ① 새로 맞게 되는 실 오답 ② 다른 문항의 정답과 같은 꼴이 되는 쌍
//   node scripts/r168-loose-check.mjs <q.json> [wrong.json]
//   q.json = [{ id, d(대표 정답), t(질문), cat, act, a: [인정 답] }] · wrong.json = [{ q, w, c, accs }] (실 DB 를 읽기만 해서 뽑은 것 — 저장소에 넣지 않는다)
//   충돌 = 활성 문항 A 의 새 꼴이 활성 문항 B(대표 정답 · 인정 답이 하나도 안 겹치는 = 다른 대상)의 정답(정규화 · 표준형 · 새 꼴)과 같음
import fs from 'node:fs';
import { LOOSE_ENABLED, flexAnswerSet, flexMatch, looseAnswerSet, normalizeAnswer } from '../shared/dist/index.js';
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const qs = J(process.argv[2]).map((q) => {
  const norms = new Set(q.a.map(normalizeAnswer));
  return { ...q, norms, flex: flexAnswerSet(q.a, norms) };
});
const byId = new Map(qs.map((q) => [q.id, q]));
const act = qs.filter((q) => q.act);
const wrong = process.argv[3] ? J(process.argv[3]) : [];
let bad = 0;
for (const rules of [...LOOSE_ENABLED.map((r) => [r]), LOOSE_ENABLED]) {
  let forms = 0;
  let cards = 0;
  const key = new Map();
  const put = (k, q) => (key.get(k) ?? key.set(k, new Set()).get(k)).add(q);
  for (const q of act) {
    q.loose = looseAnswerSet(q.a, q.norms, q.flex, rules);
    forms += q.loose.size;
    if (q.loose.size) cards += 1;
    for (const k of new Set([...q.norms, ...q.flex, ...q.loose])) put(k, q);
  }
  const pairs = [];
  for (const q of act)
    for (const k of q.loose)
      for (const o of key.get(k)) {
        if (o === q || [...o.norms, ...o.flex].some((x) => q.norms.has(x) || q.flex.has(x))) continue;
        pairs.push({ k, a: `${q.id} ${q.d}`, b: `${o.id} ${o.d}`, same: q.cat === o.cat });
      }
  const hit = wrong.filter((w) => {
    const q = byId.get(w.q);
    return q && !flexMatch(w.w, q.norms, q.flex) && flexMatch(w.w, q.norms, new Set([...q.flex, ...looseAnswerSet(q.a, q.norms, q.flex, rules)]));
  });
  console.log(`\n[${rules.join('+')}] 카드 ${cards} · 새 꼴 ${forms} · 새로 맞는 실 오답 ${hit.length}가지 ${hit.reduce((s, h) => s + h.c, 0)}번: ${hit.map((h) => `${h.w}(${byId.get(h.q).d})`).join(' · ')}`);
  console.log(`  충돌 ${pairs.length}(같은 소분류 ${pairs.filter((p) => p.same).length})`);
  for (const p of pairs.slice(0, 60)) console.log(`   ${p.same ? '★' : ' '} ${p.k}: ${p.a} ↔ ${p.b}`);
  if (rules.length > 1) bad = pairs.length;
  if (process.env.SAMPLE && rules.length === 1) console.log('  보기', act.filter((q) => q.loose.size).sort(() => Math.random() - 0.5).slice(0, 25).map((q) => `${q.d}→${[...q.loose].slice(0, 4).join('/')}`).join(' | '));
}
process.exit(bad ? 1 : 0);
