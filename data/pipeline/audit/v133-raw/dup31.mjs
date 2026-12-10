import fs from 'node:fs'; import {normalizeAnswer} from '../../../../shared/dist/index.js';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const T='web-desk/tone/받은것/';
const mine=R(T+'새카드-고침-20.json').cards;
const live=R('data/pipeline/audit/v133-raw/live-answers.json');console.log('live rows',live.rows.length,Object.keys(live).join(','));
const lq=new Map();for(const [id,t,p] of live.rows){const k=normalizeAnswer(t);if(!k)continue;if(!lq.has(k))lq.set(k,[]);lq.get(k).push({id,t,p})}
const OV={n12966:['인필드 시프트','infield shift']};
let nh=0;
for(const c of mine){const also=OV[c.key]??c.also??[];const f=new Map();for(const a of [c.answer,...also]){const m=lq.get(normalizeAnswer(a));if(m)for(const r of m)f.set(r.id,{a,...r})}
 if(f.size){nh++;console.log('LIVE',c.key,c.answer,'→',[...f.values()].slice(0,4).map(r=>`#${r.id}(${r.t}${r.p?' 대표':' 인정'};내 ${r.a})`).join(' ; '))}}
console.log('live hits',nh,'of',mine.length);
// pending: others from 392-410 not in mine, plus fix-19 ready, need ones
const mk=new Set(mine.map(c=>c.key));const pm=new Map();
const add=(x,tag)=>{if(mk.has(x.key)&&tag!=='self')return;for(const a of [x.answer,...(x.also||[])]){const k=normalizeAnswer(a);if(!pm.has(k))pm.set(k,[]);pm.get(k).push(x.key+'('+tag+')')}};
for(let n=392;n<=410;n++){for(const x of R(T+`새카드-${n}.json`).cards){if(['n12685','n12862','n12909','n13001','n12768','n12202','n12404','n12484'].includes(x.key))add(x,'미적재')}}
for(const x of R(T+'새카드-고침-19.json').cards){if(['n12202','n12404','n12484','n12685'].includes(x.key))add(x,'고침-19')}
for(const c of mine)for(const a of [c.answer,...(OV[c.key]??c.also??[])]){const k=normalizeAnswer(a);if(pm.has(k))console.log('PEND',c.key,a,'=',pm.get(k).join(','))}
const seen=new Map();for(const c of mine)for(const a of [c.answer,...(OV[c.key]??c.also??[])]){const k=normalizeAnswer(a);if(seen.has(k)&&seen.get(k)!==c.key)console.log('INTER',c.key,seen.get(k),a);seen.set(k,c.key)}
console.log('done');
