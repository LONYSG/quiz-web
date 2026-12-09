import fs from 'node:fs';
const R=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const items=R('web-desk/tone/보낼것/새카드-고침-17.json').items;
const pages={...R('data/pipeline/audit/v129-raw/pages.json')};
const want=new Set(['n10707','n10887','n10925','n10847','n10585','n10646']);
const strip=s=>String(s).normalize('NFKC').replace(/&[a-z#0-9]+;/gi,' ').replace(/<[^>]+>/g,' ').replace(/[^\p{L}\p{N}]+/gu,'').toLowerCase();
const UA={'user-agent':'quiz-verify-check/1.0'};const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function wiki(u){const m=u.match(/^https?:\/\/(\w+)\.wikipedia\.org\/wiki\/([^#?]+)/);if(!m)return null;for(let t=0;t<5;t++){await sleep(3000+t*3000);try{const r=await fetch(`https://${m[1]}.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&redirects=1&format=json&titles=${m[2]}`,{headers:UA});const j=JSON.parse(await r.text());return Object.values(j.query.pages).map(p=>p.extract||'').join('\n')}catch{}}return null}
for(const it of items){if(!want.has(it.key))continue;const m=it.material;
 for(const [k,s] of [['core',m.core],...(m.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',m.hintIdea]]){if(!s?.url)continue;
  let t=pages[s.url]?.text;if(!t)t=await wiki(s.url);
  if(!t){console.log(it.key,k,'페이지 못 엶',s.url);continue}
  const sq=strip(s.quote),sp=strip(t);let h=0,tot=0;for(let i=0;i+10<=sq.length;i+=5){tot++;if(sp.includes(sq.slice(i,i+10)))h++}
  console.log(it.key,k,sp.includes(sq)?'있음':'부분 '+h+'/'+tot,s.url.slice(0,70))}}
