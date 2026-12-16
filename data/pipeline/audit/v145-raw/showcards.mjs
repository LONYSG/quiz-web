import {CH} from "./cfg.mjs";
import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const keys=new Set(process.argv.slice(2));
for(const n of CH)for(const x of R('../../../../web-desk/tone/받은것/새카드-'+n+'.json').cards)if(keys.has(x.key))console.log(x.key,n,x.status,'| 정답',x.answer,'| 인정',(x.also||[]).join('/'),'\n  Q:',x.question,'\n  H:',x.hint,'\n  E:',x.explanation);
