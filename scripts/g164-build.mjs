#!/usr/bin/env node
// G164 — 사람 이름 풀이 193장: 질문 글의 이름 앞에 "어느 나라의 무슨 일" 을 넣은 뒤 글을 만든다(DB 안 씀)
//   사용 node scripts/g164-build.mjs <cards.json> <src.json> <pages.json>   → data/pipeline/audit/g164-plan.json · 글 검사 앞뒤 견줌
import { readFileSync, writeFileSync } from 'node:fs';
import { normalizeAnswer } from '../shared/dist/index.js';
import { checkAnswerSet } from '../pipeline/lib/answer-rules.mjs';
import { blankCheck, lengthCheck, answerFragments } from '../pipeline/lib/question-checks.mjs';
import { formHit } from './form-scan.mjs';
import { checkHint } from './hint-check.mjs';
import { checkQuestion } from './question-check.mjs';
const R = (f) => JSON.parse(readFileSync(f, 'utf8'));
const [cf, sf, pf] = process.argv.slice(2);
const cards = R(cf), src = R(sf), pages = R(pf);
const pilot = new Map(R('data/pipeline/audit/g163-person-pilot.json').items.map((x) => [x.id, x]));
// id|이름~풀이(이름 바로 앞에 넣음)|…   ·  =옛>새 는 그 구절 바꿈 · 이름~ 만 있으면 앞 이름의 풀이가 함께 걸림(출처만)
const E = `342|르베리에~프랑스의 천문학자
598|로버트 레코드~웨일스의 수학자
983|하비~영국의 의사
989|헨리에타 랙스~미국 여성
1425|비야르~스페인의 건축가
1488|칼 워즈~미국의 미생물학자
1579|카르티에브레송~프랑스의 사진가
1675|니엡스~프랑스의 발명가|다게르~화가
2033|진수~서진의 관리|나관중~명나라의 소설가
2298|베어드~스코틀랜드의 발명가
2468|왕수인~명나라의 유학자
2507|에인스워스~미국의 심리학자
2815|로버트 카파~헝가리 출신의 사진가
2984|이범선~한국의 소설가|유현목~영화감독
3102|리오타르~프랑스의 철학자
3314|칼리다사~시인|아리아바타~수학자
3338|다자이 오사무~일본의 소설가
3396|바사리~이탈리아의 화가
3564|브렌던 그린~아일랜드 게임 개발자
3744|귀도 다레초~이탈리아의 수도사
4265|네이스미스~캐나다 출신의 체육 교사
4267|그라프~독일 선수
4297|클라우스 토이버~독일의 게임 디자이너
4300|=창업자 호르히>창업자인 기술자 호르히|호르히~
4321|레오 베이클랜드~벨기에 출신의 화학자
4325|무소륵스키~러시아의 작곡가|=친구 하르트만>친구인 화가 하르트만|하르트만~
4365|러스킨~영국의 미술 비평가
4366|빈센트 코네어~미국의 글꼴 디자이너
4369|요제프 그롤~독일의 양조사
4393|모리모토 시게키~프로그래머
4420|미헬스~감독
4424|갈레노스~고대 로마의 의사
4521|정석원~한국의 작곡가|=형 장호일>형인 기타리스트 장호일|장호일~
4552|손스타~밴드 체리필터의 드러머
4559|강석~방송인|김혜영~
4570|풍크~폴란드의 생화학자
4595|투리드 루가스~노르웨이의 개 훈련사
4674|로버트 레드퍼드~배우
4732|이상~한국의 시인|변동림~수필가
4874|탈레브~레바논 출신의 수필가
4886|김택용~한국의 프로게이머|마재윤~
4891|=손녀 미우치아>손녀인 디자이너 미우치아|미우치아~
4902|조 게이첸스~아이티 출신의 공격수
4980|윤이상~작곡가|이응노~화가|천상병~시인
5002|정극인~조선의 학자
5079|낸시 케리건~피겨 선수
5105|가모프~소련 출신의 물리학자
5107|헨리 위컴~영국의 탐험가
5121|데이먼 알반~영국의 가수
5188|크노로조프~소련의 언어학자
5217|알수피~페르시아의 천문학자
5240|찰리 웨이트~미국 선수
5274|팔베르크~러시아의 화학자|렘슨~미국의 화학자
5309|켄 톰프슨~미국의 컴퓨터 과학자|데니스 리치~
5351|위도슨~잉글랜드의 운동선수
5435|방총~신하
5472|하덕규~한국의 가수
5540|쿠베르탱~프랑스의 교육자
5576|숀 패닝~미국의 프로그래머|숀 파커~사업가
5589|칼 브리검~심리학자
5602|리 스트라스버그~연기 교사
5604|스타니슬랍스키~연출가
5629|쿠르티~영국 물리학자|에르베 티스~프랑스 화학자
5788|프레드 아처~사진가
5883|김원술~화랑
5958|김동원~한국의
5982|최유라~방송인
6019|마거릿 애벗~미국 선수
6050|펠더~미국의 기타리스트|조 월시~
6093|루스 웨이크필드~미국의 요리사
6258|조지프 허드슨~영국의 발명가
6271|듀랜드~영국의 상인
6311|서석준~경제 관료|이범석~외교관
6376|조르조 모로데르~이탈리아의 음악 프로듀서
6423|마르셀 마르소~프랑스의 배우
6483|호지킨~영국의 생리학자|헉슬리~
6490|척 존스~미국의 애니메이터|밥 클램핏~
6499|레이 앨런~미국 선수
6523|=창업자 하야카와>창업자인 발명가 하야카와|하야카와 도쿠지~
6580|루크 하워드~영국의 화학자
6614|윌리스 캐리어~미국의 공학자
6615|메이먼~미국의 물리학자
6675|고봉산~가수 겸 작곡가
6680|=신성일·문정숙 주연의 1966년 이만희 영화로>한국 배우 신성일·문정숙 주연의 1966년 이만희 감독 영화로|신성일~|문정숙~|이만희~
6724|버코프~미국 선수
6893|제임스~발명가
7064|스탠리 홀~미국의 심리학자
7109|해럴드 길리스~뉴질랜드 출신의 의사
7155|호러스 월폴~영국의 작가
7229|제리 양~스탠퍼드 대학원생|데이비드 파일로~
7233|스콧 팔먼~미국의 컴퓨터 과학자
7284|실번 골드먼~미국의 사업가
7287|앨릭 제프리스~영국의 유전학자
7315|전유성~희극배우
7329|플레이페어~영국의 공학자
7334|페렐만~러시아의 수학자
7413|알렉 이시고니스~자동차 디자이너
8714|퍼시 쇼~영국의 사업가
8716|프랭크 에퍼슨~미국의 발명가
8729|쿠베르탱~프랑스의 교육자
8851|릴 나스 엑스~미국의 래퍼
8859|케이트 부시~영국의 가수
8946|안제이 사프콥스키~폴란드의 작가
9020|존 보이드 던롭~스코틀랜드의 수의사
9039|포레스트 마스~미국의 사업가|브루스 머리~
9156|댄 오배넌~미국의 영화인
9159|세르조 레오네~영화감독
9166|빌리 마커스~소프트웨어 개발자|잭슨 파머~
9169|=놀 형제>미국의 프로그래머와 특수효과 전문가인 놀 형제|토머스 놀~|존 놀~
9176|자베드 카림~미국의 프로그래머
9277|알레그리~이탈리아의 사제
9533|리드 헤이스팅스~사업가|마크 랜돌프~
9568|=머큐리 우주비행사>미국의 머큐리 우주비행사|월터 시라~
9582|윌리 콘론~오스트레일리아의 개 육종가
9645|퍼루츠~오스트리아 출신의 분자생물학자
9790|월터 리드~미국의 군의관
9875|제인 제이콥스~미국의 언론인
9889|머이브리지~영국의 사진가
9917|노먼 볼로그~미국의 농학자
10015|랠프 스타인먼~캐나다의 의학자
10043|브램 코언~미국의 프로그래머
10049|앨버트 반두라~캐나다 출신의 심리학자
10157|제임스 에번스~영국 선교사
10187|들뢰즈~프랑스의 철학자
10280|폴 토머스 앤더슨~영화감독
10281|찰리 카우프먼~미국의 각본가|수전 올리언~언론인
10292|캐트멀~미국의 컴퓨터 과학자|클라크~
10513|이승현~배우|김정훈~
10529|존 케이~영국의 발명가
10620|메리 에인스워스~미국의 심리학자
10643|리베스킨트~폴란드 출신의 건축가
10739|뉴랜즈~영국의 화학자
10760|엘리엇~미국 출신의 시인
10815|에두아르 마르샹~프랑스의 극장 감독
10979|장욱제~배우|태현실~
10995|=미술가 게르트>독일의 미술가 게르트|게르트 아른츠~
11003|알렉상드르 아스트뤼크~프랑스의 영화 평론가
11155|박인량~고려의 문신|김척명~문인
11184|날스 바클리~미국의 소울 듀오
11380|레온 추아~미국의 전기공학자
11398|댄 브릭클린~미국의 공학자
11581|에드거 퍼넬 후리~웨일스의 발명가
11587|심환지~문신
11632|앤드루 로이드 웨버~영국의 작곡가|팀 라이스~작사가
11710|강대진~한국의
11741|존 화이트~화가
11793|톰 키드~스코틀랜드 선수
11847|아폴리네르~프랑스의 시인
11922|이만희~영화감독
11951|줄리언 로터~미국의 심리학자
11953|자크 라캉~프랑스의 정신분석가
12126|스노리 스투를루손~아이슬란드의 역사가
12158|=배우 제임스 두한>캐나다 배우 제임스 두한|제임스 두한~
12187|제임스 몽고메리 플래그~삽화가
12215|예스타 홀메르~육상 코치
12446|프랑크 로젠블라트~미국 심리학자
12553|쿨리~미국의 사회학자
12557|바움린드~미국의 심리학자
12567|앤설 애덤스~미국의 사진가|프레드 아처~
12573|개릿 브라운~미국의 발명가
12590|엥겔바트~미국의 공학자
12600|부르디외~프랑스의 사회학자
12634|포르스만~독일의 의사
12712|슈브뢸~프랑스의 화학자`;
const KEEP = { 9639: '질문 글에 사람 이름이 없음(한스 몬더만은 힌트에 있고 "교통 기술자"가 이미 붙음)', 3100: '"미국 철학"이 이미 질문에 있음(나라 · 분야 겹침)', 5907: '"지주 문재철" — 하는 일이 이미 있음', 7205: '창업자 · 일본 회사가 이미 있음', 10061: '"다스릴 때" · 인도가 이미 있음', 11181: '"중국 청나라 작가 포송령" — 이미 다 있음', 11258: '작사 · 작곡 · 부른 — 하는 일이 문장에 다 있음', 11477: '작사 · 작곡 · 불러 — 하는 일이 문장에 다 있음', 11921: '감독 · 각본 — 하는 일이 문장에 다 있음' };
const PAGE = { 방총: 'https://en.wikipedia.org/wiki/Three_men_make_a_tiger|방총e|0', 김척명: '|김척명|0', 고봉산: 'https://ko.wikipedia.org/wiki/하춘화|고봉산|1', 장욱제: '|장욱제|0', '잭슨 파머': 'https://en.wikipedia.org/wiki/Dogecoin|잭슨2|3', '윌리 콘론': 'https://en.wikipedia.org/wiki/Labradoodle|콘론|1', '제리 양': 'https://en.wikipedia.org/wiki/History_of_Yahoo|야후|0', '데이비드 파일로': 'https://en.wikipedia.org/wiki/History_of_Yahoo|야후|0', '해럴드 길리스': 'https://en.wikipedia.org/wiki/Harold_Gillies|길리스|1', '예스타 홀메르': 'https://en.wikipedia.org/wiki/G%C3%B6sta_Holm%C3%A9r|홀메르|0', 손스타: null };
const QAT = { 엘리엇: 'Born in St. Louis', '브루스 머리': 'It was conceived in partnership', '찰리 카우프먼': 'One of the most celebrated screenwriters' };
const ALIAS = { '메리 에인스워스': '에인스워스' };
const source = (n) => {
  if (PAGE[n]) { const [u, k, i] = PAGE[n].split('|'); const p = pages[k]; if (!p?.hits?.[i]) throw new Error('조각 없음 ' + n); return { url: u || p.url, quote: p.hits[i].replace(/\s+/g, ' ').trim() }; }
  const s = src[ALIAS[n] ?? n]; if (!s || s.missing || !s.text) throw new Error('출처 없음 ' + n); const at = QAT[n] ? s.text.indexOf(QAT[n]) : 0; if (at < 0) throw new Error('구절 없음 ' + n); return { url: s.url, quote: (at ? s.text.slice(0, 90) + ' … ' : '') + s.text.slice(at, at + 320) };
};
const byId = new Map(cards.map((c) => [c.id, c])); const items = [], keep = []; const seen = new Set();
for (const [id, p] of pilot) { const c = byId.get(id); if (c.q !== p.before) throw new Error('시범 글 다름 ' + id); seen.add(id); items.push({ id, source_ref: c.source_ref, answer: c.a, grade: c.g, before: c.q, after: p.after, names: p.names, pilot: true }); }
for (const l of E.split('\n')) {
  const [i, ...ps] = l.split('|'); const c = byId.get(+i); if (!c || seen.has(+i)) throw new Error('id ' + i); seen.add(+i);
  let q = c.q; const names = []; let last = '';
  for (const p of ps) {
    if (p[0] === '=') { const [a, b] = p.slice(1).split('>'); if (q.split(a).length !== 2) throw new Error(`${i} 구절 ${a}`); q = q.replace(a, b); last = b; continue; }
    const [n, d] = p.split('~'); if (d) { if (q.split(n).length !== 2) throw new Error(`${i} 이름 ${n} ${q.split(n).length - 1}번`); q = q.replace(n, `${d} ${n}`); last = d; }
    names.push({ name: n, desc: d || `(함께) ${last}`, ...source(n) });
  }
  items.push({ id: +i, source_ref: c.source_ref, answer: c.a, grade: c.g, before: c.q, after: q, names });
}
for (const [i, why] of Object.entries(KEEP)) { const c = byId.get(+i); if (seen.has(+i)) throw new Error('겹침 ' + i); seen.add(+i); keep.push({ id: +i, answer: c.a, question: c.q, names: c.names, why }); }
for (const c of cards) if (!seen.has(c.id)) throw new Error('빠짐 ' + c.id);
const gate = (c, q) => { const f = [], v = c.v ?? []; const L = [...q].length;
  if (!blankCheck(q, c.a).ok) f.push('빈칸'); if (!lengthCheck(q).ok) f.push('길이240'); if (L > 200) f.push('길이200'); if (!/까요\?\s*$/.test(q)) f.push('끝'); const h = formHit(q); if (h) f.push('꼴 ' + h);
  for (const b of checkAnswerSet(q, c.a, v, normalizeAnswer, {}).blocked) f.push('정답 ' + b.answer); for (const b of answerFragments(q, c.a)) f.push('조각 ' + b.frag);
  for (const b of checkHint({ hint: c.h ?? '', answer: c.a, variants: v, question: q, explanation: c.e }).block) f.push('힌트 ' + b.frag);
  const k = checkQuestion(q); for (const x of ['over70', 'over90', 'sents5', 'firstQ']) if (k[x]) f.push(x); return f; };
let bad = 0, o70 = 0;
for (const x of items) { const c = byId.get(x.id); const b = new Set(gate(c, x.before)); const nu = gate(c, x.after).filter((y) => !b.has(y)); if (nu.length) { const only = nu.every((y) => y === 'over70'); if (only) o70++; else bad++; console.log('★', x.id, x.answer, nu.join(' / '), Math.max(...checkQuestion(x.after).lens)); } }
writeFileSync('data/pipeline/audit/g164-plan.json', JSON.stringify({ round: 'G164', items, keep }, null, 1) + '\n');
console.log(`고침 ${items.length} · 그대로 ${keep.length} · 새로 걸림 ${bad} · 한 문장 70자 새로 넘음 ${o70}`);
