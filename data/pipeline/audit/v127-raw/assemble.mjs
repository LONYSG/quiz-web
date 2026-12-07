import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const ch=Array.from({length:26},(_,i)=>210+i);
const target={"210":5,"211":5,"212":5,"213":4,"214":4,"215":4,"216":5,"217":5,"218":5,"219":5,"220":4,"221":4,"222":1,"223":1,"224":4,"225":4,"226":5,"227":5,"228":4,"229":1,"230":5,"231":1,"232":5,"233":5,"234":4,"235":4};
const content={};for(const g of 'ABCDEFGH')for(const c of R('k'+g+'.out.json'))content[c.key]=c;
const grade=R('grade-map.json');const blind=new Map(R('blind-raw.json').map(b=>[b.key,b]));
const spell=new Map(R('spell.json').map(s=>[s.key,s]));
const open=[{"id":"n9141|story3","result":"있음","copied":"직접 확인"},{"id":"n9170|story2","result":"있음","copied":"직접 확인"},{"id":"n9170|story3","result":"있음","copied":"직접 확인"},{"id":"n9183|story2","result":"있음","copied":"직접 확인"},{"id":"n9186|story1","result":"있음","copied":"직접 확인"},{"id":"n9245|core","result":"있음","copied":"직접 확인"},{"id":"n9268|story1","result":"있음","copied":"직접 확인"},{"id":"n9344|story1","result":"있음","copied":"직접 확인"},{"id":"n9344|hintIdea","result":"있음","copied":"직접 확인"},{"id":"n9345|story1","result":"있음","copied":"직접 확인"},{"id":"n9345|hintIdea","result":"있음","copied":"직접 확인"},{"id":"n9428|core","result":"있음","copied":"직접 확인"},{"id":"n9023|core","result":"있음","copied":"직접 확인"},{"id":"n9208|core","result":"있음","copied":"직접 확인"},{"id":"n9165|core","result":"있음","copied":"직접 확인"},{"id":"n9121|core","result":"있음","copied":"직접 확인"}];

// ---- quote 줄 최종 상태
const qc=R('quotecheck.json'),rt=R('retry.json'),r2=[];
const st=new Map();for(const r of qc.res)st.set(r.key+'|'+r.part,r.status);for(const r of rt)st.set(r.key+'|'+r.part,r.now);
for(const r of r2)if(/^(있음|거의)/.test(r.now))st.set(r.key,r.now);
const WIKIOK=[];
for(const k of WIKIOK)st.set(k,'있음(위키 API · 뜻)');
for(const o of open)if(o.result==='있음')st.set(o.id,'있음(직접 · '+(o.copied||'').slice(0,40)+')');

// ---- 블라인드 분류 · 인정 답 추가 후보
const BC={"n9001":"wide","n9002":"miss","n9005":"same","n9006":"near","n9008":"near","n9009":"miss","n9021":"same","n9024":"near","n9083":"miss","n9084":"miss","n9086":"near","n9087":"miss","n9090":"miss","n9122":"same","n9129":"near","n9141":"same","n9144":"near","n9148":"same","n9163":"miss","n9170":"miss","n9182":"miss","n9183":"same","n9184":"same","n9185":"same","n9187":"miss","n9189":"miss","n9190":"miss","n9265":"same","n9281":"near","n9282":"same","n9283":"same","n9284":"same","n9289":"near","n9301":"miss","n9302":"same","n9303":"same","n9341":"same","n9343":"same","n9346":"same","n9348":"same","n9349":"miss","n9421":"same","n9422":"near","n9463":"same","n9470":"same"};
const ADD={"n9005":"오얏나무 아래에서 갓끈 고쳐 매지 마라","n9021":"지구를 지켜라!","n9122":"렌소이스 마라냥스 국립공원","n9141":"스리자야와르데나푸라 코테","n9148":"세세시오","n9183":"검은 솥","n9184":"게리의 게임","n9185":"황제의 새로운 제국","n9265":"위처","n9282":"카타마리 다마시이","n9283":"데몬스 소울","n9284":"닌텐도그스","n9302":"고스트 앤 고블린즈","n9303":"몽키 아일랜드의 비밀","n9341":"피타고리안 승률","n9343":"3타자 규칙","n9346":"린얼 챔피언","n9348":"10점 만점제","n9421":"백곰 효과","n9463":"튜브웜","n9470":"전정안반사"};
// ---- 판정 보태기(블라인드로 이 창이 더함)
const EXTRA={"n9064":{"field":"explanation","span":"1983년","why":"재료 quote 는 1983년이라 쓰나 지금 위키 한국어판 본문은 1984년(굿모닝인천 인용)이고 quote 문장은 페이지에 없다 — 연도가 받쳐지지 않음","right":"연도를 1984년으로 고치거나 연도를 뺀다","kind":"number"}};
// ---- 정답 표기 손질
const MAIN={};
const SPELLNOTE={};

const NOTES={n9005:'core · story1 · story2 의 주소(한경)가 보안 페이지로 막혀 못 엶 — core 다시 잡기',n9142:'설 대목 — 주소 페이지(여행사)에는 그 문장이 없음 · 검색으로 신호등을 달았다가 걷었다는 이야기 자체는 여러 곳에 있으나 시기 · 기간은 출처마다 다름(며칠 vs 하루 안) · 설로 밝혔으므로 ok',n9184:'해설이 질문의 기법 설명을 되풀이하는 정도로 이야기가 약함(사실은 story2 가 받침)'};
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
   note:[j.note||'',(NOTES[x.key]||''),minor?'자잘한 이름':'',j.personAnswer?(j.personTier==='교과서급'?'인명 — 교과서급':'인명 — 교과서급 아님'):''].filter(Boolean).join(' · '),
   smallName:minor,smallNameWhy:minor?(g.worthWhy||''):'',
   person:j.personAnswer?{tier:j.personTier,why:j.personWhy}:null});}}
const chunks={};for(const c of cards){chunks[c.chunk]??={ready:0,ok:0,fix:0,reject:0};chunks[c.chunk].ready++;chunks[c.chunk][c.verdict]++}
fs.writeFileSync('../v127-newcards.json',JSON.stringify({done:true,chunks:ch.map(String),skipped:['need 63 (210:1 · 211:3 · 212:7 · 213:4 · 214:3 · 215:5 · 218:1 · 219:1 · 220:2 · 221:2 · 222:1 · 223:4 · 225:2 · 226:4 · 228:4 · 229:1 · 230:3 · 231:2 · 232:4 · 233:3 · 234:5 · 235:1)'],note:'재료 quote 891줄을 이 창이 기계로 받아 대조(위키는 API 본문 · 그 밖은 직접/웨이백) · 못 찾은 줄은 이 창이 위키 원문(wikitext) · 웨이백으로 다시 열어 뜻으로 확인(남은 못 연 줄 n9005 한경 3줄) · 내용 짝짓기는 sonnet 하위 7 · 블라인드 haiku · 등급 · 알가치 sonnet 4(금 20 표본) · 설 대목은 설로 밝혔으면 ok(찬종 12-01)',cards},null,1));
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
