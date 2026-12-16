import fs from 'node:fs';import {normalizeAnswer as N} from '../../../../shared/dist/index.js';
const miss=[],near='n14983 n15010'.split(' '),wide=[],same='n14921 n14944 n14963 n14984 n15002 n14927 n15003 n14924'.split(' ');
const BC={};for(const k of miss)BC[k]='miss';for(const k of near)BC[k]='wide';for(const k of same)BC[k]='same';
const ADD={n14921:['틱타알리크'],n14944:['에딩턴 한계 광도'],n14963:['아폴로니안 가스켓'],n14984:['팔레오세-에오세 온난화 극대기'],n15002:['미니에 탄환'],n14927:['사이토카이닌'],n15003:['국민 총동원령'],n14924:['적응 방사']};
fs.writeFileSync('blindclass.json',JSON.stringify({BC,ADD},null,1));
const live=JSON.parse(fs.readFileSync('live-answers.json','utf8'));const lq=new Map();for(const [id,t] of live.rows){const k=N(t);if(!lq.has(k))lq.set(k,[]);lq.get(k).push(id)}
for(const [k,a] of Object.entries(ADD))for(const x of a){const h=lq.get(N(x));console.log('ADD',k,x,h?'겹침 '+h:'겹침 없음')}
