import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const nc=R('../v126-newcards.json'),f12=R('../v126-fix12.json');const cards=nc.cards;
const ch=[171,172,173,174,175,176,177,178,179,180,181,182,183,184,185];
const stat={},needs=[];
for(const n of ch){const c=R(`../../../../web-desk/tone/받은것/새카드-${n}.json`);const m=R(`../../../../web-desk/tone/보낼것/새재료-${n}.json`);const s={};for(const x of c.cards){s[x.status]=(s[x.status]||0)+1;if(x.status==='need')needs.push(x.key+' '+x.answer)}stat[n]={mat:m.items.length,ready:s.ready||0,need:s.need||0,drop:s.drop||0,g:m.grade}}
const nFix=cards.filter(c=>c.verdict==='fix').length,pct=(100*nFix/cards.length).toFixed(0);
const nb={n8230:'박공지붕 = 같은 지붕(인정 답 추가 권함)',n8243:'베서머 공법 = 같은 말(추가)',n8246:'MRI 는 틀린 답 — 질문의 "호흡을 돕는" 이 갈라 줌',n8264:'은코 문자 = 표기 차이(추가)',n8281:'의례 = 더 넓은 말(너무 넓어 안 넣음)',n8290:'프라이머시 도시 = 잘못 옮긴 말(안 넣음)',n8322:'등 뒤의 칼 전설 = 같은 뜻(추가)',n8326:'바클레이 작전 = 민스미트를 품은 큰 작전(다른 답 · 안 넣음)',n8328:'로지 리베터 = 어순 바꾼 표기(추가)',n8342:'소라이츠 역설 = 같은 역설(추가)',n8382:'뢰로 삼각형 = 표기 차이(추가)',n8387:'헤어리 볼 정리 = 같은 정리(추가)',n8409:'플랑드르의 들판에서 = 표기 차이(추가)',n8410:'갈매기는 틀린 답 — "마지막 희곡"이 갈라 줌',n8423:'무다라바 = 수쿠크가 쓰는 계약 방식(다른 답)',n8426:'똔레삽 호수 = 표기 차이(추가)',n8441:'마이미바이러스 = 표기 차이(추가)'};
let t=`===========================================
ROUND: V126
DATE: 2026-12-02
TASK: 새 문항 카드 13차(새카드-171~185 · 재료 142장 · 목표 등급 4 · 5) 사실 확인 + 등급·알가치 + 고침-12(V125 fix 14장) 다시 보기
STATUS: 완료
===========================================

★ 눈금 맞춤: 금 표본 20(등급마다 4 · 4묶음) 등급 ±1 안 20/20 · 같음 20/20 · 알가치 앵커 19/20 같음. ★ 이번엔 표본 카드도 다른 카드와 같은 키 꼴(g1-001 … 연번)로 섞어 판정자에게 다시 돌렸다(첫 판은 g1-g1 같은 키라 표본인 줄 알 수 있어 버렸다). 그래도 표본 입력의 힌트 · 해설 칸이 "(없음)"인 것은 그대로라 완전히 가려지지는 않았다.
★ 판정 기준: V124 의 ★ 1~6 그대로(설은 설로 밝혔으면 ok · 뜻이 달라질 때만 fix · 애매하면 ok + note). fix ${nFix}/${cards.length} = ${pct}%(V125 는 12%).
★ 못 연 주소: 재료 quote 604줄 중 기계가 처음 못 맞춘 줄 93(못 엶 74 + 없음 14 + 거의 5) → 웨이백 재시도 뒤 ready 카드에 걸린 안 맞는 줄 8(n8270 story3 · n8284 core · n8381 story1~4 · n8423 core · n8430 core)을 이 창이 페이지를 직접 받아 대조했다: 6줄은 그 페이지에 같은 문장이 있음(n8381 영어 위키 · 수쿠크 · 사티아그라하 첫 문장). n8270 은 위키가 "약용 과자에서 유래 · 뿌리 펄프를 꿀과 끓여"까지만 말하고 "젤라틴 대신 · 보편적 통념"은 없다 — 카드가 "이야기도 있습니다"로 설로 낮춰 써서 ok. n8284 는 위키가 "동일한 분포의 독립 확률변수 평균이 정규분포에 가까워진다"로 말해 질문의 "불규칙해도"는 한 걸음 일반화(참인 말 · ok + note). 끝내 못 맞춘 줄 0.
★ 한계: 표준국어대사전은 검색 건수 자동 조회뿐(직접 읽지 못함) · 하위 에이전트는 한 번에 2개까지 — 단 g5(등급)·g5(블라인드)·kH 가 한 번 3개 겹쳤다.
★ 알아 둘 것: 첫 판 g2 와 재판정 g2 는 등급이 38장 중 17장 갈렸다(재판정이 한 단계 낮은 것이 다수) — 판정자가 같은 지시서로도 묶음마다 눈금이 흔들린다. 금 표본은 둘 다 20/20 이라 표본으로는 못 잡는다. 아래 등급 표는 재판정(표본 키를 가린 쪽) 값이다.

## 맨 위 표 (묶음 · 재료 · ready · need · drop · ok · fix · reject · 못 맞춘 줄 · 목표 등급)
묶음 | 재료 | ready | need | drop | ok | fix | reject | 못 맞춘 줄 | 목표
`;
let T={m:0,r:0,n:0,d:0,ok:0,fix:0};
for(const n of ch){const s=stat[n];const cs=cards.filter(c=>c.chunk===String(n));const ok=cs.filter(c=>c.verdict==='ok').length,fx=cs.filter(c=>c.verdict==='fix').length;
 t+=`${n} | ${s.mat} | ${s.ready} | ${s.need} | ${s.drop} | ${ok} | ${fx} | 0 | 0 | ${s.g}\n`;T.m+=s.mat;T.r+=s.ready;T.n+=s.need;T.d+=s.drop;T.ok+=ok;T.fix+=fx}
t+=`합계 | ${T.m} | ${T.r} | ${T.n} | ${T.d} | ${T.ok} | ${T.fix} | 0 | 0\n`;
t+=`need ${T.n}장(gpt 가 근거 부족으로 돌림 · 판정 안 함 — 185 는 재료 9장 중 8장이 need): ${needs.join(' · ')}\n\n`;
const cnt=f12.counts;
t+=`## B. 고침-12 (14장)\n판정: ok ${cnt.ok} · fix ${cnt.fix} · need ${cnt.need} (ready 12 · need 2 = n8126 환형종 · n8128 센트럴 도그마 — gpt 가 재료 보강이 필요하다고 돌림 · 수와 까닭만)\n① 짚은 곳이 고쳐졌나: 12장 모두 짚은 곳은 고쳐졌다.\n② 새 흠: n8003 탱크톱 — 질문이 "1920년대 수영장의 한 벌짜리 수영복에서 이름을 따온"으로 바뀌었는데 해설 첫 문장이 같은 사실을 글자 그대로 되풀이한다(재료 quote 는 이름 유래를 받치므로 사실은 맞음 · 힌트는 질문과 겹치지 않음) / n8083 트리핀의 딜레마 — 해설이 닉슨 이야기를 뺀 뒤 질문(국내 목표 ↔ 국제 목표 충돌)을 되풀이하고 새로 알려 주는 것이 없다 / n8024 — 이 창이 더한 fix(아래). n7783 은 인정 답에 "달걀말이"가 이미 있어 add 불필요(해설 둘째 문장은 질문 풀이와 조금 겹침 · note). n7165 힌트는 "모리스 = 협회" 관계를 다시 넣지 않았다.\n③ changed 에 없는 칸 글자 대조: 위반 0 · 인정 답 같음.\n④ n8167 상퀼로트: ok 이나 note — 질문이 옷차림 유래를 이미 말해 해설 둘째 문장이 상당히 겹친다(다듬으면 좋음).\n질문이 바뀐 넷은 등급 · 알가치 · 블라인드를 다시 매김:\n키 | 정답 | 등급 앞>새 | 알가치 앞>새 | 블라인드\n`;
for(const c of f12.cards.filter(c=>c.questionChanged))t+=`${c.key} | ${c.answer.main} | ${c.oldGrade}>${c.grade} | ${c.oldWorth}>${c.worth} | ${c.blindAnswer} (${c.blindClass})\n`;
t+=`→ n7963: 초화산이 정확히 나와 이웃(토바 화산)이 사라졌다 · n8003: 탱크탑(표기 차이 · 인정 답에 추가) · n8167: 상퀼로트 정확(자코뱅 안 나옴) · ★ n8024: 블라인드가 이번에도 "올림픽 정신" — 질문이 문구라고 말해도 정신 일반(이웃)이 같이 맞는 답으로 나온다 → 이 창이 fix(unique)로 더함.\n(나머지 ready 8장은 V125 의 등급 · 알가치 · add · answer 를 그대로 옮김 — v126-fix12.json 의 carried 칸.)\n\n`;
t+=`## fix 마다 한 줄 (키 · 정답 · 칸 · 구절 · 까닭 · kind)\n`;
for(const c of cards)for(const f of c.fixes)t+=`${c.key} (${c.answer.main}) · ${f.field} · "${String(f.span).slice(0,60)}" · ${String(f.why).slice(0,180)} · ${f.kind}\n`;
for(const c of f12.cards)for(const f of (c.newFlaws||[]))t+=`[고침-12] ${c.key} · ${f.field} · "${String(f.span).slice(0,60)}" · ${String(f.why).slice(0,170)} · ${f.kind}\n`;
t+=`\n## 설 대목이 있던 장 (설로 밝혔나)\n키 | 정답 | 설 대목 | 설로 밝혔나 | 판정\n`;
for(const c of cards.filter(c=>c.legend))t+=`${c.key} | ${c.answer.main} | ${c.legendNote.replace(/\s*[—·-]+\s*설로 밝혔(나|음).*$/,'').slice(0,60)} | ${/아니오/.test(c.legendNote)?'아니오':'예'} | ${c.verdict}\n`;
t+=`→ 설 ${cards.filter(c=>c.legend).length}장 모두 카드가 "~이야기도 있습니다 · ~전해집니다"로 밝혔다 · 설 때문에 fix 가 된 장 0. (n8249 크래퍼는 "사실 아님으로 알려짐" 설 — 카드가 그렇게 밝혀 적었음 · fix 는 설과 무관한 해설의 꼴.)\n\n`;
t+=`## 등급 표 (재료 목표 → 이 판정)\n목표 | 장수 | 1 | 2 | 3 | 4 | 5 | 목표와 같음\n`;
for(const g of [4,5]){const cs=cards.filter(c=>c.targetGrade===g);const d=[1,2,3,4,5].map(x=>cs.filter(c=>c.grade===x).length);t+=`${g} | ${cs.length} | ${d.join(' | ')} | ${d[g-1]}\n`}
const gd=[1,2,3,4,5].map(x=>cards.filter(c=>c.grade===x).length);
const c4=cards.filter(c=>c.targetGrade===4),c5=cards.filter(c=>c.targetGrade===5);
t+=`전체 분포: 1=${gd[0]} 2=${gd[1]} 3=${gd[2]} 4=${gd[3]} 5=${gd[4]} (${cards.length}장)\n★ 목표 4(${c4.length}장): 4 이상 ${c4.filter(c=>c.grade>=4).length} · 3 이하 ${c4.filter(c=>c.grade<=3).length} / 목표 5(${c5.length}장): 5 = ${c5.filter(c=>c.grade===5).length} · 4 = ${c5.filter(c=>c.grade===4).length} · 3 이하 ${c5.filter(c=>c.grade<=3).length}. 177(사회학 · 인구 · 통계)은 7장 중 5장이 2 로 매겨져 목표와 가장 멀다 · 175(문자 · 외래어 어원)도 2 가 넷.\n묶음별 판정 등급:\n`;
for(const n of ch)t+=`${n}(목표 ${stat[n].g}): ${cards.filter(c=>c.chunk===String(n)).map(c=>c.grade).join(' ')}\n`;
const wd=[1,2,3].map(x=>cards.filter(c=>c.worth===x).length);
t+=`\n## 알가치 분포 · 자잘한 이름 (설계가 찬종에게 물을 표)\n알가치 1=${wd[0]} · 2=${wd[1]} · 3=${wd[2]}\n알가치 1 = 자잘한 이름 ${cards.filter(c=>c.smallName).length}장(찬종이 12-02 에 V125 의 알가치 1 고유명사 넷을 직접 뺐다 — 이번 표도 그 기준 · 결과 파일에 smallName: true):\n키 | 정답 | 등급 | 까닭 한 줄\n`;
for(const c of cards.filter(c=>c.smallName))t+=`${c.key} | ${c.answer.main} | ${c.grade} | ${c.worthKind} · ${c.smallNameWhy}\n`;
t+=`(고침-12 의 알가치 1 은 없다 · n8167 상퀼로트는 1 → 2 로 올랐다.)\n\n`;
t+=`## 인명 정답 표\n이번 109장에는 사람 이름이 정답인 장이 없다(판정자 7묶음 모두 personAnswer false). 사람이 얽힌 정답(리벳공 로지 · 상퀼로트 · 샤나메 등)은 별명 · 집단 · 작품 이름이라 해당 없음.\n\n`;
t+=`## 블라인드에서 갈린 것 (질문만 · 힌트 없이)\n정확히 맞음 ${cards.filter(c=>c.blindClass==='match').length}/${cards.length} · same(같은 대상 · 표기 차이) ${cards.filter(c=>c.blindClass==='same').length} · near ${cards.filter(c=>c.blindClass==='near').length} · wide 0 · miss ${cards.filter(c=>c.blindClass==='miss').length}\n키 | 정답 | 블라인드 답 | 분류 | 한 줄\n`;
for(const c of cards.filter(c=>c.blindClass!=='match'))t+=`${c.key} | ${c.answer.main} | ${c.blindAnswer} | ${c.blindClass} | ${nb[c.key]||''}\n`;
t+=`이웃한 답: 철학 개념끼리 · 역설끼리 · 미술 사조끼리 · 문자끼리 · 국제기구끼리는 블라인드에서 이웃 답이 나온 장이 없다(더미의 역설 ↔ 소라이츠 역설은 같은 역설의 다른 이름). 바이러스: 미미바이러스 ↔ 마이미바이러스는 표기 차이. 수쿠크 ↔ 무다라바만 near.\n\n`;
t+=`## 정답 표기 표\n표준국어대사전 검색 건수는 자동 조회(직접 읽은 것 아님) · 위키 한국어판 제목은 API 로 확인(호출 제한으로 못 연 것이 많아 "위키에 없음"이 곧 없다는 뜻은 아님).\n키 | gpt 의 정답 | 대표 정답(바꿈) | 인정 답\n`;
for(const c of cards){const orig=R(`../../../../web-desk/tone/받은것/새카드-${c.chunk}.json`).cards.find(x=>x.key===c.key);if(orig.answer!==c.answer.main)t+=`${c.key} | ${orig.answer} | ${c.answer.main} | ${c.answer.also.slice(0,4).join(' · ')}\n`}
t+=`인정 답 추가만(대표 그대로): ${cards.filter(c=>c.add).map(c=>c.key+' +'+c.add).join(' · ')} · 고침-12 의 n8003 +탱크탑\n설계 확인 거리: n8241 자카드 직기(위키 제목은 자카르 직기) · n8325 윈저 왕가(위키 윈저가) · n8401 블룸스데이(위키 블룸즈데이) — 대표 표기를 바꿀지는 설계가 정한다(결과 파일 answer.note).\n\n`;
t+=`## 위키만 받치는 뼈대\nwikiOnlyBone 표시 ${cards.filter(c=>c.wikiOnlyBone).length}장(결과 파일 필드) — ok 판정은 그대로(설 완화 기준 · 둘째 문서는 찾지 않음).\n\n`;
t+=`## 가장 많이 나온 fix 의 꼴 셋 (gpt 지시서를 고칠 거리)
1. 해설이 질문 · 힌트를 되풀이함(repeat 4 — n8322 · n8387 · n8423 · n8462 + 고침-12 의 n8003 · n8083): 해설 첫 문장이 질문이 이미 말한 정의를 다시 쓴다. 질문을 바꾼 고침에서 특히 — 질문에 넣은 사실을 해설에서 빼는 것까지 지시서에 넣을 것.
2. 해설만 읽으면 이어지지 않는 두 사실(form 5 — n8249 · n8309 · n8444 · n8206 · n8269): 앞 문장과 상관없는 두 사실을 나란히 놓거나("S자 트랩 ↔ 크래퍼") 처음 나온 이름(레만)에 소개가 없다. 해설 둘째 문장이 첫 문장과 같은 줄기인지 한 번 읽는 자체 검사.
3. 힌트가 정답을 소리로 드러냄(n8269 방글라 ↔ 방갈로) · 질문이 이웃 답을 못 거름(고침-12 n8024 올림픽 신조 ↔ 올림픽 정신): 정답과 한두 글자 차이인 낱말은 힌트에 쓰지 않고, 이웃 답이 있는 분야는 질문에 그 낱말의 고유 단서를 넣을 것.

## 눈금 맞춤
금 표본 등급 ±1 안 20/20 · 같음 20/20 · 알가치 19/20. 이번 판은 V125 와 같은 기준이고 fix 율 ${pct}% 는 V125(12%)와 비슷하다 — 어려운 쪽인데도 해설이 재료 quote 안에서만 말해 사실 fix(outside · stronger)는 0 이고 전부 해설의 꼴(form · repeat)이다.

## 못 한 것 (까닭)
- 표준국어대사전을 직접 열어 읽지 못함(자동 검색 건수만) · 위키 한국어판 제목 조회는 호출 제한으로 일부 비어 있음.
- ok 카드의 둘째 문서(위키 아닌 출처) 찾기는 설 완화 기준에 따라 하지 않음.
- 고침-12 의 질문이 안 바뀐 장 8장 등급 · 알가치는 다시 매기지 않고 V125 값을 옮김(지시대로).
- 겹침: quizweb_dev(활성 문항 17,927행)의 정답 · 인정 답과 109장 대조 → 겹침 0 · 카드끼리 정답 겹침 0. (G127 이 dev 에 실렸는지는 확인하지 못함.)
- 판정자 7묶음 중 일부는 끝에 결과를 다시 읽어 개수를 확인하지 않았다고 보고했으나 이 창이 키 · 개수를 기계로 맞췄다(누락 0).
`;
fs.writeFileSync('../../../../ai-out/V126.txt',t);console.log(t.length);
