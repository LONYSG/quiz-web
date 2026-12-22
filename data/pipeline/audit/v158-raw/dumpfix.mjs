import {R,D,load} from './lib.mjs';
const {all}=load();const J=new Map();for(let i=1;i<=8;i++)for(const j of R(D+`k${i}.out.json`))J.set(j.key,j);
console.log('missing',all.filter(o=>!J.has(o.x.key)).map(o=>o.x.key));
const kinds={};for(const j of J.values())for(const f of j.fixes||[])kinds[f.kind]=(kinds[f.kind]||0)+1;console.log(kinds);
const hc={};for(const j of J.values())hc[j.hintClass]=(hc[j.hintClass]||0)+1;console.log(hc);
console.log('name',[...J.values()].filter(j=>j.nameAnswer).length,[...J.values()].filter(j=>j.nameAnswer&&!j.nameKnown).map(j=>j.key).join());
for(const {x,n} of all){const j=J.get(x.key);if(j.verdict==='ok'&&!(j.fixes||[]).length)continue;console.log(`\n## ${x.key} ${n} ${x.answer} [${j.verdict} ${j.hintClass}]\nQ ${x.question}\nH ${x.hint}`+(j.fixes.some(f=>f.field==='explanation')?`\nE ${x.explanation}`:''));for(const f of j.fixes)console.log(` - ${f.field}·${f.kind}: "${f.span}" → ${f.why} ⇒ ${f.right}`)}
