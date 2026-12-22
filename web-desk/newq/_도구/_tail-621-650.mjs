// 12-22 조각 541~600 끝에 붙이는 줄(쉬움 = 새 줄 · 등급 4 = 12-17 개념 줄 + 12-21 덧 — 조각 540 에서 그대로 옮김) · 한 번만 돌린다
import { readFileSync, writeFileSync } from 'node:fs';
const H = 'C:/work/quiz-web/web-desk/newq/보낼것/';
const old = readFileSync(H + '끝난것/조각-540.txt', 'utf8').split('\n').filter((l) => l.startsWith('- ★★ (12-17') || l.startsWith('- ★★ (12-21'));
if (old.length !== 2) throw new Error('조각 540 의 덧 두 줄을 못 찾음: ' + old.length);
const PERSON = '- (12-22 · 지시서 4절) 재료 글에 사람이 나오면 **어느 나라의 무슨 일을 한 사람인지**를 그 줄 text 에 같이 적는다(연 문서에 있는 대로) — 카드에서 "미국의 기술자 퍼시 스펜서가 …"처럼 풀어 쓴다.';
const EASY = `- ★★ (12-22 쉬움 조각 — 프로젝트의 지시서보다 이 줄이 먼저다) 친구 다섯이 해 보니 문제가 대체로 어려웠다. 이 조각은 **정말 쉬운 것**만 모은다. 정답은 초등 고학년 ~ 중학생도 아는 낱말(학교 · TV · 일상에서 누구나 들어 본 것)이다. 확인법: 20~30대 다섯 명이 한 방에 있을 때 **네 명 이상이 10초 안에** 답할 수 있나 — 망설여지면 내지 않는다.
  · **core(질문이 물을 사실)도 누구나 아는 단서**여야 한다. 정답은 쉬운데 단서가 낯선 뒷이야기뿐이면 쉬운 문제가 안 된다(지난 쉬움 묶음: 64장 중 진짜 쉬운 것은 5장 — 대부분 "뜻풀이를 읽어 주고 용어를 묻는 꼴"이거나 세대 밖 작품이었다). core = 그것 하면 누구나 떠올리는 대표 사실 · 몰랐던 뒷이야기는 story 줄에.
  · 하는 사람은 1990년대 이후에 태어났다 — 대중문화는 2000년 이후 것 중심 · 그 전 것은 누구나 아는 전설급만.
  · 쉬운 정답은 이미 게임에 많다. 위 목록에 걸리면 놀라지 말고 다음 후보로 — **10개를 못 채워도 된다(다섯 개여도 좋다).** 수를 채우려고 덜 알려진 것을 넣지 않는다.`;
for (let nn = 621; nn <= 650; nn++) {
  const f = H + `조각-${nn}.txt`; let t = readFileSync(f, 'utf8');
  if (t.includes('(12-22')) continue;
  const easy = /"lane": "easy"/.test(t);
  t = t.trimEnd() + '\n' + (easy ? EASY : old.join('\n')) + '\n' + PERSON + '\n';
  writeFileSync(f, t);
}
console.log('덧 붙임');
