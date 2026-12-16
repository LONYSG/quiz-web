import fs from 'node:fs'; import {normalizeAnswer} from '../../../../shared/dist/index.js';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const T='web-desk/tone/받은것/';
const mine=R(T+'새카드-고침-24.json').cards;
const live=R('data/pipeline/audit/v140-raw/live-answers.json');console.log('live rows',live.rows.length);
const lq=new Map();for(const [id,t,p] of live.rows){const k=normalizeAnswer(t);if(!k)continue;if(!lq.has(k))lq.set(k,[]);lq.get(k).push({id,t,p})}
let nh=0;
for(const c of mine){const f=new Map();for(const a of [c.answer,...(c.also||[])]){const m=lq.get(normalizeAnswer(a));if(m)for(const r of m)f.set(r.id,{a,...r})}
 if(f.size){nh++;console.log('LIVE',c.key,c.answer,'→',[...f.values()].slice(0,4).map(r=>`#${r.id}(${r.t}${r.p?' 대표':' 인정'};내 ${r.a})`).join(' ; '))}}
console.log('live hits',nh,'of',mine.length);
const mk=new Set(mine.map(c=>c.key));
const want=new Set(['n12768','n12202','n12404','n12484','n13043','n13124','n13265']);
const pm=new Map();const found=new Map();
for(const f of fs.readdirSync(T)){if(!/^새카드-.*\.json$/.test(f)||f.startsWith('새카드-고침-24'))continue;let j;try{j=R(T+f)}catch{continue}
 for(const x of (j.cards||[])){if(want.has(x.key)&&!mk.has(x.key)){found.set(x.key,[f,x]);}}}
for(const [k,[f,x]] of found){console.log('pending',k,x.answer,f,x.status);for(const a of [x.answer,...(x.also||[])]){const n=normalizeAnswer(a);if(!pm.has(n))pm.set(n,[]);pm.get(n).push(k)}}
for(const c of mine)for(const a of [c.answer,...(c.also||[])]){const k=normalizeAnswer(a);if(pm.has(k))console.log('PEND',c.key,a,'=',pm.get(k).join(','))}
const seen=new Map();for(const c of mine)for(const a of [c.answer,...(c.also||[])]){const k=normalizeAnswer(a);if(seen.has(k)&&seen.get(k)!==c.key)console.log('INTER',c.key,seen.get(k),a);seen.set(k,c.key)}
console.log('done');
