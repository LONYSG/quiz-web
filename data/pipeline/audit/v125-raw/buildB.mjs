import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const W='../../../../web-desk/tone/';
const i=[...R(W+'보낼것/새카드-고침-10.json').items,...R(W+'보낼것/새카드-고침-11.json').items];
const o=new Map([...R(W+'받은것/새카드-고침-10.json').cards,...R(W+'받은것/새카드-고침-11.json').cards].map(c=>[c.key,c]));
const L=(s)=>String(s??'').split('\n').join(' ¶ ');
let txt='## V125 고침-10·11 판정 (13장)\n\n';
for(const it of i){const n=o.get(it.key);
 txt+=`### ${it.key}  status ${n.status} · changed: ${(n.changed||[]).join(',')}\n정답: ${n.answer} (인정: ${(n.also||[]).join(' / ')})\n`;
 txt+=`-- V124 가 짚은 곳(fixes) --\n`+it.fixes.map(f=>`[${f.field}/${f.kind}] 구절: ${f.span} | 까닭: ${f.why} | 맞는 값: ${f.right}`).join('\n')+'\n';
 txt+=`-- 고치기 전 글 --\n질문: ${it.card.question}\n힌트: ${it.card.hint}\n해설: ${it.card.explanation}\n`;
 txt+=`-- 고친 글 (gpt note: ${L(n.note)}) --\n질문: ${n.question}\n힌트: ${n.hint}\n해설: ${n.explanation}\n`;
 txt+=`-- 재료 --\n`;const m=it.material;for(const [k,s] of [['core',m.core],...(m.story||[]).map((s,x)=>['story'+(x+1),s]),['hintIdea',m.hintIdea]]){if(s)txt+=`${k}${s.legend?' {legend}':''} ${s.url}\n   quote: ${L(s.quote)}\n`}
 txt+=`legend(재료): ${m.legend} · care: ${L(m.care)}\n\n`;}
fs.writeFileSync('kG.txt',txt);
const qch=['n7764','n7783','n7789'].map(k=>o.get(k));
const cat=(k)=>{const it=i.find(x=>x.key===k);return [it.material.major,it.material.mid,it.material.sub].join(' > ')};
fs.writeFileSync('g5.txt',`## V125 g5 (3건)\n\n`+qch.map((n,x)=>`### g5-00${x+1}\n분야: ${cat(n.key)}\n질문: ${n.question}\n정답: ${n.answer}${n.also?.length?'  (변형: '+n.also.join(' / ')+')':''}\n해설: ${n.explanation}\n힌트: ${n.hint}\n`).join('\n'));
fs.writeFileSync('g5.meta.json',JSON.stringify(qch.map((n,x)=>({key:`g5-00${x+1}`,card:n.key}))));
fs.writeFileSync('g5.blind.txt',qch.map((n,x)=>`g5-00${x+1}\t${n.question.replace(/\s+/g,' ')}`).join('\n')+'\n');
console.log(i.length,'items',qch.map(n=>n.status));
