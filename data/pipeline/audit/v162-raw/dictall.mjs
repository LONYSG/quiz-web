import fs from 'node:fs';
import {load,D} from './lib.mjs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const words=new Map();
for(const {x,it} of load().all){ if(it.spelling==='dict')words.set(x.answer,{key:x.key,kind:'dict'}); for(const w of (it.dictAlso||[]))words.set(w,{key:x.key,kind:'also',main:x.answer,inCard:(x.also||[]).includes(w)}) }
const out={};
for(const [w,meta] of words){const q=w.replace(/\s+/g,'');
 try{const r=await fetch('https://stdict.korean.go.kr/search/searchResult.do?searchKeyword='+encodeURIComponent(q),{headers:{'user-agent':'Mozilla/5.0'},signal:AbortSignal.timeout(25000)});
 const t=await r.text();const s=t.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g,'').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ');
 const n=(s.match(/찾기 결과 \(총 (\d+) 개\)/)||[])[1];const i=s.indexOf('단어장에 추가할 단어를 선택하세요');const j=s.indexOf('처음 쪽',i);
 out[w]={...meta,n:+n||0,text:i<0?'':s.slice(i+30,j>0?j:i+1500).slice(0,900)};}catch(e){out[w]={...meta,err:e.message}}
 await sleep(1500);fs.writeFileSync(D+'dictall.json',JSON.stringify(out,null,1))}
console.log('done',words.size);
