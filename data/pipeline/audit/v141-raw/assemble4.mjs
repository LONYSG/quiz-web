import {CH} from "./cfg.mjs";
import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const T='../../../../web-desk/tone/';
const content={};for(const g of 'ABCDEFGHIJKL')for(const c of R('k'+g+'.out.json'))content[c.key]=c;
const grade=R('grade-map.json');const blind=new Map(R('blind-raw.json').map(b=>[b.key,b]));
const BCJ=R('blindclass.json');const BC=BCJ.BC,ADD=BCJ.ADD;
const st=new Map();for(const r of R('quotecheck.json').res)st.set(r.key+'|'+r.part,r.status);for(const [k,v] of R('status-final.json'))st.set(k,v);
const EXTRA={
 n14445:{field:'question',span:'폭발에 밀리는 힘을 이용해 캐릭터가 높이 오르는 조작',why:'재독에서 놓침(약함): 정답 이름 "로켓 점프"의 뒷 낱말 점프(= 높이 뛰어오름)를 질문이 "높이 오르는"으로 풀어 옮김 · 앞 낱말 로켓은 "폭발"로 옮김 — 이름 뜻이 곧 정답 글자(answerleak) · 정의가 곧 이름이라 피하기 어려우면 ok 로 두어도 된다',right:'"높이 오르는" 대신 "퀘이크·팀 포트리스 2 에서 널리 쓰인 이동 기술" 처럼 동작 · 게임 단서로 좁힌다',kind:'answerleak'},
 n14309:{field:'question',span:'오미자 즙에 녹두 녹말로 만든 얇은 가닥을 띄우는 전통 음료',why:'블라인드(haiku)가 "오미자 화채"를 먼저 냄(wide) — 창면은 화채의 한 갈래라 질문(오미자 즙 · 녹두 녹말 가닥 · 전통 음료)만으로는 오미자 화채 전체와 구별되지 않고 인정 답에도 "오미자 화채"가 없어 오답 처리됨 · 정답만의 단서(국수처럼 가늘게 뽑아 띄운 것 · 이름 유래 등 재료 줄)가 질문에 더 필요',right:'질문에 창면만의 단서를 더하거나(재료 줄) 인정 답에 "오미자 화채" 취급을 정한다',kind:'unique'},
 n14546:{field:'question',span:'걸음을 머뭇거린다는 뜻의 옛말이 변해 지금 이름이 된',why:'재독에서 놓침: 질문이 철쭉의 어원(양척촉 → 철쭉)을 사실처럼 묻는데 재료 story1 은 "~한다 하여 양척촉이라 하던 것이 철쭉으로 변한 것이다"(한국어 위키 · 민간 어원 성격)이고 해설은 같은 어원을 "이야기도 있습니다"로 설로 밝혔다 — 질문 · 힌트가 설에 기대면 fix(설은 해설의 것)',right:'질문은 확실한 사실(진달래와 닮은 봄꽃 · 잎 독 · 꽃 색 · 산철쭉 분포 등 core · story2 줄)로 바꾸고 어원은 해설에 설로만',kind:'legend'}};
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
  cards.push({key:x.key,chunk:String(n),researcher:n>=487?'max-sonnet':'web',verdict,blind:b.blind,blindClass:bcls,blindAnswer:b.blind,add:adds[0]||null,claims:j.claims,fixes,
   legend:!!j.legend,legendNote:j.legendNote||'',wikiOnlyBone:!!j.wikiOnlyBone,hintGate:j.hintGate||[],
   unopenedLines:bad.map(k=>k+' · '+(st.get(x.key+'|'+k)||'?').slice(0,40)),unopenedUsed:usedBad,unopenedKind:Object.fromEntries(bad.map(k=>[k,/^못 엶/.test(st.get(x.key+'|'+k)||'')?'막힘':'문장 없음'])),
   why:verdict==='ok'?'':fixes.map(f=>`[${f.field}] ${f.kind}: ${f.why}`).join(' / '),
   targetGrade:m.grade,grade:g.grade,gradeWhy:g.gradeWhy,worth:g.worth,worthKind:g.kind,worthWhy:g.worthWhy,
   answer:{main:x.answer,also,spelling:it.spelling,note:it.dictAlso?'dictAlso — 사전 뜻풀이를 직접 읽음(보고의 정답 표기 표)':''},
   note:[j.note||'',minor?'자잘한 이름':'',j.personAnswer?(j.personTier==='교과서급'?'인명 — 교과서급':'인명 — 교과서급 아님'):''].filter(Boolean).join(' · '),
   smallName:minor,smallNameWhy:minor?(g.worthWhy||''):'',person:j.personAnswer?{tier:j.personTier,why:j.personWhy}:null});}}
const chunks={};for(const c of cards){chunks[c.chunk]??={ready:0,ok:0,fix:0,reject:0};chunks[c.chunk].ready++;chunks[c.chunk][c.verdict]++}
fs.writeFileSync('../v141-newcards.json',JSON.stringify({done:true,chunks:CH.map(String),skipped:[],note:'quote 872줄 기계 대조(위키 429 는 간격 두고 재시도 · 남은 9줄 위키 원문 직접) · 내용 짝짓기 sonnet 하위 12(엄격) · 블라인드 haiku 8 · 등급 · 알가치 sonnet 8(금 10 표본) · ok 35장 직접 재독(2장 놓침 → fix 로 얹음) · dictAlso 14장 사전 뜻풀이 직접 · 487~490 quote 160줄 맥락 직접 확인',cards},null,1));
const t={ok:0,fix:0,reject:0};for(const c of cards)t[c.verdict]++;console.log(cards.length,t);console.log(chunks);
const gm={};for(const c of cards){const k=c.targetGrade+'>'+c.grade;gm[k]=(gm[k]||0)+1}console.log(gm);
const wd={1:0,2:0,3:0};for(const c of cards)wd[c.worth]++;console.log('worth',wd);const bc={};for(const c of cards)bc[c.blindClass]=(bc[c.blindClass]||0)+1;console.log(bc);
console.log('smallName',cards.filter(c=>c.smallName).length);const fk={};for(const c of cards)for(const f of c.fixes)fk[f.kind]=(fk[f.kind]||0)+1;console.log(fk);
console.log('unopened used',cards.filter(c=>c.unopenedUsed.length).map(c=>c.key).join(','));
const byR={web:{n:0,fix:0},'max-sonnet':{n:0,fix:0}};for(const c of cards){byR[c.researcher].n++;if(c.verdict!=='ok')byR[c.researcher].fix++}console.log(byR);
