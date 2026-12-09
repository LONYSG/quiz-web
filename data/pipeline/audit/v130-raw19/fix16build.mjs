import fs from 'node:fs';
const R=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const a=R('../../../../web-desk/tone/보낼것/새카드-고침-16.json').items,b=new Map(R('../../../../web-desk/tone/받은것/새카드-고침-16.json').cards.map(c=>[c.key,c]));
const L=s=>String(s??'').split('\n').join(' ¶ ');const mech=[];const qchanged=[];let txt='## V129 고침-16 판정\n\n';const keys=[];
for(const it of a){const n=b.get(it.key);const o=it.card;
 if(n.status!=='ready'){txt+=`### ${it.key} — status ${n.status} (need) · 건너뜀 · note: ${L(n.note||n.needWhy||'')}\n\n`;continue}
 keys.push(it.key);const ch=n.changed||[];
 const bad=['question','hint','explanation','answer'].filter(f=>!ch.includes(f)&&JSON.stringify(o[f])!==JSON.stringify(n[f]));
 const alsoSame=JSON.stringify(o.also)===JSON.stringify(n.also);
 mech.push({key:it.key,changed:ch,unchangedButDiffer:bad,alsoSame});if(ch.includes('question'))qchanged.push(it.key);
 txt+=`### ${it.key}  정답: ${n.answer} (인정 답: ${(n.also||[]).join(' / ')})  changed: ${ch.join(',')}\n`;
 txt+=`-- 짚은 곳(fixes) --\n`+it.fixes.map(f=>`  [${f.field}] ${f.kind||''} span: ${L(f.span)} | 까닭: ${L(f.why)} | 권고: ${L(f.right)}`).join('\n')+'\n';
 if(it.blind)txt+=`blind(이전): ${L(JSON.stringify(it.blind))}\n`;
 txt+=`-- 고치기 전 --\n질문: ${L(o.question)}\n힌트: ${L(o.hint)}\n해설: ${L(o.explanation)}\n-- 고친 뒤 --\n질문: ${L(n.question)}\n힌트: ${L(n.hint)}\n해설: ${L(n.explanation)}\ngpt note: ${L(n.note)}\nused: ${(n.used||[]).join(',')}\n`;
 const m=it.material;const ps=[['core',m.core],...(m.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',m.hintIdea]];
 txt+=`-- 재료 quote --\n`;for(const [k,s] of ps){if(!s)continue;txt+=`${k} ${s.url}${s.legend?' {legend}':''}\n   quote: ${L(s.quote)}\n`}
 if(m.care)txt+=`care: ${L(m.care)}\n`;txt+='\n';}
fs.writeFileSync('fix16.txt',txt);fs.writeFileSync('fix16.meta.json',JSON.stringify({keys,qchanged,mech},null,1));
console.log('ready',keys.length,'qchanged',qchanged.join(','));console.log('mech problems',mech.filter(m=>m.unchangedButDiffer.length||!m.alsoSame).map(m=>m.key+':'+m.unchangedButDiffer.join('+')+(m.alsoSame?'':' also')));
fs.writeFileSync('fix16.blind.txt',qchanged.map(k=>`${k}\t${L(b.get(k).question)}`).join('\n')+'\n');
