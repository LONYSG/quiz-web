import {R,D,load} from './lib.mjs';
const {all}=load();const J=new Map();for(let i=1;i<=8;i++)for(const j of R(D+`k${i}.out.json`))J.set(j.key,j);
const ok=all.filter(o=>J.get(o.x.key).verdict==='ok'&&!J.get(o.x.key).fixes.length);console.log('ok',ok.length);
for(const {x} of ok.filter((_,i)=>i%4===1))console.log(`${x.key} ${x.answer}\n Q ${x.question}\n H ${x.hint}\n E ${x.explanation}`);
