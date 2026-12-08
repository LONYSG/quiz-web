import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const ch=[286,289,...Array.from({length:11},(_,i)=>292+i),...Array.from({length:7},(_,i)=>304+i)];
const items=[];
for(const n of ch){const c=R(`web-desk/tone/받은것/새카드-${n}.json`);const m=R(`web-desk/tone/보낼것/새재료-${n}.json`);const mm=new Map(m.items.map(i=>[i.key,i]));
 for(const x of c.cards)if(x.status==='ready'){const it=mm.get(x.key);items.push({chunk:n,key:x.key,answer:x.answer,also:x.also||[],spelling:it.spelling,spellNote:it.spellNote||''})}}
const sub=items.filter(i=>i.spelling!=='dict');
console.log('ready',items.length,'non-dict',sub.length);
const H={'user-agent':'quiz-verify-check/1.0'};
async function wiki(t){await sleep(700);for(let k=0;k<4;k++){try{const r=await fetch('https://ko.wikipedia.org/w/api.php?action=query&redirects=1&format=json&titles='+encodeURIComponent(t),{headers:H});const j=JSON.parse(await r.text());const p=Object.values(j.query.pages)[0];const red=j.query.redirects?.[0];return {title:p.title,exists:p.missing===undefined,redirectedFrom:red?.from??null}}catch{await sleep(2500)}}return {err:true}}
async function dict(w){await sleep(500);try{const r=await fetch('https://stdict.korean.go.kr/search/searchResult.do?searchKeyword='+encodeURIComponent(w),{headers:{'user-agent':'Mozilla/5.0'},signal:AbortSignal.timeout(20000)});const t=await r.text();const s=t.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g,'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');const m=s.match(/찾기 결과 \(총 (\d+) 개\)/);return m?+m[1]:null}catch(e){return 'err'}}
const out=[];
for(const i of items){const forms=[i.answer,...i.also.filter(a=>/[가-힣]/.test(a)).slice(0,3)];const w={},d={};
 for(const f of forms){w[f]=await wiki(f);d[f]=await dict(f)}
 out.push({...i,wiki:w,dict:d});console.log(i.key,i.spelling,i.answer,'| wiki',JSON.stringify(Object.fromEntries(Object.entries(w).map(([k,v])=>[k,v.exists?(v.redirectedFrom?'→'+v.title:'ok'):'-']))),'| dict',JSON.stringify(d))}
fs.writeFileSync('data/pipeline/audit/v129-raw/spell.json',JSON.stringify(out,null,1));
