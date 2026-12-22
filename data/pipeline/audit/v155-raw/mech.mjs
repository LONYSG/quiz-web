import fs from 'node:fs';
import {checkHint} from '../../../../scripts/hint-check.mjs';
import {inp,out,R} from './lib.mjs';
const F=['question','hint','explanation'];const rows=[];
const GAR=/([가-힣])\1(?=[가-힣 ])/g;
for(const it of inp){const k=it.key,o=it.card,g=out.get(k);
 if(!g){console.log('MISSING',k);continue}
 const ch=g.changed||[];const diff=F.filter(f=>o[f]!==g[f]);
 const alsoDiff=JSON.stringify(o.also||[])!==JSON.stringify(g.also||[]);
 const r=checkHint({hint:g.hint,answer:g.answer,variants:g.also||[],question:g.question,explanation:g.explanation});
 const txt=[g.question,g.hint,g.explanation].join(' ');
 const other=['answer','sub','grade','plan','used'].filter(f=>JSON.stringify(o[f])!==JSON.stringify(g[f]));
 rows.push({k,status:g.status,ch,unreported:diff.filter(f=>!ch.includes(f)),claimedNoDiff:ch.filter(f=>f!=='also'&&!diff.includes(f)),alsoDiff,block:r.block,warn:r.warn,gar:txt.match(GAR)||[],other,fixF:it.fixes.map(f=>f.field)});
}
fs.writeFileSync(new URL('mech.json',import.meta.url),JSON.stringify(rows,null,1));
for(const r of rows){const notFixed=r.fixF.filter(f=>!r.ch.includes(f));
 console.log(r.k,r.status,'ch='+r.ch,r.unreported.length?'UNREP '+r.unreported:'',r.claimedNoDiff.length?'NODIFF '+r.claimedNoDiff:'',r.alsoDiff?'ALSO':'',r.block?.length?'BLOCK '+JSON.stringify(r.block):'',r.warn?.length?'warn '+JSON.stringify(r.warn):'',r.gar.length?'gar '+r.gar:'',r.other.length?'OTHER '+r.other:'',notFixed.length?'pointed-not-changed '+notFixed:'')}
