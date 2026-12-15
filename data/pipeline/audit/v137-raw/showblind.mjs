import {CH} from "./cfg.mjs";
import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const b=R('blind-raw.json').filter(o=>o.cls!=='match');
const cards=new Map();for(const n of CH)for(const x of R('../../../../web-desk/tone/받은것/새카드-'+n+'.json').cards)cards.set(x.key,x);
for(const o of b){const c=cards.get(o.key);console.log(o.key,'| 정답',c.answer,'(인정:',(c.also||[]).join('/'),') | 블라인드:',o.blind,'/',(o.alt||[]).join('/'),'\n   Q:',c.question)}
