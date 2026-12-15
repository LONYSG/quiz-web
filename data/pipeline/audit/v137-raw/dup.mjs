import {CH} from "./cfg.mjs";
import fs from 'node:fs'; import {normalizeAnswer} from '../../../../shared/dist/index.js';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const T='../../../../web-desk/tone/받은것/';
const mine=[];for(const n of CH)for(const x of R(T+`새카드-${n}.json`).cards)if(x.status==='ready')mine.push({...x,chunk:n});
const live=R('live-answers.json');const lq=new Map();
for(const [id,t,p] of live.rows){const k=normalizeAnswer(t);if(!k)continue;if(!lq.has(k))lq.set(k,[]);lq.get(k).push({id,t,p})}
let nh=0;
for(const c of mine){const f=new Map();for(const a of [c.answer,...(c.also||[])]){const m=lq.get(normalizeAnswer(a));if(m)for(const r of m)f.set(r.id,{a,...r})}
 if(f.size){nh++;console.log('LIVE',c.key,'|',c.answer,'| also:',(c.also||[]).join('/'),'→',[...f.values()].slice(0,4).map(r=>`#${r.id}(${r.t}${r.p?' 대표':' 인정'};내 ${r.a})`).join(' ; '))}}
console.log('live hits',nh,'of',mine.length);
// 아직 안 실린 카드 파일
const pm=new Map();
const EXTRA={370:['n12202'],380:['n12404'],384:['n12484'],398:['n12768'],411:['n13027'],412:['n13043'],413:['n13063','n13065'],415:['n13103','n13105','n13110'],416:['n13123','n13124','n13125']};
for(const [n,ks] of Object.entries(EXTRA)){const j=R(T+`새카드-${n}.json`);for(const x of j.cards)if(ks.includes(x.key))for(const a of [x.answer,...(x.also||[])])pm.set(normalizeAnswer(a),x.key+'(미적재 need)')}
for(const c of mine)for(const a of [c.answer,...(c.also||[])]){const k=normalizeAnswer(a);if(pm.has(k))console.log('PEND',c.key,a,'=',pm.get(k))}
const seen=new Map();for(const c of mine)for(const a of [c.answer,...(c.also||[])]){const k=normalizeAnswer(a);if(seen.has(k)&&seen.get(k)!==c.key)console.log('INTER',c.key,seen.get(k),a);seen.set(k,c.key)}
