import fs from 'node:fs';
const J=f=>JSON.parse(fs.readFileSync(f,'utf8')),d='data/pipeline/audit/recheck/batch-017/';
const draft=['need','fact'].flatMap(n=>J(`tmp/v182/closure-${n}-out.json`).cards),eye=new Map(J('tmp/v182/closure-eye-out.json').cards.map(c=>[c.id,c]));
const cards=draft.map(c=>{const e=eye.get(c.id),o={id:c.id,state:'ready',why:c.why};
  if(c.parts){if(!e)throw new Error('새 눈 판정 없음 '+c.id);const parts=structuredClone(c.parts);
    if(e.v==='original'){return{...o,why:o.why+' / 새 눈: 원문'}}
    if(e.v==='fix')for(const [p,t] of Object.entries(e.parts))parts[p]={result:'closed',text:typeof t==='string'?t:t.text};
    o.parts=parts;o.why+=` / 새 눈 ${e.v==='fix'?'고침: '+e.why:'통과'}`}
  return o});
for(const c of J(d+'closed.json').cards)if(c.state==='rest')cards.push({id:c.id,state:'pending',why:'쉼 후보 — 찬종 OK 를 기다린다'});
fs.writeFileSync(d+'closure.json',JSON.stringify({done:true,rev:'r4',cards},null,1));console.log(cards.length);
