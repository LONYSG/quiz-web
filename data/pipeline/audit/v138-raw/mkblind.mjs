import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const out=R('web-desk/tone/받은것/새카드-고침-23.json').cards.filter(c=>(c.changed||[]).includes('question')&&c.status==='ready');
console.log(out.length,out.map(c=>c.key).join(' '));
const G=4;const per=Math.ceil(out.length/G);
for(let g=0;g<G;g++){const part=out.slice(g*per,(g+1)*per);
 fs.writeFileSync(`tmp/v138/b${g+1}.q.txt`,part.map((c,i)=>`b${g+1}-${String(i+1).padStart(2,'0')}\t${c.question}`).join('\n')+'\n');
 fs.writeFileSync(`tmp/v138/b${g+1}.h.txt`,part.map((c,i)=>`b${g+1}-${String(i+1).padStart(2,'0')}\t질문: ${c.question}\n\t힌트: ${c.hint}`).join('\n')+'\n');
 fs.writeFileSync(`tmp/v138/b${g+1}.meta.json`,JSON.stringify(part.map((c,i)=>[`b${g+1}-${String(i+1).padStart(2,'0')}`,c.key,c.answer,c.also])));}
