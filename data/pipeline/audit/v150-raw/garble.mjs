import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const T='../../../../web-desk/tone/받은것/';
import {CH as CHALL} from './cfg.mjs';const target=new Set(CHALL.map(String));
const freq=new Map();const strip=s=>s.replace(/[^\p{L}\p{N}]/gu,'');
const words=s=>String(s||'').split(/\s+/).map(strip).filter(Boolean);
const tcards=[];
for(const f of fs.readdirSync(T)){const m=f.match(/^새카드-(.+)\.json$/);if(!m)continue;let j;try{j=R(T+f)}catch{continue}
 const isT=target.has(m[1]);for(const x of j.cards||[]){const txt=[x.question,x.hint,x.explanation];if(isT){tcards.push({f:m[1],x});continue}for(const t of txt)for(const w of words(t))freq.set(w,(freq.get(w)||0)+1)}}
const swaps=[['로','주'],['조','유'],['주','로'],['유','조'],['로','유'],['조','주']];
const sw=(w)=>{const out=[];for(const [a,b] of swaps){let i=-1;while((i=w.indexOf(a,i+1))>=0)out.push(w.slice(0,i)+b+w.slice(i+1))}return out};
const pat=/로로|조조|로말|조출|자조|조지한|조도하는|몇 로|외로 |조조선/;
let hits=0;
for(const {f,x} of tcards){for(const [fld,t] of [['question',x.question],['hint',x.hint],['explanation',x.explanation]]){
  if(pat.test(t||'')){console.log('PAT',f,x.key,fld,t.slice(0,60));hits++}
  for(const w of words(t)){if(freq.get(w))continue;if(!/[로조주유]/.test(w))continue;const alts=sw(w).filter(a=>(freq.get(a)||0)>=3);
    if(alts.length)console.log('SUSP',f,x.key,fld,w,'→',alts.slice(0,3).map(a=>a+'('+freq.get(a)+')').join(','));}}}
console.log('cards',tcards.length,'pat hits',hits,'vocab',freq.size);
