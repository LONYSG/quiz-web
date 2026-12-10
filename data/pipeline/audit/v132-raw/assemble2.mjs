import fs from 'node:fs'; import {normalizeAnswer as N} from '../../../../shared/dist/index.js';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const T='../../../../web-desk/tone/';const ch=Array.from({length:19},(_,i)=>392+i);
const content={};for(const g of 'ABCD')for(const c of R('k'+g+'.out.json'))content[c.key]=c;
const grade=R('grade-map.json');const blind=new Map(R('blind-raw.json').map(b=>[b.key,b]));
const spell=new Map(R('spell.json').map(s=>[s.key,s]));
const BCJ=R('blindclass.json');const BC=BCJ.BC,ADD=BCJ.ADD;
const st=new Map();for(const r of R('quotecheck.json').res)st.set(r.key+'|'+r.part,r.status);for(const [k,v] of R('status-final.json'))st.set(k,v);
const MANUAL={'n12647|core':'있음(HTML 엔티티 &lt; 풀어 대조)','n12647|story2':'있음(HTML 엔티티 &lt; 풀어 대조)','n12781|hintIdea':'있음(위키 원문 정보상자)','n12782|hintIdea':'있음(위키 원문 각주)','n12801|story2':'있음(위키 원문 각주)','n12885|core':'있음(위키 원문 표)','n12885|story1':'있음(위키 원문 표)','n12885|story3':'있음(위키 원문 표)','n12910|hintIdea':'있음(위키 원문 그림 설명)','n12947|core':'있음(서식)','n12947|story2':'있음(위키 원문 그림 설명)','n12928|hintIdea':'있음(로마) · 말타 궁전 표기는 위키 원문에 없음','n12709|story2':'있음(quote 다음 문장 · 이 창이 페이지 확인)','n12887|story3':'위키 원문에도 문장 없음','n12930|story3':'위키 원문에도 문장 없음'};
for(const [k,v] of Object.entries(MANUAL))st.set(k,v);
const EXTRA={
 n12744:{field:'explanation',span:'한국의 학원가에서 자리 잡은 컵밥은 캄보디아에서도 크게 성공했습니다',why:'해설이 한 줄 사실이고 질문의 "2000년대 학원가"를 되풀이할 뿐 새 이야기가 없음(ok 재독에서 이 창이 잡음)',right:'학원가 밖의 사실 하나로 이야기를 맺기(재료 안에서)',kind:'repeat'},
 n12724:{field:'question',span:'해변의 모래가 바닷바람에 날려 육지 쪽에 쌓이면서 만들어진 언덕',why:'블라인드가 "사구"로 답함 — 질문만 읽으면 넓은 말 사구도 맞음. 실 DB 에 "사구"(#1474)가 따로 있어 인정 답으로 받으면 겹침',right:'해안 사구만 가리키도록 좁히기(해안 한정 단서) · 사구는 인정 답에 넣지 않음',kind:'unique'},
 n12887:{field:'question',span:'포르투갈어에서 16세기 무렵 일본어로 들어간 뒤 한국어에 정착한 구운 밀가루 음식',why:'카스텔라도 포르투갈어에서 16세기에 일본으로 들어와 한국어에 정착한 구운 밀가루 음식 — 블라인드가 카스텔라로 답함(질문만 읽으면 둘 다 맞음)',right:'빵만 가리키는 단서(라틴어 파니스 어원 · 개화기 면포 이름 등)로 좁히기',kind:'unique'}};
const MAIN={};const SPELLNOTE={
 n12642:'dictAlso 읽음: 사전 "악편" = 萼片(꽃받침) — 동음이의어, 뜻 다름 → 정답 맞바꾸지 않음 · 인정 답 "악편"은 방송 은어 줄임말(같은 대상)이라 유지',
 n12767:'dictAlso 읽음: 사전 "실차" = 實差(옛 임시 차비관) — 동음이의어 → 맞바꾸지 않음 · 인정 답 "실차"는 음원 팬 줄임말(같은 대상)이라 유지',
 n12768:'(need 카드)',
 n12865:'dictAlso 읽음: 사전 "스크루^볼" = 야구 변화구 — 다른 개념 → 맞바꾸지 않음 · 인정 답 "스크루볼"은 야구 구종과 글자가 같아 인정 답에서 빼기 권함',
 n12904:'dictAlso 읽음: 사전 "할리" = 黠吏(부정한 관리) — 동음이의어 → 맞바꾸지 않음 · 인정 답 "할리"는 오토바이 애칭(같은 대상)이라 유지',
 n12948:'dictAlso 읽음: 사전 "리바이어던" = 홉스의 책(『책명』) + 풀이 안에 구약의 괴물 — 정답은 성서 괴물이라 일부만 겹침 → 맞바꾸지 않음(위키 표제어 레비아탄 유지) · 인정 답 "리바이어던"은 표기 변형이라 유지',
 n12950:'dictAlso 읽음: 사전 "니케아^공의회" = 제1회(325)와 제2회(787)를 모두 가리키는 더 넓은 말 → 맞바꾸지 않음 · 질문이 325년 · 아리우스파로 1차를 특정하므로 인정 답 "니케아 공의회"는 유지 가능(권함: 유지)',
 n12966:'dictAlso 읽음: 사전 "시프트" = 미식축구 용어 → 다른 개념 · 인정 답 "시프트"는 너무 넓어 인정 답에서 빼기 권함'};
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
fs.writeFileSync('../v132-newcards.json',JSON.stringify({done:true,chunks:ch.map(String),skipped:['need 1 (n12768 총공)'],note:'재료 quote 825줄을 이 창이 기계로 받아 대조(위키는 API 본문 · 그 밖은 직접 · 429 는 간격 두고 다시) · 못 맞춘 줄은 위키 원문(wikitext)과 페이지로 다시 · 내용 짝짓기 sonnet 하위 4 · 블라인드 haiku 4 · 등급 · 알가치 sonnet 4(금 10 표본) · ok 40장 직접 재독 · dictAlso 8장 사전 뜻풀이 직접',cards},null,1));
const t={ok:0,fix:0,reject:0};for(const c of cards)t[c.verdict]++;console.log(cards.length,t,chunks);
const gm={};for(const c of cards){const k=c.targetGrade+'>'+c.grade;gm[k]=(gm[k]||0)+1}console.log(gm);
const wd={1:0,2:0,3:0};for(const c of cards)wd[c.worth]++;console.log('worth',wd);const bc={};for(const c of cards)bc[c.blindClass]=(bc[c.blindClass]||0)+1;console.log(bc);
console.log('smallName',cards.filter(c=>c.smallName).length);const fk={};for(const c of cards)for(const f of c.fixes)fk[f.kind]=(fk[f.kind]||0)+1;console.log(fk);
console.log('unopened used',cards.filter(c=>c.unopenedUsed.length).map(c=>c.key+':'+c.unopenedUsed.join('+')).join(' | '));console.log('unopened lines',cards.filter(c=>c.unopenedLines.length).map(c=>c.key+':'+c.unopenedLines.join(';')).join(' | '));
