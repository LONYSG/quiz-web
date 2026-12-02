import fs from 'node:fs';import {normalizeAnswer} from '../../../../shared/dist/index.js';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const ch=[156,157,158,159,160,161,162,163,164,165,166,167,168,169,170];const card=new Map();
for(const n of ch)for(const x of R(`C:/work/quiz-web/web-desk/tone/받은것/새카드-${n}.json`).cards)card.set(x.key,x);
const out=[];
for(const g of ['g1','g2','g3','g4']){const meta=R(g+'.meta.json');const bl=new Map(R(g+'.blind.out.json').map(r=>[r.key,r.answer]));
 for(const c of meta.cards){const x=card.get(c.card);const acc=[x.answer,...(x.also||[])].map(normalizeAnswer);const given=bl.get(c.key);
  out.push({key:c.card,answer:x.answer,also:x.also,given,exact:acc.includes(normalizeAnswer(given??'')),q:x.question,hint:x.hint})}}
fs.writeFileSync('blind-raw.json',JSON.stringify(out,null,1));
const miss=out.filter(o=>!o.exact);console.log(out.length,'exact',out.length-miss.length);
miss.forEach(o=>console.log(o.key,'|',o.answer,'|',o.given,'|',o.q));
