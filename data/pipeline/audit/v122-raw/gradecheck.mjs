import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const sent=new Map(R('C:/work/quiz-web/web-desk/tone/보낼것/영상카드-01.json').items.map(x=>[x.key,x]));
let within=0,same=0,wSame=0,tot=0,wTot=0; const rows=[]; const grade=new Map();
for(const g of ['g1','g2']){const m=R(g+'.meta.json');const o=new Map(R(g+'.out.json').map(r=>[r.key,r]));
 if(o.size!==m.order.length)console.log('COUNT',g,o.size,m.order.length);
 for(const k of m.order) if(!o.has(k)) console.log('MISSING',k);
 for(const a of m.anchors){const r=o.get(a.key); if(a.kind==='grade'){tot++; if(Math.abs(r.grade-a.gold)<=1)within++; if(r.grade===a.gold)same++; rows.push(['g',a.key,a.gold,r.grade]);} else {wTot++; if(r.worth===a.gold)wSame++; rows.push(['w',a.key,a.gold,r.worth]);}}
 for(const c of m.cards) grade.set(c.card,o.get(c.key));}
console.log('grade ±1',within+'/'+tot,'same',same+'/'+tot,'worth same',wSame+'/'+wTot); console.log(rows.map(r=>r.join(':')).join(' '));
console.log('key | old(grade/worth) -> new');
for(const [k,g] of grade){const s=sent.get(k);console.log(k,s.answer,'|',s.grade,'/',s.worth,'->',g.grade,'/',g.worth,g.kind,'|',g.gradeWhy.slice(0,70),'|',g.worthWhy);}
fs.writeFileSync('grade-map.json',JSON.stringify([...grade]));
