import fs from 'node:fs';import {normalizeAnswer} from '../../../../../shared/dist/index.js';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const A='../../';const D='./';const W='../../../../../web-desk/tone/';
const src={};const add=(f,tag)=>{for(const c of R(A+f).cards)if(!src[c.key])src[c.key]={...c,_src:tag}};
add('v131-fix18.json','v131-fix18');add('v131-newcards.json','v131-newcards');add('v130-newcards19.json','v130-newcards19');add('v130-newcards.json','v130-newcards');add('v130-fix17.json','v130-fix17');add('v129-newcards.json','v129-newcards');
const inp=R(W+'보낼것/새카드-고침-19.json'),out=R(W+'받은것/새카드-고침-19.json');const om=new Map(out.cards.map(c=>[c.key,c]));
const J=new Map();for(const f of ['f1','f2','f3'])for(const j of R(D+f+'.out.json'))J.set(j.key,j);
const gm=R(D+'gmeta.json');const go=new Map(R(D+'g.out.json').map(g=>[g.key,g]));const bo=new Map(R(D+'blind.json').map(b=>[b.key,b]));
const G=new Map(),B=new Map();for(const c of gm.cards){G.set(c.card,go.get(c.key));B.set(c.card,bo.get(c.key))}
const OVR={n11686:{verdict:'fold',flaw:{field:'question',span:'충남 태안에서 먹고 남은 게장 국물로 묵은지를 끓여 내던 향토 음식',why:'held 장의 문제 줄(core)이 아직 쓰임 — core quote("게장 국물을 묵은지 김치와 함께 끓여 내는 음식")가 현재 위키 문서에 문장으로 없다(이 창이 페이지를 다시 열어 확인: 서산 · 태안 향토 음식 · 게장 국물은 있으나 "묵은지와 함께 끓임"을 말하는 문장은 없고, 도리어 묵은지에 꽃게를 넣고 끓이는 것은 전통과 거리가 멀다고 적혀 있음). 앞서 고쳤는데 다시 걸린 장(again)',kind:'outside',by:'이 창'}}};
const ADDBL={n12303:'시간의 끝을 위한 사중주'};
const live=R(A+'v132-raw/live-answers.json');const lset=new Set(live.rows.map(r=>normalizeAnswer(r[1])));
const coll={};for(const [k,v] of Object.entries(ADDBL))coll[k]=lset.has(normalizeAnswer(v));console.log('add 충돌',JSON.stringify(coll));
const BC={n12167:'match',n12303:'same',n12342:'match',n12344:'match',n12427:'match',n12529:'match',n11686:'match',n11761:'match',n11948:'match'};
const FOLDSET=new Set(['n11369','n11401','n11649','n11686','n11746','n11750','n11761','n11922','n11948']);
const cards=[];
for(const it of inp.items){const k=it.key;const o=om.get(k),j=J.get(k),p=src[k];const qch=(o.changed||[]).includes('question')&&o.status==='ready';
 let verdict=o.status==='need'?'need':j.verdict;let newFlaws=(j.newFlaws||[]).map(f=>({...f,by:'판정자'}));
 if(OVR[k]){verdict=OVR[k].verdict;newFlaws.push(OVR[k].flaw)}
 const advice=(it.again&&(verdict==='fold'||verdict==='need'));
 const c={key:k,status:o.status,changed:o.changed||[],gptNote:o.note,verdict,advice:advice?'접음 권함':'',fixed:verdict==='ok'?true:(o.status==='need'?null:(newFlaws.length?false:true)),newFlaws,
  unsureLines:j.unsureLines||[],claims:j.claims||[],note:[j.note,j.needNote].filter(Boolean).join(' · ')+(OVR[k]?' · 이 창이 ok → '+OVR[k].verdict+' 로 올림':''),
  unchangedCheck:'changed 밖 칸 그대로(기계 · 42장 이상 0)',again:!!it.again,held:!!it.held,hintOnly:!!it.hintOnly,foldAdvice:advice,questionChanged:qch};
 if(o.status==='need'){c.needWhy=o.note;if(it.again)c.note=(c.note?c.note+' · ':'')+'again 장이 이번에도 need → 접음 권함(세 번째 고침을 돌리지 않는다)'}
 if(qch){const g=G.get(k),b=B.get(k);Object.assign(c,{grade:g.grade,gradeWhy:g.gradeWhy,worth:g.worth,worthKind:g.kind,worthWhy:g.worthWhy,blindAnswer:b.answer,blindOthers:b.others,blindClass:BC[k],carried:false});c.add=ADDBL[k]&&!coll[k]?ADDBL[k]:null}
 else Object.assign(c,{grade:p?.grade??null,gradeWhy:p?.gradeWhy??null,worth:p?.worth??null,worthKind:p?.worthKind??null,worthWhy:p?.worthWhy??null,blindAnswer:p?.blindAnswer??p?.blind??null,blindClass:'carried',carried:'이전 판정 값을 그대로 옮김('+(p?._src||'없음')+')',add:p?.add??null});
 const ans=JSON.parse(JSON.stringify(p?.answer||{main:it.card.answer,also:it.card.also||[]}));ans.main=o.answer;ans.also=[...(o.also||[])];
 if(c.add)ans.also=[...new Set([...ans.also,c.add])];c.answer=ans;
 if(p?.person)c.person=p.person;if(p?.smallName!==undefined)c.smallName=p.smallName;
 cards.push(c)}
const counts={};for(const c of cards)counts[c.verdict]=(counts[c.verdict]||0)+1;
const adviceKeys=cards.filter(c=>c.advice).map(c=>c.key);
fs.writeFileSync(A+'v132-fix19.json',JSON.stringify({done:true,note:'V132 2부 — 고침-19 42장(ready 38 · need 4). 판정 하위 sonnet 3(14·14·14장) + 블라인드 haiku(질문이 바뀐 9장) + 등급 sonnet(9장 + 금 앵커 4) · 이 창이 n11686 을 ok → fold 로 올림 · 안 바뀐 칸은 기계로 대조(이상 0) · 재료 quote 210줄 기계 대조(처음 못 맞춘 26 → 위키 원문 · 페이지 직접으로 n12344 · n12303 · n11922 · n12342 확인)',counts,adviceKeys,cards},null,1));
console.log(counts,'접음 권함',adviceKeys.join(','));console.log('fix',cards.filter(c=>c.verdict==='fix').map(c=>c.key).join(','));console.log('need',cards.filter(c=>c.verdict==='need').map(c=>c.key).join(','));
console.log('qchanged',cards.filter(c=>c.questionChanged).map(c=>c.key+':'+c.grade+'/'+c.worth+'/'+c.blindClass).join(' '));console.log('carried null',cards.filter(c=>c.grade==null).map(c=>c.key));
