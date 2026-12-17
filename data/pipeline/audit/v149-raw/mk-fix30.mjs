import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const inp=R('web-desk/tone/보낼것/새카드-고침-30.json').items;
const out=new Map(R('web-desk/tone/받은것/새카드-고침-30.json').cards.map(c=>[c.key,c]));
const n148=new Map(R('data/pipeline/audit/v148-newcards.json').cards.map(c=>[c.key,c]));
const f29=new Map(R('data/pipeline/audit/v148-fix29.json').cards.map(c=>[c.key,c]));
const prev=(k)=>n148.get(k)||f29.get(k);
const blindA={n15306:'동조질량댐퍼',n15345:'후시녹음'};
const blindAo={n15306:['능동질량댐퍼','질량댐퍼'],n15345:['더빙','루핑']};
const blindB={n15306:'동조질량감쇠기',n15345:'후시녹음',n15164:'1907년 금융 공황',n15309:'가소제',n15325:'틸트-시프트 렌즈'};
const blindBo={n15306:['질량 감쇠기(TMD)'],n15345:['더빙','루핑'],n15164:['니커보커 신탁 사태'],n15309:[],n15325:['퍼스펙티브 컨트롤(PC) 렌즈','시프트 렌즈']};
const regrade={
 n15306:{grade:4,gradeWhy:'4 — "무게추가 흔들리며 진동을 줄이는 장치"로 읽혀 블라인드가 질문만으로 동조 질량 댐퍼를 곧바로 댐(V148 은 읽히지 않아 5) · 설명→이름',worth:2,worthKind:'개념',worthWhy:'공학 개념 · 초고층 건물의 흔들림 줄이는 원리'},
 n15345:{grade:4,gradeWhy:'4 — 질문이 "촬영 뒤 같은 배우가 녹음실에서 입 모양에 맞춰 다시 녹음"을 풀어 줌 · 블라인드 질문만으로 후시 녹음 · 설명→이름',worth:2,worthKind:'취미세부',worthWhy:'영화 제작 용어'}};
const P={
 n15282:[{field:'explanation',kind:'translate',fixed:true,note:'"알리"→"앨리 혹실드" · 재료 story1~3 text 와 같은 표기(파일 안 "알리 혹실드" 0)'}],
 n15284:[{field:'explanation',kind:'repeat',fixed:true,note:'질문과 겹치던 두 문장이 "1970년대 부르디외가 공동 제안자인 장클로드 파스롱과 함께 … 내놓은 개념" 한 문장 + story2(세 꼴: 몸에 밴 것 · 물건 · 공인 자격)로 — 파스롱에 한마디(공동 제안자) 붙음 · 새 정보가 들어옴'}],
 n15285:[{field:'explanation',kind:'form',fixed:true,note:'"사회학자 머턴은"으로 사람 풀이 붙음'}],
 n15306:[{field:'question',kind:'form',fixed:true,note:'"매단 추가"→"매단 무게추가" — 무엇이 흔들리는지 읽힘 · 블라인드 A(질문만) · B(질문+힌트) 모두 동조 질량 댐퍼 · 감쇠기 · 이웃(면진 장치 · 댐퍼류) 안 나옴(질량댐퍼 · 능동질량댐퍼는 같은 종류 이름)'}],
 n15309:[{field:'hint',kind:'hintblock',fixed:true,note:'"플라스틱"→"합성수지 제품" — checkHint block 0 · 해설의 PVC 풀이와 겹치지 않음 · 블라인드 B 가소제'}],
 n15325:[{field:'hint',kind:'form',fixed:true,note:'"이 두 가지 조절"이 "광학부를 기울이거나 상이 맺히는 면과 나란히 옮길 수 있는 제품"으로 힌트 안에서 풀림 · 재료 core 의 틸트 · 시프트와 같은 뜻 · 블라인드 B 틸트-시프트 렌즈(mid · 시프트 렌즈 · PC 렌즈도 후보)'}],
 n15329:[{field:'explanation',kind:'repeat',fixed:true,note:'첫 문장이 이름의 까닭(story2 "은근히 · 때로는 노골적으로 멀리하기 때문")으로 바뀌어 질문과 안 겹침 · 파리 이야기는 "~는 이야기도 있습니다"로 잇고 story3 의 "전한다 · said to be"와 같은 강도'}],
 n15342:[{field:'explanation',kind:'form',fixed:true,note:'《북북서로 진로를 돌려라》 · 한 인물을 절벽에서 끌어올리는 장면 → 기차 침대칸 · 구애 · 청혼 · 결혼을 한 번에 건너뜀 — 재료 story1 대로. 누가(그때까지 맞서던 두 인물)도 섬'}],
 n15345:[{field:'question',kind:'form',fixed:true,note:'"현장에서 촬영한 뒤 원래 배우가 녹음실에서 화면 속 입 모양에 맞춰 같은 대사를 다시 녹음"으로 quote 와 같은 뜻 · 블라인드 A · B 모두 후시 녹음(더빙 · 루핑은 other 로만 · 후시 녹음 · 루핑은 인정 답)'}],
 n15364:[{field:'explanation',kind:'outside',fixed:true,note:'"센 자석을 구리 같은 금속 관 안에" — story1 text(구리나 알루미늄 관 · 센 자석)와 맞음'}],
 n15368:[{field:'explanation',kind:'form',fixed:true,note:'"일본의 마쓰시로"로 지명 풀이 — story3 text 대로'}],
 n15164:[{field:'hint',kind:'hintblock',fixed:true,note:'힌트에 "은행"이 없다("금융기관") · "공황 · 위기 · 패닉 · 1907 · 니커보커 · 신탁"도 없다 · checkHint block 0(앞 두 판은 "위기" · "은행"에서 막혔다) · quote(244% · 97% · 82%)와 같은 방향 · 블라인드 B 1907년 금융 공황 · 니커보커 사태(high)'}],
 n15210:[{field:'explanation',kind:'form',fixed:false,note:'V148 이 짚은 "라이너스 폴링" 사람 풀이가 여전히 없다 — 입력 fixes 가 비어 있어 gpt 가 아무 칸도 안 고쳤고(changed 빈 배열) 힌트 게이트는 통과(block 0). 이 판의 기록: 힌트 게이트는 풀렸으나 해설 흠은 그대로'}]};
const NEWF={};
const NOTE={
 n15306:'V148 이 note 로 남긴 해설 첫 문장 "건물에 따라 수백 톤 규모에 이릅니다"는 quote 한 건물(660톤)에서 일반화한 말인데 이번에도 그대로다(짚은 fix 가 아니라 note 였음) — 약한 note.',
 n15342:'끝의 "건너뛴 셈이죠"가 해설 바탕 "~습니다"보다 구어체지만 뜻은 quote 와 같다 — 약한 note.',
 n15164:'새 힌트는 "1897년"과 "신탁 회사"를 모두 뺐다 — 힌트의 단서가 더 흐려졌으나 질문의 10월 22일 · 신탁 회사와 겹치지 않고 블라인드 B 는 high. 해설은 글자 그대로.',
 n15210:'세 판째 같은 흠이다. 재료(story1~3)에는 폴링이 어떤 사람인지(화학자 등) 말하는 줄이 없다 — 그래서 gpt 가 못 고친 것일 수 있다. 권함: 재료 안 말로 "처음 제안한 사람은 라이너스 폴링입니다"처럼 사람 자리를 풀거나, 재료에 폴링 소개 줄을 더한 뒤 고친다(설계 결정).',
 n15309:'checkHint warn("수 있습니다" 공유)만 — 문제 아님.',
 n15368:'checkHint warn: 힌트의 "떼"가 인정 답 "지진 떼"의 한 글자 조각 — block 아님(한 글자).'};
const results=[];
for(const it of inp){const k=it.key;const g=out.get(k),c=it.card,pv=prev(k);const ch=g.changed||[];
 const v=(k==='n15210')?'fix':'ok';
 const rg=regrade[k]||{grade:pv.grade,gradeWhy:pv.gradeWhy,worth:pv.worth,worthKind:pv.worthKind,worthWhy:pv.worthWhy};
 const hasB=k in blindB;
 results.push({key:k,status:g.status,changed:ch,gptNote:g.note||'',verdict:v,advice:k==='n15210'?'해설의 "1932년 라이너스 폴링이"에 사람 풀이 한마디를 넣는다 — 재료에 폴링 소개 줄이 없으면 그 줄을 재료에 더하거나(설계) "…를 처음 제안한 사람은 라이너스 폴링입니다"처럼 재료 안 말로.':'',fixed:v==='ok',pointed:P[k],newFlaws:NEWF[k]||[],unsureLines:[],note:NOTE[k]||'',unchangedCheck:'changed 밖 칸 그대로(기계 · 이상 0)',again:!!it.again,hintOnly:false,questionChanged:ch.includes('question'),hintGate:[],
  ...rg,carried:!regrade[k],
  blindAnswer:blindA[k]||null,blindOthers:blindAo[k]||[],blindAnswerWithHint:hasB?blindB[k]:null,blindOthersWithHint:hasB?blindBo[k]:[],blindClass:blindA[k]?'match':null,blindClassWithHint:hasB?'match':null,
  answer:{main:g.answer,also:g.also||[],spelling:pv.answer.spelling,note:pv.answer.note||''},smallName:rg.worth===1});}
const ok=results.filter(r=>r.verdict==='ok').length;
fs.writeFileSync('data/pipeline/audit/v149-fix30.json',JSON.stringify({done:true,note:'고침-30 13장(ready 13) — V148 fix 11 + 두 번째 고침 2(n15164 · n15210) · 앞 판이 짚은 흠이 고쳐졌는지 전·후 글 대조(이 창이 13장 전부 읽음) · 질문을 고친 2장(n15306 · n15345) 블라인드 haiku 질문만 · 질문+힌트 · 힌트를 고친 3장(n15164 · n15309 · n15325)은 질문+힌트 블라인드 · 등급 · 알가치는 질문을 고친 2장만 이 창이 다시 매김 · changed 밖 칸 글자 대조(기계 이상 0) · 힌트 게이트(checkHint) 13장 모두 block 0 · 글자 깨짐 0',counts:{ready:13,ok,fix:13-ok,need:0},cards:results},null,1));
console.log({ok,fix:13-ok});
