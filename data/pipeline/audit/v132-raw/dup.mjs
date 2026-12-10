import fs from 'node:fs'; import {normalizeAnswer} from '../../../../shared/dist/index.js';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const T='../../../../web-desk/tone/받은것/';
const mine=[];for(let n=392;n<=410;n++)for(const x of R(T+`새카드-${n}.json`).cards)if(x.status==='ready')mine.push({...x,chunk:n});
const live=R('live-answers.json');const lq=new Map();
for(const [id,t,p] of live.rows){const k=normalizeAnswer(t);if(!k)continue;if(!lq.has(k))lq.set(k,[]);lq.get(k).push({id,t,p})}
let nh=0;
for(const c of mine){const f=new Map();for(const a of [c.answer,...(c.also||[])]){const m=lq.get(normalizeAnswer(a));if(m)for(const r of m)f.set(r.id,{a,...r})}
 if(f.size){nh++;console.log('LIVE',c.key,'|',c.answer,'| also:',(c.also||[]).join('/'),'→',[...f.values()].slice(0,4).map(r=>`#${r.id}(${r.t}${r.p?' 대표':' 인정'};내 ${r.a})`).join(' ; '))}}
console.log('live hits',nh,'of',mine.length);
// 아직 안 실린 카드 파일
const pm=new Map();
const EXTRA={323:['n11262'],340:['n11604'],342:['n11647'],361:['n12021'],374:['n12288'],378:['n12369'],384:['n12483']};
for(const [n,ks] of Object.entries(EXTRA)){const j=R(T+`새카드-${n}.json`);for(const x of j.cards)if(ks.includes(x.key))for(const a of [x.answer,...(x.also||[])])pm.set(normalizeAnswer(a),x.key+'(미적재)')}
for(const f of ['새카드-고침-19.json'])for(const x of R(T+f).cards)if(x.status==='ready')for(const a of [x.answer,...(x.also||[])]){const k=normalizeAnswer(a);if(!pm.has(k))pm.set(k,x.key+'(고침-19)')}
for(const c of mine)for(const a of [c.answer,...(c.also||[])]){const k=normalizeAnswer(a);if(pm.has(k))console.log('PEND',c.key,a,'=',pm.get(k))}
const seen=new Map();for(const c of mine)for(const a of [c.answer,...(c.also||[])]){const k=normalizeAnswer(a);if(seen.has(k)&&seen.get(k)!==c.key)console.log('INTER',c.key,seen.get(k),a);seen.set(k,c.key)}
