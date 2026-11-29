import fs from 'node:fs'; import pg from 'pg';
const db=new pg.Client({connectionString:'postgresql://quiz:quizlocal@localhost:5434/quizweb'}); await db.connect();
const cats=(await db.query('select id,name_ko,parent_id from categories')).rows; const by=new Map(cats.map(c=>[c.id,c]));
const path=(c)=>{const o=[];while(c){o.unshift(c.name_ko);c=c.parent_id?by.get(c.parent_id):null}return o.join(' > ')};
const all=cats.map(c=>({id:c.id,p:path(c)}));
const mat=JSON.parse(fs.readFileSync('C:/work/quiz-web/web-desk/tone/보낼것/새재료-142.json','utf8').replace(/^\uFEFF/,'')).items;
for(const m of mat){const p=[m.major,m.mid,m.sub].join(' > '); const hit=all.find(a=>a.p===p); const mid=all.find(a=>a.p===[m.major,m.mid].join(' > '));
 console.log(m.answer.padEnd(8),p,hit?'✓ leaf':(mid?'✗ leaf(중분류 있음) → siblings: '+all.filter(a=>a.p.startsWith([m.major,m.mid].join(' > ')+' > ')).map(a=>a.p.split(' > ')[2]).join('/'):'✗ 중분류 없음'));}
await db.end();
