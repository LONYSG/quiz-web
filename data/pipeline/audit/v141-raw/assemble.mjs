import {CH} from "./cfg.mjs";
import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const ch=Array.from({length:19},(_,i)=>392+i);
const target={};for(const n of ch)target[n]=JSON.parse(fs.readFileSync(`../../../../web-desk/tone/보낼것/새재료-${n}.json`,"utf8").replace(/^﻿/,"")).grade;
const content={};for(const g of 'ABCD')for(const c of R('k'+g+'.out.json'))content[c.key]=c;
const grade=R('grade-map.json');const blind=new Map(R('blind-raw.json').map(b=>[b.key,b]));
const spell=new Map(R('spell.json').map(s=>[s.key,s]));
const open=[];const BLOCK=new Set([]);

// ---- quote 줄 최종 상태
const st=new Map();for(const r of R('quotecheck.json').res)st.set(r.key+'|'+r.part,r.status);for(const [k,v] of R('status-final.json'))st.set(k,v);
const rt=[];

const WIKIOK=['n12344|story4'];
for(const k of WIKIOK)st.set(k,'있음(이 창이 페이지 본문과 뜻으로 대조)');
for(const o of open)if(o.result==='있음')st.set(o.id,'있음(직접 · '+(o.copied||'').slice(0,40)+')');

// ---- 블라인드 분류 · 인정 답 추가 후보
const BCJ=R('blindclass.json');const BC=BCJ.BC;
const ADD=BCJ.ADD;
// ---- 판정 보태기(블라인드로 이 창이 더함)
const EXTRA={};
// ---- 정답 표기 손질
Object.assign(EXTRA,JSON.parse(fs.readFileSync('extra2.json','utf8')));
const MAIN={n12324:{main:'서사 연극',also:['서사극','epic theatre','Epic theatre','episches Theater']},n12347:{main:'와와 페달',also:['wah-wah pedal','wah pedal','크라이 베이비','와우 페달']},n12484:{main:'연고지 제도',also:['지역 연고제','광역연고제','프로야구 연고제','연고지제']},n12521:{main:'올스파이스',also:['allspice','자메이카 후추','Pimenta dioica']}};
const SPELLNOTE={n12324:'dictAlso 읽음: 표준국어대사전 "서사^연극" = 브레히트의 이론 — 같은 대상 → 정답을 사전 표기로 · 서사극은 인정 답(권함)',n12347:'dictAlso 읽음: 사전 "와와" = 웃거나 떠드는 소리(부사) — 다른 개념 → 바꾸지 않고 인정 답에서도 뺌',n12484:'dictAlso 읽음: 사전 "연고제" = 軟膏劑(약학 · 연고 형태 제제) — 다른 개념 → 바꾸지 않고 인정 답에서 뺌',n12521:'dictAlso 읽음: 사전 "올스파이스나무" = 나무(도금양과 상록 교목) — 향신료를 묻는 정답과 일부만 겹침 → 바꾸지 않고 인정 답에서 뺌'};

const NOTES={n9529:''};
const cards=[];
for(const n of ch){const c=R(`../../../../web-desk/tone/받은것/새카드-${n}.json`);const m=R(`../../../../web-desk/tone/보낼것/새재료-${n}.json`);const mm=new Map(m.items.map(i=>[i.key,i]));
 for(const x of c.cards){if(x.status!=='ready')continue;const it=mm.get(x.key);const j=content[x.key];const b=blind.get(x.key);const g=grade[x.key];const sp=spell.get(x.key);
  let fixes=[...(j.fixes||[])];if(EXTRA[x.key])fixes.push(EXTRA[x.key]);
  const verdict=fixes.length?(j.verdict==='reject'?'reject':'fix'):'ok';
  // 못 연 줄
  const lines=[['core',it.core],...(it.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',it.hintIdea]].filter(([k,s])=>s&&s.url).map(([k])=>k);
  const bad=lines.filter(k=>{const s=st.get(x.key+'|'+k)||'?';return !/^(있음|거의)/.test(s)});
  const usedBad=bad.filter(k=>(x.used||[]).includes(k)||k==='core');
  let main=x.answer,also=[...(x.also||[])];
  if(MAIN[x.key]){main=MAIN[x.key].main;also=MAIN[x.key].also}
  else if(ADD[x.key])also=[...new Set([...also,ADD[x.key]])];
  const minor=!!j.minor||(target[n]>=4&&g.worth<=1);
  cards.push({key:x.key,chunk:String(n),verdict,blind:b.given,blindClass:b.exact?'match':(BC[x.key]||'miss'),blindAnswer:b.given,add:ADD[x.key]||null,claims:j.claims,fixes,
   legend:!!j.legend,legendNote:j.legendNote||'',wikiOnlyBone:!!j.wikiOnlyBone,
   unopenedLines:bad.map(k=>k+' · '+(st.get(x.key+'|'+k)||'?').slice(0,30)),unopenedUsed:usedBad,unopenedKind:Object.fromEntries(bad.map(k=>[k,(/^못 엶/.test(st.get(x.key+"|"+k)||"")||BLOCK.has(x.key+"|"+k))?"막힘":"문장 없음"])),
   why:verdict==='ok'?'':fixes.map(f=>`[${f.field}] ${f.kind}: ${f.why}`).join(' / '),
   targetGrade:target[n],grade:g.grade,gradeWhy:g.gradeWhy,worth:g.worth,worthKind:g.kind,worthWhy:g.worthWhy,
   answer:{main,also:also.filter(a=>a!==main),spelling:it.spelling,dictHits:sp.dict,wikiSeen:Object.fromEntries(Object.entries(sp.wiki).map(([k,v])=>[k,v.exists?(v.redirectedFrom?'→'+v.title:'있음'):'없음'])),note:SPELLNOTE[x.key]||'사전 검색 결과 건수는 자동 조회(직접 읽은 것 아님) → 위키 한국어판 제목 기준'},
   note:[j.note||'',(NOTES[x.key]||''),minor?'자잘한 이름':'',j.personAnswer?(j.personTier==='교과서급'?'인명 — 교과서급':'인명 — 교과서급 아님'):''].filter(Boolean).join(' · '),
   smallName:minor,smallNameWhy:minor?(g.worthWhy||''):'',
   person:j.personAnswer?{tier:j.personTier,why:j.personWhy}:null});}}
const chunks={};for(const c of cards){chunks[c.chunk]??={ready:0,ok:0,fix:0,reject:0};chunks[c.chunk].ready++;chunks[c.chunk][c.verdict]++}
fs.writeFileSync('../v141-newcards.json',JSON.stringify({done:true,chunks:ch.map(String),skipped:['need 19'],note:'재료 quote 1111줄을 이 창이 기계로 받아 대조(위키는 API 본문 · 그 밖은 직접 · 숫자 코드는 풀어서) · 못 연 줄은 웨이백 · 위키 API 로 다시 · 내용 짝짓기 sonnet 하위 4 · 블라인드 haiku · 등급 · 알가치 sonnet 4(금 10 표본) · ok 40장 직접 재독',cards},null,1));
console.log(chunks);const t={ok:0,fix:0,reject:0};for(const c of cards)t[c.verdict]++;console.log(t);
const gm={};for(const c of cards){const k=c.targetGrade+'>'+c.grade;gm[k]=(gm[k]||0)+1}console.log(gm);
const gd={};for(const c of cards)gd[c.grade]=(gd[c.grade]||0)+1;console.log('grade dist',gd);
const wd={1:0,2:0,3:0};for(const c of cards)wd[c.worth]++;console.log('worth',wd);
const bc={};for(const c of cards)bc[c.blindClass]=(bc[c.blindClass]||0)+1;console.log(bc);
console.log('minor',cards.filter(c=>/자잘/.test(c.note)).map(c=>c.key+':'+c.answer.main).join(', '));
console.log('wikiOnly',cards.filter(c=>c.wikiOnlyBone).length,'legend',cards.filter(c=>c.legend).length);
const fk={};for(const c of cards)for(const f of c.fixes)fk[f.kind]=(fk[f.kind]||0)+1;console.log(fk);
console.log('unopened used',cards.filter(c=>c.unopenedUsed.length).map(c=>c.key+':'+c.unopenedUsed.join('+')).join(' | '));
console.log('unopened lines total',cards.reduce((a,c)=>a+c.unopenedLines.length,0));
const gmChunk={};for(const c of cards){gmChunk[c.chunk]??=[];gmChunk[c.chunk].push(c.grade)}console.log(JSON.stringify(gmChunk));
