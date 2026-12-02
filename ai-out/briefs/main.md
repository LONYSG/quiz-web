[MAIN R137 — ★ **'예외' 딱지(통계에서 빼는 사람) + ops.bat 계정 메뉴를 실 서버로** : 범위 = migrations 하나 · server(기록 쓰는 곳의 is_bot) · shared(규칙 하나) · scripts(통계 · 보고 스크립트 전부 · ops) · 화면 안 바꿈 · 어림 2~3시간 · 하위 에이전트 없이 · 끝 점검 = 범위 검사(맨 아래 "확인")]

실행 모델: Opus 5.5 (`claude --model claude-opus-5-5`)

찬종이 한 말(그대로 · 12-02): "이 계정 기록을 통계로 쓰지는 말자. 이 사람 개인 id를 모든 쿼리에 넣을 수는 없으니 '예외' 라는 딱지를 하나 만들어서 '예외' 딱지 붙은 사람들 기록은 우리가 서비스 개선에 사용하는 통계로 일절 사용하지 않는걸로. 이 예외 처리는 ops.bat 에도 기능 추가해줘. 내가 임의로 추가할 수도 있게 해. … bot 이나 마찬가지로 처리하면 될거 같은데"
까닭: 혼자 하기 계정 カイジ(id 4477 · terrorbeak)가 OCR + AI 로 답을 자동으로 넣어 블랙벨트(125개)를 찍었다(본인 확인). 찬종: 띠 · 포인트 · 계정은 **그대로 둔다** — 통계에서만 뺀다.

★★ 규칙(찬종 11-28): 말한 범위 그대로 전부. 못 하는 것은 재서 본 까닭과 함께 보고 맨 위 "못 한 것"에.
■ 고정 규칙: 보고 `ai-out/R137.txt` · 06 · 13 · 커밋 · push. ★ 실 서버는 서버 노트북(`ssh quizdojang`) — 작업 PC 에서 켜지 않는다 · 실 반영(마이그레이션 포함)은 설계 창. ★ 이 판에서 실 DB 에 쓰지 않는다(딱지 붙이기 · 지난 기록 고치기 = 실 반영 뒤 설계가 새 메뉴로 한다).

━━ 지금 모습(설계가 확인함) ━━
- 봇 · 검사 계정 = `shared/src/nearMiss.ts` 의 `NEAR_MISS_SKIP_LOGIN`(login_id 정규식) 하나. 두 갈래로 쓰인다:
  ① 기록할 때 찍는 칸: `solo_runs.is_bot`(server/src/solo/db.ts:21) · `play_events.is_bot`(server/src/db/playEvents.ts:59) · 근접 오답은 아예 안 남김(game/question.ts:622 · 1030 skipLogin) · 가입 선물 안 줌(db/accounts.ts:77)
  ② 보고 스크립트가 login_id 를 정규식으로 다시 거름: activity-report · answer-flex-report · answer-near-report · feedback-report · hint-solve-report · play-stats-report · question-stats · reports-report(--no-bots) · points-admin-lib(BOT_LOGIN · 따로 적힌 같은 꼴).
- ★ ops.bat(scripts/ops.mjs)의 계정 메뉴(5 목록 · 6 포인트 · 7 비밀번호 · 8/13 제보 · 9 평가 · 10 처리 · 11 채택 · 21 지인)는 **작업 PC 의 DATABASE_URL = 옛 Docker quizweb(11-30 16:05 에 멈춘 사본)** 을 본다. 실 DB 는 노트북(PG18 · 5434)이다 → 지금 이 메뉴들은 실 서버에 아무 일도 하지 않는다. 새 '예외' 메뉴를 같은 꼴로 붙이면 똑같이 헛돈다.

━━ A. '예외' 딱지 ━━
■ A-1 마이그레이션 0046: `accounts.stat_exclude boolean NOT NULL DEFAULT false` + `stat_exclude_note text` + `stat_exclude_at timestamptz`. (이름은 MAIN 이 더 맞는 것으로 바꿔도 됨 — 화면 · 메뉴에서 부르는 말은 **"예외"**.)
■ A-2 **규칙 하나**: "통계에서 빼는 사람 = 봇 정규식에 맞거나 예외 딱지". shared 에 한 곳(예: SQL 조각을 만드는 함수 `statExcludedSql(alias)` → `(alias.login_id ~* '<정규식>' OR alias.stat_exclude)`)을 두고, 위 ② 의 스크립트 전부와 points-admin-lib 가 그것만 쓴다(정규식을 따로 적은 곳을 없앤다). 계정 id 를 쿼리에 박아 넣는 곳은 하나도 없어야 한다.
■ A-3 기록할 때 찍는 칸(①): `is_bot` = 같은 규칙(정규식 OR 딱지)으로 찍는다. 근접 오답(near_misses)도 예외면 남기지 않는다(답 인정 개선에 쓰는 통계라서). **딱지가 바꾸지 않는 것**: 가입 선물 · 포인트 · 띠 · 판 진행 · 제보 접수 — 찬종이 "그냥 둬도 상관없다"고 했다. 즉 예외는 봇과 **통계에서만** 같다.
■ A-4 **지난 기록도 빠져야 한다**(カイジ 의 12-01 기록이 이미 is_bot=false 로 들어 있다). 두 길 중 MAIN 이 고르고 까닭을 적는다: (가) 딱지를 붙이고 뗄 때 그 계정의 지난 줄(`solo_runs` · `play_events` · 그 밖에 is_bot 칸이 있는 표)의 is_bot 을 다시 계산해 고친다 · (나) 통계 쪽이 찍힌 is_bot 대신 늘 accounts 를 이어 붙여 A-2 규칙으로 거른다. 어느 쪽이든 **딱지를 떼면 원래대로** 돌아와야 한다(뗀 뒤 그 사람 기록이 통계에 다시 들어감).
■ A-5 이것도 통계다 — 빠짐없이: 문항 정답률 · 난이도(question-stats · play-stats · hint-solve) · 혼자 하기 기록 묶음(solo_answers 를 읽는 곳 전부 — 등급 조정 · 시간 조정에 쓰는 것) · 답 인정 보고(answer-flex · answer-near) · 문제 평가 👍/👎 묶음(feedback-report) · activity-report 의 사람 수. grep 으로 `solo_answers` · `solo_runs` · `play_events` · `question_feedback` · `near_misses` 를 읽는 스크립트를 다 찾아 표로(거르게 고침 / 통계가 아니라 그대로 둠 + 까닭).
■ A-6 **제보(app_reports)는 통계가 아니다** — 빼지 말고 보이되 줄에 "예외" 표시. 평가 채택(+5P)은 그대로 할 수 있게(포인트는 안 건드린다).

━━ B. ops.bat — 예외 메뉴 + 계정 메뉴를 실 서버로 ━━
■ B-1 새 메뉴 **"예외 딱지 붙이기/떼기/목록"**: 아이디 **또는 닉네임**(찬종은 닉네임으로 안다 — 일본어 · 한글 그대로)을 받는다 → 맞는 계정을 보여 준다(아이디 · 닉네임 · 가입일 · 띠 · 최고 기록 · 판 수) → 붙이기 = 1 · 떼기 = 2 → 메모 한 줄(예: "OCR+AI 자동 입력 · 본인 확인 12-02") → y → 실행. 목록 = 지금 예외인 사람 전부(메모 · 붙인 때). 닉네임이 여럿 맞으면 고르게 한다. 봇 계정에 붙이려 하면 "이미 통계에서 빠진다"고만 알린다.
■ B-2 이 메뉴는 **실 DB 에** 해야 한다: 작업 PC 에서 `ssh quizdojang` 으로 노트북의 스크립트를 부르는 꼴(docs/25 12절의 reset-password · activity-report 와 같은 길: `cd /srv/quizdojang/current && sudo -u quiz node --env-file=.env scripts/<스크립트> …`). 스크립트(예: `scripts/stat-exclude.mjs --find <말> | --on/--off <아이디> --note <메모> [--yes] | --list`)는 저장소에 두고 배포로 노트북에 간다. 한글 · 일본어 인자가 ssh · cmd(chcp 65001)를 지나며 깨지지 않는지 시험(깨지면 base64 등으로 넘긴다). 닿지 않으면(회사 망 등) "서버에 닿지 않음 — 집 망 또는 Tailscale 확인"으로 끝낸다.
■ B-3 같은 까닭으로 **계정 메뉴 5 · 6 · 7 · 8 · 9 · 10 · 11 · 13 · 21 도 실 서버로** 돌린다(같은 ssh 길 · 스크립트는 이미 있다 · 백업은 노트북의 매일 백업 + 바꾸기 전 `quizdojang` 쪽 백업 명령이 있으면 그것). 7(비밀번호)은 docs/25 12절대로 **무작위 6자**(지금 메뉴 문구 "0000" 은 옛것). 12 · 19(백업)는 노트북 백업을 작업 PC 로 가져오기(`scp` · docs/25)로 바꾸거나, 바꾸기 어렵다면 "작업 PC 사본 DB 용"이라고 이름을 고친다. 메뉴 4(상태)는 노트북 `quizdojang-status`(timeout 으로 감쌈 — 걸려 멈출 수 있다)를 보여 준다. 메뉴 15~18 · 20(개발 서버 · 작업 PC)은 그대로.
■ B-4 메뉴 맨 위 안내 줄: "계정 · 제보 · 예외 = 실 서버(노트북) · 개발 = 이 PC".

━━ C. 문서 ━━
- docs/25: 운영자 메뉴가 ssh 로 실 서버에 하는 일 표 · 예외 딱지 한 줄. docs/06(또는 통계를 적은 문서)에 "통계에서 빠지는 사람 = 봇 정규식 + 예외 딱지(accounts.stat_exclude)" 한 줄 정본. docs/13 메뉴 번호.

━━ 확인(범위 검사) ━━
typecheck · vitest · build · 마이그레이션을 quizweb_test 와 quizweb_dev 사본에 올려 보기 · **봇으로 단정**: 검사 계정 둘(보통 · 예외)로 혼자 하기 · 일반 퀴즈를 돌린 뒤 → 예외 계정 기록이 question-stats · play-stats · hint-solve · activity · feedback-report · answer-near 에서 빠지는지(보통 계정은 들어가는지) → 딱지를 떼면 다시 들어가는지 → 예외 계정도 포인트 · 띠 · 가입 선물은 보통 계정과 같은지. ops 메뉴는 ssh 가 닿는 곳에서 **목록 · 찾기(읽기)만** 실 서버에 시험(쓰기는 설계가 실 반영 뒤). 봇 lobby · game · result · solo(기록 칸을 건드렸으니) — ui-check · 미니게임 · 캐치 · 노래 · 공방은 돌리지 않는다.

━━ 보고 맨 위 ━━
① 말한 것 → 한 것/못 한 것 ② A-4 에서 고른 길과 까닭 ③ A-5 표(스크립트마다 거르게 고침 / 그대로 + 까닭) ④ ops 메뉴 번호마다 전/후(어디 DB 를 보는지) ⑤ 실 반영 때 설계가 할 것(마이그레이션 0046 · 그다음 `stat-exclude` 로 カイジ(terrorbeak) 에 딱지 — 메모 "OCR+AI 자동 입력 · 본인 확인 12-02") ⑥ 남은 것.
