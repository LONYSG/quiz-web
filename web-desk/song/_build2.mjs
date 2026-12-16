// web-desk/song — 2차 조각(08~) 만들기(설계 2026-12-16 · 찬종 "노래 맞히기도 좀 많이 늘려줘. 지금 너무 부족해")
//   node web-desk/song/_build2.mjs   → 보낼것/조각-08~19.txt · 받은것/결과-NN.json(없을 때만 빈 채)
//   "이미 있는 곡" = data/minigame/song/items.json 전부(쉬는 곡 · 뺀 곡 포함) + 삭제필요.md(찬종이 지운 곡)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const D = 'C:/work/quiz-web/', H = D + 'web-desk/song/';
const j = JSON.parse(readFileSync(D + 'data/minigame/song/items.json', 'utf8'));
const items = j.items || j;
const del = readFileSync(H + '삭제필요.md', 'utf8').split('\n').filter((l) => l.startsWith('- ')).map((l) => l.slice(2).trim());
const line = (x) => `- ${x.title} — ${x.artist} (${x.year})`;
const kr = (a, b) => items.filter((x) => (x.category || '') === 'kr' && x.year >= a && x.year <= b).sort((p, q) => p.year - q.year || p.title.localeCompare(q.title)).map(line);
const P = [
  ['08', '2000~2004년에 나온 한국 노래 — 지금도 유명한 곡만(노래방 · 예능 · 밈으로 지금 20~30대가 아는 곡)', 35, kr(1995, 2004)],
  ['09', '2005~2009년에 나온 한국 노래 — 지금도 유명한 곡', 45, kr(2005, 2009)],
  ['10', '2010~2011년에 나온 한국 노래', 45, kr(2010, 2011)],
  ['11', '2012~2013년에 나온 한국 노래', 45, kr(2012, 2013)],
  ['12', '2014~2015년에 나온 한국 노래', 45, kr(2014, 2015)],
  ['13', '2016~2017년에 나온 한국 노래', 45, kr(2016, 2017)],
  ['14', '2018~2019년에 나온 한국 노래', 45, kr(2018, 2019)],
  ['15', '2020~2021년에 나온 한국 노래', 45, kr(2020, 2021)],
  ['16', '2022~2023년에 나온 한국 노래', 45, kr(2022, 2023)],
  ['17', '2024~2026년에 나온 한국 노래(연간 차트가 아직 없는 해는 월간 · 주간 차트 상위와 지금 많이 알려진 곡)', 45, kr(2024, 2026)],
  ['18', '2000년 이후 한국 드라마 · 영화 OST 와 예능 · 오디션 · 프로젝트 곡(무한도전 가요제 · 쇼미더머니 · 슈퍼스타K · 프로듀스 · 싱어게인 · 놀면 뭐하니 등 — 한국 가수가 부른 것 · 2000~2026년)', 45, kr(2000, 2026)],
  ['19', '한국에서 크게 유명한 팝 · 제이팝(2000년 이후 · 광고 · 드라마 · 예능 · 밈 · 애니메이션 주제가로 한국 20~30대가 누구나 들어 본 것 — 팝 25곡 · 제이팝 15곡 안팎)', 40, items.filter((x) => x.category !== 'kr').sort((p, q) => p.year - q.year).map(line)],
];
for (const [nn, what, n, have] of P) {
  const txt = `조각 ${nn} (2차 — 1차에서 연간 차트 맨 위는 이미 다 넣었다. 이번에는 그 **다음 층**: 연간 차트 20~100위권 · 그해 음악방송 1위 곡 · 노래방 인기곡 · 지금도 자주 들리는 곡 가운데 아래 목록에 없는 것)

기간 · 갈래: ${what}
몇 곡: ${n}곡 안팎(확실한 곡이 모자라면 적게 내도 된다 — 억지로 채우지 않는다)
"piece": "${nn}"

이미 있는 곡(넣지 말 것 — 지금 게임에 있거나 찬종이 뺀 곡 · 같은 곡의 다른 표기도 넣지 않는다):
${have.join('\n')}
${nn === '08' || nn === '19' ? '\n찬종이 지운 곡(너무 옛것 · 비주류 — 다시 넣지 않는다):\n' + del.map((l) => '- ' + l).join('\n') + '\n' : ''}`;
  writeFileSync(H + `보낼것/조각-${nn}.txt`, txt);
  const r = H + `받은것/결과-${nn}.json`; if (!existsSync(r)) writeFileSync(r, '');
  console.log(nn, have.length, '곡 있음 ·', n, '곡 겨냥');
}
