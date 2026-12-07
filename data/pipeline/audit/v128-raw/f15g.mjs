import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const inp=new Map(R('web-desk/tone/보낼것/새카드-고침-15.json').items.map(i=>[i.key,i]));
const out=new Map(R('web-desk/tone/받은것/새카드-고침-15.json').cards.map(c=>[c.key,c]));
const keys=['n9664','n9709','n9841','n9930','n9504'];let t='## V128 f15g ('+keys.length+'건)\n\n',b='';
keys.forEach((k,i)=>{const o=out.get(k),m=inp.get(k).material;const id='f15g-00'+(i+1);
 t+=`### ${id}\n분야: ${[m.major,m.mid,m.sub].join(' > ')}\n질문: ${o.question}\n정답: ${o.answer}  (변형: ${(o.also||[]).join(' / ')})\n해설: ${o.explanation}\n힌트: ${o.hint}\n\n`;b+=`${id}\t${o.question.replace(/\s+/g,' ')}\n`});
fs.writeFileSync('data/pipeline/audit/v128-raw/f15g.txt',t);fs.writeFileSync('data/pipeline/audit/v128-raw/f15g.blind.txt',b);console.log(t.slice(0,600));
