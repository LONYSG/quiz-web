import fs from 'node:fs'; import { normalizeAnswer } from '../../../../shared/dist/index.js';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const sent=new Map(R('C:/work/quiz-web/web-desk/tone/보낼것/영상카드-01.json').items.map(x=>[x.key,x]));
const got=new Map(R('C:/work/quiz-web/web-desk/tone/받은것/영상카드-01.json').items.map(x=>[x.key,x]));
const out=[];
for(const g of ['g1','g2']){const meta=R(g+'.meta.json');const bl=new Map(R(g+'.blind.out.json').map(r=>[r.key,r.answer]));
 if(bl.size!==meta.cards.length) console.log('COUNT MISMATCH',g,bl.size,meta.cards.length);
 for(const c of meta.cards){const s=sent.get(c.card);const acc=[s.answer,...(s.also??[])].map(normalizeAnswer);const given=bl.get(c.key);
  out.push({key:c.card,bkey:c.key,answer:s.answer,also:s.also,given,exact:acc.includes(normalizeAnswer(given??'')),q:got.get(c.card).question});}}
fs.writeFileSync('blind-raw.json',JSON.stringify(out));
const miss=out.filter(o=>!o.exact);console.log(out.length,'exact',out.length-miss.length);
fs.writeFileSync('blind-other.txt',miss.map(o=>`### ${o.key}\n질문: ${o.q}\n정답(인정 답): ${o.answer}${o.also?.length?' ('+o.also.join(' / ')+')':''}\n블라인드 답: ${o.given}\n`).join('\n'));
miss.forEach(o=>console.log(o.key,'|',o.answer,'|',o.given));
