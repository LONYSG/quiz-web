import fs from 'node:fs';import {normalizeAnswer} from '../../../../shared/dist/index.js';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const A=new Map(R('../v125-newcards.json').cards.map(c=>[c.key,c])),B=new Map(R('../v125-fix10.json').cards.map(c=>[c.key,c]));
const out=R('kG.out.json');const W='../../../../web-desk/tone/';
const gpt=new Map(R(W+'받은것/새카드-고침-12.json').cards.map(c=>[c.key,c]));
const g5=R('g5.out.json'),g5m=R('g5.meta.json'),g5b=R('g5.blind.out.json');
const g5map=new Map(g5m.map(m=>[m.card,{g:g5.find(x=>x.key===m.key),b:g5b.find(x=>x.key===m.key)}]));
const EXTRA={n8024:{field:'question',span:'‘삶에서 중요한 것은 이기는 데 있지 않고 잘 싸우는 데 있다’는 말이 담긴 국제 스포츠 대회의 문구',why:'블라인드(haiku)가 다시 올림픽 정신으로 답함 — 질문이 문구 · 신조라는 글을 가리켜도 정신 일반(이웃 답)이 같이 맞는 답으로 나옴',right:'신조(creed)라는 낱말이나 선수 · 관중이 외는 문구라는 꼴(재료 안 사실)을 질문에 넣어 올림픽 정신과 갈리게 한다',kind:'unique'}};
const ADDQ={n8003:'탱크탑'};
const cards=[];
for(const j of out){const n=gpt.get(j.key);const old=A.get(j.key)||B.get(j.key);
 const qch=(n.changed||[]).includes('question');
 let verdict=j.verdict;const extra=EXTRA[j.key]?[EXTRA[j.key]]:[];if(extra.length&&verdict==='ok')verdict='fix';
 const base={key:j.key,status:n.status,verdict,changed:n.changed||[],fixed:j.fixed,newFlaws:[...(j.newFlaws||[]),...extra],note:j.note||'',gptNote:n.note||''};
 if(n.status!=='ready'){cards.push({...base,reason:n.note});continue}
 if(!qch){cards.push({...base,questionChanged:false,grade:old.grade,gradeWhy:old.gradeWhy,worth:old.worth,worthKind:old.worthKind,worthWhy:old.worthWhy,blindClass:old.blindClass,blindAnswer:old.blindAnswer,add:old.add??null,answer:old.answer,carried:'V125 값 그대로'});continue}
 const r=g5map.get(j.key);const acc=[n.answer,...(n.also||[])].map(normalizeAnswer);const exact=acc.includes(normalizeAnswer(r.b.answer));
 const ans=JSON.parse(JSON.stringify(old.answer));if(ADDQ[j.key]&&!ans.also.includes(ADDQ[j.key]))ans.also.push(ADDQ[j.key]);
 cards.push({...base,questionChanged:true,grade:r.g.grade,gradeWhy:r.g.gradeWhy,worth:r.g.worth,worthKind:r.g.kind,worthWhy:r.g.worthWhy,blindAnswer:r.b.answer,blindClass:exact?'match':(ADDQ[j.key]?'same':'wide'),add:ADDQ[j.key]||old.add||null,answer:ans,carried:'다시 매김(질문 바뀜)',oldGrade:old.grade,oldWorth:old.worth});}
const t={ok:0,fix:0,need:0};for(const c of cards)t[c.verdict]++;
fs.writeFileSync('../v126-fix12.json',JSON.stringify({done:true,note:'고침-12 14장: 짚은 곳 · 새 흠 판정 · 안 바뀐 칸 기계 대조 · 질문이 바뀐 ready 4장(n7963 · n8003 · n8024 · n8167)만 등급 · 알가치 · 블라인드 다시 · 나머지는 V125 값 그대로(add · answer 포함) · n8024 는 블라인드가 이웃(올림픽 정신)을 다시 내 이 창이 fix 로 더함',counts:t,cards},null,1));
console.log(t);for(const c of cards)if(c.questionChanged)console.log(c.key,'g',c.oldGrade,'>',c.grade,'w',c.oldWorth,'>',c.worth,'blind',c.blindAnswer,c.blindClass);
