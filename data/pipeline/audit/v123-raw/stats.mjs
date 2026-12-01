import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const ch=[105,106,107,108,109,110,111,112,113,114,115,116,117,118,121,122];
const all={};let tot={m:0,ready:0,need:0,drop:0};
for(const n of ch){const c=R(`web-desk/tone/받은것/새카드-${n}.json`);const m=R(`web-desk/tone/보낼것/새재료-${n}.json`);
 const st={};for(const x of c.cards)st[x.status]=(st[x.status]||0)+1;
 const urls=new Set();let q=0;for(const it of m.items){for(const s of [it.core,...(it.story||[]),it.hintIdea].filter(Boolean)){if(s.url){urls.add(s.url);q++}}}
 const sp={};for(const it of m.items)sp[it.spelling]=(sp[it.spelling]||0)+1;
 console.log(n,'mat',m.items.length,'cards',c.cards.length,JSON.stringify(st),'urls',urls.size,'quotes',q,'spell',JSON.stringify(sp),'lane',m.lane,'g',m.grade, 'done',c.done);
 tot.m+=m.items.length;tot.ready+=st.ready||0;tot.need+=st.need||0;tot.drop+=st.drop||0;}
console.log(tot);
