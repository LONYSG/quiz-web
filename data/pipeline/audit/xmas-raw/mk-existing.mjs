import fs from 'node:fs';
const ids=[512,624,1506,1954,2535,2852,3061,3742,4207,4596,4803,5275,5418,6395,6525,6755,6785,7056,8719,9739,11435,11817,11924,13120,13289,13561,13679,13684];
const rows=fs.readFileSync('data/pipeline/audit/xmas-raw/cand.tsv','utf8').split('\n').filter(Boolean).map(l=>l.split('\t'));
const cards=ids.map(id=>{const r=rows.find(x=>+x[0]===id); if(!r){console.log('missing',id);return null}
return {id,active:r[1]==='t',difficulty:r[2],categoryId:r[3],answer:r[4],question:r[5],hint:r[6],explanation:r[7],answers:r[8].split('|')};}).filter(Boolean);
const n=Math.ceil(cards.length/3);
for(let i=0;i<3;i++) fs.writeFileSync(`data/pipeline/audit/xmas-raw/existing-${i+1}.json`,JSON.stringify(cards.slice(i*n,(i+1)*n),null,1));
console.log(cards.length, cards.map(c=>c.id+':'+c.difficulty+':'+c.answer).join(' '));
