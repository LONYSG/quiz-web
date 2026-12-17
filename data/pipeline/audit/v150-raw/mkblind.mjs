import {PARTS} from "./cfg.mjs";
import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const ROOT='C:/work/quiz-web/';const D=ROOT+'data/pipeline/audit/v150-raw/';
const all=[];
for(const P of ['A','B','C'])for(const n of PARTS[P])for(const x of R(ROOT+`web-desk/tone/받은것/새카드-${n}.json`).cards)if(x.status==='ready')all.push({P,n,x});
const NB=Math.ceil(all.length/46);const per=Math.ceil(all.length/NB);
const metas=[];
for(let i=0;i<NB;i++){const list=all.slice(i*per,(i+1)*per);const name='bl'+(i+1);
 const meta=list.map((o,k)=>[`${name}-${String(k+1).padStart(2,'0')}`,o.x.key]);
 fs.writeFileSync(D+name+'.meta.json',JSON.stringify(meta));
 fs.writeFileSync(D+name+'.A.txt',list.map((o,k)=>`${meta[k][0]}\t${o.x.question.replace(/\s+/g,' ')}`).join('\n')+'\n');
 fs.writeFileSync(D+name+'.B.txt',list.map((o,k)=>`${meta[k][0]}\t${o.x.question.replace(/\s+/g,' ')}\t힌트: ${o.x.hint.replace(/\s+/g,' ')}`).join('\n')+'\n');
 console.log(name,list.length,list[0].P+list[0].n,list.at(-1).P+list.at(-1).n)}
