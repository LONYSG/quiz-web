import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const want=[['n13164','hintIdea',418],['n13165','story1',418],['n13325','story3',426],['n13325','story4',426],['n13401','story3',430],['n13401','story4',430],['n13430','story2',431]];
for(const [k,p,n] of want){const m=R(`../../../../web-desk/tone/보낼것/새재료-${n}.json`);const it=m.items.find(i=>i.key===k);const s=p==='hintIdea'?it.hintIdea:p==='core'?it.core:it.story[+p.slice(5)-1];console.log(k,p,s.url,'\n  quote:',s.quote,'\n  text:',s.text)}
