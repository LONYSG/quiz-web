import {R,ROOT} from './lib.mjs';
export const inp=R(ROOT+'web-desk/tone/보낼것/새카드-고침-38.json').items;
export const out=new Map(R(ROOT+'web-desk/tone/받은것/새카드-고침-38.json').cards.map(c=>[c.key,c]));
export const prev=new Map();
for(const c of R(ROOT+'data/pipeline/audit/v161-newcards.json').cards)if(c.verdict!=='ok')prev.set(c.key,{...c,from:'38차',pBlind:c.blind,pBlindOthers:c.blindOthers});
for(const c of R(ROOT+'data/pipeline/audit/v161-fix37.json').cards)if(c.verdict!=='ok')prev.set(c.key,{...c,from:'고침-37',pBlind:c.blindAnswer,pBlindOthers:c.blindOthers});
for(const it of inp)if(!prev.has(it.key))console.log('NOPREV',it.key);
