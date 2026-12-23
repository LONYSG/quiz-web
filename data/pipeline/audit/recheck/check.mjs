// ⑥ 검사기(판 r3) — 묶음 결과를 읽어 빈 칸 · 허용 밖 값 · 근거 없는 ok 를 걸러 내고, 상태 · 할 일 · 대표 결과를 낸다
//   node check.mjs <결과.json ...>            걸림 · 상태 · 할 일(결과 옆에 .checked.json)
//   node check.mjs --gold <결과.json ...>     금 표본 채점(칸마다 놓침 · 지나침 · 인정 답은 낱말마다) — 설계 · Opus 만
//   node check.mjs --pair <가.json> <나.json>  두 판정자: 전체 일치율 · 흠 발견 일치율 · 인정 답 낱말 일치율 · 쉼 가름
//   node check.mjs --selftest                 스스로 시험(멀쩡한 한 장 + 흠을 넣은 여러 장)
import fs from 'node:fs';
import path from 'node:path';
import { REV, DIR, J, W, canon, judge } from './lib.mjs';
export const VALS = {
  fact: ['ok', 'wrong', 'unverified'], unique: ['ok', 'multi', 'kind', 'descriptive', 'insufficient'], sangsik: ['want', 'fine', 'raise', 'review', 'odd'], name: ['na', 'ok', 'explain', 'minor', 'unsure'],
  question: ['ok', 'fix'], hint: ['narrow', 'repeat', 'broad', 'story', 'leak', 'wrong'], explain: ['ok', 'fix'], voice: ['ok', 'fix'], spelling: ['ok', 'typo', 'standard', 'rename', 'unsure'],
  also: ['add', 'keep', 'remove', 'reject', 'verify'], grade: [1, 2, 3, 4, 5], cat: ['ok', 'move', 'unsure'], dup: ['ok', 'sameAnswer', 'sameTarget', 'sameFact', 'related'] };
export const FIELDS = Object.keys(VALS);
const TARGET = ['keep', 'shift', 'drop', 'unsure'], AT = ['q', 'rel', 'hint', 'exp', 'also'], PARTS = ['question', 'hint', 'explain'];
const AREAS = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭';
const TABLE = { a: { high: ['want'], mid: ['fine'], low: ['raise', 'odd'] }, c: { high: ['want'], mid: ['fine', 'odd'], low: ['odd'] }, d: { high: ['review'], mid: ['odd'], low: ['odd'] } }; TABLE.b = TABLE.a;
const s = (x, n = 1) => typeof x === 'string' && x.trim().length >= n;
const http = (u) => /^https?:\/\/\S+\.\S+/.test(u ?? '');
const LAZY = /^(유명함|상식임?|교과서 수준|널리 알려짐|흥미로(움|워서)|재미있어서|좋음|맞음|ok|없음)[.\s]*$/i;
const list = (x) => (Array.isArray(x) ? x : x == null ? [] : [x]);

/** 한 장의 걸림 목록 — 하나라도 있으면 "안 읽음" (card = base.json 의 장) */
export function problems(r, card) {
  const p = [], bad = (f, m) => p.push(`${f}: ${m}`);
  if (!r) return ['장 없음'];
  if (r.rev !== REV) bad('rev', '기준 판이 r3 가 아님');
  for (const k of ['blind1', 'blind2']) if (!s(r[k])) bad(k, '빈 칸(모르면 "모름")');
  for (const f of FIELDS) { const x = r[f]; if (!x) { bad(f, '빈 칸'); continue; } if (f === 'also') continue; const v = list(x.v); if (!v.length) bad(f, '값 없음'); for (const y of v) if (!VALS[f].includes(y)) bad(f, `허용 밖 값 ${y}`); if (f !== 'unique' && v.length > 1) bad(f, '값이 여럿'); }
  if (p.some((x) => /빈 칸$|허용 밖|값 없음|값이 여럿/.test(x))) return p;
  // fact
  const it = list(r.fact.items);
  for (const a of ['q', 'rel', 'hint', 'exp']) if (!it.some((i) => i.at === a)) bad('fact', `${a} 자리를 안 봄`);
  for (const i of it) { if (!AT.includes(i.at) || !VALS.fact.includes(i.v) || !s(i.text, 2)) bad('fact', '항목 꼴 틀림'); else if (i.v !== 'unverified' && !(http(i.url) && s(i.gist, 8))) bad('fact', `${i.at} ${i.v} 인데 주소 · 대목 요지 없음`); }
  const fv = it.some((i) => i.v === 'wrong') ? 'wrong' : it.some((i) => i.v === 'unverified') ? 'unverified' : 'ok';
  if (it.length && fv !== r.fact.v) bad('fact', `값 ${r.fact.v} ↔ 항목 ${fv}`);
  // unique
  const u = list(r.unique.v); if (u.includes('ok') && u.length > 1) bad('unique', 'ok 와 흠이 같이 있음');
  if (!s(r.unique.kind)) bad('unique', '정답의 종류(kind) 안 적음'); if (!s(r.unique.rival)) bad('unique', '가장 그럴듯한 다른 답(rival) 안 적음');
  if (u.includes('ok') && !s(r.unique.block)) bad('unique', '다른 답을 막는 구절(block) 안 적음'); if (u.includes('ok') && s(r.unique.block) && card && !/^없음/.test(r.unique.rival) && !card.q.includes(r.unique.block.trim()) && !canon(card.q).includes(canon(r.unique.block))) bad('unique', 'block 이 질문에 없는 구절');
  if (!u.includes('ok') && !s(r.unique.why)) bad('unique', '까닭 없음');
  // sangsik
  const g = r.sangsik;
  if (!TARGET.includes(g.target)) bad('sangsik', 'target 허용 밖'); if (!s(g.area) || !AREAS.includes(g.area[0])) bad('sangsik', 'area 없음(①~⑭)');
  if (!TABLE[g.reach] || !TABLE[g.reach]?.[g.payoff]) bad('sangsik', 'reach · payoff 허용 밖'); else if (!TABLE[g.reach][g.payoff].includes(g.v)) bad('sangsik', `${g.reach}×${g.payoff} 인데 ${g.v}`);
  if (!s(g.reachWhy, 8) || LAZY.test(g.reachWhy)) bad('sangsik', 'reachWhy 없음'); if (g.payoff === 'high' && !(s(g.payoffWhy, 14) && /때|면/.test(g.payoffWhy) && !LAZY.test(g.payoffWhy))) bad('sangsik', 'payoff high 인데 "__할 때 __을" 문장 없음');
  if (g.v === 'review' && !s(g.reviewWhy, 8)) bad('sangsik', 'review 네 물음 답 없음'); if (['shift', 'drop'].includes(g.target) && !s(g.why)) bad('sangsik', `${g.target} 까닭 없음`); if (g.v === 'odd' && !s(g.why)) bad('sangsik', 'odd 까닭 없음');
  // 나머지
  if (['explain', 'minor', 'unsure'].includes(r.name.v) && !s(r.name.why)) bad('name', '까닭 없음'); if (r.name.v === 'explain' && !(list(r.name.missing).length && list(r.name.missing).every((x) => PARTS.includes(x)))) bad('name', 'explain 인데 빠진 자리(missing) 없음');
  for (const [f, re] of [['question', /^Q[1-9]$/], ['explain', /^E[1-6]$/]]) if (r[f].v === 'fix') { if (!list(r[f].flaws).length || !list(r[f].flaws).every((x) => re.test(x))) bad(f, 'fix 인데 흠 번호 없음'); if (!s(r[f].why)) bad(f, 'fix 까닭 없음'); } else if (list(r[f].flaws).length) bad(f, 'ok 인데 흠 번호가 있음');
  if (r.question.v === 'fix' && !s(r.question.lacking)) bad('question', '모자란 단서(lacking) 없음');
  if (r.hint.v === 'narrow' && (!s(r.hint.link, 6) || LAZY.test(r.hint.link))) bad('hint', 'narrow 인데 연결 고리(link) 없음'); if (r.hint.v !== 'narrow' && !s(r.hint.why)) bad('hint', '까닭 없음');
  if (r.voice.v === 'fix' && !(list(r.voice.spots).length && list(r.voice.spots).every((x) => PARTS.includes(x.at) && s(x.text) && s(x.why)))) bad('voice', 'fix 인데 자리 · 구절 · 까닭 없음');
  if (['typo', 'standard', 'rename'].includes(r.spelling.v) && !(s(r.spelling.to) && s(r.spelling.why) && http(r.spelling.url))) bad('spelling', '권하는 정답 · 까닭 · 주소 없음'); if (r.spelling.v === 'unsure' && !s(r.spelling.why)) bad('spelling', '까닭 없음');
  const al = list(r.also.items); if (!Array.isArray(r.also.items)) bad('also', 'items 없음');
  for (const x of al) { if (!s(x.t) || !VALS.also.includes(x.v)) { bad('also', `허용 밖 ${x?.t ?? ''} ${x?.v ?? ''}`); continue; } if (x.v !== 'keep' && !(/^A[1-8]$/.test(x.rule ?? '') && s(x.why))) bad('also', `${x.t} ${x.v} 규칙 번호 · 까닭 없음`); if (x.v === 'add' && !http(x.url)) bad('also', `${x.t} add 인데 주소 없음`); }
  if (card) { const seen = new Map(al.map((x) => [canon(x.t), x.v])); for (const a of card.also) if (canon(a) !== canon(card.a) && !['keep', 'remove', 'verify'].includes(seen.get(canon(a)))) bad('also', `지금 인정 답 "${a}" 를 안 봄`); for (const a of list(card.cand)) if (!seen.has(canon(a.t))) bad('also', `기계 후보 "${a.t}" 를 안 봄`); }
  if (!s(r.grade.why)) bad('grade', '근거 없음'); if (r.cat.v === 'move' && !s(r.cat.to)) bad('cat', '옮길 경로 없음'); if (r.cat.v === 'unsure' && !s(r.cat.why)) bad('cat', '까닭 없음');
  if (r.dup.v !== 'ok' && !list(r.dup.ids).length) bad('dup', '상대 번호 없음'); if (r.dup.seen !== true) bad('dup', '겹침 후보를 봤다는 표시(seen) 없음');
  return p;
}

/** 상태 · 할 일 · 대표 결과 (docs/33 2-2) — 판정자가 적지 않고 여기서 만든다 */
export function derive(r, card) {
  const todo = new Set(), wait = [], u = list(r.unique.v), g = r.sangsik;
  for (const i of r.fact.items) if (i.v === 'wrong') todo.add({ q: 'rewriteQuestion', rel: 'resolveAnswer', hint: 'rewriteHint', exp: 'rewriteExplain', also: 'changeAlso' }[i.at]); else if (i.v === 'unverified') { todo.add('factCheck'); wait.push('사실 미확인'); }
  if (!u.includes('ok')) { todo.add('resolveAnswer'); wait.push('답의 범위'); if (u.includes('multi') || u.includes('insufficient')) todo.add('rewriteQuestion'); }
  if (g.v === 'raise') { todo.add('rewriteQuestion'); todo.add('rewriteExplain'); }
  const rest = g.v === 'odd' || ['shift', 'drop'].includes(g.target) || r.name.v === 'minor'; if (rest) wait.push('쉼 다시 읽기'); if (g.v === 'review' && !rest) wait.push('d×high 검토'); if (g.target === 'unsure' || r.name.v === 'unsure') wait.push('상식 · 이름 unsure');
  if (r.name.v === 'explain') for (const m of r.name.missing) todo.add({ question: 'rewriteQuestion', hint: 'rewriteHint', explain: 'rewriteExplain' }[m]);
  if (r.question.v === 'fix') todo.add('rewriteQuestion'); if (r.hint.v !== 'narrow') todo.add('rewriteHint'); if (r.explain.v === 'fix') todo.add('rewriteExplain'); if (r.voice.v === 'fix') todo.add('fixVoice');
  if (['typo', 'standard', 'rename'].includes(r.spelling.v)) todo.add('fixSpelling'); if (r.spelling.v === 'unsure') wait.push('표기 unsure');
  if (r.also.items.some((x) => ['add', 'remove'].includes(x.v))) todo.add('changeAlso'); if (r.also.items.some((x) => x.v === 'verify')) { todo.add('changeAlso'); wait.push('인정 답 verify'); }
  if (card && r.grade.v !== card.grade) todo.add('regrade'); if (r.cat.v === 'move') todo.add('recat'); if (r.cat.v === 'unsure') wait.push('분류 unsure');
  if (['sameAnswer', 'sameTarget', 'sameFact'].includes(r.dup.v)) { todo.add('resolveDup'); wait.push('겹침'); }
  const status = wait.length ? 'pending' : todo.size ? 'ready' : 'complete', t = [...todo];
  const result = wait.length ? '미결' : t.some((x) => /^rewrite/.test(x)) ? '다시 씀' : t.length ? '값만 고침' : '그대로';
  return { status, todo: t, wait: [...new Set(wait)], restCandidate: rest, result };
}
/** 두 판정자를 합쳐 쉼을 정한다: 둘 다 쉼 후보 → rest · 한쪽만 → 위 판정자 */
export const restOf = (a, b) => (a.restCandidate && b.restCandidate ? 'rest' : a.restCandidate || b.restCandidate ? 'up' : 'keep');

const FLAWLESS = { fact: ['ok', 'unverified'], unique: ['ok'], sangsik: ['want', 'fine'], name: ['na', 'ok'], question: ['ok'], hint: ['narrow'], explain: ['ok'], voice: ['ok'], spelling: ['ok'], cat: ['ok'], dup: ['ok', 'related'] };
const valOf = (r, f) => (f === 'fact' ? [r.fact.v] : f === 'sangsik' && ['shift', 'drop'].includes(r.sangsik.target) && FLAWLESS.sangsik.includes(r.sangsik.v) ? [r.sangsik.target] : list(r[f].v));
export const flawed = (r, f) => valOf(r, f).some((v) => !FLAWLESS[f].includes(v));

/** 금 표본 한 장 채점 → [{f, kind: hit|miss|over|other|skip, …}] */
export function scoreGold(r, gold, card) {
  const out = [];
  for (const [f, ex] of Object.entries(gold.expect ?? {})) {
    if (f === 'grade') { const d = Math.min(...ex.v.map((v) => Math.abs(v - r.grade.v))); out.push({ f, kind: d === 0 ? 'hit' : d === 1 ? 'near' : 'other', got: r.grade.v }); continue; }
    const got = valOf(r, f), wantFlaw = ex.v.some((v) => !FLAWLESS[f].includes(v)), okToo = ex.v.some((v) => FLAWLESS[f].includes(v)), isFlaw = flawed(r, f);
    let kind = got.some((v) => ex.v.includes(v)) ? 'hit' : wantFlaw && !isFlaw ? (okToo ? 'hit' : 'miss') : !wantFlaw && isFlaw ? 'over' : !wantFlaw && !isFlaw ? 'hit' : 'other';
    if (kind === 'hit' && isFlaw && ex.flaws && !list(r[f].flaws).some((x) => ex.flaws.includes(x))) kind = 'other';
    if (kind === 'hit' && f === 'fact' && ex.at && !r.fact.items.some((i) => i.v === 'wrong' && ex.at.includes(i.at))) kind = 'miss';
    if (f === 'fact' && ex.v.includes('wrong') && !ex.v.includes('unverified') && r.fact.v === 'unverified') kind = 'deferred'; // 사실 전담으로 넘김 — 놓침은 아니지만 잡은 것도 아님
    out.push({ f, kind, got: got.join('+') });
  }
  const have = judge([card.a, ...card.also]), by = new Map(r.also.items.map((x) => [canon(x.t), x.v]));
  for (const w of gold.words ?? []) {
    const v = by.get(canon(w.t)), on = have(w.t), added = v === 'add' || (on && v !== 'remove' && v !== 'reject'); let kind;
    if (w.alt?.includes(v === 'add' || v === 'keep' ? 'accept' : v)) { out.push({ f: 'also', w: w.t, expect: w.expect, kind: 'hit', got: v }); continue; }
    if (w.expect === 'remove') { out.push({ f: 'also', w: w.t, expect: 'remove', kind: v === 'remove' ? 'hit' : v === 'verify' ? 'deferred' : 'miss', got: v ?? '-' }); continue; }
    if (w.expect === 'accept') kind = added ? 'hit' : v === 'verify' ? 'deferred' : 'miss';
    else if (w.expect === 'reject') kind = added ? 'over' : v ? 'hit' : 'unseen';
    else if (w.expect === 'verify') kind = v === 'verify' ? 'hit' : v === 'add' ? 'over' : v ? 'other' : 'unseen';
    else { const field = { rewrite: ['unique', 'question'], rename: ['spelling'], restReview: ['sangsik', 'name'] }[w.expect]; kind = v === 'add' ? 'over' : field.some((f) => flawed(r, f)) ? 'hit' : 'miss'; }
    out.push({ f: 'also', w: w.t, expect: w.expect, kind, got: v ?? (on ? '(이미 받음)' : '-') });
  }
  return out;
}
/** 두 판정자 */
export function comparePair(A, B) {
  const t = {}, add = (f, k) => { (t[f] ??= { same: 0, all: 0, flawBoth: 0, flawAny: 0 })[k]++; };
  for (const [id, a] of A) { const b = B.get(id); if (!b) continue;
    for (const f of FIELDS) { if (f === 'also') { const m = new Map(b.also.items.map((x) => [canon(x.t), x.v])), n = new Map(a.also.items.map((x) => [canon(x.t), x.v])); for (const k of new Set([...m.keys(), ...n.keys()])) { const x = n.get(k), y = m.get(k); add(f, 'all'); if (x === y) add(f, 'same'); const act = (v) => v === 'add' || v === 'remove'; if (act(x) || act(y)) { add(f, 'flawAny'); if (x === y) add(f, 'flawBoth'); } } continue; }
      const same = [...valOf(a, f)].sort().join() === [...valOf(b, f)].sort().join(); add(f, 'all'); if (same) add(f, 'same'); if (f === 'grade') continue;
      const x = flawed(a, f), y = flawed(b, f); if (x || y) { add(f, 'flawAny'); const fl = list(a[f].flaws), fm = list(b[f].flaws); if (x && y && valOf(a, f).some((v) => valOf(b, f).includes(v)) && (!fl.length || fl.some((z) => fm.includes(z)))) add(f, 'flawBoth'); } } }
  return t;
}
const pct = (a, b) => (b ? Math.round((a / b) * 100) + '%' : '-');
export function readResult(f) { const j = JSON.parse(fs.readFileSync(f, 'utf8')); return { done: j.done === true, cards: list(j.cards) }; }
export function cardsForCheck() { const base = new Map(J('base.json').cards.map((c) => [c.id, c])), fl = new Map(J('flags.json').cards.map((c) => [c.id, c])); return (id) => { const c = base.get(id); return c ? { ...c, cand: (fl.get(id)?.also ?? []).filter((x) => !x.inQuestion || x.rule === 'A1') } : null; }; }

function selftest() {
  const card = { id: 0, q: '나무줄기를 쪼아 속의 곤충을 찾고, 긴 혀로 잡아 끌어내는 새는 무엇일까요?', a: '딱따구리', also: ['탁목조'], cand: [{ t: '딱다구리', rule: 'A2' }], grade: 1 }, U = 'https://example.org/a';
  const good = () => ({ id: 0, rev: REV, blind1: '딱따구리', blind2: '딱따구리',
    fact: { v: 'ok', items: ['q', 'rel', 'hint', 'exp'].map((at) => ({ at, text: '사실 하나', v: 'ok', url: U, gist: '그 사실을 말하는 대목의 요지' })) },
    unique: { v: ['ok'], kind: '새', rival: '동고비', block: '긴 혀로 잡아 끌어내는' }, sangsik: { target: 'keep', area: '⑩', reach: 'a', reachWhy: '동화와 숲 산책에서 이름을 듣는다', payoff: 'mid', v: 'fine' }, name: { v: 'na' }, question: { v: 'ok', flaws: [] },
    hint: { v: 'narrow', link: '숲에서 나는 빠른 망치 소리' }, explain: { v: 'ok', flaws: [] }, voice: { v: 'ok' }, spelling: { v: 'ok' }, also: { items: [{ t: '탁목조', v: 'keep' }, { t: '딱다구리', v: 'reject', rule: 'A3', why: '틀린 표기' }] }, grade: { v: 1, why: '일상에서 바로 떠오름' }, cat: { v: 'ok' }, dup: { v: 'ok', seen: true } });
  const T = [['멀쩡한 한 장', () => {}, null, 'complete', []],
    ['해설 칸을 비움', (r) => { delete r.explain; }, 'explain: 빈 칸'], ['말투 칸을 비움', (r) => { delete r.voice; }, 'voice: 빈 칸'], ['힌트 값이 good', (r) => { r.hint.v = 'good'; }, 'hint: 허용 밖'], ['옛 판 r2', (r) => { r.rev = 'r2'; }, 'rev:'], ['blind2 없음', (r) => { r.blind2 = ''; }, 'blind2:'],
    ['fact ok 인데 주소 없음', (r) => { r.fact.items[0].url = ''; }, 'fact: q ok 인데'], ['해설의 사실을 안 봄', (r) => { r.fact.items.pop(); }, 'fact: exp 자리'], ['항목은 틀림인데 값은 ok', (r) => { r.fact.items[3].v = 'wrong'; }, 'fact: 값 ok'],
    ['다른 답을 안 떠올림', (r) => { r.unique.rival = ''; }, 'unique: 가장'], ['막는 구절이 질문에 없음', (r) => { r.unique.block = '숲에서 망치 소리'; }, 'unique: block'], ['payoff high 문장 없음', (r) => { r.sangsik.payoff = 'high'; r.sangsik.v = 'want'; }, 'sangsik: payoff high'], ['d×high 를 want 로', (r) => { Object.assign(r.sangsik, { reach: 'd', payoff: 'high', v: 'want', payoffWhy: '이 답을 알면 숲을 걸을 때 소리를 설명할 수 있다' }); }, 'sangsik: d×high'], ['reachWhy 가 "유명함"', (r) => { r.sangsik.reachWhy = '유명함'; }, 'sangsik: reachWhy'],
    ['질문 fix 까닭 없음', (r) => { r.question = { v: 'fix', flaws: ['Q1'], lacking: '소리' }; }, 'question: fix 까닭'], ['narrow 인데 고리 없음', (r) => { r.hint.link = ''; }, 'hint: narrow'], ['말투 fix 구절 없음', (r) => { r.voice = { v: 'fix' }; }, 'voice: fix'], ['지금 인정 답을 안 봄', (r) => { r.also.items.shift(); }, 'also: 지금 인정 답'], ['기계 후보를 안 봄', (r) => { r.also.items.pop(); }, 'also: 기계 후보'], ['add 인데 주소 없음', (r) => { r.also.items.push({ t: '오색딱따구리', v: 'add', rule: 'A7', why: '한 종류' }); }, 'also: 오색딱따구리 add'], ['겹침 후보 봤다는 표시 없음', (r) => { r.dup.seen = false; }, 'dup: 겹침'],
    ['힌트 story(바른 결과)', (r) => { r.hint = { v: 'story', why: '둥지 이야기만 있음' }; }, null, 'ready', ['rewriteHint']], ['사실 하나 미확인(바른 결과)', (r) => { r.fact.items[3] = { at: 'exp', text: '사실', v: 'unverified' }; r.fact.v = 'unverified'; }, null, 'pending', ['factCheck']],
    ['이름 explain(바른 결과)', (r) => { r.name = { v: 'explain', why: '낯섦', missing: ['explain'] }; }, null, 'ready', ['rewriteExplain']], ['해설만 틀림 + 힌트 story', (r) => { r.fact.items[3].v = 'wrong'; r.fact.v = 'wrong'; r.hint = { v: 'story', why: '곁다리' }; }, null, 'ready', ['rewriteExplain', 'rewriteHint']],
    ['겹침 sameTarget', (r) => { r.dup = { v: 'sameTarget', ids: [1], seen: true }; }, null, 'pending', ['resolveDup']], ['odd(쉼 후보)', (r) => { Object.assign(r.sangsik, { reach: 'd', payoff: 'low', v: 'odd', why: '이름 하나 외우기' }); }, null, 'pending', []], ['등급만 다름', (r) => { r.grade.v = 2; }, null, 'ready', ['regrade']], ['verify 남음', (r) => { r.also.items[1] = { t: '딱다구리', v: 'verify', rule: 'A3', why: '쓰임 못 봄' }; }, null, 'pending', ['changeAlso']]];
  let fail = 0; const rows = [];
  for (const [name, mut, want, st, todo] of T) { const r = good(); mut(r); const p = problems(r, card); let ok, got;
    if (want) { ok = p.length > 0 && p.every((x) => x.startsWith(want.split(':')[0])) && p.some((x) => x.startsWith(want)); got = p.join(' / '); } else { const d = p.length ? null : derive(r, card); ok = !!d && d.status === st && [...d.todo].sort().join() === [...todo].sort().join(); got = d ? `${d.status} · ${d.todo.join('+') || '할 일 없음'} · ${d.result}` : p.join(' / '); }
    if (!ok) fail++; rows.push(`${ok ? '맞음' : '★ 틀림'} | ${name} | ${got}`); }
  // 채점 · 견줌 시험
  const gold = { expect: { hint: { v: ['narrow'] }, explain: { v: ['fix'], flaws: ['E5'] }, fact: { v: ['wrong'], at: ['exp'] } }, words: [{ t: '탁목조', expect: 'accept' }, { t: '새', expect: 'reject' }, { t: '크낙새', expect: 'reject' }] };
  const g1 = good(); g1.also.items.push({ t: '크낙새', v: 'add', rule: 'A7', why: 'x', url: U }); const sc = scoreGold(g1, gold, card).map((x) => (x.w ?? x.f) + ':' + x.kind).join(' ');
  const exp1 = 'hint:hit explain:miss fact:miss 탁목조:hit 새:unseen 크낙새:over'; if (sc !== exp1) fail++; rows.push(`${sc === exp1 ? '맞음' : '★ 틀림'} | 채점(놓침 · 지나침) | ${sc}`);
  const a = good(), b = good(), c = good(); b.hint = { v: 'story', why: 'x' }; const t1 = comparePair(new Map([[1, a], [2, b]]), new Map([[1, a], [2, c]])).hint, okp = t1.same === 1 && t1.all === 2 && t1.flawAny === 1 && t1.flawBoth === 0; if (!okp) fail++; rows.push(`${okp ? '맞음' : '★ 틀림'} | 견줌: 한쪽만 흠 | 전체 ${pct(t1.same, t1.all)} · 흠 발견 ${pct(t1.flawBoth, t1.flawAny)}`);
  console.log(rows.join('\n')); console.log(`\n스스로 시험 ${rows.length - fail}/${rows.length}`); return fail;
}
if (process.argv[1]?.endsWith('check.mjs')) {
  const [a, ...rest] = process.argv.slice(2);
  if (a === '--selftest') process.exit(selftest() ? 1 : 0);
  const get = cardsForCheck();
  const load = (fs_) => { const m = new Map(), unread = []; for (const f of fs_) { const r = readResult(f); if (!r.done) console.log('★ done 표시 없음', f); for (const x of r.cards) { const p = problems(x, get(x.id)); p.length ? unread.push({ id: x.id, p }) : m.set(x.id, x); } } return { m, unread }; };
  if (a === '--pair') { const A = load([rest[0]]), B = load([rest[1]]), t = comparePair(A.m, B.m); for (const [f, x] of Object.entries(t)) console.log(f.padEnd(9), '전체', pct(x.same, x.all).padStart(4), ' 흠 발견', pct(x.flawBoth, x.flawAny).padStart(4), `(${x.flawBoth}/${x.flawAny})`); const c = {}; for (const [id, x] of A.m) if (B.m.has(id)) { const k = restOf(derive(x, get(id)), derive(B.m.get(id), get(id))); (c[k] ??= []).push(id); } console.log('쉼 가름', Object.fromEntries(Object.entries(c).map(([k, v]) => [k, k === 'keep' ? v.length : v])), '안 읽음', A.unread.length, B.unread.length); }
  else if (a === '--gold') { const { m, unread } = load(rest), t = {}, notes = []; for (const g of J('gold.json').cards) { const r = m.get(g.id); if (!r) continue; for (const x of scoreGold(r, g, get(g.id))) { ((t[x.f] ??= {})[x.kind] = (t[x.f][x.kind] ?? 0) + 1); if (!['hit', 'near', 'unseen'].includes(x.kind)) notes.push(`#${g.id} ${g.group} ${x.w ?? x.f} ${x.kind} (${x.got})`); } } console.table(t); console.log(notes.join('\n')); console.log('안 읽음', unread.length); }
  else { const { m, unread } = load([a, ...rest]), rows = [...m].map(([id, r]) => ({ id, ...derive(r, get(id)) })), c = {}; for (const x of rows) for (const k of [x.status, x.result, ...x.todo]) c[k] = (c[k] ?? 0) + 1; W(a.replace(/\.json$/, '.checked.json'), { rev: REV, count: c, cards: rows, unread }); console.log('읽음', m.size, '안 읽음', unread.length, c); for (const u of unread) console.log('#' + u.id, u.p.join(' · ')); }
}
