import fs from 'node:fs';
const d='data/pipeline/audit/recheck/batch-017/',J=f=>JSON.parse(fs.readFileSync(d+f,'utf8'));
const C=new Map(J('closed.json').cards.map(c=>[c.id,c])),F=new Map(J('final.json').cards.map(c=>[c.id,c]));
const H=new Map();for(const f of fs.readdirSync(d).filter(x=>/^handoff-\d+\.json$/.test(x)).sort())for(const c of J(f).cards)H.set(c.id,c);
const base=new Map(JSON.parse(fs.readFileSync('data/pipeline/audit/recheck/base-1225.json','utf8')).cards?.map(c=>[c.id,c])??[]);
const M=new Map(J('merged.json').cards.map(c=>[c.id,c]));
const FK=new Map();for(const f of fs.readdirSync(d+'out').filter(x=>/^fact-\d+\.json$/.test(x)))for(const c of J('out/'+f).cards)FK.set(c.id,c.items);
const pick=id=>{const c=C.get(id),f=F.get(id),h=H.get(id),b=base.get(id);return{id,now:b?{q:b.q,hint:b.hint,explain:b.exp,answer:b.a,also:b.also,grade:b.g,path:b.path}:undefined,final:f?{before:f.before,parts:f.parts,answer:f.answer}:undefined,closed:c,factChecks:c.state==='pending'?{checked:FK.get(id),open:M.get(id)?.fact}:undefined,handoff:h?{facts:h.facts,forbidden:h.forbidden,locked:h.locked,protectedText:h.protectedText,answerScope:h.answerScope,sources:h.sources}:undefined}};
const need=[...F.values()].filter(f=>Object.values(f.parts).some(x=>['need','unfixed'].includes(x.result))).map(f=>f.id);
const extra=[8651];
const open=[...C.values()].filter(c=>c.state==='pending').map(c=>c.id);
for(const [n,ids] of [['need',[...need,...extra]],['fact',open]]){fs.writeFileSync(`tmp/v182/closure-${n}.json`,JSON.stringify({cards:ids.map(pick)},null,1));console.log(n,ids.length)}
console.log('rest',[...C.values()].filter(c=>c.state==='rest').map(c=>c.id).join(' '), 'base', base.size);
