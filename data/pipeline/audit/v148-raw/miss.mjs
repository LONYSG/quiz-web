import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const D='data/pipeline/audit/v148-raw/';
const qc=R(D+'quotecheck.json');const pages=R(D+'pages.json');
const dec=(s)=>String(s).replace(/&#x([0-9a-f]+);/gi,(_,h)=>String.fromCodePoint(parseInt(h,16))).replace(/&#(\d+);/g,(_,d)=>String.fromCodePoint(+d)).replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&nbsp;/g,' ');
const norm=(s)=>dec(s).normalize('NFKC').replace(/<[^>]+>/g,' ').replace(/[‘’“”"'`]/g,'').replace(/[\s ]+/g,' ').replace(/\[\d+\]/g,'').toLowerCase().trim();
const strip=(s)=>norm(s).replace(/[^\p{L}\p{N}]+/gu,'');
const mats={};for(const n of [523,524,525,526,527,528]){for(const it of R(`web-desk/tone/보낼것/새재료-${n}.json`).items)mats[it.key]=it}
const only=process.argv[2];
for(const r of qc.res){if(r.status.startsWith('있음'))continue;
 const it=mats[r.key];const s=r.part==='core'?it.core:r.part==='hintIdea'?it.hintIdea:it.story[+r.part.slice(5)-1];
 const sp=strip(pages[r.url].text);const sq=strip(s.quote);const miss=[];
 for(let i=0;i<sq.length;i+=10){const w=sq.slice(i,i+10);if(w.length>=6&&!sp.includes(w))miss.push(w)}
 console.log(`${r.key} ${r.part} [${r.status}] cardUsed=? missing windows(${miss.length}): ${miss.slice(0,4).join(' | ')}\n   quote: ${s.quote.slice(0,160)}`);}
