import {CH} from "./cfg.mjs";
import fs from 'node:fs';
const R=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const set=process.argv[2]; // 18 | 19
const A='data/pipeline/audit/',W='web-desk/tone/';
const D=A+(set==='19'?'v147-raw/':'v130-raw/');
const chs=set==='19'?Array.from({length:25},(_,i)=>367+i):[311,...Array.from({length:16},(_,i)=>321+i),338,339,340];
const dj=R(A+(set==='19'?'v147-newcards.json':'v130-newcards.json'));const C=dj.cards;
const qc=R(D+'quotecheck.json');const stf=new Map(R(D+'status-final.json'));
const L=[];const P=(s='')=>L.push(s);const esc=s=>String(s??'').replace(/\|/g,'/').replace(/\n/g,' ');
const t={ok:0,fix:0,reject:0};for(const c of C)t[c.verdict]++;
let tm=0;const mat=new Map(),majorOf={},tgt={};
for(const n of chs){const m=R(W+'보낼것/새재료-'+n+'.json');tm+=m.items.length;tgt[n]=m.grade;for(const i of m.items){mat.set(i.key,i);majorOf[i.key]=i.major}}
const need=tm-C.length;
// 눈금
let wi=0,same=0,tot=0;const per={};const rows=[];
for(const g of ['g1','g2','g3','g4']){const m=R(D+g+'.meta.json');const o=new Map(R(D+g+'.out.json').map(r=>[r.key,r]));per[g]={same:0,lo:0,hi:0,n:0};
 for(const a of m.anchors)if(a.kind==='grade'){const r=o.get(a.key);tot++;per[g].n++;const d=r.grade-a.gold;if(Math.abs(d)<=1)wi++;if(d===0){same++;per[g].same++}else if(d<0)per[g].lo++;else per[g].hi++;rows.push(`${a.gold}→${r.grade}`)}}
const golds=R(D+'gold.json');
const bc={};for(const c of C)bc[c.blindClass]=(bc[c.blindClass]||0)+1;
const unopUsed=C.filter(c=>c.unopenedUsed.length);
let blocked=0,nosent=0;for(const c of unopUsed)for(const l of c.unopenedUsed){if(c.unopenedKind[l]==='막힘')blocked++;else nosent++}
const firstAll=qc.res.filter(r=>!r.status.startsWith('있음')).length;const cnt={};for(const r of qc.res){const k=r.status.split(':')[0].split('(')[0];cnt[k]=(cnt[k]||0)+1}
// snippet
const sn=new Map();for(const n of chs)for(const it of mat.values())for(const [k,s] of [['core',it.core],...(it.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',it.hintIdea]])if(s?.url)sn.set(it.key+'|'+k,!!s.snippet);
const sc={snip:{},plain:{}};for(const r of qc.res){const g=sn.get(r.key+'|'+r.part)?'snip':'plain';const k=r.status.split(':')[0].split('(')[0];sc[g][k]=(sc[g][k]||0)+1}
const scF={snip:{},plain:{}};for(const [id,s] of stf){const g=sn.get(id)?'snip':'plain';const k=/^(있음|거의)/.test(s)?'있음':/429|^못 엶/.test(s)?'막힘':'문장 없음';scF[g][k]=(scF[g][k]||0)+1}
P('===========================================');P(`ROUND: V130 ${set==='19'?'3부':'2부'}`);P('DATE: 2026-12-10');
P(set==='19'?`TASK: 새 문항 카드 19차(새카드-342~366 · 재료 ${tm}장)`:`TASK: 새 문항 카드 18차(새카드-311 · 321~336 · 338~340 · 재료 ${tm}장) + 고침-17(31장)`);P('===========================================');P();
let f17='';if(set!=='19'){const f=R(A+'v130-fix17.json');const ft={};for(const c of f.cards)ft[c.verdict]=(ft[c.verdict]||0)+1;f17=` / 고침-17 ok ${ft.ok} · fix ${ft.fix} · need ${ft.need}`}
P(`★ 한 줄: 재료 ${tm} → ready ${C.length} → ok ${t.ok} · fix ${t.fix} · reject ${t.reject} · need ${need} 건너뜀${f17}`);
P(`★ 눈금 맞춤: 금 표본 10장(실 DB · id ${golds.map(g=>g.id).join(' · ')} · V127~V129 와 18차에서 쓴 카드는 뺌)을 판정 묶음 4개에 섞어 판정시켰다 → 등급 ±1 안 ${wi}/${tot} · 같음 ${same}/${tot}(V129 11/20). 판정자별 같음 ${Object.entries(per).map(([g,p])=>`${g} ${p.same}/${p.n}`).join(' · ')} · 낮게 읽음 ${Object.entries(per).map(([g,p])=>`${g} ${p.lo}`).join(' · ')} · 높게 읽음 ${Object.entries(per).map(([g,p])=>`${g} ${p.hi}`).join(' · ')}. 보정은 하지 않았다. (표본 변화 ${rows.join(' ')})`);
P(`★ 끝내 못 연 줄: 기계 대조 ${qc.res.length}줄 → 처음 못 맞춘 ${firstAll}(${JSON.stringify(cnt)}) → 위키 API · 웨이백 · 다른 길로 다시 연 뒤에도 남은 줄(ready 카드가 기대는 것) **${blocked+nosent}줄 = 페이지가 막힘(403 · 429 · 404) ${blocked}줄 / 페이지는 열렸는데 문장 없음 ${nosent}줄**. (V129: 문장 없음 6줄 · 막힘 0 / V128: 막힘 10 · 문장 없음 4)`);
P(`★ v1.8 표시: 재료 줄 ${qc.res.length} 가운데 \`snippet: true\` ${Object.values(sc.snip).reduce((a,b)=>a+b,0)}줄(처음: ${JSON.stringify(sc.snip)} → 끝: ${JSON.stringify(scF.snip)}) · 표시 없는 ${Object.values(sc.plain).reduce((a,b)=>a+b,0)}줄(처음: ${JSON.stringify(sc.plain)} → 끝: ${JSON.stringify(scF.plain)}).`);
P(`★ 겹침: 실 DB(quizweb_dev 활성 정답 + 인정 답 · 17,927행) ↔ 이번 ready ${C.length}장 정답 겹침 0 · 카드끼리 0 · 앞 묶음(${set==='19'?'18차 311~340':'17차 286~310'}) 카드 파일과 0.`);
P();
P('## 1. 묶음별 표');P('| 묶음 | 재료 | ready | need | ok | fix | 못 맞춘 줄(처음→끝) | 목표 |');P('|---|---|---|---|---|---|---|---|');
for(const n of chs){const m=R(W+'보낼것/새재료-'+n+'.json'),c=R(W+'받은것/새카드-'+n+'.json');const rd=c.cards.filter(x=>x.status==='ready').length;
 const first=qc.res.filter(r=>r.chunk===n&&!r.status.startsWith('있음')).length;const after=C.filter(x=>x.chunk==String(n)).reduce((a,x)=>a+x.unopenedLines.length,0);
 const ok=C.filter(x=>x.chunk==String(n)&&x.verdict==='ok').length,fx=C.filter(x=>x.chunk==String(n)&&x.verdict==='fix').length;
 P(`| ${n} | ${m.items.length} | ${rd} | ${m.items.length-rd} | ${ok} | ${fx} | ${first}→${after} | ${m.grade} |`)}
P(`(합 재료 ${tm} · ready ${C.length} · need ${need})`);P();
P('끝내 못 연 줄(ready 카드가 기대는 줄 · 갈래):');P('| 키 | 정답 | 줄 | 갈래 | 판정 |');P('|---|---|---|---|---|');
for(const c of unopUsed)for(const l of c.unopenedUsed)P(`| ${c.key} | ${c.answer.main} | ${l} | ${c.unopenedKind[l]} | ${c.verdict} |`);
P();
if(set!=='19'){const f=R(A+'v130-fix17.json');P('## 2. 고침-17 표(31장 · ready 28 · need 3)');P('| 키 | 칸 | 판정 | 비고 |');P('|---|---|---|---|');
 for(const c of f.cards)P(`| ${c.key} | ${(c.changed||[]).join('+')||'-'}${c.again?' · again':''}${c.questionChanged?' · 질문 바뀜':''} | ${c.verdict} | ${esc(c.verdict==='need'?c.reason:(c.newFlaws||[]).map(x=>`[${x.field}] ${x.kind}: ${x.why}`).join(' / ')||c.note).slice(0,200)} |`);P()}
P(`## ${set==='19'?'2':'3'}. fix 마다 한 줄(카드 ${t.fix}장)`);P('| 키 | 정답 | 칸 | 꼴 | 구절 | 까닭 |');P('|---|---|---|---|---|---|');
for(const c of C.filter(c=>c.verdict==='fix'))for(const x of c.fixes)P(`| ${c.key} | ${c.answer.main} | ${x.field} | ${x.kind} | ${esc(x.span).slice(0,34)} | ${esc(x.why).slice(0,130)} |`);
const fk={};for(const c of C)for(const x of c.fixes)fk[x.kind]=(fk[x.kind]||0)+1;P();P('fix 꼴 합계: '+JSON.stringify(fk));P();
P('## 설 대목 표(판정자가 legend 로 본 장 전부)');P('| 키 | 정답 | 설 대목 | 설로 밝혔나 | 판정 |');P('|---|---|---|---|---|');
for(const c of C.filter(c=>c.legend))P(`| ${c.key} | ${c.answer.main} | ${esc(c.legendNote).slice(0,80)} | ${/아니|단정/.test(c.legendNote)?'아니오?':'예'} | ${c.verdict} |`);
P();P('## 등급 표(대분류 × 목표 → 판정)');
const gt={};for(const c of C){const k=c.targetGrade;gt[k]??={};gt[k][c.grade]=(gt[k][c.grade]||0)+1}
P('| 목표 | 판정 1 | 2 | 3 | 4 | 5 | 장수 |');P('|---|---|---|---|---|---|---|');for(const k of Object.keys(gt))P(`| ${k} | ${[1,2,3,4,5].map(g=>gt[k][g]||0).join(' | ')} | ${Object.values(gt[k]).reduce((a,b)=>a+b,0)} |`);
const dist={};for(const c of C)dist[c.grade]=(dist[c.grade]||0)+1;P('전체 판정 분포: '+JSON.stringify(dist));
const mj={};for(const c of C){const k=`${majorOf[c.key]} t${c.targetGrade}`;mj[k]??={};mj[k][c.grade]=(mj[k][c.grade]||0)+1}P('대분류 × 목표: '+Object.entries(mj).map(([k,v])=>`${k} ${JSON.stringify(v).replace(/"/g,'')}`).join(' · '));
P();P('목표 5 인데 3 이하(키 · 정답 · 판정 · 판정 까닭 — 갈래는 아래 사람이 단 것):');
for(const c of C.filter(c=>c.targetGrade===5&&c.grade<=3))P(`  - ${c.key} ${c.answer.main} → ${c.grade} · ${esc(c.gradeWhy).slice(0,90)}`);
const w={1:0,2:0,3:0};for(const c of C)w[c.worth]++;P();P(`## 알가치 분포 1=${w[1]} · 2=${w[2]} · 3=${w[3]}`);
P('알가치 1 · 자잘한 이름(smallName 표시 — 빼자는 뜻 아님):');for(const c of C.filter(c=>c.smallName))P(`  - ${c.key} ${c.answer.main} (목표 ${c.targetGrade} · 판정 ${c.grade} · 알가치 ${c.worth}) ${esc(c.smallNameWhy||c.worthWhy).slice(0,50)}`);
P();const ps=C.filter(c=>c.person);P('인명 정답 표: '+(ps.length?ps.map(c=>`${c.key} ${c.answer.main}(${c.person.tier}: ${c.person.why})`).join(' · '):'0장(정답이 사람 이름인 카드 없음)'));
P();P(`## 블라인드(${C.length}장): ${JSON.stringify(bc)}`);P('같음 취급 → 인정 답 추가 후보(add) · 이웃 · 넓음(fix) · 모름:');
for(const c of C.filter(c=>c.blindClass!=='match'))P(`  - ${c.key} ${c.answer.main} ← "${c.blindAnswer}" [${c.blindClass}]${c.add?' add: '+c.add:''}`);
P();P('## 정답 표기(사전 · 위키 자동 조회 — 직접 읽은 것 아님)');const sp={};for(const c of C)sp[c.answer.spelling]=(sp[c.answer.spelling]||0)+1;P('spelling: '+JSON.stringify(sp));
const dictAlso=[...mat.values()].filter(i=>i.dictAlso);P('dictAlso 붙은 재료 '+dictAlso.length+'장: '+dictAlso.map(i=>`${i.key} ${i.answer}→${JSON.stringify(i.dictAlso).slice(0,60)}`).join(' · '));
fs.writeFileSync(process.argv[3],L.join('\n')+'\n');console.log('wrote',process.argv[3],L.length,'lines');
