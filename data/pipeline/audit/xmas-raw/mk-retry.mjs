// node mk-retry.mjs <이름> <배치들> <몫(장)> — merged-<이름>.json + judge-<이름>{1,2}-{A,B} → retry-<이름>N.{json,md}
import fs from 'node:fs';
const d = 'data/pipeline/audit/xmas-raw/';
const rd = (f) => JSON.parse(fs.readFileSync(d + f, 'utf8'));
const [name, batches, size = '22'] = process.argv.slice(2);
const mat = {};
for (const b of batches.split(',')) for (const i of rd(`in-${b}.json`).items) mat[i.key] = i;
const flaws = {};
for (const h of [1, 2]) for (const e of ['A', 'B']) for (const c of rd(`judge-${name}${h}-${e}.json`).cards) (flaws[c.key] ||= []).push(...(c.flaws || []).map((f) => ({ eye: e, ...f })));
const todo = rd(`merged-${name}.json`).cards.filter((c) => (flaws[c.key] || []).length).map((c) => {
  const m = mat[c.key];
  return { key: c.key, answer: c.answer, also: c.also, grade: c.grade, question: c.question, hint: c.hint, explanation: c.explanation, taste: c.taste, flaws: flaws[c.key], material: { core: m.core, story: m.story, legend: m.legend, care: m.care } };
});
let n = 0;
for (let i = 0; i < todo.length; i += +size) {
  n++;
  fs.writeFileSync(`${d}retry-${name}${n}.json`, JSON.stringify({ cards: todo.slice(i, i + +size) }, null, 1));
  fs.writeFileSync(`${d}retry-${name}${n}.md`, `# 크리스마스 특집 카드 고치기 (XMAS · 한 번 되돌림) — gpt

## ★★ 찬종의 잣대 (모든 것보다 먼저)
` + fs.readFileSync(d + 'write-brief.md', 'utf8').split('## ★★ 찬종의 잣대 (모든 것보다 먼저)')[1].split('## 읽고 따를 것')[0].trim() + `

## 할 일
입력 \`${d}retry-${name}${n}.json\`. 두 판정자가 서로 모르게 적은 흠(\`flaws\`)이 카드마다 있다. 카드를 처음부터 다시 읽고 **옳은 흠은 고친다** · 틀렸거나 고치면 더 나빠지는 흠은 그대로 두고 \`note\` 에 까닭 한 줄. 흠이 없는 칸은 건드리지 않는다. 정답은 바꾸지 않는다(정답 자체가 문제면 status "drop" 과 까닭). 인정 답의 흠은 also 를 고쳐서.
- 지금 해설의 문장은 다른 눈이 문서를 열어 확인한 것이다. 재료(material)와 지금 글에 있는 사실만 쓴다 · 새 사실을 더하지 않는다 · 검색하지 않는다. material.story 가운데 지금 해설에 없는 것은 확인이 끝난 것이 아닐 수 있으니 꼭 필요할 때만.
- 해설: 공백 빼고 150~300자 · "~습니다" · 앞 문장과 이어지게 · 이야기 한 줄기. 영상에서 소리 내어 읽힌다. 질문 · 힌트에 정답 · 인정 답 글자 금지.

출력 \`${d}fixed-${name}${n}.json\` — {"done": true, "cards": [ {"key","also","question","hint","explanation","taste","status":"ready|drop","note"} ]} 받은 장 전부, 다 쓴 뒤 한 번에.
`);
}
console.log(todo.length, n);
