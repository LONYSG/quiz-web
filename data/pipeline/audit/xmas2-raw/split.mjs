// XMAS-후보.md 의 지금 글 → in-1..6.json (10장씩) — 번호 그대로
import fs from 'node:fs';
const d = 'data/pipeline/audit/xmas2-raw/';
const md = fs.readFileSync('ai-out/XMAS-후보.md', 'utf8').replace(/\r/g, '');
const all = JSON.parse(fs.readFileSync('data/pipeline/audit/xmas-raw/all.json', 'utf8'));
const cards = md.split(/\n(?=## \d+\. )/).slice(1).map((s) => {
  const h = s.match(/^## (\d+)\. (★ )?\[(.+?)\]/);
  const body = s.split('<details>')[0];
  const ans = body.match(/\*\*정답: (.+?)\*\*(?: \(인정: (.+)\))?/);
  const c = {
    no: +h[1], star: !!h[2], head: h[3],
    sameAs: s.match(/_대안 — .*?\((.+?)\)\._/)?.[1] || null,
    answer: ans[1], also: ans[2] ? ans[2].split(' · ') : [],
    question: body.match(/\*\*질문\*\* (.+)/)[1],
    hint: body.match(/\n힌트: (.+)/)[1],
    explanation: body.slice(ans.index + ans[0].length).split('- 이 문제의 맛:')[0].trim(),
    taste: body.match(/- 이 문제의 맛: (.+)/)?.[1] || '',
  };
  const a = all.find((x) => x.answer === c.answer && (c.head.includes(x.key) || x.kind !== '있는'));
  if (!a) throw new Error('짝 없음 ' + c.no);
  c.key = a.key; c.sources = a.sources;
  return c;
});
if (cards.length !== 60 || new Set(cards.map((c) => c.key)).size !== 60) throw new Error('장 수 ' + cards.length);
fs.writeFileSync(d + 'cards.json', JSON.stringify({ cards }, null, 1));
for (let i = 0; i < 6; i++) fs.writeFileSync(`${d}in-${i + 1}.json`, JSON.stringify({ cards: cards.slice(i * 10, i * 10 + 10) }, null, 1));
console.log(cards.length, cards.filter((c) => c.sameAs).length, cards.map((c) => c.no + ':' + c.key).join(' '));
