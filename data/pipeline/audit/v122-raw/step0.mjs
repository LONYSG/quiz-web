import fs from 'node:fs'; import pg from 'pg';
try { process.loadEnvFile?.('.env'); } catch {}
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const inp=R('web-desk/tone/보낼것/영상카드-01.json').items;
const out={db:[],hae:[],qv:[],card:{}};
const c=new pg.Client({connectionString:process.env.DATABASE_URL}); await c.connect();
const ids=inp.filter(x=>x.cardId).map(x=>x.cardId);
const rows=(await c.query('select id::int,is_active,question_text,general_hint,explanation,display_answer,difficulty_score,worth from questions where id=any($1)',[ids])).rows;
const m=new Map(rows.map(r=>[r.id,r]));
for(const x of inp.filter(x=>x.cardId)){const r=m.get(x.cardId);
 if(!r){out.db.push({key:x.key,gone:true});continue}
 const d=[]; if(r.question_text!==x.card.question)d.push('q'); if(r.general_hint!==x.card.hint)d.push('hint'); if(r.explanation!==x.card.explanation)d.push('exp');
 if(d.length||!r.is_active)out.db.push({key:x.key,id:x.cardId,diff:d,active:r.is_active,now:{q:r.question_text,hint:r.general_hint,exp:r.explanation}});
 out.card[x.key]={id:x.cardId,q:r.question_text,hint:r.general_hint,exp:r.explanation,ans:r.display_answer,grade:r.difficulty_score,worth:r.worth,active:r.is_active};}
await c.end();
const HAE='web-desk/vscript/받은것/해설/'; const files=fs.readdirSync(HAE);
for(const x of inp){const [n]=x.key.split('-').map(Number); if(n>=7){const f=files.find(f=>f.startsWith(x.key+'-')); const j=R(HAE+f);
 const d=[]; if(j.question!==x.video.question)d.push('q'); if(j.hint!==x.video.hint)d.push('hint'); if(j['글']!==x.video.explanation)d.push('exp');
 if(d.length)out.hae.push({key:x.key,file:f,diff:d,now:{q:j.question,hint:j.hint,exp:j['글']}});}}
const QV='C:/work/quiz-video/data/questions-8.json'; const q8=R(QV);
console.log(Object.keys(q8), q8.questions.length);
for(const x of inp){ if(!x.key.startsWith('6-'))continue; const i=+x.key.split('-')[1]-1; const v=q8.questions[i];
 out.qv.push({key:x.key,ans:v.answer,keys:Object.keys(v),dq:v.question===x.video.question,dh:v.hint===x.video.hint,de:v.explanation===x.video.explanation,diff:v.difficulty,say:v.say}); }
fs.writeFileSync('data/pipeline/audit/v122-raw/step0.json',JSON.stringify(out,null,1));
console.log('db diffs',out.db.map(d=>d.key+':'+(d.gone?'GONE':d.diff.join('/')+(d.active?'':' INACTIVE'))).join(', '));
console.log('hae diffs',out.hae.map(d=>d.key+':'+d.diff.join('/')).join(', '));
console.log('qv',JSON.stringify(out.qv.map(v=>[v.key,v.dq,v.dh,v.de,v.diff])));
