import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const map={};const rows=[];let tot=0,same=0,within=0;
for(let g=1;g<=4;g++){const meta=R(`g${g}.meta.json`),o=R(`g${g}.out.json`);
 if(meta.length!==o.length)console.log('COUNT',g,meta.length,o.length);
 meta.forEach((m,i)=>{const r=o[i];if(r.key!==m.id)console.log('KEY?',m.id,r.key);
  if(m.gold){tot++;if(r.grade===m.goldGrade)same++;if(Math.abs(r.grade-m.goldGrade)<=1)within++;rows.push(`${m.goldId}(금${m.goldGrade}→${r.grade})`)}else map[m.key]=r})}
console.log('금 표본 일치',same+'/'+tot,'±1',within+'/'+tot);console.log(rows.join(' '));
fs.writeFileSync('grade-map.json',JSON.stringify(map));console.log(Object.keys(map).length,'cards');
