import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const inp=R('web-desk/tone/보낼것/새카드-고침-20.json').items;
for(const k of process.argv.slice(2)){const it=inp.find(i=>i.key===k);const m=it.material;console.log('=====',k,m.answer,'| care:',m.care,'| legend',m.legend);
 for(const [p,s] of [['core',m.core],...(m.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',m.hintIdea]]){if(!s)continue;console.log(`[${p}]${s.unverified?'(unverified)':''}${s.snippet?'(snippet)':''} ${s.text}\n   Q: ${s.quote}\n   ${s.url}`)}}
