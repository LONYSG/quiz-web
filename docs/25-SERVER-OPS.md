# 25. 서버 노트북 운영 — 설정 정본 (설계 창이 관리)

2026-11-30 처음 씀. 임시 서버 = 삼성 300E5A(2012 · i3-2350M 2코어 4스레드 · DDR3 8GB · HDD 320GB) · 우분투 서버 26.04 LTS(11-30 찬종이 최신 LTS 를 짚음 — 26.04 의 amd64 기준선은 옛 64비트 CPU 그대로라 i3-2350M 에서 돈다 · 지원 기간이 더 길다).
찬종이 볼 문서는 `서버PC-옮기기.md`(설치) · `서버PC-운영.md`(평소 · 고장 났을 때)다. 이 문서는 창들(설계 · MAIN · GEN)이 보는 **무엇을 왜 그렇게 설정했나**의 정본이다.

★ 상태: **2026-11-30 16:25 적용 끝**(아래 12절이 실제로 한 것 · 본문의 [계획] 표시는 12절에 "안 함"으로 적힌 것만 남았다). 설치 스크립트 = `ops/server/01~07`.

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
| `quizdojang-memo.service` | 복붙용 메모장(12-09 · 찬종 "quizdojang 도메인으로 메모장 하나") | `ops/server/memo.py` → `/opt/quizdojang-memo/memo.py` · 시스템 파이썬 · 127.0.0.1:4030 · DynamicUser · 글 = `/var/lib/quizdojang-memo/memo.txt` · 붙인 파일 = 같은 폴더 `files/`(하나 50MB · 합 500MB · ✕ 를 누르면 그 자리에서 지워짐 · 올린 파일은 스크립트로 돌지 못하게 sandbox 로 내보냄) · 들어오는 길 = `memo.quizdojang.com`(처음에 암호 한 번 · 쿠키로 기억 · 다섯 번 틀리면 1분 막음 · DNS CNAME 은 찬종이 대시보드에서) · 암호(`MEMO_PASS`)와 옮기는 동안의 옛 긴 길(`MEMO_PATH`)은 `/etc/quizdojang-memo.env`(600 · **저장소에 적지 않는다**) · 터널 `config.yml` 맨 위에 규칙 둘(memo 주소 → 4030 · 옛 긴 길 → 4030 · 백업 `config.yml.bak-20261209-memo` · `-memo2`) · 게임 서버와 무관 · 없애기 = 규칙 지우고 `systemctl disable --now quizdojang-memo` → cloudflared 다시 켬 |
| `quizdojang-admin.service` | ★ R147 2부 — 관리 페이지(admin.quizdojang.com · docs/32) | `node admin/dist/index.js` · `User=quizadmin` · 127.0.0.1:4040 · `EnvironmentFile=/etc/quizdojang/admin.env`(640 root:quizadmin) · `Restart=always` · `MemoryMax=400M` · `ProtectSystem=strict`(쓰기 = `/var/lib/quizdojang-admin`) · DB 역할 `quiz_admin` · sudo 9줄 고정(`/etc/sudoers.d/quizdojang-admin`) · 깔기 `ops/server/11-admin.sh` · 게임과 따로(죽어도 게임은 돈다 · 배포는 같이 다시 켬 — 안 떠도 게임 배포는 성공) |
| `quizdojang-backup-admin.service` | ★ R147 2부 — 관리 페이지 [지금 백업 뜨기] · 바꾸는 일 앞 6시간 안 백업 | `quizdojang-backup admin`(파일 이름 꼬리 `-admin`) · 끝나면 offsite(R2) |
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
7. ★★★ R168 — 사람이 하고 있는지 **두 번** 본다: 시작할 때 · 조립이 끝나 끄기 바로 전(그 사이 시작했으면 아무것도 안 바꾸고 멈춤 — 기다리며 다시 보는 고리는 없다). 수는 `/healthz` 의 `rooms` · `solo`(도는 판 · 멈춘 판은 뺌). 스크립트를 고치면 실 서버에 `07-deploy-install.sh` 를 다시 돌려야 반영된다.
8. ★★★ R169 — 방이 있는데 올릴 때(`--force`)와 되돌리기 때: 끄기 바로 전에 게임 서버 안쪽 길 `POST /internal/admin/restarting`(루프백 + ADMIN_INTERNAL_SECRET)을 불러 방 사람들에게 "서버가 곧 다시 켜져요 …" 토스트를 띄우고 8초 뒤 끈다. 옛 서버이거나 실패하면 그냥 지나간다. 장치를 다시 깔아야 듣는다(07-deploy-install.sh).
9. ★★★ R175 — **새벽 예약**(방이 있어 바로 못 올릴 때): `sudo quizdojang-plan set <커밋>` · `show` · `cancel`. 예약은 늘 하나.
   - 04:00 커밋 고정 + 공지 켬 → 04:50 미리 조립 → 05:00 한 번(방이 있어도). 04:00 을 넘겨 걸면 다음 날. 04:00 뒤에는 커밋을 못 바꾼다(취소는 된다).
   - 그날 취소(서버 그대로 · "미뤄졌어요" · 자동 재시도 없음): 새벽 백업 없음 · 조립 실패 · 마이그레이션 확인 실패 · 05:00 에 서버가 꺼져 있었음 · 공지를 못 띄웠는데 하는 사람이 있음.
   - 시각 = `/etc/quizdojang/plan.env` `DEPLOY_TIME`(04:45~05:30) · 상태 `/var/lib/quizdojang-plan/`(plan.json · last.json · plan.log 결과 한 줄 · deploy-out.log 출력). 타이머 `quizdojang-plan.timer` 는 예약이 있을 때만 1분마다.
   - 05:00 에 걸린 보안 업데이트 재부팅은 배포와 겹치면 하루 미룬다. 예약이 있으면 바로 올리기는 멈춘다(`--force` 면 감).
   - 장치 깔기: `scp ops/server/04-release.sh ops/server/deploy-plan.mjs quizdojang:/tmp/` 뒤 `ssh quizdojang 'sudo bash -s' < ops/server/07-deploy-install.sh`. 시험: `scripts/deploy-plan.test.mjs`(vitest) · `scripts/deploy-sh-check.sh`(리눅스).

- 지금의 `scripts/play.mjs` · `ops.bat` 은 윈도우 · Docker 전제다(새 창 띄우기 · Docker Desktop). 리눅스에서는 쓰지 않는다. 문항 풀 적재 등 play.mjs 가 켤 때 하던 일(주제 세트 · 노래 · OX 적재)이 무엇인지 MAIN 이 추려 `quizdojang-deploy` 에 같은 순서로 넣는다 → **MAIN 라운드 하나**(R130 뒤): "리눅스 서버용 올리기 · 백업 · 상태 스크립트를 저장소에(`ops/server/`) · docs/11-DEPLOY · docs/16 실 반영 절 갱신".
- 그 전까지는 설계 창이 SSH 로 손으로 같은 순서를 밟는다.

## 6. 백업 · 되살리기 [계획]

- 매일 04:30 `pg_dump -Fc quizweb` → `/var/backups/quizdojang/quizweb-YYYYMMDD-HHmm.dump` · 최근 14개 + 매주 일요일 것 8개 남김. 마이그레이션 직전에도 한 번(5절).
- **노트북 밖에도 둔다**(하드디스크가 죽으면 같이 사라지니까): 설계 창이 턴마다 최신 백업을 작업 PC `C:\work\quiz-web\backups\server\` 로 가져온다 + 작업 PC 의 예약 작업으로 하루 한 번(작업 PC 가 켜져 있을 때). 더 안전하게 하려면 구글 드라이브로 올리기(찬종의 로그인이 한 번 필요 — 원하면).
- **[됨 2026-12-02] 클라우드 자동 업로드**(찬종 결정: Cloudflare R2 · 7일 + 일요일 4주 · 암호화) — `ops/server/10-offsite-backup.sh`.
  - 버킷 `quizdojang-backup` · 경로 `db/` · rclone 1.60 crypt(내용만 암호화 · 파일 이름은 그대로 + `.bin`) · 설정 `/etc/quizdojang/rclone.conf`(root 600 · 리모트 `r2` = 날것 · `r2c` = 암호 풀린 쪽). 열쇠 · 암호 문구는 찬종이 `ssh -t quizdojang sudo quizdojang-offsite-setup` 으로 직접 넣음 — 설계 창은 열지도 적지도 않는다. **암호 문구는 찬종만 안다 → 서버가 통째로 죽으면 찬종이 그 문구를 다시 넣어야 클라우드 백업을 연다.** R2 토큰은 계정 토큰 · 이 버킷만 · 읽기/쓰기 · 기한 없음 · IP 제한 없음.
  - 언제: 04:30 백업이 성공하면 바로(`quizdojang-backup.service.d/20-offsite.conf` 의 OnSuccess) + 13:10 메우기 타이머(Persistent). 없는 것만 올리고 보관 밖은 지움 · 하루 1개(그날 가장 늦은 것) · 7일 + 일요일 것 29일 → 약 11개 · 2.1GB(무료 10GB 안). Nice 10 · ionice idle · 6MB/s 제한 · 1개 약 30초(첫 회 3개 1분 41초).
  - 실패: `/var/lib/quizdojang-offsite/fail` + `/var/log/quizdojang-health.log` 한 줄 → `quizdojang-status` 빨간 줄. 성공 기록이 36시간 넘게 없어도 빨간 줄.
  - 손으로: `sudo systemctl start quizdojang-offsite` · 목록 `sudo rclone --config /etc/quizdojang/rclone.conf lsl r2c:` · 받기 `… copyto r2c:<파일> <자리>`. 되살리는 순서는 `서버PC-운영.md` 5-1.
  - 작업 PC 로 손 scp 하는 길은 예비로 그대로 둔다.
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

- ★ 2026-12-09: 작업 창(GEN · VERIFY · MAIN · gpt)은 이제 **데스크탑**에서 돈다(설계 · 영상은 작업 노트북 그대로 · docs/28) — 아래 GEN 줄의 "작업 PC"는 데스크탑으로 읽는다. 데스크탑도 같은 이름 `quizdojang` 으로 실서버에 닿는다(전용 열쇠 `quiz-desktop-to-server`) — 명령은 그대로.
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

## 12. 실제 적용 (2026-11-30 16:00~16:25 · 설계 창이 SSH 로)

**지금 실 서버 = 이 노트북.** quizdojang.com → Cloudflare 터널 → 노트북 127.0.0.1:3000. 작업 PC 에서는 실 서버 · 터널을 켜지 않는다(★ 같은 터널을 두 곳에서 켜면 접속이 두 곳으로 갈라지고 작업 PC 의 DB 는 옛것이다 — `play.mjs` · `ops.bat` 메뉴 1~3 을 쓰지 않는다).

| 무엇 | 실제 값 | 본문과 다른 점 · 까닭 |
|---|---|---|
| 접속 | 작업 PC `~/.ssh/config` 의 `Host quizdojang`(192.168.0.28 · 열쇠 `~/.ssh/quizdojang_ed25519`) · `ssh quizdojang` | 와이파이(wlp1s0)로 붙어 있다 — 랜선을 꽂으면 주소가 바뀔 수 있다(`quizdojang.local` 은 avahi 로 열려 있으나 작업 PC 가 ISP DNS 로 잘못 풀 수 있어 주소를 config 에 고정) |
| 관리 계정 | `quizdojang` · sudo 비밀번호 없이(`/etc/sudoers.d/90-quizdojang`) | 설계 창이 원격으로 관리하려고 — SSH 는 열쇠만 · 집 안에서만으로 보완 |
| OS | Ubuntu 26.04.1 LTS · 커널 7.0.0-44 · Asia/Seoul · 스왑 4G(설치 기본) | |
| 디스크 | **MBR(msdos)** · `/` 한 파티션 ext4 noatime · GRUB i386-pc | 설치 프로그램은 GPT 로 나눴고 이 BIOS(Phoenix · UEFI Boot Support 끔)는 GPT 디스크로 부팅을 못 했다(삼성 로고 뒤 깜빡임 반복) → 설치 USB 의 셸에서 `sgdisk -m 2` → `grub-install --target=i386-pc` → boot 표시. `grub-pc/install_devices` = by-id 로 고정. 디스크 이름은 켤 때마다 sda/sdb 가 바뀐다(카드 리더) |
| 설치 USB | Rufus · MBR · BIOS(또는 UEFI-CSM) · ISO 모드 | Etcher 로 구운 것은 이 BIOS 가 못 켰다 |
| 방화벽 | ufw: 들어오는 것 차단 · 22/tcp · 5353/udp 는 192.168.0.0/16 에서만 | |
| SSH | 열쇠만 · root 금지 · AllowUsers quizdojang(`sshd_config.d/00-quizdojang.conf`) | 비밀번호 접속이 거절되는 것 확인 |
| 자동 업데이트 | unattended-upgrades · 재부팅 05:00 | |
| DB | PostgreSQL **18.6**(우분투 저장소) · 포트 5434 · localhost · DB quizweb · 주인 quiz · **정렬 C · 글자 종류 C.UTF-8** | 작업 PC 의 Docker(alpine · musl)는 ko_KR.utf8 이라 적혀 있어도 실제로는 바이트 순서로 정렬한다 — 같은 동작으로 맞춤(glibc 의 ko_KR 정렬로 가면 순서가 달라진다). 복원 뒤 8개 표 행 수 · 표 50개 대조 같음 |
| 코드 | `/srv/quizdojang/releases/20261130-1614-a2933ac9` ← `current` · `.env` 는 `shared/.env`(600 · quiz) 로 바로가기 | 릴리스 하나 1.4GB(저장소의 data/ 포함) — 3개까지만 남김 |
| 서비스 | `quizdojang.service`(User=quiz · Restart=always · ProtectSystem=full · MemoryMax=3G · 힙 2048MB) · `cloudflared.service`(.deb 2026.11.2 · `/etc/cloudflared/config.yml`) | ProtectSystem 은 strict 대신 full(서버가 쓰는 폴더를 다 가르지 못해서) |
| 지켜보기 | `quizdojang-health.timer`(1분 · 3번 실패면 다시 켬) · `sudo quizdojang-status` | |
| 백업 | `quizdojang-backup.timer` 04:30 · `/var/backups/quizdojang/`(14일 + 일요일 8주) · 작업 PC 로 가져오기 = `scp quizdojang:/var/backups/quizdojang/<파일> backups/server/` | 작업 PC 의 하루 한 번 예약 작업은 **안 함**(설계 창이 턴마다 가져온다) |
| 올리기 | `ssh quizdojang 'sudo quizdojang-deploy <커밋> [--force]'` · 되돌리기 `sudo quizdojang-rollback` | play.mjs 가 켤 때 하던 적재(주제 세트 · 노래 · OX · 객관식)는 **안 들어 있다** — 그 데이터가 바뀌는 판에는 따로 돌려야 한다(MAIN 라운드에서 정리) |
| 재부팅 시험 | 재부팅 명령 뒤 **약 3분**에 밖 주소가 저절로 다시 열림 | |
| 디스크 건강 | SMART PASSED · 재할당 0 · 대기 0 · 켜져 있던 시간 6,505시간 | |

**안 한 것(남은 일)**: ① 작업 PC Docker DB 17 → 18(MAIN R130 뒤 — 되돌리기 길) ② 리눅스용 적재 · play.mjs 가 작업 PC 에서 실 서버를 못 켜게 막기 · docs/11 · docs/16 실 반영 절(MAIN 라운드) ③ GEN · video-sync 가 노트북 DB 에 쓰는 길(작업 PC 에서 `ssh -N -L 5435:127.0.0.1:5434 quizdojang` → DATABASE_URL 포트 5435) — 아직 한 번도 안 돌려 봄 ④ Cloudflare 대시보드 넷(찬종) ⑤ 랜선 ⑥ 밖 지킴이 알림(선택) ⑦ 운영 문서의 온도 · 화면 문구 다듬기.

## 10-1. 적용 기록(이어서)

| 날짜 | 한 것 | 확인 |
|---|---|---|
| 2026-11-30 16:25 | 12절 전부 · 실 서버를 노트북으로 옮김(터널) | 밖 healthz · 재부팅 시험 · 행 수 대조 · 비밀번호 접속 거절 |
| 2026-11-30 18:42 | R130(b4c36a5e) 을 `quizdojang-deploy` 로 올림(이 명령의 첫 실제 사용 · 약 1분 40초) | 밖 주소 열림 · 릴리스 2개 |
| 2026-11-30 18:43 | 유선 랜 설정 고침(netplan `enp2s0` 에 `dhcp4: true` · `optional: true` — 전에는 랜선을 꽂아도 주소를 안 받았고, 안 꽂힌 랜을 부팅이 2분 기다렸다) · 원본 `/root/netplan-backup-20261130.yaml` | 재부팅 시험 **80초**(전 179초 · 부팅 2분 29초 → 50초) |
| 2026-11-30 18:44 | 인터넷 끊김 시험: 와이파이를 45초 내렸다 올림 | 올린 뒤 5초에 공유기 · 22초에 밖 주소 다시 열림(터널 4줄 저절로 다시 붙음) · 밖에서 본 끊김 약 63초 |
| 2026-11-30 18:50 | 로그 보관 200MB → **1GB · 180일**(journald) · DB 로그에 1초 넘는 질의 · 잠금 대기 | `journalctl -u quizdojang` · `/var/log/postgresql/` |
| 2026-11-30 18:50 | 작업 PC `~/.ssh/config` 의 주소를 숫자(192.168.0.28) → 이름 `quizdojang.local`(mDNS · HostKeyAlias 로 열쇠 확인은 그대로) — 공유기가 주소를 바꾸거나 랜선으로 바꿔도 그대로 붙는다 | 이름으로 접속 · 재부팅 명령 |
| 2026-11-30 21:30 | R131 A(31183565 · 요청 한 번에 꺼지는 길) 먼저 올림 | 실 서버에 깨진 쿠키 · 넘치는 id → 401 · 400 · pid 같음 |
| 2026-11-30 21:50 | 04 · 07 다시 설치(마이그레이션 --env-file · 씨앗 `live-seed.mjs` · jsxDEV 막기) → R131 끝(71bd71f5) 올림 · 마이그레이션 0045(auth_events) · systemd `Environment=NODE_ENV=production`(05 에도 넣음) | `[boot] 켬 release=71bd71f5 node_env=production` · 밖 401 · `/debug/room` 닫힘 · 씨앗 셋 OK · 백업 premigrate 를 작업 PC 로 |

기록 보기(찬종이 말하면): `ssh quizdojang 'cd /srv/quizdojang/current && sudo -u quiz node scripts/activity-report.mjs --days 7'`(`--since` · `--account`). 비밀번호 초기화: `ssh quizdojang 'cd /srv/quizdojang/current && sudo -u quiz node --env-file=.env scripts/reset-password.mjs <아이디>'` → 무작위 6자를 찬종에게.

| 2026-12-01 02:05 | **밤 점검(찬종 "서버 점검도 제대로 한번 쭉")** — 서비스 셋 · 실패한 유닛 0 · 다시 켜진 횟수 0 · 앱 경고/오류 0줄 · 커널 디스크 오류 0 · SMART(재할당 0 · 대기 0 · CRC 0 · 오류 기록 없음 · 6,514시간) · 와이파이 끊김 0(−41dBm · 공유기 손실 0% · 밖 6.7ms) · 메모리 0.97/7.2GB · 스왑 0 · 온도 48도 · 디스크 6% · 시계 맞음 · 업데이트 밀린 것 0 · 방화벽/SSH 설정 그대로 · SSH 실패 시도 0 · 비밀 파일 600 · DB 218MB · 접속 1/40 · 느린 질의 = 백업 때뿐 | 전부 정상 |
| 2026-12-01 02:05 | **백업 복원 시험**: 최신 백업을 임시 DB 에 실제로 복원 → 16초 · 문항 9,830 · 계정 115 · 판 1,814 · 정답 기록 7,514 · 혼자 30 = 실 DB 와 같음(표 수 50 vs 51 은 백업 뒤에 생긴 auth_events) → 임시 DB 지움 | 백업이 실제로 살아난다 |
| 2026-12-01 02:05 | 게임 서버 권한 더 조임(`quizdojang.service.d/10-harden.conf` · 05 에도 넣음): 장치 · 커널 설정 · 시계 · 이름 못 건드림 · 권한 0 · 네트워크 종류 제한 → 보안 점수 8.4 → **3.1** · 다시 켜 1초 만에 응답 · 밖 200 | |
| 2026-12-02 16:23 | **클라우드 백업**(`10-offsite-backup.sh` · rclone 1.60.1 설치 · 06 의 상태 화면에 한 줄 더함) → 찬종이 R2 버킷 · 계정 토큰 · 암호 문구를 `quizdojang-offsite-setup` 으로 넣음 → 첫 업로드 3개(서버가 11-30 부터라 하루 1개씩 3일치 · 1분 41초) | 클라우드 쪽 파일은 `RCLONE` 머리말(내용 가려짐) · **클라우드에서 다시 받아 복원 시험**: 받기 19초 · 원본과 sha256 같음 · 임시 DB 복원 16초 · 문항 10,102 · 계정 115 · 판 1,817 = 실 DB 와 같음(다른 표는 14:39 백업 뒤 활동 · 마이그레이션 0046 뿐) → 임시 DB 지움 |
| 2026-12-01 02:05 | 디스크 자가 검사 예약(smartd: 짧은 것 매일 03시 · 긴 것 일요일 02시 · 06 에도 넣음) · 짧은 검사 한 번 돌림 | |

### 12-1. 11-30 저녁 점검 결과(찬종 "끊김 대처 · 로그 · 보안 · 원격 통제 · 와이파이")

- **인터넷이 끊겼다 붙을 때**: 와이파이(wpa_supplicant)가 저절로 다시 붙고, 터널(cloudflared)은 끊긴 동안 계속 다시 걸다가 붙는다(`Restart=always` 는 프로세스가 죽었을 때의 그물). 게임 서버 · DB 는 노트북 안에서만 말하므로 인터넷과 무관하게 계속 돈다 — **끊긴 동안 방 · 판은 서버 메모리에 그대로**, 플레이어 화면은 다시 붙는다(소켓 재접속 · 판 중이던 문제의 제한 시간은 흐른다).
- **와이파이 품질**: 신호 −41dBm(아주 좋음) · 300Mbit · 절전 끔 · 16:22 뒤 끊김 0번. 게임이 쓰는 양(사람당 초당 몇 KB)에는 넉넉하다. 유선이 더 낫지만 급하지 않다.
- **원격으로 되는 것**: 상태 · 로그 · 서버/터널/DB 다시 켜기 · 재부팅 · 코드 올리기/되돌리기 · 백업/복원 · OS 업데이트. **안 되는 것(사람 손)**: 전원이 아예 꺼진 노트북 켜기(정전이 배터리보다 길었을 때 · 와이파이로는 원격 켜기가 안 됨) · 부팅 화면에서 멈춘 경우 · 집 인터넷 자체가 죽은 경우 · 작업 PC 가 집 밖에 있을 때(SSH 는 집 안에서만).
- **보안 점검**(하위 에이전트 · 코드 읽기): SQL 주입 없음(값은 전부 `$n`) · XSS 싱크 없음 · argon2id · 세션 토큰은 해시만 저장 · 관리자 주소 없음 · 보안 헤더 · `npm audit` 0. **높음 1**: 깨진 쿠키나 넘치는 id 요청 한 번으로 서버 프로세스가 끝남(async 라우트 · unhandledRejection) → **MAIN R131 A**. 중간: 아이디만 알면 남의 계정을 계속 잠글 수 있음 · 초기화 비밀번호 0000 이 공개 저장소에 · 친구 신청으로 아이디 훑기 · 비밀번호 최소 4자 → R131 B. 밖에서 `/.env` · `/.git/config` 를 열면 200 이지만 내용은 첫 화면(SPA 되돌림 · 858바이트) — 비밀 파일은 안 나간다.
- **기록**: 판 · 방 · 혼자 하기 · 미니게임 · 포인트 · 제보는 DB 에 시각과 함께. 안 남는 것 = 로그인 성공/실패 · 방 들어옴 · 오류 스택 · 방문 수 → R131 C(로그인 기록 표 · 스택 · `npm run activity`). 방문 수는 Cloudflare 대시보드(Analytics)에 있다.
- systemd 보안 점수(`systemd-analyze security quizdojang`) 8.4 — 더 조일 수 있다(PrivateDevices · ProtectKernel* · RestrictAddressFamilies · SystemCallFilter). R131 실 반영 때 설계가 같이(한 줄씩 넣고 서버가 뜨는지 확인).

## 13. 밖에서 닿는 길 = Tailscale · 네트워크 지킴이 [됨 2026-12-01]

- **Tailscale**(찬종 계정 · 기기 둘: `quizdojang` 100.70.250.35 · 작업 PC `nt750xgr-a31a` 100.127.68.54): 작업 PC 가 집 밖(핫스팟 · 카페)이어도 `ssh quizdojang` 이 된다. 밖에 연 포트는 없다(공유기 포트 열기 안 함).
  - 작업 PC `~/.ssh/config`: `Host quizdojang` = HostName 100.70.250.35(어디서든) · `Host quizdojang-lan` = quizdojang.local(집 안 예비 · Tailscale 이 죽었을 때). 열쇠 · HostKeyAlias 는 둘 다 같다. 앞 설정 사본 `~/.ssh/config.bak-20261201`.
  - 서버 ufw: `22/tcp on tailscale0 ALLOW`(더함) · 집 안 192.168.0.0/16 의 22 는 그대로. SSH 는 여전히 열쇠만(비밀번호 로그인 꺼짐) — Tailscale 계정이 뚫려도 열쇠가 없으면 못 들어온다.
  - 실 반영 · GEN 굴(`ssh -N -L 5435:127.0.0.1:5434 quizdojang`) · video-sync 전부 같은 이름 `quizdojang` 그대로 쓴다(지시서 고칠 것 없음).
  - 찬종 몫(관리 화면 login.tailscale.com/admin): ① `quizdojang` 기기 "Disable key expiry"(안 하면 180일 뒤 서버가 Tailscale 에서 빠진다) ② Settings → Device approval 켜기 ③ 구글 계정 2단계 인증.
  - 기기를 잃어버리면: 관리 화면에서 그 기기를 지운다 → 바로 끊긴다.
- **네트워크 지킴이** `quizdojang-netwatch`(설치 스크립트 `ops/server/08-netwatch.sh` · 타이머 1분): 공유기에 ping → 2분 끊김 = `networkctl reconfigure` · 4분 = wpa · networkd 다시 시작 · 10분 = 다시 켜기(1시간에 한 번까지). 기록은 `/var/log/quizdojang-health.log` 에 같이.
  - 까닭: 2026-12-01 15:49~21:02 주소(DHCP 임대 2시간)를 잃고 5시간 13분 내려감 — 게임 서버만 보던 `quizdojang-health` 는 가만히 있었다(docs/20 12-01 밤). 와이파이 칩 = Intel Centrino 6230(2012) · 신호 놓침이 몰려서 난다 → **랜선(enp2s0 · 꽂기만 하면 됨)이 근본 해결**.
- **와이파이 주소 고정** [됨 2026-12-01 21:40]: `/etc/netplan/60-static-wifi.yaml`(192.168.0.28/24 · 기본 길 192.168.0.1 · DNS 공유기 · 1.1.1.1 · 8.8.8.8) — 설치 `ops/server/09-static-ip.sh`(3분 안전줄) · 공유기(ipTIME)에도 이 주소를 서버 노트북에 수동 등록함(찬종). 랜선이 오면: 꽂기만 하면 enp2s0 이 DHCP 로 붙는다 → 그때 와이파이를 예비로 둘지(metric) 정한다. 되돌리기 = 그 파일 지우고 `netplan apply`.
- **GEN 이 실 DB 에 싣는 길** [됨 2026-12-01 · G125]: 굴 `ssh -N -o ExitOnForwardFailure=yes -o ServerAliveInterval=30 -L 5435:127.0.0.1:5434 quizdojang` + `node scripts/g125-db.mjs 5435 quizweb -- node scripts/<스크립트>`(.env 주소에서 포트 · 이름만 바꿔 넘김) · 백업 `ssh quizdojang 'sudo -n quizdojang-backup <이름>'`.

## 13. 운영자 메뉴(ops.bat)가 ssh 로 실 서버에 하는 일 (R137 · 2026-12-02)

**계정 · 제보 · 예외 = 실 서버(노트북) · 개발 = 이 PC.** 옛 메뉴는 작업 PC 의 DATABASE_URL(= 11-30 16:05 에 멈춘 옛 Docker 사본)을 보고 있어서 실 서버에 아무 일도 안 했다.
길: `ssh quizdojang 'cd /srv/quizdojang/current && sudo -u quiz node --env-file=.env scripts/remote-run.mjs <base64>'` — 인자(닉네임 · 메모의 한글 · 일본어 · 따옴표)는 JSON → base64 로 넘긴다(cmd · ssh · 원격 셸을 그대로 지남 · 시험함). 부를 수 있는 스크립트는 remote-run.mjs 의 목록뿐. 닿지 않으면 "서버에 닿지 않음 — 집 망 또는 Tailscale 확인".
바꾸는 메뉴는 ① 보여 주기 ② y ③ 노트북 백업(6시간 안 덤프가 없으면 `sudo quizdojang-backup ops`) ④ 실행.

| 메뉴 | 전(R136 까지) | 후(R137) |
|---|---|---|
| 4 상태 | 작업 PC Docker · 3000 · 터널 로그 | 노트북 `timeout 40 sudo quizdojang-status` + 이 PC 개발 서버 한 줄 |
| 5 계정 목록 | 작업 PC 사본 DB | 노트북 `accounts-list.mjs`(딱지 표시 · 봇 딱지는 수만) |
| 6 포인트 주기 | 사본 DB + 사본 백업 | 노트북 `points-grant.mjs`(보여 주기 = `accounts-list.mjs --show`) |
| 7 비밀번호 초기화 | 사본 DB · 문구 "0000"(옛것) | 노트북 `reset-password.mjs <아이디>` → 무작위 6자 |
| 8 · 13 제보 보기 | 사본 DB | 노트북 `reports-report.mjs --no-bots [--all]`(예외 사람 제보는 "(예외)") |
| 9 문제 평가 보고 | 사본 DB | 노트북 `feedback-report.mjs --no-bots` |
| 10 제보 처리 · 11 평가 채택 | 사본 DB | 노트북 `reports-handle.mjs` · `feedback-adopt.mjs` |
| 12 DB 백업 | 사본 DB 덤프 | 노트북 `quizdojang-backup ops` → `scp` 로 backups/server/ |
| 14 로그 | 작업 PC tmp/ops 로그(메모장) | 노트북 `journalctl -u quizdojang` · `-u cloudflared` 마지막 40줄 |
| 19 백업 정리 | (그대로) | 이름만 "이 PC 사본 DB 백업 정리" |
| 21 지인 표시 | 사본 DB | 노트북 `friend-set.mjs` |
| **22 예외 · 봇 딱지(새)** | — | 노트북 `stat-exclude.mjs`: 아이디 또는 닉네임 → 계정 보기 → 1 예외 · 2 봇 · 3 떼기 → 메모 → y / 목록(예외만 · 봇까지) |
| 1~3 · 15~18 · 20 | | 그대로(1~3 은 안내만 · 15~18 · 20 은 이 PC) |

**통계에서 빼는 사람 = `accounts.stat_exclude` 에 값이 있는 사람(봇 · 예외)** — 실 서버는 아이디 모양을 보지 않는다. 예외 = 통계에서만 뺌(포인트 · 띠 · 제보 · 채택은 그대로) · 봇 = 그에 더해 포인트 주기 · 채택 거절. 딱지를 떼면 지난 기록도 다시 통계에 든다. 정본: shared/src/statExclude.ts.

## 14. 관리 페이지 admin.quizdojang.com (R147 2부 · 2026-12-10)
- 정본은 `docs/32-ADMIN.md`(구조 · 화면 · API · 권한 · 설치 순서 · 깐 뒤 확인 · 되돌리기 · 암호를 잊었을 때).
- 서버 PC 에 깔리는 것: 사용자 `quizadmin` · `/etc/quizdojang/admin.env` · `/var/lib/quizdojang-admin` · `quizdojang-admin.service` · `quizdojang-backup-admin.service` · `/usr/local/bin/quizdojang-admin-helper`(status-json · backups-json · wake-desktop) · `/etc/sudoers.d/quizdojang-admin` · DB 역할 `quiz_admin` · 게임 `.env` 에 `ADMIN_INTERNAL_SECRET` · `ADMIN_HOSTNAME` · 터널 규칙 한 덩이(admin → 4040) · `~quizadmin/.ssh/authorized_keys` 에 데스크탑 일꾼 열쇠 한 줄(command= 강제) · ★ R148: `/etc/ssh/sshd_config.d/00-quizdojang.conf` 의 `AllowUsers` 에 `quizadmin`(11-admin.sh 가 멱등으로 더함 · `sshd -t` 뒤 reload · `REMOVE=1` 이 뺌) · admin.env 에 웹 푸시 VAPID 열쇠 셋(`ADMIN_VAPID_PUBLIC` · `ADMIN_VAPID_PRIVATE` · `ADMIN_VAPID_SUBJECT` — 있으면 그대로) · 표 `admin_alerts` · `admin_push_subs` · `admin_settings`(0050).
- ops.bat 의 실 서버 메뉴(옛 4~14 · 21 · 22)는 이 페이지로 옮겼다 — 관리 페이지가 안 열릴 때 예비 길 = `node scripts/ops.mjs --fallback`(13절의 ssh 길 그대로).
