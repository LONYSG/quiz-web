import fs from 'node:fs';import {normalizeAnswer as N} from '../../../../shared/dist/index.js';
const R=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const acc=new Map();for(const n of [517,518,519,520,521,522])for(const x of R('../../../../web-desk/tone/받은것/새카드-'+n+'.json').cards)if(x.status==='ready')acc.set(x.key,[x.answer,...(x.also||[])]);
const stripP=s=>s.replace(/\([^)]*\)/g,'').trim();const parens=s=>[...s.matchAll(/\(([^)]*)\)/g)].map(m=>m[1]);
const res={};
for(const suf of ['A','B']){for(let b=1;b<=4;b++){const meta=R(`b${b}.meta.json`);const o=R(`b${b}${suf}.out.json`);
 meta.forEach(([id,key],i)=>{const r=o[i];if(r.id!==id)console.log('ID?',id,r.id);const a=acc.get(key).map(N);
  const forms=[r.answer,stripP(r.answer),...parens(r.answer)].map(N);
  const cls=/^모름/.test(r.answer)?'miss':forms.some(f=>a.includes(f))?'match':'near?';
  (res[key]??={})[suf]={got:r.answer,others:r.others||[],conf:r.confidence,read:r.readable,cls}})}}
fs.writeFileSync('blind-raw.json',JSON.stringify(res,null,1));
for(const suf of ['A','B']){const c={};for(const k in res)c[res[k][suf].cls]=(c[res[k][suf].cls]||0)+1;console.log(suf,c)}
for(const [k,v] of Object.entries(res)){if(v.A.cls!=='match'||v.B.cls!=='match'||v.A.read!=='ok'||v.B.read!=='ok')console.log(k,'|',acc.get(k)[0],'| A:',v.A.cls,v.A.got,'| B:',v.B.cls,v.B.got,'|',v.A.read,v.B.read)}
console.log('OTHERS');for(const [k,v] of Object.entries(res)){const o=[...new Set([...v.A.others,...v.B.others])];if(o.length)console.log(k,acc.get(k)[0],'←',o.join('/'))}
