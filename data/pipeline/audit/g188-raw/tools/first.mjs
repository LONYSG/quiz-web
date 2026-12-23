import { J, ctxOf, check } from '../../data/pipeline/audit/g188-raw/gate.mjs';
const rows=J('tmp/g188/live.json').rows,m=new Map(rows.map(r=>[r.id,r])),c=ctxOf(rows);
const F=J('data/pipeline/audit/g187-answer-form.json').cards.filter(x=>(x.v==='B'||x.id===10237)&&x.later.do!=='rest').map(x=>({id:x.id,to:x.later.to,do:x.later.do}));F.push({id:13464,to:'IOC',do:'promote'});
for(const x of F){const r=m.get(x.id);const S={q:r.q,h:r.hint,e:r.exp,a:x.to,also:[r.a,...r.also.filter(t=>t!==x.to)],g:r.grade};const e=check(r,S,c);console.log(`#${x.id} ${x.do} ${r.a} → ${x.to}${r.exp.includes(r.a)?' [해설에 옛 대표]':''}`,e.length?'\n   '+e.join('\n   '):' 깨끗')}
