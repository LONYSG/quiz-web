import fs from 'node:fs';
const R=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const D='data/pipeline/audit/v147-raw/';
const qc=R(D+'quotecheck.json');const pages=R(D+'pages.json');
const strip=s=>String(s).normalize('NFKC').replace(/&[#\w]+;/g,' ').replace(/<[^>]+>/g,' ').replace(/\[\d+\]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');
for(const r of qc.res){if(r.status.startsWith('있음'))continue;
 const m=R(`web-desk/tone/보낼것/새재료-${r.chunk}.json`).items.find(i=>i.key===r.key);
 const s=r.part==='core'?m.core:r.part==='hintIdea'?m.hintIdea:m.story[+r.part.slice(5)-1];
 const q=strip(s.quote);const p=strip(pages[r.url].text);
 // find first 10-char window present, then last
 let first=-1,miss=[];for(let i=0;i+10<=q.length;i+=5){const w=q.slice(i,i+10);const at=p.indexOf(w);if(at<0)miss.push(i)}
 console.log('\n##',r.key,r.part,r.status,'\n quote:',s.quote);
 const w0=q.slice(0,10);const at=p.indexOf(w0);
 console.log(' missing windows at',miss.join(','),'of len',q.length, at>=0?'\n page: '+pages[r.url].text.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').slice(0,0):'');
}
