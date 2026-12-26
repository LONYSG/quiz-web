import fs from 'node:fs';
const J=f=>JSON.parse(fs.readFileSync(f,'utf8')),zf='data/pipeline/audit/recheck/batch-017/closure.json',Z=J(zf);
const out=new Map(J('tmp/v182/fix-out.json').cards.map(c=>[c.id,c.parts])),rv=new Map(J('tmp/v182/fix-review.json').cards.map(c=>[c.id,c]));
for(const [id,parts] of out){const v=rv.get(id);if(!v)throw new Error('검수 없음 '+id);let z=Z.cards.find(c=>c.id===id);if(!z){z={id,state:'ready',why:''};Z.cards.push(z)}
 z.parts??={};for(const [p,t] of Object.entries(parts))z.parts[p]={result:'closed',text:v.v==='fix'?v.text:t};z.why=(z.why?z.why+' / ':'')+'싣기 검사(답 조각 · 길이 · 질문 꼴) 때문에 다시 씀 · 검수 '+v.v}
fs.writeFileSync(zf,JSON.stringify(Z,null,1));
