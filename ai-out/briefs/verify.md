[VERIFY V149 — ★★★ **화면 판정 없음 · 한 부: 고침-30(13장 · ready 13)** · 어림 30~40분 · 하위 에이전트 한 번에 **4개까지** · 브라우저 화면 검사(ui-check)를 돌리지 않는다 · "V149 끝"]  (이 파일이 지시 전체다 · 방법 = `ai-out/briefs/verify-V148.md` 의 2부(고침-29)와 **같은 꼴** — 그 파일과 그것이 가리키는 `verify-V147.md` … 를 먼저 읽고 **아래 적은 것만 바꾼다** · 앞 보고 `ai-out/V148.txt` · 설계 2026-12-17)

실행 모델: Sonnet 5.5 (`claude --model claude-sonnet-5-5` — 바꾸지 않는다) — 카드를 쓴 gpt · 싣는 GEN(Opus)과 다른 모델이 판정한다.

찬종이 한 말(그대로): `verify-V139.md` 의 "찬종이 한 말" 아홉 줄 그대로(그 파일에서 읽는다).

■ 시작 전: `git fetch` → `git merge --ff-only origin/main`(★ `git pull --autostash` · `git stash` 를 쓰지 않는다).
■ 다시 불렸을 때: `data/pipeline/audit/v149-fix30.json` 에 `"done": true` 가 있으면 끝난 것. 중간에 멈추게 되면 `tmp/v149/RESUME.md`.
■ 같이 쓰는 것:
 · 겹침 = **`data/pipeline/audit/v149-raw/live-answers.json`**(설계가 12-17 G156 뒤의 실 DB 에서 뽑음 · 실 활성 11,272 문항 · 맨 큰 id #12598 · 정답 · 인정 답 25,146줄 · ★ 지우거나 덮지 않는다). ★ 이 13장 가운데 11장의 **32차 형제 44장은 이미 실 DB 에 있다**(같은 묶음의 통과 장) — 겹침은 "같은 대상"일 때만 건다(이웃 개념은 아님).
 · ★ 글자 깨짐을 먼저 본다(V144~V148 과 같은 법). 설계가 훑었을 때 0.
 · 금 표본은 새로 뽑지 않는다 — V148 의 눈금(금 5 · 금 4 읽는 법 한 줄) 그대로.

━━━━━━━━ 고침-30(13장) ━━━━━━━━
 · `web-desk/tone/받은것/새카드-고침-30.json` 맨 위 `"done": true`(설계가 셈: 13장 · ready 13 · need 0 · 글자 깨짐 0). 입력 `web-desk/tone/보낼것/새카드-고침-30.json`(V148 fix 11 + 두 번째 고침 2: n15164 · n15210) ↔ 고친 글. 지시 = `web-desk/tone/지시-고침-30.md`.
 · 볼 것 ①~④ 는 V148 2부와 같다(짚은 곳이 `right` 대로 고쳐졌나 · 안 짚은 칸이 바뀌지 않았나 · 고치다 새 흠이 생기지 않았나 · 재료 밖 사실이 들어오지 않았나). 그리고:
  - **힌트 게이트를 기계로**(`checkHint`) — 13장 전부. 특히 n15309 가소제(힌트에 "플라스" 없음) · n15164 1907년 공황(힌트에 "은행 · 공황 · 위기 · 패닉 · 1907 · 니커보커 · 신탁" 없음 — 세 번째 판정이다) · n15210 전기 음성도(`changed` 가 빈 배열이다 — gpt 가 아무 칸도 안 고쳤다고 적었다: 입력의 `fixes` 가 짚은 곳이 지금 글에서 정말 풀려 있는지 · 힌트 게이트가 통과인지 직접 본다. 안 풀렸으면 fix).
  - 질문을 고친 둘(n15306 동조 질량 감쇠기 · n15345 ADR)은 블라인드로 다시(이웃 답 — 면진 장치 · 댐퍼 / 더빙 — 이 아직 맞는지) · 등급 · 알가치 다시.
  - n15282 감정 노동: "앨리 혹실드" 표기 · n15364 렌츠의 법칙: "구리 같은 금속 관" 조건 · n15342 매치 컷: 영화 이름 · 두 장면이 재료 story1 대로인지 · n15329 적대적 건축: 파리 이야기에 "~라는 이야기" 꼴이 걸렸는지.
 · 나머지 칸은 `v148-newcards.json`(n15164 · n15210 은 `v148-fix29.json`)의 값을 옮겨 적는다. `answer.also` 는 고친 카드의 also.
 · 결과 `data/pipeline/audit/v149-fix30.json`(v148-fix29 꼴 · 13장 · `"done": true` · `newFlaws` 는 객체 배열).
 · ★ 덤 한 줄(판정 아님 · 의견만): 32차 조사 검사에서 설계가 재료 **"크리프"(n15305 · 재료 = `web-desk/newq/받은것/끝난것/결과-466.json`)** 를 기존 정답 "크림"과 겹친다고 뺐다 — 서로 다른 대상으로 보이는데 맞는지, live-answers 에 크리프 · creep 과 같은 대상이 있는지 한 줄로.

━━━━━━━━ 보고 ━━━━━━━━
 · `ai-out/V149.txt` 하나(V148.txt 의 2부 칸 차례 · 맨 위에 한 줄 요약과 글자 깨짐 수 · 크리프 한 줄).

■ 다른 창과 안 부딪치게(지금 MAIN · GEN · gpt 는 쉰다 — 도중에 뜰 수 있다):
 · 포트 3000 · 3001 · 3101 · 3400 · 4040 · 5435 · `tmp/`(내 `tmp/v149/` 말고) · 이 PC 의 Docker DB(쓰기) · 크롬 · Playwright 를 건드리지 않는다. 빌드 · `npm install` · `npm run` 의 쓰기 동작을 하지 않는다.
 · `web-desk/` · `ai-out/briefs/` · `docs/` · `server/` · `client/` · `shared/` · `admin/` · `migrations/` · `scripts/` · `data/minigame/` 는 고치지 않는다. 임시 파일은 `tmp/v149/` · `data/pipeline/audit/v149-raw/` 안에만.
 · WindowsTerminal · powershell · claude 를 이름으로 죽이지 않는다 · `tmp\main-remote\agent.json` 과 예약 작업을 건드리지 않는다.
 · 작업 폴더에 남의 안 올린 파일이 많다 — `git add -A` · `git add .` · `git stash` · `git checkout --` · `git reset` · `git clean` 을 **절대 쓰지 않는다**.
■ 끝: 내 산출물만 **파일 이름으로** `git add` · 커밋(제목에 `V149 끝`) → `git fetch` → 뒤처져 있으면 `git pull --rebase`(★ `--autostash` 없이 · 안 되면 `git merge origin/main`) → push · **"V149 끝"** 한 줄 · 멈춘다.
