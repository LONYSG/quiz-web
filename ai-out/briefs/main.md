[MAIN R177 — 앱 제보(📝 · 🐞) 채택 → 포인트가 실제로 가는 길 · 어림 1~2시간 · "R177 끝"]

실행 모델: Opus 5.6 · 데스크탑 Main 창. `git add` 는 내 파일만 이름으로. 재검수 창 셋(Verify · Verify2 · Verify3)이 돌고 있다 — `data/pipeline/audit/recheck` 는 건드리지 않는다.

까닭: 화면(`client/src/InfoText.tsx:231`)은 "채택된 제보는 +5P"라고 말한다. 그런데 채택 도구 `scripts/feedback-adopt.mjs` 는 옛 설문(`question_feedback`)만 안다. 지금 제보가 쌓이는 `app_reports` 는 `scripts/reports-handle.mjs` 로 "처리"만 적고 포인트가 가지 않는다. 카이지의 83건은 설계가 손으로 415P 를 넣었다(point_grants #543 · reason admin). 찬종 12-24: 자동으로 5P 가 가게.

## 할 것
1. `reports-handle.mjs` 에 `--adopt`: 처리 표시와 **한 트랜잭션**으로 제보마다 `FEEDBACK_ADOPT_POINTS` 를 넣는다(reason `feedback_adopted` · ref_type `app_report` · ref_id = 제보 번호). 채택이 아닌 처리(거절 · 이미 고침)는 지금처럼 포인트 없음.
   - 같은 제보에 두 번 가지 않게 DB 가 막는다(app_reports 에 채택 칸 또는 유일 색인 — 마이그레이션이 필요하면 0054). `--undo` 는 준 포인트도 되돌린다(이미 써서 잔액이 모자라면 어떻게 되는지 재고, 음수가 되지 않는 쪽으로).
   - 거부: 봇 딱지 계정 · 로그인 없이 온 제보(account_id 없음 — 처리만 되고 "포인트 없음"이라고 찍는다) · 이미 채택.
   - `--yes` 없으면 계정별 건수 · 합계만 찍고 멈춘다.
2. 관리 페이지에 제보 처리 화면이 있으면 같은 길을 쓰게 한다(없으면 만들지 않는다 — 보고에 한 줄).
3. 알림: `GrantToast` 는 `feedback_adopted` 를 이미 안다. `app_report` 일 때 문제 글(`question`)이 나오는지 `server/src/db/grants.ts` 를 본다 — 문항 제보면 문항 질문 앞 30자, 전반 제보면 비움.
4. 카이지의 415P 를 두 번 주지 않게: 이미 준 83건의 app_reports 에 "채택 · 지급 #543"을 적는 한 번짜리 스크립트를 만들되 **실 DB 에는 돌리지 않는다**(설계가 돌린다). 어느 제보가 83건인지는 지급 메모와 `handled_at` · 계정 4477 로 가려 보고에 번호를 적는다. 못 가리면 그렇게 적는다.

## 검사
단위 시험(두 번 채택 · 되돌리기 · 봇 · 비로그인 · 섞인 목록) · 개발 DB 에서 채택 → 로그인 토스트 → 잔액까지 한 번 · typecheck · vitest 전체. 화면 꼴은 바뀌지 않는다.

보고 `ai-out/R177.txt`(맨 위: 서버 다시 켜기 · 마이그레이션 필요한지) · 끝 커밋 "R177 끝"(push). 실 서버 배포는 설계 몫.
