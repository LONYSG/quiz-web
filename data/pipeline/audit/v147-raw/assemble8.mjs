import {CH} from "./cfg.mjs";
import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const T='../../../../web-desk/tone/';
const content={};for(const g of 'ABCD')for(const c of R('k'+g+'.out.json'))content[c.key]=c;
const grade=R('grade-map.json');
const bA=new Map(R('blindA-raw.json').map(b=>[b.key,b])),bB=new Map(R('blindB-raw.json').map(b=>[b.key,b]));
const {BC,ADD}=R('blindclass.json');
const st=new Map();for(const r of R('quotecheck.json').res)st.set(r.key+'|'+r.part,r.status);for(const [k,v] of R('status-final.json'))st.set(k,v);
const EXTRA={
 n14983:{field:'question',span:'카리브해의 따뜻한 물을 북쪽으로 나르는 표층 해류까지 포함해 표층과 심층의 물이 서로 이어져 흐르는 체계',why:'블라인드(haiku) 질문만 · 질문+힌트 모두 첫 답이 "열염 순환(전 지구 해양 컨베이어 벨트)" — 질문이 대서양이라는 글자 없이 표층 · 심층이 이어진다는 틀만 말해 더 넓은 열염 순환도 같이 맞게 읽힌다(AMOC 는 others 로 나옴)',right:'질문에 대서양 쪽으로만 읽히는 단서를 더한다(재료 story1 — 붕괴하면 되돌릴 수 없는 기후 티핑 포인트 하나 · story2 — 붕괴하면 유럽 기온 · 강수 · 적설이 크게 내려감 가운데 질문에 없는 것). "대서양"이라는 글자는 이름 속 낱말이라 쓰지 않는다',kind:'unique'},
 n14985:{field:'hint',span:'대기가 두 층으로 나뉘는 경계인 대류권계면',why:'재독에서 놓침(약함): quote 는 "대류권계면과 성층권 꼭대기에서 평가된다"뿐 — "두 층으로 나뉘는 경계"는 재료에 없는 풀이이고 대기는 두 층이 아니다(대류권계면은 대류권과 성층권의 경계). 해설 둘째 문장도 "평균을 내면 … 비교하는 데 쓸 수 있다"로 story2 의 평균과 story3 의 비교(인위적 온실가스)를 한 조건으로 이었다(뜻 차이는 작음)',right:'"대류권과 성층권의 경계인 대류권계면" 처럼 quote 안의 말로 · 해설은 "인위적 온실가스들의 커지는 영향을 시간에 따라 비교하는 데 쓸 수 있다"로',kind:'outside'}};
const cards=[];
for(const n of CH){const c=R(T+`받은것/새카드-${n}.json`);const m=R(T+`보낼것/새재료-${n}.json`);const mm=new Map(m.items.map(i=>[i.key,i]));
 for(const x of c.cards){if(x.status!=='ready')continue;const it=mm.get(x.key);const j=content[x.key];const a=bA.get(x.key),b=bB.get(x.key);const g=grade[x.key];
  let fixes=[...(j.fixes||[])];if(EXTRA[x.key])fixes.push(EXTRA[x.key]);
  const verdict=fixes.length?(j.verdict==='reject'?'reject':'fix'):'ok';
  const lines=[['core',it.core],...(it.story||[]).map((s,i)=>['story'+(i+1),s]),['hintIdea',it.hintIdea]].filter(([k,s])=>s&&s.url).map(([k])=>k);
  const bad=lines.filter(k=>{const s=st.get(x.key+'|'+k)||'?';return !/^(있음|거의)/.test(s)});
  const adds=ADD[x.key]||[];const also=[...new Set([...(x.also||[]),...adds])].filter(q=>q!==x.answer);
  const bcls=a.cls==='match'?'match':(BC[x.key]||'miss');const bclsH=b.cls==='match'?'match':(BC[x.key]||'miss');
  const minor=!!j.minor||(g.worth<=1);
  cards.push({key:x.key,chunk:String(n),researcher:'max-sonnet',verdict,blind:a.got,blindClass:bcls,blindAnswer:a.got,blindOthers:a.others,blindAnswerWithHint:b.got,blindOthersWithHint:b.others,blindClassWithHint:bclsH,blindReadable:a.read,add:adds[0]||null,adds,claims:j.claims,fixes,
   legend:!!j.legend,legendNote:j.legendNote||'',wikiOnlyBone:!!j.wikiOnlyBone,hintGate:j.hintGate||[],garble:j.garble||[],
   unopenedLines:bad.map(k=>k+' · '+(st.get(x.key+'|'+k)||'?').slice(0,40)),unsureLines:j.unsureLines||[],
   why:verdict==='ok'?'':fixes.map(f=>`[${f.field}] ${f.kind}: ${f.why}`).join(' / '),
   targetGrade:m.grade,grade:g.grade,gradeWhy:g.gradeWhy,worth:g.worth,worthKind:g.kind,worthWhy:g.worthWhy,
   answer:{main:x.answer,also,spelling:it.spelling,note:it.dictAlso?'dictAlso — 사전 뜻풀이를 직접 읽음(보고의 정답 표기 표)':''},
   note:[j.note||'',minor?'자잘한 이름':''].filter(Boolean).join(' · '),smallName:minor,smallNameWhy:minor?(g.worthWhy||''):'',person:null});}}
const chunks={};for(const c of cards){chunks[c.chunk]??={ready:0,ok:0,fix:0,reject:0};chunks[c.chunk].ready++;chunks[c.chunk][c.verdict]++}
fs.writeFileSync('../v147-newcards.json',JSON.stringify({done:true,chunks:CH.map(String),skipped:[],note:'quote 236줄 기계 대조(있음 225 · 거의 8 · 없음 1 · 못 엶 2 — 전부 직접 확인) · 내용 짝짓기 sonnet 하위 4 · 블라인드 haiku 8(A 질문만 · B 질문+힌트) · 등급 · 알가치 sonnet 4(금 10 표본) · ok 재독 · dictAlso 7 직접 · 힌트 게이트 checkHint 46장',cards},null,1));
const t={ok:0,fix:0,reject:0};for(const c of cards)t[c.verdict]++;console.log(cards.length,t,JSON.stringify(chunks));
const gm={};for(const c of cards){const k=c.targetGrade+'>'+c.grade;gm[k]=(gm[k]||0)+1}console.log(gm);
const per={};for(const c of cards){const k=c.chunk+':'+c.targetGrade;(per[k]??=[]).push(c.grade)}console.log(JSON.stringify(per));
const wd={1:0,2:0,3:0};for(const c of cards)wd[c.worth]++;console.log('worth',wd,cards.filter(c=>c.worth===1).map(c=>c.key+c.answer.main).join(' '));
const bc={};for(const c of cards)bc[c.blindClass]=(bc[c.blindClass]||0)+1;console.log('blindA',bc);const bh={};for(const c of cards)bh[c.blindClassWithHint]=(bh[c.blindClassWithHint]||0)+1;console.log('blindB',bh);
const fk={};for(const c of cards)for(const f of c.fixes)fk[f.kind]=(fk[f.kind]||0)+1;console.log(fk);
console.log('hintGate',cards.filter(c=>c.hintGate.length).map(c=>c.key+':'+c.hintGate.join('/')).join(' '));console.log('minor',cards.filter(c=>c.smallName).length);
