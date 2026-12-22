import fs from 'node:fs';
import {inp,out,R} from './lib.mjs';
const prev=new Map();
for(const c of R('../v150-newcards-b.json').cards)prev.set(c.key,c);
for(const c of R('../v154-newcards.json').cards)prev.set(c.key,c);
const mech=new Map(R('mech.json').map(r=>[r.k,r]));
const T=(f)=>R('../../../../tmp/v155/'+f);
const bl=new Map();
for(const [kind,file,meta] of [['A','A1.out.json','A.meta.json'],['A2','A2.out.json','A.meta.json'],['B','B1.out.json','B.meta.json']]){
 const o=T(file);for(const [id,k] of T(meta)){const x=o.find(y=>y.id===id);(bl.get(k)||bl.set(k,{}).get(k))[kind]=x}}
const norm=s=>String(s).replace(/[\s\-·.()]/g,'').toLowerCase();
const CLS={A:{n16385:'unknown',n16481:'match',n16603:'other'},B:{n16385:'match',n16481:'other',n16603:'other'}};
const cls=(k,kind,ans,c)=>[c.answer,...(c.also||[])].map(norm).includes(norm(ans))?'match':(CLS[kind][k]&&CLS[kind][k]!=='match'?CLS[kind][k]:'other');
const REGRADE={
 n16324:[5,'5 — 드문 고사 성어 · 질문이 "미리 막을 방도를 일러 주고도"로 좁아져 블라인드 셋 다 맞혔으나 사람에게는 이름 떠올리기가 어려움(V154 5 그대로)'],
 n16385:[4,'4 — 고통·비애 단서가 빠지고 "창씨개명 닷새 전"이라는 시점 단서만 남음 · 블라인드 질문만 둘 다 모름 · 힌트를 주면 참회록(low) · V154 3 에서 한 단계 올림'],
 n16449:[4,'4 — 국악 곡 이름 · 곡 이름 단서를 빠르기로 바꿈 · 블라인드 셋 다 맞힘(mid~high)'],
 n16481:[4,'4 — 혼례 문서 이름 · 사주단자를 가르는 말이 들어가 블라인드 질문만 둘 다 혼서'],
 n16484:[4,'4 — 관례 용어 · "세 단계"에서 삼가까지는 가나 이름 완성은 아는 사람 몫'],
 n16565:[2,'2 — 널리 아는 규정 이름 · 블라인드 셋 다 high'],
 n16567:[2,'2 — 학교에서 배우는 모음자 발음 규칙(블라인드 셋 다 ㅢ · mid)'],
 n16568:[3,'3 — 학교 문법 용어(블라인드 셋 다 자음 동화)'],
 n16602:[4,'4 — 파도타기 단서가 빠져 원인만으로 별칭을 떠올려야 함 · 블라인드 질문만 low·mid · V154 3 에서 한 단계 올림'],
 n16603:[5,'5 — 국내에 낯선 경기 이름 · 블라인드 셋 다 아쿠아슬론 · 어드벤처 레이스 · V154 4 에서 한 단계 올림(망설이면 어려운 쪽)'],
 n16742:[5,'5 — 중세 복식 이름 · 타바드는 갈렸고(블라인드 셋 다 서코트 · low~mid) 이름은 낯섦'],
 n16750:[4,'4 — 조경 작업 용어 · "뿌리"를 빼도 블라인드 셋 다 맞힘(mid~high) · 사람에게는 이름 떠올리기'],
};
const DROP={n16603:['수영 달리기 경기']};
const NOTE={
 n16322:'ok — "같은 작품이라도 … 달라지기도"로 홍길동전 사례에 한정됨.',
 n16324:'ok — 세 칸이 right 대로. "불이 났다"는 말은 질문("불을 끈 사람")과 해설의 "그 말을 들었더라면"으로 읽힘.',
 n16347:'ok — "지금 전하는 건"을 빼고 옮겨 남겼다는 데까지.',
 n16383:'ok — 연도 · 과거형 고쳐짐. 약함: 해설 두 문장이 같은 우선 분양을 두 번 말함(고치기 전 글도 같은 짜임).',
 n16385:'ok — "내기 닷새 전"으로 맞춤. 약함: 질문에서 고통·비애 단서가 빠져 어려워짐(등급 4) · 해설 "정작"의 이음이 조금 어색.',
 n16422:'ok — 비유를 만든 로맹 롤랑을 세움(나라는 quote 에 없어 안 붙임).',
 n16449:'ok — "상령산"을 빠르기로 바꿈.',
 n16466:'ok — "메좁쌀만 고집 … 그래야 … 눌어붙지 않기 때문"으로 해설이 이어짐(story2 그대로).',
 n16481:'ok — 사주단자와 갈림(블라인드 질문만 둘 다 혼서). 약함: "문서 중 … 문서"가 겹쳐 읽기가 조금 어색 · 힌트를 주면 납채서(low)라는 말도 나옴.',
 n16484:'ok — "초가·재가"가 빠짐. 인정 답 "삼가"는 V154 값 그대로.',
 n16501:'ok — 김유신 · 김춘추를 밝혀 누구 이야기인지 서고 "삼국시대부터 즐겼다"로 맺음(story1 그대로 · 문희 설화는 뺌).',
 n16509:'ok — 진시황 · 한무제를 주어로 · 설 말투 유지.',
 n16565:'ok — "국립국어원이"를 뺌.',
 n16567:'ok — [의]·‘희’ ‘늬’ 빠짐 · 힌트는 story2 범위.',
 n16568:'ok — "두 자음" → "두 닿소리".',
 n16584:'ok — 견주는 대상을 보통 공으로 바로잡음. "훨씬"은 quote 의 extreme 안.',
 n16602:'ok — 파도타기 단서를 찬물로 바꿈(core). 등급 3→4.',
 n16603:'ok — 종목명 두 낱말을 풀어 씀. 인정 답 "수영 달리기 경기"는 질문을 옮기면 만들어지는 말이라 drop(V154 right 의 다른 길).',
 n16608:'ok — 설계한 사람 · 대상이 섬(story1 "straight face").',
 n16624:'ok — "선수가 앉는 장비"를 주어로.',
 n16641:'fix — 해설만 "루카 복음서"로 바꿔 카드 안에서 질문의 "누가복음서"와 해설의 "루카"가 같이 나옴(V154 가 짚은 "한 계통으로"가 카드 전체로는 안 풀림).',
 n16642:'ok — 616 문장을 뺌. 해설이 한 문장이지만 story1 범위에서 맺어짐.',
 n16689:'ok — "성녀 루치아는"으로 풀이.',
 n16703:'ok — "영국 정부가 보유한 공항 운영 회사의 황금주".',
 n16704:'ok — 질레트가 주인공임이 섬. 약함: "일화가 있습니다 … 이야기가 전해집니다"가 겹침.',
 n16727:'ok — "빌려 온 말입니다"로 주술 맞음.',
 n16742:'ok — 옷자락 특징으로 타바드와 갈림(블라인드 셋 다 서코트). 약함: 해설 첫 문장이 질문의 같은 사실을 되풀이(뒤 문장이 까닭을 더함).',
 n16750:'ok — "뿌리" 낱말 빠짐(블라인드 셋 다 뿌리돌림).',
 n16783:'ok — 팀 이름 한글 · "시카고 블랙호크스를 상대한 팀"을 주어로 세움. 약함: 그 팀이 어디인지는 재료 quote 에 없어 이름 없이 둠.',
 n15667:'ok — 힌트만 바뀜 · 인정 답 "노래하는 그릇" 조각 없음 · 질문 · 해설 글자 그대로.',
 n15768:'ok — 힌트만 바뀜 · "티베트" 빠짐 · 질문 · 해설 글자 그대로. 약함: "티베트 새해"가 "새해"가 됨(질문이 티베트 깃발이라 읽힘).',
};
const ADDNOTE={n16603:'drop "수영 달리기 경기" (V155)'};
const cards=inp.map(it=>{const k=it.key,c=out.get(k),p=prev.get(k),m=mech.get(k);
 const fix=k==='n16641';const b=bl.get(k)||{};const qc=(c.changed||[]).includes('question');
 const rg=REGRADE[k];
 const pointed=it.fixes.map(f=>({field:f.field,kind:f.kind,fixed:!(fix),note:fix?'해설 안의 두 표기는 루카로 맞았으나 질문의 "누가복음서"와 엇갈림':'right 대로 · 또는 right 가 연 다른 길로 풀림'}));
 const adds=[...(p.adds||[])],drop=[...new Set([...(p.drop||[]),...(DROP[k]||[])])];
 const o={key:k,status:c.status,changed:c.changed,gptNote:c.note||'',verdict:fix?'fix':'ok',
  advice:fix?'질문의 "누가복음서"를 "루카 복음서"로 바꿔 질문 · 힌트(마르코) · 해설을 한 계통으로 맞춘다(반대로 해설을 마태 · 누가로 되돌려도 된다). 다른 글자는 그대로.':'',
  fixed:!fix,pointed,
  newFlaws:fix?[{field:'explanation',kind:'form',span:'루카 복음서',why:'질문은 "누가복음서", 해설은 "루카 복음서" — 한 카드에 두 표기',right:'한 계통으로'}]:[],
  unsureLines:[],note:NOTE[k],
  unchangedCheck:`changed 밖 칸(answer · sub · grade · plan · used · 질문 · 힌트 · 해설) 입력과 글자 그대로(기계) · 힌트 게이트(checkHint) block ${m.block?.length||0}`,
  again:false,hintOnly:(c.changed||[]).join()==='hint',questionChanged:qc,hintGate:m.block||[],
  grade:rg?rg[0]:p.grade,gradeWhy:rg?rg[1]:p.gradeWhy,worth:p.worth,worthKind:p.worthKind,worthWhy:p.worthWhy,carried:!rg,
  blindAnswer:b.A?b.A.answer:p.blind,blindOthers:b.A?[...new Set([...(b.A.others||[]),...(b.A2.answer!==b.A.answer?[b.A2.answer]:[]),...(b.A2.others||[])])]:p.blindOthers,
  blindAnswerWithHint:b.B?b.B.answer:p.blindAnswerWithHint,blindOthersWithHint:b.B?b.B.others||[]:p.blindOthersWithHint,
  blindClass:b.A?cls(k,'A',b.A.answer,c):p.blindClass,blindClassWithHint:b.B?cls(k,'B',b.B.answer,c):p.blindClassWithHint,
  blindNew:{A:!!b.A,B:!!b.B,confA:b.A?.confidence||null,confB:b.B?.confidence||null},
  answer:{main:c.answer,also:(c.also||[]).filter(x=>!drop.includes(x)),spelling:p.answer?.spelling||'',note:p.answer?.note||''},
  smallName:!!p.smallName,adds,drop};
 if(p.add)o.add=p.add; if(p.swap)o.swap=p.swap; if(p.addNote||ADDNOTE[k])o.addNote=ADDNOTE[k]||p.addNote;
 return o});
const counts={ready:cards.filter(c=>c.status==='ready').length,ok:cards.filter(c=>c.verdict==='ok').length,fix:cards.filter(c=>c.verdict==='fix').length,need:0};
fs.writeFileSync(new URL('../v155-fix33.json',import.meta.url),JSON.stringify({done:true,note:'고침-33 31장 — V154 fix 29 + 힌트만 2 · 입력 fixes ↔ 고친 글 전·후를 31장 전부 읽음 · 질문을 고친 12장 블라인드 haiku A 두 번 · 질문 또는 힌트를 고친 16장 B 한 번 · changed 밖 칸 글자 대조(이상 0) · 힌트 게이트 31장 block 0 · 글자 깨짐 0 · live(26,271줄)·V154 ok 150장 겹침 0 · 등급은 질문을 고친 12장만 다시',counts,cards},null,1));
console.log(counts);
const g=[0,0,0,0,0],w=[0,0,0];for(const c of cards){g[c.grade-1]++;w[c.worth-1]++}console.log('grade',g,'worth',w,'small',cards.filter(c=>c.smallName).length);
for(const c of cards)if(c.adds.length||c.drop.length||c.swap)console.log(c.key,c.verdict,c.adds,c.drop,c.swap||'')
const {normalizeAnswer}=await import('../../../../shared/dist/normalize.js');
const L=new Set(R('../v154-raw/live-answers.json').rows.map(r=>normalizeAnswer(r[1])));
console.log('addOverlap',cards.flatMap(c=>c.adds.filter(a=>L.has(normalizeAnswer(a))).map(a=>[c.key,a])));
