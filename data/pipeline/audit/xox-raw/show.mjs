// node show.mjs c1 — 확인 결과를 짧게
import fs from 'node:fs'; const R='data/pipeline/audit/xox-raw/'; const p=process.argv[2]; const only=process.argv.slice(3);
const src=Object.fromEntries(JSON.parse(fs.readFileSync(R+'items.json')).map(x=>[x.key,x]));
for(const f of fs.readdirSync(R).filter(f=>new RegExp(`^${p}-\\d+\\.json$`).test(f)&&(!only.length||only.includes(f.match(/-(\d+)\./)[1])))){const d=JSON.parse(fs.readFileSync(R+f));
for(const i of d.items){console.log(`\n## ${f} ${i.key} ${i.verdict} answerOk=${i.answerOk}  ${src[i.key]?.statement} → ${src[i.key]?.answer?'O':'X'}`);
if(i.ambiguity)console.log('  애매:',i.ambiguity);for(const c of i.claims)if(c.v!=='ok')console.log('  -',c.v,c.text,'|',(c.quote||'').slice(0,250));
if(i.newStatement)console.log('  새문장:',i.newStatement);if(i.newExplanation)console.log('  새해설:',i.newExplanation);if(i.why&&i.verdict!=='ok')console.log('  why:',i.why)}}
