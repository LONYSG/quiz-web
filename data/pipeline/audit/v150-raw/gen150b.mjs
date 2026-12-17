import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const P={A:R('../v150-newcards-a.json').cards,B:R('../v150-newcards-b.json').cards,C:R('../v150-newcards-c.json').cards};
const all=[...P.A,...P.B,...P.C];const L=[];const w=(s='')=>L.push(s);
const pc=(a,b)=>(a/b*100).toFixed(1)+'%';const cnt=(cs,f)=>cs.filter(f).length;
// 쉬울까 걱정 30
const worry='절사평균 소싸움 교착어 개밥바라기 꽃샘추위 아지랑이 심우주 통신망 사전 예방 원칙 해륙풍 이슬점 항성풍 카운터셰이딩 순차적 자웅동체 삼림한계선 사법적극주의 중위 투표자 정리 통화 스와프 캐리 트레이드 거짓짝 일본어식 영어 훈독 맥주 거품 오렌지 와인 잔디 코트 공배 접바둑 터치 무브 선술집 줄행랑 헹가래';
const names=['절사평균','소싸움','교착어','개밥바라기','꽃샘추위','아지랑이','심우주 통신망','사전 예방 원칙','해륙풍','이슬점','항성풍','카운터셰이딩','순차적 자웅동체','삼림한계선','사법적극주의','중위 투표자 정리','통화 스와프','캐리 트레이드','거짓짝','일본어식 영어','훈독','맥주 거품','오렌지 와인','잔디 코트','공배','접바둑','터치 무브','선술집','줄행랑','헹가래'];
const wc=names.map(n=>all.find(c=>c.answer.main===n)).filter(Boolean);
w('★ 조사자가 "쉬울까 걱정"이라 적은 3부 30낱말의 판정 등급: '+wc.map(c=>c.answer.main+'('+c.grade+')').join(' · ')+' — 3 이하 '+cnt(wc,c=>c.grade<=3)+'/'+wc.length+'.');w();
// 꼴
const kinds=['form','answerleak','unique','repeat','outside','context','hintblock','translate','stronger','number','legend','tone'];
const ks=(cs)=>{const o={};for(const c of cs.filter(c=>c.verdict==='fix'))for(const k of new Set(c.fixes.map(f=>f.kind)))o[k]=(o[k]||0)+1;return o};
const kA=ks(P.A),kB=ks(P.B),kC=ks(P.C),kT=ks(all);
w('★ 앞 판 값과 견주기(가장 많던 꼴 — V148 1부 55장 · V147 52장 나란히 · 한 장이 여러 꼴이면 꼴마다 센다)');
w('| 꼴 | V147 (52장) | V148 (55장) | A (145) | B (147) | C (116) | 합계 (408) |');w('|---|---|---|---|---|---|---|');
const V147={form:'11장 21.2%',answerleak:'2장 3.8%',unique:'4장 7.7%',repeat:0,outside:'1장',context:0,hintblock:'2장(이미 fix 장)',translate:0};
const V148={form:'6장 10.9%',answerleak:0,unique:0,repeat:'2장 3.6%',outside:'1장(context)',context:'(위)',hintblock:'1장',translate:'1장'};
for(const k of ['form','answerleak','unique','repeat','outside','context','hintblock','translate','stronger','number'])w(`| ${k} | ${V147[k]??'—'} | ${V148[k]??'—'} | ${kA[k]||0} · ${pc(kA[k]||0,P.A.length)} | ${kB[k]||0} · ${pc(kB[k]||0,P.B.length)} | ${kC[k]||0} · ${pc(kC[k]||0,P.C.length)} | ${kT[k]||0} · ${pc(kT[k]||0,408)} |`);
w(' · 읽는 법: ① **form(해설만 읽으면 누가 · 무엇이 빠짐 — 사람 이름 풀이 없음이 대부분)이 여전히 가장 많다**: 34장 8.3%(V148 10.9% · V147 21.2%) — 사람 이름 · 사건 이름이 처음 나올 때 풀이가 없는 꼴이 21장(투유유 · 위더링 · 칼메트 · 젠트리 · 바턴 밀러 · 스턱스넷 · 멜잭과 월 · 이중섭 · 번스타인 · 생상스 · 헨델 · 레일리 경 · 피콕과 와이즈먼 · 스티븐슨 · 에빙하우스 · 오스틴 · 아이샤 · A. B. 딕 · 훔볼트 · 셰퍼 · 던컨 블랙 · 호텔링). ② **answerleak 11장 2.7%**(V148 0 → 다시 올랐다): 빛 재채기 반사("재채기") · 노카본지("먹지") · 싱잉볼("그릇") · 심정지 호흡(힌트 "심장이 멈춘") · 타르초("티베트의 기도 깃발") · 불족적("디딘 흔적") · 코르크 배트("부정 방망이") · 어두자음군("자음") · 랙식 철도("톱니") · 망각 곡선(힌트 "에빙하우스") · 두 눈(힌트의 숫자 2) — 이름 속 낱말 · 번역어가 질문 · 힌트에 그대로. ③ **unique 6장 1.5%**: 페티코트 · 작화증 · 파라디냐 · 스테레오타입 · 줄행랑 · 취음(블라인드 둘 다 이웃으로 감 — 이 창이 올림). ④ repeat 10장 2.5% · outside 9 + context 3 장 2.9% · hintblock 9장 2.2%(checkHint 기계) · translate 2 · stronger 1 · number 1.');w();
// fix 표
w('★ fix 77장(고칠 값은 gpt 가 쓴다 — 어긋난 구절 · 까닭만 · 칸 · 꼴 · 구절 → 까닭)');w('| 키 | 정답 | 칸 · 꼴 | 어긋난 구절 → 까닭 |');w('|---|---|---|---|');
const T=(s,n)=>String(s||'').replace(/\s+/g,' ').replace(/\|/g,'/').slice(0,n);
for(const c of all.filter(c=>c.verdict==='fix')){const f=c.fixes.map(x=>`${x.field}·${x.kind}`).join(' + ');const f0=c.fixes[0];const more=c.fixes.slice(1).map(x=>`[${x.field}·${x.kind}] ${T(x.span,40)}`).join(' ; ');
 w(`| ${c.key} | ${c.answer.main} | ${f} | "${T(f0.span,60)}" → ${T(f0.why,170)}${more?' ; '+more:''} |`)}
w();
fs.writeFileSync('report-part2.txt',L.join('\n'));console.log('part2',L.length);
