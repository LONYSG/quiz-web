// 고침 묶음 입력 만들기(설계 창) — 판정 파일의 fix · 문장 없음(held) · 힌트 막힘 장을 모아 보낼것/새카드-고침-NN.json 으로
//   node web-desk/tone/_mk_fix.mjs <NN> --new <새 카드 판정.json> [--fix <앞 고침 판정.json> --prev <앞 고침 번호>] [--hint key:조각:까닭 …]
//   · --new  : 새 카드 판정(v131-newcards.json 꼴) — verdict fix 전부 + verdict ok 인데 unopenedKind 에 "문장 없음"이 있는 장(held)
//   · --fix  : 앞 고침 판정(v131-fix18.json 꼴) — verdict fix 전부(again: true) · 카드 = 받은것/새카드-고침-<prev>.json · 재료 = 보낼것/새카드-고침-<prev>.json
//   · --hint : 싣다가 힌트가 막힌 장(힌트만 고침 · held) — 카드 · 재료는 판정 파일들과 새카드/새재료에서 찾는다
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
process.chdir('C:/work/quiz-web');
const T = 'web-desk/tone/';
const J = (p) => JSON.parse(readFileSync(p, 'utf8'));
const argv = process.argv.slice(2);
const NN = argv[0];
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const hints = argv.map((a, i) => (a === '--hint' ? argv[i + 1] : null)).filter(Boolean).map((s) => { const [key, piece, ...w] = s.split(':'); return { key, piece, why: w.join(':') }; });
const clean = (c) => { const { changed, note, chunk, ...rest } = c; return rest; };

const cardCache = new Map(), matCache = new Map();
const newCard = (chunk, key) => { if (!cardCache.has(chunk)) cardCache.set(chunk, J(`${T}받은것/새카드-${chunk}.json`).cards); return cardCache.get(chunk).find((c) => c.key === key); };
const newMat = (chunk, key) => { if (!matCache.has(chunk)) matCache.set(chunk, J(`${T}보낼것/새재료-${chunk}.json`).items); return matCache.get(chunk).find((c) => c.key === key); };
const findChunk = (key) => { for (const f of readdirSync(T + '받은것').filter((f) => /^새카드-\d+\.json$/.test(f))) { const j = J(T + '받은것/' + f); if (j.cards?.some((c) => c.key === key)) return f.match(/\d+/)[0]; } return null; };

const items = [], counts = { newFix: 0, held: 0, again: 0, hint: 0 };
const pNew = opt('--new');
if (pNew) for (const v of J(pNew).cards) {
  const noLine = Object.entries(v.unopenedKind || {}).filter(([l, k]) => k === '문장 없음' && (v.unopenedUsed || []).includes(l)).map(([l]) => l);
  const isFix = v.verdict === 'fix', isHeld = v.verdict === 'ok' && noLine.length > 0;
  if (!isFix && !isHeld) continue;
  const card = newCard(v.chunk, v.key), material = newMat(v.chunk, v.key);
  if (!card || !material) throw new Error(`카드 · 재료 없음 ${v.key}`);
  const fixes = [...(v.fixes || [])];
  for (const line of noLine) {
    const rel = (v.claims || []).filter((c) => c.by === line);
    for (const c of rel) fixes.push({ field: c.where, span: '', why: `카드가 기댄 ${line} 줄의 quote 가 출처 페이지에서 확인되지 않았다(페이지는 열렸는데 그 문장이 없음). 이 줄에 기댄 구절 — ${c.where}: "${c.text}"`, right: `${line} 줄을 쓰지 않고 확인된 다른 줄로 그 칸을 다시 세운다. 다른 줄로 설 수 없으면 need`, kind: 'outside' });
  }
  if (!fixes.length) throw new Error(`고칠 곳 없음 ${v.key}`);
  items.push({ key: v.key, chunk: v.chunk, ...(isHeld ? { held: true } : {}), fixes, blind: v.blindAnswer ?? v.blind ?? null, card: clean(card), material });
  counts[isHeld ? 'held' : 'newFix']++;
}
const pFix = opt('--fix'), prev = opt('--prev');
if (pFix) {
  const got = J(`${T}받은것/새카드-고침-${prev}.json`).cards, sent = J(`${T}보낼것/새카드-고침-${prev}.json`).items;
  for (const v of J(pFix).cards) {
    if (v.verdict !== 'fix') continue;
    const card = got.find((c) => c.key === v.key), s = sent.find((c) => c.key === v.key);
    if (!card || !s) throw new Error(`앞 고침 카드 없음 ${v.key}`);
    items.push({ key: v.key, chunk: s.chunk, again: true, ...(v.held ? { held: true } : {}), fixes: (v.newFlaws || []).map(({ by, ...f }) => f), blind: v.blindAnswer ?? null, card: clean(card), material: s.material });
    counts.again++;
  }
}
for (const h of hints) {
  const chunk = findChunk(h.key); if (!chunk) throw new Error(`힌트 장 없음 ${h.key}`);
  const card = newCard(chunk, h.key), material = newMat(chunk, h.key);
  items.push({ key: h.key, chunk, held: true, hintOnly: true, fixes: [{ field: 'hint', span: card.hint, why: `힌트에 정답의 조각 "${h.piece}" 이(가) 들어 있어 싣지 못했다${h.why ? ' — ' + h.why : ''}`, right: '힌트만 같은 단서를 정답 조각 없는 말로 바꾼다(질문 · 해설은 한 글자도 안 바꾼다)', kind: 'hintblock' }], blind: null, card: clean(card), material });
  counts.hint++;
}
const keys = items.map((i) => i.key);
if (new Set(keys).size !== keys.length) throw new Error('같은 키가 두 번');
const out = `${T}보낼것/새카드-고침-${NN}.json`;
writeFileSync(out, JSON.stringify({ done: true, note: `고침-${NN} 입력 · 새 카드 fix ${counts.newFix} · 문장 없음(held) ${counts.held} · 앞 고침에서 다시 걸림(again) ${counts.again} · 힌트 막힘 ${counts.hint}`, items }, null, 1));
console.log(out, items.length, JSON.stringify(counts));
const kinds = {}; for (const i of items) for (const f of i.fixes) kinds[f.kind] = (kinds[f.kind] || 0) + 1;
console.log('갈래', JSON.stringify(kinds));
