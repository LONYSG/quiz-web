import fs from 'node:fs'; import {normalizeAnswer as N} from '../../../../shared/dist/index.js';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const T='../../../../web-desk/tone/';const ch=Array.from({length:6},(_,i)=>411+i);
const content={};for(const g of 'ABCD')for(const c of R('k'+g+'.out.json'))content[c.key]=c;
const grade=R('grade-map.json');const blind=new Map(R('blind-raw.json').map(b=>[b.key,b]));
const spell=new Map(R('spell.json').map(s=>[s.key,s]));
const BCJ=R('blindclass.json');const BC=BCJ.BC,ADD=BCJ.ADD;
const st=new Map();for(const r of R('quotecheck.json').res)st.set(r.key+'|'+r.part,r.status);for(const [k,v] of R('status-final.json'))st.set(k,v);
const MANUAL={'n13127|story3':'못 엶(영어 quote 가 한국어판 주소에 붙음 · 영어판 429) — 카드는 안 씀'};
for(const [k,v] of Object.entries(MANUAL))st.set(k,v);
const EXTRA={
 n13105:{field:'hint',span:'보통의 화성행 우주선도 햇빛의 압력으로 경로가 수천 킬로미터 달라질 수 있어 궤도를 계산할 때 그 힘을 반영합니다.',why:'질문이 이미 햇빛이 표면을 누르는 힘으로 나아간다고 말해, 힌트(햇빛의 압력)가 같은 사실을 되풀이 — 답에 가까워지는 새 단서가 없음(ok 재독에서 이 창이 잡음)',right:'질문에 없는 단서(story1 케플러의 혜성 꼬리 관찰 등 재료 안에서)로 바꾸기',kind:'repeat'}};
const SPELLNOTE={
 n13025:'dictAlso 읽음: 사전 "-던들" = 연결 어미(‘-었으면’) — 다른 개념(문법 어미) → 정답 맞바꾸지 않음(디른들 유지) · 인정 답 "던들"은 dirndl 의 영어식 발음 표기(같은 대상)라 유지 가능',
 n13064:'dictAlso 읽음: 사전 "베르가모트(bergamotte)" = 운향과 상록 관목, 열매 껍질에 베르가모트유 — 정답(감귤류 열매)과 같은 대상 → 맞바꿈 권함: 정답 = 베르가모트(사전 표기) · 베르가못 = 인정 답(care 의 모나르다 허브와는 다른 식물)',
 n13104:'dictAlso 읽음: 사전 "안내-렌즈(眼內lens)" = 혼탁한 수정체 대신 눈 안에 넣는 인공 렌즈 — 정답과 같은 대상 → 맞바꿈 가능(권함: 정답 = 안내렌즈 · 인공수정체 = 인정 답). 단 "인공수정체"는 사전 0건이고 일상에서 더 널리 쓰여 최종 표기는 설계 판단'};
const cards=[];
for(const n of ch){const c=R(T+`받은것/새카드-${n}.json`);const m=R(T+`보낼것/새재료-${n}.json`);const mm=new Map(m.items.map(i=>[i.key,i]));
 for(const x of c.cards){if(x.status!=='ready')continue;const it=mm.get(x.key);const j=content[x.key];const b=blind.get(x.key);const g=grade[x.key];const sp=spell.get(x.key);
  let fixes=[...(j.fixes||[])];if(EXTRA[x.key])fixes.push(EXTRA[x.key]);
  const verdict=fixes.length?(j.verdict==='reject'?'reject':'fix'):'ok';
  const lines=[['core',it.core],...(it.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',it.hintIdea]].filter(([k,s])=>s&&s.url).map(([k])=>k);
  const bad=lines.filter(k=>{const s=st.get(x.key+'|'+k)||'?';return !/^(있음|거의)/.test(s)});
  const usedBad=bad.filter(k=>(x.used||[]).includes(k)||(k==='core'));
  const adds=ADD[x.key]||[];let also=[...new Set([...(x.also||[]),...adds])].filter(a=>a!==x.answer);
  const bcls=b.cls==='match'?'match':(BC[x.key]||'miss');
  const minor=!!j.minor||(m.grade>=4&&g.worth<=1);
  cards.push({key:x.key,chunk:String(n),verdict,blind:b.blind,blindClass:bcls,blindAnswer:b.blind,add:adds[0]||null,claims:j.claims,fixes,
   legend:!!j.legend,legendNote:j.legendNote||'',wikiOnlyBone:!!j.wikiOnlyBone,
   unopenedLines:bad.map(k=>k+' · '+(st.get(x.key+'|'+k)||'?').slice(0,40)),unopenedUsed:usedBad,unopenedKind:Object.fromEntries(bad.map(k=>[k,/^못 엶/.test(st.get(x.key+'|'+k)||'')?'막힘':'문장 없음'])),
   why:verdict==='ok'?'':fixes.map(f=>`[${f.field}] ${f.kind}: ${f.why}`).join(' / '),
   targetGrade:m.grade,grade:g.grade,gradeWhy:g.gradeWhy,worth:g.worth,worthKind:g.kind,worthWhy:g.worthWhy,
   answer:{main:x.answer,also,spelling:it.spelling,dictHits:sp?.dict,wikiSeen:sp?Object.fromEntries(Object.entries(sp.wiki).map(([k,v])=>[k,v.exists?(v.redirectedFrom?'→'+v.title:'있음'):'없음'])):{},note:SPELLNOTE[x.key]||'사전 검색 결과 건수는 자동 조회(직접 읽은 것 아님) → 위키 한국어판 제목 기준'},
   note:[j.note||'',minor?'자잘한 이름':'',j.personAnswer?(j.personTier==='교과서급'?'인명 — 교과서급':'인명 — 교과서급 아님'):''].filter(Boolean).join(' · '),
   smallName:minor,smallNameWhy:minor?(g.worthWhy||''):'',person:j.personAnswer?{tier:j.personTier,why:j.personWhy}:null});}}
const chunks={};for(const c of cards){chunks[c.chunk]??={ready:0,ok:0,fix:0,reject:0};chunks[c.chunk].ready++;chunks[c.chunk][c.verdict]++}
fs.writeFileSync('../v135-newcards.json',JSON.stringify({done:true,chunks:ch.map(String),skipped:[],note:'재료 quote 283줄을 이 창이 기계로 받아 대조(위키는 API 본문 · 429 는 간격 두고 다시) · 못 맞춘 줄은 직접 열어 · 내용 짝짓기 sonnet 하위 4 · 블라인드 haiku 4 · 등급 · 알가치 sonnet 4(금 10 표본) · ok 15장 직접 재독 · dictAlso 3장 사전 뜻풀이 직접',cards},null,1));
const t={ok:0,fix:0,reject:0};for(const c of cards)t[c.verdict]++;console.log(cards.length,t,chunks);
const gm={};for(const c of cards){const k=c.targetGrade+'>'+c.grade;gm[k]=(gm[k]||0)+1}console.log(gm);
const wd={1:0,2:0,3:0};for(const c of cards)wd[c.worth]++;console.log('worth',wd);const bc={};for(const c of cards)bc[c.blindClass]=(bc[c.blindClass]||0)+1;console.log(bc);
console.log('smallName',cards.filter(c=>c.smallName).length);const fk={};for(const c of cards)for(const f of c.fixes)fk[f.kind]=(fk[f.kind]||0)+1;console.log(fk);
console.log('unopened used',cards.filter(c=>c.unopenedUsed.length).map(c=>c.key+':'+c.unopenedUsed.join('+')).join(' | '));console.log('unopened lines',cards.filter(c=>c.unopenedLines.length).map(c=>c.key+':'+c.unopenedLines.join(';')).join(' | '));
