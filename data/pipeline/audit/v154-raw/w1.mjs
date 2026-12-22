import {R,D,load} from './lib.mjs';
const {all}=load();const g=new Map();for(let i=1;i<=6;i++){const m=new Map(R(D+`g${i}.meta.json`).map(x=>[x.id,x]));for(const r of R(D+`g${i}.out.json`)){const x=m.get(r.key);if(x?.key)g.set(x.key,r)}}
const w=all.filter(o=>g.get(o.x.key).worth===1);const k={};for(const o of w){const r=g.get(o.x.key);k[r.kind]=(k[r.kind]||0)+1}
console.log(w.length,k);console.log(w.map(o=>o.x.answer+'('+o.x.sub.split('·')[0]+','+g.get(o.x.key).kind+')').join(' · '));
