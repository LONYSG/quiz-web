import {CH} from "./cfg.mjs";
import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const pages=R('data/pipeline/audit/v137-raw/pages.json');
const want=process.argv.slice(2);
const norm=(s)=>String(s).normalize('NFKC').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
for(let n=392;n<=410;n++){const m=R(`web-desk/tone/보낼것/새재료-${n}.json`);for(const it of m.items){
 const ls=[['core',it.core],...(it.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',it.hintIdea]];
 for(const [k,s] of ls){const id=it.key+'|'+k;if(!want.includes(id)||!s)continue;
  console.log('=====',id,s.url);console.log('QUOTE:',s.quote);
  const p=pages[s.url]?.text;if(!p){console.log('(page not cached)');continue}
  const t=norm(p);const toks=[...new Set(norm(s.quote).split(/[\s,.;:()'"]+/).filter(w=>w.length>=3))].slice(0,12);
  let best=-1,bs=0;for(let i=0;i<t.length;i+=40){const w=t.slice(i,i+260);let sc=0;for(const k of toks)if(w.includes(k))sc++;if(sc>bs){bs=sc;best=i}}
  console.log('PAGE@',best,'score',bs,'/',toks.length,':',t.slice(Math.max(0,best-20),best+380));}}}
