import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const nc=R('../v126-newcards.json'),f9=R('../v126-fix9.json');const cards=nc.cards;
const ch=[171,172,173,174,175,176,177,178,179,180,181,182,183,184,185];
const stat={};for(const n of ch){const c=R(`../../../../web-desk/tone/받은것/새카드-${n}.json`);const m=R(`../../../../web-desk/tone/보낼것/새재료-${n}.json`);const s={};for(const x of c.cards)s[x.status]=(s[x.status]||0)+1;stat[n]={mat:m.items.length,ready:s.ready||0,need:s.need||0,drop:s.drop||0,g:m.grade}}
const order=[148,149,150,151,152,155,145,143,146,125,128,147,153,154,144];
const nFix=cards.filter(c=>c.verdict==='fix').length;
const pct=(100*nFix/cards.length).toFixed(0);
let t=`===========================================
ROUND: V126
DATE: 2026-12-01
TASK: 새 문항 카드 11차(새카드-125·128·143~155 · 재료 111장) 사실 확인 + 등급·알가치 + 고침-9 43장 다시 보기 — 설은 설로 밝혔으면 통과(찬종 12-01)
STATUS: 완료
===========================================

★ 눈금 맞춤: 금 표본 20(10장×2 · 4묶음) 등급 ±1 안 20/20 · 같음 20/20 · 알가치 앵커 20/20 같음. 다만 금 표본이 판정자가 읽는 같은 입력 파일 안에 섞여 있고 판정자가 지시서의 금 표본 예 20도 읽으므로 "같음 20/20"은 보증이 약하다(기준을 읽었는지 확인하는 정도).
★ 판정 기준: 설 대목은 "설로 밝혔으면 ok"(설 11장) · 뜻이 달라질 때만 fix · 애매하면 ok + note. fix 율 ${nFix}/${cards.length} = ${pct}% (V123 은 46%).
★ 못 연 주소: 재료 quote 중 기계(위키는 API 본문 · 그 밖은 직접/웨이백)와 하위 에이전트의 WebFetch 로도 끝내 못 연 줄 ${cards.reduce((a,c)=>a+c.unopenedLines.length,0)}줄(britannica · worldhistory · aol · metmuseum · hankyung · curate.nd · worldwildlife 등 사이트 차단 403 · 404 · 429). 그 줄에 기대는 카드 ${cards.filter(c=>c.unopenedUsed.length).length}장은 판정을 ok 로 두고 아래 표에 적었다 — 설계가 정한다.
★ 한계: 하위 에이전트가 한때 3개 동시에 돌았다(지시는 2개).

## 맨 위 표 (묶음 · 재료 · ready · need · drop · ok · fix · reject · 못 연 줄 · 목표 등급)
묶음 | 재료 | ready | need | drop | ok | fix | reject | 못 연 줄 | 목표
`;
let T={m:0,r:0,n:0,d:0,ok:0,fix:0,u:0};
for(const n of order){const s=stat[n];const cs=cards.filter(c=>c.chunk===String(n));const ok=cs.filter(c=>c.verdict==='ok').length,fx=cs.filter(c=>c.verdict==='fix').length;const u=cs.reduce((a,c)=>a+c.unopenedLines.length,0);
 t+=`${n} | ${s.mat} | ${s.ready} | ${s.need} | ${s.drop} | ${ok} | ${fx} | 0 | ${u} | ${s.g}\n`;T.m+=s.mat;T.r+=s.ready;T.n+=s.need;T.d+=s.drop;T.ok+=ok;T.fix+=fx;T.u+=u}
t+=`합계 | ${T.m} | ${T.r} | ${T.n} | ${T.d} | ${T.ok} | ${T.fix} | 0 | ${T.u}\n\n`;
const cnt=f9.counts;
t+=`## B. 고침-9 43장 (V123 fix 를 gpt 가 고친 것)
판정: ok ${cnt.ok} · fix ${cnt.fix} · need ${cnt.need} (gpt 가 못 고쳐 need 로 돌린 장).
① 짚은 곳이 고쳐졌나: fix 로 남은 것은 n7165 한 장뿐이고, 그것도 짚은 곳(모리스와 협회 관계 단정)은 고쳐졌다.
② 고친 칸의 새 흠: n7165 의 "지지자들은 로망스어를 모어로 쓰는 9억 명이 넘는 사람이 이 언어로 쓰인 글을 이해할 수 있다고 봤습니다"가 힌트와 같은 사실을 되풀이(숫자만 새로움). 그 밖에 없음.
③ changed 에 없는 칸이 고치기 전 글과 글자 그대로인가: 기계 대조 43장 위반 0(changed 에 적은 칸은 실제로 달랐고 안 적은 칸은 같았다 · 인정 답도 같음).
④ need 4장: ${f9.cards.filter(c=>c.verdict==='need').map(c=>c.key).join(' · ')} — 모두 근거 quote 부족으로 힌트를 비우거나 질문을 줄이고 need 로 돌림.
질문이 바뀐 ready 5장(n6985 · n7085 · n7104 · n7143 · n7144 — 지시가 말한 unique 셋 n6985 · n7063 · n7104 중 n7063 은 need 로 돌아갔다)은 등급 · 알가치 · 블라인드를 다시:
키 | 정답 | 등급 앞>새 | 알가치 앞>새 | 블라인드
`;
for(const c of f9.cards.filter(c=>c.questionChanged))t+=`${c.key} | ${c.answer.main} | ${c.oldGrade}>${c.grade} | ${c.oldWorth}>${c.worth} | ${c.blindAnswer} (${c.blindClass}${c.add?' · 인정 답에 '+c.add+' 추가 후보':''})\n`;
t+=`(나머지 ready 34장은 V123 의 등급 · 알가치 · add · answer 를 그대로 옮겼다 — v126-fix9.json 의 carried 칸)\n\n`;
t+=`## fix 마다 한 줄 (키 · 정답 · 칸 · 구절 · 까닭 · kind)\n`;
for(const c of cards)for(const f of c.fixes)t+=`${c.key} (${c.answer.main}) · ${f.field} · "${String(f.span).slice(0,70)}" · ${String(f.why).slice(0,170)} · ${f.kind}\n`;
t+=`n7165(고침-9 · 신종 언어) · explanation · "지지자들은 로망스어를 모어로 쓰는 9억 명이 넘는 사람이 이 언어로 쓰인 글을 이해할 수 있다고 봤습니다" · 힌트와 같은 사실 되풀이 · repeat\n`;
t+=`※ n7846 은 내용 판정자는 ok 로 봤으나 블라인드가 아호블랑코로 답해 이 창이 unique fix 로 더했다. n7764 는 판정자의 unique fix 와 블라인드(타코)가 같았다.\n\n`;
t+=`## 설 대목이 있던 장 (새 기준이 어떻게 먹었나)\n키 | 정답 | 설 대목 | 설로 밝혔나 | 판정\n`;
for(const c of cards.filter(c=>c.legend))t+=`${c.key} | ${c.answer.main} | ${c.legendNote.replace(/\s*—.*$/,'').slice(0,60)} | ${/아니오/.test(c.legendNote)?'아니오':'예'} | ${c.verdict}${c.verdict==='fix'?' (설 때문은 아님)':''}\n`;
t+=`→ 설 ${cards.filter(c=>c.legend).length}장 모두 카드가 "~이야기도 있습니다 · ~라고 전해집니다 · ~가능성도 있습니다"로 밝혔다 · 설 때문에 fix 가 된 장 0 · n7743 은 "설 — 사실 아님으로 알려짐" note(제지술 전파설은 반론이 있는 설). 재료에 legend 표시가 달린 것은 4장뿐이라, 표시 없이 quote 가 "were said to · probably"인 것도 판정자가 설로 읽었다. 질문 · 힌트가 설에 기댄 장: 0.\n\n`;
t+=`## 등급 표 (재료 목표 → 이 판정)\n목표 | 장수 | 1 | 2 | 3 | 4 | 5 | 목표와 같음\n`;
for(const g of [1,2,3,4,5]){const cs=cards.filter(c=>c.targetGrade===g);if(!cs.length)continue;const d=[1,2,3,4,5].map(x=>cs.filter(c=>c.grade===x).length);t+=`${g} | ${cs.length} | ${d.join(' | ')} | ${d[g-1]}\n`}
const gd=[1,2,3,4,5].map(x=>cards.filter(c=>c.grade===x).length);
const easy=cards.filter(c=>c.targetGrade===1);
t+=`전체 분포: 1=${gd[0]} 2=${gd[1]} 3=${gd[2]} 4=${gd[3]} 5=${gd[4]} (${cards.length}장)
★ 쉬운 쪽(등급 1 목표 ${easy.length}장): 실제 1 = ${easy.filter(c=>c.grade===1).length}장 · 2 = ${easy.filter(c=>c.grade===2).length} · 3 = ${easy.filter(c=>c.grade===3).length}. V123(13장 중 1 은 2장)보다는 낫지만 목표 1 은 절반 가까이가 2 이상이다. 3 으로 나온 장: ${easy.filter(c=>c.grade===3).map(c=>c.key+' '+c.answer.main).join(' · ')}. 목표 4(${cards.filter(c=>c.targetGrade===4).length}장)는 가운데(3)로 쏠렸고 5 목표(144 · ${cards.filter(c=>c.targetGrade===5).length}장)는 5 가 ${cards.filter(c=>c.targetGrade===5&&c.grade===5).length}장뿐이다. 이 표가 다음 조각 계획의 근거다.
묶음별 판정 등급(목표 → 장마다):\n`;
for(const n of order)t+=`${n}(목표 ${stat[n].g}): ${cards.filter(c=>c.chunk===String(n)).map(c=>c.grade).join(' ')}\n`;
const wd=[1,2,3].map(x=>cards.filter(c=>c.worth===x).length);
t+=`\n## 알가치 분포 · 자잘한 이름\n알가치 1=${wd[0]} · 2=${wd[1]} · 3=${wd[2]}\n"자잘한 이름" 표시(note): ${cards.filter(c=>/자잘/.test(c.note)).map(c=>c.key+' '+c.answer.main+'(알가치 '+c.worth+')').join(' · ')}\n※ n7304 삼해주 · n7307 감홍로 · n7308 죽력고 · n7309 천지공사 · n7310 이화주는 전통주 · 신종교 분야 사람만 아는 이름이다. 싣고 말고는 설계가 알가치로 정한다.\n\n`;
const pp=cards.filter(c=>c.person);
t+=`## 인명 정답 표 (싣고 말고는 설계가 정한다)\n키 | 정답 | 어느 쪽 | 한 줄 까닭\n`;
for(const c of pp)t+=`${c.key} | ${c.answer.main} | ${c.person.tier}(경계) | ${c.person.why} → 테니스 안에서는 GOAT 급이나 "교과서 인물"(미켈란젤로 · 마이클 잭슨 급)까지는 아니라 설계 판단 · 알가치 ${c.worth}\n`;
t+=`(그 밖의 정답 103장은 사람 이름이 아니다 — 판정자 확인 + 이 창이 정답 목록 104장을 읽어 대조. n7863 에어 조던은 신발 상품.)\n\n`;
const nb={n7308:'죽력주 = 같은 술의 다른 말(근거 약해 인정 답에 넣지 않음)',n7309:'해원상생은 증산교 교리 한 줄기 — 힌트(강일순이 자신의 일을 가리킨 말)가 붙으면 좁혀짐',n7366:'프리스타일 체스 = Chess960 의 새 이름 → 인정 답 후보',n7681:'대각선 논법 → 인정 답 후보',n7702:'관절연골은 연골의 한 종류(더 좁음) — 인정 안 함',n7724:'안개만으로는 부족 — 인정 안 함',n7741:'전쟁 코끼리 → 인정 답 후보',n7764:'질문만으로 타코 · 퀘사디야도 맞음(판정자 unique fix 와 같음)',n7805:'일각고래 — 엄니가 평생 자라는 점은 같으나 바다코끼리는 암수 모두 · 일각고래는 주로 수컷 → 정답은 바다코끼리 맞음',n7823:'야후 — 틀린 답',n7845:'츄로스 → 인정 답 후보(표준 표기는 추로스)',n7846:'아호블랑코 — 말라가의 아몬드 · 포도 수프는 아호블랑코에도 닿음 → unique fix 더함',n7263:'틀린 답',n7269:'틀린 답',n7270:'틀린 답',n7289:'창덕궁 — 질문의 핵심(내전이 외전보다 넓음)은 창경궁 쪽이라 정답이 맞음',n7862:'세리나 윌리엄스 → 인정 답 후보'};
t+=`## 블라인드에서 갈린 것 (질문만 · 힌트 없이)\n정확히 맞음 ${cards.filter(c=>c.blindClass==='match').length}/${cards.length} · near ${cards.filter(c=>c.blindClass==='near').length}(표기 · 같은 대상) · wide ${cards.filter(c=>c.blindClass==='wide').length}(이웃 답이 같이 맞음) · miss ${cards.filter(c=>c.blindClass==='miss').length}\n키 | 정답 | 블라인드 답 | 분류 | 비고\n`;
for(const c of cards.filter(c=>c.blindClass!=='match'))t+=`${c.key} | ${c.answer.main} | ${c.blindAnswer} | ${c.blindClass} | ${nb[c.key]||''}\n`;
t+=`쉬운 쪽(등급 1 목표)의 wide 는 n7764 부리토(타코) 한 장이다.\n\n`;
t+=`## 정답 표기 표 (재료 spelling 이 dict 가 아닌 장)\n표준국어대사전(stdict) 검색창 결과 건수는 자동 조회라 "그 낱말이 올라 있나"의 어림이다(직접 읽은 것 아님). 위키 한국어판 제목은 API 로 확인.\n키 | 대표 정답 | 인정 답 | 위키 한국어판 | 사전 건수 | 메모\n`;
for(const c of cards.filter(c=>c.answer.spelling!=='dict')){const w=Object.entries(c.answer.wikiSeen).map(([k,v])=>k+':'+v).slice(0,3).join(' ');const d=Object.entries(c.answer.dictHits||{}).map(([k,v])=>k+':'+v).slice(0,2).join(' ');t+=`${c.key} | ${c.answer.main} | ${(c.answer.also||[]).slice(0,4).join(' · ')} | ${w} | ${d} | ${c.answer.note.startsWith('사전 검색')?'':c.answer.note}\n`}
t+=`(spelling 이 dict 인 나머지는 사전 건수 ≥1 인지만 보았고 대표 정답 그대로.) 대표 정답 바꿈 제안: n7362 여덟 퀸 문제(위키 제목) · n7365 기사의 여행(위키 제목 · 나이트 투어도 인정). 인정 답 추가: n7366 프리스타일 체스 · n7681 대각선 논법 · n7741 전쟁 코끼리 · n7845 츄로스 · n7862 세리나 윌리엄스 · n7085 만다교. n7369 는 위키 제목이 창고지기지만 게임 이름 소코반을 대표로 둠.\n\n`;
t+=`## 못 연 줄에 기대는 카드 (판정은 ok · 설계가 정함)\n`;
for(const c of cards.filter(c=>c.unopenedUsed.length))t+=`${c.key} (${c.answer.main}) — ${c.unopenedUsed.join(' · ')}\n`;
t+=`→ 대부분 위키 · 상식으로 같은 뜻이 알려진 사실이다(오랑우탄 '숲의 사람' · 시마바라의 난 · 세키가하라 등). 가장 약한 곳: n7824(웬디스 로고 mom 설 — 설로 밝혔고 회사가 부인했다는 줄이 AOL 한 곳) · n7284(빌렌도르프 비너스 연대 · 가능성 — britannica 한 곳) · n7288(석빙고 구조 3줄 — 한경 한 곳) · n7862(오픈 시대 23회 우승 — britannica 한 곳이나 널리 알려진 기록). 위키 한 곳만 받치는 뼈대(wikiOnlyBone) 표시 ${cards.filter(c=>c.wikiOnlyBone).length}장은 둘째 문서를 찾지 않았다(설 기준 완화 · 표시만).\n\n`;
t+=`## 가장 많이 나온 fix 의 꼴 셋 (gpt 지시서를 고칠 거리)
1. 해설의 꼴(form 6 · repeat 2): 해설의 주인공이 정답이 아니거나(n7686 칼로릭 이론이 해설에 한 번도 안 나옴 · n7361 피셔 · n7863 에어십) 해설만 읽으면 "이 말 · 리그"가 무엇인지 안 서고, 힌트 · 질문과 같은 사실을 되풀이(n7264 · n7309 · 고침-9 의 n7165).
2. 질문이 이웃 답을 못 거름(unique 4 — n7764 · n7783 · n7789 · n7846): 쉬운 쪽에서 나온다. 좁히는 말이 힌트에만 있어 질문만 읽으면 둘 이상이 맞음 → 지시서에 "질문 한 줄만으로 답이 하나인가, 이웃 음식 · 종류를 떠올려 본다" 점검을 넣을 것.
3. 힌트가 질문보다 답을 곧바로 가리킴(n7821 KFC 힌트가 창업자 이름) · 재료 quote 의 "partly"를 단정으로(n7689). 이번엔 숫자 · 연도를 엉뚱한 사건에 붙이는 꼴 0 · 위키 한 줄 일화를 단정한 꼴 0 — 설 말투 지시가 먹은 것으로 본다.

`;
t+=`## 눈금 맞춤
금 표본 등급 ±1 안 20/20 · 같음 20/20 · 알가치 앵커 20/20(위 ★ 한계 참고). 이번 판정은 V123 보다 느슨하다(애매하면 ok + note) — fix 율 46% → ${pct}%. 낮은 fix 율이 느슨함 때문인지: ok 카드의 해설 문장 짝짓기는 하위 에이전트(sonnet)에 맡겼고, 이 창이 직접 다시 읽은 것은 fix 와 블라인드 갈림 · 못 연 줄 카드뿐이다. 설계가 원하면 ok 에서 10장을 뽑아 다시 보라.

## 못 한 것 (까닭)
- 못 연 줄 ${T.u}줄(위): 사이트 차단 · 웨이백도 막힘. 위키 쪽은 API 로 확인했다.
- 표준국어대사전을 직접 열어 읽지 못함(자동 검색 건수만).
- ok 카드의 둘째 문서(위키 아닌 출처) 찾기는 이번 기준(설 완화)에 따라 하지 않음.
- 고침-9 의 나머지 34장 등급 · 알가치는 다시 매기지 않고 V123 값을 옮김(질문이 안 바뀌었으므로 지시대로).
- 하위 에이전트가 한때 3개 동시(한도 2 초과).
- 겹침: quizweb_dev 의 답 17,299행과 104장의 정답 · 인정 답을 normalizeAnswer 로 맞춰 봄 → 겹침 0 · 카드끼리 정답 겹침 0.
`;
fs.writeFileSync('../../../../ai-out/V126.txt',t);console.log(t.length);
