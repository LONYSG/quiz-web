import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const ch=[...Array.from({length:24},(_,i)=>236+i),285];
const target={"236":5,"237":5,"238":4,"239":4,"240":4,"241":5,"242":5,"243":5,"244":5,"245":4,"246":4,"247":1,"248":1,"249":4,"250":4,"251":5,"252":5,"253":4,"254":1,"255":5,"256":1,"257":5,"258":5,"259":4,"285":5};
const content={};for(const g of 'ABCDE')for(const c of R('k'+g+'.out.json'))content[c.key]=c;
const grade=R('grade-map.json');const blind=new Map(R('blind-raw.json').map(b=>[b.key,b]));
const spell=new Map(R('spell.json').map(s=>[s.key,s]));
const open=[];

// ---- quote 줄 최종 상태
const st=new Map(R('status-final.json'));
const rt=[];

const WIKIOK=['n9564|core','n9608|core','n9650|core','n9685|core','n9764|core','n9764|story1','n9803|core','n9804|core','n9805|core','n9826|core','n9884|story1','n9929|story1','n9501|core','n9502|core','n9508|core'];
for(const k of WIKIOK)st.set(k,'있음(이 창이 페이지 본문과 뜻으로 대조)');
for(const o of open)if(o.result==='있음')st.set(o.id,'있음(직접 · '+(o.copied||'').slice(0,40)+')');

// ---- 블라인드 분류 · 인정 답 추가 후보
const BC={"n9524":"near","n9563":"wide","n9567":"same","n9569":"miss","n9585":"miss","n9586":"miss","n9587":"near","n9588":"wide","n9589":"near","n9590":"same","n9629":"same","n9649":"same","n9663":"same","n9664":"same","n9688":"near","n9705":"wide","n9708":"same","n9709":"wide","n9724":"near","n9728":"same","n9781":"miss","n9801":"miss","n9810":"near","n9821":"near","n9829":"same","n9841":"wide","n9846":"near","n9868":"near","n9881":"miss","n9887":"miss","n9888":"near","n9889":"miss","n9907":"same","n9930":"wide","n9944":"same","n9970":"same","n9984":"near","n9989":"same","n9501":"near","n9509":"same"};
const ADD={"n9629":"브뤼메르 18일 정변","n9649":"발라돌리드 논쟁","n9664":"바이타포니","n9907":"고케다마","n9944":"맥애덤 도로","n9970":"큐리 온도","n9989":"반발 압통","n9829":"스태거드 출발","n9509":"담로제"};
// ---- 판정 보태기(블라인드로 이 창이 더함)
const EXTRA={"n9728":{"field":"explanation","span":"2010년에는 별도로 작가 세 사람이 ‘액세서블 아이콘 프로젝트’를 함께 시작했습니다","why":"해설의 둘째 문장이 정답(국제 접근성 기호)이 아닌 다른 기호(액세서블 아이콘)의 이야기라 곁가지 · 한 줄기 이야기가 아님(이 창이 ok 표본 20장을 다시 읽다 찾음)","right":"둘째 문장을 빼거나 정답 기호의 이야기로 마무리","kind":"form"},"n9929":{"field":"explanation","span":"멕시코에서는 이 강을 다른 이름으로 부릅니다","why":"'다른 이름'이 무엇인지 해설이 말하지 않아 이야기가 끝맺지 않음(재료 story1 에 리오브라보강이 있음 — 그 줄은 위키 문장이 뜻으로 있음 · 또 앞 문장 '영어권'은 quote 의 앵글로아메리카를 풀어 쓴 것)","right":"멕시코에서는 '리오브라보'라 부른다고 이름을 밝히거나 둘째 문장을 뺀다","kind":"form"}};
// ---- 정답 표기 손질
Object.assign(EXTRA,JSON.parse(fs.readFileSync('extra2.json','utf8')));
const MAIN={};
const SPELLNOTE={};

const NOTES={n9529:''};
const cards=[];
for(const n of ch){const c=R(`../../../../../web-desk/tone/받은것/새카드-${n}.json`);const m=R(`../../../../../web-desk/tone/보낼것/새재료-${n}.json`);const mm=new Map(m.items.map(i=>[i.key,i]));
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
   note:[j.note||'',(NOTES[x.key]||''),minor?'자잘한 이름':'',j.personAnswer?(j.personTier==='교과서급'?'인명 — 교과서급':'인명 — 교과서급 아님'):''].filter(Boolean).join(' · '),
   smallName:minor,smallNameWhy:minor?(g.worthWhy||''):'',
   person:j.personAnswer?{tier:j.personTier,why:j.personWhy}:null});}}
const chunks={};for(const c of cards){chunks[c.chunk]??={ready:0,ok:0,fix:0,reject:0};chunks[c.chunk].ready++;chunks[c.chunk][c.verdict]++}
fs.writeFileSync('../../v127-newcards15.json',JSON.stringify({done:true,chunks:ch.map(String),skipped:['need 43'],note:'재료 quote 881줄을 이 창이 기계로 받아 대조(위키는 API 본문 · 그 밖은 직접) · 백과사전 쪽은 글자가 숫자 코드로 저장돼 있어 코드를 풀어 다시 대조(19줄 살림) · 못 찾은 줄은 이 창이 페이지 본문과 뜻으로 대조(15줄) · 끝내 못 연 줄은 unopenedLines 로 남김 · 내용 짝짓기 sonnet 하위 5 · 블라인드 haiku · 등급 · 알가치 sonnet 4(금 10 표본 · 실 DB 에서 새로 뽑음) · 설 대목은 설로 밝혔으면 ok(찬종 12-01)',cards},null,1));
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
