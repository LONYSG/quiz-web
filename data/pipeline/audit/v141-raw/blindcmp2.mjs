import {CH} from "./cfg.mjs";
import fs from 'node:fs'; import {normalizeAnswer as N} from '../../../../shared/dist/index.js';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const T='../../../../web-desk/tone/받은것/';const cards=new Map();
for(const n of CH)for(const x of R(T+`새카드-${n}.json`).cards)cards.set(x.key,x);
const live=R('live-answers.json');const lq=new Map();for(const [id,t,p] of live.rows){const k=N(t);if(!lq.has(k))lq.set(k,[]);lq.get(k).push({id,t})}
const out=[];let cnt={match:0,diff:0,dk:0};
for(const g of ['g1','g2','g3','g4','g5','g6','g7','g8']){const m=R(g+'.meta.json');const b=new Map(R(g+'.blindout.json').map(r=>[r.key,r]));
 for(const c of m.cards){const card=cards.get(c.card);const r=b.get(c.key);const acc=[card.answer,...(card.also||[])].map(N);
  const a=N(r.answer);let cls=r.answer==='모름'?'dk':acc.includes(a)||acc.some(x=>x&&a&&(x.includes(a)||a.includes(x))&&Math.min(x.length,a.length)>=3)?'match':'diff';
  cnt[cls]++;const altHit=(r.alt||[]).some(x=>acc.includes(N(x)));
  out.push({key:c.card,gkey:c.key,answer:card.answer,blind:r.answer,alt:r.alt,cls,altHit,liveHit:cls==='diff'?(lq.get(a)||[]).slice(0,3):[]});}}
fs.writeFileSync('blind-raw.json',JSON.stringify(out,null,1));console.log(cnt,out.length);
for(const o of out.filter(o=>o.cls!=='match'))console.log(o.cls,o.key,'|',o.answer,'| blind:',o.blind,'| alt:',(o.alt||[]).join('/'),o.liveHit.length?'| LIVE:'+o.liveHit.map(h=>'#'+h.id).join(','):'');
