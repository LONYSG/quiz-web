import fs from 'node:fs'; import pg from 'pg';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const AUD='C:/work/quiz-web/data/pipeline/audit';
const ch=Array.from({length:26},(_,i)=>210+i);const sent=[];const gotm=new Map();const matm=new Map();for(const n of ch){const c=R('C:/work/quiz-web/web-desk/tone/받은것/새카드-'+n+'.json');const m=R('C:/work/quiz-web/web-desk/tone/보낼것/새재료-'+n+'.json');for(const it of m.items)matm.set(it.key,it);for(const x of c.cards)if(x.status==='ready'){sent.push({key:x.key,answer:x.answer,also:x.also,cardId:null});gotm.set(x.key,x)}}
const db=new pg.Client({connectionString:'postgresql://quiz:quizlocal@localhost:5434/quizweb'}); await db.connect();
const cats=new Map((await db.query('select id,name_ko,parent_id from categories')).rows.map(r=>[r.id,r]));
const catPath=(id)=>{const o=[];let c=cats.get(id);while(c){o.unshift(c.name_ko);c=c.parent_id?cats.get(c.parent_id):null}return o.join(' > ')};
async function loadCards(where,params=[]){const qs=(await db.query(`select id,question_text,display_answer,general_hint,explanation,category_id from questions where ${where}`,params)).rows;
 const ids=qs.map(q=>q.id);const an=(await db.query('select question_id,answer_text,is_primary from question_answers where question_id = any($1) order by is_primary desc, id',[ids])).rows;
 const by=new Map();for(const a of an){if(!by.has(a.question_id))by.set(a.question_id,[]);by.get(a.question_id).push(a)}
 return qs.map(q=>{const list=by.get(q.id)??[];const prim=list.find(a=>a.is_primary)?.answer_text??q.display_answer;const variants=[...new Set(list.map(a=>a.answer_text).filter(t=>t!==prim&&t!==q.display_answer))];return{id:q.id,cat:catPath(q.category_id),q:q.question_text,a:q.display_answer,variants,hint:q.general_hint,exp:q.explanation}})}
const ins=fs.readFileSync(AUD+'/v028-raw/INSTRUCTIONS.md','utf8');
const gold28=[];for(const l of ins.split('## 금 표본 예 20')[1].split('## 읽기 기준')[0].split('\n').filter(l=>l.startsWith('- v2 **'))){const m=l.match(/^- v2 \*\*(\d)\*\* \(지금 (\d)\) — (.+) → 정답 (.+)$/);if(!m)throw new Error('gold');gold28.push({grade:+m[1],q:m[3],a:m[4]})}
const FG=JSON.parse(fs.readFileSync(AUD+'/v127-raw/fillgold.json','utf8'));
for(const g of gold28){const hit=(await loadCards('question_text = $1 limit 1',[g.q]))[0];g.cat=hit?.cat??'(분야 미상)';g.exp=hit?.exp??null;g.hint=hit?.hint??null;g.variants=hit?.variants??[];const f=Object.entries(FG).find(([k])=>g.q.startsWith(k));if(f&&!hit){g.cat=f[1].cat;g.hint=f[1].hint;g.exp=f[1].exp}}
const an=fs.readFileSync(AUD+'/v029-raw/anchors60.md','utf8');const rows=[];
for(const l of an.split('\n')){const c=l.split('|').map(s=>s.trim());if(c.length<11||!/^\d+$/.test(c[1]))continue;rows.push({n:+c[1],id:+c[2],v2:+c[3],ans:c[4],kind:c[7],ex:c[8]==='✓',chan:+c[10]})}
const full=R(AUD+'/v029-raw/targets.json').items;
const pool=[];for(const r of rows){if(r.ex)continue;const hit=(await loadCards('id = $1',[r.id]))[0];const f=full[String(r.id)];pool.push({...r,cat:hit?.cat??'(분야 미상)',q:f.question,a:f.answer,variants:f.variants??[],hint:f.hint,exp:f.explanation})}
// 카드 분야(기존) 읽기
await db.end();
const block=(key,c)=>[`### ${key}`,`분야: ${c.cat}`,`질문: ${c.q}`,`정답: ${c.a}${c.variants?.length?'  (변형: '+c.variants.join(' / ')+')':''}`,`해설: ${c.exp??'(없음)'}`,`힌트: ${c.hint??'(없음)'}`,''].join('\n');
const cardOf=(x)=>{const g=gotm.get(x.key);const m=matm.get(x.key);return {cat:[m.major,m.mid,m.sub].join(' > '),q:g.question,a:x.answer,variants:x.also??[],hint:g.hint,exp:g.explanation}};
// 금 표본: 등급 1~5 각 2장(= 10) 두 묶음에 5씩 · 알가치 앵커 5씩
const byG=[1,2,3,4,5].map(g=>gold28.filter(x=>x.grade===g)); const gA=[],gB=[]; byG.forEach(arr=>{gA.push(arr[0]);gB.push(arr[1]??arr[0])});
console.log('gold per grade',byG.map(a=>a.length).join('/'));
const per=Math.ceil(sent.length/4); const chunks=[0,1,2,3].map(i=>sent.slice(i*per,(i+1)*per)); const metas=[];
chunks.forEach((ks,i)=>{const name='g'+(i+1); const G=i%2?gB:gA; const A=[0,1,2,3,4].map(k=>pool[(i*5+k)%pool.length]);
 const items=ks.map((x,n)=>({key:`${name}-${String(n+1).padStart(3,'0')}`,x}));
 const anchors=[...G.map((g,k)=>({key:`${name}-g${k+1}`,kind:'grade',gold:g.grade,card:g})),...A.map((a,k)=>({key:`${name}-a${k+1}`,kind:'worth',gold:a.chan,card:a}))];
 const merged=items.map(it=>({key:it.key,c:cardOf(it.x)})); anchors.forEach((a,k)=>merged.splice(Math.min(merged.length,(k*3+i*2+2)%(merged.length+1)),0,{key:a.key,c:a.card}));
 fs.writeFileSync(name+'.txt',`## V127 ${name} (${merged.length}건)\n\n`+merged.map(m=>block(m.key,m.c)).join('\n'));
 fs.writeFileSync(name+'.meta.json',JSON.stringify({chunk:name,order:merged.map(m=>m.key),cards:items.map(it=>({key:it.key,card:it.x.key})),anchors:anchors.map(a=>({key:a.key,kind:a.kind,gold:a.gold}))}));
 fs.writeFileSync(name+'.blind.txt',items.map(it=>`${it.key}\t${cardOf(it.x).q.replace(/\s+/g,' ')}`).join('\n')+'\n'); metas.push([name,merged.length]);});
console.log(JSON.stringify(metas));
