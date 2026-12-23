// G188 — 한 장의 새 모습(S)을 실제 판정 코드 · 싣기 검사(recheck/load.mjs gate)로 본다
import fs from 'node:fs';
import { canon, judge } from '../recheck/lib.mjs';
import { gate, seenAnswers } from '../recheck/load.mjs';
export const J = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
export function ctxOf(rows, skipIds = new Set()) { const owner = new Map(), ans = new Map(); for (const r of rows) { if (skipIds.has(r.id)) continue; const l = [r.a, ...r.also]; ans.set(r.id, l); for (const t of l) { const k = canon(t); if (!k) continue; if (!owner.has(k)) owner.set(k, new Set()); owner.get(k).add(r.id); } } return { owner, ans }; }
/** r = 지금 장 · S = { q,h,e,a,also,g } → 걸림 목록 */
export function check(r, S, c) {
  const b = { a: r.a, also: r.also, q: r.q, hint: r.hint, exp: r.exp, path: r.path, grade: r.grade, protected: [] }, bf = new Set([r.a, ...r.also].map(canon)), af = new Set([S.a, ...S.also].map(canon));
  const p = { bad: [], set: { ...S, path: r.path }, added: [S.a, ...S.also].filter((t) => !bf.has(canon(t))), removed: [r.a, ...r.also].filter((t) => !af.has(canon(t))) };
  const e = gate(b, p, { id: r.id, owner: c.owner, answersOf: (id) => c.ans.get(id) ?? [], catOf: () => 1 }), ok = judge([S.a, ...S.also]);
  for (const t of [S.a, ...S.also]) if (!ok(t)) e.push(`"${t}" 를 판정 코드가 안 받음`);
  // 대표가 바뀐 장은 원래 있던 노출도 다시 본다(gate 는 새 노출만 본다)
  if (S.a !== r.a) { for (const [k, n] of [['q', '질문'], ['h', '힌트']]) for (const t of seenAnswers(S[k], [S.a, ...S.also])) e.push(`${n}에 답 "${t}"(전부터일 수 있음)`); for (const w of S.a.split(/\s+/).filter((w) => w.replace(/[^가-힣A-Za-z0-9]/g, '').length >= 2)) for (const [k, n] of [['q', '질문'], ['h', '힌트']]) if (S[k].includes(w)) e.push(`${n}에 새 대표의 낱말 "${w}"`); const o = [...(c.owner.get(canon(S.a)) ?? [])].filter((i) => i !== r.id); if (o.length) e.push(`대표가 다른 카드의 답 ${o.map((i) => '#' + i).join(' ')}`); }
  return [...new Set(e)];
}
