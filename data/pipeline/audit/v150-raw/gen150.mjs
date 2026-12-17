import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const P={A:R('../v150-newcards-a.json').cards,B:R('../v150-newcards-b.json').cards,C:R('../v150-newcards-c.json').cards};
const all=[...P.A,...P.B,...P.C];const web=[...P.A,...P.B],mx=P.C;
const pc=(a,b)=>(a/b*100).toFixed(1)+'%';
const cnt=(cs,f)=>cs.filter(f).length;
const L=[];const w=(s='')=>L.push(s);
const part=(cs)=>{const n=cs.length,fx=cnt(cs,c=>c.verdict==='fix');return {n,ok:n-fx,fx,rate:pc(fx,n)}};
const A=part(P.A),B=part(P.B),C=part(P.C),T=part(all);
w('===========================================');w('ROUND: V150');w('DATE: 2026-12-17');
w('TASK: 세 부 — 1부 새 문항 카드 33차 A(16파일 · ready 145) · 2부 B(17파일 · ready 147) · 3부 C(17파일 · ready 116) + 고침-31(1장) 판정 — 화면 검사 없음');w('STATUS: 완료');w('===========================================');w();
w('★ 세 부 합계 한 줄씩 · 글자 깨짐');
w(` · 1부 A: 재료 146 → ready 145 → ok ${A.ok} · fix ${A.fx} · reject 0 · need 1(n14430 쾌자 — 이월) · drop(인정 답 빼기) ${cnt(P.A,c=>c.drop.length)}장 · fix 율 ${A.fx}/${A.n} = ${A.rate}(V148 20.0% · V147 28.8% · V146 13.0%)`);
w(` · 2부 B: 재료 151 → ready 147 → ok ${B.ok} · fix ${B.fx} · reject 0 · need 4(n15627 콜 레뇨 · n15782 마름쇠 · n15783 예광탄 · n15882 크레마 — 이월) · drop ${cnt(P.B,c=>c.drop.length)}장 · fix 율 ${B.fx}/${B.n} = ${B.rate}`);
w(` · 3부 C: 재료 116 → ready 116 → ok ${C.ok} · fix ${C.fx} · reject 0 · need 0 · drop ${cnt(P.C,c=>c.drop.length)}장 · fix 율 ${C.fx}/${C.n} = ${C.rate}`);
w(` · 합계: ready 408 → ok ${T.ok} · fix ${T.fx} · reject 0 · fix 율 ${T.rate}. 고침-31(n15210 전기 음성도): ok 1 · fix 0 · need 0(사람 이름을 빼는 길로 고쳐짐 · 아래).`);
w(' · ★ 글자 깨짐: **겹글자 꼴 0 · 조사 틀림 2**(판정자 둘도 같은 둘을 짚음): n15488 중력 적색편이 해설 "적색편이이 나타나는"(→ 적색편이가) · n16044 극소용돌이 해설 "극소용돌이이는"(→ 극소용돌이는) — 둘 다 fix(form). 기계(garble.mjs: 로로 · 조조 · 몇 로 · 조출 · 자조 … + 어휘표 SUSP · 413장(need 포함) PAT 3 · SUSP 6)가 낸 9줄은 전부 제 낱말(트리클로로아니솔 · 도로로 · 경로로 · 자유낙하 경로 · 연결로 · 조장 · 8로 시작 · 우로 …)이라 거짓 걸림 · 별도로 "이이 · 가가 · 를를 …" 겹조사 줄 훑기 8줄 가운데 진짜 둘(위). 못 한 것: 블라인드·내용 판정자에게 "깨진 낱말을 따로 적으라"고는 시키지 않았다(V147·V148 과 같음).');
w(' · 이 창 기록: 하위 에이전트는 한 번에 4개 이하(블라인드 haiku A 9 → B 9 → 등급 sonnet 14(+gB2 재판정 1) → 내용 sonnet 17 · 웹 열기 web-fetch 1). 위키 기계 대조 2,037줄 · 요청 사이 2.5초 · 429 한 번도 안 나옴. 중간에 멈춘 곳 없음. 사전(stdict) 165 낱말 직접 읽음.');
w(' · 방식: 위키 기계 대조 2,037줄(주소 547) → 거의 31 · 없음 3 · 못 엶 6 을 각주 · 기호를 걷고 이 창이 다시 대조(+ 막힌 주소는 web-fetch) → 내용 짝짓기 sonnet 17(24~25장씩) → 블라인드 haiku 18(A 질문만 · B 질문+힌트 · 46문항씩) → 등급 · 알가치 sonnet 14(금 10 표본 + 알가치 앵커 5를 카드와 섞음) → 이 창이 ok 다시 읽기(A 26 · B 31 · C 20장) · 블라인드 비일치 137줄을 사람 눈으로 갈라 · 사전 165 낱말 · 힌트 게이트(checkHint) 기계 · 영문 약어 · 설 · 표시 줄 · 겹침.');w();
// 조사자 견줌
const grp=(cs)=>({n:cs.length,fx:cnt(cs,c=>c.verdict==='fix'),w1:cnt(cs,c=>c.worth===1),w2:cnt(cs,c=>c.worth===2),w3:cnt(cs,c=>c.worth===3),sm:cnt(cs,c=>c.smallName),t5:cnt(cs,c=>c.targetGrade===5),t5l:cnt(cs,c=>c.targetGrade===5&&c.grade<=3),t4:cnt(cs,c=>c.targetGrade===4),t4l:cnt(cs,c=>c.targetGrade===4&&c.grade<=2),same:cnt(cs,c=>c.blindClass==='same'||c.blindClassWithHint==='same'),match:cnt(cs,c=>c.blindClass==='match')});
const gw=grp(web),gm=grp(mx),ga=grp(P.A),gb=grp(P.B);
w('★★ 조사자 견줌 — web 계정 새 대화 34개(A·B = 1·2부) ↔ max Sonnet 하위 에이전트 16개(C = 3부) · 지시: "이름 암기가 아니라 무엇을 하는 것인지 · 왜 그런지가 이름보다 흥미로운 것"을 맨 앞에');
w('| 칸 | web 1부 A (145) | web 2부 B (147) | web 합 (292) | max 3부 C (116) | V148 max (55) |');w('|---|---|---|---|---|---|');
const row=(a,f)=>f(a);
w(`| fix 율 | ${ga.fx} · ${pc(ga.fx,ga.n)} | ${gb.fx} · ${pc(gb.fx,gb.n)} | ${gw.fx} · ${pc(gw.fx,gw.n)} | ${gm.fx} · ${pc(gm.fx,gm.n)} | 11 · 20.0% |`);
w(`| 알가치 1 · 2 · 3 | ${ga.w1} · ${ga.w2} · ${ga.w3} | ${gb.w1} · ${gb.w2} · ${gb.w3} | ${gw.w1} · ${gw.w2} · ${gw.w3} | ${gm.w1} · ${gm.w2} · ${gm.w3} | 1 · 49 · 5 |`);
w(`| "전공 용어"(알가치 1) 율 | ${pc(ga.w1,ga.n)} | ${pc(gb.w1,gb.n)} | ${pc(gw.w1,gw.n)} | ${pc(gm.w1,gm.n)} | 1.8% |`);
w(`| smallName | ${ga.sm} | ${gb.sm} | ${gw.sm} | ${gm.sm} | 1 |`);
w(`| 목표 5 → 판정 3 이하 | ${ga.t5l}/${ga.t5} · ${pc(ga.t5l,ga.t5)} | ${gb.t5l}/${gb.t5} · ${pc(gb.t5l,gb.t5)} | ${gw.t5l}/${gw.t5} · ${pc(gw.t5l,gw.t5)} | ${gm.t5l}/${gm.t5} · ${pc(gm.t5l,gm.t5)} | 15/55 · 27.3% |`);
w(`| 목표 4 → 판정 2 이하 | ${ga.t4l}/${ga.t4} | ${gb.t4l}/${gb.t4} | ${gw.t4l}/${gw.t4} | ${gm.t4l}/${gm.t4} | — |`);
const bl=(cs,s)=>{const k=s==='A'?'blindClass':'blindClassWithHint';const o={};for(const c of cs)o[c[k]]=(o[c[k]]||0)+1;return `맞힘 ${o.match||0} · 같은 대상 다른 표기 ${o.same||0} · 넓은 말 ${o.wide||0} · 다른 것 ${o.wrong||0} · 모름 ${o.miss||0}`};
w(`| 블라인드 A(질문만) | ${bl(P.A,'A')} | ${bl(P.B,'A')} | ${bl(web,'A')} | ${bl(mx,'A')} | 맞힘 46 · 같은 대상 7 · 넓은 말 2 |`);
w(`| 블라인드 B(질문+힌트) | ${bl(P.A,'B')} | ${bl(P.B,'B')} | ${bl(web,'B')} | ${bl(mx,'B')} | — |`);
w(`| 영어 quote 를 옮기다 틀림(주어 · 숫자 · 견주는 대상) | 1(n14504 경구 수액 요법 "한 난민촌" ↔ quote 복수) | 0 | 1 | 2(n16025 열 오염 힌트 "피해 75~80%" ↔ 발생량 · n16224 터치 무브 해설 "바로 놓는 것" ↔ adjusting) | 0(표기 1) |`);
w(`| 끝내 못 맞춘 줄 | 0 | 0 | 0 | 0 | 0 |`);
w('| 끝내 못 연 줄(카드가 기댄 것) | 2줄(maine.gov — 카드가 안 씀 · backstage.com — 설로 밝힌 일화 한 문장) · dailyvet 1줄은 web-fetch 로 열림 | 3줄(merriam-webster — en.wikipedia Time_limit 가 같은 내용을 받침) | 5줄 | 0 | 0 |');
w(`| 묶음끼리 같은 대상 쌍 | 0 | 0 | 0 | 0 | 0 |`);
w(' · 읽는 법: ① fix 율은 세 부가 비슷하다(19.3% · 19.0% · 18.1%) — V148 20.0% · V147 28.8% 사이. ② **"전공 용어"(알가치 1) 율이 V148 1.8% 에서 이번 9.1%(37장)로 올랐다**: web 7.5% · max 12.9%. 가장 많은 갈래는 **572 판화 · 공예 7장(드라이포인트 · 모노타입 · 애쿼틴트 · 라쿠야키 · 스그라피토 · 필리그리 · 이캇 — 공정 이름 암기 쪽)** · 536 해양 4장(저탁류 · 랭뮤어 순환 · 담수 렌즈 · 무조점) · 548 · 549 · 558 각 2~3장(탈베그 원칙 · 에루브 · 불족적 · 타얌뭄 · 미스와크 · ㅎ 종성 체언 · 어두자음군) · 541 음악 용어 2장 · 569 맥주 · 와인 · 571 체스 · 바둑 · 573 국악 각 1~2장. 지난 판 max 가 "역사 속 제도 · 이름은 이름 암기"로 좁혔던 것이 이번 조각 지시("무엇을 하는지 · 왜 그런지가 이름보다 흥미로운 것")로는 같은 폭만큼 먹지 않았다 — 특히 max 3부의 공예 · 판화 · 국악 칸. ③ **목표 5 → 3 이하 비율이 max(C) 42.5% 로 web 27.7% 보다 높다** — max 3부는 말 유래 · 민속 · 바둑 · 야구 같은 들어 본 말이 섞였다(조사자가 쉬울까 걱정이라 적은 30개 낱말 가운데 판정 3 이하는 아래 한 줄). ④ 영어 quote 옮김 실수는 web 쪽 한 번 · max 쪽 두 번 — 판정자 눈 + 이 창이 읽은 장만(영어 이름 음차를 영어 철자와 글자 단위로 대조하지는 않았다).');w();
// 등급/목표 표
w('★ 눈금 맞춤(등급 · 알가치): 금 표본 10장(등급 1~5 두 장씩 · `quizweb_dev` 활성 4000 장 풀에서 읽기만 · 앞 판 id 뺌 · 14개 등급 판정자에게 같은 5장(금 5 · 금 4 포함)씩 섞어 줌 → 읽기 70번)');
w(' · **금 5 읽기 14번: 5 일치 8 · 4 로 낮게 6 · 높게 0**(앞 판은 "한 단계 낮게" 경향 · 이번에도 약 43% 가 낮게). **금 4 읽기 14번: 4 일치 8 · 3 으로 낮게 6.** 금 3: 2·3·4 가 섞임(5와 3 사이 흔들림이 큼 · 아티스틱 스위밍 · 피프로닐). 금 2: 1·2 · 금 1: 14번 모두 1.');
w(' · 정리: 70번 가운데 **일치 41 · 낮게 24 · 높게 5 · ±1 이내 70/70**. 위쪽(4 · 5)을 한 단계 낮게 읽는 쪽으로 약 40% 기운다(보정은 하지 않았다) → "목표 5 → 3 이하" 비율은 실제보다 약간 높게 나왔을 수 있다.');
w(' · gB2 판정자는 처음에 스크립트로 한 번에 써서 지시를 어겼기에 같은 입력을 다시 돌렸다(재판정 결과를 씀 · 처음 값은 버림).');w();
w('★ 목표 → 판정 표(파일별 · 소분류 · 목표 · 판정 등급 1·2·3·4·5 · fix)');w('| 파일 | 소분류 | 목표 | 장수 | 판정 1·2·3·4·5 | fix |');w('|---|---|---|---|---|---|');
const byf=new Map();for(const c of all){if(!byf.has(c.chunk))byf.set(c.chunk,[]);byf.get(c.chunk).push(c)}
for(const [k,cs] of byf){const g=[0,0,0,0,0];for(const c of cs)g[c.grade-1]++;const subs=[...new Set(cs.map(c=>c.sub))].join(' + ');w(`| ${k} | ${subs} | ${cs[0].targetGrade} | ${cs.length} | ${g.join(' · ')} | ${cnt(cs,c=>c.verdict==='fix')} |`)}
w(' · 합계 판정 등급 1·2·3·4·5 = 4 · 30 · 113 · 162 · 99 (목표 5 인 325장 중 5 는 82장 · 4 는 121장 · 3 이하 103장 31.7% · 목표 4 인 83장 중 5 로 읽힌 것 10 · 2 이하 14).');
w(' · **목표 5 인데 3 이하 103장 — 소분류별 한 줄**(다음 재료 계획이 이 줄을 쓴다):');
const low=all.filter(c=>c.targetGrade===5&&c.grade<=3);const bysub={};for(const c of low){(bysub[c.sub]??=[]).push(c.answer.main+'('+c.grade+')')}
for(const [s,v] of Object.entries(bysub))w(`   - ${s}: ${v.join(' · ')}`);
w(' · 읽는 법: 쉬운 쪽으로 읽힌 갈래는 ① 병원 · 의학 상식 낱말(백의 고혈압 · 페닐케톤뇨증 · 항독소) ② 학교 물리 · 화학(층류 · 아밀로펙틴 · 리그닌 · 솔라닌) ③ 말 유래 · 민속(이바지 · 햇무리 · 줄행랑) ④ 야구 · 체스 · 바둑 규칙 낱말 ⑤ 교과서 법 · 선거 낱말. 목표에 가까운 갈래는 철학(547: 5 가 7장) · 해양(536) · 힙합(544) · 고전 게임(483) · 뼈 · 근육(563: 4 가 6장).');w();
fs.writeFileSync('report-part1.txt',L.join('\n'));console.log('part1 ok',L.length);
