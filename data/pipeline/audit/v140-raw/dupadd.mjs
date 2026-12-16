import fs from 'node:fs'; import {normalizeAnswer} from '../../../../shared/dist/index.js';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const T='web-desk/tone/받은것/';
const adds=['헤레스','이중굴절','초대칭 끈 이론','오픈워터 수영','꼼치국'].map(normalizeAnswer);
const live=R('data/pipeline/audit/v140-raw/live-answers.json');
for(const [id,t] of live.rows)if(adds.includes(normalizeAnswer(t)))console.log('LIVE',id,t);
for(const f of fs.readdirSync(T)){if(!/^새카드.*\.json$/.test(f))continue;let j;try{j=R(T+f)}catch{continue}
 for(const x of (j.cards||[]))for(const a of [x.answer,...(x.also||[])])if(adds.includes(normalizeAnswer(a)))console.log('CARD',f,x.key,x.answer,a)}
console.log('done');
