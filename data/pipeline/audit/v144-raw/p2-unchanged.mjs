import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const inp=R('web-desk/tone/보낼것/새카드-고침-26.json').items;
const out=new Map(R('web-desk/tone/받은것/새카드-고침-26.json').cards.map(c=>[c.key,c]));
let bad=0;
for(const it of inp){const g=out.get(it.key),c=it.card,ch=g.changed||[];
 for(const f of Object.keys(c)){ if(['status','changed','note','used','plan'].includes(f))continue;
  const same=JSON.stringify(c[f])===JSON.stringify(g[f]);
  if(!same&&!ch.includes(f)){bad++;console.log('DIFF outside changed',it.key,f,JSON.stringify(c[f]),'=>',JSON.stringify(g[f]))}
  if(same&&ch.includes(f)){console.log('changed but same',it.key,f)}}
 for(const f of Object.keys(g)){ if(!(f in c)&&!['status','changed','note','chunk'].includes(f))console.log('new field',it.key,f)}
 if(g.chunk!==it.chunk)console.log('chunk diff',it.key)}
console.log('unchanged-outside diffs',bad);
