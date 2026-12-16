import fs from 'node:fs';import {normalizeAnswer as N} from '../../../../shared/dist/index.js';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const suf=process.argv[2]||'A';
const acc=new Map();for(const n of [523,524,525,526,527,528])for(const x of R(`../../../../web-desk/tone/받은것/새카드-${n}.json`).cards)acc.set(x.key,[x.answer,...(x.also||[])]);
const stripP=(s)=>s.replace(/\([^)]*\)/g,'').trim();const parens=(s)=>[...s.matchAll(/\(([^)]*)\)/g)].map(m=>m[1]);
const res=[];
for(let b=1;b<=4;b++){const meta=R(`b${b}.meta.json`);const o=R(`b${b}${suf}.out.json`);
 meta.forEach(([id,key],i)=>{const r=o[i];if(r.id!==id)console.log('ID?',id,r.id);const a=acc.get(key).map(N);const forms=[r.answer,stripP(r.answer),...parens(r.answer)].map(N);
 const cls=/^모름/.test(r.answer)?'miss':forms.some(f=>a.includes(f))?'match':'near?';
 res.push({key,id,got:r.answer,others:r.others||[],conf:r.confidence,read:r.readable,cls});})}
fs.writeFileSync(`blind${suf}-raw.json`,JSON.stringify(res));
const c={};for(const r of res)c[r.cls]=(c[r.cls]||0)+1;console.log(suf,c,'total',res.length);
for(const r of res)if(r.cls!=='match'||r.read!=='ok')console.log(r.cls,r.key,'|',acc.get(r.key)[0],'|got:',r.got,'|others:',r.others.join('/'),'|',r.conf,r.read);
console.log('OTHERS',res.filter(r=>r.others.length).map(r=>r.key+'('+acc.get(r.key)[0]+')←'+r.others.join('/')).join(' ; '));
