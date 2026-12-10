import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const ch=Array.from({length:19},(_,i)=>392+i);
const items=[];
for(const n of ch){const c=R(`web-desk/tone/받은것/새카드-${n}.json`);const m=R(`web-desk/tone/보낼것/새재료-${n}.json`);const mm=new Map(m.items.map(i=>[i.key,i]));
 for(const x of c.cards)if(x.status==='ready'){const it=mm.get(x.key);items.push({chunk:n,key:x.key,answer:x.answer,also:x.also||[],spelling:it.spelling,spellNote:it.spellNote||''})}}
const sub=items.filter(i=>i.spelling!=='dict');
console.log('ready',items.length,'non-dict',sub.length);
const H={'user-agent':'quiz-verify-check/1.0'};
async function wiki(t){await sleep(350);for(let k=0;k<4;k++){try{const r=await fetch('https://ko.wikipedia.org/w/api.php?action=query&redirects=1&format=json&titles='+encodeURIComponent(t),{headers:H});const j=JSON.parse(await r.text());const p=Object.values(j.query.pages)[0];const red=j.query.redirects?.[0];return {title:p.title,exists:p.missing===undefined,redirectedFrom:red?.from??null}}catch{await sleep(2500)}}return {err:true}}
async function dict(w){await sleep(250);try{const r=await fetch('https://stdict.korean.go.kr/search/searchResult.do?searchKeyword='+encodeURIComponent(w),{headers:{'user-agent':'Mozilla/5.0'},signal:AbortSignal.timeout(20000)});const t=await r.text();const s=t.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g,'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');const m=s.match(/찾기 결과 \(총 (\d+) 개\)/);return m?+m[1]:null}catch(e){return 'err'}}
const out=[];
const jobs=items.map(i=>({i,forms:[i.answer,...i.also.filter(a=>/[가-힣]/.test(a)).slice(0,3)]}));
const W=new Map(),D=new Map();
async function runW(){for(const j of jobs)for(const f of j.forms){if(!W.has(f))W.set(f,await wiki(f))}}
async function runD(){for(const j of jobs)for(const f of j.forms){if(!D.has(f))D.set(f,await dict(f))}}
await Promise.all([runW(),runD()]);
for(const j of jobs){const w={},d={};for(const f of j.forms){w[f]=W.get(f);d[f]=D.get(f)}out.push({...j.i,wiki:w,dict:d})}
fs.writeFileSync('data/pipeline/audit/v132-raw/spell.json',JSON.stringify(out,null,1));console.log('done',out.length);
