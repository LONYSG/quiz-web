import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const rt=R('data/pipeline/audit/v147-raw/retry.json').filter(r=>/^없음/.test(r.now));
const CH=[469,471,476,477,480,486,489];
const quote=new Map();for(const n of CH){const m=R(`web-desk/tone/보낼것/새재료-${n}.json`);for(const it of m.items){for(const [k,s] of [['core',it.core],...(it.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',it.hintIdea]])if(s?.url)quote.set(it.key+'|'+k,s.quote)}}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const strip=s=>String(s).normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu,'').toLowerCase();
for(const r of rt){const m=r.url.match(/^https?:\/\/(\w+)\.wikipedia\.org\/wiki\/([^#?]+)/);let text='';
 for(let t=0;t<6&&!text;t++){await sleep(3000+t*3000);try{const x=await fetch(`https://${m[1]}.wikipedia.org/w/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&redirects=1&format=json&titles=${m[2]}`,{headers:{'user-agent':'quiz-verify-check/1.0'}});const j=JSON.parse(await x.text());text=Object.values(j.query.pages).map(p=>p.revisions?.[0]?.slots?.main?.['*']||'').join('\n')}catch(e){}}
 const q=quote.get(r.key+'|'+r.part);const sq=strip(q),sp=strip(text);let best=0,pos=-1;for(let i=0;i+8<=sq.length;i+=2){const w=sq.slice(i,i+8);if(sp.includes(w))best++}
 const tot=Math.ceil((sq.length-8)/2);
 console.log('\n##',r.key,r.part,r.url.slice(0,70),'| wikitext 조각 일치',best+'/'+tot,'| 전체 포함',sp.includes(sq));
 console.log('QUOTE:',q.slice(0,300));
 // find context around first 8 chars matched
 const w0=sq.slice(0,8);const p0=sp.indexOf(w0);console.log('앞조각 위치',p0);
}
