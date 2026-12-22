import fs from 'node:fs';
const D='v160-raw/';
const used=new Set();for(const d of fs.readdirSync('.')){if(!/^v1\d\d-raw$/.test(d)||d==='v160-raw')continue;try{for(const x of JSON.parse(fs.readFileSync(`${d}/gold.json`,'utf8')))used.add(String(x.id))}catch{}}
const p=JSON.parse(fs.readFileSync(D+'played.json','utf8')).filter(x=>!used.has(String(x.id)));
const hidden=[],shown=[];
for(const g of [1,2,3,4,5]){const l=p.filter(x=>x.grade===g).sort((a,b)=>b.times-a.times||b.people-a.people||a.id-b.id);
 l.forEach((x,i)=>{const o={grade:g,id:x.id,q:x.q,a:x.a,hint:x.hint,exp:x.exp,rate:+x.room_rate,people:+x.people,times:+x.times};
  if(i%2===0&&hidden.filter(h=>h.grade===g).length<2)hidden.push(o);else if(shown.filter(h=>h.grade===g).length<(g<4?5:3))shown.push(o)})}
fs.writeFileSync(D+'gold.json',JSON.stringify(hidden,null,1));fs.writeFileSync(D+'gold-shown.json',JSON.stringify(shown,null,1));
console.log('pool',p.length,'hidden',hidden.length,'shown',shown.length);
