import fs from 'node:fs';
import {checkHint} from '../../../../scripts/hint-check.mjs';
import {normalizeAnswer as NZ} from '../../../../shared/dist/index.js';
import {D,R} from './lib.mjs';
import {inp,out} from './lib2.mjs';
const F=['question','hint','explanation'];const rows=[];
const live=R(D+'live-answers.json');const lq=new Map();for(const[id,t]of live.rows){const k=NZ(t);if(k)(lq.get(k)||lq.set(k,[]).get(k)).push('#'+id+' '+t)}
for(const it of inp){const k=it.key,o=it.card,g=out.get(k);
 if(!g){console.log('MISSING',k);continue}
 const ch=g.changed||[];const diff=F.filter(f=>o[f]!==g[f]);
 const r=checkHint({hint:g.hint,answer:g.answer,variants:g.also||[],question:g.question,explanation:g.explanation});
 const other=['answer','also','sub','grade','plan','used'].filter(f=>JSON.stringify(o[f])!==JSON.stringify(g[f]));
 const pointed=[...new Set(it.fixes.map(f=>f.field))];
 const touched=diff.filter(f=>!pointed.includes(f));
 rows.push({k,status:g.status,ch,diff,unreported:diff.filter(f=>!ch.includes(f)),touched,notChanged:pointed.filter(f=>F.includes(f)&&!diff.includes(f)),other,block:r.block||[],warn:r.warn||[]});
 for(const t of [g.answer,...(g.also||[])])if(lq.has(NZ(t)))console.log('LIVE',k,t,lq.get(NZ(t)).slice(0,2).join(';'));
}
fs.writeFileSync(D+'mech2.json',JSON.stringify(rows,null,1));
for(const r of rows)if(r.unreported.length||r.touched.length||r.notChanged.length||r.other.length||r.block.length||r.status!=='ready')console.log(r.k,r.status,'ch='+r.ch,r.unreported.length?'UNREP '+r.unreported:'',r.touched.length?'TOUCHED-unpointed '+r.touched:'',r.notChanged.length?'NOT-CHANGED '+r.notChanged:'',r.other.length?'OTHER '+r.other:'',r.block.length?'BLOCK '+JSON.stringify(r.block):'');
const c=(f)=>rows.filter(r=>r.diff.includes(f)).length;console.log('n',rows.length,'q',c('question'),'h',c('hint'),'e',c('explanation'),'warn',rows.filter(r=>r.warn.length).length);
