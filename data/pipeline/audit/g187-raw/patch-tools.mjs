import fs from 'node:fs';
const T=process.argv[2]; const ed=(f,ps)=>{let t=fs.readFileSync(T+'/'+f,'utf8');for(const [a,b] of ps){if(t.split(a).length!==2)throw new Error(f+' '+a.slice(0,50)+' '+(t.split(a).length-1));t=t.replace(a,()=>b)}fs.writeFileSync(T+'/'+f,t)};
ed('check.mjs',[
["name: ['na', 'ok', 'explain', 'minor', 'unsure'],","name: ['na', 'ok', 'explain', 'minor', 'phrase', 'coined', 'unsure'],"],
["  if (['explain', 'minor', 'unsure'].includes(r.name.v) && !s(r.name.why)) bad('name', '까닭 없음');","  if (['explain', 'minor', 'phrase', 'coined', 'unsure'].includes(r.name.v) && !s(r.name.why)) bad('name', '까닭 없음'); if (r.name.v === 'coined' && !(http(r.name.url) && P.opened(r.name.url))) bad('name', 'coined 인데 찾아본 (받은) 주소 없음');"],
["r.name.v === 'minor' || (!!card","['minor', 'phrase', 'coined'].includes(r.name.v) || (!!card"],
]);
ed('merge.mjs',[["r.name.v === 'minor' || (EMOJI","['minor', 'phrase', 'coined'].includes(r.name.v) || (EMOJI"]]);
