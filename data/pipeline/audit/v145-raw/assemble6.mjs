import fs from 'node:fs';import {normalizeAnswer as N} from '../../../../shared/dist/index.js';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const T='../../../../web-desk/tone/';const A='../';
const stripP=(s)=>s.replace(/\([^)]*\)/g,'').trim();const parens=(s)=>[...s.matchAll(/\(([^)]*)\)/g)].map(m=>m[1]);
// ---- grade map (key -> grade rec)
const grade={};for(let g=1;g<=4;g++){const meta=R(`g${g}.meta.json`),out=R(`g${g}.out.json`);meta.forEach((m,i)=>{if(!m.gold)grade[m.key]=out[i]})}
// ---- blind
const brows=R('blind-raw.json');const blind={};for(const r of brows){(blind[r.key]??={})[r.part]=r}
// ---- content part 1
const content={};for(const g of 'ABCD')for(const c of R(`k${g}.out.json`))content[c.key]=c;
// ---- quote status
const st=new Map();for(const r of R('quotecheck.json').res)st.set(r.key+'|'+r.part,r.status);
// ---- spell
let spell=new Map();try{for(const s of R('spell.json'))spell.set(s.key,s)}catch{}
// ---- extra decisions (설계 판단 = 이 창)
const EXTRA1={ // 1부 이 창이 더한 fix 없음(재독 결과는 note 로)
};
const SWAP={ // dictAlso: 맞바꿈 권함 (사전 표기 = 정답 · 기존 정답 = 인정 답)
 n14827:{main:'실드 공법',also:['쉴드 공법','쉴드','실드','터널 굴착 방패','tunnelling shield','shield tunneling'],note:'dictAlso 읽음: 사전 "실드^공법(shield工法)"=원통 꼴 강철제 실드를 잭으로 밀어 가며 굴을 파는 터널 공법 — 같은 대상 → 맞바꿈 권함: 정답 = 실드 공법(사전 표기) · 쉴드 공법 = 인정 답 (카드의 질문 · 해설 속 "쉴드 공법"도 같이 맞출 것)'},
 n14847:{main:'콤프턴 효과',also:['콤프턴 산란','콤튼 효과','Compton scattering','Compton effect'],note:'dictAlso 읽음: 사전 "콤프턴^효과(Compton效果)"=엑스선이 물질에 산란할 때 산란 엑스선에 입사보다 파장이 긴 것이 포함되는 현상(1923년 콤프턴) — 같은 대상 → 맞바꿈 권함: 정답 = 콤프턴 효과(사전 표기) · 콤프턴 산란 = 인정 답 (해설 속 "콤프턴 산란 실험"도 같이 맞출 것 · 라만과 가르는 질문 단서는 그대로 유지)'},
 n14848:{main:'라만 효과',also:['라만 산란','라만 스펙트럼','Raman scattering','Raman effect'],note:'dictAlso 읽음: 사전 "라만^효과(Raman效果)"=투명한 물질에 단일 파장 빛을 비출 때 산란광에 다른 파장의 빛이 섞여 나오는 현상(1928년 라만) — 같은 대상 → 맞바꿈 권함: 정답 = 라만 효과(사전 표기) · 라만 산란 = 인정 답 (해설 속 "라만 산란은"도 같이 맞출 것)'},
 n14884:{main:'금반언',also:['금반언의 원칙','금반언 원칙','禁反言','estoppel','모순행위금지의 원칙'],note:'dictAlso 읽음: 사전 "금-반언(禁反言)"=영미법에서 일단 행한 표시나 행위를 번복할 수 없다는 원칙(≒에스토펠) — 같은 대상 → 맞바꿈 권함: 정답 = 금반언(사전 표기) · 금반언의 원칙 = 인정 답 (질문 · 해설 속 "금반언의 원칙"은 설명 문장이라 그대로 두어도 됨)'},
 n14906:{note:'dictAlso 읽음: 사전 "속죄-일(贖罪日)"=『기독교』 유대교 제일의 하나 · 유대력 7월 10일에 단식 · 대제사장이 지성소에 들어가 산 제물을 바쳐 인류의 죄를 속죄하는 의식 — 같은 대상(이미 인정 답) → 맞바꿈은 권하지 않음: 질문이 "죄를 고백"을 이미 말해 속죄일을 대표로 하면 이름 풀이가 질문에 그대로 남음(answerleak) · 욤 키푸르 유지 · 속죄일 = 인정 답 유지'},
 n14844:{note:'dictAlso 읽음: 사전 "포고 1(布告)"=일반에게 널리 알림 · "포고 2(怖苦)"=고통을 두려워함 · "포고 3(捕告)"=죄인을 잡아 관가에 고발함 — 모두 다른 낱말(글자만 같음) → 맞바꾸지 않음 · 인정 답 "포고"는 사전의 다른 낱말이라 빼기를 약하게 권함(설계 판단 · 짧게 "포고"라 답하는 사람은 있음 — 포고 진동 · 포고 효과 · pogo 는 유지)'}
};
const ADD={n14904:['구루 그란트 사힙'],n14884:['금반언 원칙'],n14865:['중간율 조율'],n14902:['다크마'],n14822:['시효 처리'],n14886:['커먼로'],n14905:['다섯 가지 K']};
const BCMANUAL={n14904:'same',n14884:'same',n14865:'same',n14902:'same',n14822:'same'};
function classify(key,acc){const a=blind[key]?.A;if(!a)return {cls:'none'};const g=a.got;const forms=[g,stripP(g),...parens(g)].map(N);const accN=acc.map(N);
 if(forms.some(f=>accN.includes(f)))return {cls:'match',got:g};if(/^모름/.test(g))return {cls:'miss',got:g};return {cls:BCMANUAL[key]||'near?',got:g}}
// ================= 1부
const part1=[];const ch=[501,502,503,504,505];
for(const n of ch){const c=R(T+`받은것/새카드-${n}.json`);const m=R(T+`보낼것/새재료-${n}.json`);const mm=new Map(m.items.map(i=>[i.key,i]));
 for(const x of c.cards){if(x.status!=='ready')continue;const it=mm.get(x.key);const j=content[x.key];const g=grade[x.key];const sp=spell.get(x.key);
  const fixes=[...(j.fixes||[])];const verdict=fixes.length?(j.verdict==='reject'?'reject':'fix'):'ok';
  const lines=[['core',it.core],...(it.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',it.hintIdea]].filter(([k,s])=>s&&s.url).map(([k])=>k);
  const bad=lines.filter(k=>{const s=st.get(x.key+'|'+k)||'?';return !/^(있음|거의)/.test(s)});
  let main=x.answer,also=[...(x.also||[])];const sw=SWAP[x.key];if(sw?.main){main=sw.main;also=sw.also}
  if(ADD[x.key])also=[...new Set([...also,...ADD[x.key]])];
  const cl=classify(x.key,[x.answer,...(x.also||[])]);const minor=!!j.minor||g.worth<=1;
  part1.push({key:x.key,chunk:String(n),researcher:'max-sonnet',verdict,blind:cl.got||'',blindClass:cl.cls,blindAnswer:cl.got||'',blindOthersA:blind[x.key]?.A?.others||[],blindAnswerWithHint:blind[x.key]?.B?.got||'',blindReadable:blind[x.key]?.A?.read||'',add:ADD[x.key]||null,claims:j.claims,fixes,
   legend:!!j.legend,legendNote:j.legendNote||'',wikiOnlyBone:!!j.wikiOnlyBone,hintGate:j.hintGate||[],garble:j.garble||[],
   unopenedLines:bad.map(k=>k+' · '+(st.get(x.key+'|'+k)||'?').slice(0,30)),unopenedUsed:[],unopenedKind:{},
   quoteStatus:Object.fromEntries(lines.map(k=>[k,(st.get(x.key+'|'+k)||'?')+(/^거의/.test(st.get(x.key+'|'+k)||'')?' → 직접 확인: 각주 번호 · 서식 차이뿐(있음)':'')])),
   why:verdict==='ok'?'':fixes.map(f=>`[${f.field}] ${f.kind}: ${f.why}`).join(' / '),
   targetGrade:m.grade,grade:g.grade,gradeWhy:g.gradeWhy,worth:g.worth,worthKind:g.kind,worthWhy:g.worthWhy,
   answer:{main,also:also.filter(a=>a!==main),originalMain:x.answer,spelling:it.spelling,dictAlso:it.dictAlso||null,dictHits:sp?.dict||{},wikiSeen:sp?Object.fromEntries(Object.entries(sp.wiki).map(([k,v])=>[k,v?.exists?(v.redirectedFrom?'→'+v.title:'있음'):(v?.err?'조회 실패':'없음')])):{},note:sw?.note||''},
   note:[j.note||'',minor?'전공 용어 · 자잘한 이름':'',j.personAnswer?'인명':''].filter(Boolean).join(' · '),
   smallName:minor,smallNameWhy:minor?(g.worthWhy||''):'',person:j.personAnswer?{tier:j.personTier,why:j.personWhy}:null})}}
const chunks={};for(const c of part1){chunks[c.chunk]??={ready:0,ok:0,fix:0,reject:0};chunks[c.chunk].ready++;chunks[c.chunk][c.verdict]++}
fs.writeFileSync(A+'v145-newcards.json',JSON.stringify({done:true,chunks:ch.map(String),skipped:[],note:'V145 1부 — 새 문항 카드 28차(새카드-501~505 · 44장 · ready 44 · need 0 · drop 0). 재료 quote 228줄을 이 창이 기계로 대조(위키는 API 가 429 로 막혀 일반 문서 HTML 로 · 간격 2.5초) · 내용 짝짓기 sonnet 하위 4 · 블라인드 haiku(질문만 / 질문+힌트) · 등급 · 알가치 sonnet 4(금 10 표본) · 겹침 live-answers 24,125줄 + G150 ok 71장 + need 15 + 이번 묶음끼리 · ok 11장 직접 재독',cards:part1},null,1));
const t={ok:0,fix:0,reject:0};for(const c of part1)t[c.verdict]++;console.log('part1',t,chunks);
const gm={};for(const c of part1){const k=c.targetGrade+'>'+c.grade;gm[k]=(gm[k]||0)+1}console.log(gm);
const wd={1:0,2:0,3:0};for(const c of part1)wd[c.worth]++;console.log('worth',wd);const bc={};for(const c of part1)bc[c.blindClass]=(bc[c.blindClass]||0)+1;console.log('blind',bc);
console.log('minor/worth1',part1.filter(c=>c.worth<=1).map(c=>c.key+':'+c.answer.originalMain).join(', '));
const byChunk={};for(const c of part1){(byChunk[c.chunk]??=[]).push(c.grade)}console.log(JSON.stringify(byChunk));
console.log('near?',part1.filter(c=>c.blindClass==='near?').map(c=>c.key+':'+c.answer.originalMain+'←'+c.blindAnswer).join(' | '));
