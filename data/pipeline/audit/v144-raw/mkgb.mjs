import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const T='web-desk/tone/';const D='data/pipeline/audit/v144-raw/';
const items=[];// {id,key,part,x(card),mat}
for(const n of [501,502,503,504,505]){const c=R(T+`받은것/새카드-${n}.json`);const m=R(T+`보낼것/새재료-${n}.json`);const mm=new Map(m.items.map(i=>[i.key,i]));for(const x of c.cards)if(x.status==='ready')items.push({key:x.key,part:1,chunk:n,x,mat:mm.get(x.key),target:m.grade})}
const inp=R(T+'보낼것/새카드-고침-26.json').items;const out=new Map(R(T+'받은것/새카드-고침-26.json').cards.map(c=>[c.key,c]));
const p2=[];for(const it of inp){const a=out.get(it.key);p2.push({key:it.key,part:2,x:a,before:it.card,mat:it.material,it,qchanged:(a.changed||[]).includes('question')})}
const gold=R(D+'gold.json');
// grade set: part1 all + part2 questionChanged ready (+n14610 need excluded)
const gset=[...items.map(i=>({key:i.key,x:i.x,mat:i.mat})),...p2.filter(p=>p.qchanged&&p.x.status==='ready').map(p=>({key:p.key,x:p.x,mat:p.mat}))];
console.log('grade cards',gset.length,'gold',gold.length);
const NG=4;const groups=Array.from({length:NG},()=>[]);
gset.forEach((c,i)=>groups[i%NG].push({kind:'card',...c}));
gold.forEach((g,i)=>groups[(i+1)%NG].push({kind:'gold',g}));
// interleave deterministic shuffle: put gold at spaced positions
const meta={};
groups.forEach((gr,gi)=>{const gid='g'+(gi+1);
 // spread gold
 const cards=gr.filter(x=>x.kind==='card'),golds=gr.filter(x=>x.kind==='gold');const arr=[];const step=Math.max(1,Math.floor(cards.length/(golds.length+1)));let gi2=0;cards.forEach((c,i)=>{arr.push(c);if((i+1)%step===0&&gi2<golds.length)arr.push(golds[gi2++])});while(gi2<golds.length)arr.push(golds[gi2++]);
 let txt=`## V144 ${gid} (${arr.length}건)\n\n`;const mp=[];let ci=0,ai=0;
 for(const e of arr){let id;if(e.kind==='card'){ci++;id=`${gid}-${String(ci).padStart(3,'0')}`;const x=e.x,m=e.mat;txt+=`### ${id}\n분야: ${[m.major,m.mid,m.sub].filter(Boolean).join(' > ')||'(분야 미상)'}\n질문: ${x.question}\n정답: ${x.answer}${(x.also||[]).length?'  (변형: '+x.also.join(' / ')+')':''}\n해설: ${x.explanation}\n힌트: ${x.hint||'(없음)'}\n\n`;mp.push({id,key:e.key})}
  else{ai++;id=`${gid}-a${ai+1}`;const g=e.g;txt+=`### ${id}\n분야: (분야 미상)\n질문: ${g.q}\n정답: ${g.a}\n해설: ${g.exp}\n힌트: ${g.hint||'(없음)'}\n\n`;mp.push({id,gold:true,goldId:g.id,goldGrade:g.grade})}}
 fs.writeFileSync(D+gid+'.txt',txt);fs.writeFileSync(D+gid+'.meta.json',JSON.stringify(mp));console.log(gid,arr.length)});
// blind: all questions of part 1 + part 2 qchanged (incl need n14610) ; 4 groups
const bl=[...items.map(i=>({key:i.key,q:i.x.question,h:i.x.hint})),...p2.filter(p=>p.qchanged).map(p=>({key:p.key,q:p.x.question,h:p.x.hint}))];
const BN=4;const bg=Array.from({length:BN},()=>[]);bl.forEach((b,i)=>bg[(i*7)%BN===undefined?0:i%BN].push(b));
bg.forEach((g,i)=>{const id=(j)=>`b${i+1}-${String(j+1).padStart(2,'0')}`;
 const txt='[A 부분 — 질문만]\n'+g.map((c,j)=>`${id(j)}\t${c.q}`).join('\n')+'\n\n[B 부분 — 질문 + 힌트]\n'+g.map((c,j)=>`${id(j)}\t질문: ${c.q}\n\t힌트: ${c.h}`).join('\n')+'\n';
 fs.writeFileSync(D+`b${i+1}.blind.txt`,txt);fs.writeFileSync(D+`b${i+1}.meta.json`,JSON.stringify(g.map((c,j)=>[id(j),c.key])));console.log('blind',i+1,g.length)});
