import fs from 'node:fs'; import {normalizeAnswer as N} from '../../../../shared/dist/index.js';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const T='../../../../web-desk/tone/받은것/';
const v143=R('../v143-newcards.json');const okKeys=new Set(v143.cards.filter(c=>c.verdict==='ok').map(c=>c.key));
const NEED='n12768 n12202 n12404 n12484 n13043 n13124 n13265 n14007 n14290 n14308 n14550 n14565 n14546 n14588 n14610'.split(' ');
// pending pool: v143 ok 71 + need 
const pool=new Map(); // norm -> [{key,a}]
const add=(x,tag)=>{for(const a of [x.answer,...(x.also||[])]){const k=N(a);if(!k)continue;if(!pool.has(k))pool.set(k,[]);pool.get(k).push({key:x.key,a,tag})}};
for(let n=491;n<=500;n++){for(const x of R(T+`새카드-${n}.json`).cards)if(okKeys.has(x.key))add(x,'G150-ok')}
for(const f of fs.readdirSync(T)){if(!/^새카드-\d+\.json$/.test(f))continue;for(const x of R(T+f).cards||[])if(NEED.includes(x.key))add(x,'need')}
// part1 cards
const p1=[];for(let n=501;n<=505;n++)for(const x of R(T+`새카드-${n}.json`).cards)p1.push(x);
const p2=R(T+'새카드-고침-26.json').cards;
for(const [name,list] of [['1부',p1],['2부',p2]]){let h=0;for(const c of list){for(const a of [c.answer,...(c.also||[])]){const m=pool.get(N(a));if(m){for(const r of m)if(r.key!==c.key){h++;console.log(name,'PEND-vs',c.key,c.answer,'~',a,'=',r.key,r.tag,r.a)}}}}console.log(name,'pending hits',h)}
// p1 vs p2 cross + intra
const seen=new Map();for(const [n,l] of [['1',p1],['2',p2]])for(const c of l)for(const a of [c.answer,...(c.also||[])]){const k=N(a);if(seen.has(k)&&seen.get(k).key!==c.key)console.log('CROSS',c.key,a,'=',seen.get(k).key,seen.get(k).a);seen.set(k,{key:c.key,a})}
// part2 vs live
const live=R('../v143-raw/live-answers.json');const lq=new Map();for(const [id,t,p] of live.rows){const k=N(t);if(!lq.has(k))lq.set(k,[]);lq.get(k).push({id,t,p})}
let nh=0;for(const c of p2){for(const a of [c.answer,...(c.also||[])]){const m=lq.get(N(a));if(m){nh++;console.log('LIVE2',c.key,a,m.slice(0,3).map(r=>`#${r.id}(${r.t}${r.p?' 대표':' 인정'})`).join(' ; '))}}}
console.log('part2 live hits',nh);
