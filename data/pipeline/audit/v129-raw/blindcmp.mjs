import fs from 'node:fs';import {normalizeAnswer} from '../../../../shared/dist/index.js';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const ch=[286,289,...Array.from({length:11},(_,i)=>292+i),...Array.from({length:7},(_,i)=>304+i)];const card=new Map();
for(const n of ch)for(const x of R(`C:/work/quiz-web/web-desk/tone/받은것/새카드-${n}.json`).cards)card.set(x.key,x);
const bl=new Map([...R('blind-1.json'),...R('blind-2.json')].map(r=>[r.key,r.answer]));
const out=[];for(const [k,x] of card){if(x.status!=='ready')continue;const acc=[x.answer,...(x.also||[])].map(normalizeAnswer);const given=bl.get(k);out.push({key:k,answer:x.answer,also:x.also,given,exact:acc.includes(normalizeAnswer(given??'')),q:x.question,hint:x.hint})}
fs.writeFileSync('blind-raw.json',JSON.stringify(out,null,1));
const miss=out.filter(o=>!o.exact);console.log(out.length,'exact',out.length-miss.length);
miss.forEach(o=>console.log(o.key,'|',o.answer,'|',o.given,'|',o.q.slice(0,90)));
