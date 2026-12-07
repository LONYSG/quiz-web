import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const D='data/pipeline/audit/v127-raw/';
const qc=R(D+'quotecheck.json'),rt=R(D+'retry.json');const st=new Map();for(const r of qc.res)st.set(r.key+'|'+r.part,r.status);for(const r of rt)st.set(r.key+'|'+r.part,r.now);
const quote=new Map(),urlOf=new Map();
for(let n=210;n<=235;n++){const m=R(`web-desk/tone/보낼것/새재료-${n}.json`);for(const it of m.items){for(const [k,s] of [['core',it.core],...(it.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',it.hintIdea]])if(s?.url){quote.set(it.key+'|'+k,s.quote);urlOf.set(it.key+'|'+k,s.url)}}}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const strip=s=>String(s).normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu,'').toLowerCase();
const clean=t=>t.replace(/\{\{[^{}]*\}\}/g,' ').replace(/<ref[\s\S]*?<\/ref>/g,' ').replace(/<[^>]+>/g,' ').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g,'$1').replace(/'''?/g,'').replace(/\s+/g,' ');
function best(t,q){const sq=strip(q);const grams=new Set();for(let i=0;i+4<=sq.length;i++)grams.add(sq.slice(i,i+4));let bi=0,bs=-1;for(let i=0;i+220<=t.length;i+=30){const w=strip(t.slice(i,i+220));let s=0;for(const g of grams)if(w.includes(g))s++;if(s>bs){bs=s;bi=i}}return {score:bs/Math.max(1,grams.size),text:t.slice(Math.max(0,bi-30),bi+300)}}
async function wt(lang,title){for(let t=0;t<6;t++){await sleep(2500+t*2000);try{const r=await fetch(`https://${lang}.wikipedia.org/w/api.php?action=parse&prop=wikitext&redirects=1&format=json&page=${encodeURIComponent(title)}`,{headers:{'user-agent':'quiz-verify-check/1.0'}});const j=JSON.parse(await r.text());if(j.parse)return clean(j.parse.wikitext['*'])}catch{}}return null}
const BR={'user-agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36','accept':'text/html','accept-language':'ko,en;q=0.8'};
async function other(u){for(const [h,uu] of [['direct',u],['wayback','https://web.archive.org/web/2id_/'+u],['jina','https://r.jina.ai/'+u]]){await sleep(3000);try{const r=await fetch(uu,{headers:BR,redirect:'follow',signal:AbortSignal.timeout(40000)});if(r.ok)return h+':'+(await r.text()).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g,' ').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ')}catch{}}return null}
const ids=process.argv.slice(2);const cache={};
for(const id of ids){const u=urlOf.get(id),q=quote.get(id);let t=cache[u];
 if(!t){const m=u.match(/^https?:\/\/(\w+)\.wikipedia\.org\/wiki\/([^#?]+)/);t=m?await wt(m[1],decodeURIComponent(m[2])):await other(u);cache[u]=t||'';}
 console.log('###',id,'|',u.slice(0,80));console.log('QUOTE:',q);
 if(!t){console.log('PAGE: 못 엶');continue}const b=best(t,q);console.log('HOW',t.slice(0,7),'BEST',b.score.toFixed(2),':',b.text)}
