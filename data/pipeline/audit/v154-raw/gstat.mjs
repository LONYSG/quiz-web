import {R,D,load} from './lib.mjs';
const {all}=load();const tally={};const bym={};const card=new Map();
for(let i=1;i<=6;i++){const m=new Map(R(D+`g${i}.meta.json`).map(x=>[x.id,x]));const out=R(D+`g${i}.out.json`);if(out.length!==45)console.log('len',i,out.length);for(const r of out){const x=m.get(r.key);if(!x){console.log('unk',r.key);continue}if(x.key)card.set(x.key,r);else (bym[x.anchor+':'+x.gold+':'+(x.goldId||'')]??=[]).push(x.anchor==='grade'?r.grade:r.worth)}}
console.log('cards',card.size);for(const [k,v] of Object.entries(bym))console.log(k,v.join(''));
const g={},w={};for(const r of card.values()){g[r.grade]=(g[r.grade]||0)+1;w[r.worth]=(w[r.worth]||0)+1}console.log('grade',g,'worth',w);
