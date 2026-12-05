# 상식 퀴즈 웹게임

친구들끼리 방을 만들고 초대 링크를 공유해 함께 즐기는 **실시간 웹 상식 퀴즈 게임**.

- 최대 10명, 실시간 멀티플레이. PC와 모바일이 같은 방에서 함께 플레이
- **별도의 답안 입력창이 없다. 채팅창에 입력하는 모든 메시지가 답안 제출이다**
- 정답을 가장 먼저 제출한 사람이 1점 (서버 기준 선착순)
- 이미 풀어본 문제는 채팅은 되지만 정답 판정에서 제외된다

**현재 상태: Phase 0 완료.** 게임 로직은 아직 없다.

---

## 처음 온 사람에게

읽는 순서는 이렇다.

1. [docs/00-OVERVIEW.md](docs/00-OVERVIEW.md) — 무엇을 만드는가, 어디까지 왔는가
2. **[docs/01-GAME-RULES.md](docs/01-GAME-RULES.md) — 게임 규칙 정본. 가장 중요하다**
3. [docs/05-STATUS.md](docs/05-STATUS.md) — 기능별 구현 상태
4. [docs/06-WORKLOG.md](docs/06-WORKLOG.md) — 최근 작업 (최신이 위)
5. [docs/02-ARCHITECTURE.md](docs/02-ARCHITECTURE.md) — 구조와 실행 방법
6. [docs/24-GONGBANG.md](docs/24-GONGBANG.md) — 공방 개편 설계(방 목록 · 잠금 · 방 종류 · 솔로 "승급 심사" · 띠) — **채택 대기**(R113 · D-373)

### 문서의 위상

| 위치 | 성격 |
|------|------|
| **`docs/`** | **현재 유효한 규칙과 상태의 정본.** 충돌하면 항상 여기가 우선한다 |
| `guide.md` | 최초 요구사항 원본. 수정하지 않고 보존한다. **이후 개정된 규칙이 있으므로 단독으로 판단하면 안 된다** |
| `ai-out/` | 라운드별 설계 기록 (append-only). 지금은 유효하지 않은 서술이 남아 있다 |

`guide.md` 에서 개정된 규칙 5건은 [docs/01-GAME-RULES.md](docs/01-GAME-RULES.md) 맨 앞에 표로 정리되어 있고,
이유는 [docs/07-DECISIONS.md](docs/07-DECISIONS.md) 에 있다.

---

## 빠른 시작

```bash
npm install
cp .env.example .env      # 값을 채운다. ★ .env 는 절대 커밋하지 않는다
npm run db:up             # Docker로 PostgreSQL
npm run db:migrate
npm run db:seed           # 개발용 시드 문제 53개

npm run dev               # 터미널 A: 서버 (3000)
npm run dev:client        # 터미널 B: 클라이언트 개발 서버 (5173)
```

★★ **실 서버(https://quizdojang.com)는 2026-11-30 부터 서버 노트북(우분투 · systemd · cloudflared)에서 돈다**(docs/25 12절 · `서버PC-운영.md`).
작업 PC 에서는 실 서버 · 터널을 켜지 않는다 — `ops.bat` 1~3 · `scripts/play.mjs` · 3000 의 `dev:tunnel` 은 안내만 하고 끝난다(R131 D-2 · 노트북이 죽었을 때만 `node scripts/play.mjs --i-am-fallback`).
실 반영 = 설계 창이 `ssh quizdojang 'sudo quizdojang-deploy <커밋>'`(빌드 → 마이그레이션(있으면 먼저 백업) → 씨앗 싣기(`scripts/live-seed.mjs`) → 다시 켬 → 확인 · docs/11 0절).
개발은 이 PC 의 **3001 · quizweb_dev**(`npm run dev` · ops 메뉴 15).

### 그 밖의 명령

```bash
npm test                  # Vitest (현재 97건 통과)
npm run typecheck
npm run db:backup         # ★ 로컬 DB이므로 유일한 안전장치 · ★ R074 끝나면 backups/<DB 이름>-*.dump DB 이름마다 최신 3개만 남김(R100 — 5 → 3 · --keep N · BACKUP_KEEP · --keep 0 = 안 지움 · zip 그대로 · --prune-only = 정리만 · ops 메뉴 19) · ★ R100 ops 메뉴 6 · 7 · 10 · 11 앞 백업은 같은 DB 덤프가 6시간 안이면 건너뜀(BACKUP_FRESH_HOURS · 0 = 늘) · 메뉴 1 은 마이그레이션 적용 전 늘 뜸
node scripts/mem-check.mjs   # ★ R100 메모리 점검(ops 메뉴 20) — 남은 검사용 chrome · 고아 node · --kill = 고아 · 6시간 넘은 검사 chrome 만 끝냄 + 임시 폴더 정리
npm run activity          # ★★ R131 기록 요약(찬종이 없는 사이의 플레이) — 날마다 · 판 목록 · 혼자 하기 · 사람별 · 눈에 띄는 것(포인트 몰림 · 로그인 실패 · 새 제보) · --days N · --since "YYYY-MM-DD HH:MM" · --account <번호|아이디> · --limit · --with-bots (읽기만 · 노트북: cd /srv/quizdojang/current && node scripts/activity-report.mjs)
node scripts/live-seed.mjs   # ★★ R131 씨앗 싣기(주제 세트 · 노래 · OX — ★ R141 객관식 보기 지움 · 옛 play.mjs 메뉴 1 이 하던 것 · 멱등 · DATABASE_URL 만 · deploy 가 부른다)
npm run play:stats        # ★ R074 문항별 실측(정답률 넷 · 첫 정답 중앙 시간 · 틀린 제출 · 건너뛰기 · 등급 어긋남 후보) → tmp/play-stats.md + data/pipeline/audit/play-stats-<날짜>.json · --since/--until/--games/--min (읽기만)
npm run stats:questions   # R103 문항별 플레이 통계(노출 · 방/사람 정답률 · 힌트 단계 · 등급 어긋남) → data/stats/question-stats.json
npm run hint:solve        # R071 힌트 뒤 정답 집계(등급 · 알가치별) → tmp/hint-solve.md
SHOT_DIR=r105 RESOLVED_WAIT_MS=120000 node scripts/ui-check.mjs --r105   # ★ R105 정답 인정어 한 줄 공간 확인(PC · 모바일 6크기 · 줄 있음/없음 그림 · 30건)
node scripts/bot.mjs altanswer --url http://localhost:4400   # ★ R105 winnerAnswer — 대표 · 인정어 · 띄어쓰기 · 시간 종료 · 들어온 사람 스냅샷(14건)
node scripts/video-sync.mjs [--db quizweb_dev] [--apply|--check] [--write-ledger]   # ★★★ R128 영상 장부(web-desk/vscript/회차.json) + 설명글 문제 시각 → videos · video_questions(멱등 · 기본 = 확인만 · 실 DB 는 설계가 --db quizweb --apply)
node scripts/r128-check.mjs   # ★★★ R128 video-sync 멱등 · 기출 뜻 · 혼자 하기 기출 덤(검사 DB · 20건)
node scripts/bot.mjs r128 --url http://localhost:3400   # ★★★ R128 유튜브 기출(딱지 · 영상 줄 · 점수 2 · 포인트 2P · 팀전) · 해설 때 일시정지(서버 다시 켬 포함 · 32건)
GONGBANG=1 SOLO=1 BELT=1 SOLO_TEST_TIME_MS=20000 RESOLVED_WAIT_MS=6000 SHOT_DIR=r128 node scripts/ui-check.mjs --r128=solo   # ★★★ R128 혼자 하기 화면(52) · RESOLVED_WAIT_MS=6000 SHOT_DIR=r128 … --r128=coop 같이 하기(51)
node scripts/r129-check.mjs   # ★★ R129 왕도는 있다 — 판 끝 · 부팅 정리 포인트(건너뛴 문제 0P) · 왕도 값 안 돌려줌(검사 DB · 11건)
node scripts/bot.mjs r129 --url http://localhost:3400   # ★★ R129 왕도는 있다 — 띠마다 값 · 출발점 · 첫 등급 · 포인트 · 띠 · 멈춘 판(서버 다시 켬) · 같이 사기(52건) · r129off = BELT 꺼짐(4건)
GONGBANG=1 SOLO=1 BELT=1 SOLO_TEST_TIME_MS=20000 SHOT_DIR=r129 node scripts/ui-check.mjs --r129   # ★★ R129 시작 화면 왕도 칸(화이트 잠김 · 블루 · 블랙) · 시작 알림 · 끝 화면 줄 · 안내 창(PC · 390)
npm run liar:appeals      # ★ R091 라이어 이의제기 인정 목록(세트 · 제시어 · 답 · 횟수 · 표) — 변형 후보 · --all 기각도 (읽기만)
npm run db:restore -- <파일>
npm run db:reset          # ★ 모든 데이터 삭제 후 재적용
```

---

## 구조

```
quiz-web/
├─ docs/          ★ 정본 문서 12개
├─ ai-out/        라운드별 설계 기록 (append-only)
├─ shared/        서버·클라이언트 공유 순수 함수 (정규화 / 힌트 / 순위 / 마스킹)
├─ server/        게임 서버 (Express + Socket.IO)
├─ client/        React + Vite
├─ pipeline/      문제 수집·가공 파이프라인 (Track D, 게임 서버와 분리)
├─ migrations/    순수 SQL 마이그레이션
├─ scripts/       migrate / seed / backup / restore / dev-tunnel
└─ data/          시드 문제와 파이프라인 산출물
```

**인프라**: 건우 PC에서 Node 서버를 돌리고 Cloudflare quick tunnel로 외부에 공개한다.
DB는 로컬 PostgreSQL(Docker). **클라우드 서비스를 쓰지 않는다. 월 비용 $0.**
이유는 [docs/02-ARCHITECTURE.md](docs/02-ARCHITECTURE.md) 참조.

---

## 개발할 때 지켜야 할 것

작업을 시작하기 전에 [docs/01-GAME-RULES.md](docs/01-GAME-RULES.md) 와
[docs/05-STATUS.md](docs/05-STATUS.md) 를 먼저 확인한다.

특히 다음 두 가지는 **깨져도 에러가 나지 않고 나중에 발견하기 매우 어렵다.**

1. **정답 판정 블록에 `await` 를 넣지 않는다.**
   넣는 순간 "한 문제의 정답자는 정확히 한 명" 이 조용히 무너진다.
   → [docs/04-PROTOCOL.md](docs/04-PROTOCOL.md) 1장
2. **DB를 주기적으로 건드리는 코드를 만들지 않는다.**
   나중에 클라우드로 옮길 때 요금이 20배가 되거나 DB가 멈춘다.
   → [docs/02-ARCHITECTURE.md](docs/02-ARCHITECTURE.md) 3장

작업을 마치면 [docs/05-STATUS.md](docs/05-STATUS.md) 와
[docs/06-WORKLOG.md](docs/06-WORKLOG.md) 를 같은 커밋에서 갱신한다.

---

## 라이선스

- **코드**: MIT
- **퀴즈 문제 데이터**: 퀴즈도장이 직접 만든 것 · 공개 라이선스로 내놓지 않는다(R109) — [DATA_LICENSE.md](DATA_LICENSE.md)
- **화면의 남의 저작물 표기**: [docs/22-CREDITS.md](docs/22-CREDITS.md)
