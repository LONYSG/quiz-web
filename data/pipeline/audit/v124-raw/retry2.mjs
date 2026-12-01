import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const norm=(s)=>String(s).normalize('NFKC').replace(/<[^>]+>/g,' ').replace(/&[a-z#0-9]+;/gi,' ').replace(/[‘’“”"'`]/g,'').replace(/[\s ]+/g,' ').replace(/\[\d+\]/g,'').toLowerCase().trim();
const strip=(s)=>norm(s).replace(/[^\p{L}\p{N}]+/gu,'');
const qc=R('quotecheck.json'),rt=R('retry.json');const st=new Map();for(const r of qc.res)st.set(r.key+'|'+r.part,r.status);for(const r of rt)st.set(r.key+'|'+r.part,r.now);
const ch=[125,128,143,144,145,146,147,148,149,150,151,152,153,154,155];const quote=new Map(),url=new Map(),ready=new Set();
for(const n of ch){const c=R(`../../../../web-desk/tone/받은것/새카드-${n}.json`);for(const x of c.cards)if(x.status==='ready')ready.add(x.key);const m=R(`../../../../web-desk/tone/보낼것/새재료-${n}.json`);for(const it of m.items){for(const [k,s] of [['core',it.core],...(it.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',it.hintIdea]])if(s?.url){quote.set(it.key+'|'+k,s.quote);url.set(it.key+'|'+k,s.url)}}}
const todo=[...st].filter(([k,s])=>ready.has(k.split('|')[0])&&!(s.startsWith('있음')||s.startsWith('거의'))).map(([k])=>k);
const BR={'user-agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36','accept-language':'en-US,en;q=0.9'};
const pages={};const out=[];
async function get(u){ if(pages[u])return pages[u];let r={text:null,how:null,err:null};
 const m=u.match(/^https?:\/\/(\w+)\.wikipedia\.org\/wiki\/([^#?]+)/);
 const tries=m?[]:[['direct',u],['wayback','https://web.archive.org/web/2/'+u],['wayback-id','https://web.archive.org/web/2id_/'+u]];
 for(const [how,uu] of tries){for(let t=0;t<3;t++){await sleep(5000);try{const x=await fetch(uu,{headers:BR,redirect:'follow',signal:AbortSignal.timeout(40000)});if(x.ok){r.text=(await x.text()).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g,' ');r.how=how;r.err=null;break}r.err=how+' HTTP '+x.status;if(x.status!==429)break;await sleep(15000)}catch(e){r.err=how+' '+e.message;break}}if(r.text)break}
 pages[u]=r;return r}
for(const k of todo){const u=url.get(k);const p=await get(u);const q=quote.get(k);let s;
 if(!p.text)s='못 엶:'+p.err;else if(norm(p.text).includes(norm(q)))s='있음('+p.how+')';else if(strip(p.text).includes(strip(q)))s='있음(서식·'+p.how+')';
 else{const sq=strip(q),sp=strip(p.text);let hit=0,tot=0;for(let i=0;i+10<=sq.length;i+=5){tot++;if(sp.includes(sq.slice(i,i+10)))hit++}s=(tot&&hit/tot>=0.8?'거의':'없음')+'('+hit+'/'+tot+'·'+p.how+')'}
 out.push({key:k,url:u,now:s});console.log(k,s,u);fs.writeFileSync('retry2.json',JSON.stringify(out,null,1))}
const disk={};for(const [u,p] of Object.entries(pages))if(p.text)disk[u]=p.text.replace(/\s+/g,' ').slice(0,400000);fs.writeFileSync('pages2.json',JSON.stringify(disk));
