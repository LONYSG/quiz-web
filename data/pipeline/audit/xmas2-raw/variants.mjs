// 사람이 칠 법한 굳은 다른 이름 · 흔한 표기를 실제 판정 코드(normalizeAnswer · flexMatch · answerLoose)에 넣는다
import fs from 'node:fs';
import { createRequire } from 'node:module';
const s = createRequire(import.meta.url)('../../../../shared/dist/index.js');
const d = 'data/pipeline/audit/xmas2-raw/';
const cards = JSON.parse(fs.readFileSync(d + 'cards.json', 'utf8')).cards;
const db = JSON.parse(fs.readFileSync(d + 'db.json', 'utf8'));
const V = {1:'빨간색|빨강색|붉은색|빨간|레드|red|적색|새빨간색',2:'크리스마스 캐럴|크리스마스 캐롤|성탄 캐럴|A Christmas Carol',3:'호두까기인형|호두 까기 인형|The Nutcracker',4:'순록|루돌프 사슴|카리부|레인디어',5:'징글벨|징글 벨|징글벨즈|Jingle Bells|징글벨스',6:'울면 안돼|울면안돼|Santa Claus Is Coming to Town|산타 클로스 이즈 커밍 투 타운|산타 할아버지 우리 마을에 오시네',7:'칠면조|터키|turkey|칠면조 고기|칠면조 구이',8:'눈송이|눈 결정|눈꽃|눈 결정체|눈꽃송이|눈',9:'그리스도|그리스도|크라이스트|예수 그리스도|예수|Christ',10:'진저브레드|진저 브레드|생강빵|생강 쿠키|진저맨|gingerbread',11:'뉴턴|아이작 뉴턴|아이삭 뉴턴|뉴튼|Newton',12:'저작권|카피라이트|판권|copyright',13:'도널드 덕|도날드 덕|도널드|도날드|도널드덕|Donald Duck',14:'복권|로또|추첨 복권|크리스마스 복권|lottery',15:'크리스마스 휴전|성탄절 휴전|크리스마스 정전|성탄 휴전',16:'흥남 철수|흥남 철수 작전|흥남철수작전|흥남 대탈출',17:'라스트 크리스마스|Last Christmas|라스트크리스마스',18:'엘니뇨|엘리뇨|엘니뇨 현상|El Nino',19:'슈톨렌|슈톨런|슈톨레|스톨렌|크리스트슈톨렌|stollen',20:'염소|산양|율 염소|율보크',21:'크리스마스섬|크리스마스 섬|크리스마스 아일랜드|Christmas Island',22:'펠리스 나비다|펠리스 나비다드|펠리스 나비닫|Feliz Navidad',23:'톰 행크스|톰행크스|Tom Hanks',24:'술|알코올|음주|주류',25:'거북선|귀선|거북배',26:'야간통행금지|통금|통행금지|야간 통금|야간 통행 금지',27:'우편집배원|우편 집배원|집배원|우체부|우편배달부|우편 배달원|집배원 아저씨|우체국 직원',28:'새해|신년|설날|새 해|1월 1일',29:'소화기|소화전|분말 소화기',30:'책|도서|서적|책 선물',31:'우편번호|우편 번호|zip code',32:'잡초|잡풀|들풀|잡초 풀',33:'새|새들|조류',34:'암컷|암놈|암|여성|암컷 순록',35:'피터 팬|피터팬|Peter Pan',36:'북극권|북극선|북극|Arctic Circle',37:'쇼트케이크|숏케이크|쇼트 케이크|숏 케이크|딸기 쇼트케이크|딸기 케이크|shortcake',38:'피냐타|피냐따|피나타|piñata',39:'쿠키|과자|비스킷|cookie',40:'게|꽃게|크랩|게 요리',41:'사탕수수|사탕 수수|수수|sugarcane',42:'해적판|해적|불법 복제판|위조판|무단 복제본|불법판',43:'사설|신문 사설|논설|editorial',44:'구텐베르크|요하네스 구텐베르크|구텐베르그',45:'구상나무|구상 나무|한국 전나무|Abies koreana',46:'박싱 데이|박싱데이|복싱 데이|복싱데이|Boxing Day',47:'포인세티아|포인세치아|포인세티아꽃|포인세티어|홍성초|성탄초',48:'건포도|말린 포도|레이즌|raisin',49:'화이트 크리스마스|White Christmas|화이트크리스마스',50:'탄일종|탄일종이 땡땡땡|탄일 종',51:'파네토네|파네톤|파네토니|panettone',52:'청교도|퓨리턴|청교도들|puritan',53:'지구돋이|지구 돋이|어스라이즈|Earthrise',54:'야자수|야자나무|야자|종려나무|팜트리',55:'피클|오이 피클|오이피클|pickle',56:'NORAD|노라드|북미항공우주방위사령부|북미 항공우주 방위 사령부|북미방공사령부',57:'크리스마스 크래커|크래커|Christmas cracker|파티 크래커',58:'웨스트민스터 사원|웨스트민스터 대성당|웨스트민스터|웨스트민스터 애비',59:'델라웨어강|델라웨어 강|델라웨어|Delaware River',60:'무|무우|순무|무 조각'};
const out = cards.map((c) => {
  const row = db.find((r) => '#' + r.id === c.key);
  // 있는 카드는 실 DB 의 인정 답 · 새 문제는 후보 글의 인정 답
  const ans = row ? row.answers : [c.answer, ...c.also];
  const norms = new Set(ans.map(s.normalizeAnswer));
  const flex = s.flexAnswerSet(ans, norms);
  const set = new Set([...flex, ...s.looseAnswerSet(ans, norms, flex)]);
  const ok = [], no = [];
  for (const v of (V[c.no] || '').split('|')) (s.flexMatch(v, norms, set) ? ok : no).push(v);
  const text = s.normalizeAnswer(c.question + ' ' + c.hint);
  const leak = [...new Set([c.answer, ...c.also, ...ans])].filter((a) => text.includes(s.normalizeAnswer(a)));
  return { no: c.no, key: c.key, answer: c.answer, inDb: !!row, accepted: ans, ok, rejected: no, leak };
});
fs.writeFileSync(d + 'variants.json', JSON.stringify(out, null, 1));
for (const o of out) console.log(o.no, o.answer, o.inDb ? '[DB]' : '', 'X:', o.rejected.join(' / '), o.leak.length ? ' ★샘:' + o.leak.join(',') : '');
