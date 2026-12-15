import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const pages=R('pages.json');
const find=(key)=>{for(const f of fs.readdirSync('../../../../web-desk/tone/보낼것/')){if(!/^새재료-\d+\.json$/.test(f))continue;const m=R('../../../../web-desk/tone/보낼것/'+f);const it=m.items?.find(i=>i.key===key);if(it)return it}};
for(const [key,part,pat] of [['n13147','story2','70|1527|훈몽'],['n13289','story1','2010|기증|특허']]){const it=find(key);const s=part==='core'?it.core:it.story[+part.slice(5)-1];console.log('====',key,part,s.url,'\n quote:',s.quote,'\n text:',s.text);
 const t=pages[s.url]?.text||'';const re=new RegExp(pat,'g');let m,c=0;while((m=re.exec(t))&&c<4){console.log('  PAGE…',t.slice(Math.max(0,m.index-100),m.index+160).replace(/\n/g,' '));c++}}
