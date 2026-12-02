import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const [,, key, part, ...kw]=process.argv;
const ch=[171,172,173,174,175,176,177,178,179,180,181,182,183,184,185];
for(const n of ch){const m=R(`web-desk/tone/보낼것/새재료-${n}.json`);for(const it of m.items)if(it.key===key){const s=part==='core'?it.core:part==='hintIdea'?it.hintIdea:it.story[+part.slice(5)-1];console.log(s.url,'\nQUOTE:',s.quote,'\nTEXT:',s.text);
 const disk=R('data/pipeline/audit/v126-raw/pages.json');const t=disk[s.url]?.text;if(t&&kw.length){for(const k of kw){const i=t.toLowerCase().indexOf(k.toLowerCase());console.log('--',k,i, i>=0?t.slice(Math.max(0,i-200),i+400).replace(/\s+/g,' '):'')}}}}
