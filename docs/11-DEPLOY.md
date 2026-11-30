# 실행과 운영

> 이 프로젝트는 클라우드에 배포하지 않는다. **건우 PC를 서버로 쓰고 필요할 때만 켠다.**
> 구조와 이유는 [02-ARCHITECTURE.md](02-ARCHITECTURE.md) 참조.

---

## 1. 처음 한 번만

```bash
# 1) 의존성
npm install

# 2) 환경 변수
#    .env.example 을 .env 로 복사하고 값을 채운다.
#    ★ .env 는 절대 커밋하지 않는다. .gitignore로 차단되어 있다.
cp .env.example .env

# 3) cloudflared 설치 (외부 공개용)
winget install --id Cloudflare.cloudflared

# 4) DB 기동 + 스키마 + 시드
npm run db:up
npm run db:migrate
npm run db:seed
```

`.env` 최소 내용 (값은 직접 채운다)

```
DATABASE_URL=postgresql://quiz:<비밀번호>@localhost:5434/quizweb
PORT=3000
SESSION_SECRET=<충분히 긴 랜덤 문자열>
NODE_ENV=development
```

---

## 0. ★★ 실 서버는 서버 노트북 (2026-11-30 16:19 ~ · R130 · R131)

실 서버(https://quizdojang.com)는 **서버 노트북**(우분투 26.04 · PostgreSQL 18 · systemd `quizdojang` · `cloudflared`)이다. 설정 정본 = `docs/25-SERVER-OPS.md` 12절 · 찬종용 = `서버PC-운영.md`.
**아래 2절의 원터치(ops.bat 1~3 · play.mjs)는 작업 PC 에서 더 이상 실 서버를 켜지 않는다** — 켜려 하면 "실 서버는 서버 노트북에 있습니다 — 설계 창에 말씀하세요(docs/25)" 를 보이고 끝난다(R131 D-2 · `scripts/live-guard.mjs`). 노트북이 죽어 작업 PC 로 되돌릴 때만(서버PC-운영.md 5절) `node scripts/play.mjs --i-am-fallback`(또는 환경 `QUIZ_FALLBACK=1`). 개발 서버(3001 · 메뉴 15) · 검사용(PORT=3100 …)은 그대로.

**실 반영(예전 "3-1-1" = 메뉴 3 → 1 → [1] 을 대신한다)** — 하는 사람 = 설계 창:
```
ssh quizdojang 'sudo quizdojang-deploy <커밋·태그> [--force]'     # 되돌리기: ssh quizdojang 'sudo quizdojang-rollback'
```
`quizdojang-deploy`(설치 = `ops/server/07-deploy-install.sh` · 조립 = `04-release.sh`): 열린 방 · 진행 중 혼자 하기가 있으면 멈춤(`--force`) → 릴리스 폴더에 조립(`npm ci` · `npm run build` · **jsxDEV 가 있으면 멈춤** — R098 의 막는 확인) → **마이그레이션 확인**(`node --env-file=.env scripts/migrate.mjs --dry` · 확인이 실패하면 멈춤 — R131: migrate.mjs 는 .env 를 읽지 않는다) → 있으면 먼저 백업 뒤 적용 → **씨앗 싣기 `node scripts/live-seed.mjs`**(주제 세트 · 노래 · OX · 객관식 — 멱등 · 실패해도 올리기는 계속) → `current` 바꿔 끼우고 다시 켬 → `/healthz` 확인(실패면 앞 코드로 · 마이그레이션 뒤면 멈춤) → 밖 주소 확인 → `/srv/quizdojang/deploy.log` 한 줄.
**MAIN 이 보고에 적을 것**: 커밋 · 마이그레이션 유무(번호) · 새 env(이름 · 기본값 · 넣을 곳 = 노트북 `/srv/quizdojang/shared/.env` 또는 systemd `Environment=`) · 씨앗 변화(적재 파일 · 새 적재 스크립트) · 노트북에 다시 설치할 스크립트(`ops/server/*.sh` 를 고쳤으면).
**기록 보기**: 설계 창이 노트북에서 `cd /srv/quizdojang/current && node scripts/activity-report.mjs --days 1`(R131 C-3) · 서버 출력 = `journalctl -u quizdojang`(시각은 journald · 1GB · 180일).

## 2. 친구들과 플레이하기 ★ 매번 하는 절차 (★ 2026-11-30 까지의 작업 PC 방식 — 지금은 0절)

### ★ 원터치 (2026-10-24 — 찬종 "db 키고 빌드하고 외부 공개까지 원터치")

저장소 루트의 **`ops.bat` 하나**가 아래 절차를 대신한다(Windows · 더블클릭 · 찬종 "bat 하나로"). 번호를 고르고 아이디 · 포인트 · 메모만 적으면 명령을 대신 친다.

★★ **R078 (D-331 · D-332~334) — 플레이 서버는 플레이 트리에서 뜬다.** 플레이(3000 · quizweb · 터널)는 별도 git worktree **`C:\work\quiz-web-play`**(env `QUIZ_PLAY_DIR`)에서 **로컬 태그 `play/YYYYMMDD-HHmm`** 로 고정한 커밋으로 뜨고, 이 트리(개발)는 **3001 · quizweb_dev**(메뉴 15). 이 트리의 `npm run build` · 검사는 플레이 3000 에 닿지 않는다(R078 실측 — 빌드 앞뒤 3000 의 index.html 해시 · PID 같음).
**처음 한 번: 메뉴 18(플레이 트리 만들기 — 30초 안팎 · npm ci 포함) → 메뉴 1 → [1].** 그 뒤로는 메뉴 1 만. 메뉴 1 이 먼저 묻는다: **"어느 코드로 켤까요? [1] main 최신(origin/main 을 fetch · 기본) [2] 지금 플레이 트리 그대로 [3] 태그·커밋 직접 입력(되돌리기 — 최근 태그 5개를 보여 준다)"**. 서버가 이미 켜져 있으면 묻지 않고 건너뛴다(떠 있는 서버 밑의 파일을 바꾸지 않는다 — 새 코드는 3 → 1).

| 메뉴 | 하는 일 |
|---|---|
| 1 서버 켜기 | (R078) 코드 질문 → 플레이 트리 없으면 만들기 → 플레이 트리를 그 커밋으로 `checkout --detach` + 태그(그 커밋에 play/ 태그가 없을 때만 · push 안 함) → `.env` 복사(플레이 트리에 없을 때만 · 값 그대로) → `npm ci`(**package-lock 해시가 바뀌었을 때만** — 해시는 플레이 트리 `node_modules/.quizweb-lockhash`) → 그 뒤는 전과 같고 **전부 플레이 트리에서**: Docker Desktop 켜기(꺼져 있으면) → DB 올리고 healthy 대기 → 마이그레이션(**적용할 것이 있을 때만** · 플레이 트리의 migrations · R070 · ★ R100 — 적용할 것이 있으면 **먼저 늘 백업**, 실패하면 migrate 하지 않고 멈춤) → `npm run build` → 서버 새 창 `quiz-web-server`(`npm start` — 감시 없음) → **DB 확인 한 줄**("DB 응답 · 열린 판 n") → 터널 새 창 `quiz-web-tunnel`. 터널은 주소를 받으면 **바로 한 번 크게 · 클립보드**, 그 뒤 밖에서 `/healthz` 를 **최대 5분** 확인하다(2초 간격 · 줄은 10초마다 · DNS 는 1.1.1.1 에 직접 · OS 만 못 풀면 `ipconfig /flushdns` 한 번) **200 이 오는 순간** 기본 브라우저(보통 10초~3분 — R072 · D-316). 5분이 넘으면 브라우저는 열지 않고 "주소는 맞습니다 …" 안내. 서버가 이미 켜져 있으면 빌드·서버는 건너뛴다(하던 판을 안 끊기 위해 — "이미 켜져 있음(기동 HH:MM · 빌드 그대로/★ 빌드가 더 새것)" · 새 빌드를 쓰려면 3 뒤 1). 포트는 잡혀 있는데 `/healthz` 가 2초 안에 답하지 않으면(죽는 중 · 멈춤) 그 프로세스를 끄고 새로 띄운다. 서버 창이 60초 안에 안 뜨거나 도중에 죽으면 **서버 로그 꼬리 30줄**을 보여 주고 멈춘다. 모든 줄 앞에 시각 |
| 1 · 2 주제 세트 적재(R080) | ★ migrate · 빌드 뒤 `node scripts/topics-load.mjs --apply` 를 플레이 트리에서 한 번(이미 켜진 서버면 migrate 뒤) — 파일 status **verified 만** · 멱등 · 파일은 쓰지 않는다 · 끝 줄 "주제 세트 n(verified n) · 항목 m · 쉬게 함 k · ★ R088 fool f · diff d"(0034 뒤 — 바보형 단어 · 난이도 칸 수). 실패해도 서버는 뜬다(한 줄 경고 — 많이 말하기 · 겹치면 무효만 빠진다). 찬종은 따로 할 일 없음 |
| 1 · 2 객관식 보기 적재(R090 · 0035) | ★ 노래 · OX 적재 바로 뒤 `node scripts/choice-load.mjs --apply`(플레이 트리) — `data/minigame/choice/options.json` 의 verified 만 → `question_choices` · 멱등 · 파일이 없으면 0 · 끝 줄 "객관식 보기 n (건너뜀 m — 없는 문항 · 비활성 · 꼴 · verified 아님)". 실패해도 서버는 뜬다(객관식만 빠진다 — 지금은 숨김). 주제 세트 적재 끝 줄은 그대로(group · optIn 은 0035 뒤 같이 올라감) |
| 1 · 2 노래 · OX 적재(R084 · R085) | ★ 주제 세트 적재 바로 뒤 `node scripts/minigame-load.mjs --game song,ox --apply`(R085 — OX 도 같은 줄 · 끝 줄 "노래 n · OX m 적재")(플레이 트리) — `minigame_items` 재사용(game 'song' · 새 표 없음) · 파일 status **verified 만** · 멱등 · 파일은 쓰지 않는다 · 끝 줄 "노래 넣음 n · 쉬게 함 k · 활성 …". 실패해도 서버는 뜬다(한 줄 경고 — 노래 맞히기 · 이 노래 몇 년도? 만 빠진다). candidate 는 `--allow-candidate` 로 검사 DB(quizweb_test · dev)에만(실 quizweb 은 exit 2) |
| 2 | 1 과 같되 질문 없이 **[2] 플레이 트리 그대로** + 빌드 건너뜀(dist 가 없으면 빌드) |
| 3 끄기 | 터널 · 서버 끄기(DB 는 둔다) — ★ R070: **포트 3000 이 비고 cloudflared 가 사라질 때까지 기다린다**(0.5초 간격 · 최대 15초) · 끝 줄 "서버 · 터널 꺼짐 확인(포트 3000 비어 있음)". 15초 안에 안 비면 남은 PID 를 찍고 실패 |
| 4 상태 | Docker · DB · 서버 · 터널 + 서버 기동 시각 · 포트 PID · 터널 주소(로그에서) · (R078) **플레이 트리 HEAD · 태그 · 켠 시각 · 개발 트리 HEAD — "플레이보다 n 커밋 앞" · 개발 서버(3001) 켜짐/꺼짐** · **server.log · tunnel.log 마지막 15줄씩** |
| 5~13 | 계정 목록(잔액) · 포인트 주기 · 비밀번호 초기화 · 제보 보기/처리 표시 · 문제 평가 보고/채택 · DB 백업. DB 를 바꾸는 항목은 **보여 주기 → y → 자동 백업 → 실행** 순서가 고정이다(거부 규칙은 각 스크립트 그대로 — 봇 계정 · 범위 밖 포인트 등). ★ R100 — 자동 백업은 **같은 DB 덤프가 6시간 안이면 건너뜀**(`BACKUP_FRESH_HOURS` · 0 = 늘 뜸 · 한 줄 "최근 백업 있음(… 전 · 파일) — 건너뜀") · 12 는 늘 뜸 · 6 은 **아이디 여러 개**(쉼표 · 띄어쓰기 — 없는 아이디는 빼고 진행할지 묻고 · 포인트 · 메모 · 확인 · 백업 한 번 · 끝에 "n명 지급 · 실패 m") |
| 14 로그 열기 | `tmp/ops/server.log` · `tunnel.log` 를 메모장으로 |
| 15 개발 서버 켜기 | (R078) 이 트리 `npm run dev` 를 새 창 `quiz-web-dev` 로 — **3001 · quizweb_dev** · 로그 `tmp/ops/dev.log` · 응답까지 최대 90초 기다림 → **http://localhost:3001**. 화면은 이 트리의 마지막 `npm run build`(서버 코드는 저장하면 다시 빌드 · 재시작). 세션 쿠키가 `qw_session-dev` 라 같은 브라우저에서 3000 · 3001 에 각각 로그인해도 서로 안 풀린다 |
| 16 개발 서버 끄기 | 3001 포트 · `quiz-web-dev` 창을 닫는다(포트가 빌 때까지 최대 15초) |
| 17 개발 DB 새로 복사 | `npm run db:dev-init -- --refresh` — 지금 quizweb 를 통째로 quizweb_dev 에(20초 안팎 · quizweb 는 읽기만 · y 확인 · 개발 서버가 켜져 있으면 먼저 16) |
| 18 플레이 트리 | 없으면 만든다(origin/main 최신 · `.env` 복사 · `npm ci`) · 있으면 HEAD · 태그 · 커밋 시각 · "개발이 n 커밋 앞" · package-lock 해시 · node_modules · `.env` · 드라이브 여유 |
| 19 오래된 백업 정리 | (R074 의 15 를 R078 에서 옮김) DB 이름마다 최신 3개만 남김(R100 — 5 → 3) |
| 20 메모리 점검 · 정리 | (R100) 전체 · 남은 메모리 · 이름별 상위 10 · **우리 것으로 보이는 남은 프로세스**(검사용 chrome · 이 저장소의 bot · ui-check · vitest · tsx · vite — PID · MB · 시작 · 부모 살아 있나) → y → **고아 · 6시간 넘은 검사용 chrome 만** 끝내고 남은 임시 폴더(`%TEMP%\quizui-*` 등)를 지운다. 실 서버(play.json pid · 3000) · dev 서버(3001) · 그 창 · Docker · WSL · claude · codex · 일반 chrome 은 건드리지 않는다(`scripts/mem-check.mjs` · 분류 `scripts/proc-lib.mjs`) |

구현: `scripts/ops.mjs`(메뉴) · `scripts/play.mjs`(1 · 2 · 3 · 18) · `scripts/play-tree.mjs`(플레이 트리 순수 함수 · play.json) · `scripts/dev.mjs` + `scripts/dev-env.mjs`(개발 서버) · `scripts/ops-run.mjs`(창 + 파일 로그 · `--cwd=` 로 플레이 트리에서 돌림 · 로그는 늘 이 트리 `tmp/ops`) · `scripts/ops-lib.mjs`(공용). 서버 창은 `node --watch` 가 아니라 `npm start` 라서 **켜진 서버는 재시작되지 않는다**(재시작 = 판 끊김). 새 코드는 항상 3 → 1. 터널 스크립트는 `NO_OPEN=1` 이면 브라우저를 안 연다.

**플레이 트리 · 빌드 빗장 (R078 · D-332)** — 메뉴 1 이 켤 때 이 트리의 `tmp/ops/play.json` 에 `{ dir, head, tag, port, pid, startedAt, lockHash, here }` 를 쓴다. 검사 도구(smoke · ui-check-bundles)의 빌드 빗장(`liveServerUp`)은 3000 이 살아 있어도 **play.json 의 dir 이 이 트리가 아니고 PID 가 같으면** 빌드를 허용한다. play.json 이 없거나(옛 방식으로 켠 서버) · dir 이 이 트리(`--here`)거나 · PID 가 다르면 전처럼 거부("메뉴 3 → 18 → 1 로 옮기면 빌드가 자유롭다"). 플레이 트리는 **읽기 전용 취급**(고친 파일이 있으면 메뉴 1 이 checkout 을 거부한다).
**되돌리기**: 옛 코드 = 메뉴 1 → [3] → 옛 태그. 옛 방식(이 트리에서 3000) = 메뉴 3 → `node scripts/play.mjs --here` (play.json dir = 이 트리 → 빌드 빗장이 다시 선다) · 플레이 트리 지우기 = `git worktree remove C:\work\quiz-web-play`.

**로그 (R070 · D-312)** — 서버 · 터널 창의 출력은 창에도 보이고 파일에도 남는다: `tmp/ops/server.log` · `tunnel.log`(최신 — 켤 때마다 새로) + `tmp/ops/server-YYYYMMDD-HHmm.log` · `tunnel-…log`(기동마다 하나 · **14일 뒤 메뉴 1 이 지움**). 첫 줄 = 기동 시각 · 명령 · PORT · DB 이름 · git HEAD, 끝 줄 = `끝(code=…)`. 서버가 죽어도 창은 남는다(`cmd /k`) — 창의 마지막 줄 = 로그의 마지막 줄. 창은 제목이 아니라 명령줄로 찾아 닫는다(Windows Terminal 에서 제목으로 닫으면 다른 탭까지 닫힐 수 있다). 3000 이 아닌 포트(검사)는 창 제목 · 로그 이름에 포트가 붙는다(`server3100.log`) — 검사의 끄기가 실 서버를 건드리지 않는다.

★ **규칙 (R070)** — **GEN 이 DB 를 쓰는 중이어도 3 → 1 은 안전하다(읽기·쓰기는 서로 막지 않는다). 새 마이그레이션이 남아 있을 때만 GEN 커밋 사이에 한다 — migrate 가 10초 안에 스스로 멈추고 알려 준다.** (`scripts/migrate.mjs` 는 `lock_timeout 10s` · `statement_timeout 120s` · 잠금을 못 얻으면 적용된 것 없이 "GEN 이 단계를 커밋한 뒤 다시 1" + 잠근 쪽 세션 한 줄)

### 손으로 할 때

```bash
# 0) Docker Desktop이 켜져 있는지 확인

# 1) DB 기동 (이미 떠 있으면 건너뛴다)
npm run db:up

# 2) 클라이언트 빌드 (코드가 바뀌었을 때만)
npm run build

# 3) 터미널 A — 서버
npm run dev

# 4) 터미널 B — 터널
npm run dev:tunnel
```

터미널 B에 이렇게 나온다.

```
==============================================
  외부 접속 주소 (친구들에게 이 주소를 공유하세요)

      https://xxxx-yyyy-zzzz.trycloudflare.com

  로컬:   http://localhost:3000
  종료:   Ctrl+C  (터널만 닫힙니다. 서버와 게임은 그대로 살아 있습니다)
==============================================
```

5) **이 주소를 친구들에게 공유한다.**
6) 건우가 먼저 접속해 방을 만들고, 방 안의 "초대 링크 복사" 로 방 링크를 공유한다.

> **URL은 터널을 새로 띄울 때마다 바뀐다.** 이것은 정상이며 설계상 문제가 되지 않는다.
> 초대 링크를 방장 브라우저의 주소로 만들기 때문에, 방장은 항상 올바른 링크를 얻는다.
>
> ★ 반대로 **터널이 켜져 있는 동안에는 네트워크가 끊겼다 붙어도 URL이 유지된다.**
>   실측으로 확인했다(3-A-1). 그러니 잠깐 끊겼다고 터널을 다시 띄우지 않는 것이 좋다.

### 끝낼 때

```
터미널 B에서 Ctrl+C   (터널)
터미널 A에서 Ctrl+C   (서버)
npm run db:down       (DB. 켜 둬도 무방하다)
```

---

## 3. ★ 네트워크가 끊겼을 때

**가장 먼저 확인할 것: 서버 프로세스(터미널 A)가 살아 있는가.**
이 하나로 대응이 완전히 갈린다.

### 경우 A — 서버 프로세스가 살아 있다 (대부분의 경우)

Wi-Fi가 끊겼다 붙거나, 공유기를 재부팅한 경우다.

**메모리의 방과 게임은 그대로 살아 있다.** 활성 플레이어가 0명이 되면
게임이 자동으로 `PAUSED` 로 멈추고 타이머도 멈춘다. 문제가 소모되지 않는다.

#### A-1. 터널 프로세스(터미널 B)도 살아 있다 → ★ 주 경로. URL이 유지된다

**R005에서 실측으로 확인했다.** cloudflared 프로세스가 살아 있으면
네트워크가 100초 끊겼다 붙어도 **같은 URL이 유지된다.**
URL은 프로세스 시작 시 1회 발급되고, 끊긴 동안에는 엣지 연결만 재등록되기 때문이다.

따라서 할 일이 거의 없다.

1. 친구들의 브라우저가 알아서 재연결한다. **세션 쿠키도 그대로이므로 다시 로그인할 필요가 없다**
2. 전원이 돌아오면 **방장이 재개 를 누른다.** 끝

> ★ **단 재연결에 시간이 걸릴 수 있다.**
> cloudflared 의 재연결 백오프가 지수적으로 늘어난다 (8초 → 16초 → 32초 → 1분 4초).
> 단절이 길었다면 네트워크가 복구된 뒤에도 **최대 1분 이상** 더 기다려야 할 수 있다.
> 조급하게 터널을 재시작하면 오히려 URL이 바뀌어 A-2 경로가 된다.
> **1~2분은 기다려 보는 것이 낫다.**

#### A-2. 터널 프로세스가 죽었다 → 예외 경로. URL이 바뀐다

터미널 B가 종료되었거나 Ctrl+C를 눌렀다면 새 URL을 받아야 한다.

```bash
npm run dev:tunnel
```

1. 새로 출력된 주소를 친구들에게 다시 공유한다
2. 친구들이 새 주소로 접속한다 (**다른 도메인이므로 다시 로그인해야 한다**)
3. 각자 방으로 다시 들어온다
4. **전원이 돌아오면 방장이 재개 를 누른다**

> 게임은 멈춘 그 문제, 그 남은 시간부터 이어진다. 점수도 그대로다.
> **방장이 누르기 전에는 절대 자동으로 재개되지 않는다.**
> 한 명이 먼저 들어왔다고 게임이 돌아가면 나머지가 접속하는 동안 문제가 소모되기 때문이다.

#### A-3. 5분이 지나 버린 경우 (★ R032: Q-82 로 30분 → 5분. 이 절 제목이 옛 값이었다)

게임이 자동 종료된다(`abandoned`). 그때까지의 점수로 결과가 나온다.
진행 중이던 문제는 정답이 공개되지 않았으므로 **경험 기록으로 소모되지 않는다.**
로비로 돌아가 다시 시작하면 된다.

### 경우 B — 서버 프로세스가 죽었다

PC를 재부팅했거나, 터미널 A에서 Ctrl+C를 눌렀거나, 크래시한 경우다.

**메모리의 방과 게임이 사라졌다. 이어하기는 불가능하다.**

```bash
npm run dev          # 서버
npm run dev:tunnel   # 터널
```

서버가 부팅하면서 **자동으로 정리한다.**

- 진행 중이던 게임을 `server_restart` 로 종료
- 닫히지 않은 방을 전부 닫음 (★ 이게 없으면 방을 다시 만들 수 없다)

**이미 기록된 문제 경험은 삭제되지 않는다.** 그 문제들은 실제로 정답이 공개되어
사람들이 화면에서 본 것이므로 기록이 옳다.

새 링크를 공유하고 방을 새로 만들면 된다.

### 세 경우의 차이 정리

| | A-1 네트워크만 끊김 | A-2 터널 재시작 | B 프로세스 종료 |
|---|---|---|---|
| 터미널 A (서버) | 살아 있다 | 살아 있다 | 꺼졌다 |
| 터미널 B (터널) | 살아 있다 | 꺼졌다 | 꺼졌다 |
| **터널 URL** | **유지** | 바뀐다 | 바뀐다 |
| 친구들 재로그인 | **불필요** | 필요 | 필요 |
| 방·게임 | 유지 | 유지 | 소실 |
| 이어하기 | **가능** (방장이 재개) | 가능 (재입장 후 재개) | 불가 |
| 진행 중 문제 | 소모되지 않는다 | 소모되지 않는다 | 소모되지 않는다 |
| 이미 쌓인 경험 기록 | 유지 | 유지 | **유지** |

---
## 4. Cloudflare quick tunnel 조건 (확인일 2026-09-07)

| 항목 | 내용 |
|------|------|
| 계정 / 도메인 | **불필요** |
| 비용 | 무료 |
| **WebSocket** | **지원됨** (실측: `transport=websocket` 확인) |
| Server-Sent Events | 미지원 (우리는 쓰지 않는다) |
| 동시 처리 제한 | 진행 중 요청 200개. 초과 시 429. **10명 규모에서는 무관하다** |
| 세션 지속 시간 | 문서상 제한 없음 |
| URL | **실행할 때마다 바뀐다.** 프로세스 시작 시 1회 발급된다 |
| 공식 안내 | "테스트·개발 목적" 이며 SLA를 보장하지 않는다 |
| RTT (실측) | 133~257ms (엣지 위치에 따라 다름) |

> 공식 문서가 "테스트·개발용" 이라고 안내한다. 친구들끼리 가끔 쓰는 용도이므로 그 범위 안이라고 본다.
> 상시 서비스로 키우려면 다른 방식이 필요하다.

**URL 유지 여부 — ★ 확인 완료 (R005)**

- **cloudflared 프로세스가 살아 있으면 네트워크가 끊겼다 붙어도 URL이 유지된다.**
  방화벽으로 cloudflared 의 아웃바운드만 100초 차단한 뒤 복구해 실측했다.
  같은 URL 200, WebSocket 자동 재연결, 서버 bootedAt 동일.
  로그의 `Requesting new quick Tunnel` 은 1회(프로세스 시작 시)뿐이었고
  차단 중에는 엣지 연결 재등록만 일어났다.
- **cloudflared 를 재시작하면 URL이 바뀐다.** (별도 실측, R004)
- 재현 스크립트: `scripts/verify-tunnel-resilience.ps1` (관리자 권한 필요.
  ★ `.ps1` 은 UTF-8 BOM 으로 저장해야 한다. PowerShell 5.1 은 BOM 없는 파일을 ANSI 로 읽어
  한글이 깨지고 파서 에러가 난다)
- ★ 한계: 방화벽 차단은 Wi-Fi를 실제로 끄는 것과 완전히 같지 않다.
  인터페이스와 라우팅 테이블이 그대로다. 실제 상황에서도 유지될 가능성이 높다는 정도로 해석한다.

---

## 4-1. ★ 도메인 연결 — 한 번만 (R107 · D-364 · 고정 주소 https://quizdojang.com)

`.env` 에 **`TUNNEL_NAME` · `PUBLIC_HOSTNAME` 두 값이 다 있으면** 메뉴 1 이 임시 주소(trycloudflare) 대신 **이름 붙인 터널**로 켠다 — 주소가 늘 `https://<PUBLIC_HOSTNAME>` 으로 같다. 둘 중 하나라도 없으면 지금처럼 임시 주소다(되돌리기 = 두 줄을 지우고 메뉴 3 → 1).
명령 모양은 Cloudflare 문서(Create a locally-managed tunnel · Configuration file · 2026-11-19 확인)를 따른다. `cloudflared tunnel run` 에는 서버 주소를 주는 옵션이 문서에 없어서 **설정 파일**로 정한다.

1. **Cloudflare 계정 · 도메인** — 찬종이 2026-11-19 `quizdojang.com` 을 Cloudflare 에서 샀다(이미 Cloudflare 에 올라가 있음).
2. **로그인(브라우저가 열린다 → 도메인 고르기)** — 명령 창에서:
   ```bat
   cloudflared tunnel login
   ```
   인증서 `cert.pem` 이 `%USERPROFILE%\.cloudflared` 에 생긴다(Cloudflare 문서의 Windows 기본 폴더).
3. **터널 만들기** — 이름은 아무거나(아래는 `quizdojang`):
   ```bat
   cloudflared tunnel create quizdojang
   ```
   찍힌 **터널 ID**(긴 글자) 를 적어 둔다. 인증 파일 `<터널 ID>.json` 도 같은 폴더에 생긴다. ★ 이 두 파일은 저장소에 넣지 않는다(저장소 밖이라 안전 · `.gitignore` 에도 막아 둠).
4. **설정 파일** — 저장소의 본보기 `ops\cloudflared.example.yml` 을 `%USERPROFILE%\.cloudflared\config.yml` 로 복사하고 `<터널-ID>` · `<사용자>` 두 곳을 채운다. 끝의 `- service: http_status:404` 줄은 지우면 안 된다(Cloudflare 문서: 꼭 있어야 함). 메뉴 1 이 켤 때 이 파일의 hostname · 포트 3000 · 끝 줄을 점검하고, 틀리면 **임시 주소로 열고 고칠 줄을 알려 준다**.
5. **주소 잇기(DNS)**:
   ```bat
   cloudflared tunnel route dns quizdojang quizdojang.com
   ```
   (맨 도메인 — 앞에 play 같은 말 없이. Cloudflare 대시보드 DNS 에 `quizdojang.com` → 터널 항목이 생긴다 — 맨 도메인에 붙는지는 **확인 필요**: 오류가 나면 대시보드 DNS 화면을 그대로 보고 설계에 알린다.)
6. **`.env` 두 줄** — 개발 트리 `C:\work\quiz-web\.env` 에(값은 이름 그대로 적어도 된다 — 비밀값이 아니다):
   ```
   TUNNEL_NAME=quizdojang
   PUBLIC_HOSTNAME=quizdojang.com
   ```
   (설정 파일을 다른 곳에 두었으면 `TUNNEL_CONFIG=` 에 경로. 플레이 트리의 `.env` 는 고치지 않아도 된다 — 메뉴 1 이 이 트리의 `.env` 를 읽어 서버 · 터널 창에 넘긴다.)
7. **메뉴 3 → 1** — 메뉴 1 에 `주소: 고정 https://quizdojang.com` 줄이 나오고, 터널 창이 "외부 접속 주소(고정 — 늘 같은 주소)" 를 띄운 뒤 브라우저를 연다. 메뉴 4 에도 `주소: 고정 …` 한 줄.

고정 주소가 되면 달라지는 것:
- **다시 켜도 로그인이 유지된다** — 세션 쿠키는 주소에 붙는데 주소가 안 바뀐다(임시 주소 때는 켤 때마다 새 주소 = 새로 로그인).
- 초대 링크는 원래 방장 브라우저 주소로 만든다(R004) — 고정 주소면 링크도 고정. `PUBLIC_BASE_URL` 은 여전히 비워 둬도 된다.
- 임시 주소의 "진행 중 요청 200개 · 테스트·개발용" 제한(4장 표)이 없어진다.
- 터널을 다시 켜도 주소가 같으니 친구들에게 다시 알릴 필요가 없다(3장 A-2 의 "URL 이 바뀐다" 는 임시 주소 때만).

## 4-2. ★ Cloudflare 에서 켤 것 · 공격받을 때 (R107 — 찬종이 누르는 것 · 메뉴 이름은 2026-11-19 Cloudflare 문서에서 확인)

**처음 한 번 (무료 요금제)**

| 무엇 | 어디서 | 왜 |
|---|---|---|
| Always Use HTTPS | **SSL/TLS** → (Overview 에서 암호화 모드가 Off 가 아닌지 확인) → **Edge Certificates** → **Always Use HTTPS** 켬 | http 로 들어와도 https 로 돌린다 |
| 속도 제한 규칙 1개 | **Security rules** → **Create rule** → **Rate limiting rules** · 이름 `auth` · 필드 URI Path · 연산 starts with · 값 `/api/auth/` · 같은 특성 = IP · 비율 **10초에 20번** · 동작 Block · 기간 10초 → **Deploy** | 로그인 · 가입 폭주를 Cloudflare 에서 먼저 자른다(서버 한도는 docs/21 — 이중으로). 무료는 규칙 1개 · IP 기준 · 10초 창 · 10초 막기로 고정(문서 표) |
| 정적 파일 캐시 | 따로 누를 것 없음 — Cloudflare 는 js · css · 그림 · 글꼴 · 소리 확장자를 기본으로 캐시한다(html · json 은 안 함). 서버가 R107 부터 `/assets/` 에 1년 캐시 표시를 붙인다 | 사람이 몰려도 큰 파일은 Cloudflare 가 낸다 |
| Bot Fight Mode | **지금은 켜지 않는다(확인 필요)** — 위치: Security Settings → Bot traffic → Bot fight mode | 문서: "API 나 앱 트래픽을 챌린지할 수 있다" · 예외를 둘 수 없다 · CSP 와 부딪힐 수 있다 → 게임 소켓 · /api 가 막힐 위험. 켜 보려면 친구 한 명과 실제로 들어가 보고 판이 도는지 확인 |
| 터널 상태 | Cloudflare 대시보드의 터널(Networks → Tunnels 쪽) — **메뉴 이름 확인 필요** · PC 에서는 메뉴 4 | 터널이 붙어 있나(HEALTHY) |

**공격받을 때 (증상 → 볼 것 → 누를 것)**

| 증상 | 볼 것 | 누를 것 |
|---|---|---|
| 접속이 느리거나 안 열린다 · 메뉴 4 는 서버 켜짐 | 메뉴 4 의 server.log 꼬리 — `[sec]` 로 시작하는 줄(로그인 잠금 · 소켓 한도 · 이벤트 폭주로 끊음)이 많은가 | 많으면 공격 — Cloudflare 대시보드 도메인 개요의 **Quick Actions → Under Attack Mode** 켬(방문자는 5초 안팎 "브라우저 확인" 화면을 한 번 본다 · 자바스크립트 필요). 잠잠해지면 끈다 |
| 로그인 · 가입이 "잠시 뒤 다시" 로만 나온다 | server.log 의 `[sec] 로그인 IP 한도` · `가입 한도` | 한 IP 가 범인이면 Cloudflare **Security → IP Access rules** 로 그 IP 막기(메뉴 이름 확인 필요). 서버 한도는 기다리면 풀린다(서버를 다시 켜도 풀림) |
| 서버 자체가 멈춤(메뉴 4 `/healthz 무응답`) | 메뉴 20(메모리) · server.log 마지막 줄 | 메뉴 3 → 1(판은 끊긴다) · 되풀이되면 Under Attack Mode 를 켠 채로 켠다 |

## 4-3. DB 비밀번호 바꾸기 (R107 · 찬종 결정 — 급하지 않다)

옛 비밀번호는 공개 저장소의 `docker-compose.yml` 에 적혀 있었다. R107 부터 **DB 포트가 이 PC 안(127.0.0.1)에서만 열려** 바깥에서는 그 비밀번호로도 붙을 수 없다. 그래서 급하지 않다. 바꾸려면 아래 순서로 — 단, 검사 · GEN 스크립트 44개가 옛 값을 기본값으로 갖고 있어(`DATABASE_URL` 이 없을 때만 쓰는 값) 바꾼 뒤 그 스크립트들은 `.env` 의 `DATABASE_URL` 로 돌려야 한다 — **바꾸기 전에 설계에 알린다**.

1. 열린 판 0 · GEN · VERIFY 가 DB 를 쓰지 않을 때. 메뉴 12(백업).
2. 새 비밀번호를 정한다(영문 · 숫자만 — 주소에 넣기 쉽게).
3. `docker exec -it quiz-web-db psql -U quiz -d quizweb -c "ALTER USER quiz PASSWORD '<새 비밀번호>';"` — ★ `docker-compose.yml` 의 값은 **볼륨을 처음 만들 때만** 쓰여서, 이 명령 없이 `.env` 만 바꾸면 실제 비밀번호는 그대로다.
4. 개발 트리 `.env`: `POSTGRES_PASSWORD=<새 비밀번호>` 한 줄 · `DATABASE_URL` 의 `quiz:` 뒤 비밀번호도 같은 값으로. 플레이 트리 `.env` 의 `DATABASE_URL` 도 같은 값으로(메뉴 1 은 플레이 트리 `.env` 가 있으면 복사하지 않는다).
5. 메뉴 3 → 1 · 메뉴 15(개발 서버) — 두 DB 응답 확인.

## 4-4. ★ 베타 주소 붙이기 — beta.quizdojang.com (R109 · D-369 · 4-1 을 마친 뒤 한 번만)

1. 명령 창: `cloudflared tunnel route dns quizdojang beta.quizdojang.com`
2. `%USERPROFILE%\.cloudflared\config.yml` 을 본보기(`ops/cloudflared.example.yml`)처럼 — 주소 두 줄 · 줄마다 `originRequest: httpHostHeader: <그 주소>` · 끝에 `- service: http_status:404`.
3. 개발 트리 `.env` 에 `FRIEND_HOSTNAME=beta.quizdojang.com`.
4. 메뉴 3 → 1. 터널 창에 "베타 주소 줄 … 없다" 경고가 없으면 끝(경고가 있어도 공개 주소는 열린다 — 베타로만 못 들어온다).
5. 확인: 베타 주소 로그인 화면에 "베타 주소는 초대받은 계정만 들어올 수 있어요." · 공개 주소 방 설정에 [노래] 가 없다.
- 계정: 0039 때 있던 계정은 전부 베타에 들어간다. 새 친구 = 공개 주소에서 가입 → 메뉴 21 로 켠다. 뺄 사람 = 메뉴 21 → 끄기.
- **`.env` 에 `PUBLIC_HOSTNAME` 이 없으면** 자리를 가르지 않는다(지금처럼 전부 베타 자리 · 임시 주소 그대로).

## 4-4-1. ★ 공개 주소 열기 · 닫기 (R111 · D-371)

- **닫기(지금)**: `.env` 에 `PUBLIC_OPEN` 이 없거나 `0` → 공개 주소(quizdojang.com)는 "준비 중" 한 장만(가입 · 로그인 · 게임 · 그림 없음 · 검색 엔진 금지). 베타 주소는 그대로.
- **열기**: `.env` 에 `PUBLIC_OPEN=1` 한 줄 → 서버 다시 켜기(메뉴 1). 코드는 안 고친다.
- 준비 중 한 장 맨 아래 유튜브 링크 = `.env` `YOUTUBE_URL=https://…`(없으면 그 줄이 안 나온다). 한 줄 문구 = `shared/src/site.ts` `SITE_TEXT.closedLine`.
- `PUBLIC_HOSTNAME` 이 없으면(임시 주소) 이 값은 아무 일도 하지 않는다.

## 4-5. 서버 힙 크기 (R110 · 고를 때만)

- `.env` 에 `SERVER_HEAP_MB=1536` 처럼 적으면 메뉴 1(서버 시작)이 `--max-old-space-size=1536` 로 띄운다. **없으면 지금과 같다**(Node 기본값).
- 서버 창 첫머리에 `[pool] 문항 풀 한 벌 n개 · 약 m MB` · `[pool] 힙 상한 …MB` 두 줄이 나온다.
- 미니 PC(8GB)로 옮길 때 정하는 값 — R110 부하 표(`docs/10`)의 서버 메모리를 보고 그 두 배 안팎.

## 5. DB 백업 ★

**로컬 DB에 모든 데이터가 있으므로 이것이 유일한 안전장치다.**
특히 `question_experiences`(문제 경험 기록)는 한 번 잃으면 복구할 방법이 없다.

```bash
npm run db:backup                                    # backups/quizweb-YYYYMMDD-HHmmss.dump
npm run db:backup -- --out D:/백업/quiz.dump         # 위치 지정
npm run db:restore -- backups/quizweb-20260907-120000.dump
```

**언제 하는가**

- 플레이 세션이 끝난 뒤 (경험 기록이 늘어난 시점)
- `npm run db:reset` 을 돌리기 **전에 반드시**
- 스키마 마이그레이션을 적용하기 전
- Docker 볼륨을 건드리기 전

**권장**: 백업 파일을 가끔 다른 드라이브나 클라우드 드라이브에 복사해 둔다.
`backups/` 는 git에 넣지 않는다(개인 데이터가 들어 있다).

---

## 5-1. 비밀번호 재설정 (운영자 전용)

비밀번호 복구 기능을 만들지 않았다(Q-04). 잊은 사람은 **서버를 켜 주는 사람에게 요청**해야 한다.
★★ R131 B-2 — `npm run reset-password -- <아이디>` 의 임시 비밀번호는 **0000 이 아니라 초기화마다 무작위 6자**(창에 한 번만 보인다 · 저장소가 공개라 0000 은 누구나 알았다) · "바꿔야 함" 표시 그대로 · 새 비밀번호로 임시 비밀번호(와 0000)는 못 쓴다. 실 서버(노트북)에서는 설계 창이 `cd /srv/quizdojang/current && sudo -u quiz node --env-file=.env scripts/reset-password.mjs <아이디>`.

```bash
npm run reset-password -- <아이디>                               임시 비밀번호(무작위 · 한 번 보임) + 로그인 뒤 새 비밀번호를 정하게
npm run reset-password -- --list                                계정 목록
npm run reset-password -- --login-id chulsoo --password 1234    직접 지정
npm run reset-password -- --login-id chulsoo --generate         안전한 값 생성
```

- `--generate` 로 만든 비밀번호는 **이 터미널에 한 번만 출력된다.** 전달한 뒤 본인이 바꾸도록 안내한다
- ★ 재설정하면 **그 계정의 기존 세션을 전부 무효화한다.** 남의 손에 넘어간 세션이 살아남지 않게 한다
- 계정 목록 출력에 비밀번호 해시는 포함되지 않는다

---

## 6. 문제가 생겼을 때

| 증상 | 확인 |
|------|------|
| 서버가 `DATABASE_URL 환경 변수가 없습니다` 로 죽는다 | `.env` 가 있는지, `DATABASE_URL` 값이 채워졌는지 |
| 서버가 `정리 절차 실패` 로 죽는다 | `npm run db:up` 으로 DB 컨테이너 기동 확인 |
| 포트 3000이 이미 사용 중 | 이전 서버 프로세스가 남아 있다. 메뉴 3(포트가 빌 때까지 기다림) 뒤 1. 메뉴 1 도 무응답 잔재는 스스로 끈다(R070) |
| 메뉴 1 이 migrate 에서 멈춤 | GEN 작업 중(표를 쓰는 트랜잭션) · 새 마이그레이션이 있을 때만 생긴다 → 10초 안에 "잠금을 못 얻었다" 로 끝난다 · GEN 의 커밋 사이에 다시 1 (R070) |
| 터널 주소는 떴는데 안 열림 | 스크립트가 5분 동안 뒤에서 확인하다 열리면 브라우저를 연다(R072) — 기다린다. 5분 뒤 "★ 주소는 맞습니다 … 마지막 응답 …" 줄이 나오면: 서버 로컬 `/healthz` 가 실패면 서버 쪽, ok 면 DNS 가 늦게 퍼지는 중(잠시 뒤 주소를 직접 · 안 되면 3 → 1). 처음엔 `DNS 아직(ENOTFOUND)` 가 정상 — 11-05 아침은 몇 분 걸렸다 (R070 · R072) |
| 서버 창이 바로 닫힘 · 메뉴 1 이 "서버 … 준비되지 않았습니다" | `tmp/ops/server.log` 마지막 줄(메뉴 1 이 꼬리 30줄을 보여 준다 · 메뉴 4 · 14) (R070) |
| `cloudflared 를 찾을 수 없습니다` | `winget install --id Cloudflare.cloudflared` |
| 친구가 접속이 안 된다 | 터널 URL이 최신인지, 터미널 B가 살아 있는지 |
| 친구가 로그인 상태가 풀렸다 | 터널 URL이 바뀌면 도메인이 달라져 쿠키가 새로 생긴다. 정상이다 |
| 방을 만들 수 없다 (제약 오류) | 서버를 재시작하면 부팅 정리 절차가 해소한다 |
| 클라이언트 화면이 안 뜬다 | `npm run build` 를 했는지. 개발 중이면 `npm run dev:client` 를 함께 띄운다 |

**서버 상태 확인**

```bash
curl http://localhost:3000/healthz
```

```json
{ "ok": true, "phase": "phase5", "serverTime": ..., "bootedAt": ..., "pid": ..., "uptimeMs": ..., "dbActiveMs": ..., "rooms": 0 }
```

- `bootedAt` 이 바뀌지 않았다면 서버 프로세스가 살아 있다는 뜻이다 (3장 경우 A/B 판별)
- `dbActiveMs` 는 DB를 깨워 둔 누적 시간이다. 클라우드로 옮길 때 사용량 지표가 된다.
  **아무도 안 쓰는데 이 값이 계속 증가하면** 어딘가에서 DB를 주기적으로 건드리고 있다는 신호다
  ([02-ARCHITECTURE.md](02-ARCHITECTURE.md) 3장 규칙 위반)

---

## 7. 나중에 클라우드로 옮길 때

이용자가 늘어 상시 가동이 필요해지면 그때 옮긴다.
[02-ARCHITECTURE.md](02-ARCHITECTURE.md) 3장의 "플랫폼 중립 규칙" 을 지켰다면
애플리케이션 코드를 고칠 필요가 없다.

옮길 때 확인할 것

1. 환경 변수만 바꿔서 뜨는지
2. **커넥션 풀 설정이 서버리스 DB의 유휴 정지를 방해하지 않는지**
   (`/healthz` 의 `dbActiveMs` 로 확인)
3. WebSocket이 통과하는지
4. 단일 인스턴스인지 (인스턴스를 늘리면 정답 판정의 원자성이 깨진다)

---

## ★ 문제 데이터 검수와 적재 (Track D)

> 파이프라인의 설계와 근거는 [pipeline/README.md](../pipeline/README.md),
> 실측 결과는 [07-DECISIONS.md](07-DECISIONS.md) D-033 ~ D-042 에 있다.

★★ **R011부터 주 경로는 직접 생성이다.** 아래 "생성 문제" 절차를 본다.

★★ **R012부터 Actions 정기 실행을 쓰지 않는다** (Q-71).
로컬에서 `npm run pipeline:bulk` 로 만든다. ★ 중단하고 재개할 수 있다.

---

### ★★ 생성 문제 절차 (R012 기준. 전부 로컬이다)

```
  건우 PC (로컬) — 틈날 때 돌린다
  ──────────────────────────────
  0. 현황 확인   npm run pipeline:bulk -- --status
  1. 생성        npm run pipeline:bulk -- --target 500
                 ★ 중단되면 다시 실행하면 이어서 채운다
  2. 역검증·규칙 검사·중복 판정이 1에 포함되어 있다
  3. 중복 판정   node scripts/pipeline-dedupe.mjs
  4. 출제 시트   node scripts/pipeline-samples.mjs
  5. 검수        npm run pipeline:review
  6. 적재        npm run pipeline:load
  7. 사후 정리   node scripts/pipeline-dedupe-db.mjs --judge
```

**★ 대량 생성 (주 경로)**

```bash
# ★ 먼저 현황을 본다. 소분류별로 얼마나 찼는지 보여준다
npm run pipeline:bulk -- --status

# 무엇을 요청할지만 본다 (API 를 부르지 않는다)
npm run pipeline:bulk -- --target 500 --plan

# 500건 목표로 생성한다
npm run pipeline:bulk -- --target 500

# 소분류당 목표 건수로 지정할 수도 있다
npm run pipeline:bulk -- --per-sub 3
```

★ **중단·재개가 어떻게 되는가**
진행 상태를 별도 카운터로 두지 않는다. `processed/` 의 모든 배치를 훑어
소분류별 누적 건수를 센다. ★ 그래서 다시 실행하면 **덜 채워진 소분류부터** 이어서 채운다.
★ Claude Code 가 만든 것도 같은 디렉터리에 있으므로 함께 세어진다.

★ 429 를 받으면 **15분 기다렸다가 1회만** 재개한다(Q-62). 또 429 면 그날 중단이다.
★ R012 실측: 그 규칙이 실제로 그대로 동작했다.

**카테고리 트리를 순회하는 방식 (참고)**

```bash
npm run pipeline:generate -- --plan        # 요청 계획만
npm run pipeline:generate                  # 전체 중분류 × 2건
npm run pipeline:generate -- --only symbols,drinks --per 2
npm run pipeline:generate -- --offset 2    # ★ 두 번째 순회는 반드시 --offset
```

★ 자체 건수 상한은 `PIPELINE_DAILY_ITEMS`(기본 200)로 조정한다.
★ 429 를 받으면 **15분 기다렸다가 1회만** 재개한다(Q-62 확정). 또 429 면 그날 중단이다.
그 사이 진행 상황은 `data/pipeline/state/daily.json` 의 `segments` 에 구간별로 남는다.

**5. 출제 시트 읽기**

```bash
node scripts/pipeline-samples.mjs
# → data/pipeline/samples/R011-samples.txt
```

★ 카테고리 순서대로 묶여 있다. 카테고리 단위로 판단하기 위한 것이다.
시트에는 통과분, **탈락분(사유 포함)**, 중복 판정 결과, 통계가 모두 들어 있다.

★ **탈락분을 버리지 않는 이유**: 판정 품질을 평가하는 근거다.
R010에서 역검증 판정이 정상 문제 6건을 전부 오탈락시킨 것을 이 방법으로 찾았다.

**★★ 생성 문제에서 특별히 볼 것 (R012 갱신)**

| # | 항목 | 왜 |
|---|------|-----|
| 1 | ★★ **질문 문장의 사실이 맞는가** | ★ **역검증이 이것을 잡지 못한다.** 정답만 확인하기 때문이다. R012 실측: "라틴어 '수소(Hydrargyrum)'" — Hydrargyrum 은 '물 같은 은' 이다. 역검증은 Hg 를 맞히고 통과시켰다 (Q-73) |
| 2 | ★★ **정답이 유일한가** | ★ 역검증도 놓친다. R012 실측: "가로와 세로 직선으로 무제한 이동하는 기물은?" → 룩. **퀸도 그렇다** ("~만" 이 빠졌다) |
| 3 | ★ **알 가치가 있는가** | 답을 듣고 "알아서 좋았다" 고 느낄 문제인가. ★ 난이도가 높은 것은 문제가 아니다 — 해설이 나오므로 배우는 시간이 된다 (D-044) |
| 4 | ★ **표기 변형이 충분한가** | ★ 이 게임은 정확 문자열 일치로만 판정한다. R012 실측: "설형문자" 에 "쐐기문자" 가 없어 오탈락했다 |
| 5 | 접근성이 2 이하인가 | 2는 전체의 5% 이내로만 통과시킨다 (Q-69) |

★ 선별 기준(Q-69)은 `pipeline/src/select.ts` 에 있고 환경변수로 조정한다.
```bash
PIPELINE_MIN_ACCESS=3        # 접근성 하한
PIPELINE_TOLERATE_RATIO=0.05 # 접근성 2 등급의 총량 상한
PIPELINE_MIN_WORTH=3         # ★ 알 가치 하한 (건우가 정할 값)
PIPELINE_MIN_DIFFICULTY=0    # ★ 0 이면 난이도로 걸러내지 않는다. 바꾸지 않기를 권한다
```

---


### 왜 사람이 승인해야 하는가

★ **자동으로 서비스 DB 에 넣지 않는다.**
이상한 문제 하나가 실전에 나오면 그 판이 망가진다.
이 게임은 정확 문자열 일치로만 판정하므로(guide 16절), 정답을 아는 사람이
계속 오답 처리되는 문제가 섞이면 게임 자체가 재미없어진다.

### 검수 (사람)

```bash
# 검수 시트를 읽는다
npm run pipeline:review
```

★ **확인할 것 네 가지**

| # | 항목 | 왜 |
|---|------|-----|
| 1 | 한국인이 답할 수 있는 문제인가 | 모델의 krAccessible 판정이 틀릴 수 있다 |
| 2 | ★ 표기 변형이 충분한가 | **가장 중요하다.** 내가 칠 것 같은 표기가 빠져 있으면 억울하게 진다 |
| 3 | 질문에 정답이 드러나 있지 않은가 | 규칙 검사가 잡지만 번역 뉘앙스는 사람만 안다 |
| 4 | 정답이 유일한가 | 역검증이 잡지만 완벽하지 않다 |

★ **메모가 붙은 항목은 반드시 본다.**
`역검증이 정답을 맞혔으나 집합 밖 대안을 제시했다: …` 가 붙어 있으면,
그 대안이 **추가할 표기 변형**인지 **다른 대상**인지 사람이 판단해야 한다.
- 추가할 표기의 예: `드럼` → `드럼 세트`, `드럼킷` (같은 대상)
- 추가하지 않는 예: `뇌` → `대뇌` (뇌의 일부다), `영국` → `잉글랜드` (영국의 일부다)

```bash
# 전부 승인
npm run pipeline:review -- --approve all

# 일부만 승인
npm run pipeline:review -- --approve <id>,<id>

# 반려 (사유를 남긴다)
npm run pipeline:review -- --reject <id> --note "니치 게임 세부 설정"

# 내용을 고치고 싶으면 processed/ 의 JSON 을 직접 편집한다
#   questionKo / displayAnswer / answers 를 손으로 고쳐도 된다
#   ★ git diff 에 남으므로 무엇을 고쳤는지 볼 수 있다

# approved/ rejected/ 로 나눠 저장
npm run pipeline:review -- --collect
```

★ `rejected/` 는 버리지 않는다. 필터 품질 평가와 프롬프트 개선의 근거다.

### 적재

★ **생성 문제를 처음 적재하기 전에 마이그레이션을 적용해야 한다.**

```bash
npm run db:migrate
#   0002_gemini_gen_source.sql   ★ source_id 'gemini-gen' 등록 (없으면 FK 오류)
#   0003_categories_tree.sql     ★ 카테고리 계층 (없으면 소분류를 찾지 못한다)
```

★ **카테고리 트리를 고쳤다면 마이그레이션을 다시 만들어야 한다.**
```bash
node scripts/gen-migration-0003.mjs > migrations/0004_categories_tree.sql
```
★ SQL 을 손으로 고치지 않는다. 정본은 `pipeline/src/categories.ts` 다.

★ 적재 스크립트가 먼저 확인하고 알려 준다 —
`★ sources 테이블에 없는 소스: gemini-gen`.

```bash
# 무엇이 들어갈지 먼저 본다
npm run pipeline:load -- --dry-run

# 적재
npm run pipeline:load
```

★ 두 번 돌려도 안전하다. `(source_id, source_ref)` 로 중복을 세 겹으로 막는다.
★ 적재하면 곧바로 출제 대상이 된다(`status='approved'`, `is_active=true`).
승인 대기 상태로 넣고 싶으면 `--pending` 을 준다.
★ G058(2026-11-10) — 이모지 문항 729 를 `pipeline-load --round g057`(활성)로 **quizweb 과 quizweb_dev 둘 다**(dev 는 `DATABASE_URL` 을 scripts/dev-env.mjs 의 dev 값으로) · 뒤에 `scripts/g058-apply-worth.mjs --apply`(worth 2). 분야 빼기 = `update questions set is_active=false, inactive_reason='…' where source_ref ~ '#g057-<조각>-' and is_active`.

### 문제를 빼야 할 때

```sql
-- ★ status 를 rejected 로 되돌리지 않는다. 검수 이력이 오염된다.
--   is_active 만 내린다. 두 값은 다른 축이다 (migrations/0001_init.sql 주석).
UPDATE questions SET is_active = false WHERE id = <문제 id>;
```

### ★ 적재된 문제들 사이의 중복 정리 (R012 신설)

```bash
# 후보만 본다 (API 를 부르지 않는다)
node scripts/pipeline-dedupe-db.mjs

# LLM 판정까지 한다 (DB 는 바꾸지 않는다)
node scripts/pipeline-dedupe-db.mjs --judge

# ★ is_active 를 내린다
node scripts/pipeline-dedupe-db.mjs --judge --apply
```

★ **왜 필요한가** — 적재 전 파일 단계 검사로는 다음을 잡을 수 없다.
- 다른 날 만든 배치 사이의 중복
- ★ 시드 문제(53건)와 생성 문제 사이의 중복

★ R012 첫 실행에서 실제로 하나 찾았다 —
`#7 (manual)` "그리스 신화에서 제우스의 아내는?" 과 정답(헤라)이 같은 문항이 하나 더 있었다.

★ 지우지 않는다. `is_active` 만 내리고 `review_queue.reviewer_note` 에 이유를 남긴다.
★ `--apply` 를 주지 않으면 DB 를 전혀 바꾸지 않는다.

### 예산 상태 확인

```bash
cat data/pipeline/state/daily.json
```

★ `rateLimited: true` 면 그날은 가공이 시작되지 않는다 (Q-54).
짧은 창의 한도였다고 판단되면 `npm run pipeline:reset-limit` 로 사람이 해제한다.
★ 자동으로 해제되지 않는다. 판단이 필요한 일이다.

★ **읽는 방법** (R011에서 항목이 늘었다)

| 필드 | 의미 |
|------|------|
| `items` / `tokens` / `calls` | 오늘 누적. ★ LLM 에 실제로 도달한 건수만 센다 |
| `rateLimitHits` | 429 를 받은 횟수 (재개 후 다시 받은 것도 센다) |
| `resumes` | ★ 15분 대기 후 재개한 이력. 하루 1회까지다 (Q-62) |
| `segments` | ★ 429 사이 구간별 건수·토큰·호출. **한도 측정의 원천 데이터다** |
| `wastedRequests` | ★ 상위 모델 503 으로 낭비된 요청. 모델별 |

★ R011 실측에서 `wastedRequests` 의 3.8-flash 가 10회였다 —
생성 호출 11번 중 10번이 503 이었다. 실질적으로 못 쓰는 모델이라는 뜻이다.
그래도 체인 첫 자리에 두는 이유는 D-033 에 있다(쓸 수 있게 되면 자동으로 쓴다).
