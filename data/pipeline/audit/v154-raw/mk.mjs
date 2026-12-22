import fs from 'node:fs';
import {R,D,ROOT,load} from './lib.mjs';
const {all}=load();
// blind
for(let i=0;i<4;i++){const list=all.slice(i*45,(i+1)*45);const n='bl'+(i+1);const meta=list.map((o,k)=>[`${n}-${String(k+1).padStart(2,'0')}`,o.x.key]);
fs.writeFileSync(D+n+'.meta.json',JSON.stringify(meta));
fs.writeFileSync(D+n+'.A.txt',list.map((o,k)=>`${meta[k][0]}\t${o.x.question.replace(/\s+/g,' ')}`).join('\n')+'\n');
fs.writeFileSync(D+n+'.B.txt',list.map((o,k)=>`${meta[k][0]}\t${o.x.question.replace(/\s+/g,' ')}\t힌트: ${o.x.hint.replace(/\s+/g,' ')}`).join('\n')+'\n');}
// grade: 6 groups + gold + worth anchors
const gold=R(D+'gold.json');
const old=fs.readFileSync(ROOT+'data/pipeline/audit/v150-raw/gA1.txt','utf8');const oldm=R(ROOT+'data/pipeline/audit/v150-raw/gA1.meta.json');
const anchors=oldm.anchors.filter(a=>a.kind==='worth').map(a=>{const i=old.indexOf('### '+a.key+'\n');let j=old.indexOf('\n### ',i+5);if(j<0)j=old.length;return{gold:a.gold,body:old.slice(old.indexOf('\n',i)+1,j).trim()}});
for(let g=0;g<6;g++){const n='g'+(g+1);const cards=all.filter((_,i)=>i%6===g);
 const extra=[...gold.map(x=>({kind:'grade',gold:x.grade,goldId:x.id,body:`분야: (분야 미상)\n질문: ${x.q}\n정답: ${x.a}\n해설: ${x.exp}\n힌트: ${x.hint}`})),...anchors.map(a=>({kind:'worth',gold:a.gold,body:a.body}))];
 const step=Math.floor(cards.length/extra.length);const arr=[];let e=0;
 cards.forEach((o,i)=>{arr.push({card:o});if((i+1)%step===0&&e<extra.length)arr.push({ex:extra[(e+++g*4)%extra.length]})});
 while(e<extra.length)arr.push({ex:extra[(e+++g*4)%extra.length]});
 let txt=`## V154 ${n} (${arr.length}건)\n\n`;const map=[];
 arr.forEach((a,i)=>{const id=`${n}-${String(i+1).padStart(3,'0')}`;
  if(a.card){const o=a.card;txt+=`### ${id}\n분야: ${[o.it.major,o.it.mid,o.it.sub].join(' > ')}\n질문: ${o.x.question}\n정답: ${o.x.answer}  (변형: ${(o.x.also||[]).join(' / ')||'없음'})\n해설: ${o.x.explanation}\n힌트: ${o.x.hint}\n\n`;map.push({id,key:o.x.key})}
  else{txt+=`### ${id}\n${a.ex.body}\n\n`;map.push({id,anchor:a.ex.kind,gold:a.ex.gold,goldId:a.ex.goldId})}});
 fs.writeFileSync(D+n+'.txt',txt);fs.writeFileSync(D+n+'.meta.json',JSON.stringify(map));console.log(n,arr.length)}
