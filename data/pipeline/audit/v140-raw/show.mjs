import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const inp=R('web-desk/tone/보낼것/새카드-고침-24.json').items;
const out=new Map(R('web-desk/tone/받은것/새카드-고침-24.json').cards.map(c=>[c.key,c]));
const [a,b]=process.argv.slice(2).map(Number);
const mat=process.argv[4]==='m';
inp.slice(a,b).forEach((it,i)=>{const g=out.get(it.key),c=it.card;
 console.log(`\n##### [${a+i}] ${it.key} ${c.answer} | also ${JSON.stringify(c.also)} → ${JSON.stringify(g.also)} | status ${g.status} | changed ${JSON.stringify(g.changed)} | ${it.again?'AGAIN ':''}${it.hintOnly?'HINTONLY ':''}blind=${it.blind??''}`);
 for(const f of it.fixes||[])console.log(` FIX[${f.kind}/${f.field}] span="${f.span}"\n   why: ${f.why}\n   right: ${f.right}`);
 for(const f of ['question','hint','explanation']){ if(c[f]===g[f])console.log(` ${f} (same): ${g[f]}`); else console.log(` ${f} BEFORE: ${c[f]}\n ${f} AFTER : ${g[f]}`)}
 console.log(' note:',g.note, g.status==='need'?' NEED':'');
 if(mat){const m=it.material;console.log(' MAT core:',m.core?.text,'| q:',m.core?.quote);(m.story||[]).forEach((s,j)=>console.log(` MAT story${j+1}:`,s.text,'| q:',s.quote));if(m.hintIdea)console.log(' MAT hintIdea:',JSON.stringify(m.hintIdea).slice(0,400));if(m.care)console.log(' MAT care:',JSON.stringify(m.care).slice(0,300))}
});
