import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const norm=(s)=>String(s).normalize('NFKC').replace(/<[^>]+>/g,' ').replace(/&[a-z#0-9]+;/gi,' ').replace(/[‘’“”"'`]/g,'').replace(/[\s ]+/g,' ').replace(/\[\d+\]/g,'').toLowerCase().trim();
const strip=(s)=>norm(s).replace(/[^\p{L}\p{N}]+/gu,'');
const qc=R('data/pipeline/audit/v129-raw/quotecheck.json');
const ch=[286,289,...Array.from({length:11},(_,i)=>292+i),...Array.from({length:7},(_,i)=>304+i)];
const quote=new Map();
for(const n of ch){const m=R(`web-desk/tone/보낼것/새재료-${n}.json`);for(const it of m.items){const ls=[['core',it.core],...(it.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',it.hintIdea]];for(const [k,s] of ls)if(s?.url)quote.set(it.key+'|'+k,s.quote)}}
const BR={'user-agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36','accept':'text/html,application/xhtml+xml','accept-language':'en-US,en;q=0.9'};
const pc={};
async function get(url){
 if(pc[url])return pc[url];
 let r={text:null,how:null,err:null};
 const m=url.match(/^https?:\/\/(\w+)\.wikipedia\.org\/wiki\/([^#?]+)/);
 if(m){for(let t=0;t<8&&!r.text;t++){await sleep(2500+t*2500);try{const x=await fetch(`https://${m[1]}.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&redirects=1&format=json&titles=${m[2]}`,{headers:{'user-agent':'quiz-verify-check/1.0'}});const tx=await x.text();const j=JSON.parse(tx);r.text=Object.values(j.query.pages).map(p=>p.extract||'').join('\n');r.how='wikiapi'}catch(e){r.err=String(e.message)}}}
 else{
  for(const [how,u,h] of [['direct',url,BR],['wayback','https://web.archive.org/web/2/'+url,{'user-agent':BR['user-agent']}]]){
   try{const x=await fetch(u,{headers:h,redirect:'follow',signal:AbortSignal.timeout(40000)});if(x.ok){r.text=(await x.text()).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g,' ');r.how=how;r.err=null;break}else r.err=how+' HTTP '+x.status}catch(e){r.err=how+' '+String(e.message)}
  }}
 pc[url]=r;return r;}
const out=[];
for(const r of qc.res){ if(r.status.startsWith('있음'))continue;
 const p=await get(r.url);const q=quote.get(r.key+'|'+r.part);let st;
 if(!p.text)st='못 엶:'+p.err;
 else if(norm(p.text).includes(norm(q)))st='있음('+p.how+')';
 else if(strip(p.text).includes(strip(q)))st='있음(서식·'+p.how+')';
 else{const sq=strip(q),sp=strip(p.text);let hit=0,tot=0;for(let i=0;i+10<=sq.length;i+=5){tot++;if(sp.includes(sq.slice(i,i+10)))hit++}st=(tot&&hit/tot>=0.8?'거의':'없음')+'('+hit+'/'+tot+'·'+p.how+')'}
 out.push({chunk:r.chunk,key:r.key,part:r.part,url:r.url,before:r.status,now:st});console.log(r.chunk,r.key,r.part,st,r.url);}
fs.writeFileSync('data/pipeline/audit/v129-raw/retry.json',JSON.stringify(out,null,1));
