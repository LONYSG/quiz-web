import {CH} from "./cfg.mjs";
import fs from 'node:fs'; import {normalizeAnswer as N} from '../../../../shared/dist/index.js';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const T='../../../../web-desk/tone/';const ch=CH;
const content={};for(const g of 'ABCDEFGHIJKL')for(const c of R('k'+g+'.out.json'))content[c.key]=c;
const grade=R('grade-map.json');const blind=new Map(R('blind-raw.json').map(b=>[b.key,b]));
const spell=new Map(R('spell.json').map(s=>[s.key,s]));
const BCJ=R('blindclass.json');const BC=BCJ.BC,ADD=BCJ.ADD;
const st=new Map();for(const r of R('quotecheck.json').res)st.set(r.key+'|'+r.part,r.status);for(const [k,v] of R('status-final.json'))st.set(k,v);
const MANUAL={};for(const k of ['n13682|story2','n13692|hintIdea','n13761|story3','n13761|hintIdea','n13787|story2','n13787|story3','n13787|story4','n13787|hintIdea','n13903|story3','n13904|story2','n14046|story2','n14050|story2'])MANUAL[k]='있음(직접 열어 확인 · 위키 원문/각주/그림 설명)';
for(const [k,v] of Object.entries(MANUAL))st.set(k,v);
const EXTRA={n13989:{field:'question',span:'강이나 호수나 바다에서 물에 레인을 나누지 않고 10킬로미터를 겨루는 올림픽 종목',why:'블라인드가 "오픈워터 수영"을 먼저 냄(wide) — 질문이 오픈워터 수영 전체와 구별되지 않고 인정 답에 "오픈워터 수영"이 없음("오픈워터 스위밍"만 있음)',right:'인정 답에 오픈워터 수영 추가 또는 질문을 "마라톤" 이름 단서(10킬로미터 한 종목)로 좁히기',kind:'unique'}};
const SPELLNOTE={
 n13691:'dictAlso 읽음: 사전 "홍범^십사^조(洪範十四條)"=1894년 제정한 14개 조목 정치 혁신 강령 — 같은 대상 → 맞바꿈 권함: 정답 = 홍범 십사 조(사전 표기) · 홍범 14조 = 인정 답',
 n13721:'dictAlso 읽음: 사전 "소-몰이"=소를 몰고 다니는 일 또는 그런 사람 — 다른 낱말(글자만 같음) → 맞바꾸지 않음 · 인정 답 "소몰이"는 사전의 다른 뜻과 같아 인정 답에서 빼기 권함(질문은 창법 이름 · 소몰이 창법 · 소몰이창법은 유지)',
 n13726:'dictAlso 읽음: 사전 "향소-부곡(鄕所部曲)"=향 · 소 · 부곡을 아울러 이르는 말 — 같은 대상 → 맞바꿈 권함: 정답 = 향소부곡(사전 표기) · 향·소·부곡 · 향 소 부곡 = 인정 답',
 n13727:'dictAlso 읽음: 사전 "유수 10(留守)"=고려 시대 동경·서경·남경에 두어 다스리게 하던 외관 벼슬(=유수관) — 벼슬(사람)이고 질문은 관청(유수부) → 다른 대상 · 맞바꾸지 않음 · 인정 답 "유수"는 사전 뜻이 벼슬 이름이라 인정 답에서 빼기를 약하게 권함(설계 판단) · 사전에 "유수부"는 없음(검색 0건)',
 n13741:'dictAlso 읽음: 사전 "용-수염(龍鬚髥)"=볏과의 여러해살이풀 — 다른 대상(식물) → 맞바꾸지 않음 · 인정 답 "용수염"은 풀 이름이라 인정 답에서 빼기 권함(용수당 · 龍鬚糖 의 별칭으로 쓰이나 사전상 다른 낱말 · 힌트가 "용수당"을 그대로 말하는 문제는 fix 로 따로)',
 n13841:'dictAlso 읽음: 사전 "둠즈데이^북(Domesday Book)"=1086년 윌리엄 1세가 징세 목적으로 작성한 토지 대장 — 같은 대상 → 맞바꿈 권함: 정답 = 둠즈데이 북(사전 표기) · 둠스데이 북 = 인정 답',
 n13908:'dictAlso 읽음: 사전 "어셈블리지(assemblage)"=초현실주의 미술에서 일상 용품 · 자연물을 본래 용도에서 분리해 작품에 쓰는 것(=오브제) — 질문의 아상블라주(평평한 바탕에 돌출 구성)와 같은 개념(같은 프랑스어 assemblage의 영어식 표기) → 맞바꿈 권함: 정답 = 어셈블리지(사전 표기) · 아상블라주 = 인정 답 (설계 판단: 사전 정의가 "초현실주의 미술"로 더 좁음)',
 n13925:'dictAlso 읽음: 사전 "목금1(木琴)"=실로폰 · "목금2(目今)"=눈앞에 닥친 현재 · "목금3(目禁)"=눈짓으로 금함 — 모두 다른 낱말(글자만 같음) → 맞바꾸지 않음 · 인정 답 "목금"은 사전의 다른 낱말이라 인정 답에서 빼기 권함(목금 = 木目金의 한국식 읽기이긴 함)',
 n14050:'dictAlso 읽음: 사전 "랜덤^워크(random walk)"=위치 변화에 관한 수학적 · 확률적 답을 얻는 방법 — 같은 대상 → 맞바꿈 권함: 정답 = 랜덤 워크(사전 표기) · 무작위 행보 = 인정 답 / "취보"=醉步(술에 취해 비틀거리는 걸음) · 驟步(빨리 뛰어감) — 사전 뜻은 다른 낱말 → 인정 답 "취보"는 빼기 권함(drunkard\'s walk 의 번역어로 쓰이나 사전과 다름)',
 n14084:'dictAlso 읽음: 사전 "루노호트(Lunokhod)"=소련이 달 표면에 보낸 자주식 무인 탐사기(1970년 제1호) — 시리즈 총칭이라 "루노호트 1호"보다 넓음 → 맞바꾸지 않음 · 인정 답 "루노호트"는 유지 가능(질문이 "처음 달린" 이므로 1호 구별은 정답 쪽)',
 n14126:'dictAlso 읽음: 사전 "무족-목(無足目)"=극피동물문 해삼강의 한 목 — 다른 동물(해삼) → 맞바꾸지 않음 · 인정 답 "무족목"은 사전상 해삼 무리라 인정 답에서 빼기 권함(양서류의 무족영원목 · 무족영원은 유지)'};
const cards=[];
for(const n of ch){const c=R(T+`받은것/새카드-${n}.json`);const m=R(T+`보낼것/새재료-${n}.json`);const mm=new Map(m.items.map(i=>[i.key,i]));
 for(const x of c.cards){if(x.status!=='ready')continue;const it=mm.get(x.key);const j=content[x.key];const b=blind.get(x.key);const g=grade[x.key];const sp=spell.get(x.key);
  let fixes=[...(j.fixes||[])];if(EXTRA[x.key])fixes.push(EXTRA[x.key]);
  const verdict=fixes.length?(j.verdict==='reject'?'reject':'fix'):'ok';
  const lines=[['core',it.core],...(it.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',it.hintIdea]].filter(([k,s])=>s&&s.url).map(([k])=>k);
  const bad=lines.filter(k=>{const s=st.get(x.key+'|'+k)||'?';return !/^(있음|거의)/.test(s)});
  const usedBad=bad.filter(k=>(x.used||[]).includes(k)||(k==='core')||(j.claims||[]).some(cl=>cl.by===k)||(j.unsureLines||[]).some(u=>u.line===k));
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
fs.writeFileSync('../v145-newcards.json',JSON.stringify({done:true,chunks:ch.map(String),skipped:[],note:'재료 quote 1016줄을 이 창이 기계로 받아 대조(위키는 API 본문 · 429 는 간격 두고 다시) · 못 맞춘 줄은 직접 열어 · 내용 짝짓기 sonnet 하위 12 · 블라인드 haiku 8 · 등급 · 알가치 sonnet 8(금 10 표본) · ok 32장 직접 재독 · dictAlso 11장 사전 뜻풀이 직접',cards},null,1));
const t={ok:0,fix:0,reject:0};for(const c of cards)t[c.verdict]++;console.log(cards.length,t,chunks);
const gm={};for(const c of cards){const k=c.targetGrade+'>'+c.grade;gm[k]=(gm[k]||0)+1}console.log(gm);
const wd={1:0,2:0,3:0};for(const c of cards)wd[c.worth]++;console.log('worth',wd);const bc={};for(const c of cards)bc[c.blindClass]=(bc[c.blindClass]||0)+1;console.log(bc);
console.log('smallName',cards.filter(c=>c.smallName).length);const fk={};for(const c of cards)for(const f of c.fixes)fk[f.kind]=(fk[f.kind]||0)+1;console.log(fk);
console.log('unopened used',cards.filter(c=>c.unopenedUsed.length).map(c=>c.key+':'+c.unopenedUsed.join('+')).join(' | '));console.log('unopened lines',cards.filter(c=>c.unopenedLines.length).map(c=>c.key+':'+c.unopenedLines.join(';')).join(' | '));
