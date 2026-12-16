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
const KEYS=['n12768','n12202','n12404','n12484','n13043','n13124','n13265','n14007','n14290','n14308','n14550','n14565','n15047','n15149','n15147','n15150','n15164','n15169','n15170','n15187','n15190','n15202','n15207','n15209','n15210','n15227','n15228','n15243','n15247'];
for(const f of fs.readdirSync(T)){if(!/^새카드-\d+\.json$/.test(f))continue;const j=R(T+f);for(const x of j.cards||[])if(KEYS.includes(x.key))for(const a of [x.answer,...(x.also||[])])pm.set(normalizeAnswer(a),x.key+'(미적재)')}
for(const c of mine)for(const a of [c.answer,...(c.also||[])]){const k=normalizeAnswer(a);if(pm.has(k))console.log('PEND',c.key,a,'=',pm.get(k))}
const seen=new Map();for(const c of mine)for(const a of [c.answer,...(c.also||[])]){const k=normalizeAnswer(a);if(seen.has(k)&&seen.get(k)!==c.key)console.log('INTER',c.key,seen.get(k),a);seen.set(k,c.key)}
