import fs from 'node:fs';
const R=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const CH=[511,512,513,514,515,516];
const T='../../../../web-desk/tone/';
// content
const content={};for(const g of 'ABCD')for(const c of R(`k${g}.out.json`))content[c.key]=c;
// grade
const gm={};for(let g=1;g<=4;g++){const meta=R(`g${g}.meta.json`),o=R(`g${g}.out.json`);meta.forEach((m,i)=>{if(!m.gold)gm[m.key]=o[i]})}
const blind=R('blind-raw.json');
const st=new Map();for(const r of R('quotecheck.json').res)st.set(r.key+'|'+r.part,r.status);
// 설계/이 창의 보탬
const EXTRA={n15126:{field:'question',span:'떠도는 외로운 영혼과 굶주리는 아귀를 달래려고 가르침을 들려주고 음식을 베푸는 불교 의식',why:'블라인드가 질문만(시식) · 질문+힌트(우란분절) 모두 수륙재를 못 맞히고 이웃 의례를 답함 — 질문이 넓은 말(아귀를 위한 시식 의례)이라 시식 · 우란분재 · 영산재도 같이 맞게 읽힘(unique)',right:'수륙재만 가리키는 단서(물과 육지 · 국가가 주관 · 조선에서 공인된 유일한 불교 의례 — quote 안의 말)를 질문에 더하고 "떠도는 영혼 · 음식" 일반 서술은 줄임',kind:'unique'}};
const ADD={n15065:'국민발안제',n15046:'인터레이스 방식',n15087:'칸반 방식',n15124:'위정척사 운동',n15107:'부유식 해상 풍력 발전'};
const CLS={A:{n15065:'same',n15046:'same',n15066:'same',n15126:'wide',n15064:'wide',n15068:'wide',n15087:'same',n15109:'same',n15124:'same'},B:{n15065:'same',n15046:'same',n15107:'same',n15126:'wide',n15068:'wide',n15087:'same',n15124:'same'}};
const REMOVE={n15063:['민회'],n15087:['간반','간판'],n15128:['공양']};
const DICTNOTE={n15063:'dictAlso 읽음 — 표준국어대사전 "민회(民會)" = 고대 그리스·로마의 도시 국가에 있었던 정기적인 시민 총회(그리스에서는 최고 기관 · 로마에서는 원로원의 제약) → 로마의 민회까지 아우르는 더 넓은 말 + 한국어 위키 "민회" 문서는 지금 시민총회(추첨 시민의회)라는 다른 문서 → 인정 답 "민회" 빼기 권함(나머지 · "아테네 민회"는 유지)',n15066:'dictAlso 읽음 — 사전 "이성의 교지(理性의狡智)" = 헤겔 철학의 같은 개념(=이성의 간계) → 같은 대상 · 인정 답 "이성의 교지" 유지(사전 표기 맞바꿈은 권하지 않음 — 위키 표제어 "이성의 간지" 가 더 흔함)',n15087:'dictAlso 읽음 — 사전 "간반(澗畔)" = 산골 물이 흐르는 냇가(전혀 다른 낱말) · "간판" = 간판1(배짱) · 간판2(상점 표지) · 간판3 건판 · 간판4(幹辦) · 간판5(사진 건판 크기) — 생산 방식의 뜻이 아님 → 인정 답 "간반" · "간판" 둘 다 빼기 권함("간판 방식"은 유지)',n15128:'dictAlso 읽음 — 사전 "공양(供養)" = 웃어른을 모시어 음식 이바지를 함(불교 뜻풀이는 목록 첫 화면에 안 보임) → 더 넓은 일반어(발우공양이 아닌 공양 모두 맞게 됨) → 인정 답 "공양" 빼기 권함'};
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
const out={done:true,chunks:CH.map(String),skipped:['n15047 3:2 풀다운 (need — 512)'],note:'quote 283줄 기계 대조(있음 264 · 거의 16 · 없음 3 — 19줄 전부 이 창이 페이지에서 직접 확인) · 내용 짝짓기 sonnet 4 · 블라인드 haiku 8(A 질문만 · B 질문+힌트) · 등급 · 알가치 sonnet 4(금 10 표본 섞음) · 이 창 재독',cards};
fs.writeFileSync('../v148-newcards.json',JSON.stringify(out,null,1));
const cnt=(f)=>{const o={};for(const c of cards){const k=f(c);o[k]=(o[k]||0)+1}return o};
console.log('cards',cards.length,cnt(c=>c.verdict),'grade',cnt(c=>c.grade),'worth',cnt(c=>c.worth),'kind',cnt(c=>c.worthKind));
console.log('minor',cards.filter(c=>c.smallName).map(c=>c.key+c.answer.main).join(', '));
console.log('byChunk',JSON.stringify(Object.fromEntries(CH.map(n=>[n,cards.filter(c=>c.chunk==n).map(c=>c.grade+(c.verdict=='fix'?'*':''))]))));
console.log('worth1 by chunk',JSON.stringify(Object.fromEntries(CH.map(n=>[n,cards.filter(c=>c.chunk==n&&c.worth==1).map(c=>c.answer.main)]))));
console.log('wikiOnly',cards.filter(c=>c.wikiOnlyBone).length,'legend',cards.filter(c=>c.legend).length);
console.log('blindA',cnt(c=>c.blindClass),'blindB',cnt(c=>c.blindClassWithHint));
const fk={};for(const c of cards)for(const f of c.fixes)fk[f.kind]=(fk[f.kind]||0)+1;console.log(fk);
const tg={};for(const c of cards){const k='5>'+c.grade;tg[k]=(tg[k]||0)+1}console.log(tg);
