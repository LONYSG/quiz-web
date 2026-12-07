import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const D='data/pipeline/audit/v127-raw/r15/';
const qc=R(D+'quotecheck.json'),rt=R(D+'retry.json');const st=new Map();for(const r of qc.res)st.set(r.key+'|'+r.part,r.status);for(const r of rt)st.set(r.key+'|'+r.part,r.now);
const quote=new Map(),urlOf=new Map();
for(const n of [...Array.from({length:24},(_,i)=>236+i),285]){const m=R(`web-desk/tone/보낼것/새재료-${n}.json`);for(const it of m.items){for(const [k,s] of [['core',it.core],...(it.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',it.hintIdea]])if(s?.url){quote.set(it.key+'|'+k,s.quote);urlOf.set(it.key+'|'+k,s.url)}}}
const pages=R(D+'pages.json');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const UA={'user-agent':'quiz-verify-check/1.0'};
async function wiki(u){const m=u.match(/^https?:\/\/(\w+)\.wikipedia\.org\/wiki\/([^#?]+)/);if(!m)return null;
 for(let t=0;t<6;t++){await sleep(2500+t*2000);try{const r=await fetch(`https://${m[1]}.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&redirects=1&format=json&titles=${m[2]}`,{headers:UA});const j=JSON.parse(await r.text());return Object.values(j.query.pages).map(p=>p.extract||'').join('\n')}catch{}}return null}
const strip=s=>String(s).normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu,'').toLowerCase();
function best(text,q){const t=text.replace(/\s+/g,' ');const sq=strip(q);const grams=new Set();for(let i=0;i+4<=sq.length;i++)grams.add(sq.slice(i,i+4));
 let bi=0,bs=-1;for(let i=0;i+200<=t.length;i+=40){const w=strip(t.slice(i,i+200));let s=0;for(const g of grams)if(w.includes(g))s++;if(s>bs){bs=s;bi=i}}
 return {score:bs/Math.max(1,grams.size),text:t.slice(Math.max(0,bi-40),bi+260)}}
const want=process.argv.slice(2);
for(const id of want){const [key,part]=id.split('|');const q=quote.get(id),u=urlOf.get(id);let text=pages[u]?.text||null;
 if(!text||text.length<200)text=await wiki(u);
 console.log('###',id,st.get(id)?.slice(0,25),u);console.log('QUOTE:',q);
 if(!text){console.log('PAGE: (못 엶)');continue}const b=best(text,q);console.log('BEST',b.score.toFixed(2),':',b.text);}
