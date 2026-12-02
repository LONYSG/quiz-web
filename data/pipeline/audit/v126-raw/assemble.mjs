import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const ch=[171,172,173,174,175,176,177,178,179,180,181,182,183,184,185];
const target={171:4,172:4,173:4,174:4,175:4,176:4,177:4,178:4,179:5,180:5,181:5,182:5,183:5,184:5,185:5};
const content={};for(const g of 'ABCDEFH')for(const c of R('k'+g+'.out.json'))content[c.key]=c;
const grade=R('grade-map.json');const blind=new Map(R('blind-raw.json').map(b=>[b.key,b]));
const spell=new Map(R('spell.json').map(s=>[s.key,s]));
const open=[{id:'n8270|story3',result:'있음',copied:'위키 마시멜로: 약용 과자에서 유래 · 뿌리 펄프'},{id:'n8284|core',result:'있음',copied:'위키 중심 극한 정리 · 뜻'},{id:'n8381|story1',result:'있음',copied:'영어판 Specific data'},{id:'n8381|story2',result:'있음',copied:'영어판 Specific data'},{id:'n8381|story3',result:'있음',copied:'영어판 Specific data'},{id:'n8381|story4',result:'있음',copied:'영어판 gearbox numbers'},{id:'n8423|core',result:'있음',copied:'위키 수쿠크 첫 문장'},{id:'n8430|core',result:'있음',copied:'위키 사티아그라하 첫 문장'}];

// ---- quote 줄 최종 상태
const qc=R('quotecheck.json'),rt=R('retry.json'),r2=[];
const st=new Map();for(const r of qc.res)st.set(r.key+'|'+r.part,r.status);for(const r of rt)st.set(r.key+'|'+r.part,r.now);
for(const r of r2)if(/^(있음|거의)/.test(r.now))st.set(r.key,r.now);
const WIKIOK=[];
for(const k of WIKIOK)st.set(k,'있음(위키 API · 뜻)');
for(const o of open)if(o.result==='있음')st.set(o.id,'있음(직접 · '+(o.copied||'').slice(0,40)+')');

// ---- 블라인드 분류 · 인정 답 추가 후보
const BC={n8230:'same',n8243:'same',n8246:'miss',n8264:'same',n8281:'near',n8290:'near',n8322:'same',n8326:'near',n8328:'same',n8342:'same',n8382:'same',n8387:'same',n8409:'same',n8410:'miss',n8423:'near',n8426:'same',n8441:'same'};
const ADD={n8230:'박공지붕',n8243:'베서머 공법',n8264:'은코 문자',n8322:'등 뒤의 칼 전설',n8328:'로지 리베터',n8342:'소라이츠 역설',n8382:'뢰로 삼각형',n8387:'헤어리 볼 정리',n8409:'플랑드르의 들판에서',n8426:'똔레삽 호수',n8441:'마이미바이러스'};
// ---- 판정 보태기(블라인드로 이 창이 더함)
const EXTRA={};
// ---- 정답 표기 손질
const MAIN={n8370:{main:'이중진자',also:['이중 진자','Double pendulum']}};
const SPELLNOTE={n8370:'위키 한국어판 제목 = 이중진자(이중 진자도 인정)',n8241:'위키 한국어판은 자카드 직기를 자카르 직기로 넘김 — 사전에는 없음 · 설계가 대표 표기를 정한다(자카르 직기를 인정 답에 넣을지)',n8325:'위키 한국어판 제목 = 윈저가(윈저 왕가가 그리로 넘어감) · 설계 확인',n8401:'위키 한국어판은 블룸스데이를 블룸즈데이로 넘김 · 설계 확인',n8284:'사전 = 중심극한정리(붙여 씀) · 위키 제목은 중심 극한 정리 — 둘 다 인정'};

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
  cards.push({key:x.key,chunk:String(n),verdict,blind:b.given,blindClass:b.exact?'match':BC[x.key],blindAnswer:b.given,add:ADD[x.key]||null,claims:j.claims,fixes,
   legend:!!j.legend,legendNote:j.legendNote||'',wikiOnlyBone:!!j.wikiOnlyBone,
   unopenedLines:bad.map(k=>k+' · '+(st.get(x.key+'|'+k)||'?').slice(0,30)),unopenedUsed:usedBad,
   why:verdict==='ok'?'':fixes.map(f=>`[${f.field}] ${f.kind}: ${f.why}`).join(' / '),
   targetGrade:target[n],grade:g.grade,gradeWhy:g.gradeWhy,worth:g.worth,worthKind:g.kind,worthWhy:g.worthWhy,
   answer:{main,also:also.filter(a=>a!==main),spelling:it.spelling,dictHits:sp.dict,wikiSeen:Object.fromEntries(Object.entries(sp.wiki).map(([k,v])=>[k,v.exists?(v.redirectedFrom?'→'+v.title:'있음'):'없음'])),note:SPELLNOTE[x.key]||'사전 검색 결과 건수는 자동 조회(직접 읽은 것 아님) → 위키 한국어판 제목 기준'},
   note:[j.note||'',minor?'자잘한 이름':'',j.personAnswer?(j.personTier==='교과서급'?'인명 — 교과서급':'인명 — 교과서급 아님'):''].filter(Boolean).join(' · '),
   smallName:minor,smallNameWhy:minor?(g.worthWhy||''):'',
   person:j.personAnswer?{tier:j.personTier,why:j.personWhy}:null});}}
const chunks={};for(const c of cards){chunks[c.chunk]??={ready:0,ok:0,fix:0,reject:0};chunks[c.chunk].ready++;chunks[c.chunk][c.verdict]++}
fs.writeFileSync('../v126-newcards.json',JSON.stringify({done:true,chunks:ch.map(String),skipped:['need 33 (171:1 · 172:2 · 173:2 · 174:1 · 175:2 · 177:3 · 178:1 · 179:5 · 181:3 · 182:3 · 183:2 · 185:8)'],note:'재료 quote 건을 이 창이 기계로 받아 대조(위키는 API 본문 · 그 밖은 직접/웨이백 · 못 연 8줄은 이 창이 직접 열어 확인) · 내용 짝짓기는 sonnet 하위 7 · 블라인드 haiku · 등급 · 알가치 sonnet 4(금 20 표본) · 설 대목은 설로 밝혔으면 ok(찬종 12-01)',cards},null,1));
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
