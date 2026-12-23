// cards.json(앞 글) + fix-out + re-out patch + 인정 답 → XMAS-후보.md(번호 유지) · 새카드-xmas.json · xmas-facts.json · xmas-sources.json
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
const s = createRequire(path.resolve('shared/dist/x.js'))('./index.js');
const d = 'data/pipeline/audit/xmas2-raw/';
const rd = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const src = rd(d + 'cards.json').cards;
const fix = new Map([1, 2].flatMap((i) => rd(`${d}fix-out-${i}.json`).cards).map((c) => [c.no, c]));
const patch = new Map(['1-1', '1-2', '1-3', '2-1', '2-2', '2-3'].flatMap((i) => rd(`${d}re-out-${i}.json`).cards).filter((c) => c.verdict !== 'ok').map((c) => [c.no, c.patch]));
const ADD = { 1: ['빨강색', '적색', 'red'], 2: ['A Christmas Carol'], 5: ['징글벨스'], 8: ['눈 결정', '눈꽃'], 11: ['아이삭 뉴턴', '뉴튼'], 12: ['카피라이트'], 13: ['도널드', '도날드'], 18: ['El Nino'], 19: ['stollen'], 27: ['우편 배달원'], 29: ['포말 소화기', '거품 소화기'], 32: ['잡풀'], 34: ['암놈'], 37: ['숏케이크'], 38: ['피냐따', '피나타'], 39: ['cookie'], 40: ['꽃게'], 44: ['구텐베르그'], 46: ['Boxing Day'], 58: ['웨스트민스터 애비'], 60: ['무우'] };
const list = src.map((c) => {
  const f = fix.get(c.no) || {}, p = patch.get(c.no) || {};
  const n = { ...c, ...Object.fromEntries(['answer', 'also', 'question', 'hint', 'explanation', 'taste'].map((k) => [k, p[k] ?? f[k] ?? c[k]])) };
  n.also = [...new Set([...(n.also || []), ...(ADD[c.no] || [])])].filter((a) => a !== n.answer);
  n.changed = ['question', 'hint', 'explanation', 'answer', 'also', 'taste'].filter((k) => JSON.stringify(n[k]) !== JSON.stringify(c[k]));
  return n;
});
// 검사
const bad = [];
for (const c of list) {
  const t = s.normalizeAnswer(c.question + ' ' + c.hint);
  for (const a of [c.answer, ...c.also]) { const k = s.normalizeAnswer(a); if (k.length > 1 && t.includes(k)) bad.push(`${c.no} 샘 ${a}`); }
  const len = c.explanation.replace(/\s/g, '').length;
  if (len < 150 || len > 300) bad.push(`${c.no} 길이 ${len}`);
  if (/전합니다/.test(c.question + c.hint + c.explanation)) bad.push(`${c.no} 전합니다`);
}
console.log(bad.join('\n') || '검사 걸림 0');
const file = 'ai-out/XMAS-후보.md';
let md = fs.readFileSync(file, 'utf8').replace(/\r/g, '');
if (md.includes('12-24 새벽 고침')) throw new Error('이미 적용');
const parts = md.split(/\n(?=## \d+\. )/);
const NAME = { question: '질문', hint: '힌트', explanation: '해설', answer: '정답', also: '인정 답', taste: '맛' };
for (let i = 1; i < parts.length; i++) {
  const no = +parts[i].match(/^## (\d+)\./)[1];
  const c = list.find((x) => x.no === no), o = src.find((x) => x.no === no);
  if (!c.changed.length) continue;
  const cut = parts[i].indexOf('<details>');
  let body = cut < 0 ? parts[i] : parts[i].slice(0, cut);
  const rest = cut < 0 ? '' : parts[i].slice(cut);
  const rep = (from, to) => { if (!body.includes(from)) throw new Error(`${no} 못 찾음 ${from.slice(0, 30)}`); body = body.replace(from, () => to); };
  rep(`**질문** ${o.question}`, `**질문** ${c.question}`);
  rep(`\n힌트: ${o.hint}`, `\n힌트: ${c.hint}`);
  body = body.replace(/\*\*정답: .+/, () => `**정답: ${c.answer}**${c.also.length ? ` (인정: ${c.also.join(' · ')})` : ''}`);
  rep(o.explanation, c.explanation);
  if (o.taste) rep(`- 이 문제의 맛: ${o.taste}`, `- 이 문제의 맛: ${c.taste}`);
  parts[i] = body + rest;
}
md = parts.join('\n');
for (const c of list) { const o = src[c.no - 1]; if (c.answer !== o.answer) md = md.replace(new RegExp(`^(\\| ${c.no}(?: ★)? \\| )${o.answer} \\|`, 'm'), `$1${c.answer} |`); }
const changed = list.filter((c) => c.changed.length);
const note = `## 12-24 새벽 고침: ${changed.length}장 (번호는 그대로입니다)\n\n` + changed.map((c) => `- ${c.no}. ${c.answer} — ${c.changed.map((k) => NAME[k]).join(' · ')}`).join('\n') + '\n\n';
md = md.replace('## 한눈에 보기', note + '## 한눈에 보기');
fs.writeFileSync(file, md);
// 새카드-xmas.json
const jf = 'web-desk/tone/받은것/새카드-xmas.json';
const j = rd(jf);
const put = (t, c) => { t.also = c.also; t.question = c.question; t.hint = c.hint; t.explanation = c.explanation; };
for (const t of j.cards) { const c = list.find((x) => x.no === t.no); t.answer = c.answer; put(t, c); }
for (const c of list.filter((x) => x.key.startsWith('#') && x.changed.length)) {
  let t = j.existingFix.find((x) => x.no === c.no);
  if (!t) j.existingFix.push((t = { id: +c.key.slice(1), no: c.no }));
  put(t, c);
}
fs.writeFileSync(jf, JSON.stringify(j, null, 1));
// 확인 기록 · 출처
const fact = [1, 2, 3, 4, 5, 6].flatMap((i) => rd(`${d}fact-${i}.json`).cards);
const ff = 'data/pipeline/audit/xmas-facts.json';
const facts = rd(ff);
facts.facts = facts.facts.filter((x) => !String(x.pass).startsWith('XMAS2'));
for (const c of fact) facts.facts.push({ key: list[c.no - 1].key, pass: 'XMAS2 문장 확인(고치기 전 글)', sentences: c.sentences, note: c.note });
for (const c of list.filter((x) => x.changed.length)) facts.facts.push({ key: c.key, pass: 'XMAS2 고친 글 · 다른 눈 재확인', changed: c.changed, patched: patch.has(c.no) });
fs.writeFileSync(ff, JSON.stringify(facts, null, 1));
fs.writeFileSync('data/pipeline/audit/xmas-sources.json', JSON.stringify({ done: true, sources: list.map((c) => { const x = fact.find((y) => y.no === c.no).source || {}; return { no: c.no, key: c.key, answer: c.answer, line: `${x.site} · ${x.title} · ${x.seen} 확인`, url: x.url }; }) }, null, 1));
fs.writeFileSync(d + 'final.json', JSON.stringify({ cards: list }, null, 1));
console.log('바뀐 장', changed.length, '· 그대로', list.filter((c) => !c.changed.length).map((c) => c.no).join(','), '· 뒤 patch', [...patch.keys()].join(','));
