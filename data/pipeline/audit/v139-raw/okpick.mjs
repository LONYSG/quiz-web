import {CH} from "./cfg.mjs";
import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const G='ABCDEFGHIJKL'.split('');const res=[];
const cards=new Map();for(const n of CH)for(const x of R('../../../../web-desk/tone/받은것/새카드-'+n+'.json').cards)cards.set(x.key,{...x,chunk:n});
for(const g of G)for(const c of R('k'+g+'.out.json'))res.push({g,key:c.key,verdict:(c.fixes||[]).length?'fix':'ok'});
const byChunk={};for(const r of res){const ch=cards.get(r.key).chunk;(byChunk[ch]??={ok:[],fix:0});r.verdict==='ok'?byChunk[ch].ok.push(r.key):byChunk[ch].fix++}
console.log(Object.entries(byChunk).map(([c,v])=>`${c}:ok${v.ok.length}/fix${v.fix}`).join(' '));
console.log('total fix',res.filter(r=>r.verdict==='fix').length,'of',res.length);
// 표본: fix 0 인 묶음에서 더, 나머지는 1~2장씩 (이름 순서로 결정적)
const pick=[];for(const [c,v] of Object.entries(byChunk)){const n=v.fix===0?3:v.fix<=1?2:1;const oks=v.ok;const step=Math.max(1,Math.floor(oks.length/n));for(let i=0;i<n&&i*step<oks.length;i++)pick.push(oks[Math.min(oks.length-1,i*step+1)])}
const uniq=[...new Set(pick)];console.log(uniq.length,uniq.join(' '));fs.writeFileSync('okpick.json',JSON.stringify(uniq));
