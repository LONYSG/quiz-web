import {PARTS} from "./cfg.mjs";
import fs from 'node:fs';import {normalizeAnswer as N} from '../../../../shared/dist/index.js';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const T='../../../../web-desk/tone/';
const OV=fs.existsSync('overrides150.json')?R('overrides150.json'):{};
const ex=(k)=>OV[k]||{};
const NJ={A:6,B:6,C:5},NG={A:5,B:5,C:4};
const content={};for(const P of 'ABC')for(let i=1;i<=NJ[P];i++){const f=`k${P}${i}.out.json`;if(!fs.existsSync(f)){console.log('빠짐',f);continue}for(const c of R(f))content[c.key]=c}
const grade=new Map();for(const P of 'ABC')for(let i=1;i<=NG[P];i++){const f=`g${P}${i}.out.json`;if(!fs.existsSync(f)){console.log('빠짐',f);continue}const meta=R(`g${P}${i}.meta.json`);const map=new Map(meta.cards.map(c=>[c.key,c.card]));for(const r of R(f)){const card=map.get(r.key);if(card)grade.set(card,r)}}
const bA=new Map(R('blindA-raw.json').map(b=>[b.key,b])),bB=new Map(R('blindB-raw.json').map(b=>[b.key,b]));
const BC=R('blindclass150.json');
const st=new Map();for(const r of R('quotecheck.json').res)st.set(r.key+'|'+r.part,r.status);for(const [k,v] of R('status-final.json'))st.set(k,v);
const live=R('live-answers.json');const lq=new Map();for(const [id,t] of live.rows){const k=N(t);if(!lq.has(k))lq.set(k,[]);lq.get(k).push(id)}
const RE=new Set('n15926 n15927 n15650 n15742 n16003 n16043 n16066 n16229 n16263 n15964 n15965 n15867 n15929 n15584 n15522 n15526 n15542 n15546 n15562 n15567'.split(' '));for(const f of ['kA6','kB4','kC5'])for(const k of R(f+'.meta.json').keys)RE.add(k.key);const hb=new Map();// checkHint block
{const {checkHint}=await import('../../../../scripts/hint-check.mjs');for(const P of 'ABC')for(const n of PARTS[P])for(const x of R(T+`받은것/새카드-${n}.json`).cards){if(x.status!=='ready')continue;try{const r=checkHint({hint:x.hint,answer:x.answer,variants:x.also||[],question:x.question,explanation:x.explanation});if(r&&r.block&&r.block.length)hb.set(x.key,r.block)}catch(e){}}}
const OUT={A:[],B:[],C:[]};const missing=[];
for(const P of 'ABC')for(const n of PARTS[P]){const c=R(T+`받은것/새카드-${n}.json`);const m=R(T+`보낼것/새재료-${n}.json`);const mm=new Map(m.items.map(i=>[i.key,i]));
 for(const x of c.cards){if(x.status!=='ready')continue;const it=mm.get(x.key);const j=content[x.key];const g=grade.get(x.key);if(!j||!g){missing.push(x.key);continue}
  const o=ex(x.key);
  let fixes=[...(j.fixes||[])].filter((f,i)=>!(o.dropFix||[]).includes(f.kind+'/'+f.field));
  if(hb.has(x.key)&&!fixes.some(f=>f.kind==='hintblock'||(f.field==='hint'&&f.kind==='answerleak')))fixes.push({field:'hint',span:x.hint,why:'힌트 게이트(checkHint block): '+JSON.stringify(hb.get(x.key)),right:'힌트에서 그 낱말(조각)을 빼거나 다른 말로 바꾼다',kind:'hintblock'});
  for(const f of (o.fixes||[]))fixes.push(f);
  const verdict=fixes.length?(j.verdict==='reject'?'reject':'fix'):'ok';
  const lines=[['core',it.core],...(it.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',it.hintIdea]].filter(([k,s])=>s&&s.url).map(([k])=>k);
  const bad=lines.filter(k=>{const s=st.get(x.key+'|'+k)||'?';return !/^(있음|거의)/.test(s)});
  const a=bA.get(x.key),b=bB.get(x.key);
  const ca=a.cls==='match'?'match':(BC.A[x.key]||'miss'),cb=b.cls==='match'?'match':(BC.B[x.key]||'miss');
  const adds=[];for(const [bb,cc] of [[a,ca],[b,cb]])if(cc==='same'){const t=bb.got.replace(/\([^)]*\)/g,'').trim();const k=N(t);if(k&&!adds.includes(t)&&![x.answer,...(x.also||[])].map(N).includes(k)){const h=lq.get(k);adds.push(t);if(h)console.log('ADD 겹침',x.key,t,h)}}
  const addRec=(o.adds!==undefined?o.adds:adds);const dropRec=o.drop||[];
  const minor=!!j.minor||g.worth<=1;
  OUT[P].push({key:x.key,chunk:String(n),researcher:P==='C'?'max-sonnet':'web',verdict,blind:a.got,blindClass:ca,blindAnswer:a.got,blindOthers:a.others,blindAnswerWithHint:b.got,blindOthersWithHint:b.others,blindClassWithHint:cb,blindReadable:a.read,add:addRec[0]||null,adds:addRec,drop:dropRec,swap:o.swap||null,claims:j.claims,fixes,
   legend:!!j.legend,legendNote:j.legendNote||'',wikiOnlyBone:!!j.wikiOnlyBone,hintGate:[...new Set([...(j.hintGate||[]),...((hb.get(x.key)||[]).map(z=>z.frag))])],garble:o.garble||j.garble||[],
   unopenedLines:bad.map(k=>k+' · '+(st.get(x.key+'|'+k)||'?').slice(0,40)),unsureLines:j.unsureLines||[],
   why:verdict==='ok'?'':fixes.map(f=>`[${f.field}] ${f.kind}: ${f.why}`).join(' / '),
   targetGrade:m.grade,grade:g.grade,gradeWhy:g.gradeWhy,worth:g.worth,worthKind:g.kind,worthWhy:g.worthWhy,
   answer:{main:x.answer,also:x.also||[],spelling:it.spelling,note:it.dictAlso?'dictAlso '+JSON.stringify(it.dictAlso):''},
   note:[j.note||'',o.note||'',minor?'자잘한 이름':''].filter(Boolean).join(' · '),smallName:minor,smallNameWhy:minor?(g.worthWhy||''):'',person:j.personAnswer?{tier:j.personTier,why:j.personWhy}:null,sub:it.sub,reread:verdict==='ok'&&RE.has(x.key)})}}
console.log('missing',missing.length,missing.join(' '));
const NOTE={A:'quote 기계 대조(A 포함 전체 2037줄: 있음 1997 · 거의 31 · 없음 3 · 못 엶 6 — 거의 · 없음은 각주 표시를 걷고 직접 대조해 전부 있음 · 못 엶 6은 unopened) · 내용 판정 sonnet · 블라인드 haiku A(질문만) B(질문+힌트) · 등급 · 알가치 sonnet(금 10 표본 섞음) · 힌트 게이트 checkHint · 사전 직접 읽음 · ok 재독',B:'(A 와 같음)',C:'(A 와 같음)'};
for(const P of 'ABC'){const cards=OUT[P];const t={ok:0,fix:0,reject:0};for(const c of cards)t[c.verdict]++;
 fs.writeFileSync(`../v150-newcards-${P.toLowerCase()}.json`,JSON.stringify({done:!!process.env.DONE,chunks:PARTS[P].map(String),skipped:[],note:NOTE[P],cards},null,1));
 console.log(P,cards.length,t,(t.fix/cards.length*100).toFixed(1)+'%')}
