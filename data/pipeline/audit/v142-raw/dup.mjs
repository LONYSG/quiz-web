import fs from 'node:fs'; import {normalizeAnswer} from '../../../../shared/dist/index.js';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const T='web-desk/tone/받은것/';
const mine=R(T+'새카드-고침-25.json').cards;
const mk=new Set(mine.map(c=>c.key));
const extra=process.argv[2]?JSON.parse(process.argv[2]):{}; // 권하는 인정 답
const A=(c)=>[c.answer,...(c.also||[]),...(extra[c.key]||[])];
// 1) live
const live=R('data/pipeline/audit/v141-raw/live-answers.json');
console.log('live rows',live.rows.length);
const lq=new Map();for(const [id,t,p] of live.rows){const k=normalizeAnswer(t);if(!k)continue;if(!lq.has(k))lq.set(k,[]);lq.get(k).push({id,t,p})}
let nh=0;
for(const c of mine){const f=new Map();for(const a of A(c)){const m=lq.get(normalizeAnswer(a));if(m)for(const r of m)f.set(r.id,{a,...r})}
 if(f.size){nh++;console.log('LIVE',c.key,c.answer,'→',[...f.values()].slice(0,4).map(r=>`#${r.id}(${r.t}${r.p?' 대표':' 인정'};내 ${r.a})`).join(' ; '))}}
console.log('live hits',nh);
// 2) 25차 ok(싣는 중) + 미적재
const v=R('data/pipeline/audit/v141-newcards.json');
const want=new Set(v.cards.filter(c=>c.verdict==='ok').map(c=>c.key));
for(const k of ['n14323','n14407'])want.delete(k);
const pend=['n12768','n12202','n12404','n12484','n13043','n13124','n13265','n14007','n14290','n14308','n14550','n14565'];
for(const k of pend)want.add(k);
const found=new Map();
for(const f of fs.readdirSync(T)){if(!/^새카드-\d+\.json$/.test(f))continue;let j;try{j=R(T+f)}catch{continue}
 for(const x of (j.cards||[]))if(want.has(x.key)&&!mk.has(x.key))found.set(x.key,[f,x])}
console.log('ok25+pending found',found.size,'of',want.size,[...want].filter(k=>!found.has(k)&&!mk.has(k)).join(','));
const pm=new Map();
for(const [k,[f,x]] of found)for(const a of [x.answer,...(x.also||[])]){const n=normalizeAnswer(a);if(!n)continue;if(!pm.has(n))pm.set(n,[]);pm.get(n).push(k+'('+a+')')}
for(const c of mine)for(const a of A(c)){const n=normalizeAnswer(a);if(pm.has(n))console.log('OVERLAP',c.key,a,'=',pm.get(n).join(','))}
// 3) 51끼리
const seen=new Map();for(const c of mine)for(const a of A(c)){const k=normalizeAnswer(a);if(seen.has(k)&&seen.get(k)!==c.key)console.log('INTER',c.key,seen.get(k),a);seen.set(k,c.key)}
console.log('done');
