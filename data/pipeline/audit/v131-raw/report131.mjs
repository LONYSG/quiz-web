import fs from 'node:fs';
const R=(p)=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^﻿/,''));
const d=R('../v131-newcards.json');const C=d.cards;const qc=R('quotecheck.json');const fin=new Map(R('status-final.json'));
const mat={},info={};for(let n=367;n<=391;n++){const m=R(`../../../../web-desk/tone/보낼것/새재료-${n}.json`);info[n]={grade:m.grade,total:m.items.length};for(const i of m.items)mat[i.key]={...i,chunk:n}}
const L=[];const P=(s='')=>L.push(s);
const cnt=(a,f)=>a.filter(f).length;
const tot={ok:cnt(C,c=>c.verdict==='ok'),fix:cnt(C,c=>c.verdict==='fix'),reject:cnt(C,c=>c.verdict==='reject')};
P('===========================================');P('ROUND: V131');P('DATE: 2026-12-10');P('TASK: 새 문항 카드 20차(새카드-367~391 · 재료 215장 · ready 196)');P('STATUS: 1부 완료 (2부 고침-18 은 V131-2.txt)');P('===========================================');P();
P(`★ 한 줄: 재료 215 → ready 196 → ok ${tot.ok} · fix ${tot.fix} · reject ${tot.reject} · need 19 (n12186 · n12201 · n12221 · n12262 · n12325~n12328 · n12401 · n12428 · n12461 · n12464 · n12470 · n12522 · n12542 · n12567 · n12605 · n12608 · n12629 — 까닭은 gpt 가 적은 대로: 허용 답안 범위 · 출처 줄 부족 · 단서 부족. 이 창은 수와 까닭만 봤다). fix 비율 ${(tot.fix/196*100).toFixed(1)}% (V130 3부 · 2부와 같은 눈으로).`);
P();
P('★ 눈금 맞춤: 금 표본 10장(이 PC dev 를 읽기만 · 활성 id ≤10119 · 앞 판 보고의 id 는 뺌 · 등급 1~5 2장씩 · id 1683 · 5760 · 2326 · 5621 · 2624 · 5417 · 3873 · 5907 · 9105 · 9488)을 판정 묶음 4개에 섞어 20번 판정시켰다 → 등급 ±1 안 20/20 · **같음 12/20**(V130 3부 13/20 · 2부 14/20) · 알가치 같음 19/20. 어긋난 8번 전부 한 단계 **낮게**(2→1 두 번 · 3→2 · 4→3 · **5→4 네 번**), 높게 읽은 것 0번. 판정자별 같음 g1 3/5 · g2 4/5 · g3 1/5 · g4 4/5 · 낮게 읽음 g1 2 · g2 1 · **g3 4** · g4 1 (g3 가 가장 낮게 읽는다). ★ **금 5 는 네 판 모두 4 로 읽었다**(앞 판은 금 5 를 대체로 맞힘) — 그래서 아래 등급 표의 "목표 5 → 4"(54장) 가운데는 실제 5 인 장이 섞여 있을 수 있다. 표본 변화: 1→1 2→1 3→3 4→4 5→4 | 1→1 2→2 3→3 4→4 5→4 | 1→1 2→1 3→2 4→3 5→4 | 1→1 2→2 3→3 4→4 5→4. 보정은 하지 않았다.');
// 못 연 줄
let a={t:0,m:0,rl:0},b={t:0,m:0,rl:0};const rng=(k)=>mat[k].chunk<=388?a:b;
for(const r of qc.res){const g=rng(r.key);g.t++;if(!r.status.startsWith('있음')){g.m++;if(/rate limit/.test(r.status))g.rl++}}
let fa={t:0,f:0},fb={t:0,f:0};for(const r of qc.res){const g=mat[r.key].chunk<=388?fa:fb;g.t++;const s=fin.get(r.key+'|'+r.part)||r.status;if(!/^(있음|거의)/.test(s))g.f++}
const unopenedUsed=C.filter(c=>c.unopenedUsed.length);
P(`★ 끝내 못 연 줄: 기계 대조 1,111줄 → 처음 못 맞춘 ${a.m+b.m}줄. **그 가운데 ${a.rl+b.rl}줄은 이 창이 위키에 한꺼번에 요청해 걸린 "요청 제한(429)" 이었다(재료 탓 아님)** — 진짜 막힘은 britannica 403 한 곳(4줄)뿐. 위키 API · 웨이백으로 다시 연 뒤 남은 줄 27줄(재료 전체 · need 카드 포함) → ready 카드가 기대는 것 **${C.reduce((x,c)=>x+c.unopenedUsed.length,0)}줄 = 페이지가 막힘 4줄(n12303 britannica 403 · 웨이백 429) / 페이지는 열렸는데 문장 없음 ${C.reduce((x,c)=>x+c.unopenedUsed.length,0)-4}줄**. (V130 3부: 막힘 10 · 문장 없음 7 / 2부: 막힘 21 · 문장 없음 9)`);
P(`★ **크롬 확장이 먹혔는지**(기계 대조 처음 못 맞춘 비율을 조각으로 갈라): 조각 308~329(새재료-367~388) ${a.m}/${a.t} = ${(a.m/a.t*100).toFixed(1)}% · 조각 330~332(389~391) ${b.m}/${b.t} = ${(b.m/b.t*100).toFixed(1)}% — 둘 다 429 가 섞인 값이라 그대로 견주기 어렵다(18차 15.8% · 19차 10.6%). **429 를 뺀 값**: 308~329 ${a.m-a.rl}/${a.t} = ${((a.m-a.rl)/a.t*100).toFixed(1)}% · 330~332 ${b.m-b.rl}/${b.t} = ${((b.m-b.rl)/b.t*100).toFixed(1)}%. 다시 연 뒤 끝내 남은 줄: 308~329 ${fa.f}/${fa.t} = ${(fa.f/fa.t*100).toFixed(1)}% · 330~332 ${fb.f}/${fb.t} = ${(fb.f/fb.t*100).toFixed(1)}%. ★ **330~332 의 "못 엶 30/115"(설계가 잰 값)는 핫스팟 탓이 맞았다** — 이 PC 에서는 429 말고 막힌 줄이 없다. \`unverified\` 41줄 · \`snippet: true\` 2줄(n12221 story4 · n12222 story3 — 앞은 need 카드)은 이 창이 주소를 직접 열어 뜻으로 대조했다.`);
P('★ 끝내 못 연 줄에 기댄 ready 카드(unopenedUsed · 설계가 실을 때 볼 것): '+unopenedUsed.map(c=>`${c.key} ${c.answer.main}(${c.unopenedUsed.map(l=>l+'='+c.unopenedKind[l]).join('+')})`).join(' · '));
P('   - n12303: 재료 core · story2 · story3 · hintIdea 가 모두 britannica(403) — 이 카드는 질문의 숫자 오기(7A → VIIIA)로 fix 이기도 하다.');
P('   - n12404 · n12484 · n12403: 위키 본문(표 · 연표 대목)이 API 추출본에 없어 "문장 없음"으로 남음 — 사람이 위키 문서를 직접 열면 있을 가능성이 높다(표 안의 글).');
P('★ 겹침: 설계가 넣어 둔 `live-answers.json`(실 활성 9,645문항 · 정답 · 인정 답 21,180줄) ↔ 이번 ready 196장 정답 · 인정 답(V130 과 같은 normalizeAnswer) **겹침 0** · 아직 안 실린 카드 파일(311 · 321~336 · 338~340 · 342~366 · 고침-17)과 **겹침 0** · 카드끼리 **겹침 0**. 블라인드로 올리려는 `add` 12개도 live-answers 의 다른 문항 정답 · 인정 답과 겹치는 것 없음.');
P();
P('## 1. 묶음별 표 (재료 ↔ ready ↔ need ↔ ok · fix)');P('| 묶음 | 재료 | ready | need | ok | fix | 목표 | 분야 |');P('|---|---|---|---|---|---|---|---|');
for(let n=367;n<=391;n++){const cs=C.filter(c=>+c.chunk===n);const m=R(`../../../../web-desk/tone/보낼것/새재료-${n}.json`);const subs=[...new Set(m.items.map(i=>i.sub))].join(' / ');P(`| ${n} | ${info[n].total} | ${cs.length} | ${info[n].total-cs.length} | ${cnt(cs,c=>c.verdict==='ok')} | ${cnt(cs,c=>c.verdict==='fix')} | ${info[n].grade} | ${subs} |`)}
P('판정자 묶음별(내용 판정 하위 sonnet 4 · 같은 지시서): A(367~372) 47장 · 판정자 fix 6 → 최종 fix '+cnt(C,c=>[367,368,369,370,371,372].includes(+c.chunk)&&c.verdict==='fix')+' / B(373~378) 46장 · 8 → '+cnt(C,c=>[373,374,375,376,377,378].includes(+c.chunk)&&c.verdict==='fix')+' / C(379~385) 56장 · 5 → '+cnt(C,c=>[379,380,381,382,383,384,385].includes(+c.chunk)&&c.verdict==='fix')+' / D(386~391) 47장 · 4 → '+cnt(C,c=>[386,387,388,389,390,391].includes(+c.chunk)&&c.verdict==='fix')+'. C · D 가 후했다(9%) → 재독 표본을 C 14 · D 12 로 더 뽑았다.');
P();
P(`## 2. fix ${tot.fix}장 — 장마다 한 줄 (키 · 정답 · 칸 · 꼴 · 구절 · 까닭)`);
for(const c of C.filter(c=>c.verdict==='fix'))for(const f of c.fixes)P(`- ${c.key} · ${c.answer.main} · ${f.field} · ${f.kind}${f.by?'('+f.by+')':''} · "${(f.span||'').slice(0,60)}" · ${f.why} → ${f.right||''}`);
P();
P(`## 3. 설 대목 장 (판정자가 설 대목으로 본 ${cnt(C,c=>c.legend)}장 · 재료 \`legend: true\` 는 7장) — 설로 밝혔나`);
for(const c of C.filter(c=>c.legend))P(`- ${c.key} · ${c.answer.main} · ${c.legendNote}`);
P('설을 평서문으로 단정해 fix 가 된 장: 0 · 확실한 사실에 "~라고 전해진다"를 붙여 fix 가 된 장: 0. 설 대목이 사실 아님으로 알려진 것(note): n12486(심판이 취했다는 이야기 · 카드가 사실을 바로 붙임) · n12503(퀴즈 — 증거 없음까지 해설이 말함) · n12626(데몬 약자설 — 끼워 맞춘 풀이로 밝힘).');
P();
P('## 4. 등급 표 (대분류 × 목표 → 판정 등급 · 판정자 눈금은 위 "눈금 맞춤"처럼 낮게 읽는 쪽 · 특히 5 → 4)');
const tab={};for(const c of C){const k=mat[c.key].major+' · 목표 '+c.targetGrade;tab[k]??={1:0,2:0,3:0,4:0,5:0,n:0};tab[k][c.grade]++;tab[k].n++}
P('| 대분류 · 목표 | 장 | 판정 1 | 2 | 3 | 4 | 5 |');P('|---|---|---|---|---|---|---|');for(const [k,v] of Object.entries(tab).sort())P(`| ${k} | ${v.n} | ${v[1]} | ${v[2]} | ${v[3]} | ${v[4]} | ${v[5]} |`);
const t5=C.filter(c=>c.targetGrade==5),t4=C.filter(c=>c.targetGrade==4);
P(`목표 5(${t5.length}장) → 5: ${cnt(t5,c=>c.grade==5)} · 4: ${cnt(t5,c=>c.grade==4)} · **3 이하: ${cnt(t5,c=>c.grade<=3)}**(3: ${cnt(t5,c=>c.grade==3)} · 2: ${cnt(t5,c=>c.grade==2)} · 1: ${cnt(t5,c=>c.grade==1)}) / 목표 4(${t4.length}장) → 4: ${cnt(t4,c=>c.grade==4)} · **5: ${cnt(t4,c=>c.grade==5)}** · 3 이하: ${cnt(t4,c=>c.grade<=3)}(1: ${cnt(t4,c=>c.grade==1)} · 2: ${cnt(t4,c=>c.grade==2)} · 3: ${cnt(t4,c=>c.grade==3)}). 전체 판정 분포 1/2/3/4/5 = ${[1,2,3,4,5].map(g=>cnt(C,c=>c.grade==g)).join('/')}.`);
const C1=new Set(['n12187','n12188','n12189','n12223','n12367','n12369','n12386','n12483','n12485','n12501','n12507','n12528','n12590','n12604','n12184','n12403','n12148','n12305','n12345','n12346','n12523','n12161']);
const C2=new Set(['n12385','n12404','n12582','n12586','n12601','n12203','n12222','n12482','n12406','n12584']);
const low=t5.filter(c=>c.grade<=3);
P();P(`### 목표 5 인데 3 이하 ${low.length}장 — 갈래 ① 정답이 흔한 말 ② 단서가 너무 친절 ③ 개념 자체가 쉬움(교과 용어 · "설명 → 이름" 꼴)`);
for(const c of low){const g=C1.has(c.key)?'①':C2.has(c.key)?'②':'③';P(`- ${c.key} · ${c.answer.main} · 목표5→${c.grade} · ${g} · ${mat[c.key].sub} · ${c.gradeWhy.replace(/^\d\s*—\s*/,'')}`)}
const n1=low.filter(c=>C1.has(c.key)).length,n2=low.filter(c=>C2.has(c.key)).length;P(`갈래 합계: ① ${n1} · ② ${n2} · ③ ${low.length-n1-n2}.`);
P();P('### 소분류별 (목표 5 → 3 이하 / 목표 5 ready) — 설계가 다음 web 조각의 목표 등급을 고치는 데 쓴다');
const sb={};for(const c of t5){const s=mat[c.key].sub;sb[s]??={t:0,l:0};sb[s].t++;if(c.grade<=3)sb[s].l++}
for(const [s,v] of Object.entries(sb))P(`- ${s}: ${v.l}/${v.t}${v.l/v.t>=0.6?'  ← 대부분 3 이하':''}`);
P('한 줄: 목표 5 가 **거의 다 3 이하로 내려앉은 소분류** = 외래어 어원 5/5 · 유행어 3/3 · 명절·세시풍속 2/2 · 복지·의료 제도 4/5 · 재생 에너지 4/5 · 1960~70년대 3/4 · 기업·경영 용어 3/4 · KBO 3/4 (모두 "설명 → 이름"으로 묻는 교과 · 뉴스 · 일상 용어 꼴). **5 · 4 로 잘 서는 소분류** = 조선 전기 0/5 · 관혼상제 0/5 · 한국 독립·예술영화 0/4 · 반려동물 관리 1/5 · 작곡가 1/5 · 현대 소설 1/5. 이번 묶음에는 속담 · 관용어 · 스포츠 팬 용어(야구 용어 · 격투기)가 거의 없어 V130 이 말한 그 소분류 자체는 견줄 수 없다(KBO · 게임 용어 · 화투·카드는 3 이하가 많다는 점만 같다).');
P();
P('## 5. 알가치 분포 · 알가치 1 · 자잘한 이름 · 인명');
P(`알가치(1/2/3): ${cnt(C,c=>c.worth==1)}/${cnt(C,c=>c.worth==2)}/${cnt(C,c=>c.worth==3)} · 종류 분포 ${JSON.stringify(C.reduce((o,c)=>(o[c.worthKind]=(o[c.worthKind]||0)+1,o),{}))}.`);
P('알가치 1 · 자잘한 이름(`smallName`) '+cnt(C,c=>c.smallName)+'장(전부 목표 4 · 5 라 표시만 · 사실이 맞으면 ok — 찬종 12-03 "빼지 말고 다 넣자"): '+C.filter(c=>c.smallName).map(c=>`${c.key} ${c.answer.main}(${c.grade})`).join(', '));
P('인명 정답: **0장**(정답이 사람 이름인 카드가 없다 — 판정자 모두 `personAnswer` 0).');
P();
P('## 6. 블라인드(질문만 보고 답하기 · haiku 2)에서 갈린 것');
P(`196장 중 같음(글자 그대로) ${cnt(C,c=>c.blindClass==='match')} · 같음 취급(\`add\`: 인정 답 후보) ${cnt(C,c=>c.blindClass==='same')} · 이웃 ${cnt(C,c=>c.blindClass==='near')} · 넓음 ${cnt(C,c=>c.blindClass==='wide')}(fix 로 옮김) · 모름 ${cnt(C,c=>c.blindClass==='miss')}.`);
P('| 키 | 정답 | 블라인드 답 | 분류 | 비고 |');P('|---|---|---|---|---|');
for(const c of C.filter(c=>c.blindClass!=='match'))P(`| ${c.key} | ${c.answer.main} | ${c.blind} | ${c.blindClass}${c.add?' · add "'+c.add+'"':''} | ${c.blindClass==='wide'?'질문이 넓다 → fix(unique)':c.add?'live-answers 와 겹침 없음':''} |`);
P();
P('## 7. 정답 표기 표 (dictAlso 재료 5장 — 사전 뜻풀이를 직접 읽음)');
P('| 키 | 정답 | 사전 표제어 | 같은 대상인가 | 권함 |');P('|---|---|---|---|---|');
P('| n12324 | 서사극 | 서사연극(敍事演劇) 『연기』 감정 이입 · 카타르시스를 거부하고 관객이 이성으로 세계를 비판적으로 인식하게 만드는 연극(브레히트가…) | 같음 | **정답 = 서사 연극(사전 표기) · 서사극 = 인정 답** (assemble 결과에 반영) |');
P('| n12347 | 와와 페달 | 와-와 [부사] 여러 사람이 한꺼번에 웃거나 소리 지르는 소리 | 다름 | 바꾸지 않음 · 인정 답 "와와" 는 **뺌** · "와우 페달" 은 블라인드 add |');
P('| n12484 | 연고지 제도 | 연고-제(軟膏劑) 약학 · 연고 형태의 제제 | 다름(동음 한자어) | 바꾸지 않음 · 인정 답 "연고제" 는 **뺌** · "연고지제" 는 블라인드 add |');
P('| n12521 | 올스파이스 | 올스파이스-나무 도금양과 상록 교목(덜 익은 과실을 말려 향신료로) | 일부만 겹침(나무 vs 향신료) | 바꾸지 않음 · 인정 답 "올스파이스나무" 는 **뺌** |');
P('| n12605 | (need) 메뚜기 떼 | 황충 = 메뚜깃과 곤충 · 비황(飛蝗) = 집단 이동 메뚜기떼 | need 카드라 판정 밖 | 비황은 뜻이 가까우나 need 사유(군집 상태 표기)부터 gpt 몫 |');
P('그 밖에 `spelling` 이 dict 가 아닌 119장은 위키 한국어판 제목 · 사전 건수를 자동 조회만 했다(직접 읽지 않음 · assemble 결과 `answer.dictHits` · `wikiSeen`). 표기 확인이 필요한 곳(판정자 note): n12309 가온 다(한국어 표제어 미확인) · n12450 뮤잭(뮤잭/무잭/무자크) · n12529 맹장변(위키에 없음) · n12588 재생에너지 공급인증서(미국 제도 vs 한국 제도명).');
P();
P('## 8. 가장 많이 나온 fix 의 꼴 셋');
const fk={};for(const c of C)for(const f of c.fixes)fk[f.kind]=(fk[f.kind]||0)+1;P('fix 칸수(장이 아니라 지적 수): '+JSON.stringify(fk));
P('1. **해설의 꼴 `form` 17** — ① 해설의 주인공이 정답이 아님: n12183(극단 가교) · n12225(파업전야) · n12405(테무진) · n12481(삼성) · n12488(혼영 경주 전반) · n12588(텍사스) · n12148(정병욱) · n12507(한국의 사우나) ② 해설만 읽으면 누가 · 무엇이 빠짐("그해" · "이 조합으로 바꾼" · 어느 작품 · 한 점 vs 가져간 깃발): n12249 · n12630 · n12606 · n12269 · n12267 · n12286 ③ 곁가지만 나열: n12406 · n12609. (fix 지적 ${Object.values(fk).reduce((a,b)=>a+b,0)}칸 가운데 절반 이상이 이 칸이다.)');
P('2. **정답 유일성 `unique` 4** — n12202 화전놀이(답청 · 꽃놀이) · n12342 록 오페라(콘셉트 앨범) · n12167 초분(가매장 — 블라인드) · n12529 맹장변(식분 — 블라인드).');
P('3. **되풀이 `repeat` 3 + 해설이 질문 · 힌트를 되풀이하는 약한 흠은 note 로 다수**: n12162 · n12345 · n12623. 그 밖: context 3(n12345 · n12368 · n12427 센강) · number 1(n12303 슈탈라크 7A → VIIIA — **재료 quote 와 어긋난 숫자 오기**) · outside 1(n12342 토미) · hintblock 1(n12386 힌트에 "민간군사" 그대로) · form(질문) 1(n12344 방글라데시).');
P('("해설이 한 줄 사실인 카드가 질문 · 힌트를 되풀이하는 꼴"은 fix 로 3건(n12162 · n12345 · n12623) · "해설이 한 줄이라 얇다"는 note 만 달고 ok 로 둔 곳: · n12203 · n12307 · n12361 · n12422 · n12423 · n12507 · n12528 등.)');
P();
P('## 9. ok 재독에서 놓친 것');
P('ok 가운데 40장(판정자 묶음 A 7 · B 8 · C 18 · D 12 — 묶음별 fix 비율이 낮은 C · D 에서 더 뽑음)을 이 창이 직접 해설만 떼어 읽었다 → **놓친 fix 3장(7.5%)**: n12507 사우나 · n12406 소비에트 · n12609 원추리 — 모두 "해설의 꼴"(주인공이 어긋남 · 곁가지 나열). V130 3부 3% · 2부 9% 와 비슷하다. 블라인드로 잡은 unique 2장(n12167 · n12529)은 그 위에 더했다. ok 168장 안에는 아직 10~15장 안팎의 놓친 fix 가 있을 수 있다(C · D 묶음 판정이 가장 후했다).');
P('재독에서 fix 까지는 아니지만 약한 흠: n12305 해설 둘째 문장 "등장인물 세 명이 모두 노래합니다"는 재료 story3 에 기대는데 그 줄이 "문장 없음"(en 위키 · 사실은 맞음) · n12146 해설이 평가 중심이라 이야기가 얇음 · n12261 일성록 해설의 둘째 문장이 존현각일기 이야기 · n12443 타블로이드 해설이 "레드 톱" 곁가지 · n12526 켄넬코프 해설이 "원인이 여러 가지"로 맺음이 약함.');
P();
P('## 10. 판정 방법 · 못 한 것');
P('방법: ① 재료 quote 1,111줄을 이 창이 주소를 열어 기계 대조(위키는 API 본문 · 그 밖은 직접) → 못 연 줄은 위키 API · 웨이백으로 다시 255줄 → 남은 27줄은 이 창이 본문을 읽고 뜻으로 대조(n12344 story4 는 "inspiration and model … Live Aid" 로 살림) ② 내용 짝짓기 sonnet 하위 4(묶음 A~D · 해설 문장을 재료 quote 에 짝짓기) ③ 블라인드 haiku 2(196장) ④ 등급 · 알가치 sonnet 4(금 표본 10장을 섞음) ⑤ ok 40장 직접 재독 ⑥ 사전 뜻풀이 직접 읽기(dictAlso 5장).');
P('못 한 것(까닭): ① 끝내 못 연 quote 14줄(ready 6장 · 위 설명) — 막힘 4줄은 설계가 실을 때 다시 ② 위키 개정으로 글이 달라진 줄은 "뜻이 같으면 있음"으로 이 창이 판단 ③ 정답 표기는 dictAlso 5장만 직접 읽고 나머지는 자동 조회 ④ 판정자의 한 단계 오차(특히 금 5 → 4 네 판)는 보정하지 않음 ⑤ 판정자 하위 두 곳(g1 · g2)이 결과 저장 뒤 다시 읽기를 하지 않았다고 해서 개수 · 키 순서는 이 창이 기계로 확인했다(59 · 59 · 59 · 59 일치) ⑥ 판정 하위가 스크립트로 저장했다고 밝힌 곳(g2)이 있으나 판정 값은 카드마다 직접 매긴 것으로 보고함 — 금 표본 결과가 정상 범위라 그대로 썼다.');
fs.writeFileSync('../../../../ai-out/V131.txt',L.join('\n')+'\n');console.log(L.length,'lines');
