import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const D='data/pipeline/audit/v127-raw/';
const qc=R(D+'quotecheck.json');let rt=[];try{rt=R(D+'retry.json')}catch{}
const st=new Map();for(const r of qc.res)st.set(r.key+'|'+r.part,r.status);
for(const r of rt)st.set(r.key+'|'+r.part,r.now);
const groups={A:[210,211,212,213],B:[214,215,216],C:[217,218,219],D:[220,221,222],E:[223,224,225],F:[226,227,228],G:[229,230,231,232],H:[233,234,235]};
const L=(s)=>String(s??'').split('\n').join(' ¶ ');
for(const [g,chs] of Object.entries(groups)){
 let txt=`## V127 내용 판정 ${g} (묶음 ${chs.join(' · ')})\n\n`;const keys=[],blind=[];
 for(const n of chs){const c=R(`web-desk/tone/받은것/새카드-${n}.json`);const m=R(`web-desk/tone/보낼것/새재료-${n}.json`);const mm=new Map(m.items.map(i=>[i.key,i]));
  for(const x of c.cards){const it=mm.get(x.key);
   if(x.status!=='ready'){txt+=`### ${x.key} (묶음 ${n}) — status ${x.status} · 건너뜀\n\n`;continue}
   keys.push({key:x.key,chunk:n});blind.push(`${x.key}\t${x.question.replace(/\s+/g,' ')}`);
   txt+=`### ${x.key}  (묶음 ${n} · 목표 등급 ${m.grade})\n정답: ${x.answer}  (인정 답: ${(x.also||[]).join(' / ')})\n질문: ${x.question}\n힌트: ${x.hint}\n해설: ${x.explanation}\ngpt 가 쓴 재료칸(used): ${(x.used||[]).join(', ')}\n`;
   txt+=`-- 재료 (core · story · hintIdea) — quote 가 판정 근거이고, [기계] 는 이 창이 주소를 열어 quote 가 페이지에 있는지 기계로 대조한 결과 --\n`;
   const ps=[['core',it.core],...(it.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',it.hintIdea]];
   for(const [k,s] of ps){if(!s)continue;const fl=[s.legend?'legend':'',s.unverified?'unverified':'',s.coreMismatch?'coreMismatch':'',(k==='core'&&it.coreUnverified)?'coreUnverified':''].filter(Boolean).join(',');
    txt+=`${k} [기계: ${st.get(x.key+'|'+k)||'?'}]${fl?' {'+fl+'}':''} ${s.url}\n   text: ${L(s.text)}\n   quote: ${L(s.quote)}\n`}
   if(it.legend)txt+=`재료 항목 legend: true\n`;
   if(it.care)txt+=`care: ${L(it.care)}\n`;txt+=`spelling: ${it.spelling}${it.spellNote?' · '+L(it.spellNote):''}\n\n`;}}
 fs.writeFileSync(D+`k${g}.txt`,txt);fs.writeFileSync(D+`k${g}.meta.json`,JSON.stringify({chunk:g,keys}));fs.writeFileSync(D+`k${g}.blind.txt`,blind.join('\n')+'\n');
 console.log(g,keys.length,'cards');}
