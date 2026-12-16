import fs from 'node:fs';
const miss='n14142 n14145 n14146 n14148 n14150 n14166 n14286 n14289 n14302 n14303 n14546 n14161 n14285 n14304 n14381 n14389'.split(' ');
const near='n14189 n14287 n14361 n14362 n14545'.split(' ');
const wide='n14250 n14309'.split(' ');
const same='n14169 n14205 n14221 n14242 n14282 n14301 n14307 n14368 n14385 n14390 n14405 n14410 n14443 n14566'.split(' ');
const BC={};for(const k of miss)BC[k]='miss';for(const k of near)BC[k]='near';for(const k of wide)BC[k]='wide';for(const k of same)BC[k]='same';
const ADD={n14169:['8·3 긴급명령'],n14205:['아페프'],n14221:['기억 말살형'],n14242:['핌블베트르'],n14307:['상화떡'],n14368:['라 플라네트 소바주'],n14385:['가레산수'],n14405:['사우인'],n14410:['유럽 깃발'],n14443:['머신니마'],n14566:['묵시록'],n14282:['화씨충효록'],n14390:['프로이트 실수']};
fs.writeFileSync('blindclass.json',JSON.stringify({BC,ADD},null,1));
// add 가 live 와 겹치는지
import {normalizeAnswer as N} from '../../../../shared/dist/index.js';
const live=JSON.parse(fs.readFileSync('live-answers.json','utf8'));const lq=new Map();for(const [id,t] of live.rows){const k=N(t);if(!lq.has(k))lq.set(k,[]);lq.get(k).push(id)}
for(const [k,a] of Object.entries(ADD))for(const x of a){const h=lq.get(N(x));if(h)console.log('ADD 겹침',k,x,h)}
console.log('ok');
