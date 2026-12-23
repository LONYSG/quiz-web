// 12-23 장면 조각 — 주제 지도(web-desk/newq/_지도/주제지도-NN.json)에서 조각을 만든다(docs/33 1-5 · 찬종 12-23 상식의 잣대)
//   node web-desk/newq/_도구/_scene-pieces.mjs <지도 json> <첫 조각 번호> <첫 key 숫자> [--per 4] [--states 없음,일부]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { psql } from './_db.mjs';
const [map, FROM, KEY0] = process.argv.slice(2);
const opt = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const PER = +opt('--per', 4), STATES = opt('--states', '없음,일부').split(',');
const H = 'C:/work/quiz-web/web-desk/newq/';
const j = JSON.parse(readFileSync(map, 'utf8'));
const tree = psql(`select g.name_ko, m.name_ko, string_agg(s.name_ko, ' · ' order by s.name_ko) from categories s join categories m on m.id = s.parent_id join categories g on g.id = m.parent_id where s.level = 3 group by 1, 2 order by 1, 2;`)
  .split('\n').map((l) => l.split('\t'));
const TREE = tree.map(([g, m, s]) => `  · ${g} > ${m} > [${s}]`).join('\n');
const old = readFileSync(H + '보낼것/조각-666.txt', 'utf8').split('\n');
const keepRules = old.filter((l) => /^- ★ \(12-0[1789]/.test(l) || l.startsWith('- ★ 같은 꼴'));
const plan = []; let nn = +FROM, key = +KEY0;
for (const a of j.areas) for (const s of a.subs) {
  const sc = s.scenes.filter((x) => STATES.includes(x.state));
  for (let i = 0; i < sc.length; i += PER) {
    const part = sc.slice(i, i + PER);
    if (part.length < 2 && i > 0) { /* 남은 한 장면은 앞 조각에 붙였다 */ continue; }
    if (sc.length - (i + PER) === 1) part.push(sc[i + PER]);
    const lines = part.map((x, k) => `  ${k + 1}) 장면: ${x.scene}\n     사람들이 헷갈리거나 설명하고 싶은 것: ${x.explain}${x.candidates.some((c) => c.have) ? `\n     이 장면에서 이미 게임에 있는 정답(내지 않는다): ${x.candidates.filter((c) => c.have).map((c) => c.answer).join(' · ')}` : ''}`).join('\n');
    const t = `조각 ${nn} — 새 문항 재료 10개 안팎(지시서대로 · chunk = "${nn}") · ★★ 장면 조각(12-23 새 방식): 아래 장면들에서 판다
- 영역: ${a.area} > ${s.sub}   · "lane": "sangsik"(맨 위 "grade" 는 적지 않는다 — 재료마다 gradeGuess 에 1 · 2 · 3 가운데 네가 보는 값을 적는다)
- key: n${key} 부터 차례로
- ★★ (12-23 · 찬종 — 프로젝트의 지시서 · _max-조사.md 의 "고르는 눈"보다 이 줄이 먼저다) 찬종이 한 말 그대로:
  "단순히 비율 채우려고 하지 말고 얼마나 분야별로 고른지? 알 가치가 있는지? 위주로 해줘. 실생활과 가깝거나, 사회/인간관계 네트워크에서 주요한 개념이나, 여가/취미 생활에서 흔히 접하는 개념이나, 초중고 교과과정 범위 내 지식 같은 것들이 좋아 보이는데? … 체코의 대단한 발명가 이름을 안다고 우리가 '와 상식이 많다' 라고 하지는 않아.. '별걸 다 아네' 수준인 문제가 많단 말이지. 좀더 '아 나도 저 상식을 알아서 어딘가에서 아는척 좀 하고 싶다' 라는 생각이 들 게끔 해줘."
  · 정답 낱말은 **보통 사람이 일상 · 뉴스 · 학교에서 실제로 듣거나 쓰는 말**이어야 한다. 그 분야 사람만 쓰는 용어 · 원어를 옮긴 낯선 번역어 · 학자 이름 · 법 조문 번호 · 희귀한 제도 이름 · 전문 질환 이름은 내지 않는다.
  · 정답은 딱 떨어지는 명사형 낱말 · 굳은 이름만(찬종 12-23): 문장 · 방향 · 순서 · 설명 꼴("오른쪽에서 왼쪽")과, 이어 붙였지만 사람들이 그 말로 부르지 않는 것("개봉 후 사용기간" — 공식 서류 · 표시에만 있는 이름도)은 내지 않는다.
  · 장면은 조사를 시작할 곳이다. 장면에 나온 행동 · 감정 · 물건의 이름을 그대로 묻지 않는다 — 공감 · 거절 · 흥정처럼 그 장면을 한 낱말로 바꾸면 나오는 답은 버린다. 비슷한 말 둘의 사전 뜻을 견주는 것만으로도 모자라다.
  · 재료마다 "why" 에 **답을 배운 뒤 무엇을 다르게 판단할 수 있는지**를 적는다: "흔히 ___라고 생각하지만, ___라는 조건 때문에 실제로는 ___이다" 또는 "___와 ___를 가르는 기준은 ___이다" 꼴로. 그 차이를 받치는 사실이 core 에 있어야 한다. 억지로 오해를 지어내지 않는다. 채워지지 않으면 그 후보는 버린다. 해설에서 정답 낱말을 지워도 값이 그대로 남으면(이야기만 재미있고 이름은 몰라도 되면) 그 이름을 정답으로 삼지 않는다.
  · 이미 있는 정답이 장면의 핵심을 설명하고 있으면 그 개념의 다른 번역 · 더 좁은 이름 · 주변 낱말로 자리를 채우지 않는다 — 같은 영역의 가까운 다른 장면으로 옮긴다. 같은 사실을 반대편에서 물은 두 답은 하나만 낸다.
  · gradeGuess: 1 = 초등 고학년~중학생도 익숙함 / 2 = 보통 사람이 일상에서 흔히 접함 / 3 = 뉴스 · 교과에서 접하지만 정확한 뜻은 헷갈릴 수 있음. 4 · 5 는 내지 않는다.
  · core(질문이 물을 사실)는 **질문만 읽고 답이 하나로 좁혀지는** 사실로(이웃 개념도 답이 되면 안 된다). hintIdea 는 질문과 **다른 길**로 답을 떠올리게 하는 단서 — 쓰는 장면 · 눈에 보이는 모양 · 대표 보기 · 누구나 아는 연결 고리. 연도 · 일화 같은 곁다리는 story 로.
  · ★ 법 · 제도 · 돈 · 건강(프로젝트 지시서의 "위키 먼저 · 설도 된다"보다 이 줄이 먼저다): 판단에 영향을 주는 사실은 core · hintIdea · story 모두 **그 기관의 지금 공식 자료를 직접 열어** 확인한다(국가법령정보센터 · 찾기쉬운 생활법령 · 국세청 · 금융감독원 · 고용노동부 · 질병관리청 · 국가건강정보포털 등 — 검색 결과 조각 · 속설 · 홍보 글로 대신하지 않는다).
    "care" 에 기준일 · 누구에게 해당하는지 · 결론이 달라지는 조건과 예외를 적는다. 답을 가르는 조건은 core 에도 넣는다 — 조건을 빼면 틀리거나 한 줄에 못 담으면 버린다.
    법은 원칙과 예외 · 공포일과 시행일을 가른다. 돈은 세전/세후 · 금리가 붙는 기간 · 원금 보장 여부처럼 결론을 바꾸는 조건을 확인한다(상품 추천 · 수익 보장은 다루지 않는다). 건강은 "관련이 있다"와 "원인이다"를 가르고, 출처의 '~할 수 있다 · 일부 · 위험이 높아진다'를 단정으로 바꾸지 않는다(증상 하나로 병을 정하거나 복용량 · 치료법을 정하는 문제는 내지 않는다).
    숫자 자체를 정답으로 삼지 않는다. 바뀌는 숫자는 꼭 필요할 때만 기준일과 함께.
- 팔 장면(${part.length}개 — 장면마다 몇 개라는 수는 없다. 한 장면에서 0개여도 된다 · 가까운 다른 장면에서 더 좋은 정답이 보이면 그것도 된다):
${lines}
- 재료마다 더 적을 것: "area": "${a.area}" · "areaSub": "${s.sub}" · "scene": 위 장면 번호(다른 장면이면 장면을 한 줄로) · "major" · "mid" · "sub" 는 아래 게임 분류에서 가장 맞는 칸의 이름을 **글자 그대로**:
${TREE}
- ★ 이미 게임에 있는 정답: 프로젝트의 "_있는정답.txt"(전체 목록)에 같은 대상(다른 표기 · 영어 이름 포함)이 있으면 내지 않는다 — 후보마다 꼭 찾아본다.
${keepRules.join('\n')}
- (12-22) 재료 글에 사람이 나오면 어느 나라의 무슨 일을 한 사람인지를 그 줄 text 에 같이 적는다.
- 10개를 못 채워도 된다(다섯 개여도 좋다). 수를 채우려고 덜 알려진 것을 넣지 않는다.
`;
    writeFileSync(H + `보낼것/조각-${nn}.txt`, t);
    const r = H + `받은것/결과-${nn}.json`; if (!existsSync(r)) writeFileSync(r, '');
    plan.push({ nn: String(nn), lane: 'sangsik', area: a.area, sub: s.sub, scenes: part.map((x) => x.scene), key: `n${key}` });
    nn++; key += 20;
    if (sc.length - (i + PER) === 1) i++;
  }
}
writeFileSync(H + `_도구/_plan-${FROM}-${nn - 1}.json`, JSON.stringify(plan, null, 1));
console.log(`조각 ${FROM}~${nn - 1} (${plan.length}개) · key n${KEY0}~n${key - 1}`);
for (const a of j.areas) console.log(a.area, plan.filter((p) => p.area === a.area).length);
