import fs from 'node:fs';
const R=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const D=process.argv[2]+'/';const CH=JSON.parse(process.argv[3]);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const dec=s=>String(s).replace(/&#x([0-9a-f]+);/gi,(_,h)=>String.fromCodePoint(parseInt(h,16))).replace(/&#(\d+);/g,(_,d)=>String.fromCodePoint(+d)).replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&nbsp;/g,' ');
const norm=s=>dec(s).normalize('NFKC').replace(/<[^>]+>/g,' ').replace(/[‘’“”"'`]/g,'').replace(/[\s ]+/g,' ').replace(/\[\d+\]/g,'').toLowerCase().trim();
const strip=s=>norm(s).replace(/[^\p{L}\p{N}]+/gu,'');
const st=new Map(R(D+'status-final.json'));const quote=new Map(),urlOf=new Map();
for(const n of CH){const m=R(`web-desk/tone/보낼것/새재료-${n}.json`);for(const it of m.items)for(const [k,s] of [['core',it.core],...(it.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',it.hintIdea]])if(s?.url){quote.set(it.key+'|'+k,s.quote);urlOf.set(it.key+'|'+k,s.url)}}
const BR={'user-agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36','accept-language':'en-US,en;q=0.9'};
const cache={};
async function get(url){if(cache[url]!==undefined)return cache[url];let text=null;
 const m=url.match(/^https?:\/\/(\w+)\.wikipedia\.org\/wiki\/([^#?]+)/);
 const tries=m?[]:[url,'https://web.archive.org/web/2/'+url,'https://archive.org/wait/'+url];
 if(m){for(let t=0;t<6&&!text;t++){await sleep(6000+t*4000);try{const x=await fetch(`https://${m[1]}.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&redirects=1&format=json&titles=${m[2]}`,{headers:{'user-agent':'quiz-verify-check/1.0 (fact-check)'}});const j=JSON.parse(await x.text());text=Object.values(j.query.pages).map(p=>p.extract||'').join('\n')}catch{}}}
 else for(let r=0;r<3&&!text;r++){for(const u of tries.slice(0,2)){await sleep(5000+r*8000);try{const x=await fetch(u,{headers:BR,redirect:'follow',signal:AbortSignal.timeout(40000)});if(x.ok){text=(await x.text()).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g,' ');break}}catch{}}}
 cache[url]=text;return text}
let fixed=0;
for(const [id,s] of [...st]){if(/^(있음|거의)/.test(s)||!/429|^못 엶/.test(s))continue;const u=urlOf.get(id);const t=await get(u);if(!t){console.log(id,'still closed');continue}
 const q=quote.get(id);let n;if(norm(t).includes(norm(q))||strip(t).includes(strip(q)))n='있음(재시도)';else{const sq=strip(q),sp=strip(t);let h=0,tot=0;for(let i=0;i+10<=sq.length;i+=5){tot++;if(sp.includes(sq.slice(i,i+10)))h++}n=(tot&&h/tot>=0.8?'거의':'없음')+'('+h+'/'+tot+'·재시도)'}
 st.set(id,n);console.log(id,n);fs.writeFileSync(D+'status-final.json',JSON.stringify([...st]))}
