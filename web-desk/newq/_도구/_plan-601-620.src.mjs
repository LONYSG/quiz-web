// 12-22 밤 찬종 "1~3 중위 문제를 좀더 두텁고 '알가치' 높은걸로 채우자" — max(Sonnet) 조사 첫 묶음 20조각(등급 2 · 3 · 손으로 고른 칸 · 541~600 과 안 겹치게)
import { writeFileSync } from 'node:fs';
import { psql } from './_db.mjs';
const all = psql(`select g.name_ko, m.name_ko, s.name_ko from categories s join categories m on m.id = s.parent_id join categories g on g.id = m.parent_id where s.level = 3;`).split('\n').map((l) => l.split('\t'));
const find = (name) => { const [a, b] = name.includes('>') ? name.split('>') : [null, name]; const h = all.filter(([, m, s]) => s === b && (!a || m === a)); if (h.length !== 1) throw new Error(`칸 ${h.length}개: ${name}`); return h[0].join(' > '); };
const P = [
  [2, '실생활 화학', '감각기관'], [3, '빛·소리·파동', '세포·유전'], [2, '화산·지진', '나무'], [3, '우주 현상·관측', '분류·진화'], [3, '수와 연산', '혈액·면역'],
  [2, '의약품·백신', '도로·교통 체계'], [3, '재생 에너지', '네트워크·인터넷'], [2, '산업혁명기 발명', '응급처치'],
  [2, '심리 현상·효과', '경제 개념·지표'], [3, '헌법·법 개념', '근대 유럽·혁명'], [3, '사회학 개념', '제2차 세계대전'], [2, '르네상스·대항해', '불교'], [3, '철학 용어·명제', '고대 그리스·로마'],
  [2, '개항기·일제강점기', '한글 자모·맞춤법'], [3, '조선 후기', '말 유래'], [2, '명절·세시풍속', '사자성어'],
  [2, '상표가 된 상품명', '색의 상징'], [3, '조리법·조리 도구', '달력·역법'],
  [2, '영화 용어·기법', '건축 양식'], [3, '미술 사조', '음악 형식·용어'],
];
let nn = 601; const plan = P.map(([grade, a, b]) => ({ nn: String(nn++), lane: grade === 2 ? 'easy' : 'mid', grade, subs: [find(a), find(b)], why: '12-22 밤 중위(2 · 3) · 알가치 높은 것 · max 조사' }));
writeFileSync(new URL('_plan-601-620.json', import.meta.url), JSON.stringify(plan, null, 1)); console.log(plan.length);
