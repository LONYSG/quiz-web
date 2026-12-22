import fs from 'node:fs';
import {R,D,ROOT,load,CH} from './lib.mjs';
import {normalizeAnswer as N} from '../../../../shared/dist/index.js';
import {checkHint} from '../../../../scripts/hint-check.mjs';
const {all,need,drop}=load();
const J=new Map();for(let i=1;i<=3;i++)for(const j of R(D+`k${i}.out.json`))J.set(j.key,j);
const G=new Map();for(let i=1;i<=2;i++){const m=new Map(R(D+`g${i}.meta.json`).map(x=>[x.id,x]));for(const r of R(D+`g${i}.out.json`)){const x=m.get(r.key);if(x?.key)G.set(x.key,r)}}
const B=R(D+'blind.json');const st=new Map(R(D+'quotecheck.json').res.map(r=>[r.key+'|'+r.part,r.status]));
const F=(field,kind,span,why,right)=>({field,kind,span,why,right});
const DROP={};const KILL={n17550:'원문 확인: ko.wikipedia 알까기 — story1 문장 있음(각주 번호 때문에 기계가 놓침)',n17505:'#784 도루의 인정 답 스틸과 글자는 같지만 다른 대상(야구·농구) — 겹침 아님'};
const ADDF={n17541:[F('question','open','성화대에 불을 붙이는 공식 행사','블라인드(haiku)가 질문만 · 힌트까지 두 번 다 "성화 점화(식)"로 답함 — 점화식이 질문에 그대로 맞는다','성화 점화를 빼고 "대회의 시작을 알리고 선수단이 입장하는 공식 행사"처럼 묻는다')]};
const live=R(D+'live-answers.json');const lq=new Set(live.rows.map(r=>N(r[1])));
const ADD={};
const DROPA={};
const reread=new Set(all.map(o=>o.x.key));
const cards=all.map(({n,x,it,target})=>{const k=x.key;const j=J.get(k),g=G.get(k),a=B.A[k],b=B.B[k];
 let fixes=[...(j.fixes||[])];
 fixes=[...fixes,...(ADDF[k]||[])];
 const hb=checkHint({hint:x.hint,answer:x.answer,variants:x.also||[],question:x.question,explanation:x.explanation});
 const verdict=j.verdict==='reject'?'reject':fixes.length?'fix':'ok';
 const cls=(r)=>r.match?'match':(r.got==='모름'?'miss':((ADD[k]||[]).map(N).includes(N(r.got))?'same':'other'));
 const lines=[['core',it.core],...(it.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',it.hintIdea]].filter(l=>l[1]?.url).map(l=>l[0]);
 const person=fixes.some(f=>f.kind==='person'||String(f.why).includes('사람풀이'));
 const minor=!!j.minor||g.worth<=1;
 return{key:k,chunk:String(n),researcher:'web',verdict,blind:a.got,blindClass:cls(a),blindOthers:a.others,blindAnswerWithHint:b.got,blindClassWithHint:cls(b),blindOthersWithHint:b.others,add:ADD[k]?ADD[k][0]:null,adds:ADD[k]||[],drop:DROPA[k]||[],swap:null,claims:j.claims,fixes,
 legend:!!j.legend,legendNote:j.legendNote||'',wikiOnlyBone:!!j.wikiOnlyBone,hintGate:(hb?.block||[]).map(z=>z.frag),hintGateJudge:j.hintGate||[],garble:[],unopenedLines:lines.filter(l=>!/^(있음|거의)/.test(st.get(k+'|'+l)||'?')),unsureLines:j.unsureLines||[],
 why:fixes.map(f=>`[${f.field}] ${f.kind}: ${f.why}`).join(' / '),targetGrade:target,hintClass:j.hintClass,nameAnswer:!!j.nameAnswer,nameKnown:!!j.nameKnown,grade:g.grade,gradeWhy:g.gradeWhy,worth:g.worth,worthKind:g.kind,worthWhy:g.worthWhy,
 answer:{main:x.answer,also:x.also||[],spelling:it.spelling,note:it.dictAlso?'dictAlso '+JSON.stringify(it.dictAlso):''},
 note:[j.note,DROP[k]&&('이 창: '+DROP[k]),KILL[k]&&('이 창: '+KILL[k]),minor&&'자잘한 이름'].filter(Boolean).join(' · '),smallName:minor,smallNameWhy:minor?g.worthWhy:'',personFix:person,person:j.personAnswer?{tier:j.personTier,why:j.personWhy}:null,personNames:j.personNames||[],sub:it.sub,reread:reread.has(k)&&verdict==='ok',defAsk:!!j.defAsk,insider:!!j.insider,nameImportant:!!j.nameImportant}});
fs.writeFileSync(ROOT+'data/pipeline/audit/v161-newcards.json',JSON.stringify({done:true,chunks:CH.map(String),skipped:[],need:need.map(o=>({key:o.x.key,answer:o.x.answer,chunk:String(o.n),why:o.x.note})),gptDrop:drop.map(o=>({key:o.x.key,answer:o.x.answer,chunk:String(o.n),why:o.x.note})),note:'quote 기계 대조 378줄(있음 362 · 거의 15 · 없음 1 — 원문에서 확인) · 내용 판정 sonnet 3 · 블라인드 haiku 4(A 질문만 · B 질문+힌트) · 등급 · 알가치 sonnet 2(실 DB 실측 금 9 + 알가치 눈금 섞음) · 힌트 게이트 checkHint · 사전 · 실 DB 12,078 겹침',cards},null,1));
const cnt=(f)=>cards.filter(f).length;const tal=(f)=>{const o={};for(const c of cards){const k=f(c);o[k]=(o[k]||0)+1}return o};
console.log('n',cards.length,tal(c=>c.verdict),'need',need.length);
console.log('grade',tal(c=>c.grade),'ok grade',(()=>{const o={};for(const c of cards.filter(c=>c.verdict==='ok'))o[c.grade]=(o[c.grade]||0)+1;return o})());
console.log('worth',tal(c=>c.worth),'small',cnt(c=>c.smallName));
const shapes={};for(const c of cards)for(const s of new Set(c.fixes.map(f=>f.kind)))shapes[s]=(shapes[s]||0)+1;console.log('shapes',shapes,'personFix',cnt(c=>c.personFix));
console.log('legend',cnt(c=>c.legend),'wikiOnly',cnt(c=>c.wikiOnlyBone),'adds',cnt(c=>c.verdict==='ok'&&c.add),'drop',cnt(c=>c.verdict==='ok'&&c.drop.length));
console.log('blind A',tal(c=>c.blindClass),'B',tal(c=>c.blindClassWithHint));
const hc=tal(c=>c.hintClass);console.log('hint',hc,'name',cnt(c=>c.nameAnswer),'nameUnknown',cnt(c=>c.nameAnswer&&!c.nameKnown));
console.log('target x grade',tal(c=>c.targetGrade+'>'+c.grade));console.log('worth ok',(()=>{const o={};for(const c of cards.filter(c=>c.verdict==='ok'))o[c.worth]=(o[c.worth]||0)+1;return o})());
for(const [lab,f] of [['easy',c=>c.chunk!=='679'],['mid',c=>c.chunk==='679']]){const l=cards.filter(f);const o=(g,ll=l)=>{const r={};for(const c of ll)r[g(c)]=(r[g(c)]||0)+1;return JSON.stringify(r)};console.log(lab,l.length,'grade',o(c=>c.grade),'ok',o(c=>c.grade,l.filter(c=>c.verdict==='ok')),'worth',o(c=>c.worth),'hint',o(c=>c.hintClass),'verdict',o(c=>c.verdict))}
for(const c of cards)if(c.insider||c.smallName)console.log('INS',c.key,c.answer.main,'g',c.grade,'w',c.worth,c.verdict,c.insider?'insider':'',c.smallName?'small':'');
let t='| 파일 | 소분류 | 장수 | 판정 1·2·3·4·5 | 힌트 가·나·다·라 | fix·reject |\n|---|---|---|---|---|---|\n';
for(const n of CH){const cs=cards.filter(c=>c.chunk===String(n));const g=[1,2,3,4,5].map(v=>cs.filter(c=>c.grade===v).length);const h=['가','나','다','라'].map(v=>cs.filter(c=>c.hintClass===v).length);t+=`| ${n} | ${[...new Set(cs.map(c=>c.sub))].join(' + ')} | ${cs.length} | ${g.join(' · ')} | ${h.join(' · ')} | ${cs.filter(c=>c.verdict!=='ok').length} |\n`}
t+='\n| 키 | 정답 | 판정 · 칸 · 꼴 | 어긋난 구절 → 까닭 |\n|---|---|---|---|\n';
const cl=(s,m)=>String(s||'').replace(/\s+/g,' ').replace(/\|/g,'/').slice(0,m);
for(const c of cards.filter(c=>c.verdict!=='ok'))t+=`| ${c.key} | ${c.answer.main} | ${c.verdict} · ${c.fixes.map(f=>f.field+'·'+f.kind).join(' + ')} | ${c.fixes.map(f=>`"${cl(f.span,40)}" → ${cl(f.why,90)}`).join(' ; ')} |\n`;
fs.writeFileSync(D+'report-tables.txt',t);
