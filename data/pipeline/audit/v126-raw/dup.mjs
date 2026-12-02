import fs from 'node:fs'; import pg from 'pg'; import {normalizeAnswer} from '../../../../shared/dist/index.js';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const ch=[171,172,173,174,175,176,177,178,179,180,181,182,183,184,185];const cards=[];
for(const n of ch)for(const x of R(`web-desk/tone/받은것/새카드-${n}.json`).cards)if(x.status==='ready')cards.push(x);
const db=new pg.Client({connectionString:'postgresql://quiz:quizlocal@localhost:5434/quizweb_dev'});await db.connect();
const rows=(await db.query("select q.id,q.question_text,q.display_answer,a.answer_text from questions q left join question_answers a on a.question_id=q.id where q.is_active is not false")).rows;
const by=new Map();for(const r of rows){for(const t of [r.display_answer,r.answer_text]){if(!t)continue;const k=normalizeAnswer(t);if(!by.has(k))by.set(k,new Map());by.get(k).set(r.id,r)}}
const hits=[];for(const c of cards){const forms=[c.answer,...(c.also||[])];const f=new Map();for(const a of forms){const m=by.get(normalizeAnswer(a));if(m)for(const [id,r] of m)f.set(id,r)}
 if(f.size)hits.push({key:c.key,answer:c.answer,found:[...f.values()].slice(0,3).map(r=>`#${r.id} ${r.display_answer} | ${r.question_text.slice(0,60)}`)})}
console.log('db rows',rows.length,'cards',cards.length,'hits',hits.length);for(const h of hits)console.log(h.key,h.answer,'\n  '+h.found.join('\n  '));
// 카드끼리 정답 겹침
const seen=new Map();for(const c of cards)for(const a of [c.answer,...(c.also||[])]){const k=normalizeAnswer(a);if(seen.has(k)&&seen.get(k)!==c.key)console.log('INTER',c.key,seen.get(k),a);seen.set(k,c.key)}
await db.end();
