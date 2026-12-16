import fs from "fs";
const o=JSON.parse(fs.readFileSync("web-desk/tone/받은것/새카드-고침-29.json","utf8"));
const i=JSON.parse(fs.readFileSync("web-desk/tone/보낼것/새카드-고침-29.json","utf8"));
const om=Object.fromEntries(o.cards.map(x=>[x.key,x]));
const out=[];
for(const it of i.items){
  const b=it.card, a=om[it.key], m=it.material;
  const L=[];
  L.push(`=== ${it.key} ${b.answer} | also ${JSON.stringify(b.also)} -> ${JSON.stringify(a.also)} | flags ${it.again?"again ":""}${it.hintOnly?"hintOnly ":""}${it.needRetry?"needRetry ":""}| grade ${b.grade}`);
  for(const f of it.fixes) L.push(`FIX[${f.field}/${f.kind}] span="${f.span||""}" why=${f.why||""} right=${f.right||""}`);
  for(const k of ["question","hint","explanation"]){
    const ch=(a.changed||[]).includes(k);
    L.push(`${k.toUpperCase()}${ch?" *CHANGED*":""}\n  전: ${b[k]}\n  후: ${a[k]}`);
  }
  L.push(`gptnote: ${a.note||""}`);
  L.push(`MATERIAL core: ${m.core?.text} || ${m.core?.quote}`);
  (m.story||[]).forEach((s,n)=>L.push(`  story${n+1}: ${s.text} || ${s.quote}`));
  if(m.hintIdea) L.push(`  hintIdea: ${m.hintIdea.text} || ${m.hintIdea.quote}`);
  if(m.legend) L.push(`  LEGEND`); if(m.care) L.push(`  care: ${m.care}`);
  out.push(L.join("\n"));
}
fs.writeFileSync("tmp/v148/dump.txt",out.join("\n\n"));
console.log(out.length, out.join("").length);
