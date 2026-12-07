import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const ch=Array.from({length:25},(_,i)=>260+i);
const target={"260":5,"261":5,"262":5,"263":4,"264":4,"265":4,"266":5,"267":5,"268":5,"269":5,"270":4,"271":4,"272":1,"273":1,"274":4,"275":4,"276":5,"277":5,"278":4,"279":1,"280":5,"281":1,"282":5,"283":5,"284":4};
const content={};for(const g of 'ABCDE')for(const c of R('k'+g+'.out.json'))content[c.key]=c;
const grade=R('grade-map.json');const blind=new Map(R('blind-raw.json').map(b=>[b.key,b]));
const spell=new Map(R('spell.json').map(s=>[s.key,s]));
const open=[];const BLOCK=new Set(["n10048|core","n10209|core"]);

// ---- quote 줄 최종 상태
const st=new Map(R('status-final.json'));
const rt=[];

const WIKIOK=["n10043|hintIdea","n10063|core","n10388|core","n10407|core","n10461|core","n10484|story1","n10268|story1","n10124|story1","n10124|story2","n10423|story1","n10421|story1","n10445|story2","n10321|core"];
for(const k of WIKIOK)st.set(k,'있음(이 창이 페이지 본문과 뜻으로 대조)');
for(const o of open)if(o.result==='있음')st.set(o.id,'있음(직접 · '+(o.copied||'').slice(0,40)+')');

// ---- 블라인드 분류 · 인정 답 추가 후보
const BC={"n10006":"near","n10010":"same","n10021":"wide","n10028":"miss","n10030":"wide","n10049":"same","n10066":"miss","n10067":"miss","n10069":"miss","n10084":"miss","n10087":"near","n10141":"same","n10142":"same","n10162":"same","n10185":"miss","n10188":"near","n10201":"same","n10205":"same","n10206":"near","n10207":"wide","n10222":"near","n10229":"same","n10242":"wide","n10245":"wide","n10246":"miss","n10281":"near","n10286":"near","n10310":"near","n10321":"same","n10323":"near","n10326":"miss","n10327":"miss","n10342":"near","n10344":"near","n10347":"same","n10350":"same","n10368":"near","n10404":"miss","n10421":"same","n10422":"same","n10424":"same","n10443":"near","n10444":"miss","n10464":"miss","n10466":"same","n10467":"same","n10468":"near","n10481":"near","n10482":"near","n10489":"same"};
const ADD={"n10010":"홍어","n10049":"방송광고 총량제","n10141":"멀베리","n10142":"플루토","n10162":"슈프레히슈팀메","n10201":"보로 타이","n10205":"패턴트 레더","n10229":"드레스드 포보이","n10321":"백패스 규칙","n10347":"나중에 지명될 선수","n10350":"10-5 룰","n10421":"거란 침입","n10422":"수·고구려 전쟁","n10424":"몽골 침입","n10466":"윌리스 고리","n10467":"계면활성제","n10489":"폐색 방식"};
// ---- 판정 보태기(블라인드로 이 창이 더함)
const EXTRA={};
// ---- 정답 표기 손질
Object.assign(EXTRA,JSON.parse(fs.readFileSync('extra2.json','utf8')));
const MAIN={};
const SPELLNOTE={};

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
  cards.push({key:x.key,chunk:String(n),verdict,blind:b.given,blindClass:b.exact?'match':BC[x.key],blindAnswer:b.given,add:ADD[x.key]||null,claims:j.claims,fixes,
   legend:!!j.legend,legendNote:j.legendNote||'',wikiOnlyBone:!!j.wikiOnlyBone,
   unopenedLines:bad.map(k=>k+' · '+(st.get(x.key+'|'+k)||'?').slice(0,30)),unopenedUsed:usedBad,unopenedKind:Object.fromEntries(bad.map(k=>[k,(/^못 엶/.test(st.get(x.key+"|"+k)||"")||BLOCK.has(x.key+"|"+k))?"막힘":"문장 없음"])),
   why:verdict==='ok'?'':fixes.map(f=>`[${f.field}] ${f.kind}: ${f.why}`).join(' / '),
   targetGrade:target[n],grade:g.grade,gradeWhy:g.gradeWhy,worth:g.worth,worthKind:g.kind,worthWhy:g.worthWhy,
   answer:{main,also:also.filter(a=>a!==main),spelling:it.spelling,dictHits:sp.dict,wikiSeen:Object.fromEntries(Object.entries(sp.wiki).map(([k,v])=>[k,v.exists?(v.redirectedFrom?'→'+v.title:'있음'):'없음'])),note:SPELLNOTE[x.key]||'사전 검색 결과 건수는 자동 조회(직접 읽은 것 아님) → 위키 한국어판 제목 기준'},
   note:[j.note||'',(NOTES[x.key]||''),minor?'자잘한 이름':'',j.personAnswer?(j.personTier==='교과서급'?'인명 — 교과서급':'인명 — 교과서급 아님'):''].filter(Boolean).join(' · '),
   smallName:minor,smallNameWhy:minor?(g.worthWhy||''):'',
   person:j.personAnswer?{tier:j.personTier,why:j.personWhy}:null});}}
const chunks={};for(const c of cards){chunks[c.chunk]??={ready:0,ok:0,fix:0,reject:0};chunks[c.chunk].ready++;chunks[c.chunk][c.verdict]++}
fs.writeFileSync('../v128-newcards.json',JSON.stringify({done:true,chunks:ch.map(String),skipped:['need 14'],note:'재료 quote 1,102줄을 이 창이 기계로 받아 대조(위키는 API 본문 · 그 밖은 직접 · 백과사전 숫자 코드는 처음부터 풀어서) · 못 연 줄은 브라우저 방식 · 웨이백으로 다시 · 그래도 못 찾은 27줄은 이 창이 페이지 본문과 뜻으로 대조(13줄 살림) · 끝내 못 연 줄은 unopenedLines 로 남기되 막힘과 문장 없음을 갈라 적음 · 내용 짝짓기 sonnet 하위 5 · 블라인드 haiku · 등급 · 알가치 sonnet 4(금 10 표본 · 실 DB 에서 새로 뽑음) · ok 30장 직접 재독 · 설 대목은 설로 밝혔으면 ok(찬종 12-01)',cards},null,1));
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
