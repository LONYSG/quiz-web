import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const inp=R('web-desk/tone/보낼것/새카드-고침-13.json').items, out=new Map(R('web-desk/tone/받은것/새카드-고침-13.json').cards.map(c=>[c.key,c]));
const F=['answer','also','sub','grade','plan','question','hint','explanation','used'];
for(const it of inp){const n=out.get(it.key);console.log('=====',it.key,n.status,'changed',JSON.stringify(n.changed),'|',n.note||'');
 if(n.status!=='ready'){console.log('need card:',JSON.stringify(it.card?.question)); continue}
 const diff=F.filter(f=>JSON.stringify(it.card[f])!==JSON.stringify(n[f]));
 const unexpected=diff.filter(f=>!(n.changed||[]).includes(f));const missing=(n.changed||[]).filter(f=>!diff.includes(f));
 console.log('기계 대조: 실제 바뀐 칸',JSON.stringify(diff),'| changed 밖 바뀜',JSON.stringify(unexpected),'| changed 인데 안 바뀜',JSON.stringify(missing));
 for(const f of it.fixes)console.log('FIX 지적',f.field,'|',f.span,'→',f.why,'| 고칠 값:',f.right);
 console.log('정답:',n.answer,JSON.stringify(n.also));
 console.log('전 질문:',it.card.question);console.log('후 질문:',n.question);
 console.log('전 힌트:',it.card.hint);console.log('후 힌트:',n.hint);
 console.log('전 해설:',it.card.explanation);console.log('후 해설:',n.explanation);
 const m=it.material;for(const [k,s] of [['core',m.core],...(m.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',m.hintIdea]]){if(s)console.log(' 재료',k,'|',s.quote)}
 if(it.blind)console.log('블라인드',JSON.stringify(it.blind));}
