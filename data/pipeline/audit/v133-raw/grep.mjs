import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const pages={};for(const f of ['v132-raw','v131-raw','v130-raw','v130-raw19','v133-raw'])try{Object.assign(pages,R(`data/pipeline/audit/${f}/pages.json`))}catch{}
const [url,...pats]=process.argv.slice(2);const key=Object.keys(pages).find(k=>k.includes(url));
if(!key){console.log('no page',url);process.exit()}
const t=pages[key].text.replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ');console.log(key,t.length);
for(const p of pats){let i=0,n=0;const re=new RegExp(p,'gi');let m;while((m=re.exec(t))&&n<3){console.log(`[${p}] ...`+t.slice(Math.max(0,m.index-150),m.index+250));n++}if(!n)console.log(`[${p}] 없음`)}
