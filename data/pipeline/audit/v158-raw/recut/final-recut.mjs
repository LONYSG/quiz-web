import fs from 'node:fs';
const R=(f)=>JSON.parse(fs.readFileSync(f,'utf8'));
const m=R('tmp/v158/recut-meta.json');const items=R('data/pipeline/audit/v157-rest.json').items;const by=new Map(items.map(i=>[i.id,i]));
const cards=new Map(fs.readFileSync('tmp/v158/cards.jsonl','utf8').trim().split('\n').map(l=>JSON.parse(l)).map(c=>[c.id,c]));
const play=new Map(fs.readFileSync('data/pipeline/audit/v157-raw/play.txt','utf8').trim().split('\n').map(l=>l.split('|')).filter(p=>/^\d+$/.test(p[0])).map(([i,n,c])=>[+i,{n:+n,c:+c}]));
const ex=new Map(R('tmp/v158/explain-out.json').map(e=>[e.id,e]));
const verd=new Map();const com=new Map();
for(const b of m.batches)for(const x of R(`tmp/v158/out/r-${b.no}.json`)){if(m.common.includes(x.id))(com.get(x.id)||com.set(x.id,[]).get(x.id)).push({...x,judge:b.no});else verd.set(x.id,{...x,judge:b.no})}
for(const [id,v] of com){const n={};for(const x of v)n[x.recut]=(n[x.recut]||0)+1;const top=Object.entries(n).sort((a,b)=>b[1]-a[1])[0][0];verd.set(id,{...v.find(x=>x.recut===top),id,judge:'common',votes:n})}
const ids=[...new Set([...m.cut,...m.low])].sort((a,b)=>a-b);
const out=ids.map(id=>{const c=cards.get(id),a=by.get(id),v=verd.get(id),e=ex.get(id),p=play.get(id);
 return{id,cat:c.cat,grade:c.grade,answer:c.answer,v157:a.rest,v157Kind:a.restKind,v157Why:a.restWhy,recut:v.recut,why:v.why,judge:v.judge,...(v.votes?{votes:v.votes}:{}),
 rest:a.rest==='cut'&&v.recut==='cut',...(e?{significance:e.significance,sigUrl:e.url,sigQuote:e.quote,needMaterial:e.needMaterial,explained:e.explained,field:e.field}:{}),...(p?{play:`${p.c}/${p.n}`}:{})}});
const perJudge=m.batches.map(b=>{const l=out.filter(o=>o.judge===b.no&&o.v157==='cut');return{judge:b.no,v157cut:l.length,again:l.filter(o=>o.rest).length}});
const count=(f)=>out.filter(f).length;
const summary={read:out.length,v157cut:count(o=>o.v157==='cut'),bothCut:count(o=>o.rest),cutToKeep:count(o=>o.v157==='cut'&&o.recut==='keep'),cutToExplain:count(o=>o.v157==='cut'&&o.recut==='explain'),
 lowKeep:count(o=>o.v157==='keep'),newCutLow:count(o=>o.v157==='keep'&&o.recut==='cut'),explain:count(o=>o.recut==='explain'),common:{ids:m.common,unanimous:18},perJudge,batchTable:m.table,
 bothCutPlayedCorrect:count(o=>o.rest&&o.play&&!o.play.startsWith('0/'))};
fs.writeFileSync('data/pipeline/audit/v158-recut.json',JSON.stringify({done:true,round:'V158',note:'rest=true 만 쉬게 할 것(V157 cut 이고 이번에도 cut). newCut(낮은 묶음의 keep→cut)은 쉬게 할 것에 넣지 않음',summary,items:out},null,1));
console.log(JSON.stringify({...summary,batchTable:undefined,common:undefined}));
const maj=(o)=>o.cat.split(' > ')[0];const t={};
for(const o of out.filter(o=>o.rest)){(t[maj(o)]??=[0,0,0,0,0])[o.grade-1]++}
console.log('--major x grade');for(const[k,v]of Object.entries(t))console.log(k,v.join(' '),'=',v.reduce((a,b)=>a+b));
const pick=(l,n)=>Array.from({length:Math.min(n,l.length)},(_,i)=>l[Math.floor((i+.5)*l.length/Math.min(n,l.length))]);
console.log('--both40');for(const o of pick(out.filter(o=>o.rest),40))console.log(`${o.id} [${o.grade}] ${o.answer} — ${o.why}`);
console.log('--back20');for(const o of pick(out.filter(o=>o.v157==='cut'&&o.recut==='keep'),20))console.log(`${o.id} [${o.grade}] ${o.answer} — 전: ${o.v157Why} / 이번: ${o.why}`);
console.log('--new');for(const o of out.filter(o=>o.v157==='keep'&&o.recut==='cut'))console.log(`${o.id} [${o.grade}] ${o.answer} — ${o.why}`);
console.log('--explain');for(const o of out.filter(o=>o.recut==='explain'))console.log(`${o.id} ${o.answer} (V157 ${o.v157}) — ${o.significance} [${o.field}${o.needMaterial?' 재료필요':''}]`);
