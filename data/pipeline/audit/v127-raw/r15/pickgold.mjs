import fs from 'node:fs';
const by=JSON.parse(fs.readFileSync('data/pipeline/audit/v127-raw/r15/gold-pool.json','utf8'));
const out=[];
for(const g of [1,2,3,4,5]){const pool=by[g].filter(x=>x.score_version==='v117'&&x.explanation.length>25&&x.general_hint.length>5);
 // 결정적으로 고르기: id 순서 기준 간격
 pool.sort((a,b)=>a.id-b.id);const step=Math.floor(pool.length/3);
 for(const k of [1,2]){const x=pool[k*step];out.push({grade:g,id:x.id,q:x.question_text,a:x.display_answer,hint:x.general_hint,exp:x.explanation})}}
fs.writeFileSync('data/pipeline/audit/v127-raw/r15/gold.json',JSON.stringify(out,null,1));
for(const x of out)console.log(x.grade,x.id,x.q.slice(0,50),'|',x.a);
