import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const CH=[491,492,493,494,495,496,497,498,499,500];const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const disk=R('data/pipeline/audit/v143-raw/pages.json');
const norm=s=>String(s).normalize('NFKC').replace(/[‘’“”"'`]/g,'').replace(/[\s ]+/g,' ').replace(/\[\d+\]/g,'').toLowerCase();
const items=[];for(const n of CH){const m=R(`web-desk/tone/보낼것/새재료-${n}.json`);for(const it of m.items)for(const [k,s] of [['core',it.core],...(it.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',it.hintIdea]])if(s?.url)items.push({n,key:it.key,part:k,url:s.url,quote:s.quote})}
const pages=new Map();
async function get(url){if(pages.has(url))return pages.get(url);let t=disk[url]?.text||null;
 if(!t){const m=url.match(/^https?:\/\/(\w+)\.wikipedia\.org\/wiki\/([^#?]+)/);if(m){for(let a=0;a<6&&!t;a++){await sleep(2500+a*2500);try{const x=await fetch(`https://${m[1]}.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&redirects=1&format=json&titles=${m[2]}`,{headers:{'user-agent':'quiz-verify-check/1.0'}});t=Object.values(JSON.parse(await x.text()).query.pages).map(p=>p.extract||'').join('\n')}catch{}}}}
 pages.set(url,t);return t}
let out=[];
for(const it of items){const t=await get(it.url);if(!t){out.push(`${it.key}|${it.part} 못 엶 ${it.url}`);continue}
 const T=norm(t),q=norm(it.quote);const i=T.indexOf(q);
 if(i<0){out.push(`${it.key}|${it.part} 정확 일치 없음(서식?) ${it.url.slice(0,60)}`);continue}
 const before=T.slice(Math.max(0,i-90),i),after=T.slice(i+q.length,i+q.length+90);
 const startsMid=!/(^|[.!?。\n]\s*)$/.test(before)&&/^[a-z0-9가-힣]/.test(q)&&!/[.!?]\s*$/.test(before.trim().slice(-2));
 const endsMid=!/[.!?。다]["')\]]?$/.test(q.trim());
 out.push(`${it.key}|${it.part} ${startsMid?'[앞잘림?]':''}${endsMid?'[뒤잘림?]':''} Q="${it.quote.slice(0,70)}…${it.quote.slice(-40)}" 앞="${before.slice(-70)}" 뒤="${after.slice(0,70)}"`);}
fs.writeFileSync('data/pipeline/audit/v143-raw/ctx.txt',out.join('\n'));
console.log(out.length,'quotes;', out.filter(l=>/잘림|못 엶|없음/.test(l)).length,'flagged');
