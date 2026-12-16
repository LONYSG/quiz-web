import fs from 'node:fs';
import {V,NOTE} from './verdicts.mjs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const A='data/pipeline/audit/';
const inp=R('web-desk/tone/보낼것/새카드-고침-27.json').items;
const out=new Map(R('web-desk/tone/받은것/새카드-고침-27.json').cards.map(c=>[c.key,c]));
const src=new Map();
for(const c of R(A+'v141-newcards.json').cards)src.set(c.key,['v141-newcards',c]);
for(const c of R(A+'v140-fix24.json').cards)if(inp.find(i=>i.key===c.key&&i.again))src.set(c.key,['v140-fix24',c]);
const cards=[];const counts={ok:0,fix:0,need:0,fold:0};const regraded=[];
for(const it of inp){const k=it.key,g=out.get(k),sv=src.get(k),s=sv?.[1],sn=sv?.[0],v=V[k]||{};
 const verdict=v.verdict||'ok';
 const qc=(g.changed||[]).includes('question')&&g.status==='ready';
 const o={key:k,status:g.status,changed:g.changed,gptNote:g.note,verdict,advice:v.advice||'',fixed:verdict==='ok',
  newFlaws:v.newFlaws||[],unsureLines:v.unsureLines||[],claims:v.claims||[],note:v.note||'',
  unchangedCheck:'changed 밖 칸 그대로(기계 · 이상 0)',again:!!it.again,held:!!it.held,hintOnly:!!it.hintOnly,needRetry:!!it.needRetry,questionChanged:qc};
 const prevGrade=s?.grade??it.card.grade;
 o.grade=v.regrade?.grade??prevGrade;o.gradeWhy=v.regrade?.why??s?.gradeWhy??'';
 o.worth=v.worth??s?.worth;o.worthKind=v.worthKind??s?.worthKind;o.worthWhy=v.worthWhy??s?.worthWhy;
 if(qc&&v.blind){o.blindAnswer=v.blind.A;o.blindOthers=v.blind.Ao;o.blindAnswerWithHint=v.blind.B;o.blindOthersWithHint=v.blind.Bo;o.blindClass=v.blind.cls;o.carried=false}
 else if(s){o.blindAnswer=s.blindAnswer;o.blindClass='carried';o.carried=`이전 판정 값을 그대로 옮김(${sn})`}
 else{o.blindClass='none';o.carried=false}
 o.add=v.add??(s?.add??null);
 if(s){o.answer=JSON.parse(JSON.stringify(s.answer));o.answer.main=g.answer;o.answer.also=[...(g.also||[])]}
 else o.answer={main:g.answer,also:[...(g.also||[])],spelling:it.material.spelling||'none',dictHits:{},wikiSeen:{},note:'재료의 spelling 칸을 따름'};
 o.smallName=s?.smallName??false;
 if(o.grade!==prevGrade)regraded.push([k,g.answer,prevGrade,o.grade]);
 counts[verdict]++;cards.push(o)}
const res={done:true,note:NOTE,counts,adviceKeys:cards.filter(c=>c.advice).map(c=>c.key),gradeChanged:regraded,cards};
fs.writeFileSync(A+'v146-fix25.json',JSON.stringify(res,null,1));console.log(counts,res.adviceKeys,JSON.stringify(regraded),cards.length);
