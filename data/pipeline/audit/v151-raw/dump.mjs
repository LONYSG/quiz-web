import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const inp=R('../../../web-desk/tone/보낼것/새카드-고침-32.json').items;
const out=new Map(R('../../../web-desk/tone/받은것/새카드-고침-32.json').cards.map(c=>[c.key,c]));
const [a,b]=[+process.argv[2],+process.argv[3]];
const Q=(s,n=230)=>s&&s.length>n?s.slice(0,n)+'…':s;
inp.slice(a,b).forEach((it,i)=>{const k=it.key,o=it.card,g=out.get(k),m=it.material;
 console.log(`\n#${a+i} ${k} 〈${g.answer}〉 also=${JSON.stringify(g.also)} (구 also ${JSON.stringify(o.also)}) status=${g.status} changed=${(g.changed||[]).join(',')} blind=${it.blind}`);
 for(const f of it.fixes)console.log(` FIX[${f.kind}/${f.field}] span="${f.span}" why=${f.why} RIGHT=${f.right}`);
 for(const f of ['question','hint','explanation']){ if(o[f]!==g[f]){console.log(` ${f} 구: ${o[f]}\n ${f} 신: ${g[f]}`)} else console.log(` ${f} =: ${g[f]}`)}
 console.log(` gpt note: ${g.note||''}`);
 console.log(` MAT core: ${m.core.text} || ${Q(m.core.quote)}`);
 (m.story||[]).forEach((s,j)=>console.log(` MAT s${j+1}: ${s.text} || ${Q(s.quote)}`));
 if(m.hintIdea)console.log(` MAT hintIdea: ${m.hintIdea.text} || ${Q(m.hintIdea.quote)}`);
 if(m.care)console.log(` MAT care: ${m.care}`);
});
