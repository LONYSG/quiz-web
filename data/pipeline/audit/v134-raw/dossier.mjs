import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const inp=R('web-desk/tone/보낼것/새카드-고침-21.json').items;
const out=new Map(R('web-desk/tone/받은것/새카드-고침-21.json').cards.map(c=>[c.key,c]));
const pages={};for(const f of ['data/pipeline/audit/v132-raw/pages.json','data/pipeline/audit/v131-raw/pages.json','data/pipeline/audit/v130-raw/pages.json','data/pipeline/audit/v130-raw19/pages.json','data/pipeline/audit/v133-raw/pages.json','data/pipeline/audit/v134-raw/pages.json']){try{Object.assign(pages,R(f))}catch{}}
const dec=(s)=>String(s).replace(/&(l|r)(s|d)quo;/g,"").replace(/&#(d+);/g,(_,d)=>String.fromCodePoint(+d)).replace(/&amp;/g,"&").replace(/&quot;/g,"\"").replace(/&nbsp;/g," ").replace(/&hellip;/g,"…").replace(/&middot;/g,"·");
const norm=(s)=>dec(s).normalize('NFKC').replace(/<[^>]+>/g,' ').replace(/[‘’“”"'`]/g,'').replace(/\[\d+\]/g,'').replace(/[^\p{L}\p{N}]+/gu,'').toLowerCase();
const FIELDS=['answer','also','sub','grade','plan','question','hint','explanation','used','status'];
let txt='';const mach=[];
for(const it of inp){const k=it.key,b=it.card,a=out.get(k);
 txt+=`\n=================== ${k} chunk${it.chunk} ${it.again?'[again]':''}${it.hintOnly?'[hintOnly]':''}${it.held?'[held]':''}\n정답: ${b.answer} | also: ${(b.also||[]).join(' / ')}  grade ${b.grade} sub ${b.sub}\n`;
 for(const f of it.fixes)txt+=`FIX[${f.kind}/${f.field}] span: ${f.span}\n   why: ${f.why}\n   right: ${f.right}\n`;
 if(it.blind)txt+=`blind(전): ${it.blind}\n`;
 if(!a){txt+='!! 결과 없음\n';mach.push(k+' 결과 없음');continue}
 txt+=`status: ${a.status} changed: ${JSON.stringify(a.changed)} note: ${a.note}\n`;
 for(const f of ['question','hint','explanation']){
  if(b[f]!==a[f]){txt+=`  [${f}] 전: ${b[f]}\n  [${f}] 후: ${a[f]}\n`}else txt+=`  [${f}] (그대로) ${a[f]}\n`}
 if(JSON.stringify(b.also)!==JSON.stringify(a.also)||b.answer!==a.answer)txt+=`  [answer/also 바뀜] 후: ${a.answer} | ${(a.also||[]).join(' / ')}\n`;
 // unchanged check
 const ch=new Set(a.changed||[]);
 for(const f of FIELDS){if(f==='status')continue;if(JSON.stringify(b[f])!==JSON.stringify(a[f])&&!ch.has(f))mach.push(`${k} ${f} 바뀌었는데 changed 에 없음`)}
 for(const f of ch){if(JSON.stringify(b[f])===JSON.stringify(a[f]))mach.push(`${k} ${f} changed 에 있는데 그대로`)}
 // leak: answer/also fragments in question & hint
 const forms=[a.answer,...(a.also||[])].filter(x=>/[가-힣]/.test(x));
 for(const f of ['question','hint']){const t=a[f];for(const fm of forms){const s=fm.replace(/[^\p{L}\p{N}]/gu,'');
   for(let i=0;i+2<=s.length;i++){const frag=s.slice(i,i+2);if(t.replace(/[^\p{L}\p{N}]/gu,'').includes(frag)){mach.push(`${k} ${f} 2글자조각 '${frag}' ← ${fm}`);break}}}}
 // quote presence
 const m=it.material;const ls=[['core',m.core],...(m.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',m.hintIdea]];
 for(const [p,s] of ls){if(!s)continue;const pg=pages[s.url];if(!pg?.text){mach.push(`${k} ${p} 페이지 캐시 없음 ${s.url}`);continue}
  if(!norm(pg.text).includes(norm(s.quote||'')))mach.push(`${k} ${p} quote 불일치/없음 ${s.url}`)}
}
fs.writeFileSync('tmp/v134/dossier.txt',txt);fs.writeFileSync('tmp/v134/mach.txt',mach.join('\n'));
console.log(mach.join('\n'));console.log(txt.length)
