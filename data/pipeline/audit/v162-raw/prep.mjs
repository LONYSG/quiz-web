import fs from 'node:fs';
import {R,D,ROOT,load} from './lib.mjs';
import {normalizeAnswer as N} from '../../../../shared/dist/index.js';
import {checkHint} from '../../../../scripts/hint-check.mjs';
const {all,need,drop}=load();
console.log('ready',all.length,'need',need.length,'drop',drop.length);
const live=R(D+'live-answers.json');
const lq=new Map();for(const [id,t,p] of live.rows){const k=N(t);if(!k)continue;(lq.get(k)||lq.set(k,[]).get(k)).push({id,t,p})}
console.log('active',live.active,'rows',live.rows.length);
for(const {x} of all){const f=new Map();for(const a of [x.answer,...(x.also||[])])for(const r of lq.get(N(a))||[])f.set(r.id,a+'→#'+r.id+'('+r.t+(r.p?' 대표':' 인정')+')');if(f.size)console.log('LIVE',x.key,x.answer,[...f.values()].slice(0,4).join(' ; '))}
const seen=new Map();for(const {x} of all)for(const a of [x.answer,...(x.also||[])]){const k=N(a);if(seen.has(k)&&seen.get(k)!==x.key)console.log('INTER',x.key,seen.get(k),a);seen.set(k,x.key)}
const PEND=new Map();const add=(k,arr)=>{for(const a of arr)if(a)PEND.set(N(a),k)};
const A=ROOT+'data/pipeline/audit/';
for(const c of R(A+'v161-newcards.json').cards)if(c.verdict==='ok')add(c.key+'(38차 ok)',[c.answer.main,...(c.answer.also||[])]);
for(const c of R(A+'v161-fix37.json').cards)if(c.verdict==='ok')add(c.key+'(고침-37 ok)',[c.answer.main,...(c.answer.also||[])]);
for(const c of R(ROOT+'web-desk/tone/받은것/새카드-고침-38.json').cards)add(c.key+'(고침-38)',[c.answer,...(c.also||[])]);
for(const n of R(A+'v159-newcards.json').need)add(n.key+'(36차 need)',[n.answer]);
const pm=PEND;
console.log('pending keys',new Set(pm.values()).size);
for(const {x} of all)for(const a of [x.answer,...(x.also||[])])if(pm.has(N(a)))console.log('PEND',x.key,a,pm.get(N(a)));
console.log('--hint gate');const hb={};for(const {x} of all){const r=checkHint({hint:x.hint,answer:x.answer,variants:x.also||[],question:x.question,explanation:x.explanation});if(r?.block?.length){hb[x.key]=r.block;console.log(x.key,x.answer,JSON.stringify(r.block).slice(0,200),'|',x.hint)}}
fs.writeFileSync(D+'hintblock.json',JSON.stringify(hb,null,1));
console.log('--garble-ish');for(const {x} of all)for(const f of ['question','hint','explanation']){const m=x[f].match(/이이 |가가 |를를 |은은 |는는 |을을 |의의 |에에 |로로|조조/);if(m)console.log(x.key,f,x[f].slice(Math.max(0,m.index-15),m.index+15))}
fs.writeFileSync(D+'answers.txt',all.map(o=>`${o.n} ${o.x.key} ${o.x.sub} | ${o.x.answer} | ${(o.x.also||[]).join(' / ')}`).join('\n'));
