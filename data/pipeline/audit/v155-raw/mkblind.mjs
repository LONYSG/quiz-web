import fs from 'node:fs';
import {out} from './lib.mjs';
const all=[...out.values()];
const dir=new URL('../../../../tmp/v155/',import.meta.url);
const pad=(p,i)=>p+'-'+String(i+1).padStart(2,'0');
const write=(name,list,f)=>{fs.writeFileSync(new URL(name+'.txt',dir),list.map((c,i)=>pad(name,i)+'\t'+f(c)).join('\n')+'\n');fs.writeFileSync(new URL(name+'.meta.json',dir),JSON.stringify(list.map((c,i)=>[pad(name,i),c.key,c.answer,c.also])))};
write('A',all.filter(c=>c.changed.includes('question')),c=>c.question);
write('B',all.filter(c=>c.changed.includes('question')||c.changed.includes('hint')),c=>c.question+'\t힌트: '+c.hint);
