import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const A='data/pipeline/audit/';
const inp=R('web-desk/tone/보낼것/새카드-고침-23.json').items;
const out=new Map(R('web-desk/tone/받은것/새카드-고침-23.json').cards.map(c=>[c.key,c]));
const src=new Map();
for(const c of R(A+'v136-fix22.json').cards)src.set(c.key,['v136-fix22',c]);
for(const c of R(A+'v137-newcards.json').cards)src.set(c.key,['v137-newcards',c]);
const V=R(A+'v138-raw/verdicts.json');
const cards=[];const counts={ok:0,fix:0,need:0,fold:0};const regraded=[];
for(const it of inp){const k=it.key,g=out.get(k),[sn,s]=src.get(k),v=V[k];if(!v)throw new Error('no verdict '+k);
 const qc=(g.changed||[]).includes('question');
 const o={key:k,status:g.status,changed:g.changed,gptNote:g.note,verdict:v.verdict,advice:v.advice||'',fixed:v.verdict==='ok',newFlaws:v.newFlaws||[],unsureLines:v.unsureLines||[],claims:v.claims||[],note:v.note,
  unchangedCheck:'changed 밖 칸 그대로(기계 · 이상 0)',again:!!it.again,held:!!it.held,hintOnly:!!it.hintOnly,questionChanged:qc,
  grade:v.regrade?.grade??s.grade,gradeWhy:v.regrade?.why??s.gradeWhy,worth:s.worth,worthKind:s.worthKind,worthWhy:s.worthWhy};
 if(qc&&v.blind){o.blindAnswer=v.blind.answer;o.blindOthers=v.blind.others||[];o.blindClass=v.blind.class;o.carried=false}
 else{o.blindAnswer=s.blindAnswer;o.blindClass='carried';o.carried=`이전 판정 값을 그대로 옮김(${sn})`}
 o.add=v.addOverride==='null'?null:(s.add??null);
 o.answer=JSON.parse(JSON.stringify(s.answer));o.answer.also=[...(g.also||[])];
 o.smallName=s.smallName;
 if(v.regrade&&v.regrade.grade!==s.grade)regraded.push([k,g.answer,s.grade,v.regrade.grade]);
 counts[v.verdict]++;cards.push(o)}
const res={done:true,note:V._note,counts,adviceKeys:cards.filter(c=>c.advice).map(c=>c.key),gradeChanged:regraded,cards};
fs.writeFileSync(A+'v138-fix23.json',JSON.stringify(res,null,1));console.log(counts,res.adviceKeys,regraded);
