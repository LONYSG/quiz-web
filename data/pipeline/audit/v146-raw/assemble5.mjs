import {CH} from "./cfg.mjs";
import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const T='../../../../web-desk/tone/';
const content={};for(const g of 'ABCDEF')for(const c of R('k'+g+'.out.json'))content[c.key]=c;
const grade=R('grade-map.json');const blind=new Map(R('blind-raw.json').map(b=>[b.key,b]));
const BCJ=R('blindclass.json');const BC=BCJ.BC,ADD=BCJ.ADD;
const st=new Map();for(const r of R('quotecheck.json').res)st.set(r.key+'|'+r.part,r.status);for(const [k,v] of R('status-final.json'))st.set(k,v);
const EXTRA={
 n14642:{field:'explanation',span:'드레스덴의 교회 프라우엔키르헤는 폐허가 된 채 약 50년 동안 전쟁 기념물로 남아 있었습니다',why:'재독에서 놓침(약함): 해설의 주인공이 정답(드레스덴)이 아니라 교회 프라우엔키르헤이고 그 이름에 한마디 풀이도 없다 — 질문의 "보석 상자"(바로크 · 로코코 도심)와 이어지는 이야기가 없음',right:'도시 드레스덴 자체의 이야기(재료 hintIdea 의 작센 통치자 거처 · core 의 별칭)로 채우거나, 교회를 쓰려면 "드레스덴의 대표 교회"로 먼저 풀이를 붙인다',kind:'form'},
 n14646:{field:'question',span:'에티오피아 고원 동쪽에 있으며 연평균 기온으로 따졌을 때 지구에서 가장 더운 곳',why:'블라인드(haiku)가 "달롤"을 냄(near) — 달롤은 다나킬 함몰지 한가운데의 화산 · 마을이고(재료 story3) 연평균 기온 기록 이야기로 흔히 불려 질문(함몰지 "곳")만으로는 같이 맞게 읽힌다(약함 · 달롤은 인정 답에 얹지 않는다)',right:'질문을 "해수면보다 낮은 지대" 처럼 함몰지(분지) 단위로 좁히거나 힌트의 125m 를 앞으로',kind:'unique'}};
const cards=[];
for(const n of CH){const c=R(T+`받은것/새카드-${n}.json`);const m=R(T+`보낼것/새재료-${n}.json`);const mm=new Map(m.items.map(i=>[i.key,i]));
 for(const x of c.cards){if(x.status!=='ready')continue;const it=mm.get(x.key);const j=content[x.key];const b=blind.get(x.key);const g=grade[x.key];
  let fixes=[...(j.fixes||[])];if(EXTRA[x.key])fixes.push(EXTRA[x.key]);
  const verdict=fixes.length?(j.verdict==='reject'?'reject':'fix'):'ok';
  const lines=[['core',it.core],...(it.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',it.hintIdea]].filter(([k,s])=>s&&s.url).map(([k])=>k);
  const bad=lines.filter(k=>{const s=st.get(x.key+'|'+k)||'?';return !/^(있음|거의)/.test(s)});
  const usedBad=bad.filter(k=>(x.used||[]).includes(k)||(k==='core')||(j.claims||[]).some(cl=>cl.by===k)||(j.unsureLines||[]).some(u=>u.line===k));
  const adds=ADD[x.key]||[];let also=[...new Set([...(x.also||[]),...adds])].filter(a=>a!==x.answer);
  const bcls=b.cls==='match'?'match':(BC[x.key]||'miss');
  const minor=!!j.minor||(m.grade>=4&&g.worth<=1);
  cards.push({key:x.key,chunk:String(n),researcher:'max-sonnet',verdict,blind:b.blind,blindClass:bcls,blindAnswer:b.blind,add:adds[0]||null,claims:j.claims,fixes,
   legend:!!j.legend,legendNote:j.legendNote||'',wikiOnlyBone:!!j.wikiOnlyBone,hintGate:j.hintGate||[],
   unopenedLines:bad.map(k=>k+' · '+(st.get(x.key+'|'+k)||'?').slice(0,40)),unopenedUsed:usedBad,unopenedKind:Object.fromEntries(bad.map(k=>[k,/^못 엶/.test(st.get(x.key+'|'+k)||'')?'막힘':'문장 없음'])),
   why:verdict==='ok'?'':fixes.map(f=>`[${f.field}] ${f.kind}: ${f.why}`).join(' / '),
   targetGrade:m.grade,grade:g.grade,gradeWhy:g.gradeWhy,worth:g.worth,worthKind:g.kind,worthWhy:g.worthWhy,
   answer:{main:x.answer,also,spelling:it.spelling,note:it.dictAlso?'dictAlso — 사전 뜻풀이를 직접 읽음(보고의 정답 표기 표)':''},
   note:[j.note||'',minor?'자잘한 이름':'',j.personAnswer?(j.personTier==='교과서급'?'인명 — 교과서급':'인명 — 교과서급 아님'):''].filter(Boolean).join(' · '),
   smallName:minor,smallNameWhy:minor?(g.worthWhy||''):'',person:j.personAnswer?{tier:j.personTier,why:j.personWhy}:null});}}
const chunks={};for(const c of cards){chunks[c.chunk]??={ready:0,ok:0,fix:0,reject:0};chunks[c.chunk].ready++;chunks[c.chunk][c.verdict]++}
fs.writeFileSync('../v146-newcards.json',JSON.stringify({done:true,chunks:CH.map(String),skipped:[],note:'quote 444줄 기계 대조(위키 429 111줄은 간격 두고 재시도 · 남은 2줄 원문 직접) · 내용 짝짓기 sonnet 하위 6(엄격 · 15장씩) · 블라인드 haiku 4(8 묶음) · 등급 · 알가치 sonnet 8(금 10 표본) · ok 19장 직접 재독(2장 놓침 → fix 로 얹음) · dictAlso 14장 사전 뜻풀이 직접 · 힌트 게이트 checkHint 90장',cards},null,1));
const t={ok:0,fix:0,reject:0};for(const c of cards)t[c.verdict]++;console.log(cards.length,t);console.log(chunks);
const gm={};for(const c of cards){const k=c.targetGrade+'>'+c.grade;gm[k]=(gm[k]||0)+1}console.log(gm);
const wd={1:0,2:0,3:0};for(const c of cards)wd[c.worth]++;console.log('worth',wd);const bc={};for(const c of cards)bc[c.blindClass]=(bc[c.blindClass]||0)+1;console.log(bc);
console.log('smallName',cards.filter(c=>c.smallName).length);const fk={};for(const c of cards)for(const f of c.fixes)fk[f.kind]=(fk[f.kind]||0)+1;console.log(fk);
console.log('unopened used',cards.filter(c=>c.unopenedUsed.length).map(c=>c.key).join(','));
const byR={web:{n:0,fix:0},'max-sonnet':{n:0,fix:0}};for(const c of cards){byR[c.researcher].n++;if(c.verdict!=='ok')byR[c.researcher].fix++}console.log(byR);
