// ② 기계 표시 · 겹침 후보 · 인정 답 조합 후보 — 판정자는 가림 뒤에만 본다. 모두 "후보"다(값이 아니다).
import path from 'node:path';
import { ROOT, REV, J, W, WL, norm, canon, judge } from './lib.mjs';
import { tagged } from './lib.mjs';
import { checkHint } from '../../../../scripts/hint-check.mjs';
import { formHit } from '../../../../scripts/form-scan.mjs';
const { cards, at } = J('base.json');
const byId = new Map(cards.map((c) => [c.id, c]));
const ans = (c) => [c.a, ...c.also.filter((x) => x !== c.a)];
const J_ = new Map(cards.map((c) => [c.id, judge(ans(c))]));
const numeric = (c) => /^[\d.,\s]+(년|월|일|개|명|번|위|도|%|퍼센트|회|시간|분|초|세|살|칸|줄|장|점|배|대|층|km|m|cm|kg)?$/.test(c.a.trim());
// ── 받아 주는 열쇠 → 카드들
const keyMap = new Map();
for (const c of cards) for (const k of J_.get(c.id).keys) { if (!keyMap.has(k)) keyMap.set(k, new Set()); keyMap.get(k).add(c.id); }
// ── 겹침 후보
const dup = new Map(cards.map((c) => [c.id, new Map()]));
const add = (a, b, k) => { if (a === b) return; for (const [x, y] of [[a, b], [b, a]]) { const m = dup.get(x); if (!m.has(y)) m.set(y, new Set()); m.get(y).add(k); } };
for (const [k, ids] of keyMap) if (ids.size > 1) { const l = [...ids]; for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
  const A = byId.get(l[i]), B = byId.get(l[j]); if (numeric(A) && numeric(B)) continue;
  const pa = canon(A.a) === k, pb = canon(B.a) === k; add(A.id, B.id, pa && pb ? 'samePrimary' : pa || pb ? 'primaryInAlso' : 'sharedAlso');
} }
// 글 속 언급: 낱말 첫머리에서 시작하고 조사로 끝나는 것만(사과 ↔ 사과나무 안 섞이게)
const PART = /^(?:은|는|이|가|을|를|의|에|에서|에게|와|과|도|로|으로|만|까지|부터|처럼|보다|이라는|라는|이라고|라고|이라|라|이며|며|이나|나|인|이었던|였던|이다|입니다|이고|고|들|들이|들은|들을|들의|이란|란|에는|에도|에서는|으로는|이라면)?$/;
const mentionKeys = new Map();
for (const c of cards) if (!numeric(c)) for (const x of ans(c)) { const k = norm(x); if ([...k].length >= 2) { if (!mentionKeys.has(k)) mentionKeys.set(k, new Set()); mentionKeys.get(k).add(c.id); } }
const mentions = (t) => { const w = String(t ?? '').split(/[\s"'“”‘’《》〈〉()（）[\]·,.!?…~]+/).map(norm).filter(Boolean), out = new Set();
  for (let i = 0; i < w.length; i++) { let acc = ''; for (let j = i; j < Math.min(w.length, i + 5); j++) { const s = w[j]; for (let n = 1; n <= s.length; n++) if (PART.test(s.slice(n))) { const h = mentionKeys.get(acc + s.slice(0, n)); if (h) for (const id of h) out.add(id); } acc += s; } } return out; };
const ment = new Map(cards.map((c) => { const f = {}; for (const k of ['q', 'hint', 'exp']) f[k] = [...mentions(c[k])].filter((i) => i !== c.id); return [c.id, f]; }));
const says = new Map(cards.map((c) => { const f = ment.get(c.id); return [c.id, new Set([...f.q, ...f.hint, ...f.exp])]; }));
for (const c of cards) for (const o of says.get(c.id)) if (o > c.id && says.get(o).has(c.id)) add(c.id, o, 'mutualMention');
// ── 인정 답 조합 후보
const g169 = J('../g169-answers.json').answers, wasRemovedOf = new Map(), removedAny = new Set();
for (const r of g169) for (const x of r.removed) { if (!wasRemovedOf.has(r.id)) wasRemovedOf.set(r.id, new Set()); wasRemovedOf.get(r.id).add(canon(x.answer_text)); removedAny.add(canon(x.answer_text)); }
const TAILS = [['이론', '법칙', '원리', '원칙', '가설', '법', '설', '론'], ['현상', '효과'], ['증후군', '신드롬'], ['곡선'], ['머신', '기계', '장치']];
const SAFE_GROUP = [['이론', '설', '론'], ['현상', '효과'], ['곡선', '선'], ['증후군', '신드롬'], ['머신', '기계', '장치']];
const splitTail = (s) => { for (const g of TAILS) for (const t of g) if (s.endsWith(t)) { if (t === '론' && !/(진화|상대성|관념|실재|유물|결정|회의|인식|존재|목적|음모|자유|운명|본질|경험|합리|비교우위|중립|불변|창조|양자|정보|인구|게임)론$/.test(s)) continue; const stem = s.slice(0, -t.length).trim(); if ([...norm(stem)].length >= 2) return [stem, t, s.at(-t.length - 1) === ' ']; } return null; };
const SAI = '값|국|집|갑|길|날|물|말|일|병|빛|돌|밥|살|줄|불|가루|자리|잎|과|수';
const jong = (ch) => { const c = ch.charCodeAt(0) - 0xac00; return c >= 0 && c < 11172 ? c % 28 : -1; };
function saisiot(s) { const out = []; const cs = [...s];
  for (let i = 0; i < cs.length - 1; i++) { if (jong(cs[i]) === 19 && new RegExp(`^(${SAI})`).test(cs.slice(i + 1).join(''))) out.push([...cs.slice(0, i), String.fromCharCode(cs[i].charCodeAt(0) - 19), ...cs.slice(i + 1)].join(''));
    if (jong(cs[i]) === 0 && i > 0 && new RegExp(`^(${SAI.split('|').filter((x) => x.length === 1 && !'일과수물말'.includes(x)).join('|')})$`).test(cs.slice(i + 1).join(''))) out.push([...cs.slice(0, i), String.fromCharCode(cs[i].charCodeAt(0) + 19), ...cs.slice(i + 1)].join('')); }
  return out; }
function combos(c) {
  const A = ans(c), m = new Map(), put = (t, rule) => { t = t.replace(/\s+/g, ' ').trim(); const w = t.split(' '); if (new Set(w).size < w.length || /^(검은|흰|붉은|푸른|큰|작은|\S*(는|한|의))$/.test(t)) return; if ([...norm(t)].length >= 2 && !m.has(canon(t))) m.set(canon(t), { t, rule }); };
  const han = A.filter((x) => /[가-힣]/.test(x) && [...x].length <= 24);
  // A2 줄기 × 꼬리말(이 카드의 답들에 이미 있는 부품만)
  const parts = han.map(splitTail).filter(Boolean), tails = [...new Set(parts.map((p) => p[1]))];
  for (const [stem, t0, sp] of parts) { for (const t of tails) if (t !== t0 && TAILS.some((g) => g.includes(t) && g.includes(t0))) put(stem + (sp || t.length > 1 ? ' ' : '') + t, 'A2');
    for (const g of SAFE_GROUP) if (g.includes(t0)) for (const t of g) if (t !== t0 && !(t0 === '설' && !sp && [...norm(stem)].length < 3)) put(stem + (sp || t.length > 1 ? ' ' : '') + t, 'A3'); }
  // A2 낱말 하나만 다른 두 답 → 그 바꿈을 다른 답에도 · 낱말 하나를 뺀 답 → 그 뺌을 다른 답에도
  const tk = han.map((x) => x.split(/\s+/)), subs = new Set(), drops = new Set();
  for (let i = 0; i < tk.length; i++) for (let j = 0; j < tk.length; j++) if (i !== j) {
    if (tk[i].length === tk[j].length) { const d = tk[i].map((w, n) => (w !== tk[j][n] ? n : -1)).filter((n) => n >= 0); if (d.length === 1 && tk[i].length > 1) subs.add(tk[i][d[0]] + '\t' + tk[j][d[0]]); }
    if (tk[i].length === tk[j].length + 1) { const n = tk[i].findIndex((w, k) => w !== tk[j][k]); if (tk[i].filter((_, k) => k !== n).join(' ') === tk[j].join(' ')) drops.add(tk[i][n]); } }
  for (const t of tk) { for (const s of subs) { const [x, y] = s.split('\t'); if (t.includes(x)) put(t.map((w) => (w === x ? y : w)).join(' '), 'A2'); } for (const d of drops) if (t.length > 1 && t.includes(d)) put(t.filter((w) => w !== d).join(' '), 'A2'); }
  // A1 질문에 이미 나온 낱말을 뗀 꼴
  const qn = norm(c.q);
  for (const t of tk) if (t.length > 1) for (let i = 0; i < t.length; i++) { const w = norm(t[i].replace(/의$/, '')); if ([...w].length >= 2 && qn.includes(w)) put(t.filter((_, k) => k !== i).join(' ').replace(/의$/, ''), 'A1'); }
  // A3 '의' · 복수 스/즈 · 사이시옷
  for (const x of han) { if (/[가-힣]의\s/.test(x)) put(x.replace(/([가-힣])의\s/, '$1 '), 'A3'); for (const y of saisiot(x)) put(y, 'A3'); }
  if (/들(을|은|이|의)?\s/.test(c.q)) for (const x of han.slice(0, 2)) if (/[가-힣]$/.test(x) && !/[스즈]$/.test(x) && A.some((y) => /s$/i.test(y))) put(x + '스', 'A3');
  // A6 사람 이름 — 마지막 낱말(성)
  if (/누구일까요/.test(c.q)) for (const t of tk.slice(0, 1)) if (t.length > 1) put(t.at(-1), 'A6');
  const ok = J_.get(c.id), out = [];
  for (const { t, rule } of m.values()) { if (ok(t)) continue; const o = { t, rule }, cl = [...(keyMap.get(canon(t)) ?? [])].filter((i) => i !== c.id);
    if (cl.length) o.clash = cl.slice(0, 5); if (wasRemovedOf.get(c.id)?.has(canon(t))) o.wasRemoved = true; else if (removedAny.has(canon(t))) o.wasRemoved = 'other'; if (norm(c.q).includes(norm(t))) o.inQuestion = true; if (norm(c.hint).includes(norm(t))) o.inHint = true; out.push(o); }
  return out.slice(0, 16);
}
// ── 장마다
const COUNT = /(?:한|두|세|네|다섯|여섯|일곱|여덟|\d+)\s?(?:글자|음절|자(?=\s|로|입|이름))/, FIRST = /(?:첫|앞|끝|마지막|가운데|뒤)(?:의|쪽)?\s?(?:한|두|세|네)?\s?(?:글자|음절)|머리글자|초성|첫소리/;
const rows = [], tot = {};
const bump = (k) => (tot[k] = (tot[k] ?? 0) + 1);
const MASK = /[~～_○]{1,}|빈자리/;
for (const c of cards) {
  const f = {}; const len = [...c.q].length;
  if (len < 35) f.shortQ = len;
  const jh = ['q', 'hint', 'exp'].filter((k) => /전합니다|전한다|전하는|전하며|전하고/.test(c[k])).map((k) => ({ field: k, text: c[k].match(/[^.?!]*전(?:합니다|한다|하는|하며|하고)[^.?!]*[.?!]?/)[0].trim() })); if (jh.length) f.jeonhap = jh.map((x) => ({ ...x, exact: /전합니다/.test(x.text) }));
  const st = formHit(c.q); if (st) f.stackedQ = st;
  const hn = norm(c.hint), ov = ans(c).filter((x) => [...norm(x)].length >= 2 && hn.includes(norm(x))); if (ov.length) f.hintHasAnswer = ov;
  const bl = checkHint({ hint: c.hint, answer: c.a, variants: c.also, question: c.q, explanation: c.exp }).block.map((b) => b.frag ?? b.kind ?? b); if (bl.length) f.hintGate = bl.slice(0, 6);
  if (COUNT.test(c.hint)) f.hintCount = c.hint.match(COUNT)[0]; if (FIRST.test(c.hint)) f.hintLetter = c.hint.match(FIRST)[0]; if (MASK.test(c.hint)) f.hintMask = true;
  if ([...c.exp].length > 160 || c.exp.split('\n').length > 4) f.longExp = [...c.exp].length;
  if (c.hintVer === 'emoji-v1') f.emoji = true; if (c.hintVer === 'hint-v8') f.hintV8 = true; if (c.path.split(' > ').length < 3) f.catShort = c.path;
  if (c.solo && c.solo.hintAndInitial) f.soloHintThenInitial = c.solo.hintAndInitial;
  if (c.video) f.video = true; if (c.protected) f.protected = c.protected.map((p) => p.field + ':' + p.level);
  const d = [...dup.get(c.id)].map(([id, k]) => ({ id, a: byId.get(id).a, why: [...k], ...((c.hintVer === 'emoji-v1') !== (byId.get(id).hintVer === 'emoji-v1') ? { emojiPair: true } : {}) })).sort((x, y) => (y.why.includes('samePrimary') - x.why.includes('samePrimary')) || y.why.length - x.why.length).slice(0, 12);
  const cb = combos(c);
  for (const k of Object.keys(f)) bump(k);
  if (jh.some((x) => /전합니다/.test(x.text))) bump('jeonhapExact'); if (d.length) bump('dupCards'); if (d.some((x) => x.why.includes('samePrimary') && !x.emojiPair)) bump('dup.samePrimary(이모지 짝 빼고)'); for (const k of ['samePrimary', 'primaryInAlso', 'sharedAlso', 'mutualMention']) if (d.some((x) => x.why.includes(k))) bump('dup.' + k);
  if (cb.length) { bump('comboCards'); for (const x of cb) { bump('combo'); bump('combo.' + x.rule); if (x.clash) bump('combo.clash'); if (x.wasRemoved) bump('combo.wasRemoved'); } }
  rows.push({ id: c.id, flags: f, ...(d.length ? { dup: d } : {}), ...(cb.length ? { also: cb } : {}) });
}
WL(tagged('flags.json'), { done: true, rev: REV, at, note: '모두 기계가 찾은 후보 — 판정 값이 아니다 · 가림 판정자에게 주지 않는다 · longExp 는 160자 넘음으로 어림(네 줄)', totals: tot }, 'cards', rows);
// 가림 묶음 가르기용: 질문 · 힌트가 다른 카드의 정답을 말하는 짝(한쪽만이라도)
W(path.join(ROOT, 'tmp/recheck', tagged('mentions.json')), Object.fromEntries([...ment].map(([k, v]) => [k, [...new Set([...v.q, ...v.hint])]])), 0);
console.log(tot);
