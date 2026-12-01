import fs from 'node:fs';import {normalizeAnswer} from '../../../../shared/dist/index.js';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const v23=new Map(R('../v123-newcards.json').cards.map(c=>[c.key,c]));
const out=R('kG.out.json');const inp=R('../../../../web-desk/tone/보낼것/새카드-고침-9.json').items;
const gpt=new Map(R('../../../../web-desk/tone/받은것/새카드-고침-9.json').cards.map(c=>[c.key,c]));
const g5=R('g5.out.json'),g5m=R('g5.meta.json'),g5b=R('g5.blind.out.json');
const g5map=new Map(g5m.map((m,i)=>[m.card,{g:g5.find(x=>x.key===m.key),b:g5b.find(x=>x.key===m.key)}]));
const cards=[];
for(const j of out){const it=inp.find(x=>x.key===j.key);const n=gpt.get(j.key);const old=v23.get(j.key);
 const qch=(n.changed||[]).includes('question');
 const base={key:j.key,chunk:n.chunk,status:n.status,verdict:j.verdict,changed:n.changed||[],fixed:j.fixed,newFlaws:j.newFlaws,note:j.note||'',gptNote:n.note||''};
 if(n.status!=='ready'){cards.push({...base,reason:n.note});continue}
 if(!qch){cards.push({...base,questionChanged:false,grade:old.grade,gradeWhy:old.gradeWhy,worth:old.worth,worthKind:old.worthKind,worthWhy:old.worthWhy,blindClass:old.blindClass,blindAnswer:old.blindAnswer,add:old.add??null,answer:old.answer,carried:'V123 값 그대로'});continue}
 const r=g5map.get(j.key);const acc=[n.answer,...(n.also||[])].map(normalizeAnswer);const exact=acc.includes(normalizeAnswer(r.b.answer));
 cards.push({...base,questionChanged:true,grade:r.g.grade,gradeWhy:r.g.gradeWhy,worth:r.g.worth,worthKind:r.g.kind,worthWhy:r.g.worthWhy,blindAnswer:r.b.answer,blindClass:exact?'match':'?',add:old.add??null,answer:old.answer,carried:'다시 매김(질문 바뀜)',oldGrade:old.grade,oldWorth:old.worth});}
const t={ok:0,fix:0,need:0};for(const c of cards)t[c.verdict]++;
fs.writeFileSync('../v124-fix9.json',JSON.stringify({done:true,note:'고침-9 43장: 짚은 곳 · 새 흠 · 안 바뀐 칸 기계 대조(위반 0) · 질문이 바뀐 ready 5장만 등급 · 알가치 · 블라인드 다시 · 나머지는 V123 값 그대로(add · answer 포함)',counts:t,cards},null,1));
console.log(t);for(const c of cards)if(c.questionChanged)console.log(c.key,'g',c.oldGrade,'>',c.grade,'w',c.oldWorth,'>',c.worth,'blind',c.blindAnswer,c.blindClass,'|',n=gpt.get(c.key).answer,JSON.stringify(gpt.get(c.key).also));
