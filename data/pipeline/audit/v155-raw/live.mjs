import {inp,out,R} from './lib.mjs';
const live=R('../v154-raw/live-answers.json').rows;
const {normalizeAnswer}=await import('../../../../shared/dist/normalize.js');
const n=normalizeAnswer;
const L=new Map();for(const[id,t,m]of live){const k=n(t);if(!L.has(k))L.set(k,[]);L.get(k).push([id,t,m])}
const v154=R('../v154-newcards.json').cards.filter(c=>c.verdict==='ok');
const O=new Map();for(const c of v154)for(const t of [c.answer.main,...(c.answer.also||[]),...(c.adds||[])]){const k=n(t);O.set(k,[c.key,t])}
for(const c of out.values()){for(const t of [c.answer,...(c.also||[])]){const k=n(t);if(L.has(k))console.log('LIVE',c.key,t,JSON.stringify(L.get(k)));if(O.has(k)&&O.get(k)[0]!==c.key)console.log('V154ok',c.key,t,O.get(k))}}
console.log('normalizer',normalizeAnswer?'shared':'local',live.length);
