import fs from 'node:fs';import {normalizeAnswer as N} from '../../../../shared/dist/index.js';
import {CH} from './cfg.mjs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const acc=new Map(),chunk=new Map();for(const n of CH)for(const x of R(`../../../../web-desk/tone/받은것/새카드-${n}.json`).cards){acc.set(x.key,[x.answer,...(x.also||[])]);chunk.set(x.key,n)}
const stripP=(s)=>s.replace(/\([^)]*\)/g,'').trim();const parens=(s)=>[...s.matchAll(/\(([^)]*)\)/g)].map(m=>m[1]);
const out={A:[],B:[]};
for(let b=1;b<=9;b++){const meta=R(`bl${b}.meta.json`);
 for(const suf of ['A','B']){const o=R(`bl${b}.${suf}.out.json`);if(o.length!==meta.length)console.log('LEN?',b,suf,o.length,meta.length);
  meta.forEach(([id,key],i)=>{const r=o[i];if(!r||r.id!==id)console.log('ID?',id,r&&r.id);const a=acc.get(key).map(N);const forms=[r.answer,stripP(r.answer),...parens(r.answer)].map(N);
   const cls=/^모름/.test(r.answer)?'miss':forms.some(f=>a.includes(f))?'match':'near?';
   out[suf].push({key,id,got:r.answer,others:r.others||[],conf:r.confidence,read:r.readable,cls})})}}
fs.writeFileSync('blindA-raw.json',JSON.stringify(out.A));fs.writeFileSync('blindB-raw.json',JSON.stringify(out.B));
for(const s of ['A','B']){const c={};for(const r of out[s])c[r.cls]=(c[r.cls]||0)+1;console.log(s,c,out[s].length)}
console.log('--- NONMATCH A');for(const r of out.A)if(r.cls!=='match')console.log(chunk.get(r.key),r.key,'|',acc.get(r.key)[0],'|got:',r.got,'|oth:',r.others.join('/'),r.conf);
console.log('--- NONMATCH B');for(const r of out.B)if(r.cls!=='match')console.log(chunk.get(r.key),r.key,'|',acc.get(r.key)[0],'|got:',r.got,'|oth:',r.others.join('/'),r.conf);
console.log('--- unclear');for(const s of ['A','B'])for(const r of out[s])if(r.read!=='ok')console.log(s,r.key,acc.get(r.key)[0],r.read);
