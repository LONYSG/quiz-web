# 32. 관리 페이지 — admin.quizdojang.com (R147 2부 · R148 1부 운영판 · 2026-12-10 · 정본)

찬종 12-09: "ops.bat 도 도메인 넣어서 관리 페이지로 옮겨주면 좋겠음. 언제든지 접속해서 관리 할 수 있도록. … 기존 ops 에서 필요한거만 남기고 더 추가되면 좋은 기능들 있다면 (서비스 관리 페이지 성격) 더 추가하고 체계화, 구체화 시켜."
고른 것: 주소 admin.quizdojang.com · 로그인 = 전용 암호만 · 보는 화면 = 대시보드 · 문항 현황 · 플레이 통계 · 작업 현황(데스크탑) · 계정 목록 자세히 · 바꾸는 기능 = 계정 정지 · 서버 다시 켜기 · 데스크탑 전원 · 점검 공지 · 방 관리.

> 코드와 다르면 코드가 맞다 — 이 문서를 고친다. 코드 자리: `admin/`(서버 `admin/src` · 화면 `admin/web`) · 게임 쪽 다리 `server/src/adminBridge.ts` · `server/src/security/internalGate.ts` · 규칙 한 곳 `shared/src/adminRules.ts` · 마이그레이션 `migrations/0049_admin.sql` · 설치 `ops/server/11-admin.sh` · DB 역할 `ops/server/admin-role.sql` · 데스크탑 일꾼 `scripts/desktop-agent.ps1` · 끝 점검 `scripts/admin-check.mjs`.

## 1. 구조

```
 사람(PC · 휴대폰) ── https://admin.quizdojang.com
   ▼
 Cloudflare 터널(cloudflared · 서버 PC)  admin.quizdojang.com → http://127.0.0.1:4040   ·   quizdojang.com → http://127.0.0.1:3000(그대로)
   ▼
 관리 프로그램 quizdojang-admin.service(사용자 quizadmin · 127.0.0.1:4040 만 · node admin/dist/index.js · 메모리 400M)
   ├─ DB 역할 quiz_admin(연결 3개 묶음) ─────────────────────────────▶ PostgreSQL quizweb(5434)
   ├─ 안쪽 API http://127.0.0.1:3000/internal/admin/*(비밀값 머리) ──▶ 게임 서버 quizdojang.service(사용자 quiz)
   ├─ sudo 고정 명령 9줄(/etc/sudoers.d/quizdojang-admin) ──────────▶ systemctl · journalctl · 도우미(상태 · 백업 목록 · 깨우기)
   └─ 자료 폴더 /var/lib/quizdojang-admin(데스크탑 상태 · 할 일 · 다시 켜기 예약)
                                            ▲ ssh(전용 열쇠 · command= 강제 · 상태 넣기 · 할 일 받기만)
 데스크탑 일꾼 QuizAgent(1분마다 · scripts/desktop-agent.ps1) ─┘   ★ 서버 PC 는 데스크탑으로 들어가는 열쇠가 없다(끌어가기)
```

- 게임과 **다른 프로세스 · 다른 리눅스 사용자 · 다른 DB 역할**. 관리 프로그램이 죽어도 게임은 돈다(`Restart=always` · 게임 배포는 관리 빌드가 실패해도 성공 — 경고만).
- 게임 번들(`client/dist`)에 관리 화면 코드 · 문구 0(끝 점검 보안 표 "게임 번들"). 관리 화면은 게임의 `client/src/styles.css` 를 그대로 가져와(색 · 글자 · 부품) 배치만 `admin/web/src/admin.css`(토큰만 · 새 색 없음).
- 게임 서버는 Host 가 관리 주소면 화면 · API · `/healthz` · 소켓 모두 404/거절(`ADMIN_HOSTNAME` · 기본 admin.quizdojang.com) — 터널 규칙이 빠져도 관리 주소에서 게임이 열리지 않는다.
- 관리 프로그램은 Host 가 `ADMIN_HOSTS`(실 서버 = admin.quizdojang.com · 시험 = localhost)가 아니면 404.

## 2. 화면 (★ R148: 운영판 — 메뉴 14 · 휴대폰 아래 탭 다섯 · PC 왼쪽 세로 메뉴 · 아래 R148 절이 R147 의 꼴을 바꾼다)
| 메뉴 | 주소 | 보이는 것 | 할 수 있는 것 |
|---|---|---|---|
| 대시보드 | `/` | 카드 여섯(한 화면 · 30초마다 · 보일 때만): 지금(접속 · 방 종류별 · 혼자 하기 중) · 판 · 사람(오늘 / 어제 / 7일 — 방문 · 가입 · 같이 · 혼자 · 7일 종류별) · 서버(응답 · 켜진 지 · 버전 · 메모리 · 디스크 · 자동 재시작 · 재부팅 대기) · 백업(마지막 · 크기 · R2) · 처리 안 된 제보 · 데스크탑(켜짐 · 도는 창) | 카드를 누르면 그 화면 |
| 계정 | `/accounts` | 줄: 고르기 · 아이디 · 닉네임 · 가입 · 마지막 활동(판 · 혼자 · 로그인 중 가장 늦은 것) · 잔액 · 띠 · 혼자 최고 · 판(같이/혼자) · 딱지(접속 중 · 정지(~날) · 지인 · 예외 · bot) | 찾기(아이디 · 닉네임 일부) · 정렬(가입 · 마지막 활동 · 잔액 · 판 수) · 거르기(딱지 · 기간 1/7/30일 · 접속 중) · bot 숨김(켜면 보임) · 한 쪽 50줄(표 칸 안 스크롤 · 이전/다음) · 여러 줄 골라 [포인트 주기] · ★ R150 휴대폰: 찾기 칸 하나 + "거르기 — 지금 값 ›" 한 줄(줄 꼴) → 아래 창에 정렬 · 딱지 · 기간 · 접속 중 · bot(PC 는 한 줄에 펼친 꼴 그대로 · API 같음) |
| 계정 한 사람 | `/accounts/:id` | 포인트(잔액 · 번 것 종류별 · 지급 줄 · 쓴 줄) · 최근 판 20 · 지금 방 · 혼자 하기(최근 10 · 최고) · 로그인 기록 30 · 낸 제보 · 신고된 제보 · 운영 기록 · 딱지 메모 · 정지 까닭 | [포인트 주기] [비밀번호 초기화] [지인 켜기/끄기] [예외 · bot 딱지 / 떼기] [정지 / 풀기] [접속 끊기] |
| 제보 | `/reports` | 처리 안 됨(기본) · 전부 · 종류(전반 · 문제 · 사람) · 글 찾기 · 카드: 종류 · 번호 · 언제 · 글 · 낸 사람(→ 계정) · 화면 · 판 · 문제(→ 문항 · 정답 · 분류 · 등급) · 사람(대상 → 계정 · 채팅 발췌) | 여러 장 골라 [처리 표시](메모 필수) [처리 풀기] |
| 문항 | `/questions` · `/questions/:id` | 쓰는 문항 수 · 등급 1~5 수 · % ↔ 목표(3: 30 · 2: 25 · 4: 20 · 1: 15 · 5: 10) · 모자람/남음 · 분야 × 등급 · 알가치 · 최근 30일 주별 · 영상 문항 수 · 찾기(번호 · 문제 · 정답 · 인정 답) → 한 문항: 문제 · 정답 · 인정 답 · 힌트 · 해설 · 분류 · 등급 · 알가치 · 실린 날 · 기록(같이 · 혼자 — 나온 횟수 · 맞힌 · 넘긴 비율 · 가운데 시간) · 달린 제보 · 영상 | 보기만(고치는 단추 없음) |
| 통계 | `/stats` | 기간 7 · 30 · 90 · 직접 — 날짜별(방문 · 가입 · 종류별 판 · 혼자 + 작은 막대) · 등급별 실제 정답률(뒤집힌 곳 ↕) · 판 크기 · 끝난 까닭 · 요일 × 시 · 너무 어려운 / 쉬운 문항 위 아래 30(나온 횟수 N 고름 · 기본 5) · 혼자 하기 · 띠 · 포인트 | 숫자마다 뜻 한 줄 · 예외 · bot 딱지 늘 뺌 |
| 운영 | `/ops/notice` `rooms` `server` `backups` `logs` | 공지(지금 · 지난 20) · 방(코드 · 종류 · 상태 · 사람/정원 · 방장 · 만든 지 · 잠금 · 줄 누르면 사람) · 서버(응답 · 버전 · 접속 · 메모리 · 디스크 · 서비스 · 예약) · 백업(언제 · 크기 · 종류 · R2) · 로그(게임 · 터널 · 관리 끝 200줄 · 오류만 · 찾기 · 30초마다) | [공지 켜기](10 · 30 · 60 · 직접 — 확인 창에 게임 화면 모습 그대로) [끄기] · [방 닫기] · [게임 서버 다시 켜기](지금 · 공지 후 5 · 10 · 30분 · [예약 취소]) · [지금 백업 뜨기] |
| 작업 | `/desktop` | 켜짐 / 꺼짐(마지막 알림 3분 넘으면 꺼짐) · 메모리 · 디스크 · DB · 세 창 · 보낸 일(기다림 → 가져감 → 끝 · 1분 넘게 안 가져가면 알림) · 기록 끝 30줄 · gpt 줄 | [켜기](깨우기) [끄기] [다시 시작](도는 창 있으면 글을 쳐야) · 창마다 [띄우기](떠 있으면 못 누름) [닫기] |
| 운영 기록 | `/audit` | 언제 · 한 일 · 대상 · 요약 · IP · 결과(최근 300) | 거르기(한 일 · 날짜 · 대상) |
| 설정 | `/settings` | 테마(파스텔 · 밤) | [암호 바꾸기](지금 + 새 둘 → 다른 기기 로그아웃) [이 기기 로그아웃] [모든 기기 로그아웃] |
| 로그인 · 처음 설정 | `/` · `/setup#토큰` | 암호 한 칸 · 잠김 알림 / 새 암호 두 칸(8자 이상) · 만료 · 쓴 주소 알림 | |

확인 창 = 게임의 묻는 창 그대로([취소] [하는 일] · 잃는 일 빨강 · 그 밖 보라). 다시 켜기 · 데스크탑 끄기 / 다시 시작은 사람이 있으면 그 글("다시 켜기" · "끄기" · "다시 시작")을 쳐야 단추가 눌린다.

## 2-R148. 운영판 꼴(R148 1부 · 찬종 12-10 "B 구성만 쓰고 테마는 A 테마로 밝게" · 시안 docs/design/r148/mock-B.dc.html)
- **틀**: 머리 줄(왼쪽 "퀴즈도장 관리" · 오른쪽 데스크탑 한 줄 "● 데스크탑 켜짐 · 램 14 / 32GB" / "● 데스크탑 꺼짐 · 마지막 소식 n분 전" — 모든 화면 같은 자리 · 누르면 작업 화면 데스크탑 칸) → **요약 띠 넷**(도는 창 · 할 일(찬종-확인 00 의 "하실 것" 번호 줄 수) · 알림(안 읽은 수) · 사용량(알 수 있으면 "정상 / 한도" — 창 기록 · gpt 줄에 한도 글이 보일 때 · 모르면 "램 %" 로 바뀜 · 퍼센트를 지어내지 않는다)) → 내용 칸.
- **메뉴 한 표**(`admin/web/src/App.tsx` MENU — PC · 휴대폰이 같은 차례): 작업(`/`) · 서버(`/ops/server`) · 계정 · 문항 │ 대시보드(`/dashboard`) · 제보 · 통계 · 공지 · 방 · 백업 · 로그 · 알림(`/alerts`) · 운영 기록 · 설정. 휴대폰 = 아래 탭 다섯(작업 · 서버 · 계정 · 문항 · 더보기 — 더보기 = 나머지 열 줄 · 안전 영역 위) · PC = 왼쪽 세로 메뉴 13rem(전 항목 · 알림 수 딱지).
- **생김새**: 카드 대신 줄 · 칸 제목은 작은 굵은 흐린 글(상자 밖) · 흰 상자 안 줄들은 구분선 · 숫자 고정폭 · 상태 = 점(색) + 글자. 테마 하나(밝은 파스텔 · 옛 밤 테마와 설정 칸은 뺐다). 색 · 글자 = docs/31 2-4.
- **스크롤**: 화면 전체 0 · 가로 0(어디서도). 머리 줄 · 요약 띠 · 아래 탭은 화면에 붙고 **내용 칸(.qa-main)만 세로로** 칸 안 스크롤(기록 · 표). 대시보드는 휴대폰 아이폰 SE(360×600)에서도 한 화면(줄을 합쳐 454/454px). 넓은 표는 자리가 모자라면 **줄 카드로 쌓는다**(`ui.tsx` Table — 펼친 표의 본래 폭 > 상자 폭이면 · 칸마다 작은 이름).
- **[작업] 화면**(`/` · `pages/Work.tsx` · API `GET /api/work`): 휴대폰 차례 = 작업 창 넷 → 문항 흐름 → 기록 → 끝난 판 → 찬종이 할 일 → 데스크탑 → 보낸 일. PC(내용 폭 880 이상) 두 열 = 왼쪽(작업 창 · 문항 흐름 · 데스크탑 · 보낸 일) · 오른쪽(기록 · 끝난 판 · 할 일) — 열 안 차례는 휴대폰과 같다.
  - **작업 창 줄**(설계 · MAIN · GEN · VERIFY · ★ R151 D 영상 — `work.ts` WINDOWS 다섯째 · 같은 줄 꼴 · 판 · 단계 없음("판 없음") · 영상 폴더에는 작업 창 훅이 없어 "멈춤" 줄이 없다 = 떠 있으면 "도는 중" · 한도는 지킴이 줄로 · [띄우기]는 이어 하기 없이 지난 세션을 이어서 엶 · 할 일 `open Video` · `close Video`): 이름 · "판 · 단계 n / m 이름" · 진행 막대 · 오른쪽 단추([띄우기] 보라 / [닫기] 빨강 테두리) · 아래 흐린 줄 "상태 · 걸린 시간 · “마지막 말”". 줄을 누르면 PC = 그 줄 아래 · 휴대폰 = 아래에서 올라오는 창: 단계 표 전체(끝 ✓ · 지금 ▶ · 단계마다 시작 시각) · 그 창 기록 끝 30줄 · 안 올린 커밋 · 커밋 안 한 파일(저장소 전체 — 창들이 같은 폴더) · 같은 창 claude 가 둘 이상이면 빨강 한 줄.
  - **상태 낱말**(`admin/src/work.ts` windowView): 도는 중(떠 있고 마지막 기록이 멈춤이 아님) / 기다리는 중(떠 있고 마지막 기록이 "멈춤" — 배경 일이 도는 것일 수 있다) / 사용량 한도(그 창 마지막 기록 · 마지막 말에 한도 글 · ★ R150: 한도 지킴이가 손에 쥔 창이면 상태 줄에 "· 다음 재시도 hh:mm" — 자동 이어 하기가 걸려 있으면 리셋 시각, 아니면 지킴이가 다시 띄울 시각 · `limit-watch-state.json` 을 일꾼이 `work.watch` 로 보냄) / 끝남 — <마지막 커밋 글>(창이 없고 마지막 멈춤이 "R148 1부 끝" 같은 판 끝을 말함) / 꺼짐(창이 없음 · 끝 아님) / 안 떠 있음(띄운 적 없음).
  - **단계**: 작업 창이 스스로 `node scripts/worker-log.mjs stage <n> <m> <이름>` 을 부른다(docs/16 2-2) → `tmp/main-remote/stage-<창>.json` → 일꾼이 보냄. 단계 표가 없으면 "단계 표 없음"(막대 없음).
  - **끝난 판**: `ai-out/` 의 R · G · V 보고(.txt) 가운데 git 마지막 커밋 시각 순 20 — 이름 · 날짜 · 맨 위 한 줄(`STATUS:` 줄 → "★ 한 줄:" → 첫 내용 줄) · 누르면 본문(글 그대로 · 고정폭 · 창 안 스크롤) · ★ R149 B-3: 본문 맨 위 머리(첫 빈 줄 앞 · 12줄 안)에 `STATUS:` · `COMMIT:` · `MIGRATION…:` 줄이 있으면 그 줄들을 **요약 칸**(상태 · 커밋 · 마이그레이션(…) ↔ 값 줄 · 값은 글 그대로 · 세 줄까지 — 넘치면 … · 전체는 바로 아래 본문 첫머리)으로 본문 위에 · 없으면 요약 칸 없이(본문은 그대로 전부). 본문은 일꾼이 바뀌었을 때만(또는 60분마다) 보내고(하나 200KB 까지 — 넘으면 앞부분 + 잘림 표시) 화면은 누를 때 `GET /api/work/report/:이름` 으로 가져온다.
  - **찬종이 할 일**: 저장소 `찬종-확인.md` 의 "## 00." 절 — 표 · 굵은 글 · 링크(http(s)만) · 목록 · 제목만 꾸밈(`md.tsx` — HTML 로 넣지 않는다) · [더 보기] = 파일 전체(`GET /api/work/todo`). 보기만.
  - **기록**: events.log 끝 200줄을 사람 말로(창 시작 · 단계 · 말 받음 · 멈춤(마지막 말) · 커밋(저장소 전체에서 바뀐 때 한 번) · 판 끝 · 한도 · ★ R150 한도 지킴이 줄("한도 지킴이 — 다시 띄움 · 다음 확인 hh:mm" · "— 기다림 · 00:50 에 스스로 이어 감 · 다음 재시도 01:10" · "— 다시 띄우기 안 됨 · 다음 재시도" · "— 한도가 풀려 다시 돎" · "— gpt 다시 띄움 / 기다림" — `work.ts` watchText) · 창 뜸/꺼짐(일꾼이 적음) · gpt 줄 세움 / 끝(tmp/gpt-run) · 올리기 · 일꾼). `<task-notification>` 같은 기계 글은 접어 "배경 일 알림 n줄 접음". 창 거르기 알약(전부 · 설계 · MAIN · GEN · VERIFY · gpt) · 30줄 + [더 보기].
- **누르는 것**(C): 창마다 [띄우기]([처음부터] = 고정 명령 · [이어 하기] = 고정 글 하나 — 자유 입력 없음 · 설계 창은 고정 명령만) · [닫기](빨강 · "닫기"를 쳐야 · 설계 창은 "설계 창이 일하는 중이면 그 일이 끊깁니다") · 데스크탑 [켜기](깨우기) [다시 시작] [끄기](빨강 · 도는 창이 있으면 그 이름을 보이고 글을 쳐야). 서버도 같은 글을 다시 본다(`/api/desktop/job` — 이름 13개 고정 · 떠 있는 창 띄우기 거절 · 같은 창 띄우기 줄 서 있으면 거절).

## 2-R148-흐름. 문항 흐름판 — 어느 파일의 어느 칸을 세나(데스크탑 `scripts/agent-collect.mjs` flow() · 읽기만 · done 표시 없는 "쓰는 중" 파일은 세지 않는다)
| 줄 | 센 것 | 파일 · 칸 | 누르면 |
|---|---|---|---|
| ① web 대기 | 0바이트(아직 안 받은) 결과 수 / 보낼 조각 수 | `web-desk/newq/받은것/결과-N.json` 크기 0 / `web-desk/newq/보낼것/조각-N.txt` 수 | 0바이트 결과 번호 |
| ② 재료 | 검사 끝난 재료 가운데 카드가 아직 없는 장수 | `web-desk/tone/보낼것/새재료-N.json`(`done: true` · `items` 수) 가운데 `받은것/새카드-N.json`(done)이 없는 N | 그 N |
| ③ 판정 대기 | 카드는 왔는데 판정 파일 어디에도 없는 장수 | `받은것/새카드-N.json`(done · `cards` · status 가 있으면 ready 만)의 key 가 `data/pipeline/audit/v*-newcards*.json` · `v*-fixN.json`(done · `cards`/`results`/`items` 의 key)에 없음 | 그 N |
| ④ 고침 대기 | (가) 마지막 판정이 fix 인데 고침 결과가 없는 장수 / (나) 고침 결과는 왔는데 판정이 없는 장수 | (가) 판정 파일을 판 번호 순(같은 판이면 fix 가 뒤)으로 읽은 마지막 verdict = fix 이고, 그 key 가 그 판정의 고침 번호보다 큰 `받은것/새카드-고침-N.json`(done)에 없음 · (나) `새카드-고침-N.json`(done) 가운데 `v*-fixN.json` 이 없고 N 이 판정된 고침 번호의 가장 큰 것보다 큰 것 | (나)의 고침 묶음 |
| ⑤ 실 DB 활성 | 관리 프로그램이 직접 | `questions` status approved · is_active · 등급(difficulty_score) 분포 ↔ 목표 3: 30 · 2: 25 · 4: 20 · 1: 15 · 5: 10 | — |
- 파일 시각(mtime)은 쓰지 않는다 — git 으로 받은 PC 는 모든 파일 시각이 같다. ④(나)의 "가장 큰 것보다 큼"은 고침-2 ~ 11 무렵 판정이 v*-newcards 안에 들어가 fixN 파일이 없어서(그 묶음을 대기로 세지 않게). ④(가)는 어림 — 두 번 고쳐도 안 서서 버린 카드도 fix 로 남아 센다.
- 못 센 칸은 "—" 와 까닭(일꾼이 보낸 `flow.error`).

## 2-R148-알림. 관리 페이지 자체 알림(웹 푸시 · D)
- **판단**(`admin/src/alerts.ts` detect — 관리 프로그램이 30초마다 · 일꾼이 보낸 상태 + 게임 서버 응답 · 상태는 자료 폴더 alert-state.json): ① 판 끝(기록의 멈춤 마지막 말 · 커밋 글에 "R148 1부 끝" · "G136 끝" — "끝 점검"은 아님) ② 창이 꺼짐(떠 있던 창이 다음 소식에 없음 · 판 끝으로 끝난 것은 빼고) ③ 사용량 한도 걸림 / 풀림(창 · gpt — ★ R150: gpt 한도 = 줄에 남은 일의 state "limit"(gpt-run 이 적는 꼴 · 전에는 "failed + 한도 글"만 봐서 못 잡았다) · 한도 지킴이가 닫고 다시 띄우는 틈(최근 5분 안 "닫고 다시 띄우는 중" 줄)은 ② 창 꺼짐으로 보내지 않는다 · 새 알림 종류 없음) ④ 데스크탑 소식 없음 3분(켜져 있던 것이) ⑤ 게임 서버 내려감(두 번 잇따라 응답 없음) / 다시 응답. 처음 켜질 때는 알림 없이 지금으로 맞춘다 · 데스크탑 소식이 끊긴 동안은 창 판단을 하지 않는다.
- **한 번만**: `admin_alerts.key`(고유 — 예 `end:R148 1부` · `gone:Main:<띄운 시각>`) · 글은 한 줄 · 창 이름 · 판 이름 · 데스크탑 · 서버만(비밀값 · 계정 이름 없음) · 누르면 그 줄이 있는 화면(`/?w=Main` · `/ops/server` — 주소는 `/` 로 시작하는 글자만).
- **보내기**(`admin/src/push.ts` — 새 의존성 없이 node:crypto): VAPID(RFC 8292 · ES256 JWT · 12시간) + 내용 암호(RFC 8291 aes128gcm) · TTL 24시간 · 404/410 = 죽은 구독 지움 · 기기별 실패 수. 종류별 켜고 끄기(판 끝 · 창 꺼짐 · 사용량 한도 · 데스크탑 소식 없음 · 게임 서버) · 조용한 시간 하나(서울 · 그 동안은 목록에만).
- **기기**: 알림 화면 [알림 켜기] → 권한 → 구독(`/api/push/subscribe` — https + 알려진 푸시 서비스 호스트만: fcm.googleapis.com · android.googleapis.com · updates.push.services.mozilla.com · web.push.apple.com · *.push.apple.com · *.notify.windows.com · 포트 · 사용자 정보 없음) · 기기 이름(40자 · < > 지움) · 10대까지 · 기기별 [끄기] · [시험 알림].
- **홈 화면에 추가**: `manifest.webmanifest`(이름 "퀴즈도장 관리" · 아이콘 = 게임 공식 로고 icon-192/512 · 빌드가 client/public 에서 복사) · 서비스 워커 `sw.js` = **push · notificationclick 만**(fetch 처리기 없음 — 화면을 캐시하지 않는다 · 응답은 모두 no-store 그대로). 아이폰은 사파리 공유 → "홈 화면에 추가" 한 뒤 그 아이콘으로 열어야 알림이 된다.
- 표: `admin_alerts` · `admin_push_subs` · `admin_settings`(마이그레이션 0050 · 관리 DB 역할 권한은 admin-role.sql 끝 줄).

## 2-R148-참고. 참고한 것(R148 1부 0 · 2026-12-10 — 실제로 연 주소만 · 코드는 가져오지 않음 · 배치와 정보 차례만)
| 연 주소 | 본 날 | 가져온 생각 |
|---|---|---|
| https://github.com/tabler/tabler (★ 42.2k) · https://preview.tabler.io/ | 12-10 | 맨 위 숫자 줄 → 표 · 기록 피드는 카드가 아니라 "굵은 이름 + 한 일 + 시각" 한 줄씩 |
| https://docs.tabler.io/ui/components/tables | 12-10 | 좁은 화면에서 표 한 줄을 쌓은 덩어리로 · 칸마다 작은 이름(data-label) · 긴 글 칸은 … → 우리 Table 쌓기 |
| https://docs.tabler.io/ui/layout/navbars | 12-10 | 세로 메뉴는 좁으면 접힘(우리는 시안 B 대로 아래 탭) |
| https://github.com/satnaing/shadcn-admin (★ 17.2k) · https://ui.shadcn.com/docs/components/sidebar | 12-10 | 왼쪽 메뉴 폭 고정(16rem 안팎) — 데모 https://shadcn-admin.netlify.app/ 는 자바스크립트 화면이라 내용을 못 엶 |
| https://github.com/ColorlibHQ/AdminLTE (★ 45.7k) · https://adminlte.io/themes/v3/ | 12-10 | 요약 상자 넷(큰 숫자 하나 + 짧은 이름) → 요약 띠 · 메뉴 칸 옆 숫자 딱지 → 알림 수 · 할 일 줄에 나이 |
| https://github.com/ant-design/ant-design-pro (★ 39.0k) | 12-10 | README 의 Monitor · Workplace 묶음 이름만 — 데모 https://preview.pro.ant.design/ 는 자바스크립트 화면이라 못 엶 |
| https://github.com/louislam/uptime-kuma (★ 95.4k) · wiki Status-Page · src/components/HeartbeatBar.vue | 12-10 | 상태 = 색 + 칸(막대) · 폭에 맞춰 최근 것만 · 폰은 덧 글을 숨김 |
| https://grafana.com/docs/grafana/latest/dashboards/build-dashboards/best-practices/ | 12-10 | 큰 것 → 자세한 것 · 손볼 것만 앞에 · 색은 뜻을 정해 씀(초록 = 됨 · 빨강 = 잃는 일 · 주황 = 대기/한도) |
| https://www.nngroup.com/articles/dashboards-preattentive/ | 12-10 | 한눈에 · 색은 글자 · 모양을 거들 뿐(상태 = 점 + 글자) · 게이지보다 막대 |
- 폰 아래 탭은 연 쪽 어디에도 없었다(모두 메뉴 접기) — 아래 탭은 찬종이 고른 시안 B 꼴(엄지가 닿는 자리)이라 그대로.

## 3. API (모두 `Cache-Control: no-store` · 세션 없으면 401 · 바꾸는 요청은 세션 + Origin + `X-CSRF`)
| 길 | 읽기/쓰기 | 건드리는 표 · 명령 | 운영 기록 |
|---|---|---|---|
| GET `/api/auth/state` · POST `login` `setup` | 로그인 전 | admin_auth · admin_sessions | 로그인 · 실패 · 잠김 · 암호 정하기 |
| POST `/api/auth/logout` `logout-all` `password` | 쓰기 | admin_sessions · admin_auth | 로그아웃 · 모든 기기 · 암호 바꾸기 |
| GET `/api/dashboard` | 읽기 | auth_events · accounts · games · solo_runs · app_reports · 안쪽 API live | — |
| GET `/api/accounts` `?q&sort&tag&online&bots&days&page` · GET `/api/accounts/:id` | 읽기 | 한 번에 모아 묻기(ACCOUNT_AGG) · 안쪽 API live | — |
| POST `/api/accounts/grant/preview` → `/api/accounts/grant` | 쓰기 | point_grants INSERT(규칙 = adminRules.grantProblem · bot 거절) | 사람마다 "누구 +N · 까닭 · 전 → 후 · 메모" |
| POST `/api/accounts/:id/reset-password` | 쓰기 | accounts(password_hash · must_change_password) · sessions DELETE · 안쪽 API kick | 발급 · 세션 · 접속 수(★ 임시 비밀번호는 응답에만 · 기록 없음) |
| POST `/api/accounts/:id/friend` `tag` `suspend` `unsuspend` `kick` | 쓰기 | accounts 정한 열 · sessions · 안쪽 API kick | 전 → 후 · 메모 · 까닭 |
| GET `/api/reports` · POST `/api/reports/handle` | 읽기 / 쓰기 | app_reports(handled_at · note) · R177 채택 칸을 켜면(`adopt: true`) 제보마다 5P 지급 + adopted 두 칸 · 풀기는 준 포인트도 되돌림(`shared/src/reportAdopt.ts`) · ★ R182 그림왕 판정(`draw_judge`)은 채택해도 처리만(0P) | 건수 · 사람별 포인트 · 메모 |
| GET `/api/questions/summary` `search` `:id` | 읽기 | questions · categories · question_answers · game_questions · answer_events · solo_answers · video_questions | — |
| GET `/api/stats?days=7|30|90|custom&from&to&n` | 읽기 | 위 표들(통계 묻기 9개 함께) | — |
| GET `/api/audit` | 읽기 | admin_audit | — |
| GET/POST `/api/notice` · POST `/api/notice/off` | 쓰기 | site_notice · 안쪽 API notice | 글 · 분 |
| GET `/api/rooms` · POST `/api/rooms/:code/close` | 쓰기 | 안쪽 API close-room(games.end_reason admin_closed) | 방 · 사람 수 |
| GET `/api/bot/money` | 읽기 | R180 도담이 이번 달 쓴 돈 / 한도 · 게임 · 문제당 · 갈래별 · 막힌 까닭(알림 종류 '도담' — 막힐 때 한 번) | — |
| GET/POST `/api/drawsolo` | 쓰기 | R181 솔로 그림왕 설정 — game_settings 'drawsolo'(검사 = shared checkDrawSolo) · 최근 7일 판 · 그림 · 통과 · 한 장 값 · 안쪽 API drawsolo-settings | 앞 값 → 뒤 값 |
| GET/POST `/api/bot` | 쓰기 | R178 도담 설정(★ R183 라이어 게임의 여는 범위 · 값은 따로 · ★ R184 라이어의 도담 글 A · B · ★ R187 글 S 와 더 생각하기(liar.deep) · ★ R188 게임마다 말 모델(talkBy) · 아껴 부르기(lean) · 월 한도 기본 100달러) — game_settings 'bot'(검사 = shared checkBotSettings) · 안쪽 API bot-settings | 앞 값 → 뒤 값 |
| GET `/api/server` `health` · POST `/api/server/restart` `restart/cancel` | 쓰기 | sudo status · restartGame · site_notice · 자료 폴더 restart-plan | 그때 접속 · 방 · 혼자 |
| GET `/api/backups` · POST `/api/backups/now` | 쓰기 | sudo backups · backupNow · backupState | 시작 |
| GET `/api/logs/game|tunnel|admin?errors&q` | 읽기 | sudo journalctl(끝 200 · 가림) | — |
| GET `/api/desktop` · POST `/api/desktop/job` `wake` | 쓰기 | 자료 폴더 desktop-jobs · sudo wake | 일 이름 |

바꾸는 일의 공통 순서: 확인 창(화면) → 6시간 안 백업이 없으면 먼저 `quizdojang-backup-admin`(끝까지 기다림 · 실패하면 바꾸지 않음) → 실행 → 운영 기록(성공 · 실패 모두) → 결과 한 줄.

## 4. 로그인 · 세션 · 잠금
- **처음 한 번 / 암호를 잊었을 때** = 설정 주소(무작위 32바이트 · 30분 · sha256 만 저장 · 한 번 쓰면 죽음 · 쓰면 옛 암호 · 세션 전부 지움 · 잠금 풂). 만드는 법은 7절 끝.
- 암호 8자 이상(게임 비밀번호 4자와 별개 — 화면 한 줄) · argon2id(게임과 같은 라이브러리 · 같은 세기).
- 세션 쿠키 `__Host-qa`(Secure · HttpOnly · SameSite=Strict · Path=/ · 최대 14일) · 서버에는 토큰의 HMAC(ADMIN_SESSION_SECRET) 만 · 12시간 안 쓰면 · 14일이면 끝.
- 잠금(IP 와 상관없이 — 암호가 하나): 5번 틀리면 5분 · 그 뒤(성공 전) 틀릴 때마다 두 배 10 · 20 · 40 · 최대 60분 · 잠긴 동안 맞는 암호도 거절(423) · 틀리면 0.5초 늦춤.
- 머리: `Cache-Control: no-store` · `X-Robots-Tag: noindex, nofollow` · CSP `default-src 'self'; script-src 'self'; …; frame-ancestors 'none'` · `Referrer-Policy: no-referrer` · `X-Frame-Options: DENY` · robots.txt 전부 막음.

## 5. 운영 기록(admin_audit)
바꾸는 일은 하나도 빠짐없이(성공 · 실패): 시각 · 한 일 · 대상(`계정 12` · `방 ABCD` · `제보 3,4` …) · 요약(전 → 후 · 메모 — 토큰 · 암호 꼴은 가림) · IP · 기기 글. 관리 DB 역할은 INSERT · SELECT 만(UPDATE · DELETE 거절 — 끝 점검 보안 표).

## 6. 권한
| 무엇 | 값 |
|---|---|
| 리눅스 사용자 | `quizadmin`(시스템 · 암호 잠금 · 셸은 데스크탑 일꾼의 강제 명령용) |
| 환경 파일 | `/etc/quizdojang/admin.env`(root:quizadmin 640 · ADMIN_DATABASE_URL · ADMIN_INTERNAL_SECRET · ADMIN_SESSION_SECRET · ADMIN_HOSTS · ADMIN_PORT 4040 · ADMIN_HOST 127.0.0.1 · ADMIN_GAME_URL · ADMIN_DATA_DIR · ADMIN_DESKTOP_MAC) |
| 게임 서버 .env 에 더하는 것 | `ADMIN_INTERNAL_SECRET`(같은 값) · `ADMIN_HOSTNAME=admin.quizdojang.com` → 게임 서버 다시 켜야 안쪽 API 가 열림 |
| DB 역할 `quiz_admin`(`ops/server/admin-role.sql`) | 읽기 = 모든 표 · 쓰기 = point_grants INSERT · accounts(password_hash · must_change_password · updated_at · is_friend · stat_exclude* · suspended*) UPDATE · sessions DELETE · app_reports(handled_at · note · adopted_at · adopted_grant_id) UPDATE · 함수 report_adopt_revoke(채택 지급 줄만 지움) · admin_auth · admin_sessions · site_notice · admin_audit(INSERT · SELECT 만) · 연결 5 |
| sudo(`/etc/sudoers.d/quizdojang-admin` · 인자까지 고정 9줄 = `admin/src/commands.ts` 표 · 단위 시험이 둘을 견줌) | 도우미 `status-json` · `backups-json` · `wake-desktop` · `systemctl start --no-block quizdojang-backup-admin.service` · `systemctl is-active quizdojang-backup-admin.service` · `systemctl restart quizdojang` · `journalctl -u quizdojang|cloudflared|quizdojang-admin -n 200 --no-pager -o short-iso` |
| 안쪽 API(게임 서버 `/internal/admin/*`) | 루프백 + 터널 머리 없음(CF-Connecting-IP · X-Forwarded-For · Forwarded · CF-Ray · X-Real-IP · True-Client-IP) + `x-admin-internal` 비밀값(32자 이상 · 상수 시간) — 하나라도 틀리면 없는 길과 같은 404 |
| 데스크탑 일꾼 열쇠 | 서버 PC `~quizadmin/.ssh/authorized_keys` 한 줄 `command="/usr/bin/node /srv/quizdojang/current/admin/dist/agentRecv.js",restrict …` — 상태 넣기 · 할 일 받기 한 스크립트만 · 개인 열쇠는 데스크탑 밖으로 안 나감 · 지금 데스크탑의 실 서버 열쇠(quiz-desktop-to-server)는 쓰지 않는다 |

## 7. 설치(설계 창 · 순서대로) · 깐 뒤 확인 · 되돌리기 · 암호를 잊었을 때
설치:
1. 찬종: Cloudflare 에 `admin` 기록(터널 CNAME — 대시보드 또는 `cloudflared tunnel route dns <터널> admin.quizdojang.com`).
2. 배포 명령 바꿈: `ssh quizdojang 'sudo bash -s' < ops/server/07-deploy-install.sh`(관리 빌드 · 다시 켜기 포함본 — /tmp/04-release.sh 도 같이 올림).
3. 코드 올리기: `sudo quizdojang-deploy <커밋>` — 마이그레이션 0049 가 같이 적용된다(먼저 백업 — 배포 명령이 함).
4. `ssh quizdojang 'sudo DESKTOP_MAC=74:56:3c:ca:6c:7e bash -s' < ops/server/11-admin.sh` — 사용자 · 비밀값 · DB 역할 · 도우미 · 유닛 · sudoers · 관리 프로그램 켬 · 터널 규칙 · 열쇠 줄 · 설정 주소 명령을 화면에 찍는다.
5. 게임 서버 다시 켜기(접속자 0 일 때) — .env 에 안쪽 API 비밀값이 들어갔으므로.
6. 터널: `/etc/cloudflared/config.yml` ingress 의 `http_status:404` 위에 4 가 찍은 세 줄 → `systemctl restart cloudflared`(접속자 0 일 때).
7. 데스크탑 일꾼: 데스크탑에서 `ssh-keygen -t ed25519 -f %USERPROFILE%\.ssh\quiz_agent_ed25519 -N ""` → 공개 열쇠를 4 가 찍은 꼴로 서버 PC `~quizadmin/.ssh/authorized_keys` 에 → 데스크탑 `tmp\main-remote\agent.json` = `{"mode":"ssh","host":"quizdojang-lan","user":"quizadmin","key":"C:\\Users\\pcj\\.ssh\\quiz_agent_ed25519"}` → `powershell -File scripts\main-remote.ps1 -RegisterAgent`.
8. 설정 주소를 만들어 찬종에게(아래).

★ R148 1부 덧깔기(이미 깔린 287b2a45 위 · 설계 창 · 순서대로):
1. `sudo quizdojang-deploy <R148 1부 커밋>` — 마이그레이션 0050(admin_alerts · admin_push_subs · admin_settings)이 같이 들어간다 · 관리 빌드(화면 · sw.js · manifest · 아이콘 복사) 포함.
2. `ssh quizdojang 'sudo bash -s' < ops/server/11-admin.sh` — 덧깔기: 0050 표 권한(admin-role.sql 끝 줄) · VAPID 열쇠 새로(없을 때만) · sshd AllowUsers 에 quizadmin(이미 있으면 그대로 — 12-10 설계가 손으로 넣은 것) · 관리 프로그램 다시 켬. **비밀값 · 관리 암호 · 세션 · VAPID · 구독은 그대로**(있으면 두고 · 암호 · 세션 · 구독은 DB).
3. 게임 서버 · 터널은 다시 켤 것 없음(게임 쪽 코드 · env 안 바뀜).
4. 데스크탑: 일꾼 · 예약 작업은 그대로(QuizAgent 가 `scripts/desktop-agent.ps1` 를 부르므로 git 으로 받은 새 스크립트가 바로 돈다 — `-RegisterAgent` 다시 할 것 없음) · `tmp\main-remote\agent.json` 은 ssh 꼴 그대로. 일꾼이 보내는 글이 커졌다(보고 본문 · 바뀔 때만 · 6MB 한도) — 첫 1분 뒤 `/var/lib/quizdojang-admin/desktop-bodies.json` 이 생기는지.
5. 확인: 휴대폰으로 admin.quizdojang.com → 아래 탭 · 작업 화면 창 넷 · 문항 흐름 숫자 · 끝난 판 · 할 일 → 알림 → [알림 켜기] → [시험 알림] 이 폰에 뜨는가 · 운영 기록에 알림 켜기 · 시험.
되돌리기(R148 만): 앞 커밋으로 `quizdojang-deploy` — 0050 표는 남아도 무해(0050 머리말 되돌리기 SQL).

깐 뒤 확인(한 줄씩):
1. `curl -s -o /dev/null -w '%{http_code}' -H 'Host: admin.quizdojang.com' http://127.0.0.1:4040/robots.txt` → 200 · `… -H 'Host: quizdojang.com' …` → 404.
2. `curl -s -o /dev/null -w '%{http_code}' -H 'Host: admin.quizdojang.com' http://127.0.0.1:3000/` → 404(게임이 관리 주소를 안 받음).
3. `curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3000/internal/admin/live` → 404(비밀값 없음).
4. `sudo -u quizadmin sudo -n -l` → 9줄 그대로 · `sudo -u quizadmin sudo -n /usr/bin/systemctl restart cloudflared` → 거절.
5. `sudo -u quizadmin sudo -n /usr/local/bin/quizdojang-admin-helper status-json | python3 -m json.tool` → JSON.
6. 밖에서 https://admin.quizdojang.com → 로그인 화면 · 응답 머리 no-store · noindex(브라우저 개발자 도구).
7. 설정 주소로 암호 → 로그인 → 대시보드 여섯 카드에 숫자(지금 접속 · 서버 버전 · 백업) · 데스크탑 카드 "켜짐"(일꾼이 1분 안에 알림).
8. 공지 1분 켜기 → 게임 화면(휴대폰) 위에 토스트 → 끄기 → 사라짐.
9. 작업 → [Verify 띄우기] → 1분 안 "가져감 → 끝" → 데스크탑에 창 → [닫기].
10. 운영 기록에 위 일들이 다 있는가.

되돌리기: `ssh quizdojang 'sudo REMOVE=1 bash -s' < ops/server/11-admin.sh`(서비스 · sudoers · 도우미 지움 · DB 역할 로그인 막음) → 터널 줄 빼고 cloudflared 다시 켬 → (필요하면) 게임 .env 의 ADMIN_* 두 줄 지우고 게임 서버 다시 켬. 표(admin_* · site_notice · accounts 정지 칸)는 남겨도 게임에 영향 없음 — 지우려면 0049 머리말의 되돌리기 SQL.

**암호를 잊었을 때 · 처음 설정**(설계가 서버에서):
```
ssh quizdojang "sudo -u quizadmin bash -c 'set -a; . /etc/quizdojang/admin.env; set +a; node /srv/quizdojang/current/admin/dist/setupLink.js'"
```
→ `설정 주소(30분 · 한 번만): https://admin.quizdojang.com/setup#…` 를 찬종에게(메모장). 그 주소에서 새 암호를 두 번 넣으면 옛 암호 · 모든 세션이 죽는다. 설계 · MAIN 은 암호를 만들지 않는다(12-09).

## 8. 뺀 것 · 하지 않는 것
- **문제 평가(ops 9 · 11)**: 입력이 R099 에서 없어졌다 — dev DB `question_feedback` 334줄 · 마지막 2026-11-06 · 채택 0 → 옮기지 않았고 지난 기록 화면도 없다(필요하면 찬종이 말한다).
- 실 반영 단추 · 문항 고치기 / 숨기기 · 관리자 여러 명 / 권한 단계 · 이메일 · 알림 보내기 · 포인트 깎기 · 계정 지우기 · 닉네임 바꿔 주기 · 게임 설정 스위치 · 메모장 합치기 · 개발 PC 메뉴(ops 15~20 — ops.bat 에 남음) · 백업 내려받기 · 관리 프로그램 자신을 다시 켜는 단추.
- ops.bat: 웹으로 옮긴 메뉴(옛 4~14 · 21 · 22)와 죽은 메뉴(1~3 · 9 · 11)를 뺐다 — 남은 것 = 개발 PC 일 1~6. 실 서버 예비 길 = `node scripts/ops.mjs --fallback`(관리 페이지가 안 열릴 때 · 옛 ssh 스크립트 그대로).

## 9. 시험(끝 점검)
`node scripts/admin-check.mjs` — 시험 DB 사본(quizweb_test + 0049 + quiz_admin 역할 + 가짜 자료) · 게임 시험 서버 · 관리 프로그램(명령 = 가짜 층 — 이 PC 에는 systemd 가 없다) → 보안 표 · 숫자 맞춤 · 게임 쪽(정지 · 방 닫기 · 공지) · 관리 화면 사진(5크기 × 파스텔 · 밤 × 두 엔진) · 느리기(개발 DB 읽기만). 단위 시험 `admin/src/admin.test.ts`(sudoers = 명령 표 · 안쪽 API 문지기 · 가림 · 잠금 길이 · 규칙 · 일꾼 받는 쪽). 게임 화면의 공지 토스트 = `ui-check --r147=notice`.

### 9-1. 데스크탑 일꾼 시험 — 진짜 설정 · 진짜 창을 건드리지 않는 길(R148 · 12-10 15:47 세 창이 함께 꺼진 일 뒤)
- 진짜 설정 `tmp\main-remote\agent.json`(ssh) 은 **읽기만** — 시험이 덮어쓰지 않는다(15:45 에 시험이 덮어써서 1분마다 도는 진짜 QuizAgent 가 시험 설정으로 돌았다).
- 시험은 `powershell -File scripts\desktop-agent.ps1 -Once -Config tmp\r148\agent-t\agent.json` — 설정 `{"mode":"local","dataDir":"tmp\r148\agent-t\data","dry":true,"taskPrefix":"QuizProbe"}`. `-Config` 를 주면 일꾼이 쓰는 파일(agent-state · agent-results · agent.log · events.log · 보낸 표시 캐시)이 모두 그 폴더에 생긴다(창 상태 · 진짜 기록은 읽기만).
- 막아 둔 것(일꾼이 스스로 쉰다): `-Config` 인데 taskPrefix 가 `Quiz` 그대로 → 쉰다 · 진짜 설정에 시험 taskPrefix 가 들어 있음 → 쉰다.
- 닫기 시험: `main-remote.ps1 -Stop -Window <창> -Probe` 는 `state-Probe<창>.json` 만 본다(예전에는 -Probe 를 보지 않아 시험 일꾼의 close 가 진짜 창을 닫을 수 있었다).
- 시험 창 예약 작업 `QuizProbe<창>`(시험이 등록 · 끝나면 지움) — 진짜 `Quiz<창>` 으로 시험하지 않는다.
- ★ (R148 까지) 이 PC 의 작업 창은 **Windows Terminal 프로세스 하나**가 다 들고 있었다(`-w new` 여도 — 휴대용 WT 1.25 는 같은 폴더의 exe 로 연 창을 한 프로세스에 모은다 · "창마다 따로" 설정 없음). 그 프로세스가 끝나면 떠 있던 창이 모두 함께 꺼진다(12-10 15:47). 작업 창 · 시험에서 `WindowsTerminal` 을 이름으로 죽이지 않는다.
- ★★ **R149 A — 창마다 따로 된 터미널**: `main-remote.ps1` 이 창마다 `C:\Tools\WT-<창>`(시험 창 `WT-Probe<창>`) 사본의 exe 로 띄운다 → 창마다 다른 WindowsTerminal 프로세스(다른 폴더의 exe 는 다른 프로세스 — 시험 창 둘로 잼: 한쪽 터미널을 죽여도 다른 쪽 · 진짜 창 셋 · claude 수 그대로 · 표 ai-out/R149.txt A). 사본 = 바탕 `C:\Tools\WindowsTerminal` 통째(약 33MB · 바탕 exe 판이 바뀌면 그 사본에서 도는 터미널이 없을 때 다시 복사) · `settings\settings.json` 은 띄울 때마다 바탕 것으로 덮음. 사본을 못 만들면 바탕 exe(예전처럼). 상태 파일 `state-<창>.json` 에 터미널 pid · 시작 시각 · 경로(`wtPid` · `wtStarted` · `wtPath`) · `-Status` 줄에 "터미널 pid N(따로)" 또는 "(같은 터미널: … — 옛 방식)". 이미 떠 있던 창은 다음에 뜰 때부터 새 방식.
- ★★ **R149 A — 꺼진 까닭이 남는다**: 일꾼(1분)이 창마다 그 창의 powershell 이 든 터미널 pid · 시작 시각을 `agent-state.json` 에 적어 두고(`{"_at":…,"Main":{"alive":…,"wt":…,"wtStart":…}}` — R148 의 참/거짓 꼴도 읽음), 창이 꺼지면 events.log 같은 줄에 `창 꺼짐 · 까닭: 터미널 프로세스 끝남(pid N · 같이 든 창 …) · 끝난 때 HH:MM:SS~HH:MM:SS · 그 사이 새로 뜬 것 … · 오류 기록 …`(터미널이 살아 있으면 "터미널 그대로 — 창 안 프로그램만 끝남"). 새로 뜬 것 = 그 1분 사이에 시작해 아직 살아 있는 프로세스 이름(금방 끝난 것은 안 보인다) · 오류 기록 = Application 로그의 오류(1000 이면 앱 이름) — 시스템 설정(감사 정책)은 바꾸지 않았다. 관리 페이지 [작업] 기록 줄 = "창 꺼짐 — <까닭>"(180자) · 알림 글 = "… 창이 꺼졌어요 — 끝나지 않은 채로 · <까닭 앞부분>"(알림은 원래 120자 상한). ※ 창을 `-Stop` · 관리 페이지 [닫기]로 닫아도 그 창 하나만 든 터미널이 함께 끝나므로 "터미널 프로세스 끝남"으로 적힌다 — 닫기였는지는 같은 때의 "닫기 —" 기록 줄로 가른다.
- ★ R149 E-2: `-Config`(시험)로 불렸거나 시험 창(taskPrefix 가 Quiz 가 아님)이면 끄기 · 다시 시작은 설정의 `dry` 와 상관없이 **글자만**(결과 글 "(시험 · -Config 라 dry 강제) shutdown.exe …"). 시험 설정에 dry 를 빠뜨려도 진짜 shutdown.exe 가 돌지 않는다. -Config 시험에서는 상태의 창 넷도 시험 창(`state-Probe<창>.json`)을 본다(진짜 창 파일을 읽지 않음).
- ★ 보내기(R148 끝 · 12-10 23:06 잰 것): PowerShell 5 는 바깥 프로그램으로 파이프할 때 글 앞에 BOM 을 붙인다 → 실 서버 받는 쪽(287b2a45)이 "JSON 아님"(65)으로 거절했고, 예전 일꾼은 종료 코드를 안 봐서 조용히 지나갔다. 이제 일꾼은 보낼 글을 BOM 없는 파일로 써서 표준 입력으로 넘기고(Start-Process -RedirectStandardInput) 종료 코드를 본다(실패는 agent.log "보내기 실패"). 받는 쪽이 R148 앞(64KB 한도)이라 "너무 큼"이면 상태 · 결과만(R147 꼴) 다시 보낸다 — R148 을 실 서버에 깔면 본문까지 간다.

## R149 — 관리 화면 꼴 다듬기(기능 · API 그대로)
- **[서버] 게임 서버 칸**(B-1): 한 문단처럼 이어진 글 → 항목 ↔ 값 줄(`Row` — 응답 · 버전 · 지금(접속 · 방 · 혼자 하기) · 메모리 · 디스크 · 자동 재시작 · 서비스 한 줄(모두 active 면 "active · n개" · 아니면 안 켜진 것만 이름 · 상태 — 한 줄씩이면 휴대폰 첫 화면에서 [다시 켜기]가 밀렸다) · 다시 켜기 예약). 다시 켜기(언제 · [게임 서버 다시 켜기])는 옆 칸 "다시 켜기"(PC 두 열 · 휴대폰 아래).
- **[계정] 목록 휴대폰**(B-2): 쌓인 표(줄 카드)의 첫 줄 = 체크칸 · 닉네임 굵게 · 아이디 오른쪽 흐리게(긴 것은 … — 아이디가 먼저 줄어든다) · 아이디 · 닉네임 칸은 겹쳐 숨김. 펼친 표(PC)는 그대로(첫 칸은 체크칸만).
- **끝난 판 보고**(B-3): 위 [작업] 끝난 판 줄의 요약 칸.
- **알림 화면**(E-6): 큰 제목 `알림` 아래 칸 제목 = `안 읽음 n`(없으면 `모두 읽음`) — 같은 낱말을 두 번 쓰지 않는다.
- **넓은 화면**(E-5): 본문(`.qa-main > .qa-page` · 위 끝 1500px)을 남는 폭의 가운데에(왼쪽 세로 메뉴는 제자리) — 1920×1080 에서 좌우 여백이 같다. 정렬 게이트 A9 = 본문 좌우 여백 차 ≤ 1px(메뉴 · 스크롤 막대 뺀 폭 기준 · scripts/admin-check-r148.mjs ALIGN_JS).
- 검사 표: 새 API 보안 표 #23 = 안 읽은 시험 알림 250개를 보내 읽음 200 · 남음 50 을 실제로 잰다 · 푸시 표 #30 · #36 은 "기록만"(통과 수에서 뺌 — `34/34 통과 · 기록만 2`) · #33 합격 = 주소 + MAIN 줄 펼침 둘 다(E-3). 표 · 사진 폴더는 `ADMIN_CHECK_OUT` · `ADMIN_CHECK_SHOTS` 로 판마다 가를 수 있다 · 사진 칸마다 주요 부품 좌표를 `admin-shots-…-geo.json` 에(전 ↔ 후 견줌).

## R151 — 관리 휴대폰 [서버] "다시 켜기" 한 줄 + 창 · [작업] 영상 창(기능 · API 그대로)
- **[서버] 휴대폰**(A · R150 B-3 이 못 닿은 것): "다시 켜기" 칸(쪽 제목 · 언제 묶음 단추 두 줄 · 단추)을 게임 서버 칸 바로 아래 **한 줄 "게임 서버 다시 켜기 ›"**(R150 B-4 거르기 줄과 같은 줄 꼴 `.qa-r` · 제 상자 — 게임 서버 칸 안에 넣으면 › 때문에 값 세로선이 14.7px 어긋난다 · 정렬 A2)로. 오른쪽 값 = 지금 상태(예약이 걸렸으면 "공지 후 5분 · hh:mm" · 다시 켜지길 기다리는 중이면 그 글 · 없으면 비움). 누르면 아래 창(`Sheet` kind=restart): 예약 줄(있으면 · [예약 취소]) → 언제(지금 · 공지 후 5 · 10 · 30분) → [게임 서버 다시 켜기] → 그대로의 확인 물음(사람이 있으면 "다시 켜기"를 쳐야 눌림) · 결과 글도 창 안. 휴대폰에서는 게임 서버 칸의 "다시 켜기 예약" 줄을 창 안으로 옮겼다(값은 한 줄 오른쪽에). PC · 아이패드 가로는 그대로(좌표 전후 같음 — 90칸).
  - 잰 값(`admin-check --part=shots --only=server` · R151 표 칸 "R151 다시 켜기 줄"): 아이폰 SE 첫 화면(보이는 바닥 547)에 한 줄 495/539 — 전에는 단추 682/726(밖) · 세 상태(예약 없음 · 예약 걸림 · 서버 응답 없음) + 가장 긴 상태(서비스 셋 안 켜짐 · 예약 30분 · 가장 긴 버전 글) 모두 · 창 안 스크롤 0 · 전 180칸 걸림 16 → 0. 시험 화면 `server-plan*`(진짜 관리 서버가 읽는 restart-plan.json 을 시험 자료 폴더에) · `server-down*` · `server-long*`(가짜 `/api/server` 응답 — 서비스 워커를 막고 Playwright route).
- **[작업] 영상 창**(D): 위 작업 창 줄 참고 · 데스크탑 일꾼 `$ALL` 다섯(열기 · 닫기 · 이어 하기는 셋만 그대로) · 할 일 이름 열다섯(admin.test).

## R152 — 관리 [서버] 창 다듬기(R151 gpt 사진 검수 3 · 4 · 기능 · API 그대로)
- **"언제" 묶음 단추 2 × 2**(D-1): 폴드 접은(344)에서 넷이 3 + 1 로 감겼다(창 안 묶음 폭 312 < 한 줄 본래 폭 ≈ 318). 묶음 단추 부품 `Seg`(ui.tsx — Table 과 같은 길: 펼친 꼴에서 첫 · 끝 단추 윗변이 다르면 그때 상자 폭을 기억하고 칸 꼴 `.seg.grid2` · 상자가 그보다 넓어지면 다시 펴 봄 · 단추 수가 홀수면 바꾸지 않음) → 한 줄에 안 들어가는 폭에서만 같은 폭 칸 둘씩(넷이면 2 × 2 · 제 줄 전체 폭 · 단추 꼴 그대로 · 둥글기는 작은 둥글기 — 게임 화면 `.seg.bgm-pick` 과 같은 길). SE · S25 · 390 · 아이패드 · PC 는 한 줄 그대로. 검사: `admin-check` 모든 화면의 보이는 `.seg` 가 감겼으면 줄마다 단추 수가 같아야(3 + 1 = 걸림) · [서버] "언제" 묶음 = 한 줄 또는 2 × 2(같은 폭 ±1 · 줄 전체 폭 · "언제" 이름 옆에 붙지 않음 — 칸 꼴이 본래 폭으로 줄어 이름 옆으로 올라붙은 것을 사진으로 찾아 검사에 넣음).
- **서버 칸 값 잘림**(D-2): 실제로 올 수 있는 가장 긴 값으로 먼저 잼(시험 화면 `server-real*` — 버전 = git 8자 + 날짜 · 지금 = 접속 · 방 · 혼자 하기 세 자리 수 · 서비스 = 관리 페이지가 열려 있으면 관리 · 터널은 active 이므로 postgresql · quizdojang 둘이 가장 긴 상태 낱말 deactivating): 버전 · 지금은 어느 크기에서도 안 잘림 → **그대로**(R151 사진의 … 는 가짜 값 'a10a4255-hotfix-longest' · 12,345 에서만) · **서비스 줄은 모든 크기에서 잘림**(SE · 폴드 접은 · 390 · 아이패드 가로 · PC). 두 줄을 허락하면 휴대폰에서는 세 줄이 필요해 두 줄로도 잘리고 SE 첫 화면의 [다시 켜기] 줄을 14px 밀어냈다(517/561 > 547) → PC · 아이패드 가로 = 두 줄까지(`Row wrap` · `.qa-r.wrap2` — 넘치면 … · 이름 왼쪽 · 값 오른쪽 그대로) · 휴대폰 = "한 줄 + 창"(R150 B-4 꼴): 서비스 줄을 [다시 켜기] 줄과 같은 상자로(› 줄끼리 — 값 세로선 같음) · 값 = "active · 4개" 또는 "● n개 안 켜짐" · 누르면 창(`Sheet` kind=services)에 서비스마다 한 줄(이름 · 상태 낱말 — 점 + 글자). 게임 서버 칸은 한 줄 줄고 아래 상자가 한 줄 늘어 [다시 켜기] 줄은 SE 첫 화면(바닥 547) 안 그대로 — 495/539 → 497/541(상자 사이 경계선 2px) · 가장 긴 상태 · 실제 가장 긴 상태 모두 497/541. PC · 아이패드 가로 · 배율 125 · 150% 좌표 전후 같음 90/90.
- 검사 표 `tmp/r152/admin-before` · `admin-after`(R152 D 칸: 묶음 꼴 · 잘린 값 · 두 줄 값 · 서비스 창) · 시험 화면 `server-real` · `server-real-sheet` · `server-svc`(보통 — 서비스 넷 active 가짜 응답) · `server-real-svc`.

## R153 — 서비스 상태 낱말에 한국어 한 낱말(R152 gpt 사진 검수 4 · 기능 · API 그대로)
- 요약은 "2개 안 켜짐"(한국어)인데 서비스 줄 · 창 안은 systemd 낱말(deactivating 등)만이었다 → 영어 낱말 앞에 한국어 한 낱말: active = 켜짐 · inactive = 꺼짐 · failed = 실패 · activating = 켜는 중 · deactivating = 끄는 중 · 그 밖 = 영어 그대로. 꼴 "끄는 중 · deactivating"(Ops.tsx `SVC_KO` · `svcWord` 하나 — PC 서비스 줄 · "· 나머지 켜짐 · active" · 휴대폰 요약 "켜짐 · active · 4개" · 서비스 창 줄 모두 같은 글 · 점 색 그대로). 줄 폭이 늘어 R152 D-2 의 잘림 · 두 줄 판정을 다시 잼(`admin-check --part=shots --only=server` · 표 `tmp/r153/admin-before` · `admin-after`).
- 잰 값(전 → 후 · 두 엔진 · 15 크기): 서버 화면 300칸 걸림 0 → 0 · 서비스 두 줄 = PC · 아이패드 가로 server-real 셋(전과 같음 — "postgresql 끄는 중 · deactivating" / "quizdojang 끄는 중 · deactivating · 나머지 켜짐 · active" 두 줄 · 세 줄 0) · 휴대폰 서비스 창 4줄 · 창 안 스크롤 0 · 잘린 값 = server-long 의 가짜 값(버전 · 지금)만 — 전과 같음. 사진 `docs/design/r153/look/admin-{before,after}`.
