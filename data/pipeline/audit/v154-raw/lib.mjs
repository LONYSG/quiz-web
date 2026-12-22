import fs from 'node:fs';
export const ROOT='C:/work/quiz-web/';
export const D=ROOT+'data/pipeline/audit/v154-raw/';
export const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));
export const CH=Array.from({length:25},(_,i)=>575+i);
export function load(){const all=[],need=[];for(const n of CH){const c=R(ROOT+`web-desk/tone/받은것/새카드-${n}.json`);const m=R(ROOT+`web-desk/tone/보낼것/새재료-${n}.json`);const mm=new Map(m.items.map(i=>[i.key,i]));if(!c.done)throw new Error('not done '+n);for(const x of c.cards){const o={n,x,it:mm.get(x.key),target:m.grade};(x.status==='ready'?all:need).push(o)}}return{all,need}}
