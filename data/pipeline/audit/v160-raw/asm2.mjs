import fs from 'node:fs';
import {D,R,ROOT} from './lib.mjs';
import {inp,out,prev} from './lib2.mjs';
import {normalizeAnswer as NZ} from '../../../../shared/dist/index.js';
const J=new Map();for(let i=1;i<=4;i++)for(const j of R(D+`f${i}.out.json`))J.set(j.key,j);
const BL={A:{},B:{}};for(const [name,s] of [['qa1','A'],['qb1','B'],['qb2','B']]){const m=new Map(R(D+name+'.meta.json'));for(const r of R(D+`${name}.${s}.out.json`))BL[s][m.get(r.id)]=r}
const mech=new Map(R(D+'mech2.json').map(r=>[r.k,r]));
const OVR=fs.existsSync(D+'ovr2.json')?R(D+'ovr2.json'):{};
const cls=(r,c)=>!r?null:[c.answer,...(c.also||[])].map(NZ).includes(NZ(r.answer))?'match':r.answer==='모름'?'miss':'other';
const cards=inp.map(it=>{const k=it.key,c=out.get(k),p=prev.get(k),m=mech.get(k),j={...J.get(k)},o=OVR[k];
 if(o){Object.assign(j,o.set||{});if(o.addFlaws)j.newFlaws=[...(j.newFlaws||[]),...o.addFlaws];if(o.note)j.note=(j.note?j.note+' · ':'')+'이 창: '+o.note}
 const a=BL.A[k],b=BL.B[k];const rg=j.regrade&&m.diff.includes('question')?j.regrade:null;
 const empty=!it.fixes.length;let call=j.verdict==='ok'?null:(it.again?j.againCall||{what:(j.newFlaws||[]).map(f=>f.why).join(' / ').slice(0,120),call:'once',why:'판정자가 갈래를 적지 않아 이 창이 적음'}:null);if(empty&&j.verdict!=='ok')call={what:call?.what||'힌트가 앞 판 그대로',call:'once',why:'gpt 가 고칠 기회를 못 받았다 — 고침-36 입력의 fixes 가 빈칸(V159 의 "안 고쳐짐"이 입력에 옮겨지지 않음)'};
 const r={again:!!it.again,noFixInput:empty,againCall:call,prevAdvice:p.advice||'',key:k,chunk:c.chunk||it.chunk,status:c.status,changed:c.changed||[],gptNote:c.note||'',verdict:j.verdict,advice:j.verdict==='ok'?'':j.advice||'',fixed:j.verdict==='ok',pointed:j.pointed||[],newFlaws:j.newFlaws||[],unsureLines:[],note:j.note||'',
 unchangedCheck:`changed 밖 칸 입력과 글자 그대로(기계) · 힌트 게이트(checkHint) block ${m.block.length}`,hintOnly:m.diff.join()==='hint',questionChanged:m.diff.includes('question'),hintGate:m.block,hintClass:j.hintClass,
 grade:rg?rg.grade:p.grade,gradeWhy:rg?rg.why:p.gradeWhy,worth:rg?rg.worth:p.worth,worthKind:p.worthKind,worthWhy:p.worthWhy,carried:!rg,
 blindAnswer:a?a.answer:p.pBlind,blindOthers:a?a.others||[]:p.pBlindOthers,blindAnswerWithHint:b?b.answer:p.blindAnswerWithHint,blindOthersWithHint:b?b.others||[]:p.blindOthersWithHint,
 blindClass:a?cls(a,c):p.blindClass,blindClassWithHint:b?cls(b,c):p.blindClassWithHint,blindNew:{A:!!a,B:!!b,confA:a?.confidence||null,confB:b?.confidence||null},
 answer:{main:c.answer,also:(c.also||[]).filter(x=>!(p.drop||[]).includes(x)),spelling:p.answer?.spelling||'',note:p.answer?.note||''},smallName:!!p.smallName,adds:p.adds||[],drop:p.drop||[]};
 if(p.add)r.add=p.add;if(p.swap)r.swap=p.swap;return r});
const counts={ready:cards.filter(c=>c.status==='ready').length,ok:cards.filter(c=>c.verdict==='ok').length,fix:cards.filter(c=>c.verdict==='fix').length,need:0,again:cards.filter(c=>c.again).length,againOk:cards.filter(c=>c.again&&c.verdict==='ok').length,noFixInput:cards.filter(c=>c.noFixInput).length};
const tal=f=>{const o={};for(const c of cards){const k=f(c);o[k]=(o[k]||0)+1}return o};
fs.writeFileSync(ROOT+'data/pipeline/audit/v160-fix36.json',JSON.stringify({done:true,note:'고침-36 50장 — V159 fix · 판정자 sonnet 4 · 질문 바뀐 11장 블라인드 haiku A · 질문/힌트 바뀐 32장 B · 안 짚은 칸 글자 대조(이상 0) · 힌트 게이트 block 0 · 실 DB 겹침 0 · againCall = 두 번째 고침이 또 걸린 장의 갈래 · noFixInput = 입력 fixes 가 빈칸이라 gpt 가 손대지 않은 장',counts,cards},null,1));
console.log(counts,'hint',tal(c=>c.hintClass),'grade',tal(c=>c.grade),'worth',tal(c=>c.worth),'blindB',tal(c=>c.blindClassWithHint));
