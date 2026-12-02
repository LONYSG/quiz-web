import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const nc=R('../v126-newcards.json'),f10=R('../v126-fix10.json');const cards=nc.cards;
const ch=[171,172,173,174,175,176,177,178,179,180,181,182,183,184,185];
const stat={};for(const n of ch){const c=R(`../../../../web-desk/tone/받은것/새카드-${n}.json`);const m=R(`../../../../web-desk/tone/보낼것/새재료-${n}.json`);const s={};for(const x of c.cards)s[x.status]=(s[x.status]||0)+1;stat[n]={mat:m.items.length,ready:s.ready||0,need:s.need||0,drop:s.drop||0,g:m.grade}}
const nFix=cards.filter(c=>c.verdict==='fix').length,pct=(100*nFix/cards.length).toFixed(0);
const nb={n7947:'할로우 실험 = 표기 차이(인정 답에 추가)',n7963:'토바 화산 — 질문이 분류어인지 개별 화산인지 모호(이 창이 fix)',n7968:'북태평양 쓰레기 지대 = 같은 대상(인정 답 추가)',n7969:'괴파도 = 같은 말의 줄임(인정 답 추가)',n7981:'조드푸르(푸른 도시)는 틀린 답 — 핑크 시티는 자이푸르',n7990:'같은 장소 · 표기(기념비 붙은 꼴 인정)',n8002:'원피스(드레스)는 다른 옷 — 질문 정의가 점프수트',n8003:'캐미솔도 맞을 여지(이 창이 fix)',n8024:'올림픽 정신도 맞을 여지(이 창이 fix)',n8030:'임시 중재재판소 = 질문이 말한 임시 조직을 답으로 읽은 것(정답은 그것을 여는 기구)',n8043:'클로버잎 교차로 = 표기 차이(인정 답 추가)',n8065:'배재학당(1885 · 사립)은 다른 학교 — 육영공원은 관립 · 헐버트',n8066:'통행금지 = 같은 제도(인정 답 추가)',n8068:'화폐개혁 = 연도 뺀 같은 대상(너무 넓어 인정 답 안 넣음)',n8084:'민스키 모먼트 = 표기 차이(인정 답 추가)',n8164:'비트루비우스 인체도 = 같은 작품(인정 답 추가)',n8167:'자코뱅파도 맞을 여지(판정자 unique fix)'};
let t=`===========================================
ROUND: V126
DATE: 2026-12-02
TASK: 새 문항 카드 12차(새카드-156~170 · 재료 116장) 사실 확인 + 등급·알가치 + 고침-10(V124 fix 11장) · 고침-11(힌트 두 장) 다시 보기
STATUS: 완료
===========================================

★ 눈금 맞춤: 금 표본 20(10장×2 · 4묶음) 등급 ±1 안 20/20 · 같음 20/20 · 알가치 앵커 19/20 같음. 다만 금 표본이 판정자 입력 안에 섞여 있어 판정자가 표본인 줄 알 수 있다.
★ 판정 기준: V124 의 ★ 1~6 그대로(설은 설로 밝혔으면 ok · 뜻이 달라질 때만 fix · 애매하면 ok + note). fix ${nFix}/${cards.length} = ${pct}%(V124 는 11%). 묶음 A(19장) · B(16장)는 내용 판정 fix 0 이라 이 창이 B 의 n7922 · n7925 · n7929 · n7943 · n7947 5장을 해설 ↔ quote 로 직접 다시 짝지어 봤고 새 흠을 못 찾았다. fix 12장 중 3장(n7963 · n8003 · n8024)은 내용 판정이 아니라 블라인드가 다른 답을 내서 이 창이 더했다.
★ 못 연 주소: 재료 quote 455줄 중 기계(위키 API · 직접 · 웨이백)가 처음 못 맞춘 줄 102(못 엶 79 + 없음 17 + 거의 6) → 웨이백 재시도와 이 창의 직접 열기로 줄여 끝내 못 맞춘 줄 ${cards.reduce((a,c)=>a+c.unopenedLines.length,0)}줄(n7886 · n7948 · n7965 · n7967 · n8028 · n8166). 못 열리던 EPFL 사본 둘(n7986 센카쿠 · n8148 허블 딥 필드)은 같은 문장을 위키백과에서 이 창이 직접 받아 확인했다.
★ 한계: 표준국어대사전은 검색 건수 자동 조회뿐 · 하위 에이전트는 한 번에 2개까지만 돌렸다.

## 맨 위 표 (묶음 · 재료 · ready · need · drop · ok · fix · reject · 못 맞춘 줄 · 목표 등급)
묶음 | 재료 | ready | need | drop | ok | fix | reject | 못 맞춘 줄 | 목표
`;
let T={m:0,r:0,n:0,d:0,ok:0,fix:0,u:0};
for(const n of ch){const s=stat[n];const cs=cards.filter(c=>c.chunk===String(n));const ok=cs.filter(c=>c.verdict==='ok').length,fx=cs.filter(c=>c.verdict==='fix').length;const u=cs.reduce((a,c)=>a+c.unopenedLines.length,0);
 t+=`${n} | ${s.mat} | ${s.ready} | ${s.need} | ${s.drop} | ${ok} | ${fx} | 0 | ${u} | ${s.g}\n`;T.m+=s.mat;T.r+=s.ready;T.n+=s.need;T.d+=s.drop;T.ok+=ok;T.fix+=fx;T.u+=u}
t+=`합계 | ${T.m} | ${T.r} | ${T.n} | ${T.d} | ${T.ok} | ${T.fix} | 0 | ${T.u}\n`;
t+=`need 10장(gpt 가 근거 부족으로 돌림 · 판정 안 함): n7904 멀미 · n7941 스포트라이트 효과 · n7966 대륙붕 · n7989 상하이 · n8004 코듀로이 · n8006 모슬린 · n8085 철도 광풍 · n8125 혹스 유전자 · n8143 갈색왜성 · n8144 헤르츠스프룽-러셀 도표\n\n`;
const cnt=f10.counts;
t+=`## B. 고침-10(11장) · 고침-11(2장) — 13장\n판정: ok ${cnt.ok} · fix ${cnt.fix} · need ${cnt.need}\n① 짚은 곳이 고쳐졌나: n7783 계란말이만 안 됐다(해설의 주인공이 여전히 다마고야키). 나머지는 고쳐짐.\n② 새 흠: n7165 힌트가 "개발을 맡은 협회의 앨리스 밴더빌트 모리스"로 모리스 = 협회 관계를 다시 넣음(재료 quote 에 없음 — 설계가 짚은 그 자리).\n③ changed 에 없는 칸 글자 대조: 위반 0 · 인정 답 같음.\n④ need: n7846 가스파초(gpt 가 근거 부족으로 돌림 · 수와 까닭만).\n특별히 본 둘: n7789 닭강정 — ok 지만 note: 질문이 꾸밈 위에 꾸밈이라 읽기 무겁다(두 문장으로 나누는 쪽 권함) · 이웃 순살 양념치킨은 "전통 과자에서 따온 이름" 단서로 갈려 이제 맞지 않음. n7165 — 위 fix.\n질문이 바뀐 셋(n7764 · n7783 · n7789)은 등급 · 알가치 · 블라인드를 다시 매김:\n키 | 정답 | 등급 앞>새 | 알가치 앞>새 | 블라인드\n`;
for(const c of f10.cards.filter(c=>c.questionChanged))t+=`${c.key} | ${c.answer.main} | ${c.oldGrade}>${c.grade} | ${c.oldWorth}>${c.worth} | ${c.blindAnswer} (${c.blindClass})\n`;
t+=`(나머지 ready 10장은 V124 의 등급 · 알가치 · add · answer 를 그대로 옮김 — v126-fix10.json 의 carried 칸. 고침-11 의 n7741 · n7166 은 힌트 한 낱말만 바뀌어 정답 · 인정 답의 조각이 없고 뜻이 재료 그대로라 ok.)\n\n`;
t+=`## fix 마다 한 줄 (키 · 정답 · 칸 · 구절 · 까닭 · kind)\n`;
for(const c of cards)for(const f of c.fixes)t+=`${c.key} (${c.answer.main}) · ${f.field} · "${String(f.span).slice(0,60)}" · ${String(f.why).slice(0,170)} · ${f.kind}\n`;
for(const c of f10.cards)for(const f of (c.newFlaws||[]))t+=`[고침-10] ${c.key} · ${f.field} · "${String(f.span).slice(0,60)}" · ${String(f.why).slice(0,150)} · ${f.kind}\n`;
t+=`\n## 설 대목이 있던 장 (설로 밝혔나)\n키 | 정답 | 설 대목 | 설로 밝혔나 | 판정\n`;
for(const c of cards.filter(c=>c.legend))t+=`${c.key} | ${c.answer.main} | ${c.legendNote.replace(/\s*[—·]\s*설로 밝혔나.*$/,'').slice(0,60)} | ${/아니오/.test(c.legendNote)?'아니오':'예'} | ${c.verdict}${c.key==='n8024'?' (설 때문은 아님 · 블라인드 unique)':''}\n`;
t+=`→ 설 ${cards.filter(c=>c.legend).length}장 모두 카드가 "~이야기도 있습니다 · ~했다는군요 · ~설도 있습니다"로 밝혔다 · 설 때문에 fix 가 된 장 0.\n\n`;
t+=`## storyThin 다섯 장이 어떻게 됐나\nn7941 스포트라이트 효과 · n7966 대륙붕 — gpt 가 need 로 돌려 카드 없음(위 need 10 안). n8025 3x3 농구 · n8026 한반도기 — ok(재료 줄은 웨이백 · 거의 일치로 대조됨 · 해설이 짧아도 틀린 말 없음). n8028 터치패드 — ok 이나 core · story1 · story2 가 모두 오메가 회사 글 한 주소이고 JS 페이지라 이 창도 못 엶(못 맞춘 줄) — 카드는 오메가가 1967 범아메리카 경기에서 처음 터치패드를 썼다 · 레인마다 심판 셋 · 기록 엇갈림을 쓴다(널리 알려진 사실이라 ok · 다른 출처로 바꿀지는 설계가 정함).\n\n`;
t+=`## 등급 표 (재료 목표 → 이 판정)\n목표 | 장수 | 1 | 2 | 3 | 4 | 5 | 목표와 같음\n`;
for(const g of [1,3,4]){const cs=cards.filter(c=>c.targetGrade===g);const d=[1,2,3,4,5].map(x=>cs.filter(c=>c.grade===x).length);t+=`${g} | ${cs.length} | ${d.join(' | ')} | ${d[g-1]}\n`}
const gd=[1,2,3,4,5].map(x=>cards.filter(c=>c.grade===x).length);const easy=cards.filter(c=>c.targetGrade===1);
t+=`전체 분포: 1=${gd[0]} 2=${gd[1]} 3=${gd[2]} 4=${gd[3]} 5=${gd[4]} (${cards.length}장)\n★ 쉬운 쪽(목표 1 · ${easy.length}장): 실제 1 = ${easy.filter(c=>c.grade===1).length} · 2 = ${easy.filter(c=>c.grade===2).length} · 3 = ${easy.filter(c=>c.grade===3).length} · 4 = ${easy.filter(c=>c.grade===4).length} — 목표 1 은 이번에도 거의 안 나온다(전통 · 명절 소재가 2 로 매겨짐).\n★ 목표 4(${cards.filter(c=>c.targetGrade===4).length}장): 4 이상 20장 · 3 이하 12장. 5 가 10장 나온 것은 좋다.\n묶음별 판정 등급:\n`;
for(const n of ch)t+=`${n}(목표 ${stat[n].g}): ${cards.filter(c=>c.chunk===String(n)).map(c=>c.grade).join(' ')}\n`;
const wd=[1,2,3].map(x=>cards.filter(c=>c.worth===x).length);
t+=`\n## 알가치 분포 · 자잘한 이름\n알가치 1=${wd[0]} · 2=${wd[1]} · 3=${wd[2]}\n"자잘한 이름" 표시: ${cards.filter(c=>/자잘/.test(c.note)).map(c=>c.key+' '+c.answer.main+'(알가치 '+c.worth+')').join(' · ')}\n알가치 1 인 장: ${cards.filter(c=>c.worth===1).map(c=>c.key+' '+c.answer.main+'('+c.worthKind+')').join(' · ')}\n\n`;
t+=`## 인명 정답 표\n이번 106장에는 사람 이름이 정답인 장이 없다(판정자 6묶음 모두 personAnswer false). 사람이 얽힌 정답(바렌 도주 사건 · 테르미도르의 반동 · 상퀼로트)은 사건 · 집단 이름이라 해당 없음.\n\n`;
t+=`## 블라인드에서 갈린 것 (질문만 · 힌트 없이)\n정확히 맞음 ${cards.filter(c=>c.blindClass==='match').length}/${cards.length} · near ${cards.filter(c=>c.blindClass==='near').length} · wide ${cards.filter(c=>c.blindClass==='wide').length} · miss ${cards.filter(c=>c.blindClass==='miss').length}\n키 | 정답 | 블라인드 답 | 분류 | 한 줄\n`;
for(const c of cards.filter(c=>c.blindClass!=='match'))t+=`${c.key} | ${c.answer.main} | ${c.blindAnswer} | ${c.blindClass} | ${nb[c.key]||''}\n`;
t+=`이웃한 답: 상퀼로트 ↔ 자코뱅(wide · fix) · 자이푸르 ↔ 조드푸르(miss · 힌트가 갈라 줌) · 심리 실험 · 별 종류는 블라인드에서 갈린 것 없음.\n\n`;
t+=`## 정답 표기 표 (대표 정답을 위키 제목으로 바꾼 것)\n표준국어대사전 검색 건수는 자동 조회(직접 읽은 것 아님) · 위키 한국어판 제목은 API 로 확인. 사전 건수가 있는 낱말은 거의 없어 위키 제목을 대표로 삼았다(찬종 11-18 순서).\n키 | gpt 의 정답 | 대표 정답(바꿈) | 인정 답\n`;
for(const c of cards){const orig=R(`../../../../web-desk/tone/받은것/새카드-${c.chunk}.json`).cards.find(x=>x.key===c.key);if(orig.answer!==c.answer.main)t+=`${c.key} | ${orig.answer} | ${c.answer.main} | ${c.answer.also.slice(0,4).join(' · ')}\n`}
t+=`인정 답 추가만(대표 그대로): ${cards.filter(c=>c.add).map(c=>c.key+'+'+c.add).join(' · ')}\n※ n8007 폴카 도트 — 위키는 물방울 무늬로 넘김(사전에 물방울무늬 있음) → 질문이 "폴카 도트"라는 이름을 묻는지 설계가 확인. n8081 구축 효과 — 위키가 구축으로 넘김.\n\n`;
t+=`## 못 맞춘 줄에 기대는 카드 (판정은 ok · 설계가 정함)\n`;
for(const c of cards.filter(c=>c.unopenedUsed.length))t+=`${c.key} (${c.answer.main}) — ${c.unopenedUsed.join(' · ')}\n`;
t+=`→ n7886 구슬치기(대백과 뜻풀이 · 널리 알려짐) · n7967 해양 산성화(IPCC 한국어 PDF 라 못 읽음 · 같은 취지 story1 있음) · n7948 시각 절벽(그랜드캐니언 소풍 설 · 설로 밝힘) · n8028 터치패드(위). 대체로 널리 알려진 사실.\n\n`;
t+=`## 가장 많이 나온 fix 의 꼴 셋 (gpt 지시서를 고칠 거리)
1. 해설의 꼴(form 5 · repeat 4): 해설 두 문장이 같은 사실이거나(n7987 · n8086) 힌트 · 질문을 되풀이하고(n7986 · n8126) 해설만 읽으면 "초기 유니폼 · 뮈스카댕"이 무엇인지 안 서며(n8001 · n8166) 한 줄로 끝남(n8128). 지시서에 "해설 둘째 문장은 첫 문장이나 힌트가 말한 사실을 되풀이하지 않는다 · 처음 나오는 이름에는 한마디 풀이"를 넣을 것.
2. 질문이 이웃 답을 못 거름(unique 4 — n7963 · n8003 · n8024 · n8167): 모두 블라인드에서 드러났다. 좁히는 말이 힌트에만 있거나 질문이 분류어 · 개별 사례를 가르지 않음. 이웃 항목이 있는 분야(옷 · 올림픽 · 혁명 · 화산)에서 나오기 쉽다.
3. 재료 밖 연결(outside 1 — n8083): 닉슨 발표를 트리핀 딜레마의 사례로 잇는 말은 quote 에 없다. 두 사실을 "~의 사례"로 잇는 문장은 그 연결을 받치는 quote 가 있어야 한다.

## 눈금 맞춤
금 표본 등급 ±1 안 20/20 · 같음 20/20 · 알가치 19/20. 이번 판은 V124 와 같은 기준(애매하면 ok + note)이고 fix 율 ${pct}% 는 V124(11%)와 비슷하다 — 쉬운 쪽(156~165)은 해설이 얇아도 quote 안에서만 말해 fix 가 적고 어려운 쪽(166~170)에서 fix 가 몰렸다(166~170 다섯 묶음에서 6장).

## 못 한 것 (까닭)
- 못 맞춘 줄 ${T.u}줄(위): 사이트 차단(403) · PDF · JS 페이지. 위키 쪽은 API 로 확인했다.
- 표준국어대사전을 직접 열어 읽지 못함(자동 검색 건수만).
- ok 카드의 둘째 문서(위키 아닌 출처) 찾기는 설 완화 기준에 따라 하지 않음 · 위키만 받치는 뼈대 표시 ${cards.filter(c=>c.wikiOnlyBone).length}장(wikiOnlyBone 필드).
- 고침-10 의 질문이 안 바뀐 장 10장 등급 · 알가치는 다시 매기지 않고 V124 값을 옮김(지시대로).
- 겹침: quizweb_dev 의 활성 문항 정답 · 인정 답과 106장 대조 → 겹침 0 · 카드끼리 정답 겹침 0.
`;
fs.writeFileSync('../../../../ai-out/V126.txt',t);console.log(t.length);
