import {R,D,load} from './lib.mjs';
const bad=new Set();for(let i=1;i<=3;i++)for(const j of R(D+`k${i}.out.json`))if(j.verdict!=='ok')bad.add(j.key);
for(const {x} of load().all)if(!bad.has(x.key))console.log(`${x.key} ${x.answer} [${(x.also||[]).join('/')}]\n Q ${x.question}\n H ${x.hint}\n E ${x.explanation}`);
