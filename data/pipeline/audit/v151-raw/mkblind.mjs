import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const out=R('web-desk/tone/받은것/새카드-고침-32.json').cards.filter(c=>c.status==='ready');
const qa=out.filter(c=>(c.changed||[]).includes('question'));
const hb=out.filter(c=>(c.changed||[]).includes('question')||(c.changed||[]).includes('hint'));
fs.mkdirSync('tmp/v151',{recursive:true});
fs.writeFileSync('tmp/v151/A.txt',qa.map((c,i)=>`a-${String(i+1).padStart(2,'0')}\t${c.question}`).join('\n')+'\n');
fs.writeFileSync('tmp/v151/A.meta.json',JSON.stringify(qa.map((c,i)=>[`a-${String(i+1).padStart(2,'0')}`,c.key,c.answer,c.also])));
const half=Math.ceil(hb.length/2);
[hb.slice(0,half),hb.slice(half)].forEach((part,g)=>{
 fs.writeFileSync(`tmp/v151/B${g+1}.txt`,part.map((c,i)=>`b${g+1}-${String(i+1).padStart(2,'0')}\t${c.question}\t힌트: ${c.hint}`).join('\n')+'\n');
 fs.writeFileSync(`tmp/v151/B${g+1}.meta.json`,JSON.stringify(part.map((c,i)=>[`b${g+1}-${String(i+1).padStart(2,'0')}`,c.key,c.answer,c.also])));
});
console.log('A',qa.length,qa.map(c=>c.key).join(' '));console.log('B',hb.length);
