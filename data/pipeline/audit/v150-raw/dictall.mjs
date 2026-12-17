import fs from 'node:fs';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const g=[481,483,484,485,529,530,531,532,533,534,535,536,537,538,539,540,541,542,543,544,545,546,547,548,549,550,551,552,553,554,555,556,558,557,559,560,561,562,563,564,565,566,567,568,569,570,571,572,573,574];
const words=new Map();
for(const c of g){const m=R(`../../../../web-desk/tone/보낼것/새재료-${c}.json`);const cd=new Map(R(`../../../../web-desk/tone/받은것/새카드-${c}.json`).cards.map(x=>[x.key,x]));for(const it of m.items){const card=cd.get(it.key);if(!card||card.status!=='ready')continue;
 if(it.spelling==='dict')words.set(it.answer,{key:it.key,kind:'dict'});
 for(const w of (it.dictAlso||[]))words.set(w,{key:it.key,kind:'also',main:it.answer})}}
const out={};
for(const [w,meta] of words){const q=w.replace(/\s+/g,'');
 try{const r=await fetch('https://stdict.korean.go.kr/search/searchResult.do?searchKeyword='+encodeURIComponent(q),{headers:{'user-agent':'Mozilla/5.0'},signal:AbortSignal.timeout(25000)});
 const t=await r.text();const s=t.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g,'').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ');
 const n=(s.match(/찾기 결과 \(총 (\d+) 개\)/)||[])[1];const i=s.indexOf('단어장에 추가할 단어를 선택하세요');const j=s.indexOf('처음 쪽',i);
 out[w]={...meta,n:+n||0,text:s.slice(i+30,j>0?j:i+1500).slice(0,1500)};}catch(e){out[w]={...meta,err:e.message}}
 await sleep(1500);fs.writeFileSync('dictall.json',JSON.stringify(out,null,1))}
fs.writeFileSync('dictall.done','1');console.log('done',words.size);
