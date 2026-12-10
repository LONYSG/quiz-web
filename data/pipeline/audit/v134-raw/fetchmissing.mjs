import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const OUT='data/pipeline/audit/v134-raw/pages.json';let disk={};try{disk=R(OUT)}catch{}
const have={};for(const f of ['v132-raw','v131-raw','v130-raw','v130-raw19','v133-raw','v134-raw'])try{Object.assign(have,R(`data/pipeline/audit/${f}/pages.json`))}catch{}
const inp=R('web-desk/tone/보낼것/새카드-고침-21.json').items;
const urls=new Set();for(const it of inp){const m=it.material;for(const s of [m.core,...(m.story||[]),m.hintIdea])if(s?.url&&!have[s.url]?.text)urls.add(s.url)}
console.log([...urls]);
const UA={'user-agent':'quiz-verify-check/1.0 (content fact-check)'};const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
for(const url of urls){let text=null,err=null;
 try{const m=url.match(/^https?:\/\/(\w+)\.wikipedia\.org\/wiki\/([^#?]+)/);
  if(m){const api=`https://${m[1]}.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&redirects=1&format=json&titles=${m[2]}`;let j=null;
   for(let t=0;t<6;t++){await sleep(1500+t*2000);const r=await fetch(api,{headers:UA});const tx=await r.text();try{j=JSON.parse(tx);break}catch{}}
   if(!j)throw new Error('rate');text=Object.values(j.query.pages).map(p=>p.extract||'').join('\n')}
  else{await sleep(1500);const r=await fetch(url,{headers:{'user-agent':'Mozilla/5.0'},redirect:'follow',signal:AbortSignal.timeout(25000)});if(!r.ok)err='HTTP '+r.status;else text=(await r.text()).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g,' ')}
 }catch(e){err=String(e.message||e)}
 console.log(err?'ERR '+err:'ok '+(text?.length),url);if(text)disk[url]={text,err:null};fs.writeFileSync(OUT,JSON.stringify(disk))}
console.log('done');
