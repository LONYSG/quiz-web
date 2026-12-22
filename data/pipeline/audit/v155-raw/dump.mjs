import {inp,out} from './lib.mjs';
const [a,b]=[+process.argv[2],+process.argv[3]];
inp.slice(a,b).forEach((it,i)=>{const k=it.key,o=it.card,g=out.get(k),m=it.material;
 console.log(`\n#${a+i} ${k} 〈${g.answer}〉 also=${JSON.stringify(g.also)} (구 ${JSON.stringify(o.also)}) ${g.status} changed=${(g.changed||[]).join(',')} blind=${it.blind}`);
 for(const f of it.fixes)console.log(` FIX[${f.kind}/${f.field}] span="${f.span}"\n   why=${f.why}\n   RIGHT=${f.right}`);
 for(const f of ['question','hint','explanation']){ if(o[f]!==g[f])console.log(` ${f} 구: ${o[f]}\n ${f} 신: ${g[f]}`); else console.log(` ${f} =: ${g[f]}`)}
 console.log(` gpt: ${g.note||''}`);
 console.log(` core: ${m.core.text} || ${m.core.quote}`);
 (m.story||[]).forEach((s,j)=>console.log(` s${j+1}: ${s.text} || ${s.quote}`));
 if(m.hintIdea)console.log(` hi: ${m.hintIdea.text} || ${m.hintIdea.quote}`);
 if(m.care)console.log(` care: ${m.care}`);
});
