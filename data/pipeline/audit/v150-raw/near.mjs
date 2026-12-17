import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const D='data/pipeline/audit/v150-raw/';
const qc=R(D+'quotecheck.json');const pages=R(D+'pages.json');
const dec=(s)=>String(s).replace(/&#x([0-9a-f]+);/gi,(_,h)=>String.fromCodePoint(parseInt(h,16))).replace(/&#(\d+);/g,(_,d)=>String.fromCodePoint(+d)).replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&nbsp;/g,' ');
const flat=(s)=>dec(s).replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
const mats={};for(const n of [481,483,484,485,529,530,531,532,533,534,535,536,537,538,539,540,541,542,543,544,545,546,547,548,549,550,551,552,553,554,555,556,558,557,559,560,561,562,563,564,565,566,567,568,569,570,571,572,573,574]){for(const it of R(`web-desk/tone/보낼것/새재료-${n}.json`).items)mats[it.key]=it}
const want=process.argv.slice(2);
for(const r of qc.res){const id=r.key+'.'+r.part;if(!want.includes(id))continue;
 const it=mats[r.key];const s=r.part==='core'?it.core:r.part==='hintIdea'?it.hintIdea:it.story[+r.part.slice(5)-1];
 const t=flat(pages[r.url].text);const q=s.quote;
 // find anchor: first 12 chars of quote (word-ish) 
 let idx=-1;for(const len of [30,20,14,10]){idx=t.indexOf(q.slice(0,len));if(idx>=0)break}
 console.log('=== '+id+' idx '+idx+'\nQ: '+q+'\nP: '+(idx>=0?t.slice(idx,idx+q.length+120):'(anchor not found)'));}
