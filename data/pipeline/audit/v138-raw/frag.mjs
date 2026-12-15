import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const out=R('web-desk/tone/받은것/새카드-고침-23.json').cards;
const strip=s=>s.replace(/[\s·\-()（）'’‘"“”,.?!~]/g,'').toLowerCase();
for(const c of out){const forms=[c.answer,...(c.also||[])].filter(a=>/[가-힣]/.test(a));
 const frs=new Set();for(const f of forms){const t=strip(f);for(let i=0;i+2<=t.length;i++)frs.add(t.slice(i,i+2))}
 for(const field of ['question','hint']){const t=strip(c[field]);const hit=[...frs].filter(x=>t.includes(x));
  if(hit.length)console.log(c.key,c.answer,field,JSON.stringify(hit))}}
