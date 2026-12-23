// 합치기(판 r4 · docs/33 7절) — 찾는 눈 둘을 합치고, 바꾸는 눈(사실 전담 · 확인 줄 · 반례 눈 · 가름 · 검수)의 일거리와 결과를 잇는다
//   node merge.mjs --set batch-001 <차례>
//     pair     두 판정(out/j-…-A · B.json) → merged.json + in/fact-NN · in/also-NN · in/counter-NN
//     arb      out/fact · also · counter → in/arb-NN(가름의 물음)
//     close    out/arb → closed.json(장마다 상태 · 고칠 칸 · 확정된 인정 답) + in/material-NN
//     review   handoff-NN.json + written-NN.json → in/review-NN-1(순서를 섞은 원문/새 글)
//     review2  out/review-NN-1 이 있으면 → in/review-NN-2(어느 쪽이 새 글인지 · 재료)
//     retry · retry-review · retry-review2 · final · after1 · after2 · after-score   되돌림 1회 → final.json → 고친 뒤 가림(retry.mjs)
//     report   묶음 보고 숫자(docs/33 7-7) · --gold 금 표본까지(설계 · 채점만)
//   node merge.mjs --set regress7 pair|arb|close|verify   지난 잘못 일곱(r4/regress7.json · 정답은 r4/regress7-key.json)
//   스스로 시험: node merge.test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { DIR, REV4, J, W, canon, rng, shuffle } from './lib.mjs';
import { normUrl } from './pages.mjs';
import { problems, flawed, sameFlaw, samePhrase, evidence, cardsForCheck, withSeeds, goldCards, scoreGold, pagesOf, EMOJI, decoding, s, list, tight } from './check.mjs';
import { checkDecision, accepts, clashOf, SOLID, isReading } from './decide.mjs';
import { retrySteps } from './retry.mjs';
const PARTS = ['question', 'hint', 'explain'], AT = { question: 'q', hint: 'hint', explain: 'exp' }, PART_OF = { q: 'question', rel: 'question', hint: 'hint', exp: 'explain' };
export const RISK = /\d|최초|처음|가장|유일|첫|제일|최고|최대|최다/;
const nn = (n) => String(n).padStart(2, '0'), chunk = (l, n) => { const o = []; for (let i = 0; i < l.length; i += n) o.push(l.slice(i, i + n)); return o; };
const restOf1 = (r, c) => r.sangsik.v === 'odd' || ['shift', 'drop'].includes(r.sangsik.target) || ['minor', 'phrase', 'coined'].includes(r.name.v) || (EMOJI.test(c.q) && ['c', 'd'].includes(r.sangsik.reach));

/** 한 칸(질문 · 힌트 · 해설)에 걸린 흠을 [열쇠, 구절, 까닭] 으로 */
export function partFlaws(r, part) {
  const o = [], add = (key, text, why) => o.push({ key, text: text ?? '', why: why ?? '' });
  if (part === 'hint') { if (r.hint.v !== 'narrow') add(r.hint.v, '', r.hint.why); }
  else if (r[part].v === 'fix') for (const f of r[part].flaws) add(f, '', [r[part].why, r[part].lacking && '모자란 단서: ' + r[part].lacking, r[part].leak].filter(Boolean).join(' / '));
  if (r.voice.v === 'fix') for (const x of r.voice.spots) if (x.at === part) add('voice', x.text, x.why);
  if (r.name.v === 'explain' && r.name.missing.includes(part)) add('의의', '', r.name.why);
  return o;
}
const sameKey = (x, y) => x.key === y.key && (x.key !== 'voice' || samePhrase(x.text, y.text));
/** 두 판정을 칸마다 → both(같은 흠) / one(한쪽만 · 둘 다 흠인데 다른 흠) / none */
export function levelOf(a, b, part) {
  const x = partFlaws(a, part), y = partFlaws(b, part); if (!x.length && !y.length) return { s: 'none', issues: [] };
  const both = x.some((i) => y.some((j) => sameKey(i, j))), issues = [...x.map((i) => ({ ...i, by: y.some((j) => sameKey(i, j)) ? 'AB' : 'A' })), ...y.filter((j) => !x.some((i) => sameKey(i, j))).map((j) => ({ ...j, by: 'B' }))];
  return { s: both ? 'both' : 'one', issues, ...(!both && x.length && y.length ? { differ: true } : {}) };
}
/** 한 장 합치기 — cand = { machine:[{t,rule}], real:[{t,from,n}] } · only = 이 칸만(지난 잘못 시험) */
export function mergeCard(id, a, b, card, cand = {}, only = null) {
  const on = (f) => !only || only.includes(f), m = { id, fields: {}, rewrite: [], arbiter: [], also: [], fact: [], wait: [] }, ask = (k, why, more = {}) => m.arbiter.push({ k, why, ...more });
  const lv = (f) => { const x = flawed(a, f), y = flawed(b, f); return x && y ? (sameFlaw(a, b, f) ? 'both' : 'one') : x || y ? 'one' : 'none'; };
  // 쉼
  const ra = restOf1(a, card), rb = restOf1(b, card), sg = (r) => ({ target: r.sangsik.target, v: r.sangsik.v, reach: r.sangsik.reach, payoff: r.sangsik.payoff, reachWhy: r.sangsik.reachWhy, why: r.sangsik.why ?? r.sangsik.reviewWhy ?? '', name: r.name.v });
  m.fields.sangsik = lv('sangsik'); m.fields.name = lv('name');
  if (on('sangsik')) { if (ra && rb) { m.fields.rest = 'both'; m.rest = true; m.restWhy = [sg(a), sg(b)]; return m; } m.fields.rest = ra || rb ? 'one' : 'none';
    if (ra || rb) ask('rest', '한쪽만 쉼 후보', { A: sg(a), B: sg(b) }); else if ([a, b].some((r) => r.sangsik.v === 'review')) ask('review', 'd × high/mid — 네 물음', { A: sg(a), B: sg(b) }); else if ([a, b].some((r) => r.sangsik.target === 'unsure' || r.name.v === 'unsure')) ask('rest', 'target 이나 이름이 unsure', { A: sg(a), B: sg(b) });
    const raise = [a, b].filter((r) => r.sangsik.v === 'raise').length; if (raise === 2) { m.rewrite.push({ part: 'question', s: 'both', issues: [{ key: '값', by: 'AB', text: '', why: a.sangsik.why ?? '알아서 쓸 값이 드러나지 않음' }] }); m.rewrite.push({ part: 'explain', s: 'both', issues: [{ key: '값', by: 'AB', text: '', why: '새로 얻는 것을 살린다' }] }); } else if (raise) ask('raise', '한쪽만 "값을 살려야 한다"', { A: sg(a), B: sg(b) }); }
  // 질문 · 힌트 · 해설(말투와 이름의 의의도 자리마다 여기로)
  for (const p of PARTS) { const x = levelOf(a, b, p); if (only) { x.issues = x.issues.filter((i) => only.includes(p) || (i.key === 'voice' && only.includes('voice:' + p))); if (!x.issues.length) x.s = 'none'; } m.fields[p] = x.s; if (x.s === 'none') continue;
    if (p === 'question' && x.s === 'one') ask('question', x.differ ? '둘 다 흠이라 했으나 다른 흠' : '한쪽만 흠', { issues: x.issues });
    else { const had = m.rewrite.find((r) => r.part === p); if (had) { had.issues.push(...x.issues); if (x.s === 'one' && had.s !== 'both') had.s = 'one'; } else m.rewrite.push({ part: p, s: x.s, ...(x.s === 'one' ? { oneSided: true } : {}), ...(x.differ ? { differ: true } : {}), issues: x.issues }); } }
  m.fields.voice = lv('voice');
  // 사실 · 답의 범위 · 대표 정답 · 겹침 → 둘이 같아도 가름이 문서로 확정
  m.fields.fact = lv('fact');
  if (on('fact')) { const it = (r, by) => r.fact.items.map((i) => ({ ...i, by })), all = [...it(a, 'A'), ...it(b, 'B')], used = new Set(); let k = 0; for (let i = all.length - 1; i >= 0; i--) if (all[i].v === 'na' || (all[i].v === 'unverified' && decoding(card, all[i].at))) all.splice(i, 1);
    all.forEach((x, i) => { if (used.has(i)) return; const g = [i, ...all.map((y, j) => (j > i && !used.has(j) && y.by !== x.by && y.at === x.at && samePhrase(x.text, y.text) ? j : -1)).filter((j) => j >= 0).slice(0, 1)]; g.forEach((j) => used.add(j)); const z = g.map((j) => all[j]), key = `${x.at}${++k}`, urls = [...new Set(z.filter((y) => y.url).map((y) => normUrl(y.url)))], ev = z.map((y) => ({ by: y.by, v: y.v, text: y.text, ...(y.url ? { url: y.url, quote: y.quote, loc: y.loc, gist: y.gist } : {}) }));
      if (z.some((y) => y.v === 'wrong')) ask('fact', z.length > 1 && z.every((y) => y.v === 'wrong') ? '둘 다 틀림' : '한쪽이 틀림', { at: x.at, key, ev });
      else if (z.every((y) => y.v === 'unverified')) m.fact.push({ key, at: x.at, text: x.text, kind: 'open', ev });
      else if (urls.length === 1 && x.at !== 'also' && RISK.test(z.map((y) => y.text).join(' '))) m.fact.push({ key, at: x.at, text: x.text, kind: 'second', seen: urls[0], ev }); }); }
  m.fields.unique = lv('unique'); if (on('unique') && m.fields.unique !== 'none') ask('unique', m.fields.unique === 'both' ? '둘 다 답의 범위가 어긋난다고 봄' : '한쪽만', { A: a.unique, B: b.unique });
  m.fields.spelling = lv('spelling'); if (on('spelling') && m.fields.spelling !== 'none') ask('spelling', m.fields.spelling === 'both' ? '둘 다 같은 표기를 권함' : '한쪽만', { A: a.spelling, B: b.spelling });
  // 가벼운 칸
  const g = [a.grade.v, b.grade.v], up = g.map((v) => v - card.grade); m.fields.grade = up.every((v) => !v) ? 'none' : g[0] === g[1] ? 'both' : 'one';
  if (on('grade')) { if (Math.abs(g[0] - g[1]) >= 2) ask('grade', '두 칸 이상 갈림', { now: card.grade, A: a.grade, B: b.grade }); else if (up[0] * up[1] > 0) m.grade = up[0] > 0 ? Math.min(...g) : Math.max(...g); }
  m.fields.cat = lv('cat'); if (on('cat') && m.fields.cat === 'both' && a.cat.v === 'move') m.cat = a.cat.to; else if (on('cat') && m.fields.cat !== 'none') ask('cat', '분류가 갈림', { A: a.cat, B: b.cat });
  m.fields.dup = lv('dup'); if (on('dup') && m.fields.dup !== 'none') ask('dup', m.fields.dup === 'both' ? '둘 다 겹친다고 봄 — 어느 장을 남기나' : '한쪽만 겹친다고 봄', { A: a.dup, B: b.dup });
  // 인정 답 — 합집합
  if (on('also')) { const u = new Map(), put = (t, by, more) => { const key = canon(t); if (!key) return; const o = u.get(key) ?? { t, by: [], why: [] }; if (!o.by.includes(by)) o.by.push(by); if (more.rule && !o.rule) o.rule = more.rule; if (more.why) o.why.push(`${by}: ${more.why}`); if (more.kind) o.kind = more.kind; if (more.n) o.n = (o.n ?? 0) + more.n; u.set(key, o); };
    for (const [r, by] of [[a, 'A'], [b, 'B']]) for (const x of r.also.items) if (x.v !== 'keep') put(x.t, by, { rule: x.rule, why: x.why, kind: x.v === 'doubt' ? 'doubt' : 'candidate' });
    for (const x of list(cand.real)) put(x.t, x.from, { n: x.n, kind: 'candidate' });
    m.already = []; for (const x of u.values()) if (x.kind === 'candidate' && accepts(x.t, card)) m.already.push(x.t); else m.also.push(x); }
    // 기계 조합은 후보가 아니다(첫 묶음: 158개 가운데 12개만 살았다) — 게임이 안 받는 것만 참고로 넘기고, 문서에서 그 이름을 본 눈이 스스로 올린다
    if (on('also')) { const have = new Set([...m.also.map((x) => canon(x.t)), ...m.already.map(canon)]), c0 = list(cand.machine).filter((x) => !have.has(canon(x.t))); m.combos = c0.filter((x) => !accepts(x.t, card)).map((x) => x.t); m.comboOk = c0.length - m.combos.length; }
  m.fields.also = m.also.length ? 'some' : 'none';
  m.same = !m.rewrite.length && !m.arbiter.length && m.grade === undefined && m.cat === undefined; // 둘 다 "그대로"(인정 답 후보는 빼고) — 반례 눈이 10%를 읽는다
  return m;
}
/** 사실 전담 · 반례 눈의 답을 본다 */
export function factProblems(it, x, P) {
  if (!x) return ['답 없음']; const p = [], ok = it.kind === 'second' ? ['ok', 'wrong', 'differ', 'single'] : ['ok', 'wrong', 'unverified'];
  if (!ok.includes(x.v)) return [`허용 밖 값 ${x.v}`]; if (['ok', 'wrong', 'differ'].includes(x.v)) { const e = evidence(x, P); if (e) p.push(e); if (it.kind === 'second' && normUrl(x.url ?? '') === it.seen) p.push('같은 문서로 다시 봄 — 다른 문서여야 한다'); } else if (!s(x.gist, 6)) p.push('무엇을 찾아봤는지(gist) 없음'); return p;
}
/** 반례 눈의 답 하나 */
export function counterProblems(x, P) {
  if (!x || !Array.isArray(x.found)) return ['답 없음']; const p = []; for (const y of x.found) { if (!['fact', 'unique'].includes(y.k) || !s(y.why, 8) || (y.k === 'fact' && !['q', 'rel', 'hint', 'exp'].includes(y.at))) p.push('꼴 틀림'); else { const e = evidence(y, P); if (e) p.push(e); } } return p;
}
const ARB = { question: ['fix', 'keep'], raise: ['fix', 'keep'], fact: ['wrong', 'ok', 'unverified'], unique: ['ok', 'rewrite', 'rename', 'rest'], spelling: ['keep', 'change'], rest: ['keep', 'rest'], review: ['keep', 'rest'], grade: [1, 2, 3, 4, 5], cat: ['ok', 'move'], dup: ['ok', 'restThis', 'restOther', 'rewrite'], also: ['add', 'reject', 'keep', 'remove'] };
/** 가름의 답 하나를 본다 → { v, p, demoted? } */
export function arbProblems(q, x, card, P) {
  if (!x) return { p: ['답 없음'] }; const p = []; if (!ARB[q.k].includes(x.v)) return { p: [`${q.k} 에 허용 밖 값 ${x.v}`] }; if (!s(x.why, 6)) p.push('까닭 없음');
  if (['question', 'raise'].includes(q.k) && x.v === 'fix') { const has = (t) => s(t) && tight(card.q).includes(tight(t)); if (!has(x.spot)) p.push('고칠 까닭이 되는 원문 구절(spot)이 질문에 없음 — 입증 못 하면 keep'); if (list(x.flaws).includes('Q9')) { const l = String(x.leak ?? '').split('→').map((y) => y.trim()); if (l.length !== 2 || !l[1] || l[0].split(/\s*\+\s*/).some((y) => !has(y))) p.push('Q9 인데 "복사할 조각 → 완성되는 답" 이 원문과 안 맞음'); } if (!s(x.lacking)) p.push('무엇을 보태나(lacking) 없음'); }
  if (q.k === 'fact' && x.v !== 'unverified') { const e = evidence(x, P); if (e) p.push(e); if (x.v === 'wrong' && !s(x.right)) p.push('맞는 사실(right) 없음'); }
  if (q.k === 'unique' && x.v === 'rename' && !s(x.to)) p.push('새 대표 정답(to) 없음'); if (q.k === 'unique' && x.v === 'rewrite' && !s(x.lacking)) p.push('범위를 좁힐 말(lacking) 없음');
  if (q.k === 'spelling' && x.v === 'change') { if (!s(x.to)) p.push('to 없음'); const e = evidence(x, P); if (e) p.push(e); } if (q.k === 'cat' && x.v === 'move' && !s(x.to)) p.push('to 없음'); if (q.k === 'dup' && x.v !== 'ok' && !list(x.ids).length) p.push('상대 번호 없음');
  if (q.k === 'also') { const doubt = q.kind === 'doubt'; if (doubt !== ['keep', 'remove'].includes(x.v)) return { p: [`${doubt ? '이미 든 답' : '새 후보'}인데 ${x.v}`] }; if (x.v === 'add' && q.line?.v === 'reject') { // 확인 줄의 거절을 뒤집을 때의 문
      if (!/^쓰임 미확인|clash|이미 받음/.test(q.line.why ?? '')) return { v: 'reject', demoted: '확인 줄이 범위 · 구실로 거절한 말', p }; if (!isReading({ ...q.line, ...x, t: q.t }, card) && !SOLID.test(x.url ?? '')) return { v: 'reject', demoted: '거절을 뒤집을 문서(사전 · 백과 · 신문 · 기관)가 아님', p }; }
    const d = checkDecision({ ...q.line, ...x, t: q.t }, card, P, { kind: doubt ? 'doubt' : 'candidate' }); if (d.demoted) return { v: 'reject', demoted: d.demoted, p }; return { v: x.v, p: [...p, ...d.p] }; }
  return { v: x.v, p };
}
/** 확인 줄의 결과 가운데 가름이 볼 것: 더하기 · 빼기 · 보류 전부 + 범위가 갈린 거절(물음 2 · 3 에 걸렸는데 두 판정자가 다 낸 것, 또는 확인 줄이 "갈림"이라 적은 것) */
export const needsArb = (d, src) => ['add', 'remove', 'hold'].includes(d.v) || (d.v === 'reject' && !d.demoted && (d.split === true || ([2, 3].includes(d.ask) && src?.by?.includes('A') && src.by.includes('B'))));
/** 다 모아 한 장을 닫는다 */
export function closeCard(m, card, ctx) {
  const o = { id: m.id, state: '', rewrite: [], values: {}, pending: [], finalAnswers: [], also: [], log: [] };
  if (m.rest) return { ...o, state: 'rest', by: '두 판정' };
  const rw = new Map(m.rewrite.map((r) => [r.part, structuredClone(r)])), add = (part, issue, must) => { const r = rw.get(part) ?? { part, s: 'arb', issues: [] }; r.issues.push(issue); r.s = r.s === 'one' ? 'arb' : r.s; delete r.oneSided; if (must) r.mustChange = true; rw.set(part, r); };
  let main = card.a, rest = null;
  for (const q of [...m.arbiter, ...list(ctx.extra)]) { const x = ctx.arb?.get(q.n); if (!x) { o.pending.push(`가름 ${q.k}`); continue; } const v = x.v; if (q.k === 'also') continue; o.log.push(`${q.k}:${v}`);
    if (q.k === 'question' && v === 'fix') add('question', { key: list(x.flaws).join('+') || 'voice', by: 'arb', text: x.spot, why: `${x.why} / 보탤 것: ${x.lacking}` });
    if (q.k === 'raise' && v === 'fix') { add('question', { key: '값', by: 'arb', text: x.spot, why: x.why }); add('explain', { key: '값', by: 'arb', text: '', why: x.why }); }
    if (q.k === 'fact') { if (v === 'wrong') { if (q.at === 'also') o.pending.push('인정 답의 쓰임이 틀림 — 확인 줄에서'); else add(PART_OF[q.at], { key: '사실', by: 'arb', text: q.ev?.[0]?.text ?? '', why: `맞는 사실: ${x.right}` }, true); } if (v === 'unverified') o.open = [...(o.open ?? []), { at: q.at, text: q.ev?.[0]?.text ?? '' }]; }
    if (q.k === 'unique') { if (v === 'rename') o.noOld = true; if (v === 'rewrite') add('question', { key: '범위', by: 'arb', text: '', why: x.lacking }, true); if (v === 'rename') main = x.to; if (v === 'rest') rest = x.why; }
    if (q.k === 'spelling' && v === 'change') main = x.to; if (['rest', 'review'].includes(q.k) && v === 'rest') rest = x.why; if (q.k === 'grade' && v !== card.grade) o.values.grade = v; if (q.k === 'cat' && v === 'move') o.values.cat = x.to;
    if (q.k === 'dup') { if (v === 'restThis') rest = `겹침 ${x.ids.join(' ')}`; if (v === 'restOther') o.values.restOther = x.ids; if (v === 'rewrite') add('question', { key: '겹침', by: 'arb', text: '', why: x.why }); } }
  if (rest) return { ...o, state: o.pending.length ? 'pending' : 'rest', by: '가름', why: rest };
  if (m.grade !== undefined && m.grade !== card.grade) o.values.grade = m.grade; if (m.cat) o.values.cat = m.cat;
  // 사실 전담
  for (const f of m.fact) { const x = ctx.fact?.get(f.key); if (!x) o.pending.push('사실 전담'); else if (x.v === 'unverified') o.open = [...(o.open ?? []), { at: f.at, text: f.text }]; }
  // 인정 답
  const adds = [], outs = []; if (!ctx.alsoDone) o.pending.push('인정 답 확인 줄');
  for (const d of list(ctx.also)) { let v = d.v; if (d.n) { const x = ctx.arb?.get(d.n); if (!x) { o.pending.push('가름 also'); continue; } v = x.v; } o.also.push({ t: d.t, by: d.by, v, line: d.v }); if (v === 'add') adds.push(d.t); if (v === 'remove') outs.push(canon(d.t)); }
  if (main !== card.a) { o.values.answer = main; if (!o.noOld) adds.push(card.a); } if (adds.length) o.values.addAlso = adds.filter((t) => canon(t) !== canon(main)); if (outs.length) o.values.removeAlso = card.also.filter((t) => outs.includes(canon(t)));
  o.finalAnswers = [...new Set([main, ...card.also.filter((t) => !outs.includes(canon(t)) && canon(t) !== canon(main)), ...list(o.values.addAlso)])];
  // 더한 답이 질문 · 힌트에 드러나면 그 칸도 고친다
  for (const t of list(o.values.addAlso)) if (canon(t).length >= 2) for (const [p, txt] of [['question', card.q], ['hint', card.hint]]) if (canon(txt).includes(canon(t))) add(p, { key: '답이 샘', by: 'machine', text: t, why: '새로 받는 답이 글에 그대로 보임' }, true);
  // 다시 쓸 칸의 못 본 사실은 새 글로 없어진다 — 남는 칸의 것만 미결
  const open = list(o.open).filter((x) => x.at === 'rel' || !rw.has(PART_OF[x.at])); if (open.length) o.pending.push('사실 확인 못 함'); o.open = open;
  o.rewrite = [...rw.values()]; o.pending = [...new Set(o.pending)];
  o.state = o.pending.length ? 'pending' : o.rewrite.length ? 'ready' : Object.keys(o.values).length ? 'values' : 'complete';
  return o;
}
// ───────────────────────── 묶음
function open(set) {
  const reg = set === 'regress7' || set === 'also-test', B = set === 'also-test' ? { cards: [], judge: {} } : J(reg ? 'r4/regress7.json' : `r4/${set}.json`), dir = path.join(process.env.RECHECK_ROOT ?? DIR, set), sf = path.join(DIR, `r4/seeded-${set.replace('batch-', '')}.json`), sd = new Map(!reg && fs.existsSync(sf) ? JSON.parse(fs.readFileSync(sf, 'utf8')).cards.map((c) => [c.id, c]) : []), get = withSeeds(cardsForCheck(), sd);
  const f = (n) => path.join(dir, n), read = (n) => JSON.parse(fs.readFileSync(f(n), 'utf8')), outs = (pre) => { const l = fs.existsSync(f('in')) ? fs.readdirSync(f('in')).filter((x) => new RegExp(`^${pre}-\\d+\\.json$`).test(x)) : []; return l.flatMap((n) => { if (!fs.existsSync(f('out/' + n))) throw new Error(`아직 없음: ${set}/out/${n}`); const j = read('out/' + n); if (j.done !== true) throw new Error('done 없음 ' + n); return j.cards; }); };
  const clear = (pre) => { if (fs.existsSync(f('in'))) for (const x of fs.readdirSync(f('in'))) if (new RegExp(`^${pre}-\\d+(-\\d)?\\.json$`).test(x)) fs.rmSync(f('in/' + x)); };
  const give = (pre, rows, n) => { clear(pre); chunk(rows, n).forEach((c, i) => W(f(`in/${pre}-${nn(i + 1)}.json`), { rev: REV4, batch: `${pre}-${nn(i + 1)}`, cards: c })); return Math.ceil(rows.length / n); };
  return { name: set, reg, B, dir, get, sd, f, read, outs, give, cand: new Map(list(B.cards).map((c) => [c.id, c])), P: pagesOf() };
}
const view = (c) => ({ question: c.q, answer: c.a, also: c.also, hint: c.hint, explain: c.exp, path: c.path, grade: c.grade });
const stop = (l, what) => { if (!l.length) return; console.log(`되돌릴 것 ${l.length}(${what}) — 그 자리만 다시 받는다`); for (const x of l.slice(0, 60)) console.log(' ', x); process.exit(1); };
const steps = {
  pair(S) {
    const bad = [], rows = [], tags = Object.keys(S.B.judge);
    for (const tag of tags) { const [A, B] = S.reg ? [S.B.A, S.B.B] : ['A', 'B'].map((k) => { const n = `out/${tag}-${k}.json`; if (!fs.existsSync(S.f(n))) throw new Error('아직 없음: ' + n); const j = S.read(n); if (j.done !== true) bad.push(n + ' done 없음'); return j.cards; });
      const ma = new Map(A.map((r) => [r.id, r])), mb = new Map(B.map((r) => [r.id, r]));
      for (const id of S.B.judge[tag]) { const c = S.get(id), a = ma.get(id), b = mb.get(id); if (!S.reg) for (const [k, r] of [['A', a], ['B', b]]) { const p = problems(r, c, S.P); if (p.length) bad.push(`${tag}-${k} #${id} ${p.join(' · ')}`); } if (bad.length) continue; const x = S.cand.get(id) ?? {}; rows.push({ ...mergeCard(id, a, b, c, x, S.reg ? x.only : null), blind: [a.blind1, a.blind2] }); } }
    stop(bad, '판정 — 안 읽음');
    // 반례 눈: 둘 다 그대로인 장의 10%
    const same = rows.filter((m) => m.same).map((m) => m.id), pick = new Set(S.reg ? [] : shuffle(same, rng(184)).slice(0, Math.ceil(same.length / 10))); for (const m of rows) if (pick.has(m.id)) m.counter = true;
    let n = 0; for (const m of rows) for (const q of m.arbiter) q.n = `g${++n}`;
    const live = rows.filter((m) => !m.rest), f = S.give('fact', live.filter((m) => m.fact.length).map((m) => ({ id: m.id, card: view(S.get(m.id)), items: m.fact })), 25), al = S.give('also', live.filter((m) => !S.reg || m.also.length).map((m) => ({ id: m.id, card: view(S.get(m.id)), items: m.also.map((x) => ({ t: x.t, kind: x.kind, rule: x.rule, ...(x.n ? { from: '방 · 혼자 하기에서 사람이 실제로 낸 답', n: x.n } : {}), why: x.why.map((w) => w.replace(/^[AB]: /, '')), ...(clashOf(x.t, S.get(m.id)).length && x.kind === 'candidate' ? { clash: clashOf(x.t, S.get(m.id)).slice(0, 4) } : {}) })), ...(m.combos?.length ? { combos: m.combos } : {}) })), 25), co = S.give('counter', live.filter((m) => m.counter).map((m) => ({ id: m.id, card: view(S.get(m.id)) })), 25);
    W(S.f('merged.json'), { done: true, rev: REV4, cards: rows }); const lv = {}; for (const m of rows) for (const [k, v] of Object.entries(m.fields)) ((lv[k] ??= {})[v] = (lv[k][v] ?? 0) + 1);
    console.table(lv); console.log(`장 ${rows.length} · 둘 다 쉼 ${rows.length - live.length} · 둘 다 그대로 ${same.length}(반례 눈 ${pick.size}) · 가름 물음 ${n} · 사실 전담 ${live.reduce((a, m) => a + m.fact.length, 0)}(미확인 ${live.reduce((a, m) => a + m.fact.filter((x) => x.kind === 'open').length, 0)}) · 인정 답 후보 ${live.reduce((a, m) => a + m.also.length, 0)}\n일거리: in/fact ${f} · in/also ${al} · in/counter ${co}`);
  },
  arb(S) {
    const M = S.read('merged.json').cards, bad = [], F = new Map(S.outs('fact').map((c) => [c.id, c])), A = new Map(S.outs('also').map((c) => [c.id, c])), C = new Map(S.outs('counter').map((c) => [c.id, c])); let n = 0; const rows = [], line = [];
    for (const m of M) { if (m.rest) continue; const card = S.get(m.id), extra = [], q = (k, why, more) => extra.push({ n: `x${++n}`, k, why, ...more });
      const fx = new Map(list(F.get(m.id)?.items).map((x) => [x.key, x])); for (const it of m.fact) { const x = fx.get(it.key), p = factProblems(it, x, S.P); if (p.length) bad.push(`fact #${m.id} ${it.key} ${p.join(' · ')}`); else if (['wrong', 'differ'].includes(x.v)) q('fact', x.v === 'differ' ? '다른 문서는 다르게 적음' : '사실 전담이 틀림으로 봄', { at: it.at, key: it.key, ev: [...it.ev, { by: 'fact', text: it.text, ...x }] }); }
      if (m.counter) { const x = C.get(m.id); const cp = counterProblems(x, S.P); for (const p of cp) bad.push(`counter #${m.id} ${p}`); if (!cp.length) for (const y of x.found) { if (y.k === 'fact') q('fact', '반례 눈', { at: y.at, key: 'c', ev: [{ by: 'counter', ...y, v: 'wrong', text: y.text ?? '' }] }); else q('unique', '반례 눈', { counter: y }); } }
      const ax = A.get(m.id), dec = []; if (!S.reg || m.also.length) { if (!ax) bad.push(`also #${m.id} 답 없음`); else { const by = new Map(list(ax.items).map((x) => [canon(x.t), x])); for (const c of m.also) if (!by.has(canon(c.t))) bad.push(`also #${m.id} "${c.t}" 답 없음`); if (!S.reg && !['tail', 'trans', 'form'].every((k) => Array.isArray(ax.dig?.[k]) || s(ax.dig?.[k]))) bad.push(`also #${m.id} 후보 발굴 세 길(dig) 없음`);
        for (const x of list(ax.items)) { const src = m.also.find((c) => canon(c.t) === canon(x.t)); if (!src && !['found', 'dig'].includes(x.src)) { bad.push(`also #${m.id} "${x.t}" 어디서 온 후보인지(src) 없음`); continue; } const r = checkDecision(x, card, S.P, { kind: src?.kind ?? 'candidate' }); if (r.p.length) bad.push(`also #${m.id} ${r.p.join(' · ')}`); const d = { ...x, v: r.v, ...(r.demoted ? { demoted: r.demoted } : {}), by: src?.by ?? [x.src] }; if (needsArb(d, src)) { d.n = `x${++n}`; extra.push({ n: d.n, k: 'also', kind: src?.kind ?? 'candidate', t: x.t, why: d.v === 'reject' ? '범위가 갈린 거절' : { add: '더하기', remove: '빼기', hold: '보류' }[d.v], from: d.by, judges: src?.why ?? [], line: d }); } dec.push(d); } } }
      line.push({ id: m.id, also: dec, extra }); const asks = [...m.arbiter, ...extra]; if (asks.length) rows.push({ id: m.id, card: view(card), blind: m.blind, asks }); }
    stop(bad, '사실 전담 · 확인 줄 · 반례 눈'); W(S.f('line.json'), { done: true, rev: REV4, cards: line }); const k = {}; for (const r of rows) for (const a of r.asks) k[a.k] = (k[a.k] ?? 0) + 1; const dem = line.flatMap((x) => x.also.filter((d) => d.demoted).map((d) => `#${x.id} "${d.t}" ${d.v} — ${d.demoted}`));
    console.log('가름 물음', k, `· 장 ${rows.length} · in/arb ${S.give('arb', rows, 25)}`); if (dem.length) console.log(`문에서 걸린 것 ${dem.length}\n ` + dem.join('\n '));
  },
  close(S) {
    const M = S.read('merged.json').cards, L = new Map(S.read('line.json').cards.map((c) => [c.id, c])), X = new Map(S.outs('arb').map((c) => [c.id, c])), F = new Map(S.outs('fact').map((c) => [c.id, c])), bad = [], rows = [];
    for (const m of M) { const card = S.get(m.id), l = L.get(m.id) ?? { also: [], extra: [] }, ans = new Map(list(X.get(m.id)?.items).map((x) => [x.n, x])); for (const q of m.rest ? [] : [...m.arbiter, ...l.extra]) { const x = ans.get(q.n), r = arbProblems(q, x, card, S.P); if (r.p.length) bad.push(`arb #${m.id} ${q.n} ${q.k}${q.t ? ` "${q.t}"` : ''} ${r.p.join(' · ')}`); if (r.demoted && x) ans.set(q.n, { ...x, v: 'reject', demoted: r.demoted }); }
      rows.push(closeCard(m, card, { arb: ans, fact: new Map(list(F.get(m.id)?.items).map((x) => [x.key, x])), also: l.also, extra: l.extra, alsoDone: L.has(m.id) })); }
    stop(bad, '가름'); W(S.f('closed.json'), { done: true, rev: REV4, cards: rows }); const c = {}; for (const r of rows) c[r.state] = (c[r.state] ?? 0) + 1; const mt = rows.filter((r) => r.state === 'ready' && !S.sd.has(r.id)); // 일부러 바꾼 카드는 다시 쓰지 않는다
    const mm = new Map(M.map((m) => [m.id, m])); const n = S.give('material', mt.map((r) => { const cd = S.get(r.id), m = mm.get(r.id); return { id: r.id, hash: cd.hash, card: view(cd), protected: cd.protected?.map((p) => ({ field: p.field, text: p.text })) ?? [], rewrite: r.rewrite, locked: PARTS.filter((p) => !r.rewrite.some((x) => x.part === p)), finalAnswers: r.finalAnswers, values: r.values, known: [...m.fact.map((f) => ({ at: f.at, text: f.text, ev: f.ev, line: list(F.get(r.id)?.items).find((x) => x.key === f.key) })), ...m.arbiter.filter((q) => q.k === 'fact').map((q) => ({ at: q.at, ev: q.ev, arb: list(X.get(r.id)?.items).find((x) => x.n === q.n) }))] }; }), 20);
    console.log(c, `· 다시 쓸 장 ${mt.length}(in/material ${n}) · 원문 유지를 엄하게 볼 칸(oneSided) ${mt.reduce((a, r) => a + r.rewrite.filter((x) => x.oneSided).length, 0)}`);
  },
  review(S) { const C = new Map(S.read('closed.json').cards.map((c) => [c.id, c])), key = {}, files = fs.readdirSync(S.dir).filter((x) => /^written-\d+\.json$/.test(x)); if (!files.length) throw new Error('written-NN.json 없음'); const rnd = rng(1840);
    for (const fn of files) { const j = S.read(fn), tag = fn.match(/\d+/)[0]; if (j.done !== true) throw new Error('done 없음 ' + fn); const rows = []; for (const w of j.cards) { if (w.status !== 'written') continue; const c = S.get(w.id), parts = {}; key[w.id] = {}; for (const r of C.get(w.id).rewrite) { const now = { question: c.q, hint: c.hint, explain: c.exp }[r.part], neu = w[r.part]; if (!s(neu)) throw new Error(`#${w.id} ${r.part} 새 글 없음`); const flip = rnd() < 0.5; key[w.id][r.part] = flip ? 'X' : 'Y'; parts[r.part] = flip ? { X: neu, Y: now } : { X: now, Y: neu }; } const locked = {}; for (const p of PARTS) if (!parts[p]) locked[p] = { question: c.q, hint: c.hint, explain: c.exp }[p]; rows.push({ id: w.id, answer: C.get(w.id).finalAnswers[0], locked, parts }); } W(S.f(`in/review-${tag}-1.json`), { rev: REV4, batch: `review-${tag}-1`, cards: rows }); console.log(`in/review-${tag}-1.json`, rows.length); }
    W(S.f('review-key.json'), { note: '검수자에게 1차가 끝나기 전에는 주지 않는다', key }); },
  review2(S) { const K = S.read('review-key.json').key, C = new Map(S.read('closed.json').cards.map((c) => [c.id, c]));
    for (const fn of fs.readdirSync(S.f('in')).filter((x) => /^review-\d+-1\.json$/.test(x))) { const tag = fn.match(/\d+/)[0], one = S.read(`out/${fn}`); if (one.done !== true) throw new Error('1차 done 없음 ' + fn); const src = S.read('in/' + fn).cards, o1 = new Map(one.cards.map((c) => [c.id, c])), bad = []; for (const c of src) for (const p of Object.keys(c.parts)) { const x = o1.get(c.id)?.parts?.[p]; if (!x || !['X', 'Y', 'same'].includes(x.better) || (x.better !== 'same' && !(['단서', '이해', '정확성'].includes(x.gain) && s(x.why, 6)))) bad.push(`review-${tag}-1 #${c.id} ${p} better · gain(단서/이해/정확성) · why`); } stop(bad, '검수 1차');
      const H = new Map(S.read(`handoff-${tag}.json`).cards.map((c) => [c.id, c])), Wn = new Map(S.read(`written-${tag}.json`).cards.map((c) => [c.id, c])); W(S.f(`in/review-${tag}-2.json`), { rev: REV4, batch: `review-${tag}-2`, cards: src.map((c) => ({ id: c.id, newIs: K[c.id], handoff: H.get(c.id), written: Wn.get(c.id), oneSided: C.get(c.id).rewrite.filter((r) => r.oneSided).map((r) => r.part), mustChange: C.get(c.id).rewrite.filter((r) => r.mustChange).map((r) => r.part) })) }); console.log(`in/review-${tag}-2.json`, src.length); } },
  report(S, gold) {
    const M = S.read('merged.json').cards, C = S.read('closed.json').cards, cm = new Map(C.map((c) => [c.id, c])), mm = new Map(M.map((m) => [m.id, m])), pc = (a, b) => (b ? `${a}/${b}(${Math.round((a / b) * 100)}%)` : '0/0'), G = new Set(goldCards().map((g) => g.id)), real = C.filter((c) => !S.sd.has(c.id));
    const st = {}; for (const c of real) st[c.state] = (st[c.state] ?? 0) + 1; console.log('장(바꾼 카드 빼고)', real.length, st); const w = {}; for (const c of C) for (const p of c.pending) w[p] = (w[p] ?? 0) + 1; console.log('미결의 까닭', w);
    // 다시 쓰기
    const R = fs.existsSync(S.f('review-key.json')) ? reviewOutcome(S) : null; if (R) { stop(R.bad, '검수 2차'); const n = R.rows.length, by = (v) => R.rows.filter((x) => x.v === v).length, one = R.rows.filter((x) => x.oneSided); console.log(`고친 칸 ${n}: 통과 ${pc(by('pass'), n)} · 원문 유지 ${pc(by('keepOriginal'), n)}(한쪽만 흠이던 칸 ${pc(one.filter((x) => x.v === 'keepOriginal').length, one.length)}) · 돌려보냄 ${pc(by('back'), n)}\n실제로 나아진 칸(순서를 섞고 봐도 새 글이 나음) ${pc(R.rows.filter((x) => x.better === 'new').length, n)} · 새로 생긴 흠 ${R.rows.reduce((a, x) => a + x.problems.length, 0)}`); const k = {}; for (const x of R.rows) for (const p of x.problems) k[p.type] = (k[p.type] ?? 0) + 1; console.log('흠 갈래', k); const tb = {}; for (const x of R.rows) { const y = (tb[x.part] ??= { '새 글 우세': 0, '같음': 0, '원문 우세': 0, '새 흠': 0 }); y[{ new: '새 글 우세', same: '같음', old: '원문 우세' }[x.better]]++; if (x.problems.length) y['새 흠']++; } console.log('순서를 섞은 검수 — 칸마다(새 흠은 따로 셈)'); console.table(tb); }
    // 인정 답
    const D = C.flatMap((c) => list(c.also).map((d) => ({ id: c.id, ...d }))), src = {}; for (const d of D) for (const b of d.by) { const x = (src[b] ??= { 후보: 0, 넣음: 0, 뺌: 0 }); x.후보++; if (d.v === 'add') x.넣음++; if (d.v === 'remove') x.뺌++; } console.log('인정 답 후보의 출처(한 후보가 여럿에 들 수 있음 · A · B = 판정자 · dig · found = 확인 줄)'); console.table(src);
    if (S.sd.size) { let a = 0, b = 0, e = 0; for (const [id, z] of S.sd) { const at = z.where === 'q' ? ['q', 'rel'] : [z.where], m = mm.get(id), q = m.arbiter.filter((x) => x.k === 'fact' && at.includes(x.at)), hit = (by) => q.some((x) => x.ev.some((y) => y.by === by && y.v === 'wrong')); if (hit('A')) a++; if (hit('B')) b++; if (cm.get(id).rewrite.some((r) => r.issues.some((i) => i.key === '사실'))) e++; } console.log(`일부러 바꾼 사실 ${S.sd.size}: 판정 가 ${a} · 나 ${b} · 끝까지 틀림으로 남은 것 ${e}`); }
    const wrong = real.filter((c) => c.rewrite.some((r) => r.issues.some((i) => i.key === '사실'))); console.log(`진짜 카드의 사실 틀림 ${wrong.length}: ${wrong.map((c) => '#' + c.id).join(' ')}`);
    if (gold) { const get = S.get, F = {}, note = [], A = { want: 0, self: 0, line: 0, given: 0, ok: 0, judged: 0, wrongIn: [] }; const J1 = ['A', 'B'].map((k) => new Map(Object.keys(S.B.judge).flatMap((t) => S.read(`out/${t}-${k}.json`).cards).map((r) => [r.id, r])));
      for (const g of goldCards()) { const c = cm.get(g.id); if (!c) continue; const card = get(g.id), sc = J1.map((m) => scoreGold(m.get(g.id), g, card).filter((x) => x.f !== 'also' && x.f !== 'grade')); sc[0].forEach((x, i) => { const y = sc[1][i], t = (F[x.f] ??= { '흠 기대': 0, 가: 0, 나: 0, '둘 중 하나': 0, 지나침: 0 }), over = [x, y].some((z) => z.kind === 'over'), flaw = !g.expect[x.f].v.some((v) => ['ok', 'narrow', 'want', 'fine', 'na', 'related'].includes(v)); if (flaw) { t['흠 기대']++; if (x.kind === 'hit') t.가++; if (y.kind === 'hit') t.나++; if (x.kind === 'hit' || y.kind === 'hit') t['둘 중 하나']++; else note.push(`#${g.id} ${x.f} 놓침`); } if (over) t.지나침++; });
        for (const w of list(g.words)) { const d = list(c.also).find((x) => canon(x.t) === canon(w.t)), had = accepts(w.t, card), got = c.finalAnswers.length ? accepts(w.t, { a: c.finalAnswers[0], also: c.finalAnswers.slice(1) }) : had; if (w.expect === 'accept' && !had) { A.want++; if (d?.by.some((b) => ['A', 'B'].includes(b))) A.self++; else if (d?.by.some((b) => ['dig', 'found'].includes(b))) A.line++; else if (d) A.given++; } if (d) { A.judged++; const okv = w.expect === 'accept' ? got : w.expect === 'verify' ? true : !got; if (okv) A.ok++; } if (['reject', 'remove', 'rewrite'].includes(w.expect) && got) A.wrongIn.push(`#${g.id} ${w.t}`); }
        const clean = Object.entries(g.expect).filter(([, e]) => e.v.every((v) => ['ok', 'narrow', 'want', 'fine', 'na', 'related'].includes(v))).map(([f]) => f), hurt = c.rewrite.map((r) => r.part).filter((p) => clean.includes(p)); if (hurt.length) note.push(`#${g.id} 멀쩡하다고 정한 칸을 고치기로 함: ${hurt.join(' ')}(원문 유지로 끝났는지 볼 것)`); if (c.state === 'rest' && clean.includes('sangsik')) note.push(`#${g.id} 멀쩡한 장이 쉼`); }
      console.log('금 표본 — 칸마다 흠 발견'); console.table(F); console.log(`받아야 할 새 답 ${A.want}: 판정자가 스스로 찾음 ${pc(A.self, A.want)} · 확인 줄이 찾음 ${A.line} · 기계/방 기록이 줌 ${A.given}\n후보로 오른 낱말을 맞게 가름 ${pc(A.ok, A.judged)} · 받으면 안 되는데 받게 된 답 ${A.wrongIn.length} ${A.wrongIn.join(' / ')}\n${note.join('\n')}`); console.log('묶음에 든 금 표본', C.filter((c) => G.has(c.id)).length); }
  },
  verify(S) { const K = J('r4/regress7-key.json').cards, C = new Map(S.read('closed.json').cards.map((c) => [c.id, c])); let bad = 0; for (const k of K) { const c = C.get(k.id); for (const w of list(k.words)) { const d = c.also.find((x) => canon(x.t) === canon(w.t)), v = d?.v ?? '안 봄', ok = w.want.includes(v); if (!ok && !w.control) bad++; console.log(`${ok ? '맞음' : w.control ? '참고' : '★★ 바뀜'} #${k.id} "${w.t}" → ${v}(바람 ${w.want.join('/')}${w.control ? ' · 대조' : ''})`); } if (k.parts) { const hit = c.rewrite.map((r) => r.part).filter((p) => k.parts.includes(p)); if (hit.length) bad++; console.log(`${hit.length ? '★★ 바뀜' : '맞음'} #${k.id} ${k.parts.join(' · ')} 그대로`); } } console.log(bad ? `지난 잘못이 ${bad}건 되살아남 — 첫 묶음을 돌리지 않는다` : '지난 잘못 일곱: 바뀌는 것 0'); process.exitCode = bad ? 1 : 0; } };
/** 검수 두 차례를 합친다: 원문 유지의 규칙은 기계가 */
export function verdictOf({ better, problems, keep, mustChange }) {
  if (problems.length) return 'back'; if (better === 'new' && !keep) return 'pass'; if (mustChange) return better === 'old' || keep ? 'back' : 'pass'; return 'keepOriginal'; }
function reviewOutcome(S, sub = '') { const K = S.read(sub + 'review-key.json').key, rows = [], bad = []; for (const fn of fs.readdirSync(S.f(sub + 'in')).filter((x) => /^review-\d+-2\.json$/.test(x))) { const two = S.read(sub + 'in/' + fn), a = new Map(S.read(sub + 'out/' + fn.replace('-2.', '-1.')).cards.map((c) => [c.id, c])), b = new Map(S.read(sub + 'out/' + fn).cards.map((c) => [c.id, c])); for (const c of two.cards) for (const p of Object.keys(K[c.id])) { const x = a.get(c.id).parts[p], y = b.get(c.id)?.parts?.[p]; if (!y || !['pass', 'back', 'keepOriginal'].includes(y.v) || !Array.isArray(y.problems) || (y.v === 'back' && !y.problems.length) || y.problems.some((z) => !s(z.type) || !s(z.why))) { bad.push(`${fn} #${c.id} ${p} v · problems 꼴`); continue; } const better = x.better === 'same' ? 'same' : x.better === K[c.id][p] ? 'new' : 'old', one = c.oneSided.includes(p); rows.push({ id: c.id, part: p, better, oneSided: one, mustChange: c.mustChange.includes(p), grade: b.get(c.id).grade, problems: y.problems, v: verdictOf({ better, problems: y.problems, keep: y.v === 'keepOriginal', mustChange: c.mustChange.includes(p) }) }); } } return { rows, bad }; }
Object.assign(steps, retrySteps({ outcome: (...a) => reviewOutcome(...a), stop }));
if (process.argv[1]?.endsWith('merge.mjs')) {
  const a = process.argv.slice(2); 
  const i = a.indexOf('--set'), set = i < 0 ? null : a.splice(i, 2)[1], step = a[0]; if (!set || !steps[step]) throw new Error('--set <묶음> ' + Object.keys(steps).join('|'));
  try { steps[step](open(set), a.includes('--gold')); } catch (e) { console.error(e.message.startsWith('아직') || e.message.startsWith('done') ? e.message : e); process.exit(1); }
}
