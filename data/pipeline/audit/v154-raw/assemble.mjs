import fs from 'node:fs';
import {R,D,ROOT,load,CH} from './lib.mjs';
import {normalizeAnswer as N} from '../../../../shared/dist/index.js';
import {checkHint} from '../../../../scripts/hint-check.mjs';
const {all,need}=load();
const J=new Map();for(let i=1;i<=8;i++)for(const j of R(D+`k${i}.out.json`))J.set(j.key,j);
const G=new Map();for(let i=1;i<=6;i++){const m=new Map(R(D+`g${i}.meta.json`).map(x=>[x.id,x]));for(const r of R(D+`g${i}.out.json`)){const x=m.get(r.key);if(x?.key)G.set(x.key,r)}}
const B=R(D+'blind.json');const st=new Map(R(D+'quotecheck.json').res.map(r=>[r.key+'|'+r.part,r.status]));
for(const p of [1,2,3,4])st.set('n16506|story'+p,'있음(원본 HTML의 본문 JSON · curl 재확인)');
const F=(field,kind,span,why,right)=>({field,kind,span,why,right});
const DROP={n16304:'해설의 "설득"은 황제를 설득한 이야기로 읽힘(story1) · 누가 제안했는지는 약함 — ok+note',n16384:'"한국고용정보원"은 quote 에 없지만 같은 주소 본문에 있음(이 창 확인)',n16564:'"속초 · 수중 방파제 설치"는 같은 주소 본문에 있음(이 창 확인)',n16781:'블라인드 둘 다 "카빙 턴" — "날을 세워 방향을 바꾸는"이 카빙의 통상 뜻풀이(약함: 미끄러지지 않는다는 특징이 질문에 있으면 더 좋음)'};
const ADDF={
 n16466:[F('explanation','form','술밑을 솥에 넣고 소주를 고아 내는데, 이때 솥바닥에 잘 눌어붙지 않게 하려는 거죠','무엇이(메좁쌀을 고집하는 것이) 눌어붙지 않게 하려는 것인지 빠져 증류하는 까닭처럼 읽힘(story2)','"메좁쌀을 고집하는 건 … 솥바닥에 눌어붙지 않게 하려는 것" 처럼 주어를 세움')],
 n16641:[F('explanation','form','마태오 복음서 3장 7~10절과 누가복음서 3장 7~9절','한 문장에서 복음서 이름 표기가 섞임(마태오 ↔ 누가) · 힌트의 "마르코"와도 다른 계통','한 계통으로 맞춤(마태오 · 마르코 · 루카 또는 마태 · 마가 · 누가)')],
 n16742:[F('question','unique','갑옷 위에 입던 옷','타바드도 갑옷 위에 입어 문장으로 편을 알리던 옷 — 블라인드 A · B 모두 "타바드"','14세기에 앞자락이 짧아지고 뒷자락이 길어진 것처럼 서코트만의 특징을 질문에 넣음(재료 story2 · hintIdea 안에서)')]};
const KILL={n16385:'question·number 는 원문 확인: 헤럴드경제 v.daum.net/v/20250814235136795 "창씨개명을 하기 닷새 전에 쓴 시가 《참회록》" (위키 core 문장은 "내기 닷새 후"로 앞뒤가 거꾸로 · 참회록 1942-01-24)'};
const live=R(D+'live-answers.json');const lq=new Set(live.rows.map(r=>N(r[1])));
const ADD={n16587:'사이드스티치',n16601:'콜드 쇼크 반응',n16623:'엘프스테덴 투어',n16624:'썰매 아이스하키',n16644:'문서설',n16645:'위키드 바이블',n16663:'대악취 사건',n16666:'지남거',n16689:'성 루시아 축일',n16722:'하카를',n16728:'이형동원어',n16761:'작가의 죽음',n16762:'워키토키',n16767:'코스믹 호러',n16770:'씨티그룹 센터'};
for(const [k,a] of Object.entries(ADD))if(lq.has(N(a))){console.log('ADD 겹침',k,a);delete ADD[k]}
const DROPA={n16382:['내포']};
const reread=new Set(all.map(o=>o.x.key));
const cards=all.map(({n,x,it,target})=>{const k=x.key;const j=J.get(k),g=G.get(k),a=B.A[k],b=B.B[k];
 let fixes=DROP[k]?[]:(j.fixes||[]).filter(f=>!(k==='n16783'&&f.kind==='translate'&&false));
 fixes=[...fixes,...(ADDF[k]||[])];
 const hb=checkHint({hint:x.hint,answer:x.answer,variants:x.also||[],question:x.question,explanation:x.explanation});
 const verdict=fixes.length?(j.verdict==='reject'?'reject':'fix'):'ok';
 const cls=(r)=>r.match?'match':(r.got==='모름'?'miss':(N(r.got)===N(ADD[k]||'')?'same':'other'));
 const lines=[['core',it.core],...(it.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',it.hintIdea]].filter(l=>l[1]?.url).map(l=>l[0]);
 const person=fixes.some(f=>f.kind==='person'||String(f.why).includes('사람풀이'));
 const minor=!!j.minor||g.worth<=1;
 return{key:k,chunk:String(n),researcher:'web',verdict,blind:a.got,blindClass:cls(a),blindOthers:a.others,blindAnswerWithHint:b.got,blindClassWithHint:cls(b),blindOthersWithHint:b.others,add:ADD[k]||null,adds:ADD[k]?[ADD[k]]:[],drop:DROPA[k]||[],swap:null,claims:j.claims,fixes,
 legend:!!j.legend,legendNote:j.legendNote||'',wikiOnlyBone:!!j.wikiOnlyBone,hintGate:(hb?.block||[]).map(z=>z.frag),hintGateJudge:j.hintGate||[],garble:[],unopenedLines:lines.filter(l=>!/^(있음|거의)/.test(st.get(k+'|'+l)||'?')),unsureLines:j.unsureLines||[],
 why:fixes.map(f=>`[${f.field}] ${f.kind}: ${f.why}`).join(' / '),targetGrade:target,grade:g.grade,gradeWhy:g.gradeWhy,worth:g.worth,worthKind:g.kind,worthWhy:g.worthWhy,
 answer:{main:x.answer,also:x.also||[],spelling:it.spelling,note:it.dictAlso?'dictAlso '+JSON.stringify(it.dictAlso):''},
 note:[j.note,DROP[k]&&('이 창: '+DROP[k]),KILL[k]&&('이 창: '+KILL[k]),minor&&'자잘한 이름'].filter(Boolean).join(' · '),smallName:minor,smallNameWhy:minor?g.worthWhy:'',personFix:person,person:j.personAnswer?{tier:j.personTier,why:j.personWhy}:null,personNames:j.personNames||[],sub:it.sub,reread:reread.has(k)&&verdict==='ok'}});
fs.writeFileSync(ROOT+'data/pipeline/audit/v154-newcards.json',JSON.stringify({done:true,chunks:CH.map(String),skipped:[],need:need.map(o=>({key:o.x.key,answer:o.x.answer,chunk:String(o.n),why:o.x.note})),note:'quote 기계 대조 873줄(있음 861 · 거의 8 · 없음 4=건천 뉴스1, 원본 HTML 로 재확인) · 내용 판정 sonnet 8 · 블라인드 haiku 8(A 질문만 · B 질문+힌트) · 등급 · 알가치 sonnet 6(금 10 + 알가치 눈금 5 섞음) · 힌트 게이트 checkHint · 사전 · ok 장 해설 · 힌트 전수 재독',cards},null,1));
const cnt=(f)=>cards.filter(f).length;const tal=(f)=>{const o={};for(const c of cards){const k=f(c);o[k]=(o[k]||0)+1}return o};
console.log('n',cards.length,tal(c=>c.verdict),'need',need.length);
console.log('grade',tal(c=>c.grade),'ok grade',(()=>{const o={};for(const c of cards.filter(c=>c.verdict==='ok'))o[c.grade]=(o[c.grade]||0)+1;return o})());
console.log('worth',tal(c=>c.worth),'small',cnt(c=>c.smallName));
const shapes={};for(const c of cards)for(const s of new Set(c.fixes.map(f=>f.kind)))shapes[s]=(shapes[s]||0)+1;console.log('shapes',shapes,'personFix',cnt(c=>c.personFix));
console.log('t5',cnt(c=>c.targetGrade===5),'le3',cnt(c=>c.targetGrade===5&&c.grade<=3),'t4',cnt(c=>c.targetGrade===4),'le2',cnt(c=>c.targetGrade===4&&c.grade<=2),'t4=5',cnt(c=>c.targetGrade===4&&c.grade===5));
console.log('legend',cnt(c=>c.legend),'wikiOnly',cnt(c=>c.wikiOnlyBone),'adds',cnt(c=>c.verdict==='ok'&&c.add),'drop',cnt(c=>c.verdict==='ok'&&c.drop.length));
console.log('blind A',tal(c=>c.blindClass),'B',tal(c=>c.blindClassWithHint));
// report tables
let t='| 파일 | 소분류 | 목표 | 장수 | 판정 1·2·3·4·5 | fix·reject |\n|---|---|---|---|---|---|\n';
for(const n of CH){const cs=cards.filter(c=>c.chunk===String(n));const g=[0,0,0,0,0];for(const c of cs)g[c.grade-1]++;t+=`| ${n} | ${[...new Set(cs.map(c=>c.sub))].join(' + ')} | ${cs[0].targetGrade} | ${cs.length} | ${g.join(' · ')} | ${cs.filter(c=>c.verdict!=='ok').length} |\n`}
const low={};for(const c of cards.filter(c=>c.targetGrade===5&&c.grade<=3))(low[c.sub]??=[]).push(c.answer.main+'('+c.grade+')');
t+='\n목표 5 인데 3 이하 — 소분류별\n'+Object.entries(low).map(([s,v])=>`   - ${s}: ${v.join(' · ')}`).join('\n')+'\n';
t+='\n| 키 | 정답 | 판정 · 칸 · 꼴 | 어긋난 구절 → 까닭 |\n|---|---|---|---|\n';
const cl=(s,m)=>String(s||'').replace(/\s+/g,' ').replace(/\|/g,'/').slice(0,m);
for(const c of cards.filter(c=>c.verdict!=='ok'))t+=`| ${c.key} | ${c.answer.main} | ${c.verdict} · ${c.fixes.map(f=>f.field+'·'+f.kind).join(' + ')} | ${c.fixes.map(f=>`"${cl(f.span,50)}" → ${cl(f.why,150)}`).join(' ; ')} |\n`;
fs.writeFileSync(D+'report-tables.txt',t);
