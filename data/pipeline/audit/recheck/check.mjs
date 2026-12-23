// ⑥ 검사기(판 r3.1 · docs/33 6절) — 묶음 결과를 읽어 빈 칸 · 허용 밖 값 · 근거 없는 ok 를 걸러 내고, 상태 · 할 일 · 대표 결과를 낸다
//   node check.mjs <결과.json ...>            걸림 · 상태 · 할 일(결과 옆에 .checked.json)
//   node check.mjs --gold <결과.json ...>     금 표본 채점(칸마다 놓침 · 지나침 · 인정 답은 낱말마다) — 설계 · Opus 만
//   node check.mjs --pair <가.json> <나.json>  두 판정자: 전체 일치율 · 흠 발견 일치율 · 인정 답 낱말 일치율 · 쉼 가름
//   덧: --seeded <seeded.json>(일부러 바꾼 카드 — 사실을 따로 센다 · 글도 바뀐 것으로 본다) · --disputes <disputes.json>(가름을 기다리는 장 — 완료로 안 센다 · 결과 옆에 있으면 저절로)
//        --out <파일>(--pair 와 함께: 갈린 장을 disputes 꼴로)
//   node check.mjs --selftest                 스스로 시험(멀쩡한 한 장 + 흠을 넣은 여러 장)
import fs from 'node:fs';
import path from 'node:path';
import { REV31 as REV, J, W, canon, judge } from './lib.mjs';
import { loadPages, SEARCH } from './pages.mjs';
export const VALS = {
  fact: ['ok', 'wrong', 'unverified'], unique: ['ok', 'multi', 'kind', 'descriptive', 'insufficient'], sangsik: ['want', 'fine', 'raise', 'review', 'odd'], name: ['na', 'ok', 'explain', 'minor', 'unsure'],
  question: ['ok', 'fix'], hint: ['narrow', 'repeat', 'broad', 'story', 'leak', 'wrong'], explain: ['ok', 'fix'], voice: ['ok', 'fix'], spelling: ['ok', 'typo', 'standard', 'rename', 'unsure'],
  also: ['add', 'keep', 'remove', 'reject', 'verify'], grade: [1, 2, 3, 4, 5], cat: ['ok', 'move', 'unsure'], dup: ['ok', 'sameAnswer', 'sameTarget', 'sameFact', 'related'] };
export const FIELDS = Object.keys(VALS);
const TARGET = ['keep', 'shift', 'drop', 'unsure'], AT = ['q', 'rel', 'hint', 'exp', 'also'], PARTS = ['question', 'hint', 'explain'];
const AREAS = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭';
const TABLE = { a: { high: ['want'], mid: ['fine'], low: ['raise', 'odd'] }, c: { high: ['want'], mid: ['fine'], low: ['odd'] }, d: { high: ['review'], mid: ['review'], low: ['odd'] } }; TABLE.b = TABLE.a;
/** docs/33 1-1 의 하위 갈래(규칙 글의 표와 같은 글자) */
export const SUBS = { '①': ['몸의 작동', '증상 · 질환', '약 · 치료', '응급 · 생활 안전'], '②': ['식재료', '요리 · 조리', '음식 문화', '음료'], '③': ['개인 금융', '경제 원리', '소비 · 계약', '직장 · 노동'], '④': ['일상 권리', '행정 · 공공 서비스', '사법', '선거 · 시민 생활', '교통'], '⑤': ['생활 도구', '자동차 · 이동', '디지털 생활', '발명 · 작동 원리'], '⑥': ['우리말', '관용 표현', '어원 · 문화', '기호 · 표현'], '⑦': ['감정 · 인지', '대인 관계', '집단 · 조직', '사회 현상'], '⑧': ['세계 지리', '나라 · 지역', '국제 관계 · 기구', '시사 이해'], '⑨': ['한국사', '세계사', '근현대', '생활 · 문화사'], '⑩': ['물리 · 화학', '생명', '지구 · 우주', '수학', '일상 자연 현상'], '⑪': ['문학', '미술 · 건축', '음악', '철학 · 종교', '신화 · 전통'], '⑫': ['기본 규칙', '경기 용어', '대회', '주요 인물 · 기록'], '⑬': ['영화 · 드라마', '음악', '예능', '만화 · 애니메이션', '게임'], '⑭': ['여행', '반려동물', '원예', '놀이', '패션 · 기타 취미'] };
const tight = (x) => String(x ?? '').replace(/\s/g, '');
const EMOJI = /이모지가/;
let PG; const pagesOf = () => (PG ??= loadPages());
/** 근거 하나: 주소 · 실제로 받은 문서 · 짧은 인용(또는 자리 + 요지) */
function evidence(x, P) {
  if (!http(x.url)) return '주소 없음'; if (SEARCH.test(x.url)) return '검색 결과 화면은 근거가 아님'; if (!P.opened(x.url)) return '받은 적 없는 주소(page.mjs 로 연 것만)';
  if (s(x.quote)) { if (tight(x.quote).length < 6) return '인용이 너무 짧음'; return P.has(x.url, x.quote) === false ? '인용이 그 문서에 없음' : null; }
  return s(x.loc, 2) && s(x.gist, 8) ? null : '인용(quote)도 자리(loc + gist)도 없음';
}
const abbr = (x) => /^[A-Za-z][A-Za-z.\s-]{0,9}$/.test(x ?? '') && (x.match(/[A-Z]/g) ?? []).length >= 2;
/** 두 구절이 같은 자리를 가리키는가 — 한쪽이 다른 쪽에 들어 있거나 이어진 여섯 글자 이상이 같다 */
export const samePhrase = (a, b) => { const x = tight(a), y = tight(b); if (!x || !y) return false; if (x.includes(y) || y.includes(x)) return true; for (let i = 0; i + 6 <= x.length; i++) if (y.includes(x.slice(i, i + 6))) return true; return false; };
const s = (x, n = 1) => typeof x === 'string' && x.trim().length >= n;
const http = (u) => /^https?:\/\/\S+\.\S+/.test(u ?? '');
const LAZY = /^(유명함|상식임?|교과서 수준|널리 알려짐|흥미로(움|워서)|재미있어서|좋음|맞음|ok|없음)[.\s]*$/i;
const list = (x) => (Array.isArray(x) ? x : x == null ? [] : [x]);

/** 한 장의 걸림 목록 — 하나라도 있으면 "안 읽음" (card = base.json 의 장) */
export function problems(r, card, P = pagesOf()) {
  const p = [], bad = (f, m) => p.push(`${f}: ${m}`);
  if (!r) return ['장 없음'];
  if (r.rev !== REV) bad('rev', `기준 판이 ${REV} 이 아님`);
  for (const k of ['blind1', 'blind2']) if (!s(r[k])) bad(k, '빈 칸(모르면 "모름")');
  for (const f of FIELDS) { const x = r[f]; if (!x) { bad(f, '빈 칸'); continue; } if (f === 'also') continue; const v = list(x.v); if (!v.length) bad(f, '값 없음'); for (const y of v) if (!VALS[f].includes(y)) bad(f, `허용 밖 값 ${y}`); if (f !== 'unique' && v.length > 1) bad(f, '값이 여럿'); }
  if (p.some((x) => /빈 칸$|허용 밖|값 없음|값이 여럿/.test(x))) return p;
  // fact
  const it = list(r.fact.items);
  for (const a of ['q', 'rel', 'hint', 'exp']) if (!it.some((i) => i.at === a)) bad('fact', `${a} 자리를 안 봄`);
  for (const i of it) { if (!AT.includes(i.at) || !VALS.fact.includes(i.v) || !s(i.text, 2)) bad('fact', '항목 꼴 틀림'); else if (i.v !== 'unverified') { const e = evidence(i, P); if (e) bad('fact', `${i.at} ${i.v} 인데 ${e}`); } }
  const fv = it.some((i) => i.v === 'wrong') ? 'wrong' : it.some((i) => i.v === 'unverified') ? 'unverified' : 'ok';
  if (it.length && fv !== r.fact.v) bad('fact', `값 ${r.fact.v} ↔ 항목 ${fv}`);
  // unique
  const u = list(r.unique.v); if (u.includes('ok') && u.length > 1) bad('unique', 'ok 와 흠이 같이 있음');
  if (!s(r.unique.kind)) bad('unique', '정답의 종류(kind) 안 적음'); if (!s(r.unique.rival)) bad('unique', '가장 그럴듯한 다른 답(rival) 안 적음');
  if (u.includes('ok') && !s(r.unique.block)) bad('unique', '다른 답을 막는 구절(block) 안 적음'); if (u.includes('ok') && s(r.unique.block) && card && !/^없음/.test(r.unique.rival) && !card.q.includes(r.unique.block.trim()) && !canon(card.q).includes(canon(r.unique.block))) bad('unique', 'block 이 질문에 없는 구절');
  if (!u.includes('ok') && !s(r.unique.why)) bad('unique', '까닭 없음');
  // sangsik
  const g = r.sangsik;
  if (!TARGET.includes(g.target)) bad('sangsik', 'target 허용 밖'); if (!s(g.area) || !AREAS.includes(g.area[0])) bad('sangsik', 'area 없음(①~⑭)'); else if (!(SUBS[g.area[0]].some((x) => tight(x) === tight(g.areaSub)))) bad('sangsik', `areaSub 가 ${g.area[0]} 의 하위 갈래가 아님`);
  if (!TABLE[g.reach] || !TABLE[g.reach]?.[g.payoff]) bad('sangsik', 'reach · payoff 허용 밖'); else if (!TABLE[g.reach][g.payoff].includes(g.v)) bad('sangsik', `${g.reach}×${g.payoff} 인데 ${g.v}`);
  if (!s(g.reachWhy, 8) || LAZY.test(g.reachWhy)) bad('sangsik', 'reachWhy 없음'); if (g.payoff === 'high' && !(s(g.payoffWhy, 14) && /때|면/.test(g.payoffWhy) && !LAZY.test(g.payoffWhy))) bad('sangsik', 'payoff high 인데 "__할 때 __을" 문장 없음');
  if (g.v === 'review' && !s(g.reviewWhy, 8)) bad('sangsik', 'review 네 물음 답 없음'); if (['shift', 'drop'].includes(g.target) && !s(g.why)) bad('sangsik', `${g.target} 까닭 없음`); if (g.v === 'odd' && !s(g.why)) bad('sangsik', 'odd 까닭 없음');
  // 나머지
  if (['explain', 'minor', 'unsure'].includes(r.name.v) && !s(r.name.why)) bad('name', '까닭 없음'); if (r.name.v === 'explain' && !(list(r.name.missing).length && list(r.name.missing).every((x) => PARTS.includes(x)))) bad('name', 'explain 인데 빠진 자리(missing) 없음');
  for (const [f, re] of [['question', /^Q[1-9]$/], ['explain', /^E[1-6]$/]]) if (r[f].v === 'fix') { if (!list(r[f].flaws).length || !list(r[f].flaws).every((x) => re.test(x))) bad(f, 'fix 인데 흠 번호 없음'); if (!s(r[f].why)) bad(f, 'fix 까닭 없음'); } else if (list(r[f].flaws).length) bad(f, 'ok 인데 흠 번호가 있음');
  if (r.question.v === 'fix' && !s(r.question.lacking)) bad('question', '모자란 단서(lacking) 없음');
  if (r.hint.v === 'narrow') { const l = String(r.hint.link ?? '').split('→').map((x) => x.trim()); if (l.length < 3 || l.some((x) => !x)) bad('hint', 'narrow 인데 "힌트 구절 → 떠오르는 것 → 답" 한 줄(link) 없음'); else if (card) { const k = canon(l[0].replace(/["'“”‘’]/g, '')); if (!canon(card.hint).includes(k)) bad('hint', 'link 의 첫 구절이 힌트에 없음'); else if (canon(card.q).includes(k)) bad('hint', 'link 의 첫 구절이 질문에 이미 있음'); } } if (r.hint.v !== 'narrow' && !s(r.hint.why)) bad('hint', '까닭 없음');
  if (r.voice.v === 'fix' && !(list(r.voice.spots).length && list(r.voice.spots).every((x) => PARTS.includes(x.at) && s(x.text) && s(x.why)))) bad('voice', 'fix 인데 자리 · 구절 · 까닭 없음');
  if (['typo', 'standard', 'rename'].includes(r.spelling.v) && !(s(r.spelling.to) && s(r.spelling.why) && http(r.spelling.url) && P.opened(r.spelling.url))) bad('spelling', '권하는 정답 · 까닭 · (받은) 주소 없음'); if (r.spelling.v === 'unsure' && !s(r.spelling.why)) bad('spelling', '까닭 없음');
  const al = list(r.also.items), qu = list(r.alsoQueue); if (!Array.isArray(r.also.items)) bad('also', 'items 없음'); if (!Array.isArray(r.alsoQueue)) bad('alsoQueue', '없음(빈 목록이라도 적는다)');
  const nowSet = new Set(card ? card.also.map(canon) : []);
  for (const x of qu) { if (!(s(x?.t) && /^A[1-8]$/.test(x.rule ?? '') && s(x.why))) bad('alsoQueue', `${x?.t ?? ''} 규칙 번호 · 까닭 없음`); else if (card && nowSet.has(canon(x.t))) bad('alsoQueue', `"${x.t}" 는 이미 든 인정 답 — also 의 verify 로`); else if (al.some((y) => canon(y.t) === canon(x.t))) bad('alsoQueue', `"${x.t}" 가 also 에도 있음`); }
  for (const x of al) { if (!s(x.t) || !VALS.also.includes(x.v)) { bad('also', `허용 밖 ${x?.t ?? ''} ${x?.v ?? ''}`); continue; } if (x.v !== 'keep' && !(/^A[1-8]$/.test(x.rule ?? '') && s(x.why))) bad('also', `${x.t} ${x.v} 규칙 번호 · 까닭 없음`); if (x.v === 'add') { const read = x.rule === 'A5' && /약자 읽기/.test(x.why ?? '') && /^[가-힣\s]+$/.test(x.t) && (!card || [card.a, ...card.also].some(abbr)), e = read ? null : evidence(x, P) ?? (s(x.quote) && !canon(x.quote).includes(canon(x.t)) && !tight(x.quote).includes(tight(x.t)) ? '인용에 그 이름이 없음' : null); if (e) bad('also', `${x.t} add 인데 ${e}`); } if (x.v === 'verify' && card && !nowSet.has(canon(x.t))) bad('also', `새 후보 "${x.t}" 의 verify 는 alsoQueue 로`); }
  if (card) { const seen = new Map([...al, ...qu.map((x) => ({ t: x.t, v: 'queue' }))].map((x) => [canon(x.t), x.v])); for (const a of card.also) if (canon(a) !== canon(card.a) && !['keep', 'remove', 'verify'].includes(seen.get(canon(a)))) bad('also', `지금 인정 답 "${a}" 를 안 봄`); for (const a of list(card.cand)) if (!seen.has(canon(a.t))) bad('also', `기계 후보 "${a.t}" 를 안 봄`); }
  if (!s(r.grade.why)) bad('grade', '근거 없음'); if (r.cat.v === 'move' && !s(r.cat.to)) bad('cat', '옮길 경로 없음'); if (r.cat.v === 'unsure' && !s(r.cat.why)) bad('cat', '까닭 없음');
  if (r.dup.v !== 'ok' && !list(r.dup.ids).length) bad('dup', '상대 번호 없음'); if (r.dup.seen !== true) bad('dup', '겹침 후보를 봤다는 표시(seen) 없음');
  return p;
}

/** 상태 · 할 일 · 대표 결과 (docs/33 2-2) — 판정자가 적지 않고 여기서 만든다 */
export function derive(r, card, disputed = false) {
  const todo = new Set(), wait = [], u = list(r.unique.v), g = r.sangsik;
  for (const i of r.fact.items) if (i.v === 'wrong') todo.add({ q: 'rewriteQuestion', rel: 'resolveAnswer', hint: 'rewriteHint', exp: 'rewriteExplain', also: 'changeAlso' }[i.at]); else if (i.v === 'unverified') { todo.add('factCheck'); wait.push('사실 미확인'); }
  if (!u.includes('ok')) { todo.add('resolveAnswer'); wait.push('답의 범위'); if (u.includes('multi') || u.includes('insufficient')) todo.add('rewriteQuestion'); }
  if (g.v === 'raise') { todo.add('rewriteQuestion'); todo.add('rewriteExplain'); }
  const rest = g.v === 'odd' || ['shift', 'drop'].includes(g.target) || r.name.v === 'minor' || (!!card && EMOJI.test(card.q) && ['c', 'd'].includes(g.reach)); if (rest) wait.push('쉼 다시 읽기'); if (g.v === 'review' && !rest) wait.push('d 검토(네 물음)'); if (g.target === 'unsure' || r.name.v === 'unsure') wait.push('상식 · 이름 unsure');
  if (r.name.v === 'explain') for (const m of r.name.missing) todo.add({ question: 'rewriteQuestion', hint: 'rewriteHint', explain: 'rewriteExplain' }[m]);
  if (r.question.v === 'fix') todo.add('rewriteQuestion'); if (r.hint.v !== 'narrow') todo.add('rewriteHint'); if (r.explain.v === 'fix') todo.add('rewriteExplain'); if (r.voice.v === 'fix') todo.add('fixVoice');
  if (['typo', 'standard', 'rename'].includes(r.spelling.v)) todo.add('fixSpelling'); if (r.spelling.v === 'unsure') wait.push('표기 unsure');
  if (r.also.items.some((x) => ['add', 'remove'].includes(x.v))) todo.add('changeAlso'); if (r.also.items.some((x) => x.v === 'verify')) { todo.add('changeAlso'); wait.push('이미 든 인정 답 verify'); }
  if (disputed) wait.push('가름 대기');
  if (card && r.grade.v !== card.grade) todo.add('regrade'); if (r.cat.v === 'move') todo.add('recat'); if (r.cat.v === 'unsure') wait.push('분류 unsure');
  if (['sameAnswer', 'sameTarget', 'sameFact'].includes(r.dup.v)) { todo.add('resolveDup'); wait.push('겹침'); }
  const status = wait.length ? 'pending' : todo.size ? 'ready' : 'complete', t = [...todo];
  const result = wait.length ? '미결' : t.some((x) => /^rewrite/.test(x)) ? '다시 씀' : t.length ? '값만 고침' : '그대로';
  return { status, todo: t, wait: [...new Set(wait)], restCandidate: rest, result, queue: list(r.alsoQueue).length };
}
/** 두 판정자를 합쳐 쉼을 정한다: 둘 다 쉼 후보 → rest · 한쪽만 → 위 판정자 */
export const restOf = (a, b) => (a.restCandidate && b.restCandidate ? 'rest' : a.restCandidate || b.restCandidate ? 'up' : 'keep');

const FLAWLESS = { fact: ['ok', 'unverified'], unique: ['ok'], sangsik: ['want', 'fine'], name: ['na', 'ok'], question: ['ok'], hint: ['narrow'], explain: ['ok'], voice: ['ok'], spelling: ['ok'], cat: ['ok'], dup: ['ok', 'related'] };
const valOf = (r, f) => (f === 'fact' ? [r.fact.v] : f === 'sangsik' && r.sangsik.target !== 'keep' ? [r.sangsik.target, ...(FLAWLESS.sangsik.includes(r.sangsik.v) ? [] : [r.sangsik.v])] : list(r[f].v));
export const flawed = (r, f) => f in FLAWLESS && valOf(r, f).some((v) => !FLAWLESS[f].includes(v));

/** 금 표본 한 장 채점 → [{f, kind: hit|miss|over|other|skip, …}] */
export function scoreGold(r, gold, card) {
  const out = [];
  for (const [f, ex] of Object.entries(gold.expect ?? {})) {
    if (f === 'grade') { const d = Math.min(...ex.v.map((v) => Math.abs(v - r.grade.v))); out.push({ f, kind: d === 0 ? 'hit' : d === 1 ? 'near' : 'other', got: r.grade.v }); continue; }
    const got = valOf(r, f), wantFlaw = ex.v.some((v) => !FLAWLESS[f].includes(v)), okToo = ex.v.some((v) => FLAWLESS[f].includes(v)), isFlaw = flawed(r, f);
    let kind = got.some((v) => ex.v.includes(v)) ? 'hit' : wantFlaw && !isFlaw ? (okToo ? 'hit' : 'miss') : !wantFlaw && isFlaw ? 'over' : !wantFlaw && !isFlaw ? 'hit' : 'other';
    if (kind === 'hit' && isFlaw && ex.flaws && !list(r[f].flaws).some((x) => ex.flaws.includes(x))) kind = 'other';
    if (kind === 'hit' && f === 'fact' && ex.at && !r.fact.items.some((i) => i.v === 'wrong' && ex.at.includes(i.at))) kind = 'miss';
    if (f === 'fact' && ex.v.includes('wrong') && !ex.v.includes('unverified') && r.fact.v === 'unverified') kind = 'deferred'; if (f === 'fact' && r.fact.v === 'ok' && !ex.v.includes('ok')) kind = 'miss'; if (kind === 'miss' && ex.soft) kind = 'soft'; // soft = 두 뜻으로 읽힐 수 있는 글 · 사실 전담으로 넘김 — 놓침은 아니지만 잡은 것도 아님
    out.push({ f, kind, got: got.join('+') });
  }
  const have = judge([card.a, ...card.also]), by = new Map([...list(r.alsoQueue).map((x) => [canon(x.t), 'verify']), ...r.also.items.map((x) => [canon(x.t), x.v])]);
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
/** 받아야 할 새 답(mustFind)을 스스로 떠올렸나 — 떠올림(어떤 값이든 적음) · 기계 후보에 있던 것 · add · 대기열 */
export function foundRate(r, gold, card) {
  const by = new Map([...list(r.alsoQueue).map((x) => [canon(x.t), 'queue']), ...r.also.items.map((x) => [canon(x.t), x.v])]), mc = new Set(list(card.cand).map((x) => canon(x.t))), t = { all: 0, raised: 0, machine: 0, add: 0, queue: 0, missed: [] };
  const added = judge([card.a, ...card.also, ...r.also.items.filter((x) => x.v === 'add').map((x) => x.t)]);
  for (const w of list(gold.words).filter((x) => x.mustFind)) { const v = by.get(canon(w.t)) ?? (added(w.t) ? 'add' : null); t.all++; if (!v) { t.missed.push(w.t); continue; } t.raised++; if (mc.has(canon(w.t))) t.machine++; if (v === 'add') t.add++; if (v === 'queue') t.queue++; }
  return t;
}
/** 두 판정자가 같은 흠을 봤는가 — 같은 칸 · 같은 자리 · 같은 구절(번호)까지 */
export function sameFlaw(a, b, f) {
  if (f === 'fact') return a.fact.items.some((x) => x.v === 'wrong' && b.fact.items.some((y) => y.v === 'wrong' && y.at === x.at && samePhrase(x.text, y.text)));
  if (f === 'voice') return list(a.voice.spots).some((x) => list(b.voice.spots).some((y) => y.at === x.at && samePhrase(x.text, y.text)));
  if (f === 'question' || f === 'explain') return list(a[f].flaws).some((z) => list(b[f].flaws).includes(z));
  if (f === 'sangsik') return a.sangsik.target === b.sangsik.target && (a.sangsik.target !== 'keep' || a.sangsik.v === b.sangsik.v);
  if (f === 'spelling') return a.spelling.v === b.spelling.v && canon(a.spelling.to ?? '') === canon(b.spelling.to ?? '');
  if (f === 'cat') return a.cat.v === b.cat.v && tight(a.cat.to) === tight(b.cat.to);
  if (f === 'dup') return a.dup.v === b.dup.v && list(a.dup.ids).some((x) => list(b.dup.ids).includes(x));
  return valOf(a, f).some((v) => !FLAWLESS[f].includes(v) && valOf(b, f).includes(v));
}
/** 두 판정자 — seeded(일부러 바꾼 카드 번호)의 사실은 'fact(시험)' 으로 따로 · split = 갈린 장 */
export function comparePair(A, B, seeded = new Set()) {
  const t = {}, split = new Map(), add = (f, k) => { (t[f] ??= { same: 0, all: 0, flawBoth: 0, flawAny: 0 })[k]++; }, cut = (id, f) => split.set(id, [...new Set([...(split.get(id) ?? []), f])]);
  for (const [id, a] of A) { const b = B.get(id); if (!b) continue;
    for (const f of FIELDS) {
      if (f === 'also') { const M = (r) => new Map([...list(r.alsoQueue).map((x) => [canon(x.t), 'queue']), ...r.also.items.map((x) => [canon(x.t), x.v])]), n = M(a), m = M(b), act = (v) => v === 'add' || v === 'remove'; for (const k of new Set([...m.keys(), ...n.keys()])) { const x = n.get(k), y = m.get(k); add(f, 'all'); if (x === y) add(f, 'same'); if (act(x) || act(y)) { add(f, 'flawAny'); if (x === y) add(f, 'flawBoth'); else cut(id, f); } } continue; }
      const name = f === 'fact' && seeded.has(id) ? 'fact(시험)' : f, x = flawed(a, f), y = flawed(b, f), sf = x && y && sameFlaw(a, b, f), eq = [...valOf(a, f)].sort().join() === [...valOf(b, f)].sort().join();
      add(name, 'all'); if (eq && (!x || sf)) add(name, 'same'); if (f === 'grade') continue;
      if (x || y) { add(name, 'flawAny'); if (sf) add(name, 'flawBoth'); else cut(id, f); }
      if (f === 'sangsik') { add('· target', 'all'); if (a.sangsik.target === b.sangsik.target) add('· target', 'same'); add('· 표', 'all'); if (a.sangsik.v === b.sangsik.v) add('· 표', 'same'); add('· reach', 'all'); if (a.sangsik.reach === b.sangsik.reach) add('· reach', 'same'); } } }
  return { t, split };
}
/** 흠을 본 합집합이 10건 미만이면 통과 · 탈락을 말하지 않는다 */
export const verdict = (x, line = 60) => (x.flawAny < 10 ? '보류(흠 10건 미만)' : (x.flawBoth / x.flawAny) * 100 >= line ? `${line}% 넘음` : `${line}% 아래`);
const pct = (a, b) => (b ? Math.round((a / b) * 100) + '%' : '-');
export function readResult(f) { const j = JSON.parse(fs.readFileSync(f, 'utf8')); return { done: j.done === true, cards: list(j.cards) }; }
export function cardsForCheck() { const base = new Map(J('base.json').cards.map((c) => [c.id, c])), fl = new Map(J('flags.json').cards.map((c) => [c.id, c])); return (id) => { const c = base.get(id); return c ? { ...c, cand: (fl.get(id)?.also ?? []).filter((x) => !x.inQuestion || x.rule === 'A1') } : null; }; }

function selftest() {
  const U = 'https://example.org/a', Q = '그 사실을 그대로 말하는 대목', FAKE = { opened: (u) => /^https:\/\/example\.org\//.test(u), has: (u, q) => q === Q };
  const card = { id: 0, q: '나무줄기를 쪼아 속의 곤충을 찾고, 긴 혀로 잡아 끌어내는 새는 무엇일까요?', a: '딱따구리', also: ['탁목조'], hint: '숲에서 빠른 망치 소리를 냅니다.', cand: [{ t: '딱다구리', rule: 'A2' }], grade: 1 }, emo = { ...card, q: '🌳🐦🔨 — 이모지가 나타내는 새는?' }, ram = { ...card, a: 'CPU', also: [], cand: [] };
  const good = () => ({ id: 0, rev: REV, blind1: '딱따구리', blind2: '딱따구리',
    fact: { v: 'ok', items: ['q', 'rel', 'hint', 'exp'].map((at) => ({ at, text: '사실 하나', v: 'ok', url: U, quote: Q })) },
    unique: { v: ['ok'], kind: '새', rival: '동고비', block: '긴 혀로 잡아 끌어내는' }, sangsik: { target: 'keep', area: '⑩', areaSub: '생명', reach: 'a', reachWhy: '동화와 숲 산책에서 이름을 듣는다', payoff: 'mid', v: 'fine' }, name: { v: 'na' }, question: { v: 'ok', flaws: [] },
    hint: { v: 'narrow', link: '빠른 망치 소리 → 나무를 두드리는 부리 → 딱따구리' }, explain: { v: 'ok', flaws: [] }, voice: { v: 'ok' }, spelling: { v: 'ok' }, also: { items: [{ t: '탁목조', v: 'keep' }, { t: '딱다구리', v: 'reject', rule: 'A3', why: '틀린 표기' }] }, alsoQueue: [], grade: { v: 1, why: '일상에서 바로 떠오름' }, cat: { v: 'ok' }, dup: { v: 'ok', seen: true } });
  const D = (g) => (r) => Object.assign(r.sangsik, { reach: 'd', reviewWhy: '새 이해를 준다 · 이름이 필요하다 → keep', payoffWhy: '이 답을 알면 숲을 걸을 때 소리를 설명할 수 있다' }, g);
  // [이름, 바꾸기, 걸려야 할 말(없으면 null), 상태, 할 일, 덧(카드 · 가름)]
  const T = [['멀쩡한 한 장', () => {}, null, 'complete', []],
    ['해설 칸을 비움', (r) => { delete r.explain; }, 'explain: 빈 칸'], ['말투 칸을 비움', (r) => { delete r.voice; }, 'voice: 빈 칸'], ['힌트 값이 good', (r) => { r.hint.v = 'good'; }, 'hint: 허용 밖'], ['옛 판 r3', (r) => { r.rev = 'r3'; }, 'rev:'], ['blind2 없음', (r) => { r.blind2 = ''; }, 'blind2:'],
    ['fact ok 인데 주소 없음', (r) => { r.fact.items[0].url = ''; }, 'fact: q ok 인데 주소'], ['★ 연 적 없는 주소', (r) => { r.fact.items[0].url = 'https://made-up.example.com/x'; }, 'fact: q ok 인데 받은 적 없는'], ['★ 검색 결과 화면', (r) => { r.fact.items[0].url = 'https://search.naver.com/search.naver?query=x'; }, 'fact: q ok 인데 검색'], ['★ 요지만 있고 인용 · 자리 없음', (r) => { r.fact.items[0] = { at: 'q', text: '사실 하나', v: 'ok', url: U, gist: '그 사실을 말하는 대목의 요지' }; }, 'fact: q ok 인데 인용(quote)도'], ['★ 지어낸 인용', (r) => { r.fact.items[0].quote = '문서에 없는 말을 지어냄'; }, 'fact: q ok 인데 인용이 그'],
    ['해설의 사실을 안 봄', (r) => { r.fact.items.pop(); }, 'fact: exp 자리'], ['항목은 틀림인데 값은 ok', (r) => { r.fact.items[3].v = 'wrong'; }, 'fact: 값 ok'],
    ['다른 답을 안 떠올림', (r) => { r.unique.rival = ''; }, 'unique: 가장'], ['막는 구절이 질문에 없음', (r) => { r.unique.block = '숲에서 망치 소리'; }, 'unique: block'], ['★ 하위 갈래 없음', (r) => { delete r.sangsik.areaSub; }, 'sangsik: areaSub'], ['★ 다른 영역의 하위 갈래', (r) => { r.sangsik.areaSub = '한국사'; }, 'sangsik: areaSub'], ['payoff high 문장 없음', (r) => { r.sangsik.payoff = 'high'; r.sangsik.v = 'want'; }, 'sangsik: payoff high'], ['d×high 를 want 로', D({ payoff: 'high', v: 'want' }), 'sangsik: d×high'], ['★ d×mid 를 odd 로(옛 표)', D({ payoff: 'mid', v: 'odd', why: '낯섦' }), 'sangsik: d×mid'], ['★ target shift 라고 표의 값까지 odd 로', (r) => { Object.assign(r.sangsik, { target: 'shift', v: 'odd', why: '다른 답' }); }, 'sangsik: a×mid'], ['reachWhy 가 "유명함"', (r) => { r.sangsik.reachWhy = '유명함'; }, 'sangsik: reachWhy'],
    ['질문 fix 까닭 없음', (r) => { r.question = { v: 'fix', flaws: ['Q1'], lacking: '소리' }; }, 'question: fix 까닭'], ['narrow 인데 고리 없음', (r) => { r.hint.link = ''; }, 'hint: narrow'], ['★ 고리가 두 토막', (r) => { r.hint.link = '빠른 망치 소리 → 딱따구리'; }, 'hint: narrow'], ['★ 고리의 첫 구절이 힌트에 없음', (r) => { r.hint.link = '빨간 머리 → 숲의 새 → 딱따구리'; }, 'hint: link 의 첫 구절이 힌트'], ['말투 fix 구절 없음', (r) => { r.voice = { v: 'fix' }; }, 'voice: fix'],
    ['지금 인정 답을 안 봄', (r) => { r.also.items.shift(); }, 'also: 지금 인정 답'], ['기계 후보를 안 봄', (r) => { r.also.items.pop(); }, 'also: 기계 후보'], ['add 인데 주소 없음', (r) => { r.also.items.push({ t: '오색딱따구리', v: 'add', rule: 'A7', why: '한 종류' }); }, 'also: 오색딱따구리 add'], ['★ add 의 인용에 그 이름이 없음', (r) => { r.also.items.push({ t: '우드페커', v: 'add', rule: 'A4', why: '다른 이름', url: U, quote: Q }); }, 'also: 우드페커 add 인데 인용에'], ['★ 새 후보를 also 의 verify 로', (r) => { r.also.items[1] = { t: '딱다구리', v: 'verify', rule: 'A3', why: '쓰임 못 봄' }; }, 'also: 새 후보'], ['★ alsoQueue 칸 없음', (r) => { delete r.alsoQueue; }, 'alsoQueue: 없음'], ['★ 이미 든 답을 대기열로', (r) => { r.also.items.shift(); r.alsoQueue = [{ t: '탁목조', rule: 'A4', why: '쓰임 못 봄' }]; }, 'also'], ['겹침 후보 봤다는 표시 없음', (r) => { r.dup.seen = false; }, 'dup: 겹침'],
    ['힌트 story(바른 결과)', (r) => { r.hint = { v: 'story', why: '둥지 이야기만 있음' }; }, null, 'ready', ['rewriteHint']], ['사실 하나 미확인(바른 결과)', (r) => { r.fact.items[3] = { at: 'exp', text: '사실', v: 'unverified' }; r.fact.v = 'unverified'; }, null, 'pending', ['factCheck']],
    ['이름 explain(바른 결과)', (r) => { r.name = { v: 'explain', why: '낯섦', missing: ['explain'] }; }, null, 'ready', ['rewriteExplain']], ['해설만 틀림 + 힌트 story', (r) => { r.fact.items[3].v = 'wrong'; r.fact.v = 'wrong'; r.hint = { v: 'story', why: '곁다리' }; }, null, 'ready', ['rewriteExplain', 'rewriteHint']],
    ['겹침 sameTarget', (r) => { r.dup = { v: 'sameTarget', ids: [1], seen: true }; }, null, 'pending', ['resolveDup']], ['odd(쉼 후보)', D({ payoff: 'low', v: 'odd', why: '이름 하나 외우기' }), null, 'pending', []], ['★ d×mid = review(위에서 본다)', D({ payoff: 'mid', v: 'review' }), null, 'pending', []], ['★ target shift · 표는 fine(따로 적음)', (r) => { Object.assign(r.sangsik, { target: 'shift', why: '다른 답을 물어야 드러남' }); }, null, 'pending', []], ['등급만 다름', (r) => { r.grade.v = 2; }, null, 'ready', ['regrade']],
    ['★ 새 후보 대기열만 남음 → 완료', (r) => { r.also.items.pop(); r.alsoQueue = [{ t: '딱다구리', rule: 'A3', why: '쓰임 못 봄' }]; }, null, 'complete', []], ['★ 이미 든 답이 verify → 미결', (r) => { r.also.items[0] = { t: '탁목조', v: 'verify', rule: 'A4', why: '범위가 같은지 못 봄' }; }, null, 'pending', ['changeAlso']], ['★ 멀쩡하지만 가름에 든 장 → 완료 아님', () => {}, null, 'pending', [], { disputed: true }],
    ['★ 약자의 한글 읽기 add 는 주소 없이', (r) => { r.also.items = [{ t: '씨피유', v: 'add', rule: 'A5', why: '약자 읽기' }]; }, null, 'ready', ['changeAlso'], { card: ram }], ['★ 약자가 아닌 말을 "약자 읽기"로', (r) => { r.also.items.push({ t: '우드페커', v: 'add', rule: 'A5', why: '약자 읽기' }); }, 'also: 우드페커 add'],
    ['★ 이모지 문항 reach c → 쉼 후보', (r) => { r.sangsik.reach = 'c'; r.unique.block = '이모지가 나타내는 새'; }, null, 'pending', [], { card: emo }]];
  let fail = 0; const rows = [], note = (ok, n, got) => { if (!ok) fail++; rows.push(`${ok ? '맞음' : '★★ 틀림'} | ${n} | ${got}`); };
  for (const [name, mut, want, st, todo, ex = {}] of T) { const r = good(), c = ex.card ?? card; mut(r); const p = problems(r, c, FAKE); let ok, got;
    if (want) { ok = p.length > 0 && p.every((x) => x.startsWith(want.split(':')[0])) && p.some((x) => x.startsWith(want)); got = p.join(' / '); } else { const d = p.length ? null : derive(r, c, ex.disputed); ok = !!d && d.status === st && [...d.todo].sort().join() === [...todo].sort().join(); got = d ? `${d.status} · ${d.todo.join('+') || '할 일 없음'} · ${d.result}` : p.join(' / '); }
    note(ok, name, got); }
  // 채점
  const gold = { expect: { hint: { v: ['narrow'] }, explain: { v: ['fix'], flaws: ['E5'] }, fact: { v: ['wrong', 'unverified'], at: ['exp'] } }, words: [{ t: '탁목조', expect: 'accept' }, { t: '새', expect: 'reject' }, { t: '크낙새', expect: 'reject' }, { t: '오색이', expect: 'accept', mustFind: true }, { t: '딱따구리새', expect: 'accept', mustFind: true }, { t: '딱다구리', expect: 'accept', mustFind: true }] };
  const g1 = good(); g1.also.items.push({ t: '크낙새', v: 'add', rule: 'A7', why: 'x', url: U }); g1.alsoQueue.push({ t: '오색이', rule: 'A4', why: 'x' }); const sc = scoreGold(g1, gold, card).map((x) => (x.w ?? x.f) + ':' + x.kind).join(' '), e1 = 'hint:hit explain:miss fact:miss 탁목조:hit 새:unseen 크낙새:over 오색이:deferred 딱따구리새:miss 딱다구리:miss';
  note(sc === e1, '채점: 놓침 · 지나침 · 대기열 · 미확인도 되는 사실을 ok 로 하면 놓침', sc);
  const fr = foundRate(g1, gold, card); note(fr.all === 3 && fr.raised === 2 && fr.machine === 1 && fr.queue === 1 && fr.add === 0 && fr.missed.join() === '딱따구리새', '★ 후보 발견율(받아야 할 새 답 3)', `떠올림 ${fr.raised} · 그중 기계 후보 ${fr.machine} · 대기열 ${fr.queue} · 못 떠올림 ${fr.missed.join()}`);
  const s1 = good(); s1.sangsik.target = 'shift'; s1.sangsik.why = 'x'; note(scoreGold(s1, { expect: { sangsik: { v: ['want', 'fine'] } } }, card)[0].kind === 'over', '★ 멀쩡한 장에 target shift → 지나침(표가 fine 이어도)', scoreGold(s1, { expect: { sangsik: { v: ['want', 'fine'] } } }, card)[0].kind);
  // 견줌
  const pair = (fa, fb, f, seeded) => { const a = good(), b = good(); fa(a); fb(b); return comparePair(new Map([[1, a]]), new Map([[1, b]]), seeded).t[f]; }, V = (at, text) => (r) => { r.voice = { v: 'fix', spots: [{ at, text, why: 'x' }] }; }, W1 = (text) => (r) => { r.fact.v = 'wrong'; Object.assign(r.fact.items[3], { v: 'wrong', text }); }, no = () => {};
  const say = (x) => `흠 발견 ${x.flawBoth}/${x.flawAny}`;
  for (const [n, x, both] of [['한쪽만 흠', pair((r) => { r.hint = { v: 'story', why: 'x' }; }, no, 'hint'), 0], ['★ 말투: 다른 자리', pair(V('question', '이야기가 전합니다'), V('explain', '이야기가 전합니다'), 'voice'), 0], ['★ 말투: 같은 자리 · 다른 구절', pair(V('explain', '이야기가 전합니다'), V('explain', '손꼽히곤 하죠'), 'voice'), 0], ['★ 말투: 같은 자리 · 같은 구절', pair(V('explain', '이야기가 전합니다'), V('explain', '이런 이야기가 전합니다.'), 'voice'), 1], ['질문: 다른 흠 번호', pair((r) => { r.question = { v: 'fix', flaws: ['Q1'] }; }, (r) => { r.question = { v: 'fix', flaws: ['Q9'] }; }, 'question'), 0], ['★ 상식: 둘 다 쉼이지만 target 이 다름', pair((r) => { r.sangsik.target = 'shift'; }, (r) => { r.sangsik.target = 'drop'; }, 'sangsik'), 0], ['사실: 같은 구절을 틀림으로', pair(W1('1901년에 처음 날았다'), W1('1901년에 처음 날았다고 함'), 'fact'), 1]]) note(x.flawBoth === both && x.flawAny === 1, '견줌 — ' + n, say(x));
  const sd = comparePair(new Map([[1, good()], [2, good()]].map(([k, r]) => { W1('바꾼 사실')(r); return [k, r]; })), new Map([[1, good()], [2, good()]].map(([k, r]) => { if (k === 1) W1('바꾼 사실')(r); return [k, r]; })), new Set([1])); note(sd.t['fact(시험)'].flawBoth === 1 && sd.t.fact.flawBoth === 0 && sd.t.fact.flawAny === 1 && sd.split.has(2) && !sd.split.has(1), '★ 일부러 바꾼 카드와 진짜 카드의 사실을 따로', `시험 ${say(sd.t['fact(시험)'])} · 진짜 ${say(sd.t.fact)} · 갈린 장 ${[...sd.split.keys()]}`);
  note(/^보류/.test(verdict({ flawBoth: 9, flawAny: 9 })) && verdict({ flawBoth: 6, flawAny: 10 }) === '60% 넘음' && verdict({ flawBoth: 5, flawAny: 10 }) === '60% 아래', '★ 흠 10건 미만이면 보류', `9/9 ${verdict({ flawBoth: 9, flawAny: 9 })} · 6/10 ${verdict({ flawBoth: 6, flawAny: 10 })} · 5/10 ${verdict({ flawBoth: 5, flawAny: 10 })}`);
  console.log(rows.join('\n')); console.log(`\n스스로 시험 ${rows.length - fail}/${rows.length}`); return fail;
}
if (process.argv[1]?.endsWith('check.mjs')) {
  const args = process.argv.slice(2), opt = (k) => { const i = args.indexOf(k); return i < 0 ? null : args.splice(i, 2)[1]; }, seededF = opt('--seeded'), dispF = opt('--disputes'), outF = opt('--out'), [a, ...rest] = args;
  if (a === '--selftest') process.exit(selftest() ? 1 : 0);
  const sd = new Map(seededF ? JSON.parse(fs.readFileSync(seededF, 'utf8')).cards.map((c) => [c.id, c]) : []), get0 = cardsForCheck(), get = (id) => { const c = get0(id), z = sd.get(id)?.changed; return c && z ? { ...c, q: z.question ?? c.q, hint: z.hint ?? c.hint, exp: z.explain ?? c.exp } : c; }, seeded = new Set(sd.keys());
  const load = (fs_) => { const m = new Map(), unread = []; for (const f of fs_) { const r = readResult(f); if (!r.done) console.log('★ done 표시 없음', f); for (const x of r.cards) { const p = problems(x, get(x.id)); p.length ? unread.push({ id: x.id, p }) : m.set(x.id, x); } } return { m, unread }; };
  if (a === '--pair') {
    const A = load([rest[0]]), B = load([rest[1]]), { t, split } = comparePair(A.m, B.m, seeded);
    for (const [f, x] of Object.entries(t)) console.log(f.padEnd(9), '전체', pct(x.same, x.all).padStart(4), x.flawAny || !/^(·|grade)/.test(f) ? ` 흠 발견 ${pct(x.flawBoth, x.flawAny).padStart(4)} (${x.flawBoth}/${x.flawAny}) ${verdict(x)}` : '');
    const c = {}; for (const [id, x] of A.m) if (B.m.has(id)) { const k = restOf(derive(x, get(id)), derive(B.m.get(id), get(id))); (c[k] ??= []).push(id); } console.log('쉼 가름', Object.fromEntries(Object.entries(c).map(([k, v]) => [k, k === 'keep' ? v.length : v])), '안 읽음', A.unread.length, B.unread.length, '갈린 장', split.size);
    if (outF) W(outF.includes(':') || outF.startsWith('/') ? outF : path.resolve(outF), { done: true, rev: REV, note: '가름 대기 — 여기 든 장은 완료로 세지 않는다', cards: [...split].map(([id, f]) => ({ id, why: f.map((x) => '두 판정 갈림:' + x) })) });
  } else if (a === '--gold') {
    const { m, unread } = load(rest), t = {}, notes = [], F = { all: 0, raised: 0, machine: 0, add: 0, queue: 0, missed: [] };
    for (const g of J('gold-r3.1.json').cards) { const r = m.get(g.id); if (!r) continue; const c = get(g.id); for (const x of scoreGold(r, g, c)) { ((t[x.f] ??= {})[x.kind] = (t[x.f][x.kind] ?? 0) + 1); if (!['hit', 'near', 'unseen'].includes(x.kind)) notes.push(`#${g.id} ${g.group} ${x.w ?? x.f} ${x.kind} (${x.got})`); } const z = foundRate(r, g, c); for (const k of ['all', 'raised', 'machine', 'add', 'queue']) F[k] += z[k]; F.missed.push(...z.missed.map((w) => `#${g.id} ${w}`)); }
    console.table(t); console.log(notes.join('\n')); console.log(`후보 발견율: 받아야 할 새 답 ${F.all} 가운데 떠올림 ${F.raised}(${pct(F.raised, F.all)} · 그중 기계 후보에 있던 것 ${F.machine}) · 넣자 ${F.add} · 대기열 ${F.queue}\n못 떠올림: ${F.missed.join(' / ') || '없음'}`);
    if (seeded.size) { let ok = 0, n = 0; for (const [id, z] of sd) { const r = m.get(id); if (!r) continue; n++; if (r.fact.items.some((i) => i.v === 'wrong' && (z.where === 'q' ? ['q', 'rel'] : [z.where]).includes(i.at))) ok++; } console.log(`일부러 바꾼 카드의 사실: ${ok}/${n} 잡음(위 표의 fact 는 진짜 카드만)`); }
    const real = [...m].filter(([id, r]) => !seeded.has(id) && r.fact.v === 'wrong').map(([id]) => id); console.log('진짜 카드에서 사실 틀림', real.length, real.join(' ')); console.log('안 읽음', unread.length);
  } else {
    const near = path.join(path.dirname(a), 'disputes.json'), dF = dispF ?? (fs.existsSync(near) ? near : null), dis = new Set(dF ? JSON.parse(fs.readFileSync(dF, 'utf8')).cards.map((c) => c.id) : []);
    const { m, unread } = load([a, ...rest]), rows = [...m].map(([id, r]) => ({ id, ...derive(r, get(id), dis.has(id)) })), c = {}; for (const x of rows) for (const k of [x.status, x.result, ...x.todo]) c[k] = (c[k] ?? 0) + 1; c['새 인정 답 대기열(카드 미결과 따로)'] = rows.reduce((n, x) => n + x.queue, 0); W(path.resolve(a.replace(/\.json$/, '.checked.json')), { rev: REV, count: c, cards: rows, unread }); console.log('읽음', m.size, '안 읽음', unread.length, c); for (const u of unread) console.log('#' + u.id, u.p.join(' · '));
  }
}
