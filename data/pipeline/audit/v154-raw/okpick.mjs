import {R,D,load} from './lib.mjs';
const {all}=load();const c=new Map();for(let i=1;i<=8;i++)for(const j of R(D+`k${i}.out.json`))c.set(j.key,j);
const ok=all.filter(o=>!(c.get(o.x.key).fixes||[]).length);
const pick=ok.filter((_,i)=>i%4!==1);
for(const {x} of pick)console.log(`${x.key} [${x.answer}] H ${x.hint} | E ${x.explanation}`);
console.log('ok',ok.length,'reread',pick.length);
