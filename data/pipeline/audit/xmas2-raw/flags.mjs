import fs from 'node:fs';
const from=+process.argv[2]||1,to=+process.argv[3]||60;
const r=f=>{try{return JSON.parse(fs.readFileSync(f,'utf8')).cards}catch{return[]}};
const all=[...r('cards.json')];
for(const c of all){if(c.no<from||c.no>to)continue;const L=[];
for(let i=1;i<=6;i++){for(const x of r(`fact-${i}.json`))if(x.no===c.no){for(const s of x.sentences){if(s.v!=='ok')L.push(`F ${s.v} [${s.at}] ${s.text} → ${s.fix} | ${s.why} | ${(s.quote||'').slice(0,160)}`);else if(s.enwikiOnly&&!s.url2)L.push(`F enOnly [${s.at}] ${s.text} → ${s.fix}`);}if(x.note)L.push('F note '+x.note)}
for(const e of ['A','B'])for(const x of r(`eye-${i}-${e}.json`))if(x.no===c.no)for(const f of x.flaws||[])L.push(`${e} ${f.level} [${f.at}] 「${f.quote}」 ${f.why}`)}
if(L.length)console.log(`## ${c.no} ${c.answer} (${c.key})${c.sameAs?' [대안]':''}\n`+L.join('\n'))}
