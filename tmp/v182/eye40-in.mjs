import fs from 'node:fs';
const d='data/pipeline/audit/recheck/batch-017/',J=f=>JSON.parse(fs.readFileSync(d+f,'utf8'));
const B=new Map(JSON.parse(fs.readFileSync('data/pipeline/audit/recheck/base-1225.json','utf8')).cards.map(c=>[c.id,c]));
const K=JSON.parse(fs.readFileSync('data/pipeline/audit/recheck/r4/batch-017-key.json','utf8')),skip=new Set([...K.gold,...K.seeded.map(x=>x[0]??x)]);
const C=J('closed.json').cards,M=J('merged.json').cards;
const ev=new Map();for(const dir of ['out'])for(const f of fs.readdirSync(d+dir).filter(x=>/^(also|counter|j-)/.test(x)))for(const c of J(dir+'/'+f).cards??[])for(const i of [c.items,c.also].flatMap(x=>Array.isArray(x)?x:[]))if(i.quote&&i.t)ev.set(c.id+'|'+i.t,i.quote);
const all=[];for(const c of C){if(c.state==='rest'||skip.has(c.id))continue;const b=B.get(c.id);for(const t of c.values?.addAlso??[])all.push({id:c.id,question:b.q,answer:b.a,word:t,quote:ev.get(c.id+'|'+t)??null})}
let s=17182;const r=()=>(s=(s*48271)%2147483647)/2147483647;const a=[...all];for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
fs.writeFileSync('tmp/v182/eye40-in.json',JSON.stringify({items:a.slice(0,40)},null,1));
const clean=new Set(M.filter(m=>!m.rest&&(m.fields.name??'none')==='none').map(m=>m.id));
const forms=[...clean].map(id=>B.get(id)).filter(b=>b&&!skip.has(b.id)&&(/\s/.test(b.a)||/다$/.test(b.a))).map(b=>({id:b.id,answer:b.a,question:b.q}));
fs.writeFileSync('tmp/v182/form-in.json',JSON.stringify({cards:forms},null,1));console.log('더한 답',all.length,'quote 있음',all.filter(x=>x.quote).length,'꼴 훑기',forms.length);
