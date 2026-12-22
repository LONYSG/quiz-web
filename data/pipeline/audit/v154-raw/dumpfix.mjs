import {R,D,load} from './lib.mjs';
const {all}=load();const by=new Map(all.map(o=>[o.x.key,o]));const c=new Map();
for(let i=1;i<=8;i++)for(const j of R(D+`k${i}.out.json`))c.set(j.key,j);
console.log('judged',c.size,'fix',[...c.values()].filter(j=>j.verdict!=='ok').length);
for(const {x} of all){const j=c.get(x.key);if(!j){console.log('MISSING',x.key);continue}if(j.verdict==='ok'&&!(j.fixes||[]).length)continue;
console.log(`## ${x.key} ${x.answer} [${j.verdict}]\nQ ${x.question}\nH ${x.hint}\nE ${x.explanation}`);for(const f of j.fixes||[])console.log(` - ${f.field}/${f.kind} «${f.span}» ${f.why} => ${f.right}`)}
console.log('--unsure');for(const [k,j] of c)for(const u of j.unsureLines||[])console.log(k,u.line,u.relies);
console.log('--hintGate',[...c.values()].filter(j=>(j.hintGate||[]).length).map(j=>j.key+':'+j.hintGate.join(',')).join(' '));
console.log('--person');for(const [k,j] of c)for(const p of j.personNames||[])console.log(k,p.name,p.field,p.glossed,p.wellKnown);
