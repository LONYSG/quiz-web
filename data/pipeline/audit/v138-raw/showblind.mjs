import fs from 'node:fs';
for(const g of [1,2,3,4]){const f=n=>`tmp/v138/b${g}.${n}`;if(!fs.existsSync(f('out2.json'))){console.log('b'+g,'pending');continue}
 const meta=JSON.parse(fs.readFileSync(f('meta.json'),'utf8'));const o1=JSON.parse(fs.readFileSync(f('out1.json'),'utf8'));const o2=JSON.parse(fs.readFileSync(f('out2.json'),'utf8'));
 for(const [id,key,ans,also] of meta){const a=o1.find(x=>x.id===id),b=o2.find(x=>x.id===id);
  console.log(key,ans,'| Q만:',a?.answer,JSON.stringify(a?.others),'| Q+힌트:',b?.answer,JSON.stringify(b?.others))}}
