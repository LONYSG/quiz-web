import {CH} from "./cfg.mjs";
import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const T='../../../../web-desk/tone/';
const nc=R('../v139-newcards.json');const cards=nc.cards;
const mat=new Map(),cat=new Map(),ans=new Map(),needs=[];
for(const n of CH){const m=R(T+`보낼것/새재료-${n}.json`);for(const it of m.items){mat.set(it.key,it);cat.set(it.key,[it.major,it.mid,it.sub].join(' > '))}
 for(const x of R(T+`받은것/새카드-${n}.json`).cards){ans.set(x.key,x);if(x.status!=='ready')needs.push({key:x.key,n,a:x.answer,why:x.note})}}
const L=[];const P=(s='')=>L.push(s);
const cnt=(arr,f)=>arr.reduce((a,x)=>{const k=f(x);a[k]=(a[k]||0)+1;return a},{});
const ok=cards.filter(c=>c.verdict==='ok'),fix=cards.filter(c=>c.verdict==='fix'),rej=cards.filter(c=>c.verdict==='reject');
// ---- 묶음별
P('## 묶음별 표 (재료 · ready · need · ok · fix · 목표 등급)');
P('| 묶음 | 목표 | 재료 | ready | need | ok | fix | fix 키 |');P('|---|---|---|---|---|---|---|---|');
for(const n of CH){const m=R(T+`보낼것/새재료-${n}.json`);const cs=cards.filter(c=>+c.chunk===n);const nd=needs.filter(x=>x.n===n).length;
 P(`| ${n} | ${m.grade} | ${m.items.length} | ${cs.length} | ${nd} | ${cs.filter(c=>c.verdict==='ok').length} | ${cs.filter(c=>c.verdict==='fix').length} | ${cs.filter(c=>c.verdict==='fix').map(c=>c.key).join(' ')} |`)}
P(`| 합계 | | ${[...mat.keys()].length} | ${cards.length} | ${needs.length} | ${ok.length} | ${fix.length} | |`);P();
// ---- fix 목록
P('## fix 마다 한 줄 (키 · 정답 · 칸 · 꼴 · 구절 · 까닭)');
for(const c of fix)for(const f of c.fixes)P(`- ${c.key} ${c.answer.main} · ${f.field} · ${f.kind} · "${String(f.span).slice(0,70)}" · ${String(f.why).slice(0,200)}`);
P();
// ---- fix 꼴
const kinds=cnt(fix.flatMap(c=>c.fixes.map(f=>f.kind+'/'+f.field)),x=>x);P('## fix 의 꼴 수(칸/꼴)');P(JSON.stringify(kinds));
const k2=cnt(fix.flatMap(c=>[...new Set(c.fixes.map(f=>f.kind))]),x=>x);P('장 단위 꼴: '+JSON.stringify(k2));P();
// ---- 설 대목
P('## 설 대목 표 (재료 legend 줄이 있는 장 · 판정자가 설 대목으로 본 장)');
const legCards=[];for(const [k,it] of mat){const ls=[it.core,...(it.story||[]),it.hintIdea].some(s=>s&&s.legend)||it.legend;if(ls&&cards.find(c=>c.key===k))legCards.push(k)}
P('| 키 | 정답 | 판정자의 설 표시 | 설로 밝혔나 | 판정 |');P('|---|---|---|---|---|');
for(const k of legCards){const c=cards.find(c=>c.key===k);P(`| ${k} | ${c.answer.main} | ${c.legend?'예':'아니오(카드가 그 줄을 쓰지 않음)'} | ${c.legendNote?c.legendNote.slice(0,80):'-'} | ${c.verdict} |`)}
P(`재료 legend 줄 장 ${legCards.length}장(ready) 가운데 판정자가 설 대목으로 본 것 ${cards.filter(c=>c.legend).length}장.`);P();
// ---- 등급
P('## 등급 표 (대분류 × 목표 → 판정)');
const gm={};for(const c of cards){const big=cat.get(c.key).split(' > ')[0];const k=`${big}|목표${c.targetGrade}`;gm[k]??={};gm[k][c.grade]=(gm[k][c.grade]||0)+1}
P('| 대분류 | 목표 | 5 | 4 | 3 | 2 | 1 | 합 |');P('|---|---|---|---|---|---|---|---|');
for(const [k,v] of Object.entries(gm).sort()){const [b,t]=k.split('|');P(`| ${b} | ${t} | ${v[5]||0} | ${v[4]||0} | ${v[3]||0} | ${v[2]||0} | ${v[1]||0} | ${Object.values(v).reduce((a,b)=>a+b,0)} |`)}
const tot=cnt(cards,c=>`목표${c.targetGrade}→${c.grade}`);P('전체: '+JSON.stringify(tot));
const dist=cnt(cards,c=>c.grade);P('판정 등급 분포: '+JSON.stringify(dist));P();
const low=cards.filter(c=>c.targetGrade===5&&c.grade<=3);
P(`## 목표 5 인데 3 이하 (${low.length}장) — 소분류별`);
const bySub={};for(const c of low){const m=mat.get(c.key);const k=`${m.mid} > ${m.sub}`;(bySub[k]??=[]).push(c)}
for(const [k,v] of Object.entries(bySub).sort((a,b)=>b[1].length-a[1].length)){const tgt=cards.filter(c=>c.targetGrade===5&&(()=>{const m=mat.get(c.key);return `${m.mid} > ${m.sub}`===k})()).length;P(`- ${k}: 목표 5 ${tgt}장 중 3 이하 ${v.length}장 — ${v.map(c=>`${c.key} ${c.answer.main}(${c.grade}: ${String(c.gradeWhy).replace(/^\d\s—\s/,'').slice(0,40)})`).join(' / ')}`)}
P();
// ---- 알가치
P('## 알가치 분포 · 알가치 1 · 자잘한 이름');
P('알가치 분포: '+JSON.stringify(cnt(cards,c=>c.worth)));
const small=cards.filter(c=>c.smallName);P(`알가치 1 · smallName ${small.length}장(목표 4 · 5 라 표시만 · 사실이 맞으면 ok — 찬종 12-03 "빼지 말고 다 넣자"): `+small.map(c=>`${c.key} ${c.answer.main}(${c.grade})`).join(', '));
P('인명 정답: '+(cards.filter(c=>c.person).length?cards.filter(c=>c.person).map(c=>`${c.key} ${c.answer.main} ${c.person.tier}`).join(', '):'0장(판정자가 인명 정답으로 표시한 장 없음 — 야누스(신) · 니퍼(개) · 레오(사자) 등은 인명이 아님)'));P();
// ---- 블라인드
P('## 블라인드');
const bc=cnt(cards,c=>c.blindClass);P('분류: '+JSON.stringify(bc)+' (match=같음 · same=같음 취급(add) · near=이웃 · miss=모름/틀림 · wide=넓음(fix))');
for(const c of cards.filter(c=>c.blindClass!=='match')){P(`- [${c.blindClass}] ${c.key} 정답 ${c.answer.main} | 블라인드: ${c.blindAnswer}${c.add?' | add: '+c.add:''}${c.verdict==='fix'&&c.blindClass==='wide'?' | fix':''}`)}
P();
fs.writeFileSync('report-body.txt',L.join('\n'));console.log(L.length,'lines');
