[VERIFY V155 — ★★★ **화면 판정 없음 · 한 부: 고침-33(31장 · ready 31)** · 어림 30~40분 · 하위 에이전트 한 번에 **6개까지** · 브라우저 화면 검사(ui-check)를 돌리지 않는다 · "V155 끝"]  (이 파일이 지시 전체다 · 방법 = `ai-out/briefs/verify-V151.md`(고침-32 한 부)와 **같은 꼴** — 그 파일과 그것이 가리키는 `verify-V149.md` · `verify-V148.md` 의 2부 … 를 먼저 읽고 **아래 적은 것만 바꾼다** · 앞 보고 `ai-out/V154.txt` · `ai-out/V151.txt` · 설계 2026-12-22)

실행 모델: Sonnet 5.6 (창이 그 모델로 뜬다 — 바꾸지 않는다).

찬종이 한 말(그대로): `verify-V139.md` 의 "찬종이 한 말" 아홉 줄 그대로 + `verify-V154.md` 의 12-22 두 줄.

■ 시작 전: `git fetch` → `git merge --ff-only origin/main`(★ `git pull --autostash` · `git stash` 를 쓰지 않는다).
■ 다시 불렸을 때: `data/pipeline/audit/v155-fix33.json` 에 `"done": true` 가 있으면 끝난 것. 멈추게 되면 `tmp/v155/RESUME.md`.
■ 같이 쓰는 것:
 · 겹침 = `data/pipeline/audit/v154-raw/live-answers.json`(활성 11,686 · #13012 · ★ 덮지 않는다) + **GEN G165 가 지금 34차 ok 150장을 싣고 있다**(이 31장의 형제 — `data/pipeline/audit/v154-newcards.json` 의 ok 장 정답 · 인정 답도 겹침 대상에 넣는다 · "같은 대상"일 때만 건다). 도구는 `v154-raw/` · `v151-raw/` 의 것을 `v155-raw/` 로.
 · 글자 깨짐을 먼저 본다. 금 표본은 새로 뽑지 않는다 — V154 의 눈금 그대로(등급은 "망설이면 어려운 쪽").

━━━━━━━━ 고침-33(31장) ━━━━━━━━
 · `web-desk/tone/받은것/새카드-고침-33.json` 맨 위 `"done": true`(설계가 셈: 31장 · ready 31 · gpt 는 35칸을 고쳤다고 적음). 입력 `web-desk/tone/보낼것/새카드-고침-33.json`(V154 fix 29 전부 + 힌트만 2: n15667 싱잉볼 · n15768 타르초 · 갈래: form 11 · answerleak 8 · unique 4 · context 4 · translate 4 · stronger 2 · number 1 · person 1 · hintblock 2) ↔ 고친 글. 지시 = `web-desk/tone/지시-고침-33.md`.
 · 볼 것 ①~④ 와 그 아래 글머리표는 V151 과 같다(이름 든 key 는 그때 것). 이번에 따로:
  - **n15667 · n15768 은 힌트만**: 힌트가 인정 답("노래하는 그릇" · "티베트 기도 깃발")의 조각과 안 겹치는지 기계로(`checkHint`) · 질문 · 해설이 안 바뀌었는지. 등급 · 알가치 = `v151-fix32.json` 이 아니라 `v150-newcards-*.json` 의 그 장 값(V151 은 need 라 판정하지 않았다).
  - **n16385 참회록**: "창씨개명을 하기 닷새 전에 쓴 시"로 맞춰졌는지.
  - **n16501 축국 · n16689**: 사람 이름 풀이 — 재료에 있는 만큼만 붙였는지 · 이름을 뺐다면 누구 이야기인지 서는지.
  - **n16466 고소리술 · n16641 Q 자료 · n16742 서코트**(V154 가 이 창에서 올린 셋): 해설이 이어지는지 · 마태오/누가 섞임 · 타바드가 틀리게 되는지(블라인드).
  - 질문이 안 바뀐 장의 등급 · 알가치는 `v154-newcards.json` 값을 옮겨 적는다. V154 가 그 장에 적은 `add` · `adds` · `drop` · `swap` 도 그대로 옮긴다.
 · 결과 `data/pipeline/audit/v155-fix33.json`(v151-fix32 꼴 · 31장 · `"done": true` · `newFlaws` 는 객체 배열).

━━━━━━━━ 보고 ━━━━━━━━
 · `ai-out/V155.txt` 하나(V151.txt 의 칸 차례 · 맨 위 한 줄 요약(ok · fix · need) · 글자 깨짐 수 · 다시 fix 인 장의 key 와 까닭 · 이월 목록(V151 이월 + V154 need 1 n16486 만니톨 · reject 1 n16487 + 이번 fix)).

■ 다른 창과 안 부딪치게: V151 의 그 칸 그대로(임시 파일은 `tmp/v155/` · `data/pipeline/audit/v155-raw/` 안에만 · GEN 이 실 · dev DB 에 쓰는 중이다 — DB 는 읽기만).
■ 끝: 내 산출물만 **파일 이름으로** `git add` · 커밋(제목에 `V155 끝`) → `git fetch` → 뒤처져 있으면 `git pull --rebase`(★ `--autostash` 없이) → push · **"V155 끝"** 한 줄 · 멈춘다.
