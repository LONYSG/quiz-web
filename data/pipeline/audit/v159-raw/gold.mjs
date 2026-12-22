import pg from 'pg'; import fs from 'node:fs';
const D='data/pipeline/audit/v159-raw/';
const used=new Set();
for(const d of fs.readdirSync('data/pipeline/audit')){if(!/^v1\d\d-raw$/.test(d))continue;try{const g=JSON.parse(fs.readFileSync(`data/pipeline/audit/${d}/gold.json`,'utf8'));for(const x of g)used.add(String(x.id))}catch{}}
const c=new pg.Client({connectionString:'postgresql://quiz:quizlocal@localhost:5434/quizweb_dev'});await c.connect();
await c.query('set default_transaction_read_only=on');
const r=await c.query(`select q.id,q.question_text,q.display_answer,q.general_hint,q.explanation,q.difficulty_score,q.worth from questions q where q.is_active and q.id<=10119 and q.explanation is not null and q.general_hint is not null and q.difficulty_why is not null and length(q.question_text) between 30 and 120 and score_version='v117' order by q.id`);
console.log('pool',r.rows.length,'used',used.size);
const out=[];for(const g of [1,2,3,4,5]){const p=r.rows.filter(x=>x.difficulty_score===g&&!used.has(String(x.id))&&x.explanation.length>25&&x.general_hint.length>5);const step=Math.floor(p.length/3);for(const k of [1,2]){const x=p[k*step+7];out.push({grade:g,id:x.id,q:x.question_text,a:x.display_answer,hint:x.general_hint,exp:x.explanation})}}
fs.writeFileSync(D+'gold.json',JSON.stringify(out,null,1));for(const x of out)console.log(x.grade,x.id,x.q.slice(0,45),'|',x.a);
await c.end();
