import fs from 'node:fs';
export const R=(p)=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8').replace(/^\uFEFF/,''));
export const inp=R('../../../../web-desk/tone/보낼것/새카드-고침-33.json').items;
export const out=new Map(R('../../../../web-desk/tone/받은것/새카드-고침-33.json').cards.map(c=>[c.key,c]));
