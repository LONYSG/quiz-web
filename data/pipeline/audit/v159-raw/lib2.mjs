import {R,ROOT} from './lib.mjs';
export const inp=R(ROOT+'web-desk/tone/보낼것/새카드-고침-35.json').items;
export const out=new Map(R(ROOT+'web-desk/tone/받은것/새카드-고침-35.json').cards.map(c=>[c.key,c]));
export const prev=new Map(R(ROOT+'data/pipeline/audit/v158-newcards.json').cards.map(c=>[c.key,c]));
