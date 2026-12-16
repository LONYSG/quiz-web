import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const inp=R('../../../../web-desk/tone/보낼것/새카드-고침-29.json').items;
const out=new Map(R('../../../../web-desk/tone/받은것/새카드-고침-29.json').cards.map(c=>[c.key,c]));
const prev=new Map(R('../v147-newcards.json').cards.map(c=>[c.key,c]));
const meta=R('p2.meta.json');const A=R('p2A.out.json'),B=R('p2B.out.json');
const blind=new Map(meta.map(([id,key],i)=>[key,{a:A[i],b:B[i]}]));
const cls={n15150:['match','match'],n15164:['match','match'],n15169:['match','match'],n15228:['match','match'],n15243:['wide','match']};
const regrade={n15150:{grade:3,gradeWhy:'3 — 질문이 생존 · 사망률 · 기대 여명을 풀어 줘 뉴스의 통계청 "생명표"로 이어짐 · 설명→이름(V147 은 4)',worth:2,worthKind:'개념',worthWhy:'통계 개념 · 기대수명의 바탕'},
 n15164:{grade:5,gradeWhy:'5 — 날짜 · 신탁 회사 단서만 · 마이너 경제사 이름(니커보커를 질문에서 뺐다 — 한 단계 더 어렵지는 않으나 5 유지)',worth:1,worthKind:'일화',worthWhy:'연도 · 사건 세부 암기'},
 n15169:{grade:3,gradeWhy:'3 — 투자신탁 갈래를 짚어 주고 방식을 풀어 쓴 질문 · 금융 용어 설명→이름',worth:3,worthKind:'쓸모',worthWhy:'돈 관리에 쓰이는 상품'},
 n15228:{grade:3,gradeWhy:'3 — "높은 정확도로 맞히도록 만든"이 이름의 "정밀"을 풀어 줌 · 뉴스 용어 설명→이름',worth:2,worthKind:'개념',worthWhy:'군사 개념'}};
const P={ // 짚은 흠 → 고쳐졌나
 n15147:[{field:'explanation',kind:'form',fixed:true,note:'"감염자가 드문 집단의 검사 결과"로 조건을 밝히고 "양성이 나와도 대부분은 감염자가 아니었다"로 끝맺음. "드문"은 재료 text(유병률 2%)에서 온 말이고 quote 줄에는 population B 의 69명 · 20명만 있다 — 해석이 quote 와 같은 방향이라 ok'}],
 n15150:[{field:'question',kind:'unique',fixed:true,note:'질문에 "생존과 사망률을 정리하고 … 계산하는 데 쓰는 자료"가 들어가 기대수명(값)과 갈림 — 블라인드 A · B 둘 다 "생명표" · 기대수명 안 나옴'}],
 n15164:[{field:'question',kind:'answerleak',fixed:true,note:'"니커보커 신탁 회사"가 "미국의 한 신탁 회사"로 — 질문에 인정 답 낱말(니커보커) 없음 · 블라인드 A(mid) · B(high) 둘 다 1907년 공황'},{field:'explanation',kind:'form',fixed:true,note:'"금융가 J.P. 모건이 시장에 자금을 공급해 중앙은행이 할 일을 맡은 셈입니다"로 풀이 · quote("모건이 그 역할을 한 형태")와 같은 뜻'}],
 n15169:[{field:'question',kind:'unique',fixed:true,note:'"투자신탁을 운용 방식으로 나눌 때"로 갈래를 좁힘 — 블라인드 A · B 둘 다 인덱스 펀드 · ETF 안 나옴'},{field:'explanation',kind:'form',fixed:true,note:'"존 보글이 만든 초기 인덱스 펀드"로 사람 풀이 · 숫자 모두 quote 대로'}],
 n15170:[{field:'explanation',kind:'legend',fixed:true,note:'첫 계좌 유래는 "여러 이야기가 있는데, 대개 … 비롯됐다고 봅니다"로 · 이름 유래는 "~는 설명이 있습니다"로 — quote("Various narrations … most trace back")와 같은 강도. 이름 유래 대목 전체가 설로 걸림'}],
 n15187:[{field:'explanation',kind:'form',fixed:true,note:'엥겔바트 · 1968년 · 마우스 · 화면 속 창 · 한 시스템이 해설에 들어옴(한국어 위키 본문에 NLS 가 창 · 마우스 등을 처음 보여 준 시연이라고 있음 — 이 창이 페이지를 직접 열어 확인)'},{field:'also',kind:'answerleak',fixed:true,note:'인정 답 "엥겔바트의 1968년 시연" · "1968년 엥겔바트 데모" 둘 뺌 — 지금 also 는 영어 이름 하나뿐'}],
 n15190:[{field:'explanation',kind:'form',fixed:true,note:'"앤드루 티넌바움의 운영체제 미닉스" · "마이크로커널 설계"로 풀어 씀 — quote(MINIX · Tanenbaum · microkernel superior)대로 · 상대가 지지한 설계라는 말 뺌'}],
 n15202:[{field:'explanation',kind:'form',fixed:true,note:'"도"가 가리킬 앞 문장이 없던 흠이 "이름에는 우유처럼 된다는 뜻이 담겨 있습니다 → 영어 emulsion 도 젖을 짜다"로 한 줄기가 됨'}],
 n15207:[{field:'explanation',kind:'form',fixed:true,note:'주어가 정답(초우라늄 원소 — 우라늄 다음 칸부터 · 첫 원소 넵투늄)이 됨. "우라늄에 대응하는 행성이 천왕성"은 quote 밖 상식(우라늄 이름의 유래)이나 quote("Neptune follows Uranus … follows uranium")가 같은 뜻으로 이어 줌'}],
 n15209:[{field:'explanation',kind:'form',fixed:true,note:'"네빌 시지윅이 1927년에 처음 제안" · "4~6주기의 금속 · 안쪽 d · f 오비탈이 가장 바깥 s 전자에 미치는 핵의 힘을 가려 주지 못해 s 전자 두 개가 더 단단히 붙들린다" — 영어 위키 본문(inert-pair effect 문서) 직접 확인: 4~6주기 · shield · "more tightly held" 있음'}],
 n15210:[{field:'explanation',kind:'form',fixed:false,note:'앞 판이 짚은 "라이너스 폴링" 사람 풀이(화학자)가 해설 어디에도 없다 — 문장 순서만 바뀜(1932년을 앞으로 · "전기 음성도를 수치로 매기는 방법"). 폴링이 무엇을 한 사람인지는 문장에서 읽히나 누구인지 한마디는 여전히 없음'}],
 n15227:[{field:'explanation',kind:'form',fixed:true,note:'"네트워크 중심전을 설명한 책은"(어느 책인지 모름)이 "네트워크 중심전 이론은 … 실마리를 얻었습니다"로 — quote 의 "This book"(1999 년 책)을 이론으로 옮긴 것이라 뜻은 같다'}],
 n15228:[{field:'question',kind:'unique',fixed:true,note:'"지정한 목표 지점을 높은 정확도로 맞히도록 만든 미사일이나 포탄을 통틀어"로 정밀의 갈래를 질문에 넣음 — 블라인드 A · B 둘 다 정밀 유도 무기 · 유도탄 안 나옴'}],
 n15243:[{field:'hint',kind:'unique',fixed:true,note:'칼 이야기를 빼고 "전투 의무의 대가로 가문 대대로 보수를 받았다"로 — 이웃 폐도령이 아니라 질록 처분을 가리킴(블라인드 B 질록 처분). 질문만(A)은 "금록공채"(채권 쪽)로 답해 질문의 "조치"를 놓침 — 약한 note'},{field:'explanation',kind:'form',fixed:true,note:'"사족"이 "옛 무사들"로 통일'}],
 n15247:[{field:'explanation',kind:'outside',fixed:true,note:'quote 밖의 해석 문장("소비와 생산이 그만큼 중요하다고 본 겁니다")을 빼고 "스와라지의 영혼 · 스와라지는 스스로 다스린다는 뜻"만 남김 — 두 문장이 짧으나 끝맺음 됨'}]};
const NEWF={n15164:[{field:'hint',kind:'hintblock',span:'국법은행과 주법은행의 자산보다',why:'checkHint block: 힌트의 "은행"이 인정 답 "1907년 은행 패닉" · "1907년 은행 공황"의 두 글자 조각(partial frag 은행). V147 의 block("위기")은 풀렸지만 다른 조각에서 다시 막힘(warn: 7년 — 1897년 ⊃ 1907년 조각)',right:'힌트의 "은행"을 "금융기관"처럼 바꾸거나 인정 답에서 "1907년 은행 패닉 · 1907년 은행 공황"을 뺀다(재료 core 가 "1907년 은행 패닉"을 별칭으로 적었다 — 둘 중 하나)'}]};
const NOTE={
 n15147:'해설 둘째 문장 끝 "20명뿐이었습니다 · 대부분은 감염자가 아니었던 겁니다"는 69명 가운데 20명이 감염자라는 숫자의 풀이라 quote 범위 안.',
 n15150:'질문의 "생존과 사망률"이 인정 답 "사망생존표 · 사망표"의 낱말과 겹치나 정의를 말한 것이고 정답 "생명표" 글자는 아님 — 약한 note.',
 n15164:'질문의 날짜 단서 "10월 22일"만으로 1907년 공황으로 가는 사람이 적을 수 있다(블라인드 A 는 mid) — 판정은 그대로. 새 힌트("1897년부터 10년")는 quote(1897년에서 10년 동안 244% · 97%)와 같다. 단 위 newFlaws: 힌트 게이트 block.',
 n15169:'V147 이 짚은 보글 풀이 · ETF 구분 모두 고쳐짐. 해설 "존 보글이 만든 초기 인덱스 펀드"는 quote 의 "it" = First Index Investment Trust 를 옮긴 것.',
 n15170:'V147 이 권한 대표 표기 "유러달러" 맞바꿈은 이번 고침 범위 밖이라 그대로(also 에 "유러달러"는 이미 있음 — 설계가 GEN 에 넘길 것).',
 n15187:'해설 첫 문장이 질문이 이미 준 사실(엥겔바트 · 1968년 · 한 시스템)을 한 번 되풀이한다 — 해설만 읽어 서게 하려던 대가라 ok + note. 인정 답에 줄임말 "데모의 어머니"는 없다(필요하면 add 후보).',
 n15190:'해설의 "이론과 설계의 아름다움으로 보면 마이크로커널 설계가 더 낫다고 인정" = quote "superior from a theoretical and aesthetical point of view".',
 n15202:'해설이 이름 유래 두 줄뿐이라 이야기는 짧으나 끝맺음 됨.',
 n15207:'힌트가 넵투늄을 이미 말했고 해설도 넵투늄을 다루나, 힌트는 "자연에서 발견되는 예외" · 해설은 이름 유래라 다른 사실 — repeat 아님.',
 n15209:'해설이 길어졌으나(세 문장) 한 줄기(누가 제안 → 왜 쌍이 남나)로 읽힘.',
 n15210:'새 힌트("여러 원소와 공유 결합을 이루는 수소가 값을 비교하는 기준")는 hintIdea 와 같다 · 게이트 통과. 단 해설에서 짚은 사람 풀이는 안 고쳐짐 → fix 로 남김.',
 n15227:'힌트(1998년 학술지)와 해설(기업 사례)이 다른 사실이라 "책"이 헷갈리던 흠은 풀림.',
 n15228:'경고(warn)만: 해설 "였습니다" 공유 — 문제 아님.',
 n15243:'힌트 · 질문이 둘 다 "대대로 보수 · 급여"를 말해 겹치나 힌트는 무사 · 전투 의무라는 새 단서를 더해 약한 repeat. 인정 답 "녹봉 처분"의 "녹봉"은 힌트에 없음(게이트 통과).',
 n15247:'해설이 두 문장으로 짧다 — 이야기는 서나 읽을거리는 적음(약한 note).'};
const results=[];
for(const it of inp){const k=it.key;const g=out.get(k),c=it.card,pv=prev.get(k);const ch=g.changed||[];
 const v=(k==='n15164'||k==='n15210')?'fix':'ok';
 const adv={n15164:'힌트의 "은행"(국법은행 · 주법은행)이 인정 답 "1907년 은행 패닉 · 은행 공황"의 조각이라 게이트가 막는다 — 힌트 낱말을 바꾸거나 그 인정 답 둘을 뺀다.',n15210:'해설에 "화학자 라이너스 폴링이"처럼 사람 풀이 한마디를 넣는다(문장 순서만 바뀌고 풀이가 아직 없다).'}[k]||'';
 const rg=regrade[k]||{grade:pv.grade,gradeWhy:pv.gradeWhy,worth:pv.worth,worthKind:pv.worthKind,worthWhy:pv.worthWhy};
 const qc=ch.includes('question');const bl=blind.get(k);
 results.push({key:k,status:g.status,changed:ch,gptNote:g.note||'',verdict:v,advice:adv,fixed:v==='ok',pointed:P[k],newFlaws:NEWF[k]||[],unsureLines:[],note:NOTE[k]||'',unchangedCheck:'changed 밖 칸 그대로(기계 · 이상 0 · p2-unchanged)',again:false,hintOnly:false,questionChanged:qc,hintGate:k==='n15164'?['은행']:[],
  ...rg,carried:!regrade[k],
  blindAnswer:bl?bl.a.answer:null,blindOthers:bl?bl.a.others:[],blindAnswerWithHint:bl?bl.b.answer:null,blindOthersWithHint:bl?bl.b.others:[],blindClass:bl?cls[k][0]:null,blindClassWithHint:bl?cls[k][1]:null,
  answer:{main:g.answer,also:g.also||[],spelling:pv.answer.spelling,note:pv.answer.note||''},smallName:rg.worth===1});}
const ok=results.filter(r=>r.verdict==='ok').length;
fs.writeFileSync('../v148-fix29.json',JSON.stringify({done:true,note:'고침-29 15장(ready 15) — V147 fix 15 전부 · 앞 판이 짚은 흠이 고쳐졌는지 전·후 글 대조(이 창이 15장 전부 읽음) · 질문을 고친 4장(n15150 · n15164 · n15169 · n15228)과 힌트를 고친 n15243 은 블라인드 haiku(질문만 · 질문+힌트) · 질문을 고친 4장 등급 · 알가치는 이 창이 다시 매김 · changed 밖 칸 글자 대조(기계 p2-unchanged 이상 0) · 힌트 게이트(checkHint) 15장 중 block 1(n15164) · 사실 확인: 한국어 위키(모든 데모의 어머니) · 영어 위키(inert-pair effect)를 직접 열어 본문 대조',counts:{ready:15,ok,fix:15-ok,need:0},cards:results},null,1));
console.log({ready:15,ok,fix:15-ok});
