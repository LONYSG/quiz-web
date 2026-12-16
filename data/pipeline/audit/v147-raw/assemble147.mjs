import fs from 'node:fs';
const R=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const CH=[517,518,519,520,521,522];
const T='../../../../web-desk/tone/';
// content
const content={};for(const g of 'ABCD')for(const c of R(`k${g}.out.json`))content[c.key]=c;
// grade
const gm={};for(let g=1;g<=4;g++){const meta=R(`g${g}.meta.json`),o=R(`g${g}.out.json`);meta.forEach((m,i)=>{if(!m.gold)gm[m.key]=o[i]})}
const blind=R('blind-raw.json');
const st=new Map();for(const r of R('quotecheck.json').res)st.set(r.key+'|'+r.part,r.status);
// 이 창의 보탬
const EXTRA={n15187:{field:'also',span:'엥겔바트의 1968년 시연 · 1968년 엥겔바트 데모(인정 답)',why:'질문이 이미 1968년 · 엥겔바트 · 컴퓨터 시연을 말하고 별명을 묻는데 인정 답 두 개가 그 말을 그대로 되풀이한 이름이라 질문을 따라 읽기만 해도 맞게 됨(answerleak · 인정 답 낱말이 질문에 있음). 이 창이 재독으로 잡음(판정자는 hintGate 낱말 시연만 적음)',right:'인정 답에서 두 줄을 빼고 별명(The Mother of All Demos · 모든 데모의 어머니 · 데모의 어머니)만 둠',kind:'answerleak'},n15228:{field:'question',span:'발사한 뒤에도 지정된 목표를 향하도록 경로를 조정하는 미사일이나 포탄',why:'블라인드가 질문만(유도탄 · 유도 미사일) · 질문+힌트(유도 미사일) 모두 정밀 유도 무기가 아니라 더 넓은 말(유도탄)로 답함 — 질문에 정밀(정확히 맞히려 만든)이라는 갈래 단서가 없어 유도탄 · 유도 무기도 같이 맞게 읽힘(unique). 이 창이 재독 + 블라인드로 잡음(판정자는 ok)',right:'질문에 정밀 유도(목표 지점을 정확히 맞히도록 만든)라는 갈래를 가르는 단서를 재료 안의 말로 더함',kind:'unique'}};
const ADD={n15164:'니커보커 사태',n15221:'마니풀',n15190:'토르발즈와 태넌바움 논쟁',n15248:'라이어트와리 제도',n15163:'실버 목요일'};
const CLS={A:{n15164:'same',n15142:'wide',n15228:'wide',n15190:'same',n15248:'same'},B:{n15164:'same',n15221:'same',n15142:'wide',n15228:'wide',n15225:'wide',n15248:'same',n15163:'same'}};
const REMOVE={n15229:['군사혁명'],n15241:['검지'],n15249:['쇄신']};
const DICTNOTE={n15161:'dictAlso 읽음 — 사전 항해 조례(航海條例) = 14~19세기 영국이 외국 선박을 배격하려 발포한 조례를 통틀어 이르는 말(Navigation Acts 의 우리말 표제어) → 같은 대상의 사전 표기 · 질문(1651~1673)이 범위를 좁혀 줌 → 정답 표기 맞바꿈 권함(대표 항해 조례 · 항해법은 인정 답)',n15170:'dictAlso 읽음 — 사전 유러달러(Eurodollar) = 유럽 은행에 예금되어 있는 달러 → 같은 대상(사전은 유럽 은행으로 좁게 풀었으나 같은 개념) → 맞바꿈 권함(대표 유러달러 · 유로달러는 인정 답)',n15202:'dictAlso 읽음 — 사전 에멀션 · 유탁액(乳濁液) 둘 다 = 액체에 액체 방울 또는 액정이 분산되어 있는 콜로이드계(우유 · 크림 따위 · =유제) → 같은 대상 → 인정 답 유지(둘 다 이미 있음). 대표 맞바꿈은 선택 — 해설이 한자 이름 풀이(우유와 같이 된다)라 유탁액이면 맞음',n15229:'dictAlso 읽음 — 사전 군사혁명(軍事革命) = 군인이 중심이 되어 군사 행동을 함으로써 일으킨 혁명(쿠데타) → 다른 뜻 → 인정 답 군사혁명 빼기 권함(군사 혁명도 같은 글자라 같이)',n15241:'dictAlso 읽음 — 사전 검지 4 = 검지1(→흑지) · 검지2 집게손가락 · 검지3(檢地) 전선과 땅의 절연 상태를 검사하는 일 · 검지4 검사하여 알아냄 → 일본의 검지(토지 조사) 뜻이 없고 다른 뜻의 일반어 → 인정 답 검지 빼기 권함(태합 검지 · 太閤検地 유지)',n15249:'dictAlso 읽음 — 사전 쇄신 = 쇄신1 그릇된 것이나 묵은 것을 버리고 새롭게 함 · 쇄신2 분골쇄신 → 더 넓은 일반어(도이 머이가 아닌 쇄신 모두 맞게 됨) → 인정 답 쇄신 빼기 권함'};
const cards=[];
for(const n of CH){const c=R(T+`받은것/새카드-${n}.json`);const m=R(T+`보낼것/새재료-${n}.json`);const mm=new Map(m.items.map(i=>[i.key,i]));
 for(const x of c.cards){if(x.status!=='ready')continue;const it=mm.get(x.key);const j=content[x.key];const g=gm[x.key];const b=blind[x.key];
  const fixes=[...(j.fixes||[])];if(EXTRA[x.key])fixes.push(EXTRA[x.key]);
  const verdict=fixes.length?'fix':'ok';
  const A=b.A,B=b.B;
  const clsA=A.cls==='match'?'match':(CLS.A[x.key]||'same'),clsB=B.cls==='match'?'match':(CLS.B[x.key]||'same');
  let also=[...(x.also||[])].filter(a=>!(REMOVE[x.key]||[]).includes(a));
  if(ADD[x.key]&&!also.includes(ADD[x.key]))also=[...also,ADD[x.key]];
  const minor=!!j.minor||(g.worth<=1);
  const bad=['core',...(it.story||[]).map((_,i)=>'story'+(i+1)),'hintIdea'].filter(k=>{const s=st.get(x.key+'|'+k);return s&&!/^(있음|거의)/.test(s)});
  cards.push({key:x.key,chunk:String(n),researcher:'max-sonnet',verdict,blind:A.got,blindClass:clsA,blindAnswer:A.got,blindOthers:A.others,blindAnswerWithHint:B.got,blindOthersWithHint:B.others,blindClassWithHint:clsB,blindReadable:A.read==='ok'&&B.read==='ok'?'ok':'꼬임(질문만)',
   add:ADD[x.key]||null,adds:ADD[x.key]?[ADD[x.key]]:[],claims:j.claims,fixes,legend:!!j.legend,legendNote:j.legendNote||'',wikiOnlyBone:!!j.wikiOnlyBone,hintGate:j.hintGate||[],garble:[],
   unopenedLines:[],unopenedUsed:[],unsureLines:[],quoteNote:bad.length?bad.join(',')+' 이 창이 페이지에서 직접 확인(있음 · 서식 차이)':'',
   why:verdict==='ok'?'':fixes.map(f=>`[${f.field}] ${f.kind}: ${f.why}`).join(' / '),
   targetGrade:5,grade:g.grade,gradeWhy:g.gradeWhy,worth:g.worth,worthKind:g.kind,worthWhy:g.worthWhy,
   answer:{main:x.answer,also,spelling:it.spelling,note:DICTNOTE[x.key]||''},
   note:j.note||'',smallName:minor,smallNameWhy:minor?(g.worthWhy||''):'',person:j.personAnswer?{tier:j.personTier,why:j.personWhy}:null});}}
const out={done:true,chunks:CH.map(String),skipped:['n15149 버크슨의 역설 (need — 517)'],note:'quote 269줄 기계 대조(있음 257 · 거의 11 · 없음 1 — 12줄 전부 이 창이 페이지에서 직접 확인) · 내용 짝짓기 sonnet 4 · 블라인드 haiku 8(A 질문만 · B 질문+힌트) · 등급 · 알가치 sonnet 4(금 10 표본 섞음) · 이 창 재독 21장',cards};
fs.writeFileSync('../v147-newcards.json',JSON.stringify(out,null,1));
const cnt=(f)=>{const o={};for(const c of cards){const k=f(c);o[k]=(o[k]||0)+1}return o};
console.log('cards',cards.length,cnt(c=>c.verdict),'grade',cnt(c=>c.grade),'worth',cnt(c=>c.worth),'kind',cnt(c=>c.worthKind));
console.log('minor',cards.filter(c=>c.smallName).map(c=>c.key+c.answer.main).join(', '));
console.log('byChunk',JSON.stringify(Object.fromEntries(CH.map(n=>[n,cards.filter(c=>c.chunk==n).map(c=>c.grade+(c.verdict=='fix'?'*':''))]))));
console.log('worth1 by chunk',JSON.stringify(Object.fromEntries(CH.map(n=>[n,cards.filter(c=>c.chunk==n&&c.worth==1).map(c=>c.answer.main)]))));
console.log('wikiOnly',cards.filter(c=>c.wikiOnlyBone).length,'legend',cards.filter(c=>c.legend).length);
console.log('blindA',cnt(c=>c.blindClass),'blindB',cnt(c=>c.blindClassWithHint));
const fk={};for(const c of cards)for(const f of c.fixes)fk[f.kind]=(fk[f.kind]||0)+1;console.log(fk);
const tg={};for(const c of cards){const k='5>'+c.grade;tg[k]=(tg[k]||0)+1}console.log(tg);
