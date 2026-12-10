import fs from 'node:fs';import {normalizeAnswer} from '../../../../../shared/dist/index.js';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const A='data/pipeline/audit/';const D=A+'v131-raw/f18/';
const src={};const add=(f,tag)=>{for(const c of R(A+f).cards)if(!src[c.key])src[c.key]={...c,_src:tag}};
add('v130-newcards.json','v130-newcards');add('v130-newcards19.json','v130-newcards19');add('v130-fix17.json','v130-fix17');add('v129-newcards.json','v129-newcards');
const inp=R('web-desk/tone/보낼것/새카드-고침-18.json'),out=R('web-desk/tone/받은것/새카드-고침-18.json');const om=new Map(out.cards.map(c=>[c.key,c]));const im=new Map(inp.items.map(i=>[i.key,i]));
const J=new Map();for(const f of ['f1','f2','f3'])for(const j of R(D+f+'.out.json'))J.set(j.key,j);
const G=new Map(R(D+'g.out.json').map((g,i)=>[R(D+'qchanged.json')[i],g]));
const B=new Map(R(D+'blind.json').map(b=>[b.key,b]));
// 이 창이 더한 판정
const OVR={n11922:{field:'explanation',span:'기송관의 공기 운송 원리는 런던에서 우편물을 나른 철도에도 적용됐습니다.',why:'이 한 문장이 기대는 story2(postalmuseum · 403 으로 못 엶)의 quote 는 "회사가 망해 철도가 끝났다"뿐 — "우편물을 나른 철도" · "기송관 원리 적용"을 받치는 quote 가 없다(care 에만 있음 · 위키 Pneumatic tube 에는 London Pneumatic Despatch Company 언급은 있으나 철도 · 원리 적용 문장은 없음)',kind:'outside',right:'받쳐지는 줄(core 정의 · hintIdea 파리 하수도 관)로 기송관 이야기로 맺거나 그 대목 삭제',by:'이 창'},
 n11746:{field:'hint',span:'성찬옥 역에는 채시라와 김희애도 물망에 올랐습니다.',why:'힌트가 기대는 story2 quote("채시라 김희애 등이 성찬옥 역 물망에 올랐으나")가 출처 위키 문서(API 본문 · 캐시 둘 다)에 없다 — 채시라 · 김희애 · 물망 모두 문서에 없고 성찬옥 역은 송채환으로 적혀 있다. 문제였던 core 줄 대신 쓴 줄이 또 "문장 없음"',kind:'outside',right:'확인된 줄(story1 대본 수정 · hintIdea 방영 기간)로 힌트를 다시 · 못 서면 need',by:'이 창'}};
const SPEL={}; 
const ADDBL={n11666:'무미의 날',n11667:'스리미'};
const live=R(A+'v131-raw/live-answers.json');const lset=new Set(live.rows.map(r=>normalizeAnswer(r[1])));
const coll={};for(const [k,v] of Object.entries(ADDBL))coll[k]=lset.has(normalizeAnswer(v));console.log('add 충돌',JSON.stringify(coll));
const BC={n11003:'near',n11285:'match',n11646:'match',n11666:'same',n11667:'same',n11686:'match',n11701:'match',n11746:'miss',n11761:'match',n11790:'match',n11948:'match',n12061:'match',n12063:'match'};
const cards=[];
for(const it of inp.items){const k=it.key;const o=om.get(k),j=J.get(k),p=src[k];const qch=(o.changed||[]).includes('question')&&o.status==='ready';
 let verdict=o.status==='need'?'need':j.verdict;let newFlaws=(j.newFlaws||[]).map(f=>({...f,by:'판정자'}));
 if(OVR[k]){verdict='fix';newFlaws.push(OVR[k])}
 const fold=(k==='n10783'||k==='n10925');
 const c={key:k,status:o.status,changed:o.changed||[],gptNote:o.note,verdict,fixed:verdict==='ok'?true:(o.status==='need'?null:(newFlaws.length?false:true)),newFlaws,
  unsureLines:j.unsureLines||[],claims:j.claims||[],note:[j.note,j.needNote].filter(Boolean).join(' · ')+(OVR[k]?' · 이 창이 ok → fix 로 올림':''),
  unchangedCheck:'changed 밖 칸 그대로(기계 · 61장 이상 0)',again:!!it.again,held:!!it.held,foldAdvice:fold,
  questionChanged:qch};
 if(o.status==='need'){c.needWhy=o.note;if(fold)c.note=(c.note?c.note+' · ':'')+'again 장이 두 번째 고침에서도 need → 접음 권함(세 번째 고침을 돌리지 않는다)'}
 if(qch){const g=G.get(k),b=B.get(k);Object.assign(c,{grade:g.grade,gradeWhy:g.gradeWhy,worth:g.worth,worthKind:g.kind,worthWhy:g.worthWhy,blindAnswer:b.answer,blindOthers:b.others,blindClass:BC[k],carried:false});c.add=ADDBL[k]&&!coll[k]?ADDBL[k]:null}
 else Object.assign(c,{grade:p.grade,gradeWhy:p.gradeWhy,worth:p.worth,worthKind:p.worthKind,worthWhy:p.worthWhy,blindAnswer:p.blindAnswer??p.blind??null,blindClass:'carried',carried:'이전 판정 값을 그대로 옮김('+p._src+')',add:p.add??null});
 const ans=JSON.parse(JSON.stringify(p.answer||{main:it.card.answer,also:it.card.also||[]}));ans.main=o.answer;ans.also=[...(o.also||[])];
 if(c.add)ans.also=[...new Set([...ans.also,c.add])];c.answer=ans;
 if(p.person)c.person=p.person;if(p.smallName!==undefined)c.smallName=p.smallName;
 cards.push(c)}
const counts={};for(const c of cards)counts[c.verdict]=(counts[c.verdict]||0)+1;
fs.writeFileSync(A+'v131-fix18.json',JSON.stringify({done:true,note:'V131 2부 — 고침-18 61장(ready 55 · need 6). 판정 하위 sonnet 3(21·21·19장) + 블라인드 haiku(질문이 바뀐 13장) + 등급 sonnet(13장) · 이 창이 n11922 · n11746 을 ok → fix 로 올림 · 안 바뀐 칸은 기계로 대조(이상 0) · 재료 quote 282줄 기계 대조(없음 22 · 못 엶 8)',counts,cards},null,1));
console.log(counts);console.log('fix',cards.filter(c=>c.verdict==='fix').map(c=>c.key).join(','));console.log('need',cards.filter(c=>c.verdict==='need').map(c=>c.key).join(','));console.log('add',cards.filter(c=>c.add).map(c=>c.key+':'+c.add));
