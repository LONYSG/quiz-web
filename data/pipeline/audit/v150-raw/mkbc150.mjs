import fs from 'node:fs';import {normalizeAnswer as N} from '../../../../shared/dist/index.js';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const S=(s)=>s.split(' ');
// 같은 대상(다른 이름 · 표기) = same · 넓은 말/이웃 = wide · 다른 것 = wrong · 모름 = miss
const A={same:S('n15382 n15384 n15389 n15401 n15402 n15403 n15407 n15421 n15424 n15448 n15461 n15464 n15468 n15482 n15581 n15590 n15621 n15647 n15681 n15683 n15702 n15725 n15790 n15804 n15828 n15841 n15885 n15902 n15924 n15941 n15981 n15982 n15983 n16024 n16108 n16169 n16222 n16224 n16230 n16246'),
 wide:S('n15385 n15410 n15444 n15502 n15505 n15521 n15522 n15544 n15587 n15830 n15887 n15923 n15965 n15947 n16006 n16126 n15963'),
 wrong:S('n14422 n15626 n15684 n15850 n15927 n15964 n16003 n16043 n16044 n16066 n16141 n16163 n16267'),miss:S('n16229 n16263')};
const B={same:S('n14487 n15382 n15384 n15389 n15402 n15403 n15404 n15407 n15421 n15426 n15448 n15461 n15463 n15464 n15468 n15482 n15483 n15508 n15510 n15542 n15566 n15581 n15590 n15621 n15647 n15650 n15667 n15725 n15768 n15790 n15823 n15841 n15885 n15902 n15924 n15941 n15981 n16164 n16165 n16169 n16186 n16222 n16224 n16241 n16246'),
 wide:S('n15410 n15444 n15505 n15745 n15830 n15883 n15965 n16001'),
 wrong:S('n14426 n15603 n15867 n15886 n15929 n15947 n16163 n16230 n16263 n16267'),miss:S('n15964 n16229')};
const BC={A:{},B:{}};for(const [c,l] of Object.entries(A))for(const k of l)BC.A[k]=c;for(const [c,l] of Object.entries(B))for(const k of l)BC.B[k]=c;
// 검증: 문자열 대조가 near? 로 낸 키가 모두 분류되었나
for(const s of ['A','B']){const raw=R(`blind${s}-raw.json`);for(const r of raw){if(r.cls==='near?'&&!BC[s][r.key])console.log('미분류',s,r.key,r.got);if(r.cls==='miss'&&!BC[s][r.key])BC[s][r.key]='miss';if(r.cls==='match'&&BC[s][r.key])console.log('match 인데 분류됨',s,r.key,BC[s][r.key]);}}
fs.writeFileSync('blindclass150.json',JSON.stringify(BC,null,1));
const cnt=s=>{const c={};for(const v of Object.values(BC[s]))c[v]=(c[v]||0)+1;return c};console.log('A',cnt('A'),'B',cnt('B'));
