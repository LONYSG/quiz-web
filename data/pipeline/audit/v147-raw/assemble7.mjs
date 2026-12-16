import fs from 'node:fs';import {normalizeAnswer as N} from '../../../../shared/dist/index.js';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const T='../../../../web-desk/tone/';const A='../';
const stripP=(s)=>s.replace(/\([^)]*\)/g,'').trim();const parens=(s)=>[...s.matchAll(/\(([^)]*)\)/g)].map(m=>m[1]);
const inp=R(T+'보낼것/새카드-고침-26.json').items;const out=new Map(R(T+'받은것/새카드-고침-26.json').cards.map(c=>[c.key,c]));
const v143=new Map(R(A+'v143-newcards.json').cards.map(c=>[c.key,c]));const v142=new Map(R(A+'v142-fix25.json').cards.map(c=>[c.key,c]));
const grade={};for(let g=1;g<=4;g++){const meta=R(`g${g}.meta.json`),o=R(`g${g}.out.json`);meta.forEach((m,i)=>{if(!m.gold)grade[m.key]=o[i]})}
const brows=R('blind-raw.json');const blind={};for(const r of brows){(blind[r.key]??={})[r.part]=r}
const content={};for(const g of ['c1','c2'])for(const c of R(g+'.out.json'))content[c.key]=c;
const G7='n14621 n14623 n14629 n14684 n14685 n14687 n14690'.split(' ');
const NEEDWHY={n14546:'재료에 질문(독성)과 해설(이름 이야기)을 되풀이하지 않을 별도 힌트 줄이 없다(힌트 줄 hintIdea = "잎에 독이 있어 개꽃이라고도 한다" 한 줄뿐 — 질문의 독성과 같은 사실 · 인정 답 개꽃을 드러냄). 고친 칸 없이 그대로 돌려줌. 세 번째 걸림 → 접음 권함.',
 n14588:'재료 줄이 4개뿐(core 증상 · story1 글리코겐 고갈 · story2 30km · hintIdea 글리코겐 저장) — 힌트(글리코겐 저장)와 해설(글리코겐 고갈)이 같은 사실의 앞뒷면이라 다른 사실로 해설을 채울 줄이 없다고 gpt 가 봄. 의견: 줄을 옮겨 쓰면 쓸 수는 있다(질문 = core + story1, 힌트 = story2 의 30km, 해설 = hintIdea) — 다만 지난 두 고침이 같은 자리에서 막혔으므로 세 번째 걸림 → 접음 권함.',
 n14610:'질문을 꼬리 접는 줄(story2)로 바꿨지만 힌트가 같은 사실(꼬리를 앞으로 접어 머리에 닿게)을 되풀이하고, 힌트로 쓸 다른 줄이 없다(story3 투피어 어원은 인정 답 "투칸"을 드러내고 hintIdea 둥지는 질문에 이미 있음 · 부리는 이름 속 낱말). 블라인드는 질문만 · 질문 + 힌트 모두 "모름"(low). 세 번째 걸림 → 접음 권함.'};
const REVIEW={ // 이 창이 직접 읽고 더한 값 (판정자 note 에 덧붙임)
 n14250:{extra:'(이 창 재확인) 힌트 "이름의 유래가 된 신화 속 물건은 영어 clue 의 문자 그대로의 뜻"은 질문의 "테세우스가 미궁을 빠져나오는 데 쓴 물건"을 되풀이하고 새 단서가 없음 · 해설 "어디까지 시험해 봤는지 알 수 있게 하는"은 story1 quote(기록의 목적은 되돌아가 다른 길을 시험하는 것)에 없는 풀이.'}};
const UNIQ14250={field:'question',span:'테세우스가 미궁을 빠져나오는 데 쓴 물건에서 이름을 딴 문제 풀이법으로, 막히면 앞선 선택으로 돌아가 다른 길을 시험하는 방법',why:'unique — 블라인드(질문만 · 질문 + 힌트 둘 다) 첫 답이 백트래킹(되추적법) high: 질문이 "이름을 딴" 말을 해도 정의가 백트래킹 자체라 이웃(일반 이름)이 먼저 나옴 · 이번 고침은 힌트만 바꿔 이 흠이 그대로 남음',right:'질문 또는 힌트에 "아리아드네" 쪽으로만 읽히는 단서(재료 core 의 "풀 길이 여럿인 문제" · story2 스도쿠 · story3 체스 같은 쓰임 중 질문에 없는 것)',kind:'unique'};
const cards=[];
for(const it of inp){const k=it.key;const a=out.get(k),b=it.card;const base=v142.get(k)||v143.get(k)||{};const j=content[k];const g=grade[k];
 const qchg=(a.changed||[]).includes('question');const isNeed=a.status!=='ready';
 let verdict,advice='',newFlaws=[],claims=[],unsure=[],pointedFixed=true,note='';
 if(isNeed){verdict='need';advice='접음 권함';note=NEEDWHY[k]||''}
 else{newFlaws=[...(j.newFlaws||[]),...(j.fixes||[])];if(k==='n14250')newFlaws.push(UNIQ14250);verdict=newFlaws.length?'fix':'ok';claims=j.claims;pointedFixed=(j.pointed||[]).every(p=>p.fixed);
  if(j.foldRecommend){advice='접음 권함'}note=[j.note||'',REVIEW[k]?.extra||''].filter(Boolean).join(' · ');
  unsure=(j.unsureLines||[]).map(u=>typeof u==='string'?u:`${u.line} · ${u.relies}`)}
 // 거짓 경보: 이전 판의 기계 대조가 있음이었던 줄
 if(k==='n14164')unsure=['story3("서해안에서 볼 수 있는") · V141 기계 대조 있음 — 이 창이 읽음: 질문의 "서해안"은 재료 story2 의 "돌살의 최대 밀집지는 태안반도"(서해안)를 상식으로 푼 말이다 · 재료에 "서해안"이라는 낱말은 없다 → ok + note(지역 단서로 원담과 갈림 — 블라인드 두 단계 모두 독살(돌살) 첫 답)'];
 if(k==='n14142')unsure=['hintIdea · V141 기계 대조 있음(영어 위키) — 이 창이 확인: "꿈인지 현실인지 알 수 없는 환상"은 quote(may or may not be dream sequences)와 같은 뜻'];
 let gr=base.grade,gw=base.gradeWhy,w=base.worth,wk=base.worthKind,ww=base.worthWhy;
 if(qchg&&g){gr=g.grade;gw=g.gradeWhy;w=g.worth;wk=g.kind;ww=g.worthWhy}
 if(k==='n14610'){gr=base.grade;gw=base.gradeWhy;w=base.worth;wk=base.worthKind;ww=base.worthWhy}
 const accept=[a.answer,...(a.also||[])];const ba=blind[k]?.A,bb=blind[k]?.B;
 const cl=(r)=>{if(!r)return 'none';if(k==='n14250')return 'wide';if(/^모름/.test(r.got))return 'miss';const forms=[r.got,stripP(r.got),...parens(r.got)].map(N);return forms.some(f=>accept.map(N).includes(f))?'match':'near?'};
 cards.push({key:k,status:a.status,changed:a.changed||[],gptNote:a.note||'',verdict,advice,fixed:pointedFixed,pointed:isNeed?[]:j.pointed,newFlaws,unsureLines:unsure,claims,note,unchangedCheck:'changed 밖 칸 그대로(기계 · 이상 0 · p2-unchanged.mjs)',
  again:!!it.again,garble7:G7.includes(k),questionChanged:qchg,garbleLeft:isNeed?[]:(j.garbleLeft||[]),hintGate:isNeed?[]:(j.hintGate||[]),
  grade:gr,gradeWhy:gw,worth:w,worthKind:wk,worthWhy:ww,carried:!(qchg&&g),
  blindAnswer:ba?.got||'',blindOthers:ba?.others||[],blindAnswerWithHint:bb?.got||'',blindOthersWithHint:bb?.others||[],blindClass:cl(ba),blindClassWithHint:cl(bb),blindReadable:ba?.read||'',
  add:k==='n14646'?null:null,answer:{main:a.answer,also:a.also||[],spelling:base.answer?.spelling||'',dictHits:base.answer?.dictHits||{},wikiSeen:base.answer?.wikiSeen||{},note:''},smallName:!!base.smallName})}
const counts={ok:0,fix:0,need:0,fold:0};for(const c of cards){counts[c.verdict]++;if(c.advice==='접음 권함')counts.fold++}
fs.writeFileSync(A+'v147-fix26.json',JSON.stringify({done:true,note:'V145 2부 — 고침-26 25장(ready 22 · need 3). 이 창이 장마다 고치기 전 ↔ 후를 글로 견줌(sonnet 하위 2 가 판정 · 이 창이 n14164 · n14142 의 "기계 ?" 줄과 n14250 · need 3장을 직접 재확인) · 기계: changed 밖 칸 이상 0 · 글자 깨짐 낱말 꼴 훑기 0 · hint-check checkHint ready 22장 block 0 · 겹침 live-answers 24,125줄 + G150 ok 71장 + 이월 need 15 + 이번 25장 · 블라인드 haiku(질문만 / 질문+힌트 — 질문을 고친 11장) · 질문을 고친 10장 등급 · 알가치 다시 매김(금 10 표본 눈금 같이)',counts,cards},null,1));
console.log(counts);console.log(cards.map(c=>c.key+':'+c.verdict+(c.advice?'('+c.advice+')':'')+(c.garble7?'[G]':'')+'g'+c.grade).join(' '));
const bc={};for(const c of cards)if(c.questionChanged)bc[c.blindClass]=(bc[c.blindClass]||0)+1;console.log('blind(question changed)',bc,cards.filter(c=>c.questionChanged&&c.blindClass!=='match').map(c=>c.key+':'+c.blindClass+':'+c.blindAnswer).join(' | '));
const gc=cards.filter(c=>c.questionChanged&&c.grade!==(v142.get(c.key)||v143.get(c.key)||{}).grade);console.log('grade changed',gc.map(c=>c.key+':'+((v142.get(c.key)||v143.get(c.key)||{}).grade)+'→'+c.grade).join(', '));
