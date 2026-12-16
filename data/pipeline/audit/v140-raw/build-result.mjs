import fs from 'node:fs';
import V0 from './verdicts.mjs';
import O from './verdicts-ok.mjs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const A='data/pipeline/audit/';
const inp=R('web-desk/tone/보낼것/새카드-고침-24.json').items;
const out=new Map(R('web-desk/tone/받은것/새카드-고침-24.json').cards.map(c=>[c.key,c]));
const src=new Map();
for(const c of R(A+'v139-newcards.json').cards)src.set(c.key,['v139-newcards',c]);
for(const c of R(A+'v138-fix23.json').cards)if(inp.find(i=>i.key===c.key&&i.again))src.set(c.key,['v138-fix23',c]);
const V={...O};for(const k of Object.keys(V0))if(!k.startsWith('_'))V[k]=V0[k];
// blind outputs
const bl=new Map();
for(const g of [1,2,3,4]){const meta=R(`tmp/v140/b${g}.meta.json`),o1=R(`tmp/v140/b${g}.out1.json`),o2=R(`tmp/v140/b${g}.out2.json`);
 for(const [id,key] of meta){bl.set(key,{q:o1.find(x=>x.id===id),h:o2.find(x=>x.id===id)})}}
const cards=[];const counts={ok:0,fix:0,need:0,fold:0};const regraded=[];const missing=[];
for(const it of inp){const k=it.key,g=out.get(k),s=src.get(k)?.[1],sn=src.get(k)?.[0],v=V[k];
 if(!v){missing.push(k);continue}
 if(!s)throw new Error('no src '+k);
 const qc=(g.changed||[]).includes('question')&&g.status==='ready';
 const o={key:k,status:g.status,changed:g.changed,gptNote:g.note,verdict:v.verdict,advice:v.advice||'',fixed:v.verdict==='ok',
  newFlaws:v.newFlaws||[],unsureLines:v.unsureLines||[],claims:v.claims||[],note:v.note,
  unchangedCheck:'changed 밖 칸 그대로(기계 · 이상 0)',again:!!it.again,held:!!it.held,hintOnly:!!it.hintOnly,questionChanged:qc,
  grade:v.regrade?.grade??s.grade,gradeWhy:v.regrade?.why??s.gradeWhy,worth:s.worth,worthKind:s.worthKind,worthWhy:s.worthWhy};
 const b=bl.get(k);
 if(qc&&b){o.blindAnswer=b.q.answer;o.blindOthers=b.q.others||[];o.blindAnswerWithHint=b.h.answer;o.blindOthersWithHint=b.h.others||[];o.blindClass=v.blind?.class||'clean';o.carried=false}
 else{o.blindAnswer=s.blindAnswer;o.blindClass='carried';o.carried=`이전 판정 값을 그대로 옮김(${sn})`}
 o.add=v.addOverride??(s.add??null);
 o.answer=JSON.parse(JSON.stringify(s.answer));o.answer.also=[...(g.also||[])];
 o.smallName=s.smallName;
 if(v.regrade&&v.regrade.grade!==s.grade)regraded.push([k,g.answer,s.grade,v.regrade.grade]);
 counts[v.verdict]++;cards.push(o)}
if(missing.length)throw new Error('missing verdict '+missing);
const res={done:true,note:V0._note,counts,adviceKeys:cards.filter(c=>c.advice).map(c=>c.key),gradeChanged:regraded,cards};
fs.writeFileSync(A+'v140-fix24.json',JSON.stringify(res,null,1));console.log(counts,res.adviceKeys,regraded,cards.length);
