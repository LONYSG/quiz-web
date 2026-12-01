import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const i=R('../../../../web-desk/tone/보낼것/새카드-고침-9.json').items;
const o=new Map(R('../../../../web-desk/tone/받은것/새카드-고침-9.json').cards.map(c=>[c.key,c]));
const L=(s)=>String(s??'').split('\n').join(' ¶ ');
let txt='## V124 고침-9 판정 (43장)\n\n';const blind=[],g=[];
for(const it of i){const n=o.get(it.key);
 txt+=`### ${it.key}  status ${n.status} · changed: ${(n.changed||[]).join(',')}\n정답: ${n.answer} (인정: ${(n.also||[]).join(' / ')})\n`;
 txt+=`-- V123 이 짚은 곳(fixes) --\n`+it.fixes.map(f=>`[${f.field}/${f.kind}] 구절: ${f.span} | 까닭: ${f.why} | 맞는 값: ${f.right}`).join('\n')+'\n';
 txt+=`-- 고치기 전 글 --\n질문: ${it.card.question}\n힌트: ${it.card.hint}\n해설: ${it.card.explanation}\n`;
 txt+=`-- 고친 글 (gpt note: ${L(n.note)}) --\n질문: ${n.question}\n힌트: ${n.hint}\n해설: ${n.explanation}\n`;
 txt+=`-- 재료 --\n`;const m=it.material;for(const [k,s] of [['core',m.core],...(m.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',m.hintIdea]]){if(s)txt+=`${k}${s.legend?' {legend}':''} ${s.url}\n   quote: ${L(s.quote)}\n`}
 txt+=`legend(재료): ${m.legend} · care: ${L(m.care)}\n\n`;}
fs.writeFileSync('kG.txt',txt);
const qch=[];for(const it of i){const n=o.get(it.key);if((n.changed||[]).includes('question')&&n.status==='ready')qch.push(n)}
const cat=(k)=>{const it=i.find(x=>x.key===k);return [it.material.major,it.material.mid,it.material.sub].join(' > ')};
const gold=R('gold.json');
fs.writeFileSync('g5.txt',`## V124 g5 (${qch.length}건)\n\n`+qch.map((n,x)=>`### g5-${String(x+1).padStart(3,'0')}\n분야: ${cat(n.key)}\n질문: ${n.question}\n정답: ${n.answer}${n.also?.length?'  (변형: '+n.also.join(' / ')+')':''}\n해설: ${n.explanation}\n힌트: ${n.hint}\n`).join('\n'));
fs.writeFileSync('g5.meta.json',JSON.stringify(qch.map((n,x)=>({key:`g5-${String(x+1).padStart(3,'0')}`,card:n.key}))));
fs.writeFileSync('g5.blind.txt',qch.map((n,x)=>`g5-${String(x+1).padStart(3,'0')}\t${n.question.replace(/\s+/g,' ')}`).join('\n')+'\n');
console.log('qch ready',qch.map(n=>n.key).join(','),'gold keys',Object.keys(gold).slice(0,3));
