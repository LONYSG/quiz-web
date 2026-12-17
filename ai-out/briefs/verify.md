[VERIFY V151 — ★★★ **화면 판정 없음 · 한 부: 고침-32(77장 · ready 73 · need 4)** · 어림 1시간 · 하위 에이전트 한 번에 **4개까지** · 브라우저 화면 검사(ui-check)를 돌리지 않는다 · "V151 끝"]  (이 파일이 지시 전체다 · 방법 = `ai-out/briefs/verify-V149.md`(고침-30 한 부)와 **같은 꼴** — 그 파일과 그것이 가리키는 `verify-V148.md` 의 2부 · `verify-V147.md` … 를 먼저 읽고 **아래 적은 것만 바꾼다** · 앞 보고 `ai-out/V150.txt` · `ai-out/V149.txt` · 설계 2026-12-17)

실행 모델: Sonnet 5.5 (`claude --model claude-sonnet-5-5` — 바꾸지 않는다) — 카드를 쓴 gpt · 싣는 GEN(Opus)과 다른 모델이 판정한다.

찬종이 한 말(그대로): `verify-V139.md` 의 "찬종이 한 말" 아홉 줄 그대로(그 파일에서 읽는다).

■ 시작 전: `git fetch` → `git merge --ff-only origin/main`(★ `git pull --autostash` · `git stash` 를 쓰지 않는다).
■ 다시 불렸을 때: `data/pipeline/audit/v151-fix32.json` 에 `"done": true` 가 있으면 끝난 것. 중간에 멈추게 되면 `tmp/v151/RESUME.md`.
■ 같이 쓰는 것:
 · 겹침 = **`data/pipeline/audit/v151-raw/live-answers.json`**(설계가 12-17 G158 뒤의 실 DB 에서 뽑음 · 실 활성 11,616 문항 · 맨 큰 id #12942 · 정답 · 인정 답 26,066줄 · ★ 지우거나 덮지 않는다). ★ 이 77장의 **33차 형제 331장은 이미 실 DB 에 있다**(같은 묶음의 통과 장) — 겹침은 "같은 대상"일 때만 건다(이웃 개념은 아님). 도구는 `v150-raw/` 의 것을 `v151-raw/` 로(live-answers.json 은 이미 있다 — 덮지 않는다).
 · ★ 글자 깨짐을 먼저 본다(V144~V150 과 같은 법). 설계가 훑었을 때 깨진 글자 0.
 · 금 표본은 새로 뽑지 않는다 — V150 의 눈금(금 5 · 금 4 읽는 법 한 줄) 그대로.

━━━━━━━━ 고침-32(77장) ━━━━━━━━
 · `web-desk/tone/받은것/새카드-고침-32.json` 맨 위 `"done": true`(설계가 셈: 77장 · ready 73 · need 4). 입력 `web-desk/tone/보낼것/새카드-고침-32.json`(V150 fix 77 전부 — A 28 · B 28 · C 21 · 갈래: form 35 · answerleak 11 · repeat 11 · outside 9 · hintblock 9 · unique 6 · context 3 · translate 2 · number 1 · stronger 1 · `again` 장은 없다) ↔ 고친 글. 지시 = `web-desk/tone/지시-고침-32.md`.
 · need 4(판정하지 않는다 · 이월에 적는다): n14427(속치마를 인정 답에 더했으나 슬립 · 크리놀린과 가를 재료가 없다) · n15667 · n15768(질문은 고쳤는데 **힌트가 인정 답과 겹친다고 gpt 가 스스로 적고 need 로 둠** — fixes 가 힌트를 짚지 않아 못 고친 것 · 다음 고침에서 힌트를 짚어 보낸다) · n16163 취음(가차 · 음차와 가를 재료가 없다).
 · 볼 것 ①~④ 는 V149 와 같다(짚은 곳이 `right` 대로 고쳐졌나 · 안 짚은 칸이 바뀌지 않았나 · 고치다 새 흠이 생기지 않았나 · 재료 밖 사실이 들어오지 않았나). 그리고:
  - **힌트 게이트를 기계로**(`checkHint`) — 73장 전부(hintblock 9 · answerleak 11장은 특히). block 이면 fix.
  - **질문을 고친 장은 블라인드로 다시**(이웃 답이 아직 맞는지 — unique 6 · context 3 · answerleak 로 질문을 고친 장) · 등급 · 알가치 다시. 질문이 안 바뀐 장은 `v150-newcards-a/b/c.json` 의 값을 옮겨 적는다.
  - form 장: 해설만 떼어 읽어 누가 · 무엇이 서는지 · **새로 넣은 사람 · 곳 풀이가 재료에 있는지**(재료에 없는 직업 · 수식어를 지어 붙였으면 outside — 지시는 "재료에 없으면 이름을 빼고 다시 세운다"였다) · 조사 틀림 둘(n15488 "적색편이가" · n16044 "극소용돌이는")이 고쳐졌는지.
  - outside · number · translate · stronger 장: quote 옆에 놓고 주어 · 숫자 · 견주는 대상 · 표기(n14504 난민촌 단수/복수 · n16025 열 오염 75~80% 가 무엇의 비율인지 · n16224 터치 무브 adjusting).
  - `changed` 에 `also` 가 든 장(n14427 은 need — 그 밖에 있으면): 더하거나 뺀 인정 답이 `right` 대로인지 · live 겹침.
  - `changed` 가 빈 배열인 장이 있으면 짚은 곳이 지금 글에서 정말 풀려 있는지 직접 본다(안 풀렸으면 fix).
 · `answer.also` 는 고친 카드의 also. V150 이 그 장에 적은 `add` · `adds` · `drop` · `swap` 은 결과 파일에 그대로 옮겨 적는다(싣는 창이 읽는다).
 · 결과 `data/pipeline/audit/v151-fix32.json`(v149-fix30 꼴 · 77장(need 4 는 verdict `need`) · `"done": true` · `newFlaws` 는 객체 배열).

━━━━━━━━ 보고 ━━━━━━━━
 · `ai-out/V151.txt` 하나(V149.txt 의 칸 차례 · 맨 위에 한 줄 요약(ok · fix · need) · 글자 깨짐 수 · 갈래별로 고쳐진 수 · 다시 fix 인 장의 key 와 까닭 한 줄씩 · 이월 목록(V150 이월 + 이번 need 4 + 이번 fix)).

■ 다른 창과 안 부딪치게(지금 MAIN · GEN · gpt 는 쉰다 — 도중에 뜰 수 있다):
 · 포트 3000 · 3001 · 3101 · 3400 · 4040 · 5435 · `tmp/`(내 `tmp/v151/` 말고) · 이 PC 의 Docker DB(쓰기) · 크롬 · Playwright 를 건드리지 않는다. 빌드 · `npm install` · `npm run` 의 쓰기 동작을 하지 않는다.
 · `web-desk/` · `ai-out/briefs/` · `docs/` · `server/` · `client/` · `shared/` · `admin/` · `migrations/` · `scripts/` · `data/minigame/` 는 고치지 않는다. 임시 파일은 `tmp/v151/` · `data/pipeline/audit/v151-raw/` 안에만.
 · WindowsTerminal · powershell · claude 를 이름으로 죽이지 않는다 · `tmp\main-remote\agent.json` 과 예약 작업을 건드리지 않는다.
 · 작업 폴더에 남의 안 올린 파일이 많다 — `git add -A` · `git add .` · `git stash` · `git checkout --` · `git reset` · `git clean` 을 **절대 쓰지 않는다**.
■ 끝: 내 산출물만 **파일 이름으로** `git add` · 커밋(제목에 `V151 끝`) → `git fetch` → 뒤처져 있으면 `git pull --rebase`(★ `--autostash` 없이 · 안 되면 `git merge origin/main`) → push · **"V151 끝"** 한 줄 · 멈춘다.
