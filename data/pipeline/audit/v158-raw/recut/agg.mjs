import fs from 'node:fs';
const R=(f)=>JSON.parse(fs.readFileSync(f,'utf8'));
const m=R('tmp/v158/recut-meta.json');const items=R('data/pipeline/audit/v157-rest.json').items;const by=new Map(items.map(i=>[i.id,i]));
const got=new Map();const com=new Map();const perB=[];
for(const b of m.batches){const o=R(`tmp/v158/out/r-${b.no}.json`);const ids=new Set(o.map(x=>x.id));if(o.length!==b.ids.length||b.ids.some(i=>!ids.has(i)))console.log('MISMATCH',b.no,o.length,b.ids.length);
 const cnt={cut:0,keep:0,explain:0,c157:0,c157cut:0,low:0,lowcut:0};for(const x of o){cnt[x.recut]++;if(m.common.includes(x.id)){(com.get(x.id)||com.set(x.id,[]).get(x.id)).push(x.recut)}else{got.set(x.id,x);const v=by.get(x.id).rest;if(v==='cut'){cnt.c157++;if(x.recut==='cut')cnt.c157cut++}else{cnt.low++;if(x.recut==='cut')cnt.lowcut++}}}perB.push({no:b.no,...cnt,why:new Set(o.map(x=>x.why)).size})}
console.table(perB);
let un=0,pair=0,same=0;for(const [id,v] of com){const n={};for(const x of v)n[x]=(n[x]||0)+1;const top=Object.entries(n).sort((a,b)=>b[1]-a[1])[0];if(top[1]===8)un++;for(let i=0;i<v.length;i++)for(let j=i+1;j<v.length;j++){pair++;if(v[i]===v[j])same++}console.log(id,by.get(id).answer,by.get(id).rest,JSON.stringify(n))}
console.log('common unanimous',un,'/',com.size,'pairwise',(same/pair*100).toFixed(1));
const cutCounts=m.batches.map(b=>{const o=R(`tmp/v158/out/r-${b.no}.json`);return o.filter(x=>m.common.includes(x.id)&&x.recut==='cut').length});console.log('common cut per judge',cutCounts.join(' '));
const cards=new Map(fs.readFileSync('tmp/v158/cards.jsonl','utf8').trim().split('\n').map(l=>JSON.parse(l)).map(c=>[c.id,c]));
const ex=[...got.values()].filter(x=>x.recut==='explain');for(const [id,v] of com)if(v.filter(x=>x==='explain').length>4)ex.push({id,why:''});
fs.writeFileSync('tmp/v158/explain-in.json',JSON.stringify(ex.map(x=>({...cards.get(x.id),judgeWhy:x.why})),null,1));console.log('explain',ex.length,ex.map(x=>x.id+' '+cards.get(x.id).answer+' | '+x.why).join('\n'));
