import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const P={a:R('v150-newcards-a.json').cards,b:R('v150-newcards-b.json').cards,c:R('v150-newcards-c.json').cards};
const all=[...P.a,...P.b,...P.c];
function st(name,cs){const n=cs.length;const fx=cs.filter(c=>c.verdict==='fix');const kc={};for(const c of fx){const ks=new Set(c.fixes.map(f=>f.kind));for(const k of ks)kc[k]=(kc[k]||0)+1}
 const g={1:0,2:0,3:0,4:0,5:0};for(const c of cs)g[c.grade]++;const w={1:0,2:0,3:0};for(const c of cs)w[c.worth]++;
 const t5=cs.filter(c=>c.targetGrade===5),t4=cs.filter(c=>c.targetGrade===4);
 const bc={};for(const c of cs)bc[c.blindClass]=(bc[c.blindClass]||0)+1;const bh={};for(const c of cs)bh[c.blindClassWithHint]=(bh[c.blindClassWithHint]||0)+1;
 console.log(`## ${name} n=${n} ok=${n-fx.length} fix=${fx.length} (${(fx.length/n*100).toFixed(1)}%)`);console.log(' kinds(cards)',JSON.stringify(kc));
 console.log(' grade',JSON.stringify(g),' 목표5:',t5.length,'→≤3:',t5.filter(c=>c.grade<=3).length,' 목표4:',t4.length,'→≤2:',t4.filter(c=>c.grade<=2).length,'→5:',t4.filter(c=>c.grade===5).length);
 console.log(' worth',JSON.stringify(w),'(w1 '+(w[1]/n*100).toFixed(1)+'%) smallName',cs.filter(c=>c.smallName).length);
 console.log(' blindA',JSON.stringify(bc),' blindB',JSON.stringify(bh));
 console.log(' legend',cs.filter(c=>c.legend).length,' hintGate장',cs.filter(c=>c.hintGate&&c.hintGate.length).length,' translate',cs.filter(c=>c.fixes.some(f=>f.kind==='translate')).length,' wikiOnlyBone',cs.filter(c=>c.wikiOnlyBone).length,' person',cs.filter(c=>c.person).length,' adds',cs.filter(c=>c.adds.length).length,' drop',cs.filter(c=>c.drop.length).length,' swap',cs.filter(c=>c.swap).length);}
st('A',P.a);st('B',P.b);st('C',P.c);st('A+B(web)',[...P.a,...P.b]);st('ALL',all);
// 파일별
const byf={};for(const c of all){const k=c.chunk;(byf[k]??=[]).push(c)}
console.log('\n파일별 [목표→판정 1·2·3·4·5 · fix]');
for(const [k,cs] of Object.entries(byf)){const g=[0,0,0,0,0];for(const c of cs)g[c.grade-1]++;console.log(k,cs[0].sub,'t'+cs[0].targetGrade,cs.length,g.join('·'),'fix',cs.filter(c=>c.verdict==='fix').length)}
