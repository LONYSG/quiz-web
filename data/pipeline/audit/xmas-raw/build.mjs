// final-out → ai-out/XMAS-후보.md · web-desk/tone/받은것/새카드-xmas.json · data/pipeline/audit/xmas-facts.json
import fs from 'node:fs';
const d = 'data/pipeline/audit/xmas-raw/';
const rd = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const all = rd(d + 'all.json');
const fin = new Map([1, 2, 3].flatMap((i) => rd(`${d}final-out-${i}.json`).cards).map((c) => [String(c.key), c]));
const { PICK } = await import('./pick.mjs');
const CAT = {};
const cat = (name, keys) => keys.split(' ').forEach((k) => (CAT[k.startsWith('#') ? k : 'n' + k] = name));
cat('역사', '#1954 #5418 24800 24802 24803 24804 24806 24807');
cat('유래·풍습', '#1506 #4803 #4596 #512x 24001 24102 24600 24601 24909 24908 24904 24905 25104');
cat('노래', '#6395 24200 24201 24204 24206 24209 25004 25001');
cat('영화·책', '#512 #2535 24308 25005 25006 25007 25100 25102 25108 25109');
cat('음식', '#11435 24403 24405 24409 24401 24907 25107');
cat('한국', '#11817 24900 24901');
cat('자연·과학', '#2852 #13684 24805 25105 25106');
cat('세계', '24107 24100 24101 24605 25101 25103 24902');
const STAR = '#1954 #6395 #2852 #4803 24102 24001 24204 24200 24100 24409 24900 24901 24902 24904 25105 25103 25100 25102 24201 25109'.split(' ').map((x) => (x[0] === '#' ? x : 'n' + x));
const med = (a) => a.reduce((s, x) => s + x, 0) / a.length;
let list = PICK.map((k) => {
  const c = all.find((x) => x.key === k), f = fin.get(k);
  if (!f) throw new Error('final 없음 ' + k);
  const g = med([c.grade, ...(c.judgeGrade || [])].filter(Number.isFinite));
  const t = (key) => f[key] || c[key];
  return { ...c, question: t('question'), hint: t('hint'), explanation: t('explanation'), taste: t('taste'), also: (f.also || c.also || []).filter((a) => a !== c.answer), drop: !!f.drop, dropWhy: f.note, finalNote: f.note, changed: f.changed, gradeAvg: g, grade: Math.round(g), cat: CAT[k], star: STAR.includes(k), isStory: c.kind === '새' && !!c.story };
});
const dropped = list.filter((c) => c.drop);
list = list.filter((c) => !c.drop).sort((a, b) => a.gradeAvg - b.gradeAvg);
list.forEach((c, i) => (c.no = i + 1));
const miss = list.filter((c) => !c.cat).map((c) => c.key);
if (miss.length) console.log('갈래 없음', miss);
const src = (c) => (c.sources || []).slice(0, 3).map((s) => {
  if (typeof s !== 'string') return `${s.site || ''} · ${s.title || ''}`;
  const u = new URL(s);
  const title = u.searchParams.get('title') || decodeURIComponent(u.pathname.split('/').filter(Boolean).pop() || '').replace(/_/g, ' ');
  return `${u.hostname.replace(/^www\./, '')} · ${title.replace(/_/g, ' ') || '첫 화면'}`;
}).join(' / ');
const kind = (c) => (c.kind === '있는' ? `있는 카드 ${c.key}` : '새');
const tag = (c) => `${c.cat}${c.isStory ? ' · 이야기' : ''}`;
const starStory = list.filter((c) => c.star && c.isStory).length;
let md = `# 크리스마스 특집 문제 후보 ${list.length}장

- 쉬운 것 → 어려운 것 순서입니다. 마음에 드는 **번호**만 알려 주세요.
- ★ ${list.filter((c) => c.star).length}개는 제 추천입니다(그중 이야기 문제 ${starStory}개).
- 있는 카드 ${list.filter((c) => c.kind === '있는').length}장 · 새 문제 ${list.filter((c) => c.kind === '새').length}장 (이야기 문제 ${list.filter((c) => c.isStory).length}장)
- 등급은 1(누구나 앎) ~ 5(아주 어려움) 어림입니다.
- 게임의 다른 카드와 **정답이 같은** 새 문제는 "대안"으로 적었습니다. 게임에 실으려면 둘 중 하나만 남깁니다.

## 한눈에 보기

| 번호 | 정답 | 갈래 | 등급 | 출처 구분 |
|---|---|---|---|---|
${list.map((c) => `| ${c.no}${c.star ? ' ★' : ''} | ${c.answer} | ${tag(c)} | ${c.grade} | ${kind(c)}${c.sameAs ? ' · 대안' : ''} |`).join('\n')}

---
`;
for (const c of list) {
  md += `\n## ${c.no}. ${c.star ? '★ ' : ''}[${kind(c)} · 등급 ${c.grade} · ${tag(c)}]\n\n`;
  if (c.sameAs) md += `_대안 — 같은 정답의 카드가 이미 있습니다(${String(c.sameAs).replace('db#', '#')})._\n\n`;
  const b = c.before;
  if (b && (b.question !== c.question || b.hint !== c.hint || b.explanation !== c.explanation)) {
    md += `**고친 글 안**\n\n`;
  }
  md += `**질문** ${c.question}\n\n힌트: ${c.hint}\n\n**정답: ${c.answer}**${c.also.length ? ` (인정: ${c.also.join(' · ')})` : ''}\n\n${c.explanation}\n\n- 이 문제의 맛: ${c.taste}\n- 출처: ${src(c)}\n`;
  if (b && (b.question !== c.question || b.hint !== c.hint || b.explanation !== c.explanation)) {
    md += `\n<details><summary>지금 게임에 있는 글</summary>\n\n질문: ${b.question}\n\n힌트: ${b.hint}\n\n해설: ${b.explanation}\n\n</details>\n`;
  }
}
fs.writeFileSync('ai-out/XMAS-후보.md', md);
// 예비
const used = new Set(PICK);
const rest = all.filter((c) => !used.has(c.key) && !c.drop);
fs.writeFileSync('ai-out/XMAS-예비.md', `# 크리스마스 예비 ${rest.length}장 (후보에 안 넣은 것 · 마지막 읽기는 안 거침)\n\n보고 싶은 것이 있으면 말해 주세요.\n\n| 정답 | 질문 |\n|---|---|\n` + rest.map((c) => `| ${c.answer} | ${c.question} |`).join('\n') + '\n');
fs.writeFileSync('web-desk/tone/받은것/새카드-xmas.json', JSON.stringify({ done: true, chunk: 'xmas', cards: list.filter((c) => c.kind === '새').map((c) => ({ key: c.key, no: c.no, answer: c.answer, also: c.also, grade: c.grade, major: c.major, mid: c.mid, question: c.question, hint: c.hint, explanation: c.explanation, sources: c.sources, sameAs: c.sameAs || null, status: 'ready' })), existingFix: list.filter((c) => c.kind === '있는' && c.before && (c.before.question !== c.question || c.before.hint !== c.hint || c.before.explanation !== c.explanation)).map((c) => ({ id: +c.key.slice(1), no: c.no, also: c.also, question: c.question, hint: c.hint, explanation: c.explanation })) }, null, 1));
const facts = [];
for (let n = 1; n <= 9; n++) for (const c of rd(`${d}fact-out-${n}.json`).cards) facts.push({ key: c.id_or_key, pass: '1차 사실 확인', sentences: c.sentences });
for (const n of [1, 2, 3]) for (const c of rd(`${d}existing-${n}.review.json`).cards) facts.push({ key: '#' + c.id, pass: '있는 카드 검토', sentences: c.facts });
for (const f of ['existing-1.recheck.json', 'existing-23.recheck.json']) for (const c of rd(d + f).cards) facts.push({ key: c.id_or_key, pass: '있는 카드 고친 글 재확인', sentences: c.sentences });
for (const [key, c] of fin) facts.push({ key, pass: '마지막 읽기', changed: c.changed, drop: c.drop, note: c.note });
fs.writeFileSync('data/pipeline/audit/xmas-facts.json', JSON.stringify({ done: true, facts }, null, 1));
console.log('list', list.length, 'star', list.filter((c) => c.star).length, 'starStory', starStory, 'drop', dropped.map((c) => `${c.key} ${c.answer} ${c.dropWhy}`), 'rest', rest.length, 'changed', [...fin.values()].filter((c) => c.changed).length);
