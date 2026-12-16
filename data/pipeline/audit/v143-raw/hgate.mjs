import fs from 'node:fs';
import {checkHint} from '../../../../scripts/hint-check.mjs';
import {CH} from './cfg.mjs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
let n=0,blocks=[];
for(const c of CH)for(const x of R(`../../../../web-desk/tone/받은것/새카드-${c}.json`).cards){if(x.status!=='ready')continue;n++;
 let r;try{r=checkHint({hint:x.hint,answer:x.answer,variants:x.also||[],question:x.question,explanation:x.explanation})}catch(e){console.log('ERR',x.key,e.message);continue}
 if(r&&r.block&&r.block.length)blocks.push({key:x.key,answer:x.answer,r})}
console.log('ready',n,'block',blocks.length);for(const b of blocks)console.log(b.key,b.answer,JSON.stringify(b.r).slice(0,260));
