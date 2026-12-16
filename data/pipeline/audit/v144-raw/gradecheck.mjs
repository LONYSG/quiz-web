import {CH} from "./cfg.mjs";
import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
let within=0,same=0,tot=0,wSame=0,wTot=0;const rows=[];const map={};
for(const g of ['g1','g2','g3','g4','g5','g6','g7','g8']){const m=R(g+'.meta.json');const o=new Map(R(g+'.out.json').map(r=>[r.key,r]));
 if(o.size!==m.order.length)console.log('COUNT',g,o.size,m.order.length);
 for(const a of m.anchors){const r=o.get(a.key);if(a.kind==='grade'){tot++;if(Math.abs(r.grade-a.gold)<=1)within++;if(r.grade===a.gold)same++;rows.push('g:'+a.gold+'>'+r.grade)}else{wTot++;if(r.worth===a.gold)wSame++;rows.push('w:'+a.gold+'>'+r.worth)}}
 for(const c of m.cards)map[c.card]=o.get(c.key);}
console.log('grade ±1',within+'/'+tot,'same',same+'/'+tot,'worth same',wSame+'/'+wTot);console.log(rows.join(' '));
fs.writeFileSync('grade-map.json',JSON.stringify(map));console.log(Object.keys(map).length);
