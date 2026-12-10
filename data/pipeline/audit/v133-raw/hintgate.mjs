import fs from 'node:fs';
import {checkHint} from '../../../../scripts/hint-check.mjs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const out=R('web-desk/tone/받은것/새카드-고침-20.json').cards;
const over=process.argv[2]?JSON.parse(process.argv[2]):{};
for(const c of out){const also=over[c.key]??c.also??[];const r=checkHint({hint:c.hint,answer:c.answer,variants:also,question:c.question,explanation:c.explanation});
 if(r.block.length||r.warn.length)console.log(c.key,c.answer,'BLOCK',JSON.stringify(r.block),'WARN',JSON.stringify(r.warn))}
console.log('done',out.length);
