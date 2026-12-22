import fs from 'node:fs';
import {R,D,ROOT,load} from './lib.mjs';
import {normalizeAnswer as N} from '../../../../shared/dist/index.js';
import {checkHint} from '../../../../scripts/hint-check.mjs';
const {all,need}=load();
console.log('ready',all.length,'need',need.map(o=>o.x.key+' '+o.x.answer));
const live=R(D+'live-answers.json');const lq=new Map();for(const [id,t,p] of live.rows){const k=N(t);if(!k)continue;(lq.get(k)||lq.set(k,[]).get(k)).push({id,t,p})}
console.log('live rows',live.rows.length);
for(const {x} of all){const f=new Map();for(const a of [x.answer,...(x.also||[])])for(const r of lq.get(N(a))||[])f.set(r.id,a+'→#'+r.id+'('+r.t+(r.p?' 대표':' 인정')+')');if(f.size)console.log('LIVE',x.key,x.answer,[...f.values()].slice(0,4).join(' ; '))}
const seen=new Map();for(const {x} of all)for(const a of [x.answer,...(x.also||[])]){const k=N(a);if(seen.has(k)&&seen.get(k)!==x.key)console.log('INTER',x.key,seen.get(k),a);seen.set(k,x.key)}
const PEND=['n12768','n12202','n12404','n12484','n13043','n13124','n13265','n14007','n14290','n14308','n14550','n14565','n15047','n15149','n14430','n15627','n15782','n15783','n15882','n14427','n15667','n15768','n16163','n15505','n15963','n16267','n16486','n16322','n16324','n16347','n16383','n16385','n16422','n16449','n16466','n16481','n16484','n16487','n16501','n16509','n16565','n16567','n16568','n16584','n16602','n16603','n16608','n16624','n16641','n16642','n16689','n16703','n16704','n16727','n16742','n16750','n16783'];
const T=ROOT+'web-desk/tone/받은것/';const pm=new Map();
for(const f of fs.readdirSync(T)){if(!/^새카드-.*\.json$/.test(f))continue;let j;try{j=R(T+f)}catch{continue}for(const x of j.cards||[])if(PEND.includes(x.key))for(const a of [x.answer,...(x.also||[])])pm.set(N(a),x.key)}
for(const {x} of all)for(const a of [x.answer,...(x.also||[])])if(pm.has(N(a))&&pm.get(N(a))!==x.key)console.log('PEND',x.key,a,pm.get(N(a)));
console.log('--hint gate');const hb={};for(const {x} of all){const r=checkHint({hint:x.hint,answer:x.answer,variants:x.also||[],question:x.question,explanation:x.explanation});if(r?.block?.length){hb[x.key]=r.block;console.log(x.key,x.answer,JSON.stringify(r.block).slice(0,200),'|',x.hint)}}
fs.writeFileSync(D+'hintblock.json',JSON.stringify(hb,null,1));
console.log('--garble-ish');for(const {x} of all)for(const f of ['question','hint','explanation']){const m=x[f].match(/이이 |가가 |를를 |은은 |는는 |을을 |의의 |에에 |로로|조조/);if(m)console.log(x.key,f,x[f].slice(Math.max(0,m.index-15),m.index+15))}
fs.writeFileSync(D+'answers.txt',all.map(o=>`${o.n} ${o.x.key} ${o.x.sub} | ${o.x.answer} | ${(o.x.also||[]).join(' / ')}`).join('\n'));
