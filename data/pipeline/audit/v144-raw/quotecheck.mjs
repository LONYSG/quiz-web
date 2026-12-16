import {CH} from "./cfg.mjs";
import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const ch=CH;
const UA={'user-agent':'quiz-verify-check/1.0 (content fact-check; contact via repo)'};const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));const DISK='data/pipeline/audit/v144-raw/pages.json';let disk={};try{disk=JSON.parse(fs.readFileSync(DISK,'utf8'))}catch{}
const dec=(s)=>String(s).replace(/&#x([0-9a-f]+);/gi,(_,h)=>String.fromCodePoint(parseInt(h,16))).replace(/&#(\d+);/g,(_,d)=>String.fromCodePoint(+d)).replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&nbsp;/g,' ');const norm=(s)=>dec(s).normalize('NFKC').replace(/<[^>]+>/g,' ').replace(/[‘’“”"'`]/g,'').replace(/[\s ]+/g,' ').replace(/\[\d+\]/g,'').toLowerCase().trim();
const strip=(s)=>norm(s).replace(/[^\p{L}\p{N}]+/gu,'');
const cache=new Map();
async function page(url){
 if(cache.has(url))return cache.get(url);if(disk[url]?.text){cache.set(url,disk[url]);return disk[url]}
 let text=null,err=null;
 try{
  const m=null;
  if(m){const api=`https://${m[1]}.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&redirects=1&format=json&titles=${m[2]}`;
   let j=null;for(let t=0;t<6;t++){await sleep(2500+t*2500);const r=await fetch(api,{headers:UA});const tx=await r.text();try{j=JSON.parse(tx);break}catch{}}if(!j)throw new Error('wiki rate limit');text=Object.values(j.query.pages).map(p=>p.extract||'').join('\n');
   // also wikitext fallback
   if(!text){err='empty extract'}}
  else{let r=null;for(let t=0;t<6;t++){r=await fetch(url,{headers:UA,redirect:'follow',signal:AbortSignal.timeout(25000)});if(r.status!==429)break;await sleep(5000+t*5000)}
   if(!r.ok){err=(r.status===429?'wiki rate limit 429':'HTTP '+r.status)}
   else{text=await r.text();text=text.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g,' ');}}
 }catch(e){err=String(e.message||e)}
 const o={text,err};cache.set(url,o);return o;
}
const out=[];
const items=[];
for(const n of ch){const m=R(`web-desk/tone/보낼것/새재료-${n}.json`);for(const it of m.items){
 const ls=[['core',it.core],...(it.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',it.hintIdea]];
 for(const [k,s] of ls){if(s&&s.url)items.push({chunk:n,key:it.key,part:k,url:s.url,quote:s.quote})}}}
const urls=[...new Set(items.map(i=>i.url))];
console.log('urls',urls.length,'quotes',items.length);
const byHost=new Map();for(const u of urls){let h='x';try{h=new URL(u).host}catch{}if(!byHost.has(h))byHost.set(h,[]);byHost.get(h).push(u)}
console.log('hosts',[...byHost.entries()].map(([h,a])=>h+':'+a.length).join(' '));
await Promise.all([...byHost.values()].map(async(list)=>{for(const u of list){await page(u);await sleep(2500)}}));
for(const u of urls){const p=cache.get(u);if(p.text)disk[u]={text:p.text,err:null}}fs.writeFileSync(DISK,JSON.stringify(disk));const res=[];
for(const it of items){const p=cache.get(it.url);let st;
 if(p.err||!p.text)st='못 엶:'+p.err;
 else{const q=norm(it.quote);const t=norm(p.text);
  if(t.includes(q))st='있음';
  else if(strip(p.text).includes(strip(it.quote)))st='있음(서식)';
  else{ // partial: longest 12-char windows
   const sq=strip(it.quote);const sp=strip(p.text);let hit=0,tot=0;for(let i=0;i+10<=sq.length;i+=5){tot++;if(sp.includes(sq.slice(i,i+10)))hit++}
   st=tot&&hit/tot>=0.8?'거의':'없음('+hit+'/'+tot+')';}}
 res.push({...it,quote:undefined,qlen:it.quote?.length,status:st});}
fs.writeFileSync('data/pipeline/audit/v144-raw/quotecheck.json',JSON.stringify({urls:urls.map(u=>({url:u,err:cache.get(u).err||null,len:cache.get(u).text?.length||0})),res},null,1));
const cnt={};for(const r of res)cnt[r.status.split(':')[0].split('(')[0]]=(cnt[r.status.split(':')[0].split('(')[0]]||0)+1;
console.log(cnt);
for(const r of res)if(!r.status.startsWith('있음'))console.log(r.chunk,r.key,r.part,r.status,r.url);
