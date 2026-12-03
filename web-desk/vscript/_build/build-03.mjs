// 4회~ 영상 자료 만들기(설계 2026-11-27 · 해설 새 방식) — build-02 꼴 그대로, 입력만 다르다
//   입력: 받은것/확정-NN.json(새 방식 확정 해설 · 한 글자도 안 고침) + 받은것/그림-NN-새.json(gpt 그림 지시 · 문단 = 장면)
//         + 아래 SRC(설명글 출처 = 설계가 연 문서만) + SAY(읽는 글 — 숫자 · 영문만 한글로)
//   보탬 사실은 없다 → facts 는 빈 배열(화면 글자는 해설 글에 있는 이름 · 숫자만)
//   node web-desk/vscript/_build/build-03.mjs 04
import { readFileSync, writeFileSync } from 'node:fs';
const WEB = 'C:/work/quiz-web/web-desk/vscript/';
const VID = 'C:/work/quiz-video/data/';
const rd = (p) => JSON.parse(readFileSync(p, 'utf8'));
const base = rd(VID + 'questions-3.json'); // 1회(양식 확정판)
const ledger = rd(WEB + '회차.json');
const eps = ledger.episodes || ledger;
const outNo = { '04': 6, '05': 7, '06': 8, '07': 9, '08': 10, '09': 11, '10': 12, '11': 13 };
const intro = {
  '04': '72초 동안 잡혔다가 다시는 들리지 않은 우주의 전파 이야기를 비롯해, 오늘도 다섯 문제를 준비했습니다.',
  '05': '소설 속에만 있던 주소로 진짜 편지가 쏟아진 탐정 이야기를 비롯해, 오늘도 다섯 문제를 준비했습니다.',
  '06': '망치로 내리쳐도 멀쩡한데 꼬리 끝만 꺾으면 통째로 부서지는 유리 방울 이야기를 비롯해, 오늘도 다섯 문제를 준비했습니다.',
  '07': '정면에서는 얼룩인데 옆에서 보면 해골이 되는 그림 이야기를 비롯해, 오늘도 다섯 문제를 준비했습니다.',
  '08': '도둑맞은 월드컵 트로피를 산책 나온 개가 찾아낸 이야기를 비롯해, 오늘도 다섯 문제를 준비했습니다.',
  '09': '쥐를 잡아 오랬더니 꼬리만 잘라 오고 쥐는 놓아준 도시 이야기를 비롯해, 오늘도 다섯 문제를 준비했습니다.',
  '10': '성의 높은 창밖으로 내던져지고도 셋 다 살아남은 사람들 이야기를 비롯해, 오늘도 다섯 문제를 준비했습니다.',
  '11': '사람이 원자로를 만들기 훨씬 전에 땅속에서 저절로 켜졌다 꺼지기를 되풀이한 원자로 이야기를 비롯해, 오늘도 다섯 문제를 준비했습니다.',
};
const ALSO = { 에펠탑: ['에펠 탑'], 로제타석: ['로제타 스톤', '로제타 석'], '와우! 신호': ['와우 신호', '와우! 시그널', '와우 시그널'],
  청바지: ['블루진'], 병마용: ['병마용갱'], '창백한 푸른 점': ['페일 블루 닷'], '고별 교향곡': ['고별', '하이든 교향곡 45번'], '루퍼트 왕자의 눈물': ['루퍼트의 눈물', '루퍼트 왕자의 물방울'],
  감자칩: ['포테이토칩', '감자 칩'], 파리지옥: ['파리지옥풀'], '3점식 안전벨트': ['3점식 안전띠', '삼점식 안전벨트', '3점식 벨트'], '다모클레스의 검': ['다모클레스의 칼'], 아나모르포시스: ['아나모포시스', '왜상'],
  나이키: ['NIKE', 'Nike'], 웜뱃: ['웜바트'], QR코드: ['QR 코드', '큐알코드', '큐알 코드', '정보무늬'], '줄리메 컵': ['줄리메컵', '쥘 리메 컵', '쥘리메컵', '줄리메 트로피'], 제멜바이스: ['이그나츠 제멜바이스', '젬멜바이스', '제멜바이스 이그나츠'],
  메트로놈: ['박절기'], 젠가: ['Jenga'], '코브라 효과': ['코브라효과', '코브라 이펙트'], 스윙바이: ['스윙 바이', '중력 도움', '중력도움', '중력 보조', '플라이바이'], '욕망의 길': ['희망선', '욕망선', '디자이어 패스'],
  카네이션: [], 캡차: ['CAPTCHA', '캡챠'], 전기수: [], 페트리코: ['페트리코르', 'petrichor'], '프라하 창밖 투척 사건': ['프라하 창문 투척 사건', '프라하 투척 사건', '프라하 창외 투척 사건'],
  '베를린 장벽': ['베를린장벽'], 이모지: ['에모지', 'emoji'], 벨크로: ['찍찍이', '벨크로 테이프'], '판도라의 상자': ['판도라 상자', '판도라의 항아리'], '오클로 천연원자로': ['오클로', '오클로 원자로', '오클로 천연 원자로', '오클로 자연 원자로', '오클로 자연원자로'] };
// 설명글 출처 — 2026-11-27 설계가 연 문서(각 새3.json 의 "설계 대조" 칸)
const SRC = {
  청진기: ['· Wikipedia, 「René Laennec」(라에네크 『간접 청진법』 인용 포함)'],
  에펠탑: ['· Wikipedia, 「Eiffel Tower」', '· Wikisource, 「Les artistes contre la tour Eiffel」 (Le Temps, 1887)'],
  로제타석: ['· Wikipedia, 「Rosetta Stone」', '· Wikipedia, 「Jean-François Champollion」', '· E. A. Wallis Budge, 「The Rosetta Stone」 (1893)'],
  '와우! 신호': ['· Big Ear Radio Observatory, 「Wow! Signal - 30th Anniversary Report」 (2007)', '· Wikipedia, 「Wow! signal」'],
  플로지스톤: ['· Wikipedia, 「Phlogiston theory」', '· Wikipedia, 「Antoine Lavoisier」'],
  '셜록 홈스': ['· Wikipedia, 「A Study in Scarlet」', '· Wikipedia, 「221B Baker Street」', "· Mental Floss, 「Who Answers Sherlock Holmes's Fan Mail?」"],
  로봇: ['· Wikipedia, 「Robot」', '· Wikipedia, 「R.U.R.」'],
  모노폴리: ["· Wikipedia, 「The Landlord's Game」"],
  '노시보 효과': ["· CIDRAP, 「Most side effects noted in COVID vaccine trials may be due to 'nocebo effect'」 (2022-01-19)", '· EurekAlert!, 「Placebo effect accounts for more than two-thirds of COVID-19 vaccine adverse events」 (2022-01-18)', '· BMJ, 「When I use a word . . . Nocebo」 (2026-04-24)'],
  '계획적 진부화': ['· Wikipedia, 「Phoebus cartel」'],
  // 6회 — 2026-11-28 밤 설계가 다시 연 문서(위키 본문 내려받아 구절 대조)
  청바지: ['· Wikipedia, 「Jacob W. Davis」', '· Wikipedia, 「Levi Strauss」'], // 11-29 리바이스 문장을 더하며 엶
  병마용: ['· Wikipedia, 「Terracotta Army」', '· Wikipedia, 「Yang Zhifa」'],
  '창백한 푸른 점': ['· Wikipedia, 「Pale Blue Dot」', "· NASA Science, 「Voyager 1's Pale Blue Dot」"],
  '고별 교향곡': ['· Wikipedia, 「Symphony No. 45 (Haydn)」'],
  '루퍼트 왕자의 눈물': ["· Wikipedia, 「Prince Rupert's drop」"],
  // 7회 — 2026-11-29 밤 설계가 다시 연 문서
  감자칩: ['· Wikipedia, 「Potato chips」', '· Wikipedia, 「George Speck」'],
  파리지옥: ['· Wikipedia, 「Venus flytrap」', '· Botanical Society of America, 「Dionaea muscipula - The Venus Flytrap」'],
  '3점식 안전벨트': ['· Wikipedia, 「Seat belt」', '· Wikipedia, 「Nils Bohlin」'],
  '다모클레스의 검': ['· Wikipedia, 「Sword of Damocles」'],
  아나모르포시스: ['· Wikipedia, 「Anamorphosis」', '· Wikipedia, 「The Ambassadors (Holbein)」'],
  // 8회 — 2026-11-30 밤 설계가 다시 연 문서
  나이키: ['· Wikipedia, 「Swoosh」'],
  웜뱃: ["· Georgia Institute of Technology, 「Studying Wombats' Cubic Poop」 (2019)", '· Science News, 「How wombats poop cubes」', '· Wikipedia, 「Wombat」'],
  QR코드: ['· DENSO WAVE, 「History of QR Code」', '· Wikipedia, 「QR code」', '· Wikipedia, 「Masahiro Hara」'],
  '줄리메 컵': ['· Wikipedia, 「1966 theft of the Jules Rimet Trophy」', '· Wikipedia, 「FIFA World Cup Trophy」', '· Wikipedia, 「Pickles (dog)」'],
  제멜바이스: ['· Wikipedia, 「Ignaz Semmelweis」'],
  // 9회 — 2026-12-02 설계가 다시 연 문서(원문 내려받아 문장 대조 · 못 연 해즈브로 PDF · 테네시대 글은 뺌)
  메트로놈: ['· DBNL, 「Winkel, Diederich Nicolaus」 (Nieuw Nederlandsch biografisch woordenboek, 1914)', '· Museum of Music History, 「Johann Nepomuk Maelzel (1772–1838)」', '· Oesterreichisches Musiklexikon, 「Metronom」', '· Beethoven-Haus Bonn, 「Metronom」'],
  젠가: ['· The Guardian, 「How we made Jenga」 (2015-03-30)', '· CLA, 「Jenga: The CLA member who built a gaming legacy」 (2023-06-13)', '· Jenga, 「About」', '· Wikipedia, 「Leslie Scott (game designer)」', '· Wikipedia, 「Irwin Toy」'],
  '코브라 효과': ['· Atlas Obscura, 「The Great Hanoi Rat Massacre of 1902 Did Not Go as Planned」', '· Made in China Journal, 「The Great Hanoi Rat Hunt: A Conversation with Michael G. Vann」 (2020-08-20)', '· Wikipedia, 「Perverse incentive」', '· Wikipedia, 「Great Hanoi Rat Massacre」'],
  스윙바이: ['· NASA History SP-4219, 「Voyager: The Grand Tour of Big Science」', '· NASA JPL, 「45 Years Ago: Voyager 2 Begins Its Epic Journey to the Outer Planets and Beyond」', '· NASA Science, 「Planetary Voyage」', "· NASA Science, 「NASA's Europa Clipper Zooming by Earth on Way to Jupiter's Icy Moon」 (2026-11-25)", '· PBS, 「The Farthest: The Man Behind the Mission」'],
  // 10회 — 2026-12-02 설계가 다시 연 문서(하위 에이전트가 원문 대조 = 대조-10.json · 본문을 못 연 Nature 1964 · 국가유산청 해설은 뺌)
  카네이션: ['· 한국민족문화대백과사전, 「어버이날」', '· 국가기록원, 「금주의 기록」 (2015년 5월 1주)', '· U.S. National Park Service, 「Anna Maria Jarvis」', "· Library of Congress, 「Mother's Day: Topics in Chronicling America」", "· HISTORY, 「Why the Founder of Mother's Day Turned Against It」 (2013-05-10)", "· TIME, 「The Tenacious Woman Who Helped Deliver Mother's Day to the U.S.」 (2015-05-07)", "· National Geographic, 「Mother's Day's Dark History」 (2012-05-12)", '· Wikipedia, 「Anna Jarvis」'],
  캡차: ['· Science, 「reCAPTCHA: Human-Based Character Recognition via Web Security Measures」 (2008)', '· Phys.org(카네기멜런대 보도자료), 「Computer users are digitizing books quickly and accurately with Carnegie Mellon method」 (2008-08-14)', '· Google 공식 블로그, 「Teaching computers to read: Google acquires reCAPTCHA」 (2009-09-16)'],
  전기수: ['· 한국민족문화대백과사전, 「전기수」', '· 조선왕조실록, 「정조실록 31권, 정조 14년 8월 10일」', '· 국가유산포털, 「계룡 강독사」', "· 서울신문, 「[김문이 만난사람] 고전소설 낭독하는 이 시대 '마지막 전기수' 정규헌 선생」 (2013-08-28)", "· 프레시안, 「'책을 음악적으로 읽는 풍속'에 외국인들 감탄」 (2007-11-22)"],
  페트리코: ['· CSIRO, 「The smell of rain: how our scientists invented a new word」 (2015-03-31)', '· MIT News, 「Rainfall can release aerosols, study finds」 (2015-01-14)', '· Nature Microbiology, 「Developmentally regulated volatiles geosmin and 2-methylisoborneol attract a soil arthropod to Streptomyces bacteria promoting spore dispersal」 (2020)', '· Wikipedia, 「Petrichor」'],
  '프라하 창밖 투척 사건': ['· Radio Prague International, 「Blood in Bohemia: the Second Defenestration of Prague and the window that changed Europe」', '· German History in Documents and Images, 「The War Begins—The Defenestration of Prague (May 1618)」', '· Encyclopedia.com, 「Prague, Defenestration of」', '· Wikipedia, 「Defenestrations of Prague」', '· Wikipedia, 「Bohemian Revolt」'],
  // 11회 — 2026-12-03 설계가 다시 연 문서(하위 에이전트가 원문 대조 = 대조-11.json · 대본과 어긋나는 위키 두 문서(Pandora's box · Natural nuclear fission reactor)와 못 연 문서는 뺌)
  '베를린 장벽': ['· Berlin.de, 「Opening and fall of the Berlin Wall」', '· World History Commons, 「Gunter Schabowski Press Conference」', '· Chronik der Mauer, 「Chronik 1989 (9. November 1989)」', '· Wikipedia, 「Fall of the Berlin Wall」', '· Wikipedia, 「Berlin Wall」', '· Wikipedia, 「Harald Jäger」'],
  이모지: ['· The Guardian, 「The inventor of emoji on his famous creations – and his all-time favorite」 (2016-10-27)', '· The Verge, 「How emoji conquered the world」 (2013-03-04)', '· MoMA, 「Shigetaka Kurita. Emoji. 1998-1999」', '· South China Morning Post(AP), 「Emojis: this Japanese man created them in 1998 – Apple and Google made them a global phenomenon」 (2017-09-21)', '· NTT, 「The Origin Story of Emoji: How NTT Revolutionized Communication」 (2020-03-28)', '· Wikipedia, 「Emoji」'],
  벨크로: ['· SWI swissinfo.ch, 「How a Swiss invention hooked the world」 (2007-01-04)', '· Velcro Companies, 「Our Story」', '· NASA Spinoff, 「FAQ」', '· Wikipedia, 「Velcro」', '· Wikipedia, 「George de Mestral」'],
  '판도라의 상자': ['· Perseus Digital Library, 「Hesiod, Works and Days」(Hugh G. Evelyn-White 영역, 1914)', '· Encyclopaedia Britannica, 「Pandora」', '· Wikipedia, 「Pandora」', '· Wikipedia, 「Erasmus」'],
  '오클로 천연원자로': ['· Scientific American, 「The Workings of an Ancient Nuclear Reactor」 (2009-01-26)', '· IAEA, 「Meet Oklo, the Earth’s Two-billion-year-old only Known Natural Nuclear Reactor」 (2018-08-10)', '· IAEA Bulletin, 「Oklo - A Nuclear Reactor 1800 Million Years Ago」 (1975)', '· Uspekhi Fizicheskikh Nauk, 「The Oklo natural nuclear reactor」 (1977-11)'],
  '욕망의 길': ['· 99% Invisible, 「Least Resistance: How Desire Paths Can Lead to Better Design」 (2016-01-25)', '· The State News, 「Desire paths: how the art of deviant pedestrianism shapes MSU campus」 (2023-10-18)', '· Wikipedia, 「Desire path」'],
};
// 읽는 글: [바꿀 글, 읽을 글] — 질문 · 힌트 · 해설 모두에 차례로
const SAY = {
  청진기: [['1816년', '천팔백십육 년']],
  에펠탑: [['1889년', '천팔백팔십구 년'], ['20년', '이십 년'], ['1930년', '천구백삼십 년'], ['41년', '사십일 년']],
  로제타석: [],
  '와우! 신호': [['1977년', '천구백칠십칠 년'], ['‘6EQUJ5’', '‘육 이 큐 유 제이 오’'], ['‘Wow!’', '‘와우’'], ['12초', '십이 초'], ['9를', '구를'],
    ['6에서 출발해 E, Q를 거쳐 U에서 가장 강해졌다가 J와 5로', '육에서 출발해 이, 큐를 거쳐 유에서 가장 강해졌다가 제이와 오로'], ['72초', '칠십이 초']],
  플로지스톤: [['17~18세기', '십칠, 십팔 세기']],
  '셜록 홈스': [['221B', '이백이십일 비'], ['221번지', '이백이십일 번지']],
  로봇: [['1920년', '천구백이십 년'], ['R.U.R.', '알 유 알']],
  모노폴리: [],
  '노시보 효과': [['코로나19', '코로나 일구'], ['1961년', '천구백육십일 년']],
  '계획적 진부화': [['1920년대', '천구백이십 년대']],
  청바지: [],
  병마용: [['1970년대', '천구백칠십 년대']],
  '창백한 푸른 점': [['보이저 1호', '보이저 일호']], // 11-29 영상 창이 재서 바꿈: 띄어 쓴 '일 호'는 '일'이 0.03초로 삼켜져 '이 호'로 들렸다 → 붙여 쓰면 0.1초
  '고별 교향곡': [],
  '루퍼트 왕자의 눈물': [['1660년께', '천육백육십 년께'], ['찰스 2세', '찰스 이세']],
  감자칩: [['1853년', '천팔백오십삼 년']],
  파리지옥: [],
  '3점식 안전벨트': [['3점식', '삼점식'], ['1950년대', '천구백오십 년대']],
  '다모클레스의 검': [],
  아나모르포시스: [],
  나이키: [['35달러', '삼십오 달러'], ['Just Do It', '저스트 두 잇']],
  웜뱃: [],
  QR코드: [['QR코드', '큐알코드'], ['1990년대', '천구백구십 년대']],
  '줄리메 컵': [['1966년', '천구백육십육 년']],
  제멜바이스: [['19세기', '십구 세기']],
  메트로놈: [['1817년', '천팔백십칠 년'], ['1819년', '천팔백십구 년']],
  젠가: [['1983년', '천구백팔십삼 년'], ['1986년', '천구백팔십육 년'], ['40만 세트', '사십만 세트']],
  '코브라 효과': [['1902년', '천구백이 년'], ['1센트', '일 센트']],
  스윙바이: [['1965년', '천구백육십오 년'], ['NASA', '나사'], ['10년', '십 년'], ['1977년', '천구백칠십칠 년'], ['보이저 2호', '보이저 이호'], ['1989년', '천구백팔십구 년'], ['2025년', '이천이십오 년']],
  '욕망의 길': [],
  카네이션: [['1908년', '천구백팔 년'], ['500송이', '오백 송이'], ['6년 뒤인', '육 년 뒤인'], ['1914년', '천구백십사 년'], ['5월 둘째', '오월 둘째'], ['5월만', '오월만'], ['1925년', '천구백이십오 년'],
    ['1956년부터 5월 8일', '천구백오십육 년부터 오월 팔 일'], ['1973년', '천구백칠십삼 년']],
  캡차: [['4억 4천만', '사억 사천만'], ['2009년', '이천구 년']],
  전기수: [['2008년', '이천팔 년']],
  페트리코: [['1964년', '천구백육십사 년'], ['MIT', '엠아이티']],
  '프라하 창밖 투척 사건': [['1618년 5월 23일', '천육백십팔 년 오월 이십삼 일'], ['1618년', '천육백십팔 년'], ['1609년', '천육백구 년'], ['루돌프 2세', '루돌프 이세']],
  '베를린 장벽': [['1989년 11월 9일', '천구백팔십구 년 십일월 구 일'], ['28년', '이십팔 년'], ['저녁 8시', '저녁 여덟 시'], ['TV', '티브이'], ['밤 11시 반', '밤 열한 시 반'], ['약 2만 명', '약 이만 명']],
  이모지: [['176개', '백칠십육 개'], ['1999년', '천구백구십구 년'], ['1990년대', '천구백구십 년대'], ['NTT 도코모', '엔티티 도코모'], ['12칸짜리', '열두 칸짜리'], ['emotion', '이모션'], ['2016년', '이천십육 년']],
  벨크로: [['1941년', '천구백사십일 년'], ['8년', '팔 년'], ['NASA', '나사'], ['1940년대', '천구백사십 년대']],
  '판도라의 상자': [['1508년', '천오백팔 년']],
  '오클로 천연원자로': [['약 20억 년', '약 이십억 년'], ['1972년', '천구백칠십이 년'], ['우라늄-235', '우라늄 이백삼십오'], ['0.720%', '영 점 칠이영 퍼센트'], ['0.717%', '영 점 칠일칠 퍼센트'], ['200kg', '이백 킬로그램']],
};
// ★ 찬종 2026-11-27: 읽는 글에는 기호를 넣지 않는다 — "와우! 신호"를 "와우! (쉼) 신호"로 끊어 읽었다.
//   이름(정답 · SAY 로 바꾼 낱말) 안의 기호 · 따옴표 · 괄호 · 가운뎃점을 뺀다. 문장 끝 . ! ? 와 쉼표는 둔다(억양). 화면 글(text)은 그대로.
const bare = (name) => name.replace(/[!?‘’“”"'「」『』《》〈〉()（）·]/g, '').replace(/\s{2,}/g, ' ').trim();
const plain = (ans, s) => s.split(ans).join(bare(ans))
  .replace(/[‘’“”"'「」『』《》〈〉]/g, '')
  .replace(/[()（）]/g, ' ')
  .replace(/\s*·\s*/g, ', ')
  .replace(/[ \t]{2,}/g, ' ');
const sayOf = (ans, s) => { for (const [a, b] of SAY[ans]) s = s.split(a).join(b); return plain(ans, s); };
const WD = ['일', '월', '화', '수', '목', '금', '토'];
const NUM = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
const kNum = (n) => { const t = Math.floor(n / 10), o = n % 10; return (t ? (t > 1 ? NUM[t] : '') + '십' : '') + NUM[o]; };

for (const n of process.argv.slice(2)) {
  const m = rd(WEB + `받은것/확정-${n}.json`);
  const g = rd(WEB + `받은것/그림-${n}-새.json`);
  if (!g.done) throw new Error('그림 파일 done 없음');
  const e = eps.find((x) => x.no === +n);
  const [Y, M, D] = e.date.split('-').map(Number);
  if (Y !== 2026) throw new Error('연도 읽기는 2026 만');
  const wd = WD[new Date(Date.UTC(Y, M - 1, D)).getUTCDay()];
  const label = `${String(Y).slice(2)}.${String(M).padStart(2, '0')}.${String(D).padStart(2, '0')}`;
  const dateText = `${Y}년 ${M}월 ${D}일 ${wd}요일`;
  const dateSay = `이천이십육 년 ${kNum(M)}월 ${kNum(D)} 일 ${wd}요일`;
  const dateSentence = `${dateSay}, 오늘의 상식 다섯 문제입니다.`;
  const topics = m.questions.map((q) => q.topic);
  const srcLines = [];
  const factsOut = { note: `${+n}회 — 보탬 사실 없음(2026-11-27 해설 새 방식). 화면 글자 · 숫자는 해설 글(paragraphs.text)에 있는 것만.`, questions: [] };
  const questions = m.questions.map((q) => {
    const gq = g.questions.find((x) => x.answer === q.answer);
    const paras = q.explanation.split(/\n\s*\n/).map((s) => s.trim());
    if (!gq || paras.length !== gq.scenes.length) throw new Error(`${q.answer}: 문단 ${paras.length} · 장면 ${gq?.scenes.length}`);
    const sayParas = paras.map((p) => sayOf(q.answer, p));
    const left = (s) => /[0-9A-Za-z]/.test(s.replace(/[‘’'"]/g, ''));
    for (const s of [...sayParas, sayOf(q.answer, q.question), sayOf(q.answer, q.hint)]) if (left(s)) throw new Error(`${q.answer}: 읽는 글에 숫자 · 영문 남음 — ${s.match(/.{0,12}[0-9A-Za-z].{0,12}/)[0]}`);
    srcLines.push(`${q.no}번 ${q.answer}`, ...SRC[q.answer]);
    factsOut.questions.push({ no: q.no, answer: q.answer, facts: [], conflict: [] });
    return {
      no: q.no, id: null, difficulty: q.no, category: q.topic, topic: q.topic,
      question: q.question, answer: q.answer, also: ALSO[q.answer] || [], hint: q.hint,
      explanation: paras.join('\n\n'),
      say: { question: sayOf(q.answer, q.question), hint: sayOf(q.answer, q.hint), answer: sayOf(q.answer, `정답은 ${q.answer}!`), explanation: sayParas.join('\n\n') },
      paragraphs: paras.map((text, i) => ({ no: i + 1, text, say: sayParas[i] })),
      draw: { moment: gq.moment, care: gq.care, scenes: gq.scenes.map((s, i) => ({ para: i + 1, starts: paras[i].slice(0, 18) + '…', show: s.show, ...(s.text ? { text: s.text } : {}), ...(s.icon ? { icon: s.icon } : {}), ...(s.care ? { care: s.care } : {}) })) },
      sources: [],
    };
  });
  const out = {
    note: `${+n}회 자료(설계 창 2026-11-27 · build-03 · 해설 새 방식). 양식 = 1회(questions-3.json) 그대로. 해설 = 받은것/확정-${n}.json(찬종 확정) — 한 글자도 고치지 않는다. paragraphs = 문단(장면) 단위 화면 글 text 와 읽는 글 say. draw = gpt 그림 지시(받은것/그림-${n}-새.json · 문단 하나 = 장면 하나). 보탬 사실 없음 — 화면 글자는 해설 글에 있는 이름 · 숫자만. 넘치지도 비지도 않게(큰 주인공 하나 · 글자는 이름 · 핵심 숫자 · 원어 풀이 정도 · 의성어 · 대본 되받기 글자 없음). say = 숫자 · 영문만 한글 · 빠르기 1.0.`,
    episode: {
      no: +n, date: e.date, hook: e.hook, title: e.title, noteHook: base.episode.noteHook, topics,
      opening: { text: `${dateText}, 오늘의 상식 다섯 문제입니다. ${topics.join('. ')}. 시작합니다.`, say: `${dateSentence}\n\n${topics.join('.\n\n')}.\n\n시작합니다.`, note: base.episode.opening.note, dateSentence, dateNote: base.episode.opening.dateNote },
      closing: base.episode.closing,
      dateLabel: label, dateText, dateSay, file: e.file, publishAt: e.publishAt,
      description: {
        note: base.episode.description.note,
        head: `${dateText} · 오늘의 상식`,
        intro: `${intro[n]}\n매일 다섯 문제, 답보다 재미있는 뒷이야기를 들려드립니다.`,
        sourcesHead: base.episode.description.sourcesHead, sources: srcLines,
        outro: base.episode.description.outro, hashtags: base.episode.description.hashtags, introNote: base.episode.description.introNote,
      },
    },
    questions,
  };
  if (e.file !== `오늘의 상식 ${label}`) throw new Error('파일 이름 어긋남 ' + e.file);
  writeFileSync(VID + `questions-${outNo[n]}.json`, JSON.stringify(out, null, 1) + '\n');
  writeFileSync(VID + `facts-${outNo[n]}.json`, JSON.stringify(factsOut, null, 1) + '\n');
  console.log(`${n} → questions-${outNo[n]} · ${out.episode.title} · ${dateText} · 문단 ${questions.map((q) => q.paragraphs.length).join('·')}`);
}
