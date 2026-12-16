import {CH} from "./cfg.mjs";
import fs from 'node:fs'; import {normalizeAnswer as N} from '../../../../shared/dist/index.js';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const live=R('live-answers.json');const L=live.rows.map(([id,t,p])=>({id,t,p,k:N(t)})).filter(r=>r.k);
for(const n of CH){const c=R(`../../../../web-desk/tone/받은것/새카드-${n}.json`);for(const x of c.cards){
 const forms=[x.answer,...(x.also||[])].map(a=>({a,k:N(a)})).filter(f=>f.k&&f.k.length>=2);
 const hits=new Map();
 for(const f of forms)for(const r of L){if(r.k===f.k)continue;if(f.k.length>=3&&r.k.length>=3&&(r.k.includes(f.k)||f.k.includes(r.k)))hits.set(r.id+r.t,`#${r.id}(${r.t}${r.p?' 대표':' 인정'})~${f.a}`)}
 console.log(n,x.key,x.answer,'|also:',(x.also||[]).join('/'),hits.size?'\n   '+[...hits.values()].slice(0,8).join(' ; '):'')}}
