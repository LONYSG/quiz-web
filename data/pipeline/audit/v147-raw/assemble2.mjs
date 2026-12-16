import {CH} from "./cfg.mjs";
import fs from 'node:fs'; import {normalizeAnswer as N} from '../../../../shared/dist/index.js';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const T='../../../../web-desk/tone/';const ch=CH;
const content={};for(const g of 'ABCDEFGHIJKL')for(const c of R('k'+g+'.out.json'))content[c.key]=c;
const grade=R('grade-map.json');const blind=new Map(R('blind-raw.json').map(b=>[b.key,b]));
const spell=new Map(R('spell.json').map(s=>[s.key,s]));
const BCJ=R('blindclass.json');const BC=BCJ.BC,ADD=BCJ.ADD;
const st=new Map();for(const r of R('quotecheck.json').res)st.set(r.key+'|'+r.part,r.status);for(const [k,v] of R('status-final.json'))st.set(k,v);
const MANUAL={'n13164|hintIdea':'있음(직접 열어 확인)','n13165|story1':'있음(직접 열어 확인)','n13430|story2':'있음(직접 열어 확인 · 그림 설명)'};
for(const [k,v] of Object.entries(MANUAL))st.set(k,v);
const EXTRA={
 n13503:{field:'explanation',span:'베이글을 기록한 선수가 그 세트에서 게임은 물론 포인트도 하나도 내주지 않았다면 ‘골든 세트’라고 부릅니다.',why:'해설 전체가 곁 용어 골든 세트 설명이라 주인공이 정답(베이글)이 아니고, 이름의 유래(별명)는 힌트에만 있어 해설이 이야기를 끝맺지 않음(ok 재독에서 이 창이 잡음)',right:'베이글(0 게임) 자체의 이야기로 바꾸기(재료 story 안에서)',kind:'form'}};
const SPELLNOTE={
 n13267:'dictAlso 읽음: 사전 "명이"=소 장수 은어(이백 냥)·명이괘(周易) — 다른 낱말 / "산마늘"=백합과 풀(같은 식물) → 맞바꾸지 않음(질문이 이름 유래 명(命)이를 묻는데 산마늘은 식물 이름) · 인정 답 산마늘은 유지 · "명이"는 사전상 다른 낱말이나 울릉도에서 이 나물의 줄임으로 쓰여 유지 가능',
 n13287:'dictAlso 읽음: 사전 "팔종성-가족용법"=훈민정음 해례 종성해의 원리(종성에는 팔종성으로 충분) — 질문의 15세기 표기법 팔종성법과 거의 같은 개념이나 원리 ↔ 표기법으로 가름 → 맞바꿈 권하지 않음(보류 · 설계 판단) · 인정 답 유지',
 n13289:'dictAlso 읽음: 사전 "천지인"=하늘·땅·사람(=천지인삼재) — 다른 개념(일반어) → 맞바꾸지 않음 · 인정 답 "천지인"은 입력 방식 맥락에서는 허용해도 사전상 다른 낱말',
 n13325:'dictAlso 읽음: 사전 "부신"은 동음이의 5(阜新·訃信·負薪·副腎·符信) 가운데 「부신5(符信)」「역사」=나뭇조각·종이에 글자를 기록하고 증인을 찍은 뒤 두 조각으로 쪼개어 한 조각씩 나눠 가졌다가 맞춰 증거로 삼던 물건 — 같은 대상 → 맞바꿈 가능(약한 권함: 정답 = 부신 · 탤리 스틱 = 인정). 단 질문이 중세 유럽 막대이고 부신은 동음이의가 많아 설계 판단',
 n13328:'dictAlso 읽음: 사전 "위스키 폭동(whiskey暴動)"=1792·1794 위스키 소비세에 맞선 펜실베이니아 농민 폭동, 워싱턴이 무력 진압 — 같은 대상 → 맞바꿈 권함: 정답 = 위스키 폭동(사전 표기) · 위스키 반란(위키 표기) = 인정 답',
 n13346:'dictAlso 읽음: 사전 "잠잠(潛潛)"=‘잠잠하다’의 어근 — 다른 낱말(글자만 같음) → 맞바꾸지 않음 · 인정 답 "잠잠"은 샘 이름 Zamzam 의 약칭이나 사전과 다른 말이라 유지는 맥락에만 의존',
 n13365:'dictAlso 읽음: 사전 "카라반사라이(karavan sarai)"=중세기 중앙아시아·서남아시아 상인들의 숙박소 — 같은 대상 → 맞바꿈 권함: 정답 = 카라반사라이(사전 표기) · 캐러밴서라이(위키 표기) = 인정 답',
 n13424:'dictAlso 읽음: 사전 "쇼파"=「소파」(가구)의 비표준 표기 — 다른 개념 → 맞바꾸지 않음 · 인정 답 "쇼파"는 소파를 뜻하는 말이라 인정 답에서 빼기 권함(쇼파르의 줄임으로 받으면 가구 답이 정답 처리됨)',
 n13427:'dictAlso 읽음: 사전 "만부(萬夫)"=수많은 사내 — 다른 낱말(글자만 같음) → 맞바꾸지 않음 · 인정 답 "만부"는 사전의 다른 낱말과 같아 빼기 권함(만화 부호 · 漫符 · manpu 는 유지)',
 n13430:'dictAlso 읽음: 사전 "스플래시(splash)"=『체육』 보트 경기에서 노를 넣고 뺄 때 일어나는 물보라 — 다른 개념 → 맞바꾸지 않음 · 인정 답 "스플래시"는 사전상 보트 용어와 같은 글자라 빼기 권함',
 n13444:'dictAlso 읽음: 사전 "경신-수야(庚申守夜)"=섣달 중의 경신에 해당하는 날 밤을 새우는 도교 풍습 — 수경신(守庚申)과 같은 풍습(사전 정의는 섣달 한정으로 더 좁음) → 맞바꿈 가능(약함 · 설계 판단: 정답 = 경신수야 · 수경신 = 인정)',
 n13448:'dictAlso 읽음: 사전 "공통어(共通語)"=여러 다른 종족이나 민족 사이에서 두루 쓰는 말 — 링구아 프랑카의 일반 개념과 같으나 링구아 프랑카는 지중해 피진의 고유 이름이기도 하고 해설이 그 이름을 다룸 → 맞바꾸지 않음 · 인정 답 "공통어"는 질문(국제적인 용어) 맥락에서 유지 가능',
 n13526:'dictAlso 읽음: 사전 "파울리의^배타^원리"=양자 역학의 기본 원리 — 같은 법칙(전자 둘이 같은 양자 상태를 취할 수 없음 · ≒파울리의 원리) → 맞바꿈 권함: 정답 = 파울리의 배타원리(사전 표기) · 파울리 배타 원리 = 인정 답',
 n13567:'dictAlso 읽음: 사전 "솔로"=solo(독주) · Solo(수라카르타) — 다른 낱말 → 맞바꾸지 않음 · 인정 답 "솔로"는 개 품종과 무관한 사전 낱말이라 인정 답에서 빼기 권함(Xolo 의 약칭이라면 질문에 〈코코〉 · 멕시코가 있어 구별되나 사전상 오답과 겹침)',
 n13623:'dictAlso 읽음: 사전 "식분(蝕分)"=일식·월식 때 가려진 정도 — 다른 낱말(동음이의 · 食糞과 다름) → 맞바꾸지 않음 · 인정 답 "식분"은 사전의 다른 낱말과 같아 빼기 권함(질문 맥락에서는 구별되나 사전상 오답)',
 n13627:'dictAlso 읽음: 사전 "혈연^선택(血緣選擇)"=근연 개체 간 형질이 직계 이외 근연자의 생존·번식에 유리하게 작용하는 진화 과정(일벌 이타 행동 예) — 같은 대상(kin selection) → 맞바꿈 권함: 정답 = 혈연 선택(사전 표기) · 친족 선택(위키 표기) = 인정 답'};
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
fs.writeFileSync('../v147-newcards.json',JSON.stringify({done:true,chunks:ch.map(String),skipped:[],note:'재료 quote 890줄을 이 창이 기계로 받아 대조(위키는 API 본문 · 429 는 간격 두고 다시) · 못 맞춘 줄은 직접 열어 · 내용 짝짓기 sonnet 하위 12 · 블라인드 haiku 8 · 등급 · 알가치 sonnet 8(금 10 표본) · ok 34장 직접 재독 · dictAlso 16장 사전 뜻풀이 직접',cards},null,1));
const t={ok:0,fix:0,reject:0};for(const c of cards)t[c.verdict]++;console.log(cards.length,t,chunks);
const gm={};for(const c of cards){const k=c.targetGrade+'>'+c.grade;gm[k]=(gm[k]||0)+1}console.log(gm);
const wd={1:0,2:0,3:0};for(const c of cards)wd[c.worth]++;console.log('worth',wd);const bc={};for(const c of cards)bc[c.blindClass]=(bc[c.blindClass]||0)+1;console.log(bc);
console.log('smallName',cards.filter(c=>c.smallName).length);const fk={};for(const c of cards)for(const f of c.fixes)fk[f.kind]=(fk[f.kind]||0)+1;console.log(fk);
console.log('unopened used',cards.filter(c=>c.unopenedUsed.length).map(c=>c.key+':'+c.unopenedUsed.join('+')).join(' | '));console.log('unopened lines',cards.filter(c=>c.unopenedLines.length).map(c=>c.key+':'+c.unopenedLines.join(';')).join(' | '));
