import {CH} from "./cfg.mjs";
import fs from 'node:fs'; import {normalizeAnswer as N} from '../../../../shared/dist/index.js';
const live=JSON.parse(fs.readFileSync('live-answers.json','utf8'));const lq=new Map();for(const [id,t,p] of live.rows){const k=N(t);if(!lq.has(k))lq.set(k,[]);lq.get(k).push('#'+id+(p?'대표':'인정')+':'+t)}
const ADD=JSON.parse(fs.readFileSync('blindclass.json','utf8')).ADD;
const T='../../../../web-desk/tone/받은것/';const mine=new Map();for(const n of CH)for(const x of JSON.parse(fs.readFileSync(T+`새카드-${n}.json`,'utf8').replace(/^﻿/,'')).cards)for(const a of [x.answer,...(x.also||[])])mine.set(N(a),x.key);
for(const [k,adds] of Object.entries(ADD))for(const a of adds){const h=lq.get(N(a));const m=mine.get(N(a));console.log(k,a,h?'LIVE '+h.slice(0,3).join(','):'live-없음',m&&m!==k?'내묶음 '+m:'')}
