// node …/mkfix.mjs <이름> <from> <to> → fix-in-<이름>.json · fix-brief-<이름>.md
import fs from 'node:fs';
const d = 'data/pipeline/audit/xmas2-raw/';
const [name, from, to] = [process.argv[2], +process.argv[3], +process.argv[4]];
const r = (f) => { try { return JSON.parse(fs.readFileSync(d + f, 'utf8')).cards; } catch { return null; } };
const fact = [], eye = { A: [], B: [] };
for (let i = 1; i <= 6; i++) { fact.push(...(r(`fact-${i}.json`) || [])); for (const e of ['A', 'B']) eye[e].push(...(r(`eye-${i}-${e}.json`) || [])); }
const out = [], skipped = [];
for (const c of r('cards.json')) {
  if (c.no < from || c.no > to) continue;
  const f = fact.find((x) => x.no === c.no), a = eye.A.find((x) => x.no === c.no), b = eye.B.find((x) => x.no === c.no);
  if (!f || !a || !b) throw new Error('결과 없음 ' + c.no);
  const bad = f.sentences.filter((s) => s.v !== 'ok' || (s.enwikiOnly && !s.url2));
  const flaws = [...(a.flaws || []).map((x) => ({ eye: 'A', ...x })), ...(b.flaws || []).map((x) => ({ eye: 'B', ...x }))];
  const must = flaws.some((x) => x.level === 'must');
  const both = (a.flaws || []).some((x) => (b.flaws || []).some((y) => y.at === x.at));
  if (!bad.length && !must && !both) { skipped.push(c.no); continue; }
  out.push({ no: c.no, key: c.key, answer: c.answer, also: c.also, question: c.question, hint: c.hint, explanation: c.explanation, taste: c.taste,
    facts: f.sentences.map((s) => ({ at: s.at, text: s.text, v: s.v, fix: s.fix || undefined, why: s.why || undefined, quote: s.quote, quote2: s.quote2 || undefined, singleSource: (s.enwikiOnly && !s.url2) || undefined })),
    factNote: f.note || undefined, flaws });
}
fs.writeFileSync(`${d}fix-in-${name}.json`, JSON.stringify({ cards: out }, null, 1));
fs.writeFileSync(`${d}fix-brief-${name}.md`, `# 크리스마스 특집 카드 마지막 고치기 (XMAS2) — gpt

이 글은 **오늘 저녁 영상에서 소리 내어 읽힌다**. 고른 뒤 다시 확인할 시간이 없다.

## 찬종의 잣대
- 상식: "아 나도 저 상식을 알아서 어딘가에서 아는척 좀 하고 싶다".
- 정답은 딱 떨어지는 명사형 낱말 · 굳은 이름.
- 질문은 친절하고 넉넉하게 · 답을 하나로 좁히되 정답을 말해 버리지 않는다 · 진행자 말투 "~일까요?" · "~가 전합니다" · "~라고 전합니다" 금지(옛이야기는 "~라고 전해집니다").
- 힌트는 보면 답이 떠오르는 것 · 핵심을 찌르는 것 · 글자 수 힌트 금지 · 힌트 · 질문에 정답 · 인정 답 글자가 없어야 한다.
- 해설: 이야기를 끝까지("그래서 어떻게 됐나") · 한 줄기만(곁가지 금지) · 문장 하나하나가 앞뒤 문장과 이어진다 · 공백 빼고 150~300자 · "~습니다" · 널리 퍼진 설은 "이런 이야기도 전해집니다"로 딱지.

## 할 일
입력 \`${d}fix-in-${name}.json\` (${out.length}장). 장마다 \`facts\`(다른 눈이 문서를 열어 문장마다 확인한 결과 — v 가 wrong · notfound 이거나 singleSource 인 문장은 **반드시** fix 대로 고치거나 빼거나 "전해집니다" 딱지)와 \`flaws\`(읽는 눈 둘의 흠 — must 는 반드시, nice 는 고치면 나아질 때만)가 있다. 틀린 흠은 그대로 두고 note 에 까닭 한 줄.
- **사실은 facts 의 quote · quote2 · fix 에 있는 것과 지금 글에 있는 것만.** 새 사실 · 숫자 · 까닭을 더하지 않는다. 검색하지 않는다. 마무리가 없다는 흠은 quote 안에 그 뒤 이야기가 있을 때만 잇고, 없으면 그 곁가지를 덜어 내 앞에서 매듭짓는다.
- 걸리지 않은 칸 · 문장은 **글자 그대로** 둔다.
- 22번은 대표 정답을 '펠리스 나비다드'로 하고 '펠리스 나비다'를 인정 답에 둔다. 그 밖의 정답은 바꾸지 않는다.
- taste 가 단정하는 설도 같이 고친다.

출력 \`${d}fix-out-${name}.json\` — {"done": true, "cards": [ {"no","key","answer","also":[],"question","hint","explanation","taste","changed":["q|hint|exp|also|answer|taste"],"note"} ]} 받은 장 전부, 다 쓴 뒤 한 번에.
`);
console.log(name, '고칠', out.length, out.map((c) => c.no).join(','), '· 그대로', skipped.join(','));
