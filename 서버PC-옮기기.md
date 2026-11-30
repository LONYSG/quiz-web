# 서버 노트북으로 옮기기 (임시 서버 · 삼성 300E5A)

2026-11-30 설계 창이 씀. 찬종 님이 하실 것은 **1~4번**입니다(40분~1시간 · 대부분 기다리는 시간). 그 뒤는 설계 창이 작업 PC 에서 원격으로 합니다.

정한 것 — 가볍고 빠르게:
- 운영체제 = **우분투 서버 26.04 LTS**(바탕화면 없는 판 · 켜 놓기만 하는 용도라 화면이 필요 없고 메모리를 적게 씁니다).
- DB 는 Docker 없이 바로 설치 · 게임 서버 · 터널은 전원을 켜면 **저절로 켜지게** 등록합니다.
- 게임 주소(quizdojang.com)는 그대로입니다.

화면 글자는 제가 아는 대로 적었습니다(설치 파일 판에 따라 낱말이 조금 다를 수 있습니다). 표와 다르면 휴대폰으로 찍어 설계 창에 올려 주세요.

## 한눈에 — 하실 일 체크리스트 (위에서부터 차례로 · 자세한 것은 아래 각 절)

- [ ] **준비**(1절): USB(8GB 이상) · 랜선 · 전원 어댑터 · 노트북 안의 남길 파일 옮기기
- [ ] **작업 PC 에서 USB 만들기**(2절): `ubuntu-26.04.1-live-server-amd64.iso` 받기 → Etcher 로 USB 에 굽기 → "포맷" 창은 취소
- [ ] **노트북을 USB 로 켜기**(3절): F2 → Fast BIOS Mode 끔 · USB 를 맨 위로 → F10 저장 → "Try or Install Ubuntu Server"
- [ ] **설치 화면 16단계**(4절 표): 꼭 지킬 것 셋 — ⑧ **LVM 체크 끄기** · ⑪ 이름 `quizdojang` + 비밀번호 적어 두기 · ⑬ **Install OpenSSH server 체크**
- [ ] **Reboot Now → USB 빼고 Enter**
- [ ] **로그인해서 `hostname -I`**(5절) → 나온 `192.168.…` 숫자를 **설계 창에 알려 주기**
- [ ] 노트북은 켜 둔 채 · 덮개 열어 둔 채 두기

여기까지 하시면 끝입니다. 그 뒤 설계 창이 명령 한 줄씩 드릴 때 `!` 로 실행만 해 주시면 됩니다(비밀번호 입력 한 번 · 비밀 파일 복사 두 번 — 6절).

Docker 는 쓰지 않습니다(11-30 찬종 확정 — 서버 한 대 · 단순한 구성 · 낡은 사양이라 가볍게).

---

## 1. 준비물

- **USB 메모리** 하나(8GB 이상 · 안의 내용은 지워집니다).
- **랜선**(공유기 ↔ 노트북). 와이파이로도 되지만 서버는 랜선을 추천합니다.
- 노트북 **전원 어댑터**(설치 중 꺼지면 안 됩니다).
- 노트북 안에 남길 파일이 있으면 먼저 옮겨 두세요 — **설치하면 노트북 안의 것은 전부 지워집니다**(윈도우 7 포함).

## 2. 설치 USB 만들기 (작업 PC 에서 · 15~20분)

1. **우분투 서버 받기** — 주소창에 `https://releases.ubuntu.com/26.04.1/` 를 치고, 목록에서 **`ubuntu-26.04.1-live-server-amd64.iso`**(3~4GB)를 누릅니다.
   - 이름에 `desktop` 이 든 것이 아니라 **`live-server`** 가 든 것입니다.
   - 그 주소가 안 열리면 `https://ubuntu.com/download/server` 에서 "Ubuntu Server 26.04 LTS" 의 Download(파일 이름에 live-server-amd64 가 든 것).
2. **USB 굽는 프로그램 받기** — `https://etcher.balena.io` → **Download Etcher** → Windows 용(설치판이든 Portable 이든) → 실행.
3. USB 를 작업 PC 에 꽂습니다.
4. Etcher 화면의 단추 셋을 왼쪽부터:
   - **Flash from file** → 받은 `ubuntu-26.04.1-live-server-amd64.iso` 고르기
   - **Select target** → 꽂은 USB 에 체크(★ 용량을 보고 USB 가 맞는지 확인 — 다른 디스크를 고르면 그 디스크가 지워집니다) → Select
   - **Flash!** → 윈도우가 "변경을 허용하시겠습니까" 물으면 예
5. "Flash Complete!" 가 뜨면 끝(5~10분). 윈도우가 "디스크를 포맷해야 합니다" 창을 띄우면 **취소**를 누릅니다(포맷하면 안 됩니다). USB 를 뺍니다.

## 3. 노트북을 USB 로 켜기

1. 노트북을 끕니다. **전원 어댑터 · 랜선 · USB** 를 꽂습니다.
2. 전원 단추를 누르자마자 **F2 를 탁탁탁 여러 번**(삼성 로고가 나오기 전부터) → 파란/회색 설정 화면(BIOS)이 뜹니다.
   - 안 뜨고 윈도우가 켜지면: 윈도우를 끄고 다시(재시작이 아니라 "종료" 뒤 전원).
3. BIOS 에서 방향키로 (있는 것만 바꿉니다 · 없는 항목은 넘어갑니다):
   - **Advanced** 탭 → **Fast BIOS Mode** → **Disabled**(Off)
   - **Boot** 탭 → **Secure Boot** 가 있으면 **Disabled** · **OS Mode Selection** 이 있으면 **CSM OS**(또는 "UEFI and CSM OS")
   - **Boot** 탭 → **Boot Device Priority**(부팅 순서)에서 **USB**(USB HDD · USB 이름)를 맨 위로(F5 / F6 또는 + / − 로 올립니다 — 화면 오른쪽에 쓰는 키가 적혀 있습니다)
4. **F10** → Yes(저장하고 다시 시작).
5. USB 로 켜지면 검은 바탕에 흰 글자 메뉴(GRUB)가 뜹니다 → 맨 위 **Try or Install Ubuntu Server** 에서 Enter.
   - 윈도우 7 이 그대로 켜지면 USB 순서가 안 바뀐 것입니다: 다시 끄고, 이번에는 켜자마자 **Esc**(안 되면 **F10**)를 여러 번 눌러 "부팅 장치 고르기" 창에서 USB 를 고릅니다.
6. 글자가 주르륵 지나가다(1~3분 · 하드디스크라 느립니다) 보라/검은 바탕의 설치 화면이 뜹니다.

## 4. 설치 화면 — 화면마다 고를 것

움직이는 법: **방향키**(↑↓) · **Tab**(다음 칸 · 아래 단추로) · **Space**(체크 켜고 끄기) · **Enter**(고르기). 마우스는 안 됩니다. 화면 아래에 늘 **[ Done ]** · **[ Back ]** 이 있습니다 — 잘못 골랐으면 Back.

| 차례 | 화면(위쪽 제목) | 할 것 |
|---|---|---|
| 1 | 언어 고르기 (Willkommen! Welcome! …) | **English** 에서 Enter(한국어는 목록에 없거나 글자가 깨질 수 있습니다) |
| 2 | Installer update available (안 뜰 수도 있음) | **Continue without updating** 에서 Enter |
| 3 | Keyboard configuration | 그대로 두고 Tab 으로 **Done** → Enter(영어 자판으로 충분합니다 — 서버에서는 한글을 칠 일이 없습니다) |
| 4 | Choose the type of installation | **(X) Ubuntu Server** 그대로(minimized 아님) · 아래 "Search for third-party drivers" 는 비워 둠 → **Done** |
| 5 | Network configuration | 랜선이면 줄 하나(이름이 `enp…`)에 `DHCPv4 192.168.x.x/24` 처럼 **주소가 보일 때까지 몇 초 기다립니다** → **Done**. (와이파이로 하려면: `wlp…` 줄에서 Enter → Edit Wifi → Network 에 와이파이 이름 · Password 에 비밀번호 → Save → 주소가 뜨면 Done) |
| 6 | Proxy configuration | 빈칸 그대로 **Done** |
| 7 | Ubuntu archive mirror configuration | 검사가 끝날 때까지(초록 글 · "This mirror location passed tests") 기다렸다가 **Done** |
| 8 | Guided storage configuration | **(X) Use an entire disk** 그대로. 그 아래 **[X] Set up this disk as an LVM group** 에 가서 **Space 로 체크를 끕니다**(→ `[ ]`). 디스크 전체를 한 덩어리로 써서 더 단순합니다. 암호화(Encrypt) 는 체크하지 않습니다 → **Done** |
| 9 | Storage configuration (요약) | 표를 볼 필요 없이 **Done** |
| 10 | Confirm destructive action (빨간 경고 창) | **Continue** — ★ 여기서 윈도우 7 과 노트북 안의 파일이 지워집니다 |
| 11 | Profile configuration | 아래 "칸마다 적을 것" 대로 → **Done** |
| 12 | Upgrade to Ubuntu Pro | **(X) Skip for now** 그대로 → **Continue** |
| 13 | SSH configuration | ★ **[ ] Install OpenSSH server** 에서 **Space** 를 눌러 **[X]** 로. "Import SSH key" 는 건드리지 않음 → **Done** |
| 14 | Featured server snaps | 아무것도 체크하지 말고 Tab 으로 **Done** |
| 15 | Installing system (진행 화면) | 기다립니다 — 하드디스크라 **15~30분**. 맨 아래 단추가 **[ Reboot Now ]** 로 바뀌면 끝. ("Cancel update and reboot" 만 보이면 아직 보안 업데이트 중입니다 — 기다리면 Reboot Now 로 바뀝니다.) |
| 16 | 끝 | **Reboot Now** → 잠시 뒤 "Please remove the installation medium, then press ENTER" → **USB 를 빼고 Enter** |

**11번 Profile configuration — 칸마다 적을 것**(전부 영어 소문자):

| 칸 | 적을 것 |
|---|---|
| Your name | `chanjong` |
| Your servers name | `quizdojang` |
| Pick a username | `quizdojang` |
| Choose a password | 정하신 비밀번호 |
| Confirm your password | 같은 비밀번호 한 번 더 |

- 비밀번호는 **종이에 적어 두세요**(잊으면 다시 설치해야 합니다). 설계 창에는 알려 주지 않으셔도 됩니다.
- 영어 자판이라 한글 · 한/영 키는 쓰지 않습니다. 숫자 · 영문으로만 정하시는 것이 안전합니다.

## 5. 설치가 끝난 뒤 — 주소 알려 주기

1. 다시 켜지면 글자가 지나가다 멈춥니다(1~2분). 맨 아래에 `quizdojang login:` 이 보이면 준비된 것입니다(안 보이면 Enter 를 한 번).
2. `quizdojang` 치고 Enter → `Password:` 에 비밀번호 치고 Enter(**칠 때 화면에 아무것도 안 보이는 것이 정상**입니다).
3. `quizdojang@quizdojang:~$` 가 뜨면 로그인된 것입니다. 아래를 치고 Enter:

```
hostname -I
```

4. `192.168.0.23` 처럼 `192.168.` 로 시작하는 숫자가 나옵니다 → **이 숫자를 설계 창에 알려 주세요.**
5. 노트북은 켜 둔 채 두세요. **덮개는 아직 닫지 마세요**(닫아도 안 꺼지게 하는 설정은 제가 원격으로 합니다).

## 6. 그다음 — 설계 창이 원격으로 하는 것

주소를 알려 주시면 설계 창이 **명령 한 줄**을 드립니다. 그 줄을 설계 창에 `!` 를 붙여 치고 노트북 비밀번호를 한 번 입력하시면, 그 뒤로는 비밀번호 없이 설계 창이 들어갈 수 있습니다(열쇠 파일 방식).

그 뒤 설계 창이 하는 일(차례):
1. 덮개를 닫아도 안 꺼지게 · 화면은 저절로 꺼지게 · 다시 켜지면 서버도 저절로 뜨게.
2. Node 22 · PostgreSQL 18 · cloudflared 설치(Docker 없음).
3. 게임 코드 내려받아 빌드.
4. 작업 PC 의 실 DB 백업을 노트북으로 옮겨 복원 → 문제 수 · 계정 수가 같은지 대조.
5. 비밀값 파일(`.env`) 과 터널 열쇠 옮기기 — **이 두 가지는 설계 창이 내용을 열어 보지 않고, 찬종 님이 `!` 로 복사 명령 한 줄씩 직접 실행**합니다(명령은 그때 드립니다).
6. 노트북에서 서버를 켜 **노트북 안에서만** 먼저 확인.
7. **옮기는 순간**(5분쯤 · 게임하는 사람이 없을 때): 작업 PC 의 서버 · 터널을 끄고 → 마지막 DB 백업을 한 번 더 옮기고 → 노트북의 터널을 켭니다. quizdojang.com 이 노트북에서 열리는지 밖에서 확인.
8. 매일 새벽 DB 백업 → 작업 PC 로 복사되게.

## 7. 옮긴 뒤 달라지는 것

- 작업 PC 를 꺼도 · 재부팅해도 게임은 계속 열려 있습니다.
- 새 코드를 올리는 일(실 반영)은 지금처럼 설계 창이 합니다 — 방법만 "노트북에 원격으로 올리기"로 바뀝니다.
- 문제를 싣는 창(GEN)은 옮긴 뒤 노트북의 DB 에 쓰도록 연결을 바꿉니다(설계 창이 지시서에 넣습니다).
- 되돌리기: 노트북에 문제가 생기면 작업 PC 에서 지금 방식으로 다시 켤 수 있게, 작업 PC 쪽 설정은 지우지 않고 둡니다.
- (나중에) 하드디스크를 SSD 로 바꾸면 더 빠르고 안전합니다. 임시로 쓰는 동안은 그대로 가도 됩니다.

## 8. 막히면

| 증상 | 해 볼 것 |
|---|---|
| F2 를 눌러도 BIOS 가 안 뜸 | 완전히 끈 뒤(전원 단추 5초) 켜자마자 더 빨리 · 여러 번 |
| USB 로 안 켜지고 윈도우가 뜸 | 3-5 의 Esc / F10 부팅 메뉴 · 그래도 안 되면 3-3 의 Secure Boot · OS Mode · Fast BIOS Mode 를 다시 확인 · USB 를 다른 구멍(왼쪽 검은 USB 2.0)에 |
| 메뉴에서 Enter 뒤 검은 화면에서 5분 넘게 멈춤 | 전원 단추 5초로 끄고 다시 · 또 그러면 USB 를 Etcher 로 다시 굽기 |
| 5번 Network 에 주소가 안 뜸 | 랜선이 공유기의 노란/LAN 구멍에 꽂혔는지 · 10초 기다리기 · 그래도 없으면 그 줄에서 Enter → Edit IPv4 → Automatic (DHCP) → Save |
| 8번에서 디스크가 안 보임 | 사진을 찍어 설계 창에 |
| 15번이 1시간 넘게 안 끝남 | 맨 아래 **View full log** 로 들어가 마지막 줄을 사진 찍어 설계 창에 |
| 다시 켠 뒤 `login:` 이 안 뜨고 글자만 가득 | Enter 를 한두 번 누르면 뜹니다 |
| 13번 SSH 체크를 깜빡함 | 로그인한 뒤 `sudo apt install -y openssh-server` (비밀번호 한 번 더 입력) |

참고한 곳: releases.ubuntu.com (파일 이름 꼴 — 26.04.1 판의 정확한 이름 · 크기는 받는 화면에서 확인) · 삼성 지원 글(F2 · Fast BIOS Mode · Secure Boot) · 위스콘신대 키 표(삼성 300E5 계열 부팅 메뉴 = Esc).
