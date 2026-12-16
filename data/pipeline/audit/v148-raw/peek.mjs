import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const quote=new Map(),urlOf=new Map();
for(const n of [506,507,508,509,510]){const m=R(`../../../../web-desk/tone/보낼것/새재료-${n}.json`);for(const it of m.items){for(const [k,s] of [['core',it.core],...(it.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',it.hintIdea]])if(s?.url){quote.set(it.key+'|'+k,s.quote);urlOf.set(it.key+'|'+k,s.url)}}}
const pages=R('pages.json');
const strip=s=>String(s).normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu,'').toLowerCase();
function best(text,q){const t=text.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');const sq=strip(q);const grams=new Set();for(let i=0;i+4<=sq.length;i++)grams.add(sq.slice(i,i+4));
 let bi=0,bs=-1;for(let i=0;i+200<=t.length;i+=30){const w=strip(t.slice(i,i+200));let s=0;for(const g of grams)if(w.includes(g))s++;if(s>bs){bs=s;bi=i}}
 return {score:bs/Math.max(1,grams.size),text:t.slice(Math.max(0,bi-60),bi+Math.min(500,q.length+200))}}
for(const id of process.argv.slice(2)){const q=quote.get(id),u=urlOf.get(id);const text=pages[u]?.text||null;
 console.log('###',id,u);console.log('QUOTE:',q);if(!text){console.log('PAGE: (없음)');continue}const b=best(text,q);console.log('BEST',b.score.toFixed(2),':',b.text,'\n')}
