import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const D='data/pipeline/audit/v130-raw/';
const pages=R(D+'pages.json'),qc=R(D+'quotecheck.json'),rt=R(D+'retry.json');
const dec=(s)=>String(s).replace(/&#x([0-9a-f]+);/gi,(_,h)=>String.fromCodePoint(parseInt(h,16))).replace(/&#(\d+);/g,(_,d)=>String.fromCodePoint(+d)).replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&nbsp;/g,' ');
const norm=(s)=>dec(s).normalize('NFKC').replace(/<[^>]+>/g,' ').replace(/[‘’“”"'`]/g,'').replace(/[\s ]+/g,' ').replace(/\[\d+\]/g,'').toLowerCase().trim();
const strip=(s)=>norm(s).replace(/[^\p{L}\p{N}]+/gu,'');
const quote=new Map(),urlOf=new Map();
for(const n of [311,...Array.from({length:16},(_,i)=>321+i),338,339,340]){const m=R(`web-desk/tone/보낼것/새재료-${n}.json`);for(const it of m.items)for(const [k,s] of [['core',it.core],...(it.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',it.hintIdea]])if(s?.url){quote.set(it.key+'|'+k,s.quote);urlOf.set(it.key+'|'+k,s.url)}}
const st=new Map();for(const r of qc.res)st.set(r.key+'|'+r.part,r.status);for(const r of rt)st.set(r.key+'|'+r.part,r.now);
let fixed=0,still=[];
for(const [id,s] of st){if(/^(있음|거의)/.test(s))continue;const u=urlOf.get(id),p=pages[u]?.text;if(!p){still.push([id,s]);continue}
 const t=strip(p),q=strip(quote.get(id));let n;
 if(t.includes(q))n='있음(엔티티 풀어)';else{let hit=0,tot=0;for(let i=0;i+10<=q.length;i+=5){tot++;if(t.includes(q.slice(i,i+10)))hit++}n=tot&&hit/tot>=0.8?'거의(엔티티 풀어)':'없음('+hit+'/'+tot+')'}
 if(/^(있음|거의)/.test(n)){st.set(id,n);fixed++}else{st.set(id,n);still.push([id,n])}}
console.log('엔티티 풀어 살린 줄',fixed,'남은',still.length);for(const [id,s] of still)console.log(id,s.slice(0,30),urlOf.get(id).slice(0,80));
fs.writeFileSync(D+'status-final.json',JSON.stringify([...st]));
