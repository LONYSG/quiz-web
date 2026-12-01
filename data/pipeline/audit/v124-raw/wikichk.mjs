import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const norm=(s)=>String(s).normalize('NFKC').replace(/[‘’“”"'`]/g,'').replace(/[\s ]+/g,' ').replace(/\[\d+\]/g,'').toLowerCase().trim();
const strip=(s)=>norm(s).replace(/[^\p{L}\p{N}]+/gu,'');
const ch=[125,128,143,144,145,146,147,148,149,150,151,152,153,154,155];
const want=process.argv.slice(2);// key|part
const q=new Map(),u=new Map();
for(const n of ch){const m=R(`../../../../web-desk/tone/보낼것/새재료-${n}.json`);for(const it of m.items)for(const [k,s] of [['core',it.core],...(it.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',it.hintIdea]])if(s?.url){q.set(it.key+'|'+k,s.quote);u.set(it.key+'|'+k,s.url)}}
const cache={};
for(const w of want){const url=u.get(w);const m=url.match(/^https?:\/\/(?:www\.)?(?:(\w+)\.wikipedia\.org\/wiki|wikiwand\.com\/(\w+)(?:\/articles)?)\/([^#?]+)/);if(!m){console.log(w,'not wiki',url);continue}
 const lang=m[1]||m[2],title=m[3];const key=lang+title;if(!cache[key]){let t=null;for(let i=0;i<5&&!t;i++){await sleep(1500);try{const x=await fetch(`https://${lang}.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&redirects=1&format=json&titles=${title}`,{headers:{'user-agent':'quiz-verify-check/1.0'}});const j=JSON.parse(await x.text());t=Object.values(j.query.pages).map(p=>p.extract||'').join('\n')}catch{}}cache[key]=t}
 const t=cache[key];const qq=q.get(w);let s;if(!t)s='못 엶';else if(norm(t).includes(norm(qq)))s='있음(wikiapi)';else if(strip(t).includes(strip(qq)))s='있음(서식·wikiapi)';else{const sq=strip(qq),sp=strip(t);let hit=0,tot=0;for(let i=0;i+10<=sq.length;i+=5){tot++;if(sp.includes(sq.slice(i,i+10)))hit++}s=(tot&&hit/tot>=0.8?'거의':'없음')+'('+hit+'/'+tot+')'}
 console.log(w,s,url)}
