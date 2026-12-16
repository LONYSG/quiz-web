# 데스크탑에서 개발(MAIN) 돌리기 — 설치 순서

2026-12-05 설계 창이 씀. 찬종: "큰 변경은 데스크탑(램 32GB)에서 개발만 하고, 내용 정리는 노트북에서."

이 문서는 노트북의 저장소 구성을 보고 쓴 것이고, **데스크탑에서 직접 해 본 것은 아닙니다**(WSL 안 Docker 길은 12-05 에 새로 정한 것 · 처음 해 보는 길). 막히는 단계가 있으면 그 화면의 글을 그대로 설계 창에 붙여 주세요.

**★★ 2026-12-09 밤 — 설계는 작업 노트북 · 작업 창(MAIN · GEN · VERIFY · gpt)은 데스크탑(찬종: "램 문제도 없고 폰 핫스팟이라 가끔 끊기는데 … 모든 작업 이제 데스크탑에서" · "설계는 이 노트북으로 하고 작업만 데스크탑에서")**
- 작업 노트북 = 설계 창(찬종이 말하는 곳 · 지시서 · 실 반영 · 사진 확인)과 영상 창. 데스크탑 = MAIN · GEN · VERIFY · gpt(Codex). 설계 창이 데스크탑의 창을 원격으로 띄우고(`QuizMain` · `QuizGen` · `QuizVerify`) 끝은 git 으로 받는다 → 핫스팟이 끊겨도 작업은 집에서 계속 돈다. 찬종이 직접 보고 싶으면 원격 데스크톱으로 들어가면 그 창들이 그대로 있다.
- 아래 "한눈에" 표와 "데스크탑에는 실서버 접속 설정을 넣지 않습니다"는 **옛 것**이다: 12-09 에 데스크탑 전용 열쇠(`quiz-desktop-to-server`)를 실서버에 등록했다(찬종 "넣는다") → 데스크탑에서 `ssh quizdojang`(Tailscale) · `quizdojang-lan`(집 안)이 된다 = GEN 굴 5435 · ops.bat 이 노트북과 같은 이름으로 돈다. 노트북 열쇠와 따로라 한쪽만 끊을 수 있다. 실 반영(`quizdojang-deploy`)은 설계 창이 노트북에서 그대로 한다.
- 데스크탑에 원래 있던 것: `.env` · 그림 자산 · 개발 DB · Codex(로그인됨) · Playwright. 없는 것: ffmpeg · 호스트 psql/docker(= `wsl docker` · `scripts/docker-bin.mjs`). 안 옮긴 것: `backups/`(2.2GB · 실 백업은 서버에) · 끝난 판의 판정 원본.
- **작업 창 기록**(12-09 찬종 "시작할 때, 끝날 때 로그 잘 남겨서 파악이 용이하게"): 데스크탑 저장소의 `.claude/settings.local.json`(git 밖) 훅이 `scripts/worker-log.mjs` 를 부른다 → `tmp/main-remote/events.log` 에 한 줄씩 — `[창] 시작`(세션 · 커밋) · `말 받음`(받은 말) · `멈춤`(마지막 커밋 · 안 올린 커밋 수 · 커밋 안 한 파일 수 · 방금 쓴 보고 · Claude 의 마지막 말). 창 이름은 `QUIZ_WINDOW`(main-remote.ps1 · claude4.ps1 이 넣음). 설계 창은 `main-remote.ps1 -Status` 로 세 창 상태 + 기록 끝 12줄을 본다. "멈춤"은 Claude 가 대답을 마칠 때마다 찍힌다(판이 끝났거나 · 물음에서 멈췄거나 · 한도에 걸렸거나 — 마지막 말로 가른다).
- **gpt**(12-09 찬종 "간단한 확인은 노트북에서 · 큰 작업은 데스크탑에서도"): 설계 창이 잠깐 묻는 일은 노트북에서 `node scripts/gpt-run.mjs` 그대로. 큰 묶음(새 카드 차수 등)은 데스크탑 — `tmp\main-remote\gpt-queue.txt` 에 한 줄에 일 하나(`--brief … --out …`)를 적고 `schtasks /run /tn QuizGpt`(러너가 화면 세션에서 제 일꾼 창을 띄운다) · 진행은 `main-remote.ps1 -Status` 맨 아래.
- **데스크탑에서 만든 결과 올리기**: ssh 세션에서는 `git push` 가 안 된다(윈도우 자격 증명 저장소는 화면 세션에서만 열림) → `tmp\main-remote\push.txt`(첫 줄 = 커밋 글 · 둘째 줄부터 올릴 경로) + `schtasks /run /tn QuizPush` · 결과 한 줄이 events.log 에. (이 두 줄이 그 길로 올린 첫 커밋이다.)
- 접속 예비 길: `ssh desktop-ts`(Tailscale 로 바로 · 서버 PC 를 안 거침).
- 기억 폴더: 기준은 노트북(설계). 작업 창도 읽을 수 있게 `scripts/desktop-mem-sync.sh` 로 데스크탑에 한 방향 복사한다(데스크탑 작업 창이 적은 제 메모는 남긴다).
- 지킬 것: **화면 검사는 한 PC 에서 한 번에 하나** — MAIN 과 화면 검사를 하는 VERIFY 를 데스크탑에서 같이 돌리지 않는다(카드 판정 VERIFY 는 같이 돌아도 된다). 집 전기 · 인터넷이 멈추면 작업 창이 다 멈춘다 → 노트북에서도 돌릴 수 있게 저장소 · DB 는 그대로 둔다.

**★ 원격(2026-12-09 · 찬종 "노트북 세션에서 언제든 요청해서 실행시키고 싶은데" — 아래 12-05 의 "원격은 하지 않기로"를 바꿈)**
- 설계 창(작업 노트북)이 데스크탑의 MAIN 을 시작 · 확인 · 중지한다. 길: 작업 노트북 → 서버 PC(늘 켜짐 · Tailscale) → 집 안 주소의 데스크탑(`ssh desktop` · 열쇠로만 · 비밀번호 접속 꺼 둠 · 데스크탑에는 실서버 접속 설정을 넣지 않는다 — 한 방향).
- 데스크탑에 깐 것: OpenSSH 서버(윈도우에 든 2019년 판은 이 PC 에서 말없이 꺼져서 지우고 마이크로소프트 Win32-OpenSSH 10.4 를 깖 · `C:\Program Files\OpenSSH` · 설정 `C:\ProgramData\ssh\sshd_config`) · 방화벽 22 · 절전 끔 · 예약 작업 `QuizMain`.
- **작업 창 띄우기** = `scripts/main-remote.ps1`(예약 작업 `QuizMain` · `QuizGen` · `QuizVerify` — 할 말 파일은 `prompt-<창>.txt` · `-Stop -Window <창>` · 창마다 하나씩) · 아래는 MAIN 으로 적었으나 세 창이 같다(예약 작업이 **로그인된 화면 세션**에서 돌림 → 찬종이 `claude4.bat Main` 을 누른 것과 같은 창이 화면에 뜬다 · 크롬 · WSL Docker 가 평소와 같다). 할 말은 `tmp\main-remote\prompt.txt`(없으면 "ai-out/briefs/main.md 읽고 진행") · 이미 떠 있으면 새로 띄우지 않는다 · `-Status` · `-Stop`. 노트북에서 보내는 법 = `scripts/desktop-ps.sh <ps1>`.
- **원격 부팅 · 끄기(12-09 20:31 해 봄)**: 끄기 = `ssh desktop "shutdown /s /t 5"` · 켜기 = 서버 PC 에서 `quiz-wake 74:56:3c:ca:6c:7e`(`ops/server/wake.py` · 매직 패킷 · 서버 PC 는 무선 · 데스크탑은 유선 · 같은 공유기) → 신호 뒤 20초쯤에 22번 문이 열림. BIOS(기가바이트 B650M K)는 Settings \ Power 의 ErP = Disabled 그대로(바꾼 것 없음 · Wake on LAN 항목은 따로 없음) · 윈도우 랜카드 "매직 패킷으로 깨우기" 켬 · 빠른 시작 끔(`powercfg /hibernate off`).
- **자동 로그인**(netplwiz · 찬종이 직접 · 체크 칸이 안 보여 `PasswordLess\Device\DevicePasswordLessBuildVersion = 0` 을 넣음) → 깨운 뒤 사람이 없어도 바탕 화면까지 들어가고 sshd 도 저절로 켜진다. 그래서 끈 상태에서도 설계 창이 깨워서 MAIN 을 띄울 수 있다.
- 부팅 뒤 WSL 은 멈춰 있다(Stopped) — `main-remote.ps1` 이 띄우기 전에 보이지 않는 `wsl -e sleep infinity` 로 깨워 붙잡고 DB healthy 를 기다린다(우분투 창을 열어 둘 필요 없음).
- 겪은 것: ① 윈도우에 든 OpenSSH 를 지운 뒤 **재부팅 없이** 새 판을 깔았더니, 다음 재부팅 때 옛 판 지우기가 마무리되며 같은 이름(sshd) 서비스 등록을 같이 지웠다 → 새 판을 `msiexec /x` 로 지우고 다시 깔아 풂(설정 · 열쇠는 `C:\ProgramData\ssh` 에 남음). ② `ssh-keygen -A` 를 손으로 돌리면 호스트 열쇠 권한이 틀어져 sshd 가 열쇠를 못 읽는다 → 지우고 서비스 재시작.
- 12-09 에 해 본 것: 접속 · 비밀번호 접속 거절 · 시험 문장으로 창 띄우기 → 그 창이 node · git · WSL docker 를 읽어 파일에 적음 → 중지. 원격 부팅 뒤에도 같은 시험 통과(DB healthy · 5434 · 크롬 자리 · 창을 닫아도 sshd 그대로). **긴 판(R147)은 아직 원격으로 돌려 보지 않았다.**

**쓰는 때(찬종 12-05)**: 기본은 노트북(작업 PC)에서 MAIN 을 돌린다. 데스크탑은 **정말 큰 판이고 찬종이 집에 있을 때만** 쓴다. 원격으로 켜서 돌리는 것(깨우기 신호 + 화면 없이 실행)은 이야기만 하고 하지 않기로 했다. 12-05 에 이 문서대로 설치해 개발 서버에서 문제가 뜨는 것까지 확인했고, R139 가 첫 판이다.

## 한눈에

| 컴퓨터 | 하는 일 |
|---|---|
| 데스크탑 | MAIN 창만 (개발, 봇 시험, 화면 검사) |
| 노트북 | 설계 창, GEN, VERIFY, 영상, 실서버 반영 |
| 서버 노트북(우분투) | 실제 사이트. 지금 그대로 |

세 컴퓨터는 GitHub로만 주고받습니다. 데스크탑에는 실서버 접속 설정을 넣지 않습니다.

걸리는 시간은 내려받기 포함 1~2시간쯤입니다.

---

## 먼저 알아 둘 것 — 이 데스크탑은 Docker Desktop 이 안 깔립니다

데스크탑은 **Windows 10 IoT Enterprise LTSC 2021 (21H2 · 빌드 19044)** 입니다. Docker Desktop 은 더 새 윈도우(22H2)를 요구해서 설치를 거부합니다. 윈도우 업데이트로는 풀리지 않습니다.

그래서 **WSL 2(윈도우 안의 리눅스) 안에 Docker 를 직접 설치**합니다. 빌드 19044 는 WSL 2 를 지원합니다.

저장소의 DB 도구는 Windows 에 `docker` 가 없으면 저절로 WSL 안의 Docker 를 부릅니다(`scripts/docker-bin.mjs` · 12-05 설계 창이 넣고 노트북에서 두 길 모두 시험함). 데스크탑에서 `git pull` 만 하면 됩니다.

## 1. 프로그램 설치 (데스크탑)

### 1-1. Git · Node · Chrome · Claude Code

| 프로그램 | 받는 곳 | 확인 |
|---|---|---|
| Git | git-scm.com | `git --version` |
| Node.js 22 이상 (LTS) | nodejs.org | `node -v` 가 v22 이상 |
| Chrome | 보통 이미 있음 | 기본 자리(`C:\Program Files\Google\Chrome`)에 설치돼 있어야 화면 검사가 찾습니다 |

노트북은 Node v22.18, Git 2.45 를 씁니다. 같은 큰 번호면 됩니다. Claude Code 도 설치하고 노트북과 같은 계정으로 로그인합니다.

### 1-2. WSL 2 + 우분투

PowerShell 을 **관리자 권한**으로 열고:

```
wsl --install -d Ubuntu
```

끝나면 재부팅합니다. 다시 켜면 우분투 창이 저절로 떠서 **아이디와 비밀번호를 새로 만들라**고 합니다(이 리눅스 안에서만 쓰는 것 · 비밀번호는 칠 때 화면에 안 보이는 것이 정상).

그다음 PowerShell(관리자)에서 한 번 더:

```
wsl --update
wsl -l -v
```

마지막 줄의 표에서 Ubuntu 의 VERSION 이 **2** 면 됩니다. 1 이면 `wsl --set-version Ubuntu 2` 를 칩니다.

"가상화가 꺼져 있다"는 오류가 나오면 메인보드 설정(BIOS)에서 가상화를 켜야 합니다. 메인보드나 CPU 이름을 설계 창에 알려 주세요.

### 1-3. 우분투 안에 Docker 설치

시작 메뉴에서 **Ubuntu** 를 열고 아래를 한 줄씩 붙여 넣습니다(비밀번호를 물으면 1-2 에서 만든 것).

```
printf '[boot]\nsystemd=true\n' | sudo tee /etc/wsl.conf
```

PowerShell 에서 `wsl --shutdown` 을 한 번 치고, Ubuntu 를 다시 엽니다. 이어서:

```
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
```

Ubuntu 창을 닫았다 다시 열고 확인합니다.

```
docker run --rm hello-world
```

"Hello from Docker!" 가 보이면 됩니다. 그다음 **PowerShell 에서도** 되는지 봅니다.

```
wsl docker version
```

Client 와 Server 두 묶음이 다 나오면 준비 끝입니다.

### 1-4. 알아 둘 것

- 긴 판을 돌리는 동안 **Ubuntu 창을 하나 열어 둡니다**(최소화해도 됨). 창이 하나도 없으면 윈도우가 리눅스를 재워서 DB 가 같이 꺼질 수 있습니다.
- 컴퓨터를 다시 켠 뒤에는 Ubuntu 창을 한 번 열고 `npm run db:up` 을 다시 칩니다.
- 메모리는 따로 제한하지 않아도 됩니다(32GB 라 기본값으로 충분).

## 2. 저장소 내려받기

**노트북과 같은 자리(`C:\work\quiz-web`)에 두는 것을 권합니다.** 지시서와 기록에 이 경로가 자주 나옵니다.

```
mkdir C:\work
cd C:\work
git clone https://github.com/LONYSG/quiz-web.git
cd quiz-web
npm install
```

처음 `git push` 할 때 GitHub 로그인 창이 뜨면 노트북과 같은 계정으로 로그인합니다. 이름표도 한 번 넣습니다(노트북에서 `git config user.name` · `git config user.email` 을 쳐서 나오는 값 그대로).

```
git config user.name "노트북과 같은 이름"
git config user.email "노트북과 같은 메일"
```

## 3. GitHub 에 없는 것 세 가지를 노트북에서 옮기기

비밀값과 큰 그림 파일은 저장소에 올라가지 않습니다. USB 나 집 안 공유 폴더로 직접 옮깁니다(메신저·메일·클라우드에 올리지 않습니다).

| 노트북의 것 | 데스크탑의 같은 자리에 | 크기 |
|---|---|---|
| `C:\work\quiz-web\.env` | `C:\work\quiz-web\.env` | 작음 |
| `C:\work\quiz-web\.env.dev` | `C:\work\quiz-web\.env.dev` | 작음 |
| `C:\work\quiz-web\assets\emoji\` 안의 폴더들 | 같은 자리 | 23MB |
| `C:\work\quiz-web\assets\minigame\` 안의 폴더들 | 같은 자리 | 159MB |
| `C:\work\quiz-web\backups\quizweb_dev-20261205-desktop.dump` (4번) | `C:\work\quiz-web\backups\` | 195MB |

`.env` 두 파일은 열어 보거나 고치지 않고 그대로 복사하면 됩니다.

## 4. 개발용 DB 옮기기

문제·미니게임·이모티콘 데이터가 있어야 봇 시험과 화면 검사가 돕니다. 노트북의 개발용 DB 를 통째로 떠서 데스크탑에 붓습니다.

덤프는 12-05 에 설계 창이 만들어 뒀습니다: 노트북의 `C:\work\quiz-web\backups\quizweb_dev-20261205-desktop.dump`(약 195MB). 이 파일을 데스크탑의 `C:\work\quiz-web\backups\` 폴더로 옮깁니다(폴더가 없으면 만듭니다).

나중에 새로 뜰 때는 노트북에서 `$env:DB_NAME = "quizweb_dev"; npm run db:backup` 을 칩니다.

**데스크탑에서** (`git pull` 을 먼저 하고 · Ubuntu 창을 하나 연 상태로):

```
npm run db:up
npm run db:restore -- backups\quizweb_dev-20261205-desktop.dump
npm run db:migrate
npm run db:dev-init
npm run db:test-init
```

| 줄 | 하는 일 |
|---|---|
| `db:up` | DB 컨테이너를 켭니다(처음엔 내려받느라 몇 분) |
| `db:restore` | 덤프를 기본 DB(`quizweb`)에 붓습니다 |
| `db:migrate` | 저장소의 최신 구조로 맞춥니다 |
| `db:dev-init` | 개발 서버가 쓰는 `quizweb_dev` 를 만듭니다 |
| `db:test-init` | 검사가 쓰는 `quizweb_test` 를 만듭니다 |

`db:restore` 는 "덮어쓴다"는 경고를 보여 줍니다. 데스크탑은 빈 DB 라 괜찮습니다.

## 5. 되는지 확인

```
npm run typecheck
npm run build
npm run dev
```

브라우저에서 `http://localhost:3001` 을 열어 첫 화면이 뜨고, 방을 만들어 문제가 나오면 준비 끝입니다. 확인 뒤 창에서 Ctrl+C 로 끕니다.

3001 이 "이미 쓰는 중"이나 "권한 없음"으로 안 열리면 그 글을 설계 창에 붙여 주세요(노트북에서도 같은 일이 있어서 고친 적이 있습니다).

## 6. MAIN 돌리기

데스크탑의 `C:\work\quiz-web` 에서 Claude Code 를 열고 **노트북에서 쓰던 MAIN 명령을 그대로** 넣습니다. 지시서(`ai-out/briefs/main.md`)는 저장소에 들어 있어서 따로 옮길 것이 없습니다.

시작 전에 한 줄만 먼저 칩니다. 노트북에서 고친 지시서를 받아 오는 줄입니다.

```
git pull
```

## 지킬 것

1. **MAIN 은 한 번에 한 컴퓨터에서만.** 데스크탑에서 돌리는 동안 노트북에서 MAIN 을 열지 않습니다. 설계 창·GEN·VERIFY 는 노트북에서 평소대로 돌려도 됩니다.
2. **데스크탑에서 실제 사이트를 켜지 않습니다.** `npm run dev`(3001, 개발용)만 씁니다. `ops.bat` 의 실서버·터널 메뉴, `npm run dev:tunnel`, `scripts/play.mjs` 는 쓰지 않습니다. 실제 사이트는 서버 노트북에서만 돕니다.
3. **실서버 반영은 지금처럼 노트북의 설계 창이 합니다.** 데스크탑에서 "R○○○ 끝"이 나오면 노트북 설계 창에 그 말을 전해 주시면 됩니다. 보고와 사진은 GitHub 로 넘어옵니다.
4. 데스크탑을 **절전으로 재우지 않습니다.** 긴 판을 돌리는 동안 Windows 설정의 전원에서 "절전 안 함"으로 둡니다. 모니터만 꺼지는 것은 괜찮습니다.
5. 데스크탑의 DB 는 개발용 사본입니다. 지워져도 4번을 다시 하면 됩니다. 실제 계정·기록은 서버 노트북에만 있습니다.

## 병렬 검사 (R145 · 데스크탑 32GB)

- 화면 검사를 여러 개 같이 돌릴 때만 `--parallel` 을 붙입니다. 예: `node scripts/ui-check.mjs --catalog --env every --engine chromium --parallel` 와 `… --engine webkit --parallel` 를 두 창에서 같이.
- 실행마다 포트 · 검사 서버 · 검사 DB 사본(`quizweb_test_p3101` 처럼)을 따로 씁니다. 끝나면 자기 것만 치웁니다. 강제로 끝나 DB 사본이 남아도 다음에 같은 포트를 쓰는 실행이 지웁니다.
- 넷까지 같이 돌려도 결과가 혼자 돌린 것과 같았습니다(docs/30 §8). 노트북에서는 붙이지 않습니다(하나씩).
- 여러 개를 줄 세워 넷씩 돌리려면 `scripts/ui-check-queue.sh <일 파일>`(한 줄 = 이름|ENV|인자 · docs/30 §8).

## 다음부터 (큰 판을 새로 돌릴 때)

| 순서 | 어디서 | 할 일 |
|---|---|---|
| 1 | 노트북 | 설계 창이 지시서를 쓰고 올림 |
| 2 | 데스크탑 | `git pull` → MAIN 명령 |
| 3 | 데스크탑 | 멈춰 있으면 같은 명령 한 번 더 |
| 4 | 노트북 | 설계 창에 "R○○○ 끝" → 확인 뒤 실서버 반영 |

개발용 DB 는 문제가 크게 늘었을 때(GEN 이 새 카드를 많이 실은 뒤)만 4번으로 다시 옮기면 됩니다. 평소에는 그대로 써도 됩니다.

## 안 옮겨도 되는 것

- 서버 접속(`ssh quizdojang`): 노트북에만 둡니다.
- `tmp\`, `node_modules\`, 영상 작업 폴더: 필요 없습니다.

## gpt(Codex) 설치 — 2026-12-06(R143 부터 MAIN · VERIFY 가 gpt 사진 검수를 직접 부름)

데스크탑 PowerShell 에서 차례로(노트북과 같은 판 0.173.0):

```
npm install -g @openai/codex@0.173.0
codex login
codex exec --skip-git-repo-check "OK 라고 한 줄만 답해"
```

- `codex login` 은 브라우저가 열리면 노트북에서 쓰는 것과 **같은 ChatGPT 계정**으로 로그인합니다. 로그인 파일(`%USERPROFILE%\.codex\auth.json`)은 복사하거나 저장소에 넣지 않습니다.
- 마지막 줄이 "OK" 를 돌려주면 끝입니다. 모델은 러너(`scripts/gpt-run.mjs --model astra`)가 정하므로 따로 설정하지 않아도 됩니다.
- 러너는 일이 생기면 최소화된 새 창(`gpt-run.bat`)을 띄워 돌립니다 — 그 창은 닫지 않습니다.

## 데스크탑 일꾼 QuizAgent (R147 2부 · 2026-12-10 · docs/32 2-6)
- `scripts/desktop-agent.ps1` — 로그인된 화면 세션에서 1분마다(로그온 때도): 상태(켜진 지 · 메모리 · 디스크 · WSL DB · Main/Gen/Verify 창 · events.log 끝 30줄 · gpt 줄)를 서버 PC 로 넣고, 관리 페이지가 쌓은 할 일(shutdown · restart · open/close Main|Gen|Verify — 그 밖은 버림)을 받아 실행 · 결과는 곧바로 한 번 더 보냄.
- 등록: `powershell -File scripts\main-remote.ps1 -RegisterAgent`(따로 — `-Register` 도 끝에 같이 부른다). 12-10 이 PC 에 등록함.
- 길: `tmp\main-remote\agent.json` — 없으면 쉰다(지금). 실 서버로 = `{"mode":"ssh","host":"quizdojang-lan","user":"quizadmin","key":"C:\Users\pcj\.ssh\quiz_agent_ed25519"}`(이 일만 하는 열쇠 — 지금 데스크탑의 실서버 열쇠 quiz-desktop-to-server 는 쓰지 않는다 · 만드는 순서 docs/32 7절). 시험 = `{"mode":"local","dataDir":"tmp/r147/agent-data","dry":true}`.
- 기록: `tmp\main-remote\agent.log`. 시험 결과: `tmp/r147/agent-test.md`.

## 한도 지킴이 QuizWatch (12-11 찬종 "한도 돌아오면 알아서 이어서" · docs/27 §17 · R150 다짐)
- **무엇**: `scripts/limit-watch.ps1` · 예약 작업 `QuizWatch`(15분마다 + 로그온 때 · 창 없는 콘솔) · 기록 `tmp\main-remote\limit-watch.log` · 상태 `tmp\main-remote\limit-watch-state.json`(창마다 status · retryAt · resetAt · lastRestart · pending — 일꾼이 관리 페이지로 보냄) · 미리 보기 `-DryRun`(아무것도 안 쓰고 창마다 판단을 한 줄씩).
- **무엇을 보나**: 창(Main · Gen · Verify · Design · ★ R151 Video)이 떠 있고(pid + 시작 시각 — 옛 번호를 다른 프로그램이 다시 받은 것을 가른다) 그 창의 **지금 세션 기록**(events.log 의 그 창 "시작 · 세션 <id>" 줄 가운데 창이 뜬 뒤 것 → 없으면(훅 줄이 빠짐) 창이 뜬 뒤 쓰인 기록 가운데 `agent-name` 이 그 창인 것)의 끝 4MB 에서 **하네스 한도 알림**(`"model":"<synthetic>"` + "You've hit your 5-hour limit · resets 12:50am (Asia/Seoul)") 뒤에 진짜 모델 대답이 없고 · 기록이 8분 넘게 안 바뀜.
- **★ Claude Code 가 스스로 이어 간다(R150 에 12-09 기록 넷으로 잼)**: 한도 알림 바로 뒤에 "Usage limit reached · set to continue automatically at 12:50am" 줄이 붙고, 그 시각이 되면 **같은 세션이 스스로** "Usage limit reset · Continuing automatically" 로 이어 갔다(12-09 Main · Verify 둘 다 15:51 UTC). 그래서 지킴이는 그 세션을 죽이지 않는다:
  - 자동 이어 하기가 걸려 있으면 → **리셋 시각 + 20분까지 기다린다** · 그때도 안 이어 갔으면 닫고 다시 띄운다.
  - 자동 이어 하기 줄이 없으면 → 리셋 시각(+2분)까지 기다렸다가 닫고 다시 띄운다.
  - 리셋 시각을 못 읽으면(글 꼴이 다름) → 곧바로 닫고 다시 띄운다(예전 규칙) · 아직 한도면 30분마다 다시.
  - 닫기 전에 events.log 에 "limit-watch: restarting …" 을 먼저 적는다(관리 페이지가 그 짧은 틈을 "창 꺼짐" 알림으로 보내지 않게) · 띄우기 = `scripts\limit-watch\resume-<창>.txt` → `prompt-<창>.txt` → `schtasks /run /tn Quiz<창>` · 20초 뒤 떠 있나 본다 → 안 떴으면 다음 번(30분 뒤)에 **닫기 없이 다시 띄운다**(예전에는 창이 없으면 그냥 지나쳐 영영 안 떴다).
  - 이어 하기 글 파일이 없으면 **닫지 않는다**(닫은 뒤에 못 띄우는 일이 없게).
  - 이어 간 것을 보면 "limit-watch: going again …" 한 줄 → 관리 페이지 상태가 한도에서 도는 중으로.
- **★ R158 ③ "스스로 멈춘 창"(12-16 22:28 Main · Gen — 두 창이 2시간 넘게 산 채 멈춤 · 설계가 손으로 다시 띄움)**: 그날 두 창 기록에는 하네스 한도 알림(`"model":"<synthetic>"`)이 **아예 없었다**. 대신 하네스가 사용자 줄로 "[Usage limit reached; a short grace allowance remains … end by telling the user …]"(유예 알림)를 넣었고, 창이 스스로 "사용량 한도에 걸려 멈췄습니다"라고 정리하고 턴을 끝냈다 → 옛 판정(`Get-Limit`)은 볼 것이 없어 지나쳤다. 실제 기록 다섯에서 본 꼴 셋: ① 유예 알림 → 창이 멈춤 → "set to continue automatically" 줄 → 스스로 이어 감(12-04 3a822e48 — 건드리면 안 됨) ② 유예 알림 → 창이 멈춤 → 아무것도 안 걸림(12-16 1e428d84 Main · 79c9c000 Gen — 이번에 잡을 꼴) ③ 유예 알림 → 하네스 한도 알림(12-09 · 12-16 설계 — 옛 판정이 잡음).
  - 판정(`Get-SelfStop` · **Main · Gen · Verify 만** — `-RoundPrefix Main=R,Gen=G,Verify=V`): 기록 끝 4MB 에 진짜 유예 알림 줄(`"type":"user"…"message":{"role":"user","content":"[Usage limit reached;` — 도구 결과 안에 인용된 글은 따옴표가 `\"` 라 안 걸림)이 있고, 그 뒤에 **모두**: 하네스 한도 알림 없음(있으면 옛 길) · "continue automatically" / "limit reset" / "[Earlier usage-limit notes no longer apply" 줄 없음 · 마지막 진짜 줄(사용자 줄 또는 Claude 답 줄)이 **Claude 답 + `stop_reason: end_turn`**(턴 끝 = 다음 입력을 기다림 · 도구 결과 · 새 말 · 걸린 도구 부름 · 찬종에게 묻는 중이면 아님) · 알림 뒤 창의 말에 "한도"(또는 usage limit) · **마지막 기록 줄 시각에서 15분 넘게 조용**(파일 시각이 아님 — 시각 없는 메타 줄이 몇 시간 뒤에 다시 쓰여 1e428d84 는 파일 시각 00:17 · 마지막 줄 22:29) · 그 창이 뜬 뒤 "<R|G|V><번호> 끝" 커밋 없음(`scripts/limit-watch/round-done.mjs` — PowerShell 5 는 한글 git 글이 깨져 node 로 봄 · 못 가리면 끝난 것으로 보고 둠).
  - 다 맞으면 "리셋 시각을 못 읽은 한도"와 같은 길: 곧바로 닫고 이어 하기 글로 다시 띄움(30분 틈 그대로) · 아직 한도면 새 세션이 하네스 알림(리셋 시각 있음)을 받아 옛 길이 기다린다. 기록 · events 줄에 "stopped itself on the grace notice".
  - "마지막 말에 한도"가 아니라 "알림 뒤 말 가운데 한도"로 본 까닭: 12-16 Main 의 마지막 말은 한도 말 뒤에 온 배경 검사 알림에 답한 표("1단계 재기가 끝났지만…")라 마지막 말만 보면 놓친다.
  - 시험(마른 돌리기만 · 진짜 창 닫기/띄우기 없음): `tmp/r158/lw/run.ps1` — 진짜 기록에서 떠낸 가짜 기록 12꼴(12-16 Main · Gen = 다시 띄움 / 10분만 조용 · 끝 커밋 있음 · 12-04 자동 이어 하기 · 도구 결과가 뒤에(일하는 중) · 찬종에게 묻는 중 · 알림 뒤 한도 말 없음 · 유예 알림 없음(쉼) · 인용만 · 하네스 알림(옛 길) · 목록 밖 창 = 그대로) + 상태 · 할 말 파일 안 씀 + 진짜 창 · 지킴이 상태 그대로 = 17칸 걸림 0(`tmp/r158/lw/result.txt`) · 진짜 창에 `-DryRun` = 오판 0.
- **gpt**: gpt-run 은 한도를 state `limit` 로 적고 그 일을 줄에 남긴 채 일꾼을 끝낸다 → 지킴이가 `node scripts/gpt-run.mjs --kick --min 30` 으로 "일꾼 없음 · 줄 맨 앞이 limit · 멈춘 지 30분"이면 일꾼을 다시 띄운다(같은 일 · 풀릴 때까지 · 한도가 아닌 실패는 줄에서 빠지므로 안 건드림).
- **잡는 글**(`$LIMIT`): hit your … limit(5-hour · weekly · Opus) · usage limit · limit reached/exceeded · rate limit · out of extra usage · quota exceeded. 리셋 시각을 읽는 꼴 = "resets 12:50am" · "resets 3pm" · "resets Dec 15, 9am". 실제 주간 한도 글은 아직 본 적 없음(과거 기록 97개에 한도 알림은 5시간 한도 넷뿐 — R150) — 주간 글이 다른 꼴이면 "못 읽음"으로 곧바로 · 30분마다 다시 해 본다(해는 없다 · 새 세션이 곧바로 멈춤).
- **시험**: `-Windows A,B -StateDir <폴더> -SessionDir <폴더> -TaskPrefix QuizProbeLW -FakeNow <시각> -ResumeDir <폴더> -GptDir <폴더> -NoGpt -SettleSec n`(기본값 = 진짜 · QuizWatch 는 인자 없이 부른다). R150 시험 = `tmp/r150/lw-test.ps1`(시험 창 둘 · 가짜 세션 기록 · 22줄) · 표 `tmp/r150/limit-watch.md`.
- **★ 영상 창도 본다(R151 D)**: 예약 작업 `QuizVideo`(그대로) → `C:\work\quiz-video\video-wt.bat` → **`scripts\main-remote.ps1 -Window Video`**(다른 창과 한 방식): 제 터미널 사본 `C:\Tools\WT-Video` · `tmp\main-remote\state-Video.json`(pid · 시작 · 할 말 · 명령 · 터미널 pid) · events.log "[Video] 시작 · 띄우개 · --continue · 할 말: …"(영상 폴더에는 작업 창 훅이 없어 띄우개가 적는다) · 할 말 = `prompt-Video.txt` 가 있으면 `claude --continue '<그 말>'` · 없으면 `--continue` 만(예전과 같음 · 그 폴더 세션 기록이 없으면 `--name Video`) · 모델 Fable 5.2(video.bat 과 같음) · git · WSL 은 안 건드림. 지킴이 창 목록 기본값에 Video · 세션 기록 폴더 = `C--work-quiz-video`(세션 번호 줄이 없으므로 그 폴더에서 창이 뜬 뒤 쓰인 가장 새 기록) · 이어 하기 글 `scripts\limit-watch\resume-Video.txt`(영상 창의 일은 그 창의 기억 · 상태 메모가 정본 · 하던 것을 이어 한다는 것만). `-Status` · `-Stop -Window Video` · 일꾼 · 관리 [작업] 다섯째 줄 "영상"(열기 · 닫기 · 이어 하기 없음). 띄우개가 없으면 video-wt.bat 은 예전 길(바탕 터미널 + video.bat). 두 bat 의 전후 글 `tmp/r151/video-launcher.md` · 시험 `tmp/r151/lw-video-test.ps1`(시험 창 QuizProbeVideo · `-StateDir -Fake -SessionDir`) · 표 `tmp/r151/lw-result.txt`.

## 설계 이식 — 2026-12-10 (찬종 "설계도 데스크탑으로 · 모든 작업은 데스크탑에서만")
- **설계 창**: `schtasks /run /tn QuizDesign` → `scripts/main-remote.ps1 -Window Design` 이 Windows Terminal 안에 `claude --model claude-fable-5-2 --name Design` 을 띄운다(고정 할 말 = 상태 메모 읽고 표 하나 · 다른 말은 `tmp\main-remote\prompt-Design.txt`). 닫기 `-Stop -Window Design` · 상태 `-Status`(네 창).
- **작업 창은 Windows Terminal 로만 · ★ R149 부터 창마다 제 터미널 프로세스**: `main-remote.ps1` 이 창마다 `C:\Tools\WT-<창>` 사본(바탕 = 휴대용 판 `C:\Tools\WindowsTerminal` · 같은 폴더 exe 로 연 창은 한 프로세스에 모이므로 폴더를 나눔 — docs/32 R149 A)에서 띄운다 · 영상 창도 R151 D 부터 같은 길(`video-wt.bat` → `main-remote.ps1 -Window Video` → `C:\Tools\WT-Video` — 위 한도 지킴이 칸). 예전 콘솔(conhost)은 원격 데스크톱 접속 순간 0xc0000409 로 죽는다 — 12-10 13:29 시험: 예전 콘솔 창 둘만 오류 · Windows Terminal 창 둘은 멀쩡(창 크기 바꾸기 포함). 12-10 오전에는 스크립트의 경로 역슬래시가 빠져 예전 콘솔로 떨어지고 있었다(9356ed8b 로 고침).
- **폰**: 데스크탑 `~/.claude/settings.json` 에 `remoteControlAtStartup` · `agentPushNotifEnabled` 를 켬(12-10 · 사본 `settings.json.bak-20261210`). 새로 뜨는 창부터 폰에 보인다. 처음 한 번은 화면에서 `/remote-control` 동의가 필요할 수 있다.
- **QuizAgent 번쩍임**: 1분마다 파란 PowerShell 창이 번쩍이던 것 → `conhost.exe --headless powershell …` 로 등록(12-10).
- **기억 폴더**: 기준 = 데스크탑 `C:\Users\PCJ\.claude\projects\C--work-quiz-web\memory`. 12-10 에 노트북 것을 통째로 복사함. `scripts/desktop-mem-sync.sh`(노트북 → 데스크탑)는 이제 쓰지 않는다.
- **노트북 = 비상용 설계 창**(찬종 12-10 "유사시에 정상화를 위해 백업 느낌으로"): 원격 데스크톱이 안 되거나 데스크탑을 못 쓸 때만. 기억은 `bash scripts/mem-sync.sh push`(설계를 하는 PC 가 기억을 고친 턴 끝에 서버 PC `~/quiz-web-memory/` 로) · `pull`(넘겨받는 PC 가 맨 먼저 · 제 것은 `memory.bak-<때>` 로 남김)로 맞춘다. 노트북으로 넘어왔으면 `git pull` → `mem-sync.sh pull` → 일 → `push`, 데스크탑이 돌아오면 거기서 `pull`. 노트북에는 저장소 · dev DB · 열쇠 · `ssh desktop` · `scripts/desktop-ps.sh` 가 그대로 있다.
- **개발용 DB**: 12-10 15시에 데스크탑 설계 창이 노트북 dev 사본(`backups\quizweb_dev-20261210-133956.dump` · 활성 9,427 · #11231 · G135 까지)을 부음 — `npm run db:dev-init -- --refresh --from <덤프>`(dev 만 지우고 다시 만든다 · `quizweb` · `quizweb_test` 는 그대로). G136 부터 GEN 이 실 DB 다음에 이 dev 에도 싣는다.
- **실 반영**: 데스크탑에서 `ssh quizdojang "sudo quizdojang-deploy <커밋>"` 이 된다(전용 열쇠 · sudo 확인 12-10). git push 는 화면 세션(설계 창)에서 그대로 된다.
- **아직 노트북에 남은 것**: (영상은 12-10 15:36 에 데스크탑 `C:\work\quiz-video` 로 옮김 — 파일 12,032개 · 체크섬 맞음 · `samples\05-remotion-fable` npm 설치 · ffmpeg 9.0.2 · `node_modules` 와 시험 음성 엔진 `voice\_env` 는 안 옮김 · 시험 렌더는 다음 회차 때 · 영상 창 띄우기 = `C:\work\quiz-video\video-wt.bat`(Windows Terminal 안 · 예약 작업 `QuizVideo` 로도 — `schtasks /run /tn QuizVideo`)) · `backups\` 옛 덤프 · 끝난 판의 올리지 않은 audit raw. **데스크탑 gpt(Codex)** 는 12-10 에 됨 — `~/.codex/config.toml` 에 `model = "gpt-6.2-sol"` · `[windows] sandbox = "elevated"` · `[projects.'C:\work\quiz-web']` 의 `trust_level = "trusted"`(관리자 승인 창은 뜨지 않았다 · 옛 설정은 `config.toml.bak-20261210`).
- 데스크탑이 꺼져 있을 때 켜기: 서버 PC 에서 `quiz-wake 74:56:3c:ca:6c:7e`(관리 페이지를 깔면 그 단추로).
