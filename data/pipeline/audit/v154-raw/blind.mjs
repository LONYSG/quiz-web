import fs from 'node:fs';
import {R,D,load} from './lib.mjs';
import {normalizeAnswer as N} from '../../../../shared/dist/index.js';
const {all}=load();const by=new Map(all.map(o=>[o.x.key,o]));const out={A:{},B:{}};
for(const s of ['A','B'])for(let i=1;i<=4;i++){const m=new Map(R(D+`bl${i}.meta.json`));for(const r of R(D+`bl${i}.${s}.out.json`)){const k=m.get(r.id);if(!k){console.log('unknown id',r.id);continue}const o=by.get(k);const ok=[o.x.answer,...(o.x.also||[])].map(N).includes(N(r.answer));out[s][k]={got:r.answer,others:r.others||[],conf:r.confidence,read:r.readable,match:ok}}}
fs.writeFileSync(D+'blind.json',JSON.stringify(out));
let t='';for(const {x} of all){const a=out.A[x.key],b=out.B[x.key];if(!a||!b){console.log('missing',x.key);continue}if(a.match&&b.match)continue;t+=`${x.key} ${x.answer} [${(x.also||[]).slice(0,4).join('/')}] | A ${a.match?'O':a.got}${a.others.length&&!a.match?' ('+a.others.join(',')+')':''} | B ${b.match?'O':b.got}\n`}
fs.writeFileSync(D+'blindmiss.txt',t);
const c=(s)=>all.filter(o=>out[s][o.x.key]?.match).length;console.log('A match',c('A'),'B match',c('B'),'of',all.length);
