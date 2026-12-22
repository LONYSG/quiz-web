import fs from 'node:fs';
import {R,D,ROOT,CH} from './lib.mjs';
const A=R(ROOT+'data/pipeline/audit/v159-newcards.json').cards,F=R(ROOT+'data/pipeline/audit/v159-fix35.json').cards;
const N=A.filter(c=>!c.g170),G=A.filter(c=>c.g170);
const tal=(l,f)=>{const o={};for(const c of l){const k=f(c);o[k]=(o[k]||0)+1}return o};
const cl=(s,m)=>String(s||'').replace(/\s+/g,' ').replace(/\|/g,'/').slice(0,m);
console.log('new',N.length,tal(N,c=>c.verdict),'worth',tal(N,c=>c.worth),'worthok',tal(N.filter(c=>c.verdict==='ok'),c=>c.worth));
console.log('t2',tal(N.filter(c=>c.targetGrade==2),c=>c.grade),'t3',tal(N.filter(c=>c.targetGrade==3),c=>c.grade),'all',tal(N,c=>c.grade),'ok',tal(N.filter(c=>c.verdict==='ok'),c=>c.grade));
console.log('hint',tal(N,c=>c.hintClass),'name',N.filter(c=>c.nameAnswer).length,'def',N.filter(c=>c.defAsk).map(c=>c.key),'legend',N.filter(c=>c.legend).map(c=>c.key+' '+c.answer.main+' '+c.legendNote));
const sh={};for(const c of N)for(const s of new Set(c.fixes.map(f=>f.kind)))sh[s]=(sh[s]||0)+1;console.log(sh);
let t='| 파일 | 소분류 | 장 | 판정 등급 1·2·3·4 | 알가치 1·2·3 | 힌트 가·나·다·라 | fix |\n|---|---|---|---|---|---|---|\n';
for(const n of CH){const cs=N.filter(c=>c.chunk===String(n));t+=`| ${n} | ${[...new Set(cs.map(c=>c.sub))].join(' + ')} | ${cs.length} | ${[1,2,3,4].map(v=>cs.filter(c=>c.grade===v).length).join(' · ')} | ${[1,2,3].map(v=>cs.filter(c=>c.worth===v).length).join(' · ')} | ${['가','나','다','라'].map(v=>cs.filter(c=>c.hintClass===v).length).join(' · ')} | ${cs.filter(c=>c.verdict!=='ok').length} |\n`}
let u='| 키 | 정답 | 칸 · 꼴 | 어긋난 구절 → 까닭 |\n|---|---|---|---|\n';
for(const c of A.filter(c=>c.verdict!=='ok'))u+=`| ${c.key}${c.g170?' (G170)':''} | ${c.answer.main} | ${c.fixes.map(f=>f.field+'·'+f.kind).join(' + ')} | ${c.fixes.map(f=>`"${cl(f.span,40)}" → ${cl(f.why,100)}`).join(' ; ')} |\n`;
let v='| 키 | 정답 | 새 흠 · 안 고쳐진 것 | 고칠 방향 |\n|---|---|---|---|\n';
for(const c of F.filter(c=>c.verdict!=='ok'))v+=`| ${c.key} | ${c.answer.main} | ${[...c.newFlaws.map(f=>f.kind+': '+cl(f.why,90)),...c.pointed.filter(p=>p.fixed===false).map(p=>'안 고쳐짐 '+p.kind+': '+cl(p.note,60))].join(' ; ')} | ${cl(c.advice,110)} |\n`;
fs.writeFileSync(D+'tables.json',JSON.stringify({t,u,v}));
console.log('G170',G.map(c=>`${c.key} ${c.answer.main} ${c.verdict} g${c.grade} w${c.worth}`));
