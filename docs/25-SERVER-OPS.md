# 25. 서버 노트북 운영 — 설정 정본 (설계 창이 관리)

2026-11-30 처음 씀. 임시 서버 = 삼성 300E5A(2012 · i3-2350M 2코어 4스레드 · DDR3 8GB · HDD 320GB) · 우분투 서버 26.04 LTS(11-30 찬종이 최신 LTS 를 짚음 — 26.04 의 amd64 기준선은 옛 64비트 CPU 그대로라 i3-2350M 에서 돈다 · 지원 기간이 더 길다).
찬종이 볼 문서는 `서버PC-옮기기.md`(설치) · `서버PC-운영.md`(평소 · 고장 났을 때)다. 이 문서는 창들(설계 · MAIN · GEN)이 보는 **무엇을 왜 그렇게 설정했나**의 정본이다.

★ 상태 표시: **[계획]** = 아직 안 함(서버 설치 전) · **[됨 날짜]** = 적용하고 확인함. 설계 창이 적용할 때마다 바꾼다. 2026-11-30 지금은 전부 [계획]이다.

찬종의 말(2026-11-30 · 그대로): "서버 pc 운영할 때 필요한 정비들 다 해. 보안 조치라든지.. 오류 발생시 대처 매뉴얼이라든지.. 서버 pc를 기동해본게 처음이라 너가 웹표준에 맞는 세팅들을 잘 해주고 우리 프로젝트에 최적화 되도록 세팅해줘." · "최대한 우리 목적에 맞는 가볍고 빠른 식으로."

---

## 0. 큰 그림

```
사람 ── https ──> Cloudflare(인증서 · 방어) ── 터널(노트북이 밖으로 건 연결) ──> 노트북 127.0.0.1:3000 (게임 서버)
                                                                                └─> 127.0.0.1:5434 (PostgreSQL)
작업 PC ── SSH(열쇠 · 집 안 네트워크에서만) ──> 노트북   ← 설계 창의 실 반영 · 점검 · 백업 가져오기
```

- **밖에서 노트북으로 들어오는 문은 하나도 열지 않는다.** 공유기 포트 포워딩 없음. 웹은 Cloudflare 터널(노트북 → Cloudflare 로 나가는 연결)로만 닿는다.
- 앱 쪽 방어는 이미 있다(docs/21-SECURITY.md · R107): CSP · HSTS · nosniff · frame 금지 · 쿠키 httpOnly + SameSite=Lax + https 일 때 secure · 로그인/가입 한도 · 비밀번호 argon2. 이 문서는 그 **아래층(운영체제 · 서비스 · 백업)** 을 다룬다.

## 1. 계정 · 자리 [계획]

| 무엇 | 값 | 까닭 |
|---|---|---|
| 관리 계정 | `quizdojang`(sudo) | 설치 때 만든 계정 · 설계 창이 SSH 로 들어오는 계정 |
| 서비스 계정 | `quiz`(로그인 못 함 · 홈 없음) | 게임 서버가 뚫려도 관리 권한이 없게 |
| 코드 | `/srv/quizdojang/releases/<태그>/` · 지금 것은 `/srv/quizdojang/current`(바로가기) | 올리기 = 새 폴더에 조립 → 바로가기만 바꿈 → 되돌리기 = 바로가기를 앞 폴더로 |
| 비밀값 | `/srv/quizdojang/shared/.env`(주인 quiz · 권한 600) | 릴리스마다 복사하지 않고 한 곳 · 설계 창은 내용을 열지 않는다 |
| 올린 파일(프로필 사진 등) | `/srv/quizdojang/shared/…`(코드가 쓰는 경로를 MAIN 이 확인) | 릴리스를 바꿔도 남게 |
| 터널 열쇠 | `/etc/cloudflared/`(json · config.yml · 권한 600) | 찬종이 scp 로 옮김 |
| 백업 | `/var/backups/quizdojang/` | 6절 |

## 2. 접속 · 방화벽 [계획]

- SSH: **열쇠만**(`PasswordAuthentication no` · `KbdInteractiveAuthentication no`) · `PermitRootLogin no` · `AllowUsers quizdojang` · 열쇠 등록을 확인한 **뒤에** 비밀번호 접속을 끈다(순서를 지킨다 — 먼저 끄면 못 들어간다).
- 방화벽 `ufw`: 들어오는 것 기본 차단 · **22번은 집 안 주소(192.168.0.0/16)에서만** · 나가는 것 허용. 3000 · 5434 는 127.0.0.1 에만 묶여 있어 방화벽과 무관하게 밖에서 안 닿는다(이중).
- `fail2ban`(sshd): 집 안에서만 열려 있어 쓸 일이 거의 없지만 가볍게 켜 둔다.
- 주소 찾기: `avahi-daemon` 을 깔아 **`quizdojang.local`** 로 접속(공유기가 주소를 바꿔도 됨). 안 되면 공유기에서 그 노트북의 주소를 고정(DHCP 예약 — 찬종에게 부탁).
- 작업 PC 쪽: `~/.ssh/config` 에 `Host quizdojang` 한 칸(주소 · 사용자 · 열쇠) → 설계 창은 `ssh quizdojang …` 만 쓴다.

## 3. 운영체제 [계획]

- 시간대 `Asia/Seoul` · 시계 맞춤 `systemd-timesyncd` · 로캘 `ko_KR.UTF-8` 생성(DB 가 ko_KR 정렬을 쓴다 — docker-compose 의 `LANG: ko_KR.utf8` 과 같게).
- 자동 보안 업데이트 `unattended-upgrades`: 보안 묶음만 · 재부팅이 필요하면 **새벽 5시**에 저절로(게임 서버는 부팅 때 저절로 뜬다). 게임 중 끊기지 않게 하루 중 가장 조용한 시각.
- 전원: 덮개 닫아도 안 꺼짐(`HandleLidSwitch=ignore` · `HandleLidSwitchExternalPower=ignore`) · 잠자기 꺼 둠(sleep · suspend · hibernate target 마스크) · 콘솔 화면 1분 뒤 꺼짐(`consoleblank=60`). 배터리가 정전 때 버팀목. BIOS 에 "Battery Life Cycle Extension" 이 있으면 켠다(80% 까지만 충전 — 늘 꽂아 두는 노트북의 배터리 부풂을 줄인다 · 찬종에게 부탁).
- 메모리 8GB: 스왑 파일 2GB · `vm.swappiness=10`(하드디스크라 스왑을 되도록 안 쓰게).
- 디스크(HDD): `noatime` · `journald` 기록 상한 200MB · `smartmontools` 로 주 1회 건강 점검(나쁜 섹터가 늘면 상태 화면에 빨간 줄). 14년 된 하드디스크다 — 백업이 생명줄이다(6절).
- 쓰지 않는 것 끔: snapd(설치 때 안 고름) · ModemManager · 블루투스 · cloud-init.
- 발열: `thermald` · `lm-sensors`(상태 화면에 온도).

## 4. 서비스(systemd) [계획]

| 유닛 | 하는 일 | 설정 |
|---|---|---|
| `postgresql@18-main` | DB | 포트 **5434**(작업 PC 와 같은 번호 — DATABASE_URL 을 그대로) · `listen_addresses = localhost` · 계정 quiz / DB quizweb · 인코딩 UTF8 · 로캘 ko_KR.UTF-8 |
| `quizdojang.service` | 게임 서버(`node server/dist/index.js` · 작업 폴더 current) | `User=quiz` · `EnvironmentFile=/srv/quizdojang/shared/.env` · `After=postgresql@18-main.service network-online.target` · `Restart=always` · `RestartSec=3` · 굳히기: `NoNewPrivileges` · `ProtectSystem=strict` · `ProtectHome` · `PrivateTmp` · `ReadWritePaths=` 쓰는 폴더만 · `MemoryMax=3G` |
| `cloudflared.service` | 터널 | `After=quizdojang.service` · `Restart=always` · 설정 `/etc/cloudflared/config.yml`(터널 이름 quizdojang → http://127.0.0.1:3000) |
| `quizdojang-health.timer` | 1분마다 `/healthz` · 세 번 연속 실패면 게임 서버 다시 켜고 기록 | 스스로 낫기 — 6절의 상태 화면에 지난 재시작 수 |
| `quizdojang-backup.timer` | 매일 04:30 DB 백업 | 6절 |
| `quizdojang-smart.timer` | 주 1회 디스크 건강 | 3절 |

- PostgreSQL 맞춤(8GB · HDD · 작은 DB): `shared_buffers=1GB` · `effective_cache_size=4GB` · `work_mem=16MB` · `maintenance_work_mem=256MB` · `wal_compression=on` · `checkpoint_timeout=15min` · `max_connections=40` · `synchronous_commit=on`(점수 · 포인트가 정전에 안 날아가게 — 속도보다 안전).
- Node: 22 LTS(NodeSource) · 힙은 기본값(지금 실 서버 기록 "힙 상한 4144MB" — 8GB 노트북에서는 `--max-old-space-size=2048` 로 낮춘다).
- 서버는 `HOST=127.0.0.1` 로만 듣는다(지금 실 서버와 같다 — server.log "듣는 주소 127.0.0.1:3000").

## 5. 올리기(실 반영) [계획]

노트북의 `/usr/local/bin/quizdojang-deploy <태그 또는 커밋>` 한 줄(설계 창이 `ssh quizdojang` 으로 부른다):
1. 열린 방 · 진행 중인 혼자 하기 판이 있으면 멈추고 알림(`--force` 없이는 안 올림).
2. `git fetch` → 새 릴리스 폴더에 그 커밋을 풀고 `npm ci` → `npm run build`(서버는 켜진 채 — 이 노트북에서 몇 분).
3. 적용할 마이그레이션이 있으면 **먼저 DB 백업** → `npm run db:migrate`.
4. `current` 바로가기를 새 폴더로 → `systemctl restart quizdojang` → `/healthz` 가 30초 안에 답하는지 → 밖 주소(https://quizdojang.com/healthz)도.
5. 실패하면 바로가기를 앞 폴더로 되돌리고 다시 켬(마이그레이션이 있었으면 멈추고 설계에게 — DB 는 저절로 되돌리지 않는다).
6. 릴리스 폴더는 최근 3개만 남김. 무엇을 언제 올렸는지 `/srv/quizdojang/deploy.log`.

- 지금의 `scripts/play.mjs` · `ops.bat` 은 윈도우 · Docker 전제다(새 창 띄우기 · Docker Desktop). 리눅스에서는 쓰지 않는다. 문항 풀 적재 등 play.mjs 가 켤 때 하던 일(주제 세트 · 노래 · OX 적재)이 무엇인지 MAIN 이 추려 `quizdojang-deploy` 에 같은 순서로 넣는다 → **MAIN 라운드 하나**(R130 뒤): "리눅스 서버용 올리기 · 백업 · 상태 스크립트를 저장소에(`ops/server/`) · docs/11-DEPLOY · docs/16 실 반영 절 갱신".
- 그 전까지는 설계 창이 SSH 로 손으로 같은 순서를 밟는다.

## 6. 백업 · 되살리기 [계획]

- 매일 04:30 `pg_dump -Fc quizweb` → `/var/backups/quizdojang/quizweb-YYYYMMDD-HHmm.dump` · 최근 14개 + 매주 일요일 것 8개 남김. 마이그레이션 직전에도 한 번(5절).
- **노트북 밖에도 둔다**(하드디스크가 죽으면 같이 사라지니까): 설계 창이 턴마다 최신 백업을 작업 PC `C:\work\quiz-web\backups\server\` 로 가져온다 + 작업 PC 의 예약 작업으로 하루 한 번(작업 PC 가 켜져 있을 때). 더 안전하게 하려면 구글 드라이브로 올리기(찬종의 로그인이 한 번 필요 — 원하면).
- 되살리기 연습: 옮기는 날 "백업 → 빈 DB 에 복원 → 문제 수 · 계정 수 대조"를 한 번 해서 되는 것을 확인하고 걸린 시간을 적는다.
- 프로필 사진 등 올린 파일도 같은 시각에 묶어 백업(코드가 파일을 어디에 두는지 MAIN 이 확인 — DB 안이면 필요 없음).
- 노트북이 죽었을 때: 작업 PC 에서 옛 방식(`play.mjs`)으로 최신 백업을 복원해 켠다 → 터널 열쇠는 작업 PC 에 그대로 두므로 주소도 그대로. 순서는 `서버PC-운영.md` 5절.

## 7. 지켜보기 [계획]

- `quizdojang-status`(노트북 명령 한 줄 · 한 화면): 게임 서버 · 터널 · DB 가 도는지 / 밖 주소가 열리는지 / 열린 방 · 판 수 / 메모리 · 디스크 남은 양 · CPU 온도 / 마지막 백업 시각 · 크기 / 마지막 올린 코드 / 지난 하루 저절로 다시 켜진 횟수 / 디스크 건강 / 밀린 보안 업데이트 · 재부팅 필요 여부. 설계 창이 **일을 시작하는 턴마다** 한 번 본다(지금 작업 PC 의 healthz 확인을 대신한다).
- 밖에서 지켜보기: 노트북이 통째로 꺼지면 스스로는 알릴 수 없다 → 무료 지킴이(UptimeRobot 같은 것 — 5분마다 quizdojang.com/healthz 를 보고 메일)를 찬종 계정으로 하나 걸면 좋다(선택 · 찬종-확인에 물음).
- 기록: `journalctl -u quizdojang`(상한 200MB 안에서 저절로 돎) · 지금의 tmp/ops/server.log 를 대신한다.

## 8. Cloudflare 쪽(찬종이 대시보드에서 한 번) [계획]

| 항목 | 값 | 까닭 |
|---|---|---|
| SSL/TLS → Edge Certificates → Always Use HTTPS | 켬 | http 로 들어와도 https 로 |
| SSL/TLS → Minimum TLS Version | 1.2 | 옛 암호 끔 |
| Security → Bots → Bot Fight Mode | 켬 | 긁어 가는 봇 줄이기(무료) |
| Security → WAF → Rate limiting rule | `/api/login` · `/api/signup` 에 IP 당 분당 20회쯤 | 앱의 한도 앞에서 한 번 더(무료 요금제는 규칙 1개) |
| DNS | quizdojang.com 이 터널(CNAME)만 가리키는지 · 집 IP 가 A 레코드로 드러나 있지 않은지 | 집 주소를 숨긴다 |

- HSTS 는 앱이 이미 보낸다(15552000초 · 하위 도메인 · preload 없음 — 되돌리기 쉽게). Cloudflare 쪽 HSTS 는 켜지 않는다(겹침).
- 이 표는 메모의 오래된 숙제("Cloudflare 대시보드 HTTPS 강제 · 요청 제한")와 같은 것이다.

## 9. 다른 창이 알아야 할 것 [계획]

- **GEN**(문제 싣기): 옮긴 뒤 실 DB 는 노트북에 있다. 작업 PC 에서 `ssh -N -L 5435:127.0.0.1:5434 quizdojang` 로 굴을 뚫고 `DATABASE_URL` 의 포트만 5435 로 바꿔 싣는다(작업 PC 의 5434 는 dev · 검사 DB 가 계속 쓴다). 지시서에 그 줄을 넣는다. 싣기 전 백업은 노트북에서(`ssh quizdojang quizdojang-backup`).
- **MAIN**: dev · 검사는 지금처럼 작업 PC(3001 · quizweb_dev · quizweb_test). 실 서버를 건드리지 않는다는 규칙은 그대로. `play.json` 빌드 빗장은 실 서버가 작업 PC 에 없으므로 뜻이 없어진다 → 그 라운드에서 정리.
- **설계**: 실 반영 = `ssh quizdojang quizdojang-deploy <커밋>` · 영상 장부 → DB = `video-sync` 를 굴(5435)로 · 유튜브 주소 옮기기도 같은 길.
- 봇 · 검사 서버(3400 등)는 작업 PC 에서만 돈다. 노트북에서는 검사를 돌리지 않는다(2코어 · 게임과 다툼).

## 10. 적용 기록

| 날짜 | 한 것 | 확인 |
|---|---|---|
| 2026-11-30 | 이 문서 · 설치 순서 문서 · 운영 문서 초안 | 서버 설치 전(전부 계획) |

## 11. 버전 원칙 (2026-11-30 찬종과 정함)

- **DB = PostgreSQL 18**(우분투 26.04 기본 저장소 것 — 보안 업데이트가 운영체제와 같이 온다). 작업 PC 의 Docker DB 도 **17 → 18 로 같이 올린다**(docker-compose 의 `postgres:17-alpine` → `postgres:18-alpine`): 실 DB 가 노트북으로 옮겨 가면 작업 PC 에는 다시 만들 수 있는 dev · 검사 DB 만 남으므로 볼륨을 새로 만들고 `db:dev-init` · `db:test-init` 로 채우면 된다. 그래야 노트북(18)의 백업을 작업 PC 에 복원하는 되돌리기 길이 산다(18 로 뜬 백업은 17 에서 안 읽힐 수 있다).
  · 순서: ① MAIN R130 이 끝난 뒤(지금 작업 PC DB 를 쓰는 중) ② 작업 PC 의 실 DB 를 백업(이것이 노트북으로 갈 것) ③ 작업 PC Docker 를 18 로 · 실 DB 백업을 18 에 복원(옮기는 날까지 작업 PC 가 실 서버다) · dev · 검사 DB 다시 만들기 ④ MAIN 의 vitest · 범위 봇을 18 에서 한 번 — 통과하면 노트북도 18 로 진행. 걸리면 그 차이를 MAIN 이 고친 뒤.
  · docker-compose · docs/03 · docs/11 의 버전 글자는 MAIN 라운드(운영 스크립트 라운드)에서 같이 고친다.
- **Node = 22 그대로**(작업 PC 에서 시험한 버전 = 서버 버전). **npm 라이브러리 = 저장소의 잠금 파일 그대로**(`npm ci`). 서버를 세우는 날 버전을 같이 올리지 않는다 — 문제가 나면 이사 때문인지 버전 때문인지 못 가린다.
- 올릴 때: 서버가 자리 잡은 뒤 **MAIN 라운드 하나로 묶어**(Node 다음 LTS · 라이브러리 · 전체 점검) → 통과하면 작업 PC 와 노트북을 같이 올린다.
- 운영체제 보안 업데이트는 자동(3절).
