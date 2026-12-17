import fs from 'node:fs';
const R=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const D='data/pipeline/audit/v150-raw/';const qc=R(D+'quotecheck.json');const pages=R(D+'pages.json');
const dec=(s)=>String(s).replace(/&#x([0-9a-f]+);/gi,(_,h)=>String.fromCodePoint(parseInt(h,16))).replace(/&#(\d+);/g,(_,d)=>String.fromCodePoint(+d)).replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&[lr]squo;/g,"'").replace(/&[lr]dquo;/g,'"').replace(/&nbsp;/g,' ').replace(/&copy;/g,'');
const flat=s=>dec(s).replace(/<[^>]+>/g,' ').normalize('NFKC').replace(/\[\s*(\d+|[a-z]|편집|원본 편집|citation needed|출처 필요|주석)\s*\]/gi,'').replace(/[^\p{L}\p{N}]+/gu,'').toLowerCase();
const mats={};const CH=[481,483,484,485,529,530,531,532,533,534,535,536,537,538,539,540,541,542,543,544,545,546,547,548,549,550,551,552,553,554,555,556,558,557,559,560,561,562,563,564,565,566,567,568,569,570,571,572,573,574];
for(const n of CH)for(const it of R(`web-desk/tone/보낼것/새재료-${n}.json`).items)mats[it.key]=it;
const out=[];const fin=[];
for(const r of qc.res){if(/^있음/.test(r.status))continue;const it=mats[r.key];const s=r.part==='core'?it.core:r.part==='hintIdea'?it.hintIdea:it.story[+r.part.slice(5)-1];
 const pg=pages[r.url];if(!pg||!pg.text){out.push([r.key,r.part,'PAGE-NONE',r.status]);continue}
 const ok=flat(pg.text).includes(flat(s.quote));out.push([r.key,r.part,ok?'있음(각주·기호 걷고)':'아직 없음',r.status]);if(ok)fin.push([r.key+'|'+r.part,'있음(각주 걷고)'])}
for(const o of out)console.log(o.join(' | '));
fs.writeFileSync(D+'status-final.json',JSON.stringify(fin));console.log('fixed',fin.length,'of',out.length);
