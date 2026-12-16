import fs from 'node:fs'; import {normalizeAnswer} from '../../../../shared/dist/index.js';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const T='web-desk/tone/받은것/';
const mine=R(T+'새카드-고침-24.json').cards;
const mk=new Set(mine.map(c=>c.key));
const v=R('data/pipeline/audit/v139-newcards.json');
const okk=new Set(v.cards.filter(c=>c.verdict==='ok').map(c=>c.key));
for(const k of ['n13730','n14041','n14103'])okk.delete(k);
console.log('ok24',okk.size);
const want=new Set([...okk,'n14007']);
const found=new Map();
for(const f of fs.readdirSync(T)){if(!/^새카드-\d+\.json$/.test(f))continue;let j;try{j=R(T+f)}catch{continue}
 for(const x of (j.cards||[]))if(want.has(x.key)&&!mk.has(x.key))found.set(x.key,[f,x])}
console.log('found',found.size,'of',want.size,[...want].filter(k=>!found.has(k)).join(','));
const pm=new Map();
for(const [k,[f,x]] of found)for(const a of [x.answer,...(x.also||[])]){const n=normalizeAnswer(a);if(!n)continue;if(!pm.has(n))pm.set(n,[]);pm.get(n).push(k+'('+a+')')}
for(const c of mine)for(const a of [c.answer,...(c.also||[])]){const n=normalizeAnswer(a);if(pm.has(n))console.log('OVERLAP24',c.key,a,'=',pm.get(n).join(','))}
console.log('done');
