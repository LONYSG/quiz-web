import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const ch=[156,157,158,159,160,161,162,163,164,165,166,167,168,169,170];
const target={156:1,157:1,158:3,159:3,160:3,161:3,162:3,163:3,164:3,165:3,166:4,167:4,168:4,169:4,170:4};
const content={};for(const g of 'ABCDEF')for(const c of R('k'+g+'.out.json'))content[c.key]=c;
const grade=R('grade-map.json');const blind=new Map(R('blind-raw.json').map(b=>[b.key,b]));
const spell=new Map(R('spell.json').map(s=>[s.key,s]));
const open=[];

// ---- quote 줄 최종 상태
const qc=R('quotecheck.json'),rt=R('retry.json'),r2=R('retry2.json');
const st=new Map();for(const r of qc.res)st.set(r.key+'|'+r.part,r.status);for(const r of rt)st.set(r.key+'|'+r.part,r.now);
for(const r of r2)if(/^(있음|거의)/.test(r.now))st.set(r.key,r.now);
const WIKIOK=['n7881|core','n7882|core','n7885|core','n7887|core','n7964|core','n8064|core','n8065|core','n8122|core','n7986|core','n7986|story1','n7986|hintIdea','n8148|hintIdea'];
for(const k of WIKIOK)st.set(k,'있음(위키 API · 뜻)');
for(const o of open)if(o.result==='있음')st.set(o.id,'있음(직접 · '+(o.copied||'').slice(0,40)+')');

// ---- 블라인드 분류 · 인정 답 추가 후보
const BC={n7947:'near',n7963:'wide',n7968:'near',n7969:'near',n7981:'miss',n7990:'near',n8002:'miss',n8003:'wide',n8024:'wide',n8030:'near',n8043:'near',n8065:'miss',n8066:'near',n8068:'near',n8084:'near',n8164:'near',n8167:'wide'};
const ADD={n7947:'할로우 실험',n7968:'북태평양 쓰레기 지대',n7969:'괴파도',n7990:'포 코너스 기념비',n8043:'클로버잎 교차로',n8066:'통행금지',n8084:'민스키 모먼트',n8164:'비트루비우스 인체도'};
// ---- 판정 보태기(블라인드로 이 창이 더함)
const EXTRA={n7963:{field:'question',span:'1,000세제곱킬로미터 넘는 퇴적물을 남긴 화산을 무엇이라고 할까요',why:'블라인드(haiku)가 토바 화산으로 답함 — 질문이 분류어(슈퍼화산)를 묻는지 특정 화산을 묻는지 모호해 VEI 8 의 토바 같은 개별 화산도 맞는 답이 됨',right:'질문을 "이런 규모의 분출을 일으킬 수 있는 화산을 통틀어 무엇이라고 부를까요"처럼 분류어를 묻는 꼴로 좁힌다(재료 안 사실만)',kind:'unique'},n8003:{field:'question',span:'목둘레가 낮게 파이고 폭이 다양한 어깨끈이 달린 민소매 윗옷',why:'블라인드(haiku)가 캐미솔로 답함 — 가는 어깨끈의 민소매 윗옷은 캐미솔과도 닿아 질문만으로 탱크톱 하나로 안 좁혀짐',right:'탱크톱만 가리키는 말(재료 안의 유래 · 운동용 · 넓은 어깨끈 등)을 질문에 넣어 캐미솔과 갈리게 한다',kind:'unique'},n8024:{field:'question',span:'대회에서 이기는 것보다 잘 싸우는 일이 중요하다고 말하는 국제 스포츠 대회의 신념',why:'블라인드(haiku)가 올림픽 정신으로 답함 — 질문이 신조(creed)의 문구인지 정신 일반인지 갈리지 않아 올림픽 정신도 맞는 답이 됨',right:'"선수들이 외는 문구/신조" 꼴처럼 신조라는 글을 가리키는 말을 질문에 넣어 올림픽 정신과 갈리게 한다(재료 안 사실만)',kind:'unique'}};
// ---- 정답 표기 손질
const MAIN={n7950:{main:'어린 앨버트 실험',also:['꼬마 앨버트 실험','리틀 앨버트 실험','앨버트 실험','Little Albert experiment']},n7963:{main:'초화산',also:['슈퍼화산','슈퍼 화산','supervolcano','super volcano']},n8030:{main:'스포츠 중재 재판소',also:['스포츠중재재판소','국제스포츠중재재판소','CAS','TAS','Court of Arbitration for Sport']},n8121:{main:'단속 평형이론',also:['단속 평형설','단속평형설','단속 평형','punctuated equilibrium','punctuated equilibria']},n8142:{main:'센타우루스자리 프록시마',also:['프록시마 센타우리','프록시마','프록시마 켄타우리','Proxima Centauri','알파 센타우리 C']},n8147:{main:'금성 일면통과',also:['금성의 태양면 통과','금성의 일면 통과','금성 일면 통과','금성 태양면 통과','금성 통과','Transit of Venus','Venus transit']},n8163:{main:'무적함대',also:['스페인 무적함대','아르마다','Spanish Armada','Invincible Armada','아르마다 해전','에스파냐 무적함대']},n8166:{main:'테르미도르의 반동',also:['테르미도르 반동','테르미도르 9일','테르미도르 쿠데타','Thermidorian Reaction','9 Thermidor']}};
const SPELLNOTE={n7950:'위키 한국어판 제목 = 어린 앨버트 실험(꼬마 앨버트 실험은 위키에 없음) · 흔한 꼬마 표기도 인정',n7963:'위키 한국어판 제목 = 초화산(슈퍼화산이 그리로 넘어감) · 게임에서 흔한 슈퍼화산도 인정',n8030:'위키 제목 = 스포츠 중재 재판소(붙여 쓴 표기가 그리로 넘어감)',n8121:'위키 제목 = 단속 평형이론(단속 평형설이 그리로 넘어감)',n8142:'위키 제목 = 센타우루스자리 프록시마(프록시마 센타우리가 그리로 넘어감) · 흔한 표기는 인정',n8147:'위키 제목 = 금성 일면통과(금성의 태양면 통과가 그리로 넘어감)',n8163:'위키 제목 = 무적함대(스페인 무적함대가 그리로 넘어감) · 질문이 스페인임을 말하면 둘 다 인정',n8166:'위키 제목 = 테르미도르의 반동(테르미도르 반동이 그리로 넘어감)',n8007:'위키 한국어판은 폴카 도트를 물방울 무늬로 넘김(사전에 물방울무늬 있음) — 질문이 폴카 도트라는 이름을 묻는지 설계가 확인',n8081:'위키 구축 효과 → 구축(문서) 으로 넘어감'};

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
fs.writeFileSync('../v125-newcards.json',JSON.stringify({done:true,chunks:ch.map(String),skipped:['need 10 (157:1 · 159:1 · 160:1 · 161:1 · 162:2 · 166:1 · 168:1 · 169:2)'],note:'재료 quote 건을 이 창이 기계로 받아 대조(위키는 API 본문 · 그 밖은 직접/웨이백) · 내용 짝짓기는 sonnet 하위 6 · 블라인드 haiku · 등급 · 알가치 sonnet 4(금 20 표본) · 설 대목은 설로 밝혔으면 ok(찬종 12-01) · 못 연 줄은 unopenedLines 에 · 블라인드로 이 창이 fix 셋 더함(n7963 · n8003 · n8024)',cards},null,1));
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
