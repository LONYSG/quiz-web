import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const out=R('web-desk/tone/받은것/새카드-고침-27.json').cards.filter(c=>(c.changed||[]).includes('question')&&c.status==='ready');
console.log(out.length,out.map(c=>c.key).join(' '));
// 섞어서 4묶음(주제가 겹치지 않게 키 순서 뒤섞기)
const order=out.map((c,i)=>[(i*7)%out.length,c]).sort((a,b)=>a[0]-b[0]||0).map(x=>x[1]);
const G=4;const per=Math.ceil(out.length/G);
fs.mkdirSync('tmp/v146',{recursive:true});
for(let g=0;g<G;g++){const part=out.filter((_,i)=>i%G===g);
 const id=(i)=>`b${g+1}-${String(i+1).padStart(2,'0')}`;
 const txt='[A 부분 — 질문만]\n'+part.map((c,i)=>`${id(i)}\t${c.question}`).join('\n')+'\n\n[B 부분 — 질문 + 힌트]\n'+part.map((c,i)=>`${id(i)}\t질문: ${c.question}\n\t힌트: ${c.hint}`).join('\n')+'\n';
 fs.writeFileSync(`tmp/v146/b${g+1}.blind.txt`,txt);
 fs.writeFileSync(`tmp/v146/b${g+1}.meta.json`,JSON.stringify(part.map((c,i)=>[id(i),c.key,c.answer,c.also])));
 console.log(g+1,part.map(c=>c.key).join(' '));}
