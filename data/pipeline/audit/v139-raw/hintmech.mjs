import {CH} from "./cfg.mjs";
import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const hg=new Map();for(const g of 'ABCDEFGHIJKL')for(const c of R('k'+g+'.out.json'))hg.set(c.key,c.hintGate||[]);
const keep=(s)=>String(s).replace(/[^가-힣]/g,'');
const grams=(s)=>{const t=keep(s);const o=new Set();for(let i=0;i+2<=t.length;i++)o.add(t.slice(i,i+2));return o};
const rows=[];let n=0;
for(const c of CH)for(const x of R('../../../../web-desk/tone/받은것/새카드-'+c+'.json').cards){if(x.status!=='ready')continue;n++;
 const ans=[x.answer,...(x.also||[])].filter(a=>/[가-힣]/.test(a));const hs=grams(x.hint),qs=grams(x.question);
 const hit=new Set();for(const a of ans){for(const g of grams(a))if(hs.has(g))hit.add(g)}
 if(hit.size){rows.push({key:x.key,a:x.answer,hit:[...hit],inQ:[...hit].every(g=>qs.has(g)),judged:hg.get(x.key)})}}
console.log('ready',n,'hint∩answer 2-gram cards',rows.length);
for(const r of rows)console.log(r.key,r.a,'|',r.hit.join(','),'|질문에도',r.inQ?'전부':'일부 없음','| 판정자 gate:',(r.judged||[]).join('/')||'-');
