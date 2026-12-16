import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const cards=R('../v146-newcards.json').cards;const CH=[467,468,469,470,471,472,473,474,475,476,477,478,479,480,482,486,487,488,489,490];
const meta=new Map(),total={},need={};
for(const n of CH){const m=R(`../../../../web-desk/tone/보낼것/새재료-${n}.json`);const c=R(`../../../../web-desk/tone/받은것/새카드-${n}.json`);total[n]=c.cards.length;need[n]=c.cards.filter(x=>x.status!=='ready').length;for(const it of m.items)meta.set(it.key,{major:it.major,mid:it.mid,sub:it.sub,n,grade:m.grade})}
let o='';
// 묶음별 표
o+='| 묶음 | 목표 | 조사자 | 재료 | ready | need | ok | fix | fix 키 |\n|---|---|---|---|---|---|---|---|---|\n';
let T={t:0,r:0,n:0,ok:0,fix:0};
for(const n of CH){const cs=cards.filter(c=>+c.chunk===n);const fx=cs.filter(c=>c.verdict!=='ok');const g=meta.get(cs[0].key).grade;
 o+=`| ${n} | ${g} | ${n>=487?'max Sonnet':'web'} | ${total[n]} | ${cs.length} | ${need[n]} | ${cs.length-fx.length} | ${fx.length} | ${fx.map(c=>c.key).join(' ')} |\n`;T.t+=total[n];T.r+=cs.length;T.n+=need[n];T.ok+=cs.length-fx.length;T.fix+=fx.length}
o+=`| 합계 | | | ${T.t} | ${T.r} | ${T.n} | ${T.ok} | ${T.fix} | |\n`;
fs.writeFileSync('report-t1.txt',o);
// fix 마다 한 줄
let f='';for(const c of cards)for(const x of c.fixes)f+=`- ${c.key} ${c.answer.main} · ${x.field} · ${x.kind} · "${(x.span||'').replace(/\s+/g,' ').slice(0,110)}" · ${(x.why||'').replace(/\s+/g,' ')}\n`;
fs.writeFileSync('report-t2.txt',f);
// 등급 표
const gm={};for(const c of cards){const k=meta.get(c.key).grade;(gm[k]??={})[c.grade]=(gm[k][c.grade]||0)+1}
let g='| 목표 | 장수 | 5 | 4 | 3 | 2 | 1 | 목표와 같음 |\n|---|---|---|---|---|---|---|---|\n';
for(const k of [5,4]){const v=gm[k];const n=Object.values(v).reduce((a,b)=>a+b,0);g+=`| ${k} | ${n} | ${v[5]||0} | ${v[4]||0} | ${v[3]||0} | ${v[2]||0} | ${v[1]||0} | ${v[k]||0} (${Math.round(100*(v[k]||0)/n)}%) |\n`}
// 소분류 줄
const lo={};for(const c of cards){const m=meta.get(c.key);if(m.grade===5&&c.grade<=3){const k=m.major+' > '+m.mid+' > '+m.sub;(lo[k]??=[]).push(c.grade+':'+c.answer.main)}}
let l='';for(const [k,v] of Object.entries(lo).sort())l+=`· ${k} — ${v.join(' · ')}\n`;
fs.writeFileSync('report-t3.txt',g+'\n'+l);
// 블라인드
let b='| 키 | 정답 | 블라인드 | 분류 | 비고 |\n|---|---|---|---|---|\n';
for(const c of cards)if(c.blindClass!=='match')b+=`| ${c.key} | ${c.answer.main} | ${c.blind} | ${c.blindClass} | ${c.add?'add: '+c.add:''} |\n`;
fs.writeFileSync('report-t4.txt',b);
// smallName
fs.writeFileSync('report-t5.txt',cards.filter(c=>c.smallName).map(c=>`${c.key} ${c.answer.main}(${c.grade}/${c.worth})`).join(' · '));
// 알가치 1 목록
fs.writeFileSync('report-t6.txt',cards.filter(c=>c.worth===1).map(c=>`${c.key} ${c.answer.main}(등급${c.grade})`).join(' · '));
console.log(o);
