import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const items=[];
for(const n of [501,502,503,504,505]){const c=R(`web-desk/tone/받은것/새카드-${n}.json`);const m=R(`web-desk/tone/보낼것/새재료-${n}.json`);const mm=new Map(m.items.map(i=>[i.key,i]));
 for(const x of c.cards)if(x.status==='ready'){const it=mm.get(x.key);items.push({chunk:n,key:x.key,answer:x.answer,also:x.also||[],spelling:it.spelling,spellNote:it.spellNote||''})}}
const H={'user-agent':'quiz-verify-check/1.0 (content fact-check)'};
async function wiki(t){await sleep(2500);for(let k=0;k<4;k++){try{const r=await fetch('https://ko.wikipedia.org/wiki/'+encodeURIComponent(t.replace(/ /g,'_')),{headers:H,redirect:'follow'});if(r.status===429){await sleep(6000);continue}
 if(r.status===404)return {exists:false};const u=decodeURIComponent(new URL(r.url).pathname.replace('/wiki/','')).replace(/_/g,' ');return {exists:r.ok,title:u,redirectedFrom:u!==t?t:null}}catch{await sleep(3000)}}return {err:true}}
async function dict(w){await sleep(1500);try{const r=await fetch('https://stdict.korean.go.kr/search/searchResult.do?searchKeyword='+encodeURIComponent(w),{headers:{'user-agent':'Mozilla/5.0'},signal:AbortSignal.timeout(20000)});const t=await r.text();const s=t.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g,'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');const m=s.match(/찾기 결과 \(총 (\d+) 개\)/);return m?+m[1]:null}catch(e){return 'err'}}
const out=[];const W=new Map(),D=new Map();
const forms=(i)=>[i.answer,...i.also.filter(a=>/[가-힣]/.test(a)).slice(0,2)];
async function runW(){for(const i of items)for(const f of forms(i).slice(0,2)){if(!W.has(f))W.set(f,await wiki(f))}}
async function runD(){for(const i of items)for(const f of forms(i)){if(!D.has(f))D.set(f,await dict(f))}}
await Promise.all([runW(),runD()]);
for(const i of items){const w={},d={};for(const f of forms(i)){w[f]=W.get(f);d[f]=D.get(f)}out.push({...i,wiki:w,dict:d})}
fs.writeFileSync('data/pipeline/audit/v145-raw/spell.json',JSON.stringify(out,null,1));console.log('done',out.length);
