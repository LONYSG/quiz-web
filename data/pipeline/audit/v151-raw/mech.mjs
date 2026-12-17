import fs from 'node:fs';
import {checkHint} from '../../../../scripts/hint-check.mjs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const inp=R('../../../web-desk/tone/보낼것/새카드-고침-32.json').items;
const out=new Map(R('../../../web-desk/tone/받은것/새카드-고침-32.json').cards.map(c=>[c.key,c]));
const F=['question','hint','explanation'];
let bad=0;const rows=[];
const GAR=/([가-힣])\1(?=[가-힣 ])/g;
for(const it of inp){const k=it.key,o=it.card,g=out.get(k);
 if(!g){console.log('MISSING',k);continue}
 const ch=g.changed||[];
 const diff=F.filter(f=>o[f]!==g[f]);
 const alsoDiff=JSON.stringify(o.also||[])!==JSON.stringify(g.also||[]);
 const unreported=diff.filter(f=>!ch.includes(f));
 const claimedNoDiff=ch.filter(f=>f!=='also'&&!diff.includes(f));
 let r;try{r=checkHint({hint:g.hint,answer:g.answer,variants:g.also||[],question:g.question,explanation:g.explanation})}catch(e){r={err:e.message}}
 const txt=[g.question,g.hint,g.explanation].join(' ');
 const gar=(txt.match(GAR)||[]);
 const other=['answer','sub','grade','plan','used'].filter(f=>JSON.stringify(o[f])!==JSON.stringify(g[f]));
 rows.push({k,status:g.status,ch,diff,alsoDiff,unreported,claimedNoDiff,block:r.block,warn:r.warn,gar,other,fixes:it.fixes.map(f=>f.field+':'+f.kind)});
}
fs.writeFileSync('v151-raw/mech.json',JSON.stringify(rows,null,1));
for(const r of rows){const flag=r.unreported.length||r.claimedNoDiff.length||(r.block&&r.block.length)||r.gar.length||r.other.length;
 if(flag||r.status!=='ready'||r.ch.length===0)console.log(r.k,r.status,'ch=',r.ch.join(','),'diff=',r.diff.join(','),'unrep=',r.unreported.join(','),'claimNoDiff=',r.claimedNoDiff.join(','),'block=',JSON.stringify(r.block),'gar=',r.gar.join('|'),'other=',r.other.join(','))}
console.log('total',rows.length,'ready',rows.filter(r=>r.status==='ready').length,'chEmpty',rows.filter(r=>!r.ch.length).map(r=>r.k).join(','),'alsoDiff',rows.filter(r=>r.alsoDiff).map(r=>r.k).join(','));
