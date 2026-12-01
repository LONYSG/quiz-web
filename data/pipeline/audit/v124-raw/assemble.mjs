import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const ch=[125,128,143,144,145,146,147,148,149,150,151,152,153,154,155];
const target={148:1,149:1,150:1,151:1,152:1,155:1,145:2,143:3,146:3,125:4,128:4,147:4,153:4,154:4,144:5};
const content={};for(const g of 'ABCDEF')for(const c of R('k'+g+'.out.json'))content[c.key]=c;
const grade=R('grade-map.json');const blind=new Map(R('blind-raw.json').map(b=>[b.key,b]));
const spell=new Map(R('spell.json').map(s=>[s.key,s]));
const open=R('open-list.out.json');

// ---- quote 줄 최종 상태
const qc=R('quotecheck.json'),rt=R('retry.json'),r2=R('retry2.json');
const st=new Map();for(const r of qc.res)st.set(r.key+'|'+r.part,r.status);for(const r of rt)st.set(r.key+'|'+r.part,r.now);
for(const r of r2)if(/^(있음|거의)/.test(r.now))st.set(r.key,r.now);
const WIKIOK=['n7802|story1','n7802|story2','n7802|story3','n7802|hintIdea','n7365|story1','n7364|story1','n7806|story2','n7369|story1','n7821|story1'];
for(const k of WIKIOK)st.set(k,'있음(위키 API · 뜻)');
for(const o of open)if(o.result==='있음')st.set(o.id,'있음(직접 · '+(o.copied||'').slice(0,40)+')');

// ---- 블라인드 분류 · 인정 답 추가 후보
const BC={n7308:'near',n7309:'wide',n7366:'near',n7681:'near',n7702:'near',n7724:'near',n7741:'near',n7764:'wide',n7805:'miss',n7823:'miss',n7845:'near',n7846:'wide',n7263:'miss',n7269:'miss',n7270:'miss',n7289:'miss',n7862:'near'};
const ADD={n7366:'프리스타일 체스',n7681:'대각선 논법',n7741:'전쟁 코끼리',n7845:'츄로스',n7862:'세리나 윌리엄스'};
// ---- 판정 보태기(블라인드로 이 창이 더함)
const EXTRA={n7846:{field:'question',span:'스페인 안달루시아에서 즐기며 말라가에서는 아몬드와 포도를 넣기도 하는 차가운 수프',why:'블라인드(haiku)가 아호블랑코로 답함 — 말라가의 아몬드 · 포도 수프는 아호블랑코와도 닿아 질문만으로는 가스파초 하나로 안 좁혀짐(재료 story1 quote: "The gazpacho of Málaga province … is based on almonds and contains grapes")',right:'가스파초만 가리키는 말(토마토 바탕 · 채소를 갈아 만든 차가운 수프 같은 재료 안 사실)을 질문에 넣는다. 힌트가 이미 토마토 바탕을 말하므로 힌트 쪽 단서를 질문으로 올리는 길도 있다',kind:'unique'}};
// ---- 정답 표기 손질
const MAIN={n7362:{main:'여덟 퀸 문제',also:['팔 퀸 문제','8퀸 문제','에이트 퀸즈']},n7365:{main:'기사의 여행',also:['나이트 투어','나이트의 여행']},n7369:{main:'소코반',also:['창고지기','Sokoban']}};
const SPELLNOTE={n7362:'위키 한국어판 제목 = 여덟 퀸 문제(8퀸 문제는 그리로 넘어감) · 팔 퀸 문제는 위키에 없음',n7365:'위키 한국어판 제목 = 기사의 여행(나이트의 여행이 그리로 넘어감) · 나이트 투어는 위키에 없음 → 게임에서는 흔한 나이트 투어도 인정',n7369:'위키 제목은 창고지기(소코반은 넘어감) · 게임 이름으로 흔한 소코반을 대표로 둠'};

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
   person:j.personAnswer?{tier:j.personTier,why:j.personWhy}:null});}}
const chunks={};for(const c of cards){chunks[c.chunk]??={ready:0,ok:0,fix:0,reject:0};chunks[c.chunk].ready++;chunks[c.chunk][c.verdict]++}
fs.writeFileSync('../v124-newcards.json',JSON.stringify({done:true,chunks:ch.map(String),skipped:['need 7 (128:1 · 144:1 · 146:1 · 151:1 · 152:1 · 153:1 · 155:1)'],
 note:'재료 quote 건을 이 창이 기계로 받아 대조(위키는 API 본문 · 그 밖은 직접/웨이백) · 내용 짝짓기는 sonnet 하위 6 · 블라인드 haiku · 등급 · 알가치 sonnet 4(금 20 표본) · 설 대목은 설로 밝혔으면 ok(찬종 12-01) · 못 연 줄은 unopenedLines 에 · 블라인드로 이 창이 fix 하나 더함(n7846)',cards},null,1));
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
