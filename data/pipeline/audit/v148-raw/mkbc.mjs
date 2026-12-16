import fs from 'node:fs';
import {normalizeAnswer as N} from '../../../../shared/dist/index.js';
const miss='n14622 n14625 n14626 n14641 n14784'.split(' ');
const near='n14646 n14747 n14782 n14785'.split(' ');
const wide=[];
const same='n14684'.split(' ');
const BC={};for(const k of miss)BC[k]='miss';for(const k of near)BC[k]='near';for(const k of wide)BC[k]='wide';for(const k of same)BC[k]='same';
const ADD={n14684:['항공 자유','항공 자유권']};
fs.writeFileSync('blindclass.json',JSON.stringify({BC,ADD},null,1));
const live=JSON.parse(fs.readFileSync('live-answers.json','utf8'));const lq=new Map();for(const [id,t] of live.rows){const k=N(t);if(!lq.has(k))lq.set(k,[]);lq.get(k).push(id)}
for(const [k,a] of Object.entries(ADD))for(const x of a){const h=lq.get(N(x));console.log('ADD',k,x,h?'겹침 '+h:'겹침 없음')}
