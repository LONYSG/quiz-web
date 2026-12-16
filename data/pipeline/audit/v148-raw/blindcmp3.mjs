import fs from 'node:fs';import {normalizeAnswer as N} from '../../../../shared/dist/index.js';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const T='../../../../web-desk/tone/받은것/';
const cards=new Map();for(const n of [501,502,503,504,505])for(const x of R(T+`새카드-${n}.json`).cards)cards.set(x.key,x);for(const x of R(T+'새카드-고침-26.json').cards)cards.set(x.key,x);
let match=0,tot=0;const rows=[];
for(let g=1;g<=4;g++){const meta=R(`b${g}.meta.json`);const o=R(`b${g}.out.json`);
 for(const part of ['A','B']){for(const r of o[part]){const m=meta.find(m=>m[0]===r.id);const c=cards.get(m[1]);const acc=[c.answer,...(c.also||[])].map(N);const ok=acc.includes(N(r.answer));
  const oth=(r.others||[]).filter(a=>acc.includes(N(a)));
  rows.push({part,key:m[1],ans:c.answer,got:r.answer,ok,others:r.others,conf:r.confidence,read:r.readable})}}}
for(const part of ['A','B']){const rs=rows.filter(r=>r.part===part);console.log('=====',part,'match',rs.filter(r=>r.ok).length,'/',rs.length);
 for(const r of rs)if(!r.ok||r.read!=='ok'||(r.others||[]).length)console.log(r.key,'|',r.ans,'| got:',r.got,'| others:',(r.others||[]).join(','),'|',r.conf,r.read,r.ok?'(match)':'')}
fs.writeFileSync('blind-raw.json',JSON.stringify(rows));
