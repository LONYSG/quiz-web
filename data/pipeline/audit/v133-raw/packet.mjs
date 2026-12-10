import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const inp=R('web-desk/tone/보낼것/새카드-고침-20.json').items;
const out=new Map(R('web-desk/tone/받은것/새카드-고침-20.json').cards.map(c=>[c.key,c]));
const keys=['n12643','n12669','n12725','n12726','n12744','n12762','n12785','n12789','n12845','n12849','n12864','n12986','n12345','n12406','n12507','n12609','n12966','n13003','n12288','n12369','n12483'];
const mk=(ks,f)=>{let t='';for(const k of ks){const it=inp.find(i=>i.key===k),c=out.get(k),m=it.material;
 t+=`\n### ${k} · 정답: ${c.answer} (인정: ${(c.also||[]).join(' / ')})\n질문: ${c.question}\n힌트: ${c.hint}\n해설(새): ${c.explanation}\n고치기 전에 지적된 흠: ${it.fixes.map(x=>`[${x.field}] ${x.why}`).join(' // ')}\n재료 근거 줄(quote = 출처 원문 그대로):\n`;
 for(const [p,s] of [['core',m.core],...(m.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',m.hintIdea]]){if(s)t+=`  - ${p}: ${s.quote}\n`}}
 fs.writeFileSync(f,t)};
mk(keys.slice(0,11),'tmp/v133/packetA.txt');mk(keys.slice(11),'tmp/v133/packetB.txt');
