import fs from 'node:fs';
import {R,D,ROOT,load,CH} from './lib.mjs';
import {normalizeAnswer as N} from '../../../../shared/dist/index.js';
import {checkHint} from '../../../../scripts/hint-check.mjs';
const {all,need,drop}=load();
const J=new Map();for(let i=1;i<=8;i++)for(const j of R(D+`k${i}.out.json`))J.set(j.key,j);
const G=new Map();for(let i=1;i<=6;i++){const m=new Map(R(D+`g${i}.meta.json`).map(x=>[x.id,x]));for(const r of R(D+`g${i}.out.json`)){const x=m.get(r.key);if(x?.key)G.set(x.key,r)}}
const B=R(D+'blind.json');const st=new Map(R(D+'quotecheck.json').res.map(r=>[r.key+'|'+r.part,r.status]));
const F=(field,kind,span,why,right)=>({field,kind,span,why,right});
const DROP={};
const ADDF={n17345:[F('hint','answerleak','꼬리','힌트 게이트(checkHint): 정답 꾀꼬리의 조각 "꼬리"가 힌트에 있음','"꼬리" 없이 다시 씀')],
 n17366:[F('hint','answerleak','나무','힌트 게이트(checkHint): 인정 답 매실나무의 조각 "나무"가 힌트에 있음','"나무" 없이 다시 씀')]};
const KILL={n17145:'원문 확인: 한국어 위키 "신증동국여지승람" — 동국여지승람은 성종 12년(1481) 완성(1478년은 팔도지리지). 재료 quote 의 연도가 틀림',
 n17189:'원문 확인: 영어 위키 "Pope John (numbering)" — 정식 교황 요한은 21명(번호만 23). 재료 quote 가 틀림',
 n17406:'원문 확인: 영어 위키 Áo dài 안에서 1930년 Cát Tường 디자인과 "1940s and 1950s" 문장이 어긋남 — 연대 삭제 권함',
 n17421:'원문 대체 확인: etymonline 403 → 영어 위키낱말사전(ekename)',n17422:'원문 대체 확인: 영어 위키낱말사전(rivus)',n17423:'원문 대체 확인: 영어 위키낱말사전(parasole)',n17424:'원문 대체 확인: 영어 위키낱말사전(eidos) · "1590년대"는 확인 못 함',
 n17147:'원문 확인: korea.kr 148875331 본문에 "실시간 검색어 1위" · "사" 자 연상 문장 있음'};
const live=R(D+'live-answers.json');const lq=new Set(live.rows.map(r=>N(r[1])));
const ADD={n16921:'젊은 베르터의 슬픔',n17065:'바가지를 긁는다'};
for(const [k,a] of Object.entries(ADD))if(lq.has(N(a))){console.log('ADD 겹침',k,a);delete ADD[k]}
const DROPA={n16806:['포켓볼'],n17065:['바가지']};
const reread=new Set(all.map(o=>o.x.key));
const cards=all.map(({n,x,it,target})=>{const k=x.key;const j=J.get(k),g=G.get(k),a=B.A[k],b=B.B[k];
 let fixes=[...(j.fixes||[])];
 fixes=[...fixes,...(ADDF[k]||[])];
 const hb=checkHint({hint:x.hint,answer:x.answer,variants:x.also||[],question:x.question,explanation:x.explanation});
 const verdict=j.verdict==='reject'?'reject':fixes.length?'fix':'ok';
 const cls=(r)=>r.match?'match':(r.got==='모름'?'miss':(N(r.got)===N(ADD[k]||'')?'same':'other'));
 const lines=[['core',it.core],...(it.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',it.hintIdea]].filter(l=>l[1]?.url).map(l=>l[0]);
 const person=fixes.some(f=>f.kind==='person'||String(f.why).includes('사람풀이'));
 const minor=!!j.minor||g.worth<=1;
 return{key:k,chunk:String(n),researcher:'web',verdict,blind:a.got,blindClass:cls(a),blindOthers:a.others,blindAnswerWithHint:b.got,blindClassWithHint:cls(b),blindOthersWithHint:b.others,add:ADD[k]||null,adds:ADD[k]?[ADD[k]]:[],drop:DROPA[k]||[],swap:null,claims:j.claims,fixes,
 legend:!!j.legend,legendNote:j.legendNote||'',wikiOnlyBone:!!j.wikiOnlyBone,hintGate:(hb?.block||[]).map(z=>z.frag),hintGateJudge:j.hintGate||[],garble:[],unopenedLines:lines.filter(l=>!/^(있음|거의)/.test(st.get(k+'|'+l)||'?')),unsureLines:j.unsureLines||[],
 why:fixes.map(f=>`[${f.field}] ${f.kind}: ${f.why}`).join(' / '),targetGrade:target,hintClass:j.hintClass,nameAnswer:!!j.nameAnswer,nameKnown:!!j.nameKnown,grade:g.grade,gradeWhy:g.gradeWhy,worth:g.worth,worthKind:g.kind,worthWhy:g.worthWhy,
 answer:{main:x.answer,also:x.also||[],spelling:it.spelling,note:it.dictAlso?'dictAlso '+JSON.stringify(it.dictAlso):''},
 note:[j.note,DROP[k]&&('이 창: '+DROP[k]),KILL[k]&&('이 창: '+KILL[k]),minor&&'자잘한 이름'].filter(Boolean).join(' · '),smallName:minor,smallNameWhy:minor?g.worthWhy:'',personFix:person,person:j.personAnswer?{tier:j.personTier,why:j.personWhy}:null,personNames:j.personNames||[],sub:it.sub,reread:reread.has(k)&&verdict==='ok'}});
fs.writeFileSync(ROOT+'data/pipeline/audit/v158-newcards.json',JSON.stringify({done:true,chunks:CH.map(String),skipped:[],need:need.map(o=>({key:o.x.key,answer:o.x.answer,chunk:String(o.n),why:o.x.note})),gptDrop:drop.map(o=>({key:o.x.key,answer:o.x.answer,chunk:String(o.n),why:o.x.note})),note:'quote 기계 대조 1306줄(있음 1288 · 거의 1 · 없음 3 · 못 엶 14) · 내용 판정 sonnet 8(n17029 는 검수 창) · 블라인드 haiku 12(A 질문만 · B 질문+힌트) · 등급 · 알가치 sonnet 6(금 10 + 알가치 눈금 5 섞음) · 힌트 게이트 checkHint · 사전 · ok 장 4장에 1장꼴 재독 · 실 DB 11,835 겹침 2회 0',cards},null,1));
const cnt=(f)=>cards.filter(f).length;const tal=(f)=>{const o={};for(const c of cards){const k=f(c);o[k]=(o[k]||0)+1}return o};
console.log('n',cards.length,tal(c=>c.verdict),'need',need.length);
console.log('grade',tal(c=>c.grade),'ok grade',(()=>{const o={};for(const c of cards.filter(c=>c.verdict==='ok'))o[c.grade]=(o[c.grade]||0)+1;return o})());
console.log('worth',tal(c=>c.worth),'small',cnt(c=>c.smallName));
const shapes={};for(const c of cards)for(const s of new Set(c.fixes.map(f=>f.kind)))shapes[s]=(shapes[s]||0)+1;console.log('shapes',shapes,'personFix',cnt(c=>c.personFix));
console.log('t5',cnt(c=>c.targetGrade===5),'le3',cnt(c=>c.targetGrade===5&&c.grade<=3),'t4',cnt(c=>c.targetGrade===4),'le2',cnt(c=>c.targetGrade===4&&c.grade<=2),'t4=5',cnt(c=>c.targetGrade===4&&c.grade===5));
console.log('legend',cnt(c=>c.legend),'wikiOnly',cnt(c=>c.wikiOnlyBone),'adds',cnt(c=>c.verdict==='ok'&&c.add),'drop',cnt(c=>c.verdict==='ok'&&c.drop.length));
console.log('blind A',tal(c=>c.blindClass),'B',tal(c=>c.blindClassWithHint));
const hc=tal(c=>c.hintClass);console.log('hint',hc,'name',cnt(c=>c.nameAnswer),'nameUnknown',cnt(c=>c.nameAnswer&&!c.nameKnown));
console.log('t1 grade',tal(c=>c.targetGrade===1?c.grade:'other'));
let t='| 파일 | 소분류 | 장수 | 판정 1·2·3 | 힌트 가·나·다·라 | fix·reject |\n|---|---|---|---|---|---|\n';
for(const n of CH){const cs=cards.filter(c=>c.chunk===String(n));const g=[1,2,3].map(v=>cs.filter(c=>c.grade===v).length);const h=['가','나','다','라'].map(v=>cs.filter(c=>c.hintClass===v).length);t+=`| ${n} | ${[...new Set(cs.map(c=>c.sub))].join(' + ')} | ${cs.length} | ${g.join(' · ')} | ${h.join(' · ')} | ${cs.filter(c=>c.verdict!=='ok').length} |\n`}
t+='\n| 키 | 정답 | 판정 · 칸 · 꼴 | 어긋난 구절 → 까닭 |\n|---|---|---|---|\n';
const cl=(s,m)=>String(s||'').replace(/\s+/g,' ').replace(/\|/g,'/').slice(0,m);
for(const c of cards.filter(c=>c.verdict!=='ok'))t+=`| ${c.key} | ${c.answer.main} | ${c.verdict} · ${c.fixes.map(f=>f.field+'·'+f.kind).join(' + ')} | ${c.fixes.map(f=>`"${cl(f.span,40)}" → ${cl(f.why,90)}`).join(' ; ')} |\n`;
fs.writeFileSync(D+'report-tables.txt',t);
