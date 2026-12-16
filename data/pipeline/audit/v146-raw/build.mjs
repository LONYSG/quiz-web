import {CH} from "./cfg.mjs";
import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const D='data/pipeline/audit/v146-raw/';
const qc=R(D+'quotecheck.json');
const st=new Map();for(const r of qc.res)st.set(r.key+'|'+r.part,r.status);
try{for(const [k,v] of R(D+'status-final.json'))st.set(k,v)}catch{}
const L=(s)=>String(s??'').split('\n').join(' ¶ ');
const all=[];
for(const n of CH){const c=R(`web-desk/tone/받은것/새카드-${n}.json`);const m=R(`web-desk/tone/보낼것/새재료-${n}.json`);const mm=new Map(m.items.map(i=>[i.key,i]));
 for(const x of c.cards){if(x.status!=='ready')continue;all.push({n,x,it:mm.get(x.key),grade:m.grade})}}
const NG=4;const per=Math.ceil(all.length/NG);const GN="ABCD".split('');const groups={};
GN.forEach((g,i)=>{groups[g]=all.slice(i*per,(i+1)*per)});
for(const [g,list] of Object.entries(groups)){
 let txt=`## V145 내용 판정 ${g}\n\n`;const keys=[],blind=[];
 for(const {n,x,it,grade} of list){
   keys.push({key:x.key,chunk:n});blind.push(`${x.key}\t${x.question.replace(/\s+/g,' ')}`);
   txt+=`### ${x.key}  (묶음 ${n} · 목표 등급 ${grade})\n정답: ${x.answer}  (인정 답: ${(x.also||[]).join(' / ')})\n질문: ${x.question}\n힌트: ${x.hint}\n해설: ${x.explanation}\ngpt 가 쓴 재료칸(used): ${(x.used||[]).join(', ')}\n`;
   txt+=`-- 재료 (core · story · hintIdea) — quote 가 판정 근거이고, [기계] 는 이 창이 주소를 열어 quote 가 페이지에 있는지 기계로 대조한 결과 --\n`;
   const ps=[['core',it.core],...(it.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',it.hintIdea]];
   for(const [k,s] of ps){if(!s)continue;const fl=[s.legend?'legend':'',s.snippet?'snippet(검색결과 글에서 옮김)':'',s.unverified?'unverified':'',s.coreMismatch?'coreMismatch':'',(k==='core'&&it.coreUnverified)?'coreUnverified':''].filter(Boolean).join(',');
    txt+=`${k} [기계: ${st.get(x.key+'|'+k)||'?'}]${fl?' {'+fl+'}':''} ${s.url}\n   text: ${L(s.text)}\n   quote: ${L(s.quote)}\n`}
   if(it.legend)txt+=`재료 항목 legend: true\n`;
   if(it.care)txt+=`care: ${L(it.care)}\n`;if(it.hintRisk)txt+=`hintRisk: true (힌트가 정답 글자 조각을 가질 위험 표시 — 정답 낱말 하나하나와 힌트를 견줄 것)
`;txt+=`dictAlso: ${JSON.stringify(it.dictAlso||null)} · spelling: ${it.spelling}${it.spellNote?' · '+L(it.spellNote):''}\n\n`;}
 fs.writeFileSync(D+`k${g}.txt`,txt);fs.writeFileSync(D+`k${g}.meta.json`,JSON.stringify({chunk:g,keys}));fs.writeFileSync(D+`k${g}.blind.txt`,blind.join('\n')+'\n');
 console.log(g,keys.length,'cards');}
