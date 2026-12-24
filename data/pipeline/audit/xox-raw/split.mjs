import fs from 'node:fs'; import { D } from './draft.mjs';
const R='data/pipeline/audit/xox-raw/';
const items=D.map(([key,level,topic,statement,answer,explanation,taste])=>({key,level,topic,statement,answer,explanation,taste}));
fs.writeFileSync(R+'items.json',JSON.stringify(items,null,1));
for(const i of items){const n=[...i.statement].length,m=[...i.explanation].length;if(n>48||m>160)console.log(i.key,n,m)}
console.log(items.length,items.filter(x=>x.answer).length);
for(let p=0;p<8;p++)fs.writeFileSync(`${R}in-${p+1}.json`,JSON.stringify(items.slice(p*6,p*6+6),null,1));
