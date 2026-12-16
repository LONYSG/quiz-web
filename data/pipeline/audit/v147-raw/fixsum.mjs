import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
for(const g of process.argv.slice(2)){for(const c of R('k'+g+'.out.json')){const f=c.fixes||[];
 if(c.verdict!=='ok'||f.length||(c.unsureLines||[]).length||(c.hintGate||[]).length||c.legend||c.minor||c.personAnswer){
  console.log(`[${g}] ${c.key} ${c.verdict}${c.legend?' LEG':''}${c.minor?' minor':''}${c.personAnswer?' person:'+c.personTier:''}`);
  for(const x of f)console.log(`   FIX ${x.field}/${x.kind}: «${(x.span||'').slice(0,90)}» ${x.why.slice(0,230)} → ${(x.right||'').slice(0,100)}`);
  for(const u of c.unsureLines||[])console.log(`   UNSURE ${u.line}: ${(u.relies||'').slice(0,100)}`);
  if((c.hintGate||[]).length)console.log('   HINTGATE',c.hintGate.join(','));
  if(c.legend)console.log('   LEGEND',(c.legendNote||'').slice(0,160));
  if(c.note)console.log('   NOTE',c.note.slice(0,220));}}}
