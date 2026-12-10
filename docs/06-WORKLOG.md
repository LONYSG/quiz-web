# 작업 기록

> 의미 있는 작업 단위마다 항목 하나를 남긴다.
> "무엇을 / 왜 / 어떤 문제가 있었는지 / 어떤 결정을 했는지 / 어떻게 해결했는지 /
> 어떤 파일·기능에 영향을 주었는지 / 어떻게 검증했는지 / 남은 문제" 를 적는다.
>
> **최신이 위에 온다.**

---

## 2026-12-10 — R147 2부 관리 페이지 admin.quizdojang.com(ops.bat 을 웹으로 · 다른 프로그램 · 암호 하나 · 정지 · 공지 · 방 닫기 · 서버 · 백업 · 로그 · 데스크탑 일꾼 · D-398 · docs/32)
- [x] admin/(관리 서버 + 화면 — 게임 styles.css 그대로) · 게임 서버 안쪽 API(루프백 + 터널 머리 없음 + 비밀값 · 아니면 404) · 관리 Host 차단 · 정지 · 공지 토스트 · 방 닫기(admin_closed) · 마이그레이션 0049 · 설치 11-admin.sh · DB 역할 · sudoers 9줄 · 데스크탑 일꾼 QuizAgent(끌어가기) · ops.bat 정리(--fallback) · 규칙 한 곳 shared/adminRules.ts.
- [x] 끝 점검: 보안 39/39 · 게임 쪽 13/13 · 숫자 맞춤 같음 · 느리기 기준 안 · 관리 화면 309칸(5크기 × 두 테마 × 두 엔진 · 표 칸 줄바뀜 검사 더함 — 고치기 전 54 → 0) · 공지 토스트 게임 화면(PC 캐치 입력칸 덮음 2 → 고침) · 일꾼 시험 · 봇 · vitest · typecheck · build.
- 남은 것: 실 서버 동작(systemd · sudo · 터널 · 깨우기 · 일꾼 ssh)은 설계가 깐 뒤 docs/32 "깐 뒤 확인" 10줄.

## 2026-12-09 ~ 12-10 — R147 1부 휴대폰 캐치 + 키보드 그림판 먼저 · 라이어 접은 줄 닉네임 · 미니게임 머리 줄 이름 · 혼자 하기 PC 세로 가운데 · 키보드 판정 한 길 · 제시어 한 줄 · 흐린 글 대비 (데스크탑 · 병렬 넷)
- [x] 0부: 고치기 전 빌드(86956d82)에서 새 검사(`--r147=a,b,c,d,e,f` · 화면 목록 흐린 글 DIM_JS)가 실패를 냄 — A 16/16(그림판 몫 · 덮임 · 차례 알림 글 겹침) · B 10/12 · 17/24 · C 3 · 2 · D 24/24 · E 노래 17/100 · 14/100 · F 15 · 15 · H 909글 전부 4.5 아래.
- [x] A~H · 0-1부(V129 ①~⑥) 고침(D-397) · 끝 점검 중 두 번 더 잡아 고침(솔로 768×340 입력칸 화면 밖 → 높이 440 조건 · gpt 1순위 혼자 하기 긴 해설 잘림 → 공개 동안 자람) — 그때마다 끝 점검 처음부터(D3).
- [x] 끝 점검(빌드 684c79ab · worktree 서버 · 대기열 33개 넷씩): 화면 목록 720 × 2 · 배율 192 · 시계 960 · 훑기 3,220 · 3,198(남은 7 · 7 = 캐치 480 아래) · 가장 긴 상태 170 · 정답 공개 136 · 키보드 시트 72(1 — 아래 남은 것) · 흐린 글 7,766글 실패 0 · 봇 8종.
- 남은 것: 키보드 시트 1칸 = 겹치면 무효 + 가장 긴 주제("대한민국 시군구" · 범위 50자)에서 아이폰 SE + 키보드 "내가 낸 답" 줄 36px 넘침(무작위 주제 · 고치기 전에도 같은 틀) → 1부 덧 3cd70c7c 로 고침(+ 얼마나 될까 직지 문제 9px — "단위:" 줄 뺌 · 검사 --r147=topic) · 캐치 480 아래(설계) · 실기기.

## 2026-12-08 — R146 보이는 영역 맞춤 한 길(키보드 · 낮은 화면 · 혼자 하기 · 미니게임) · 묻는 창 단추 빨강/보라 · 태블릿 가로 그림판 닿으면 키보드 내림 · 검사 손질(데스크탑) — 클라이언트 + 검사 도구 · 보고 ai-out/R146.txt
- [x] 0부: 고치기 전 빌드(f8e0c253)에서 훑기 283 · 281 · 배율 48 · 정답 공개 10 · C 18 · B 36 · 키보드 시트 26 실패 · 코드 "한 길 아님"(혼자 하기 맞춤 길 없음 — R145 미판정의 원인) · 훑기 장면 견줌(무효 0)
- [x] A1~A9: viewportFit.ts 한 곳(kb-open = 48px 줄었는가 · vh-low = 600 아래) · 방 kb-fit 에 미니게임 · 혼자 하기 solo-fit · 노래 표지 줄임 · 라이어 표 접기 · 첫 화면 낮은 높이 · PC 맞춤 ④ · 853×480 캐치 말풍선 둘 · 캐치는 낮은 화면 맞춤에서 뺌
- [x] B 빨강/보라 둘(주황 0 · 밤 빨강 진한 글) · C 그림판 · 도구 닿으면 키보드 내림(획 안 그림) · D1 R143 kb 휴대폰 회전 · 폴드 접기 · D2 gpt-run 지시 글 붙임(지시 읽음 확인) · D3 끝 점검 한 빌드(86956d82 — 고칠 때마다 처음부터 네 번) · D4 머리 줄 사진
- [x] 끝 점검: 화면 목록 720 × 2 · 배율 192 · 시계 960 · 훑기 3,220 · 3,198(남은 9 · 9 = 캐치 480 아래) · 가장 긴 상태 170 · 정답 공개 136 · 키보드 시트 72 · B 120 · C 56 · R143 kb 696 + 464 · R144 · 봇 8종 · vitest 992 · build
- 남은 것: 캐치 480 아래(설계) · 노래 390×600 한 번 난 스크롤(재현 안 됨 — Lobby typing() 막음 의심) · 라이어 10명 칸 이름 · 캐치 + 키보드 말풍선 · 실기기 A162

## 2026-12-07 ~ 12-08 — R145 판 시계 한 꼴 · 한 자리(PlayClock · 퀴즈 알약) · 로그아웃 빨강 · 각도 '목표' · 미니게임 입력 줄 · 차례 알림 한 줄 · 병렬 검사(데스크탑) — 클라이언트 + 검사 도구 · 보고 ai-out/R145.txt
- [x] 병렬: `ui-check --parallel`(포트 잠금 · 검사 DB 사본 · 자기 것만 치움) · 증명 144칸 혼자 = 2 · 3 · 4 나눔 다름 0(15분 18초 → 5분 17초)
- [x] 0부: `--r145=clock · d · e1 · f3 · c · sweep` 이 고치기 전 빌드에서 실패를 냄(시계 520 중 472 · D 84 전부 7px · E1 26 중 8 · F3 42 전부 · C 10 전부) · 코드 검사 직접 그린 시계 6 · 꼴 규칙 8
- [x] A PlayClock 하나 · 게임별 꼴 규칙 지움 · 세로 자리 한 식(--clock-top · 머리 줄 높이) · 라이어 배정 머리 줄 · 캐치/미니게임 머리 줄 좁은 폭 · 사무실 테마 · 그림왕 + 키보드 카드
- [x] B 로그아웃 tone danger · 묻는 창 단추 색 표(18) · C '목표' · D [확인] 여백 0 · 사진 힌트 잠금 자리 · E1 차례 알약 한 줄 · 키보드 동안 작은 알약 · E2 여백(2 · 4) + 안 둘 사진 · F1 quiz-hint 30초/미측정 · F2 안정 측정 · F3 점 투명도 1
- [x] 끝 점검(넷 동시): 시계 15크기 × 두 엔진 × 키보드 · 크기 훑기(PC 폭 · 터치 높이 · 키보드) · 가장 긴 상태 · 화면 목록 720칸 두 번 · 배율 125/150 · R143 a,kb · R144 b,d,e · 봇 8종 · vitest · build
- 남은 것: 범위 밖 큰 흠 표(노래 낮은 높이 · 미니게임 + 키보드 머리 줄 · 라이어 카드 칸 스크롤 · OX 낮은 높이 등 — 보고 맨 위) · E2 안 고르기(찬종) · 실기기 A161

## 2026-12-07 — R144 이모지 문항 그림(Twemoji) · 각도 · 원 · 사진 막대 뺌 · 버튼 대비 4곳 · 태블릿 가로 + 키보드 캐치 힌트 머리 줄 · 판 시계 세로 자리 — 클라이언트 + 검사 도구 · 보고 ai-out/R144.txt
- [x] A 지문 · 해설 · 지난 판 문제 · 제보 목록 그림 이모지 = Twemoji(PictureText · pictureParts) · 고치기 전 42칸 중 18 실패(🪵 🪖 빈 네모 · 🇺🇸 글자) → 0 · DB 1,211문항 SVG 없는 그림 0
- [x] B 각도 · 원 · 사진 막대 뺌 · 머리 숫자(playMs 까지) · 18 실패 → 0 · 막대 몫을 판 크기로
- [x] C --accent #704aff · --bad #db1038 · --warn #a35e00 · 장식 주황 --p1 · 화면 목록 대비 예외 지움 · 24 실패 → 0
- [x] D 태블릿 가로 + 키보드 = 힌트 머리 줄 안(아이패드 미니 그림판 76 → 128 · 그리는 48 → 84) · "내 차례!" 작은 카드 · 18 실패 → 0
- [x] E 숫자 세로 자리 재고 4px 이하만 맞춤(라이어 PC +2 · 미니게임 +1.4) · 노래 PC · 캐치 PC · 라이어 휴대폰은 못 한 것
- [x] 봇 8종 · vitest 992 · build 통과 · 화면 목록 144/144
- 남은 것: E 세 곳(설계) · 실기기 A160 · 경고 주황 색(찬종 볼 것)

## 2026-12-06 — R143 새 검사 모델(docs/30) + 아이패드 키보드 · 폰 가로 · 태블릿 두 열 · 판 시계 하나 · 넘김 띠 — 클라이언트 + 검사 도구 · 보고 ai-out/R143.txt
- [x] 0부 검사 모델: Playwright 두 엔진(chromium · webkit) · 키보드 흉내 = visualViewport 대체(사파리 꼴 — 창 높이 줄이기는 옛 안드로이드 꼴이라 D 가 안 드러남) · 장면 기록 · 있다/보인다/쓸 수 있다(scripts/ui-check-present.mjs) · 화면 목록 26줄 × 크기 14 × 엔진 2(scripts/ui-catalog.json · `--catalog`) · 게이트 A 대상 없음 = 실패
- [x] 1부 D 원인 넷: 회전 뒤 키보드 없는 높이를 방향마다 따로(Lobby.tsx) · 키보드 동안 방 높이가 판별 "100dvh" 규칙에 덮임(styles.css · 사파리에서만 드러남) · 캐치 카드-그림판 크기 고리 · 사파리 회전 직후 낡은 값 다시 잼. 고치기 전 아이패드 미니 232칸 중 89 실패 → 0 · 넓힌 표 464/464
- [x] 2부 E 폰 가로 "세로로 즐겨 주세요"(RotateAsk) · F 태블릿 가로 판 왼쪽 · 채팅 오른쪽(uiMode.ts 판정 짧은 변 ≥ 550) · G 정답 알림 그림
- [x] 3부 A 판 시계 = 머리 숫자 하나(막대 뺌 · 판 안 두 번째 초 숫자 뺌) · B 늦은 넘기기 표 띠 막음(lateVote.ts) · C 첫 화면 · 공방 목록 화면 높이에 묶음 · 라이어 F4 시험 흔들림 고침
- [x] 마지막 검사: 화면 목록 672칸 중 48 = 퀴즈 힌트 잠금 글(🔒 15초)을 셈 → 규칙 고쳐 144/144 · 게이트 A 라이어 토론 · 변론 스펙 고침(A0 21 → 0 · 44/44) · 봇 8종 통과 · vitest 989 · build(시험 파일 형 고침 뒤) 통과 · gpt astra 사진 검수(ai-out/R143-gpt-look.md · 전후 7쌍 결함 사라짐 · 지적 셋 처리)
- 남은 것: 색 대비 토큰 넷(설계) · A 세로 자리 7.8~15px(카드 여백) · 실기기 A159 · 아이패드 가로 + 키보드 그림판 작음(힌트 줄 — 설계)

## 2026-12-06 — R142 찬종 12-06 사진 19장 + 캐치마인드 · 라이어 동작 + 정렬 · 여백 기계 검사(게이트 A) — 범위 검사 · 보고 ai-out/R142.txt
- [x] 1부 E 캐치: E1 한/영(원인 = PC 판 단추에 초점이 감 → 초점 채팅 칸 유지) · E2 초성 뒤 글자 수 거부 · E3 정답 든 글 안내 한 줄 · E4 타이머 하나 · E5 '무료' 글 뺌 · E6 혼자면 즉시 끝
- [x] 1부 F 라이어: F1 단계 알림 · F2 [찍기] + 빨강 · F3 사람 창 스크롤 0(40자) · F4 3명 미만 즉시 끝 · F5 설명 바퀴 1·2 · 판 수 확인 · D7 블랙잭 3판
- [x] 2부 D1~D14(방 관리 아이콘 · 방 코드 · 확인 창 뒤로가기 · 업적 칸 · 곡 이름 · 공방 눌림 · 블랙잭 꼴 · 넘김 점 셋 · 그림왕 줄 · 굵기 점 · 색 칸 · 그림왕 투표 · 토론 채팅 · 키보드)
- [x] 3부 A 겹치면 무효 글 · B r054-stats 기대 다시 씀 · C 라이어 내 설명 차례 키보드(검사 길 liar.testFirstSpeaker) · G 게이트 A(scripts/ui-check-align.mjs · --r142)

## 2026-12-06 — R141 숨긴 미니게임 다섯 지움 · 키보드 화면 · 순서대로 글 · 낡은 검사 · 블랙잭 · 위 막대 · 일시정지 — 범위 검사 · 보고 ai-out/R141.txt
- [x] A 빙고 · 노래 맞히기 · 이 노래 몇 년도? · 객관식 5연속 · 빅맥지수를 코드에서 지움(shared · server · client · CSS · 테스트 · 봇 · ui-check) · 숨김 장치 지움 · 옛 키 = "(끝남)" · 고를 수 있는 것 = 20 · DB 그대로(씨앗: worldprice 활성 323 → 쉼 · choice-load 단계 지움) · 노래 방 그대로
- [x] E 블랙잭 1장 시작 · 작은 문양 없앰 · 설명 한 줄 · 판 위 안내 줄 지움 · 판 · 결과 같은 펠트(빈 띠 ≤ 2% · 알약 자리 고정 · 가운데 0) · 설명 화면 그림이 칸 폭을 따름(20종 공통 원인)
- [x] F 위 막대 ☰ 정원(원인 R134 끝 60ca1cdb — 높이만 40) · 사람 수 알약 · 혼자 하기 [뒤로] 36×28 → 40
- [x] G 일시정지 화면 다시(판 카드 틀 · 남은 시간 주인공 · 동그라미 줄 · 단추 한 줄 · 동작 그대로)
- [x] B 키보드가 뜬 높이(360×340 · 360×380 · 390×584) × 화면 9가지 — 원인 .q-hints min-height 0 · 문제 글 칸 안 스크롤 · 방 대기 · 결과도 kb-fit · 0줄 채팅 상자 감춤 · 노래 표지 접음
- [x] C 순서대로 설명 글 한 줄 · D 낡은 검사(휴대폰 채팅 칸 안 스크롤 정본 · 긴 문제 지정 길 /debug/next-questions)
- 검사 환경: 이 노트북 검사 DB 에 0047 · 0048 이 안 걸려 있어 걸었다(achievements 봇) · topicsets 봇이 멈추면 주제 세트가 꺼진 채 남던 것을 finally 로 · 같은 검사 DB 의 다른 서버가 켜질 때 bootCleanup 이 판을 닫는 흔들림(server_restart)은 따로 돌려 피함

## 2026-12-05 — R140 R139 가 못 고친 것 · 못 잰 것(A~F) — 범위 검사 · 보고 ai-out/R140.txt
- [x] A PC 미니게임 판 잘림 — 원인 = 판 그림이 PC 높이 예산(--mg-fit)을 안 받음(맞춤 ① 이 헛돎) · 고침 후 500칸 카드 밖 9 → 0 · PC 채팅 6줄 아래 24 → 1(빙고 · 숨긴 게임)
- [x] B PC 캐치 — 참여자 칸 = 다른 화면과 같은 폭(닉네임 5 → 2줄) · 열 나눔 · 입력칸 한글 2.3 → 15자 이상 · 그림판 그대로
- [x] C 말풍선 — 1줄 재현 0/30 · 옅어짐 2초 결함 → 4초(DrawBubble)
- [x] D 옛 검사 9건 가름(R095 = 화면 결함 · 나머지 낡은 기대 · achievements = 도배 막기)
- [x] E-1 우승 띠 결과 휴대폰 스크롤 → 고침 · E-2 키보드 높이 잼(D-325 와 부딪힘 — 보고 맨 위) · E-3 캐치 결과 다섯 크기 0
- [x] F 순서대로 글 한 줄 + 휴대폰 순서대로 판 눌림(R139 부터) 고침

## 2026-12-03 — R138 찬종 12-03 피드백 + 샘플 12-03(A~O) — 범위 검사
- [x] A 가입 선물 창 = 받는 즉시 어느 화면에서든(공방 첫 화면 70~106ms 뒤 · 전에는 안 뜸) · [뽑으러 가기] → 뽑기 · 투어 ① 선물 말 뺌
- [x] B 특별 이모티콘 — 보내는 길 상관없이 내 칸(PC 38px) · 큰 반응은 휴대폰만 + 보낸 사람 색 테두리 · 보통 이모지는 그대로
- [x] C 창 자리(PC) — 제 단추 가운데 아래(화면 안으로) · 방 설정 · 창 안의 다음 창 = 가운데 + 어둠 · ☰ 항목은 ☰ 아래 · 휴대폰 그대로
- [x] D 미니게임 종류 고르기 — 방 설정 창 "종류 전체" 스위치 + 체크 목록(분야와 같은 꼴) · 로비 연습은 끈 채(새 스위치 minigamePractice)
- [x] E 미니게임은 퀴즈에서만 — shared quizMinigamesOn 하나(엔진 · 재료 · 공방 목록) · 봇 r138e(전 19 → 0)
- [x] F 노래 = 퀴즈 방식 — 정답 글 채팅에 · 퀴즈 정답자 띠 · 해설 자리에 곡 정보 · SongReveal · 시스템 줄 지움
- [x] G 점 부품 하나(NextDots) — 같이 하기 공개 점 다섯 · 미니게임 결과 · 캐치 · 라이어 공개 · 혼자 하기(셋 그대로)
- [x] H 미니게임 보상 최대 2 — 1위 +2 · 2위 +1(2명은 1위만) · 안내 글 · docs/01
- [x] I 노래 볼륨 기본 45% · 계정 저장(prefs.songVolume) · 뽑기 무게(연대 45·30·18·7 · 한국 85)
- [x] J 다시 보이면 다시 붙기(visibility · pageshow · focus · online) · 끊김 띠 · liar.rejected 알림 — 전 안 붙음 → 후 156ms
- [x] K 이모지 문항 20문항에 1개 꼴(같이 하기 · 공방 — 자리 미리 · 목표 등급 그대로) · 혼자 하기는 R124 대로 0%(브리핑과 다름 — 보고)
- [x] L 초성 꼬리표 — 퀴즈 · 노래 · 혼자 · 캐치 한 부품 · ui-check 13/13
- [x] M 블랙잭(풍선 지움) — 판 1 · 18초 · 2/1/0 · 숨긴 카드 서버만 · 봇 12/12 · 방 화면 4크기
- [x] N 라이어 휴대폰 할 일 칸(C-1) — 화면 높이 틀 · 채팅 안 설명 줄 · 단계별 할 일 칸 · 키보드 맞춤 · 차례 소리 · 진동 · 7명 전 단계 검사 15/15
- [x] O 캐치 휴대폰 그림판 최대(D-1) — 160·193 → 317·330(360×600) · 말풍선 두 줄 · 💬 창 · 키보드 맞춤

## 2026-12-02 — R137 '예외' 딱지(통계에서 빼는 사람) + ops.bat 계정 메뉴를 실 서버로 — 범위 검사
- [x] A-1 마이그레이션 0046: `accounts.stat_exclude`('bot' · 'exception') · `stat_exclude_note` · `stat_exclude_at` · 옛 아이디 규칙에 맞는 계정에 한 번 'bot'(NOTICE 로 아이디 목록 — dev 사본 81 = 실 DB 에서 설계가 센 81 · 검사 DB 370) · migrate.mjs 가 NOTICE 를 찍는다
- [x] A-2 규칙 하나 = 딱지만: `shared/src/statExclude.ts`(statExcludedSql · statIncludedSql · isBotSql · notBotSql · TEST_BOT_LOGIN) · NEAR_MISS_SKIP_LOGIN · points-admin-lib BOT_LOGIN 없앰 · 통계 스크립트 9개 + 포인트 둘이 딱지만 본다 · 계정 id 를 박은 쿼리 0
- [x] A-2b 검사 · 개발 서버(NODE_ENV ≠ production)만 가입 때 아이디 모양 → 'bot' + 선물 없음 · 실 서버는 모두 선물 · 딱지 없음 / 근접 오답 검사용 env NEAR_MISS_SKIP_LOGIN 은 production 에서 무시
- [x] A-3 기록 칸 is_bot(play_events · solo_runs) = 딱지 · 근접 오답은 딱지면 안 남김 · 포인트 · 띠 · 판 · 제보는 그대로
- [x] A-4 (나) — 통계는 찍힌 is_bot 대신 늘 accounts 를 이어 붙여 지금 딱지로 거른다(떼면 지난 기록 다시 듦 · 지난 줄은 고치지 않음)
- [x] B ops.bat: 4~14 · 21 · 새 22(예외 · 봇 딱지) = ssh quizdojang 으로 노트북 스크립트(`remote-run.mjs` — 인자 base64) · 바꾸기 전 노트북 백업(6시간 안이면 건너뜀) · 7 = 무작위 6자 · 12 = 노트북 백업 → backups/server · 14 = journalctl · 19 = "이 PC 사본" 이름 · 새 스크립트 `stat-exclude.mjs` · `accounts-list.mjs`
- 확인: ai-out/R137.txt "확인" 표 · 봇 r137 33/33
- 남은 것: ai-out/R137.txt ⑥

## 2026-12-02 — R136 보안 구멍 막기(gpt astra 코드 점검 1 · 1b) — 범위 검사
- [x] A 공격 단정 [9]~[16] 23개(`bot.mjs attack` · 옛 26 + 23 = 49) — 고치기 전 빌드 17 FAIL → 고친 뒤 49/49. attack 서버 값 = 실 서버처럼 SITE_ONE · PUBLIC_HOSTNAME(quizdojang.test) · GONGBANG + 새 한도 작게
- [x] B-1 로그아웃 → 그 세션 소켓 끊기 · 관리자 초기화(다른 프로세스) → 10초마다 붙은 로그인 소켓의 세션을 한 질의로 다시 확인(`security/sessionCheck.ts` · 이벤트 길에는 DB 안 더함) · 화면 `session.revoked` → 처음 화면
- [x] B-2 가입 시도 한도(IP 시간당 20 · 비밀번호 계산 전) + 겹침을 argon2 전에(`signupConflict`)
- [x] B-3 실 서버 Origin = https · 포트 없음까지 / B-4 다른 하나 찾기 정답 칸 = 판 진행부터(liveParams) · 공개 reveal / B-5 기기 시간 하한(서버 경과 − 1000ms · `floorDeviceMs`) · 연타 몰아 보내기 막기
- [x] B-6 마감 전 내부 번호 → 판마다 바뀌는 겉 번호(`security/aliases.ts` — 문항 · 곡 · 미니게임 항목 · 그림) · 제보 되돌림 · 그림 길 진짜 번호는 이 PC 자신만 · 검사 도구 `/debug/alias`
- [x] B-7 아바타 가로세로 · 잘린 파일 거절(새 의존성 없음 · 크롬 표본 검사) / B-8 계정 캐시 넷 끊긴 뒤 30분 지움(`accountCache.ts`) / B-9 방에서 차단된 사람은 공방 목록을 따로
- [x] 덤: attack [1] 의 옛 단정(다른 IP 도 잠김)은 R131 B-1(잠금 = 아이디 + IP) 뒤로 늘 FAIL 이었다 → 새 규칙으로 고침
- 확인: ai-out/R136.txt "확인" 표
- 남은 것: ai-out/R136.txt ⑦ · 세부 tmp/security/R136-남은것.md

## 2026-12-01 — R134 작은 휴대폰 판 화면 — 캐치마인드 그리는 사람 · 미니게임 25가지 단계마다 · 보통 휴대폰에서 판이 채팅보다 작던 것(D-391)
- [x] 검사 먼저: `ui-check --r134[=draw|mg|liar]` — 단계를 붙잡아 두고(검사용 서버 값) 단계마다 크기 13 · 판 % · 채팅 % · 채팅 줄 · 판 안 잘림 · 판 안 겹침/넘침 · 40px · 8px · 캔버스 변 · 머리/도구 줄 · R135_M 게이트
- [x] A 캐치마인드: 방 = 화면 높이 · 캔버스 정사각이 남는 높이만큼 · 도구 한 줄 + [⋯] · 낮은 휴대폰 머리 줄 한 줄 · 다른 제시어 = 아이콘 40 · 한 획 자리(A-2) 검사
- [x] B · C 미니게임: 틀 하나(판 = 나머지 · 채팅 세 줄 고정 · 판 카드 size 컨테이너) · 낮은 판 그림 줄임 · 판 결과 순위표 칸 안 스크롤 · 높은 판 내용 키움
- [x] D-1 휴대폰 위 막대 단추 40 · 결과 "이번 판 문제" · 로그인 아래 줄 / D-2 --r068 방 설정 창 열기 / D-3 "문제 모자람" = 본 문제 씨앗(재고 지움) / D-5 라이어 투표 · 최종 투표 검사 / D-4 r128-check 20/20(R131 이 이미 고침)
- [x] E 노래 표지 CSP(is1-ssl.mzstatic.com 하나) · limits.test
- 확인: ai-out/R134.txt "확인" 표
- 남은 것: ai-out/R134.txt "못 한 것"

## 2026-12-01 — R135 찬종 휴대폰 사진 17 + gpt 10 — 간격 토큰 · 창 하나의 자리/움직임 · 방 대기 요약 칸 · 방 관리 · 게이트 M(D-390)
- [x] 0 토큰 --pad-card 15 · --gap-block 12 · --label-w 4em · --win-dur 0.22s — 옛 덧쓴 여백 규칙 지움(카드 안쪽 6~7 가지 → 하나)
- [x] A 문제 위 줄 안 찌그러짐 · 문제 번호 뺌 · 카드 덩어리 사이 하나 / B 혼자 하기 단추 줄 하나(44 · 멈춤도 같은 자리) / C 끝 화면 세 칸 + 내역 창
- [x] D · E 방 대기 = 문제 수 · 난이도 + 요약 칸 셋 + [게임 시작] 맨 아래 · "방 설정" 창(분야 "전체" 스위치 + 체크 목록) / G ☰ · ⚙ "방 관리"(정원 · 잠금 네 칸 · 종류 · 게임 종료 — 코드 방 방장도 게임 종료)
- [x] F 휴대폰 모든 창 아래 끝 · 자판 위(--kb) · 올라옴/내려감(windowMotion.ts 그림자) · PC pop-in 0.22 · 묻는 창 [취소] [하는 일] · ✕ 누름 44 / H 아래 줄 같은 자리 · [종료] → 방 관리 / I 안내 탭 넷 · 줄 줄임 / L gpt 다섯
- [x] 게이트 M(ui-check --r135 · R135_M=1 로 모든 훑기) — 고치기 전 빌드 73/73 FAIL → 0
- 확인: ai-out/R135.txt — --r135 photos · motion 12/12 · gongbang 33/33 · social 117/118(검사 고침) · r132 room 26/27(문제 모자람 상태 = 시험 DB 로 못 만듦 · R132 때부터) · r132 screens 전부 · r130 scroll · family 95/95 · r127 menu 112 · solo 25 · layout 130 · clip 89 · vitest 921 · 봇
- 남은 것: 라이어 투표 단계 자동 검사 · 캐치 도구 줄 높이 · 미니게임 넘침(R134) · 노래 표지 CSP(서버)

## 2026-12-01 — R133 모바일 방 대기 다시 짜기 — 지난 판 ☰ 안 · 방 설정 요약 줄 + 창 · 화면 훑기(D-389)
- [x] A 위 막대: 휴대폰 [지난 판] → ☰ "지난 판 문제" 줄(창 = Sheet · [← 뒤로] = 메뉴) · 내려앉음 원인 = R123 전 카드 안 단추 margin-top 10px 이 남음(높이 30.2 vs 35 · 가운데 5px) → 지움 · 제목 한 줄 "…"(30자 · 360 폭 0.3자 → 8자 넘게) · 휴대폰 막대 [중급] 뺌 · PC 1600 아래 [지난 판] 아이콘만
- [x] B 방 설정: 분야 = "분야  전체 ›" + 창(PC · 휴대폰) · 휴대폰 = 방 종류 · 문제 수 · 난이도 + "자세히  지금 값 ›" 창(방식 · 대결 · 분야 · 미니게임) · 문제 수 한 줄(최대 (200) 중복 뺌) · 휴대폰 누르는 것 40px · 사이 8px — 360×600 카드 72% → 46% · 채팅 0 → 3줄 · 390×844 59% → 34% · 6 → 14줄
- [x] C 화면 47 × 390×844 · 360×600 훑기 표(--r132=screens R132_AUDIT=1) · 공방 목록 [‹] 높이 맞춤 · 나머지 진단 목록(캐치 · 미니게임 · 40px 아래 단추)
- 확인: ai-out/R133.txt — --r133 36/37(CSP 덤) · --r132=scroll · r130 scroll 11 · clip 92 · family 97 · r127 menu 112 · gongbang 32 · layout 130 · social 158 · 봇 8 시나리오
- 남은 것: 낮은 휴대폰 카드 46%(방 종류 줄까지 접을지) · 캐치마인드 판 360×600 −192 · 미니게임 판 11 · 노래 표지 CSP(서버)

## 2026-12-01 — R132 방 대기 낮은 휴대폰 스크롤 없앰 + 안 잰 화면 전부 재기(D-388)
- [x] A 원인 재기(설정 카드 533 = 시작 71 + 설정 430 · 라벨만 한 줄 먹음 · 설명 22 · 사이 8) → 낮은 화면만 라벨 왼쪽 한 줄 · 설명 줄 title · 간격 — 360×600 101px · 390×660 4px → 0(상태 26 × 크기 11 × 테마 2)
- [x] B --r132=screens(화면 47) · 고침: 로그인 · 가입(낮은 PC · 휴대폰) · 휴대폰 판 맞춤 0단계 fit-snug(글자 전에 여백 · 방장 [종료] 한 줄 — 정답 공개 + 해설 26~118px) · 팀전 결과 7px · 낮은 PC 첫 화면/공방 목록(방 있으면 36px — 목록 기준 높이 0)
- 확인: ai-out/R132.txt · 끝 점검은 R133 과 한 번에
- 남은 것: 캐치마인드 판(그리는 사람) 360×600 · 미니게임 판 11(보고만) · "문제 모자람" 상태는 시험 DB 로 못 만듦 · 노래 표지 CSP

## 2026-11-30 — R131 요청 한 번에 꺼지는 길 막기 · 계정 보안 · 기록 · 리눅스 운영 · R130 남은 것(D-387)
- [x] A 재현(dev 3001 — 깨진 쿠키 · 넘치는 id 에서 pid 끝남) → readSessionToken null · safeRouter()(라우트 37 · 감싸지 않은 것 0 을 safe.test 가 셈) · unhandledRejection 계속 / uncaughtException exit(1) · id 정규식(bigint 18 · integer 9 · 소켓 친구 · 알림) · 고치기 전 7 FAIL → 7 PASS · 먼저 커밋 31183565
- [x] B 로그인 잠금 = 아이디+IP(전체는 50/10분만) · 초기화 임시 비밀번호 무작위 6자 · 비밀번호 바꾸면 다른 세션 · 소켓 끊음 · 지금 비밀번호 틀림 한도 · 친구 신청 분 10/시 60 · 없는 아이디도 argon2 · 소켓 Origin(PUBLIC_HOSTNAME 있으면 trycloudflare 거부 · localhost 는 localhost 요청만 · Origin 없음은 받음 — 크롬 polling GET 실측) · 사진 분 5 · 시각 맵 정리 · NODE_ENV 비교(차이 = /debug/room 뿐 → production 권고)
- [x] C auth_events(0045 · IP · 180일 지움) · log.ts([갈래] key=value · 스택 · 1분 되풀이 묶기) · 오류 줄 34곳 · 방 들어옴 · 켤 때 한 줄 · npm run activity(읽기 전용) · 화면 오류 자동 보고 [client-error]
- [x] D live-seed.mjs(주제 · 노래 · OX · 객관식) · deploy 가 --env-file 로 migrate(확인 실패면 멈춤) + 씨앗 · release jsxDEV 막기 · 작업 PC 실 서버 · 터널 켜기 막음(live-guard · --i-am-fallback) · docs/11 0절 · docs/16 · README · r128-check 4회 가정
- [x] E 안내 한 줄 · 끝 화면 "+ 띠 nP" 한 줄 · 창 여덟 여는 길(ui-check-r131-windows → --r130=clip · family · 창 스크롤) — 알림 창은 화면에 없음(D-214)
- 확인: ai-out/R131.txt — vitest 921 · r131-check 24 · r128 20 · 봇 4 · profile · social 158 · gongbang · r130 scroll 11 · clip 92 · family 96/97 · r127 menu 112
- 남은 것: 방 대기 화면(방장 · 모바일) 360×600 101px · 390×660 4px 페이지 스크롤(R131 이 만든 것 아님 · 화면 결정 필요 → 다음 MAIN)

## 2026-11-30 — R130 혼자 하기 시작 화면 스크롤 없애기 · 스크롤 게이트 · 메뉴 창 끝 요소 잘림 · 패밀리룩(D-386)
- [x] A 원인 재기(R129 앞 · R129 · 고친 뒤 표 — tmp/r130/scroll-start-*.md) · 왕도 줄 한 줄 · 작은 글 둘 → 한 줄 + [더 보기] · 낮은 화면(높이 ≤ 700)만 간격 좁힘 · 잠김 자물쇠 칸 2.4em
- [x] B ui-check --r130=scroll(상태 4 × 크기 11 × 테마 2 + A-4 판 중 · 멈춤 · 끝) · 고치기 전 빌드 4/4 FAIL → 9/9 · scrollGate 함수 · docs/10 85장 · docs/13 A148
- [x] C 메뉴 창 첫 · 끝 요소 활성 때 잘림 — 원인 = .sheet-body(스크롤 칸) 안쪽 여백 0 → 둘레 6px 여유 + margin −6px · ui-check --r130=clip(창마다 모든 요소 × rest · hover · focus-visible · active · CSS.forcePseudoState) 고치기 전 575곳 → 0
- [x] 덤(서버 · 지시 밖): 연결 직후 멈춘 판 찾기(restorePausedRun)가 busy 를 같이 써서 링크로 방 들어가기 · 방 만들기가 "혼자 하기 중"으로 거절되던 경합 → restoring 따로
- [x] D 패밀리룩(정본 = 메인 화면 + 게임 진행 중 화면 · 값 그대로 확인) — 창 틀 하나(둥근 20 · 테두리 · 15px · .sheet-frame · .modal · 전체 업적 · 알림) · 탭 하나(⚙ · 전적 = 안내 탭 꼴) · 칸 제목 하나 · 목록 줄 하나 · 프로필 두 단추 · 초대 단추 · ui-check --r130=family(정본 표 FAMILY · 창 스크롤 11 크기) 어긋남 81 → 0
- 확인: ai-out/R130.txt — 끝 점검 다 돎(scroll 10 · clip 77 · family 72 · r127 112 · r125 sweep 164 · layout 130 · 봇 7 묶음 전부 통과) · 남은 흠 1 = --social C-4(⚙ 안내 "유튜브 기출 … 2배예요." 가 2560 에서 두 줄 — R128 부터 · R130 무관 · 다음 MAIN)

## 2026-11-30 — R129 혼자 하기 아이템 '왕도는 있다'(D-385)
- [x] shared SOLO_ROYAL_PRICE · soloRoyalFor · soloRunPoints(포인트 식 한 곳) · engine(서버가 DB 띠로 값 · 출발점 · flags.skipped · items.royal · 값 안 돌려줌) · db(판 끝 · 부팅 정리 건너뛴 문제 0P) · solo.start royal
- [x] 화면: 시작 화면 켜고 끄기 칸(잠김 꼴) · 시작 알림 · 끝 화면 "n문제 건너뜀" · 안내 창 값 줄 · PLAY-GUIDE · docs/24 4-6-2
- 확인: typecheck · vitest 908 · r129-check 11 · 봇 r129 52 · r129off 4 · 범위 봇 12종 통과 · ui-check --r129 28 · 사진 docs/design/r129 · ai-out/R129.txt

## 2026-11-30 — R128 영상을 DB 로 · 유튜브 기출 · 해설 때 영상 링크 · 기출 맞힘 2배 · 혼자 하기 해설 때 일시정지(D-383 · D-384)
- [x] A 0044(videos · video_questions · answer_events/solo_answers.video_id · solo_runs.paused_at/pause_state) · scripts/video-sync.mjs(장부 + 설명글 시각 → DB · 멱등 · dev 영상 8 · 연결 35 · 다시 돌리면 0) · server/src/db/videos.ts(기출 한 곳 · 판 시작 때 지문)
- [x] B 같이 하기 · 혼자 하기 딱지 · 정답 공개 · 해설 영상 줄(client/src/VideoBits.tsx) · 끝 화면 틀린 문제 옆 작은 링크 · [x] C 판 점수 2 · 포인트 2P(같이 하기 answer_events · 혼자 하기 한 줄) · 빨간 연출 · 한 음 · 포인트 갈래(프로필 · 전적 · /api/me/points)
- [x] D 해설 때 일시정지(단추 · Alt+P · 화면 밖 · 링크 · 끊김) · 멈춘 판 DB · 서버 다시 켜도 이어 하기 · 이어 하기 3초 · 그만두고 새로 · 작은 안내 한 줄 · 안내 창 혼자 하기 · 포인트 · 게임 규칙 탭에 한 줄씩
- 확인: typecheck · vitest · build · r128-check 20 · 봇 r128 32(서버 다시 켬 포함) · ui-check --r128=solo 52 · --r128=coop 51 · 사진 docs/design/r128 · ai-out/R128.txt

## 2026-11-29 — R127 찬종 플레이 피드백: 아이템 값 · 혼자 하기 맞힘 1P · 메뉴 창 한 자리 · 뒤로 · 안내 · 유튜브 링크(D-381 · D-382)
- [x] A 아이템 값 1 · 5 · 10P(shared SOLO_ITEMS 한 곳 · 시험도 상수에서) · 맞힌 문제 1P(0043 point_grants 'solo' · 판 끝 트랜잭션 + 부팅 정리 · 한 판 한 줄 · 소급 없음 flags.pays) · 끝 화면 "맞힌 문제 nP + 띠 mP" · 아이템 칸 포인트 버는 법 + 더 보기
- [x] B 메뉴 창: popup.ts 자리 규칙 하나(연 단추 아래 · 오른쪽 끝 · 창 → 창은 자리 넘겨받음) · Sheet 틀(← 뒤로 · 제목 · ×) · 기기 뒤로 · 초점 · 안내 창 하나(InfoHost — PC 첫 화면 안내가 안 뜨던 것) · [친구] · [☰] 간격 6px
- [x] C 안내 글 갱신(혼자 하기 탭 · 포인트 버는 법 · 쓰는 곳 · 숫자는 상수에서) · [x] D R126 뒤늦은 확인(dev 3001 소켓 7/7 · 화면 14/14) · [x] E 유튜브 링크(로그인 전 · 후 첫 화면 · 준비 중 한 장)
- ★ 사고: before 사진을 찍으려 옛 코드를 이 트리에 잠깐 올린 사이 설계 커밋 b3d240f4 에 그 옛 코드가 실려 R127 이 되돌아감 → 6dc18d3f 로 되살림(되살린 뒤 b04e4fda 대비 잃은 것 0)
- 확인: ai-out/R127.txt

## 2026-11-29 — R126 혼자 하기 시간 20초 · 해설에서 곧바로 다음 문제 버튼(D-380)
- [x] A 시간 20~24초(shared/src/solo.ts · server/src/config.ts · solo.test.ts) · [x] B [다음 문제] 버튼 + PC Enter = solo.next skip(engine soloNext · solo/index · useSolo · SoloScreen · styles)
- 확인: typecheck · vitest 901 통과 · 봇은 안 돌림(찬종 지시 · 10분 판) · ai-out/R126.txt

## 2026-11-28 — R125 찬종 피드백 남은 것 전부: 맞힌 답 바로 "정답!" · 화면 전환 · 경고 꼴 · '·' · 스크롤 · 단축키 · 난이도 점 · 공방 목록 · 노래 공개 (R125, MAIN · D-379)
- [x] A 맞힌 답 바로 "정답!" — shared/src/soloSure.ts(동기 SHA-256 · 판정 꼬리표 n:/f: · 잠근 정답 상자) · engine sure(probe 갈음 · 어긋남 서버 로그) · useSolo(soloLocalJudge — 지문에 걸리면 곧바로 "정답!" · 안 걸리면 곧바로 흔듦 · solo.result 가 정본으로 조용히 갈아 끼움 · 어긋나면 되돌림) · 검사 서버 SOLO_TEST_LAG_MS · sure.test.ts · scripts/r125-sure-check.mjs(실 DB 맞는 제출 184,792 → 걸림 100% · 틀린 170,628 → 0) · ui-check --r125=solo 6/6 · 봇 r124 · r123 · solo
- [x] B 화면 전환(warm · mine · 앱 켤 때 미리 · /api/gongbang/lists · directory.peek) · Notice(16곳) · 개발 말 · '·'(ai-out/R125-문구.tsv) · 큰 틀 스크롤 표(화면 16 × 크기 9) · 모바일 단축키 · 영상 소리 같음 확인 · ui-check --r125=sweep
- [x] C 문제 등급 점 다섯(GradeDots · 방 머리 방 난이도) · 공방 목록 가리기 · 더 보기(봇 r125) · 노래 공개 인정어 한 줄
- 확인: ai-out/R125.txt

## 2026-11-28 — 혼자 하기 반응 속도 · 시작 카운트다운 · 이모지 빼기 · 끝 화면 틀린 문제 전부 (R124, MAIN · D-378)
- 무엇: 원인 재기(소켓 · 브라우저 · 바깥 주소) → 틀린 답 미리 보기(shared answerProbeKeys · probeBucket · SoloQuestionView.probe) · 시작 카운트다운(SOLO.START_COUNT_MS · solo.started.firstAt · solo.state.firstAt · 화면 Countdown 부품) · 이모지 문제 뺌(isEmojiQuestion · buildSoloPool) · 끝 화면 틀린 문제 질문 · 정답 · 해설 전부
- 왜: 찬종 2026-11-28 실 사이트에서 직접 해 봄 — "틀리면 바로 새 답 · 답 처리가 너무 느려 · 카운트다운 후에 시작 · 이모지 문제 빼 · 끝난 뒤 문제가 ... 로 생략"
- 검사: 봇 r124(새) · ui-check --r124(새 · 잰 값 docs/design/r124/r124-timing.json) · probe.test.ts · select.test.ts
- 확인: ai-out/R124.txt

## 2026-11-27 — 찬종 첫 플레이 피드백: 방 설정 정리 · 혼자 하기 개편 (R123, MAIN · D-377)
- 무엇(A 같이 하기): shared/src/trim.ts(새 — 콘텐츠 줄이기 스위치 한 곳 · 서버 config.trim · /api/site trim · 검사 서버만 TRIM_OFF=1) · 방 설정(GameSettings — 게임 한 줄 · 대결 줄 · 문제 수 · 판 수 · 규칙 문구 뺌) · Notice(경고 한 꼴) · 시작 막힘(startBlockOf · 버튼 아래 한 줄) · sayError(사람 말 제목 · 오류 코드는 개발 모드만) · 모드 바꾸기(목록 + 변경하기) · 팀전(늘 고름 · 짝수 시작 · 혼자 남으면 끝 · 중간 입장 동점이면 점수 낮은 팀) · 캐치 다른 제시어 유료(5P · 최대 3) · 지난 판 문제 = 위 막대 · '·' 걷기 195곳 · 안내 "게임 규칙 보기"
- 무엇(B 혼자 하기): 0042(solo_answers "end" skip · items · solo_runs.items) · 해설 → 점 셋 카운트(영상 nextCount) · Enter 로 넘김 · 오답 즉시(solo.wrong) · 아이템(힌트 5 · 초성 10 · 넘기기 30 · 남은 것 돌려줌) · 벨트 I~V · 단계표 · 정답 6글자 넘는 문제 뺌 · 결과 한 화면 · 로비 값으로 첫 그림
- 왜: 찬종 2026-11-27 노트북(1920×1080 125%)에서 처음 해 봄 — "문구가 너무 많다 · 요소가 움직인다 · 오류가 개발자 말 · 혼자 하기 템포가 빨라 지친다"
- 확인: ai-out/R123.txt

## 2026-11-25 — 한 주소 운영 SITE_ONE (R119, MAIN · D-376)
- 무엇: server/src/site.ts(siteOne · betaRedirectFor) · config · index(301) · dev-env(SITE_ONE) · 봇 siteone · ui-check UICHECK_HOST
- 왜: 찬종 2026-11-25 "beta 는 도메인만 남기고 main 에다가 다 운영 · 듀얼 운영은 철수"
- 확인: 단위 892 · 봇 siteone 12 · site 28 · siteclosed 10 · ui-check --r109 one 8 · dev 3001 curl · 봇 전체 50/80(메모리 부족으로 멈춤 · full 1 실패 원인 미확인) — ai-out/R119.txt

## 2026-11-25 — 혼자 하기(솔로) + 띠 (R118, MAIN · D-375)
- 무엇: shared/src/solo.ts(새 — 시간 식 · SOLO_RAMP · 띠 25칸 · P2 포인트 · 이벤트 꼴) · server/src/solo/(새 — engine · select · db · belts · index) · http/soloRoutes · 0041(solo_runs · solo_answers · accounts 띠 열 · point_grants 'belt') · client/src/solo/(새 — SoloScreen · useSolo) · GongbangHome([혼자 하기] · 띠 줄) · PeoplePanel · Seat · PersonCard(띠) · Belt(IV 고침) · oddone 격자(PC 높이 예산) · 봇 solo · solooff · ui-check --solo
- 왜: docs/24 4절 · 5절 · 12절(찬종 2026-11-24 결정) · R117 minigame 146/147 의 격자 잘림
- [x] 0 oddone 격자(minigame 152/152) [x] A 서버 · 공유 · 0041(test · dev) · 단위 테스트 21 [x] B 봇 solo 39 · solooff 6 [x] C 화면 · ui-check --solo 켬 25 · 끔 4 [x] D verify 단계별 끝까지(ai-out/R118.txt)

## 2026-11-24 — 공방 화면 (R117, MAIN · D-374)
- 무엇: client/src/gongbang/(새 — GongbangHome · Directory · CreateRoom · LockedJoin · ModeChange · AccessControls · PersonReport · BlockList · Belt · kinds · store) · App(스위치 분기 · 잠금 알림 · 방 만든 뒤 난이도/미니게임 · 가린 사람 채팅 거름) · Lobby(머리 종류 색 · 정원/잠금 · 신고/가리기) · GameSettings(방 종류 줄 · 모드 바꾸기) · PeoplePanel · InvitePopup · PersonCard · Prefs · LiarStage(구경 안내) · useRoom(room.gongbang · accessUpdated) · styles(R117 블록 — 종류 · 띠 토큰) · 서버 작게(prefs quickJoin · directory.counts · 새 방장 비밀번호) · dev-env(.env.dev 스위치) · ui-check --gongbang(scripts/ui-check-gongbang.mjs)
- 왜: R116 서버를 화면으로(docs/24 8절 · R116 시안)
- [x] 1 화면(스위치 켬) [x] 2 ui-check --gongbang 켬 32/32 · 끔 3/3 · 그림 docs/design/r117/ [x] 3 봇 gongbang · gongbangoff · liar · mgquiz · mgduo [x] 4 typecheck · test · build — 검증 = ai-out/R117.txt.

## 2026-11-24 — 공방 서버 · 봇 · 시안 마무리 (R116, MAIN · D-373)
- 무엇: shared/src/gongbang.ts(새 — 방 종류 · 정원 · 비밀번호 · 목록 줄 · 정렬 · 빠른 입장 고르기 · 금칙어) · server/src/gongbang/index.ts(새 — 목록 구독 1초 방송 · 잠금 · 빠른 입장 · 정원/잠금 바꾸기 · 모드 바꾸기 알림) · http/peopleRoutes.ts(새 — 사람 신고 · 개인 차단) · socket/index.ts(만들기 · 입장 · 모드 훅) · select.ts strictUnseen · 본 문제 유효 기간(EXPERIENCE_DAYS) · play_events 새 열 · 0040 · 봇 gongbang · gongbangoff · 시안 ai-out/R116-시안.html
- 왜: 찬종 2026-11-24 — 새로 만드는 방은 전부 공방(docs/24) · R115 시안 답(로마 숫자 단계 · 로비 안 B 꼴 · 목록 아래 버튼)
- [x] 1 문서(24 · 07) [x] 2 시안 마무리 [x] 3 서버 · 공유 코드(스위치 GONGBANG 뒤) [x] 4 봇 시나리오 [x] 5 스위치 끈 채 봇 전체(74/77 · 흔들림 3) · typecheck · test · build · smoke [ ] ui-check(메모리 부족 · client 0줄) — 검증 = ai-out/R116.txt.

## 2026-11-24 — 웹 소리를 영상과 맞춤 + 모습 견주기 (R112, MAIN · D-372)
- 무엇: client/src/soundRecipe.ts(새 — 영상 sound-recipe.js 와 같은 값) · sound.ts(표에서 소리 냄 · 배경음 다섯 곡 · 판 번호 3) · useGameSounds.ts(다음 문제 · 결과 앞 3·2·1) · prefsSync.ts(migrateBgmPick) · server authRoutes PREF_BGM_TRACKS · 테스트 soundRecipe.test.ts · prefs.test.ts · ui-check --sound(R112 기대값 · 웹 그림 넷) · ai-out/R112-모습.html.
- [x] 1 정본 읽기 [x] 2 자리 맞추기(문제 · 힌트 · 5초 · 시작 · 3·2·1 · 배경음) [x] 3 확인(영상 wav 대조 · 크기 · 테스트 · ui-check:sound 17/17) [x] 4 모습 견주기(고치지 않음) — 검증 = ai-out/R112.txt.

## 2026-11-21 — 공개 주소 준비 중 한 장 (R111, MAIN · D-371)
- 무엇: config PUBLIC_OPEN · YOUTUBE_URL · server/src/site.ts publicClosedFor · server/src/closedPage.ts(새) · index.ts 닫힘 문지기 · socket 핸드셰이크 거절 · /api/site open · 봇 siteclosed · ui-check --r111 · docs 11 4-4-1 · 07 D-371 · 01 19-1.
- [x] 1 스위치 [x] 2 닫힌 공개 [x] 3 한 장 모양 [x] 4 베타 그대로 [x] 5 열기 = 한 줄 — 검증 = ai-out/R111.txt.

## 2026-11-21 — 빅맥지수 빼기 · 공식 로고 · 문항 풀 한 벌 (R110, MAIN · D-370)
- 무엇: worldprice hidden · BrandLogo(새) · 파비콘 · 아이콘 · manifest · 이름 퀴즈도장 · questionPool.ts 한 벌(지문 = 행 수 + xmin) · pool-equiv · pool-sizes · logo-icons(새) · SERVER_HEAP_MB · 검사 서버가 .env 자리 설정을 안 물려받게(config) · docs 02 §10 · 07 · 10 §81 · 11 4-5 · 18 §15.
- [x] 0 빅맥지수 [x] 0-2 로고 [x] 1 풀 한 벌 [x] 2 확인(381 조합 · 봇 75 · verify · 부하 300/1,000) — 검증 = ai-out/R110.txt.

## 2026-11-20 — 두 자리(공개 · 베타) + 저작권 표기 (R109, MAIN · D-369)
- 무엇: shared/src/site.ts · credits.ts(새) · settings(validateRoomSettings hidden) · minigame(setSiteHiddenMinigames) · server/src/site.ts(새 · siteOf · 공개 숨김 계산) · migrations/0039 · session/accounts(is_friend) · authRoutes(가입 막기 · 지인만 · me.site) · index(/api/site · noindex · /api 지인 검사) · socket(자리 · 방 자리 · 다른 자리 방 막기 · 설정 · 연습 · 치이카와) · start(공개 사본 · games.site) · minigameItems(지인 전용 항목 · 출처 줄 저작자+라이선스) · minigameRoutes · emojiRoutes · shopRoutes · snapshot · question(미리듣기 베타만) · client site.ts(새) · main · AuthScreen · GameSettings · InfoText(출처 · 라이선스) · QuizReveal(어느 쪽? 출처 줄) · scripts/friend-set.mjs(새) · ops 메뉴 21 · tunnel-probe(checkFriendHost) · cloudflared.example.yml · seed · DATA_LICENSE · docs 01 §19 · 02 §9 · 03 · 11 4-4 · 18 §14 · 21 §8 · 22(새).
- [x] 0 지인 전용 목록 [x] 1 주소 · 계정 [x] 2 방 [x] 3 표기 · 문제 라이선스 [x] 4 확인(봇 site · ui-check --r109) — 검증 = ai-out/R109.txt.

## 2026-11-20 — 동시접속 부하 재기 (R108, MAIN · D-368)
- 무엇: scripts/load.mjs(새 · 부하 봇 · 검사 서버 3410) · scripts/load-probe.mjs(새 · --import 서버 측정기 — 서버 코드 안 고침) · docs 10 80절 · 13 A132 · 찬종-확인 9절.
- 결과: 300명 · 1,000명 기준 안 · 1,500명 올리다 PC 메모리 바닥(시스템이 멈춤 — 3,000명 못 감). 이 PC ≈ 1,000명 · N95 어림 ≈ 1,000명 · 병목 1위 = 판마다 문항 풀 전체를 방마다(game/start.ts:344).
- [x] 1 부하 봇 [~] 2 재기(3,000 못 감) [x] 3 풀이 — 자세히 ai-out/R108.txt.

## 2026-11-19~20 — 고정 주소(quizdojang.com) 준비 + 공개 대비 보안 (R107, MAIN · D-364~367)
- 무엇: scripts/tunnel-probe.mjs(tunnelPlan · checkTunnelConfig) · dev-tunnel · play · ops · ops-lib(고정/임시 · 이름 붙인 터널 PID) · ops/cloudflared.example.yml · server/src/security/(limits · http · socket — 진짜 IP · 로그인 잠금 · 가입 한도 · argon2 줄 · 보안 헤더 · CSP · JSON 오류 · 소켓 Origin · 연결 수 · 이벤트 속도 · 메시지 크기 · 방 만들기 한도) · config.ts(HOST · SEC_*) · authRoutes · reportRoutes(IP 함수) · index.ts(127.0.0.1 · /debug 이 PC 만 · 정적 파일 캐시) · docker-compose(127.0.0.1:5434 · POSTGRES_PASSWORD 이름) · npm audit 패치 · bot attack(새 · 26) · ui-check CSP 위반 0 · docs 21(새) · 11 4-1~4-3 · 02 · 10 79절 · 찬종-확인 6절.
- 중간에 PC 메모리 부족으로 봇이 멈춰 재부팅 뒤 이어서 했다(11-20).
- [x] A 고정 주소 갈래 [x] B 보안 1~9 [x] C Cloudflare 문서 [x] D 문서 — 검증 = ai-out/R107.txt 2 · 3절. 실제 고정 주소 연결은 찬종 할 일(0절).

## 2026-11-19 — 외부 공개 문제집 흔적 지우기 · DB 줄 · 코드 · 문서 (R106, MAIN · D-363)
- 무엇: migrations/0038(새 · 줄 삭제만 · 멱등) · 옛 0001 · 0002 · 0005 글에서 이름 뺌(migrate.mjs 는 파일 이름만 본다 — 확인) · client/src/App.tsx 주석 · README · .gitignore · ai-out/README · docs 00 · 05 · 09 · 11(옛 수확 흐름 절 뺌) · 06 · 07(D-036 · D-042 · D-147 본문 → 한 줄) · ai-out/R002~R036 21파일.
- dev(quizweb_dev): 문항 10 · game_questions 9 · answer_events 14 · question_answers 20 · question_experiences 4 · review_queue 10 · sources 1 지움(판 7개 · 2026-09-10~15 · 전적 · 지난 판 문제 API 정상). 빈 DB 에 0001~0038 오류 0.
- [x] A 마이그레이션 [x] B 코드 · 루트 문서 [x] C 기록 문서 — 검증 = ai-out/R106.txt 2절.

## 2026-11-19 — 정답 인정어로 맞혔을 때 공개 화면에 한 줄 (R105, MAIN · D-362)
- 무엇: server game/answer.ts(winnerAnswerOf) · game/question.ts(resolveQuestionSync 네째 인자 · resolution · question.resolved 에 winnerAnswer) · socket/index.ts(정답자 글 넘김) · rooms/types.ts · snapshot.ts(공개 때만) · client Question.tsx(PC 아래 줄 · 모바일 같은 줄) · josa.ts(으로/로) · useRoom.ts · styles.css · vitest winnerAnswer.test 7 · euroParticle.test 2 · ui-check --r105(새) · bot altanswer(새).
- [x] A 서버 + 화면 한 줄 [x] B 공간 확인(모바일은 같은 줄) [x] C 봇 — 검증 = ai-out/R105.txt 2절.

## 2026-11-17 — 소리를 영상과 한 집안으로 (R104, MAIN · D-361)
- 무엇: client/src/sound.ts — 기본 배경음 bell '포근한 종'(영상과 같은 곡) · 8비트 게임기(chip) 삭제 · 정답 = 종 네 음 · 게임 시작 = 종 시그널 · 마지막 5초 = tick 과 같은 '똑' · mine / mg-final 반짝 시작 +0.32 · 옛 저장 곡은 판 번호(bgmVer 2)로 한 번 bell. prefsSync · api(bgmVer) · server authRoutes(곡 목록 bell · bounce · bgmVer) · prefs.test 1 · LabSound 이름 둘 · ui-check --sound(bgm:bell · r104BgmFlow 7칸) · 01 소리 줄.
- 검증: typecheck · test 784 · ui-check:sound 12/12 · 그림 docs/design/r104. 귀로 듣는 확인은 찬종(R104.txt 0절).

## 2026-11-17 — 문항별 통계가 쌓이게 · 뽑아 볼 수 있게 (R103, MAIN · D-360)
- 무엇: 조사(무엇이 남는가 — R103.txt 1절) · migrations/0037_play_events.sql(추가만) · server db/playEvents.ts(새) · game/question.ts(trackPlay · schedulePlayEvents) · socket/index.ts(판정 뒤 trackPlay 한 줄) · rooms/types.ts(PlayTrack) · vitest game/playTrack.test.ts(새 3) · scripts/question-stats.mjs(새 · npm run stats:questions) · data/stats/question-stats.json.
- [x] A 기록(0037 dev · test 적용) [x] B 뽑는 스크립트 [x] C 문서 · 보고 — 검증 = ai-out/R103.txt 2절.

## 2026-11-15 — 제보 #129 · #130: 제보 목록 전부 + 정답 / 많이 말하기 30초 / R101 남은 것 (R102, MAIN · D-359)
- 무엇: #129 사실 확인(answer_events · near_misses · 서버 로그) — 찬종 제출 "모모노케히메"(거리 1 · 오답 맞음) · 승자 590 · "늑대소녀" 정답 처리 없음. client reportRecent(정답 · 200) · AppReport(전부 보임 · 정답 칸) · useRoom · styles · shared minigame.ts(설명 줄 초 = 상수) · topics.ts(MANY_PLAY_SEC) · server topicGames(세트 timeSec 무시) · MinigameStage · ReactionTap(안내 초 = 상수) · DB topic_sets.time_sec 30(실 43 · dev 6) · ui-check r102(새) · 캐치 캔버스 기대 560 → 500(D-352) · 노래 결과 · 공개 맞춤 ② 줄임.
- [x] A 제보 목록 [x] B 많이 말하기 30초 [x] C 캔버스 기대 [x] C 채팅 6줄(r101 24/24) — 검증 = ai-out/R102.txt 2절.

## 2026-11-14 — 실전 피드백: 라이어 단계 줄 · 토론 / PC 채팅 6줄 + 스크롤 0 / 캐치마인드 선착순 · 포기 (R101, MAIN · D-358)
- 무엇: 찬종 11-13 저녁 9판 피드백 셋. shared liar.ts(discuss · LIAR_STEPS · liarStep · discussNeed · 시간) · draw.ts(ROUND_MS 120 · SCORE_SOLVER/DRAWER) · server liar/engine.ts(discuss · tally 없앰 · liarDiscussEnd) · draw/engine.ts(첫 정답에 끝 · drawGiveUp) · socket(liar.discussEnd · draw.giveUp) · LiarStage.tsx(단계 줄 · 토론 칸 · 결과 줄 · 이의제기 = 공개 뼈대) · DrawStage.tsx(포기 + 확인) · Lobby.tsx(PC 맞춤) · styles(R101 블록) · GameSettings 설명 · bot.mjs · ui-check.mjs(r101 흐름 + 라이어 흐름 넷 토론) · ui-check-bundles(r101 · r101-before).
- 검증: typecheck · vitest 57 파일 777 · build · 봇 liar 31/31 · liarfool 9/9 · draw 24/24 · ui-check r101 22/24(고치기 전 12/24) · 끝 점검 묶음은 R101.txt 4절.
- 남은 것: 노래 결과 1536×730 · 1280×720 채팅 5.3줄 · 1280×720 노래 공개 5.8줄(페이지 스크롤은 0) · 폰 스크롤(360×740) 은 적기만.

## 2026-11-13 — 운영 손질: 백업 건너뜀 · 포인트 여러 명 · 검사 임시 프로필 · 메모리 점검 메뉴 (R100, MAIN · D-357)
- 무엇: 찬종 11-13 ⓐ "ops 에서 하나 할 때마다 백업" ⓑ C 드라이브 360MB(`%TEMP%\quizui-*` 183개 · 9.1GB) ⓒ "메모리가 점점 줄어 재부팅". scripts/ops.mjs(backupIfStale · 메뉴 6 여러 아이디 · 메뉴 20) · backup-prune.mjs(최신 3 · freshBackup) · points-grant.mjs(--login a,b,c) · play.mjs(migrate 전 늘 백업) · 새 proc-lib.mjs(guardExit · sweepTemp · classifyProcs) · mem-check.mjs · ui-check.mjs · bot.mjs.
- 검사: typecheck · vitest 57 파일 774(새 proc-lib 9 · backup-prune 4) · build · ui-check:copy 15/15 ×2(임시 폴더 56 → 1 · 두 번째 실행 quizui 1 → 1) · 봇 grant 13/13(여러 아이디) · signup 8/8 · ops 메뉴 6 검사 DB 로 한 번(2명 지급 · 없는 아이디 뺌 · 백업 건너뜀 줄) · 부모 강제 종료 · SIGINT 실험(R100.txt 3절).
- 남은 것: node 부모가 죽으면 Windows 작업 개체가 자식을 즉시 끝내 exit 처리가 못 돈다 → 그 실행의 프로필 하나는 다음 실행의 시작 쓸기(30분 뒤)가 지운다.

## 2026-11-13 — 평가 없앰 · 겹치면 무효 여러 답 · 노래 가림막 불투명 (R099, MAIN · D-356)
- 무엇: 찬종 폼(#126 #127 · 11-13 가림막) — 평가 입력 전부 삭제(목록 + 제보는 남김) · unique = 15초 여러 답 · 겹친 항목 전원 0 · 판 점수 = 안 겹친 정답 수 · 가림막 --mask-bg 불투명.
- 같이 찾은 결함: 사무실 테마에서 가림막 · 흑백이 지워져 표지가 다 보임(R096~) · 다음 곡 첫 그림에 앞 곡 남은 시간이 쓰여 표지 90% 노출(Question remainMs ↔ endsAt 짝).
- 검사: 봇 71/71 · npm run verify 단계별 전부 통과 · ui-check 묶음 r096 · r080 · r056 · r068 · r071 · r064 · r073 통과(R099.txt 4절).

## 2026-11-13 — 노래 방식 판 소리 없음 (R098, MAIN · D-355)
- 무엇: 찬종 실전(11-12 밤 · PC 4대) + 11-13 0시 찬종 혼자 판 "▶ 듣기 눌러도 안 남" 재현 → 원인 = 실 서버 화면이 개발용 React 로 빌드(play.mjs 가 .env NODE_ENV=development 를 빌드에 넘김) → StrictMode 이중 실행에서 SongPlay 가 곡을 다시 안 틂. scripts/play.mjs(빌드 NODE_ENV=production · jsxDEV 막음) · client/src/SongStage.tsx · client/src/minigame/songAudio.ts.
- 재현: tmp/r098/repro.mjs(헤드풀 Chrome 157 · CDP 진짜 클릭) — 운영용 빌드 7조건(1280 · 2560 · 터널 https · --autoplay · 손님 클릭 · 새 주소 · 혼자 · 두 판 잇달아) 전부 정상 → 실 3000 묶음이 jsxDEV → 개발용 빌드 + 혼자 방에서 idle + 버튼 · 누르면 무음 재현 · 고친 뒤 개발용 · 운영용 둘 다 playing.
- 검사: typecheck · vitest 773 · build · npm run verify(R098.txt 3절).
- 남은 것: 늦게 누르면 곡 처음부터(A123 ④) · 폰 못 봄.

## 2026-11-11 — 검사 정리 · song:feedback (R097, MAIN · D-354)
- 무엇: R096 끝 점검 verify 실패 7건 재현 → 전부 낡은 기대 · 검사 타이밍. scripts/ui-check.mjs 기대 고침(spam A D-314 · leave E D-323 · social B D-262 프로필 카드 · minigame E 12종 D-286 · 케이크 목표 D-261 · signUp 탭 기다림) · `scripts/song-feedback.mjs` + `npm run song:feedback`.
- 문제: social B 낡은 기대가 예외를 내 그 묶음 뒷부분(방장 카드 · C-1 · C-2 …)이 R063 뒤로 안 돌고 있었다 — "61 중 59" 가 실제보다 좋아 보였다.
- 검사: npm run verify 단계별(ai-out/R097.txt 3절) · song:feedback --db test(봇 평가 3) · 실/개발 DB 읽기 0건.
- 남은 것: 없음(게임 코드 결함 0). 실 평가는 메뉴 3 → 1 뒤 방식 판을 해야 쌓인다.

## 2026-11-11 — 노래 V051 반영 · weak 45 비활성 (G062, GEN · 파일만 · DB 0)
- 무엇: V051 대조 + 찬종 결정 — data/minigame/song/items.json 만: weak 45 `inactive`(inactiveReason "G062 #117 보편성 약함") · titleVariants +5 · genre 2(사랑했나봐 → OST · 사건의 지평선 → 발라드). 레전드 3 · 반대 4 · 불확실 3 손대지 않음.
- 문제: 없음(45 전부 verified 였음 · 변형 중복 0). 얇은 장르(kr R&B 8 · 포크/인디 8 · OST 10 · pop R&B 1 · 트로트 0)는 확대 G063 몫.
- 검사: scripts/g061-song.mjs 위반 0 · 활성 207(설계 예상 일치). 결정 DG-100. 남은 것: R096 → 메뉴 1 적재.

## 2026-11-11 — 노래 292 재분류 (G061, GEN · 파일만 · DB 0)
- 무엇: 찬종 제보 #117(노래 맞히기 = 방식 · 한국 세부 장르 · 팝송 · J-pop · 21세기만 · 외국곡 한글 발음 초성) — data/minigame/song/items.json 에 category · genre(+genreWhy) · titleKo · legend(+legendWhy) · inactiveReason. 20세기 63 중 레전드 23 · 나머지 40 inactive.
- 문제: 지금 minigame-load 는 새 칸을 "모르는 칸"으로 거부 — R096 전에 메뉴 1 을 돌리면 노래 252 가 전부 쉬게 된다(데이터 손실 아님). 보고서 2절 결정 필요.
- 검사: scripts/g061-song.mjs 위반 0 · minigame-song.test 5/5 · minigame-load dry-run = 형식 거부 252(모르는 칸 — 예상). 결정 DG-099. 남은 것: V051 · 찬종 목록 확인 · R096.

## 2026-11-10 — #2458 혼성 문항 고침 (G060, GEN · DB 쓰기 = 이 한 행)
- 무엇: 찬종 제보 #122("이건 양궁에서만 쓰는 말은 아니잖아") — 질문을 "양궁 · 사격 · 육상과 수영 계주처럼 여러 종목에서 … 두루 무엇이라" 로 · 힌트(합창) · 해설(도쿄 올림픽 혼성 종목) 다시 · scripts/g060-apply.mjs 로 두 DB.
- 문제: 브리핑 예시 탁구 · 배드민턴은 "혼합 복식" 이라 다른 답이 나올 수 있어 사격으로 바꿈. backup.mjs 는 DB_NAME=quizweb_dev 여도 파일 이름이 quizweb-* 라 실 백업 정리(최신 5)에 섞임 → dev 백업 이름을 quizweb_dev-g060-* 로 바꿈(실 백업 하나가 정리로 지워짐 — 221145).
- 검사: dry-run 두 DB 같음 · checkAnswerSet · checkHint · crossans 통과 · hint-check-active 막힘 0(quizweb 7,880 · quizweb_dev 7,396). 결정 DG-098. 남은 것: 없음.

## 2026-11-10 — 답 두 개 묶음 문항 정리 (G059, GEN · DB 쓰기 = 고친 행만)
- 무엇: 찬종 제보 #119("답을 두 개 적으라는 문제는 없애") — 브리핑 SQL 후보 36(실) · 35(dev) 전수 판정 · #2189 컬링 "진로와 거리" → 거리는 질문에 주고 "진로" 하나만(변형 방향 · 경로 · 힌트 · 해설) · scripts/g059-apply.mjs 로 두 DB · 15 §1 A9.
- 문제: 브리핑 추정 ≈60 보다 적음(브리핑 SQL 그대로 36) → 느슨한 추가 검사 27 도 봄 — 대상 0. dev 는 쓰기 전 백업 안 함(backup.mjs 기본 = quizweb) — undo json 으로 대신.
- 검사: dry-run 두 DB 일치 · checkAnswerSet · checkHint · crossans 경고 0 · hint-check-active 막힘 0(두 DB). 결정 DG-097. 남은 것: 없음(다음 판부터 반영).

## 2026-11-11 — R096 노래 맞히기 = 방 방식 (MAIN · D-353 · 큰 라운드)
- [x] A 적재 — minigame-song 새 칸 · inactive · 넣을 것 0 이면 exit 2 · dry-run 쉼 미리보기 · 메뉴 1 줄(dev song 207 활성 · 86 쉼)
- [x] B 방식 'song' — 설정(곡 수 · 분류 · 연대 · 20세기 명곡 · 한국 장르 · 칩 수) · 시작 검사 · 미니게임 song 숨김
- [x] C · C-2 · C-3 판 — 퀴즈 엔진 재사용(문항 = 곡) · 채팅 정답(글 숨김 + 시스템 줄) · 가수 본인 알림 · 15초 초성 · 표지 시계 공개 · 실패 과반 넘김 · 평가(minigame_results)
- [x] D 공개 · 결과 — 제목 · 가수 · 칩 · 맞힌 줄 · 곡 목록 · Apple 표기 뺌(미니게임 공개도)
- [x] E 검사 · 문서 — 단위 · 봇 song · ui-check r096 · r084 개정 · 봇 전체 · 낡은 봇 기대 5곳 고침
- 무엇: 찬종 #117 + 2026-11-11 답. 새 엔진 대신 퀴즈 QUESTION_ACTIVE/RESOLVED 를 그대로 쓰고 문항 자리에 곡(CurrentQuestion.song) — 스킵 · 일시정지 · 재접속 · 소감 · 뒷북 · 마스킹이 그대로 온다. 기록은 마이그레이션 없이 games.mode 'minigame' + minigame_runs 'song'.
- 문제: ① 단위 검사가 가수 변형이 matcher 에 빠진 결함을 잡음 ② 소감 칸이 비었다(정답 글을 숨기니 정답자 글 기준점이 없음) → 마지막 줄 기준 ③ 1280×720 공개에서 채팅 입력칸이 밀려 나감 → 키 ≤ 900 은 공개 때 표지 23vh ④ 브리프 "평가 = 퀴즈 표에 song id" 는 questions FK 라 불가 → minigame_results.input.rate ⑤ 봇 전체에서 R096 과 무관한 낡은 기대 5곳(lobby 중급 기본 · shop/minigame 포인트 식 point_grants 빠짐 · draw 초성 길이 1 · mgduo 16개) 고침.
- 검사: R096.txt 끝 점검 표. 실 3000 · 터널 · 실 quizweb 쓰기 0(reports:handle 만). 남은 것: 체감 A122 · 적용은 메뉴 3 → 1 [1](R092 ~ R096).

## 2026-11-11 — R095 실전 제보 3차 (MAIN · D-352)
- 무엇: 찬종 실전 제보 #116(캐치 초성 한 글자 · 도구 글자 → 아이콘 · 팔레트 동떨어짐) · #117 앞부분(미니게임 채팅 줄이고 판 크게) · G060 백업 이름 사고 — shared drawInitials(generateHint 낱말마다) · DrawStage 아이콘(Lucide) + 색 점 팝업(useDismiss) · styles .draw-toolrow/.draw-color-pop · .mg-card 칸 ≥ 반 · backup.mjs/backup-prune DB 이름 · ops 메뉴 19 같은 규칙.
- 문제: 옛 `.draw-tools > .draw-tool { margin: 0 }` 를 지우자 앱 button 기본 margin-top 14px 가 팝업 색 줄 사이에 살아남 → `.draw-tools button { margin: 0 }`. PC 옆 기둥이 overflow auto 라 팝업이 잘릴 자리 → 기둥 overflow 보임 · 맞힌 사람 목록만 스크롤. 기존 r089 검사는 팔레트를 바로 누르므로 색 점 먼저 열게 고침. lab 순서대로 장면은 카드가 없어 판 칸이 비어 보임(실제 판은 카드로 참).
- 검사: ui-check r095 전 1/4 → 후 4/4 · r089 · typecheck 0 · vitest 757 · build 0 · 봇 0. 실 3000 · 터널 손대지 않음. 남은 것: 체감 A121 · 적용은 메뉴 3 → 1 [1].

## 2026-11-11 — R094 실전 제보 화면 셋 2차 (MAIN · D-351)
- 무엇: 찬종 실전 제보 #123(번개손 결과 "나 · 퀵드로우 — 가짜 신호 1번" 칸 밖) · #124(`_` 뿐인 힌트 = 숫자 알림) · #125(채팅 줄이고 문제 넓게) — MinigameStage rx-who 두 덩이 · shared hintKind + Question "· 숫자 n자리" · QuestionText 넓은 칸 기본 글자(24 · 21 · 19) · PC QUESTION_ACTIVE/RESOLVED 문제 칸 min-height 50% · 지문 margin-block auto.
- 문제: 브리핑 C 는 `.stage` 오른쪽 열을 채팅으로 봤지만 실제는 참여자 열 · 채팅은 문제 아래(2560 309 : 926) → 폭 대신 높이를 나눔(좌석 열 그대로 · D-351 에 적음). 실험실 장면 뒤 방 만들기는 홈으로 먼저 가야 함(ui-check 첫 실행 실패 1).
- 검사: ui-check r094 전 0/3 → 후 3/3 · typecheck 0 · vitest 753 · build 0 · 봇 0. 실 3000 · 터널 손대지 않음. 남은 것: 체감 A120 · 적용은 메뉴 3 → 1 [1].

## 2026-11-10 — R093 실전 제보 화면 셋 (MAIN · D-350)
- 무엇: 찬종 친구 실전 제보 #120(순서대로 "보기가 버튼에서 중앙 정렬이 안됨") · #121(로비 "|" · 결과 내 줄 테두리 짤림) — styles.css 만: .order-card::after(아래 같은 높이 빈 칸) · .order-label 줄바꿈 · .team-sep 선 → 여백 · .ranking li.mine outline → inset box-shadow.
- 문제: "분류 선택할 때 |" — 분야 줄엔 구분자가 없고 방식 줄 팀전 앞 1px 선이 유일 → 그것으로 판단. 검사 중 m360 긴 보기가 카드 밖으로 나가는 것도 발견(버튼 nowrap 상속) → 함께 고침. 같은 시각 GEN G059 가 같은 작업트리에서 문서를 고치는 중 → 내 줄만 index 에 얹어 커밋.
- 검사: ui-check r093 전 0/3 → 후 3/3 · typecheck 0 · vitest 750 · build 0 · 봇 0. 실 3000 · 터널 손대지 않음. 적용은 메뉴 3 → 1 [1](R092 와 같이).

## 2026-11-10 — R092 노래 맞히기 제목만 · 첫 사람만 +1 (MAIN · D-349)
- 무엇: 찬종 실전 피드백 — 정답 제목만 · 곡마다 첫 사람만 +1 · 맞히는 순간 곡 끝 → 공개 → 다음 곡 · 가수 = 'artist' 알림(점수 없음 · warn 색) · SONG_FIRST_POINT · songWinner · reveal.winner · 공개 "○○ 님이 n초 만에 맞혔어요".
- 문제: 옛 ui-check r084 · 봇 노래 판이 둘 다 · 3·2·1 기대 → 새 규칙으로 개정 · 판2(재생 실패)는 제목이 먼저 들어가면 곡이 끝나 실패 보고를 앞으로 옮김 · 봇 포트 3400 이 이번엔 예약 범위(3308–3907) → 기본 3200 으로 돌림.
- 검사: vitest 750 · smoke 12 · 봇 mgonly 75 · ui-check r084 10. 실 3000 · 터널 손대지 않음. 남은 것: 체감 A119 · 적용은 메뉴 3 → 1 [1].

## 2026-11-10 — 이모지 문항 활성 적재 (G058, GEN · DB 쓰기 = 적재 + worth)
- 무엇: V050 fixes 151 · drop 22 를 generated/g057 에 기계 적용(scripts/g058-emoji-apply.mjs) · 바뀐 줄 132 재블라인드(sonnet 1 — 되돌림 3) · 해설 새 줄 풀이 129 · pipeline-load --round g057 활성 729 를 quizweb · quizweb_dev 둘 다 · worth 2(scripts/g058-apply-worth.mjs).
- 문제: V050 힌트 안 2 가 H2 막힘 → GEN 다시 씀 · variant-add 2 는 정규화로 이미 받음 · 모래시계 category 는 리프 없음 · dev 는 옛 사본(활성 6,667) · crossans 경고 355 → 1,077(흔한 낱말 정답).
- 검사: 게이트 두 DB 729 통과 · 막힘 0 · 적재 뒤 hint-check-active 막힘 0 · 기존 활성 7,151 변경 0 · 두 DB g057 729 · worth 2 729. 결정 DG-096. 남은 것: 찬종 테스트 2 · 설계 결정 3(G058.txt 2절).

## 2026-11-10 — 이모지 제목 퀴즈 문항 파일 (G057, GEN · 파일만)
- 무엇: web-desk/emoji _merged 837(분야 20 · 01 두 벌)을 본게임 문항으로 — 정답 하나에 문항 하나 합치기 86 → 751 · generated/g057 41 파일(질문 "<이모지> — 이모지가 나타내는 <갈래>는?" · 힌트 emoji-v1 · 점수 emoji-v1 · 카테고리 분야별). scripts/g057-emoji-build.mjs(멱등).
- 문제: 해설에 힌트를 되풀이하니 hint-check explain 경고 806 → 해설은 이모지 풀이만(83). 갈래 "일본 애니메이션" 이 정답 "일본" 과 answer-in-question → roundDupOk. 같은 정답 활성 대조가 브리핑 18 이 아니라 200(셈 방식 차이 — 그대로 둠).
- 검사: 빌드 기계 검사 문제 0 · pipeline-load --round g057 --gate-only 751 통과 · 막힘 0. 결정 DG-095. 남은 것: V050 → G058 활성 · 설계 결정 4(ai-out/G057.txt 2절).

## 2026-11-10 — 라이어 새 주제 4 확정 (G056, GEN · 파일만)
- 무엇: V049 fixes 47(4 세트) 전부 적용 — fool 교체 44 · diff 3 · sub 1 · 변형 뺌 2 → 명절 · 학창 시절 · 술자리 · 카페 메뉴 verified(v2). 길거리 간식 파일 삭제(찬종 "주제를 버림") · topics-check LIAR_NEW_G055 에서 뺌. unsure 전부 유지.
- 검사: 적용 스크립트 문제 0(이름 · 변형 유일 · fool 2~3) · 두 번 돌려 변화 0 · topics-check 80 막힘 0 · topics-load dry-run 80 · 10,245 · 넣지 않음 0 · 라이어 19 주제 1,565. 남은 것: 메뉴 3 → 1 [1] → 테스트 2.

## 2026-11-10 — R091 라이어 맞히기 이의제기 (MAIN · D-348 · 0036)
- 무엇: 맞히기 오답 직후 새 단계 appeal(라이어만 [이의제기] · 8초) → appealVote(라이어 빼고 인정/기각 · 10초) → 인정 > 기각이면 guessOk true · 공개 한 줄 · 0036 liar_rounds.appeal · `npm run liar:appeals`(읽기만 · 변형 후보). 찬종 안 그대로 · 라이어만.
- 결정: 이의제기 단계부터 키워드 · 답을 모두에게(견줘야 투표 가능) · 채팅 키워드 거부도 그때부터 풂 · 낼 사람 0 이면 단계 없음.
- 검사: vitest 748 · smoke 12 · 봇 liar 26 · liarfool 9 · ui-check r091 4(새). 남은 것: 체감 A118(시간 · 남용).

## 2026-11-10 — R090 마무리 (MAIN · 코드 변경 없음)
- 못 돌린 끝 점검 넷을 하나씩: 봇 mgonly 75/75 · ui-check r088 3/3 · r087 8/8 · main-behavior 326/326 — 실패 0. 3200 은 이번엔 예약 범위 밖(기본 포트 그대로). R090.txt 끝 점검 표 반영.

## 2026-11-10 — 라이어 새 주제 5 (G055, GEN · 파일만)
- **무엇을**: web-desk/liar3 _merged 184(누구나 5 주제)를 새 파일 5 로 → liar-holiday · school · drinking · cafe · streetfood 181(candidate). **왜**: 찬종 "라이어 키워드는 보편성" — 팬 주제 11 · 약한 4 버림.
- **어떻게**: scripts/g055-liar3.mjs(g053 꼴 · 뺌 3 · fool 바꿈 3 · 변형 뺌 5 손 표) · topics-check 에 이 5 파일 하한 28.
- **검증**: topics-check 81 막힘 0 · topics-load dry-run 넣을 76(10,094) · 넣지 않음 5 · 라이어 verified 15 · 1,414 그대로. **결정**: DG-093. **남은 것**: V049 fool 전수 → G056.

## 2026-11-10 — 라이어 2차 적용 + 기존 세트에 합치기 (G054, GEN · 파일만)
- **무엇을**: V048 fixes 131 을 liar-*-2 15 에 적용 → 기존 liar-<주제>.json 뒤에 붙이고 -2 삭제 · 니드런 변형 4. **어떻게**: scripts/g054-liar2-apply.mjs(g049 꼴 · 변형 8 은 손 표 · 합친 뒤 세트 안 유일성 · fool 검사).
- **문제**: V048 이 경호원 · 이발사의 두 fool 에 같은 교체어를 줌 → 하나만 넣고 fool 2 · to null 2 도 fool 2 로 남아 채움 0.
- **검증**: topics-check 76 막힘 0 · topics-load dry-run 넣을 76(verified 76) · 10,094 · 넣지 않음 0 · 테스트 5/5. **결정**: DG-092.

## 2026-11-10 — R090 쌓인 수정 (MAIN · D-347 · 0035)
- 무엇: 정답 비교 특수문자 전부 무시(flexCanon stripSymbols · 저장 열쇠 그대로 · 예외 셋) · 캐치 다시 실행 · 전체 지우기 되돌리기 · 주제 추첨 group 한 자리 · 객관식 5연속 + 저장 보기(question_choices · choice-load · 메뉴 1 · 숨김 그대로) · 겹치는 이름 안내 예시 뺌 · 라이어 안 들켜도 맞히기 +1 · 방장 제시어 주제 고르기(라이어 · 캐치 · /api/minigame/topics).
- 문제: 새 표준형이 topics-check 유일성에서 니드런♀/♂ 를 막음 → 막힘은 옛 꼴 · 지운 꼴은 경고 / 수 예외가 "7.4 남북공동성명" ≠ "74" 를 만듦 → 수 꼴 정답만 / 봇 liar 키워드 거부 시험이 첫 차례가 라이어면 빠지던 우연 실패 / 윈도 예약 포트(3158–3257)가 봇 기본 3200 을 막음 → `--url http://localhost:3400`.
- 검사: 봇 draw 22 · liar 21 · liarfool 8 · topicsets 10 · ui-check r089 5 · r090 4(새) · 끝 점검은 R090.txt.
- 남은 것: 객관식 데이터(GEN · options.json) 뒤 hidden 끄기 · optIn 표시(GEN) · 체감 A117.

## 2026-11-10 — V049 라이어 새 주제 5 전수 판정 (VERIFY · 판정만 · DB 없음 · 웹 0)
- 181 항목 · fool 543 전수 — 교체 50(tooClose 48 · tooFar 2 = 9.2%) · remove 0 · diff 5 · sub 1 · 변형 2. verified 1(카페) + candidate 4. 길거리 간식은 약한 주제로 소견.
- 쓴 것: 새 5 파일 verify 칸 + status · items 불변 · `ai-out/V049.txt` · `audit/v049-topics.json` · `audit/v049-raw/apply.mjs` · 13 C128 · CV-183~184.
- 남은 것: CV-183(G056 적용) · 길거리 간식 보충 여부 · 교체를 줄일지 설계 결정.

## 2026-11-10 — V048 라이어 제시어 2차 15 파일 전수 판정 (VERIFY · 판정만 · DB 없음)
- 570 항목 · fool 1,710 전수 — 교체 94(tooClose 63 · tooFar 10 · bad 21 = 5.5%) · remove 3 · dup 2 · diff 21 · 변형 8. verified 2 + candidate 13.
- 쓴 것: liar-*-2 15 파일 verify 칸 + status · items 불변 · `ai-out/V048.txt` · `audit/v048-topics.json` · 13 C125 · CV-181~182.
- 남은 것: CV-181(G054 적용) · 인물 unsure 설계 결정.

## 2026-11-10 — 라이어 제시어 2차 합치기 (G053, GEN · 파일만)
- **무엇을**: web-desk/liar2 600 → liar-*-2 15 파일(candidate). **어떻게**: g053-liar2.mjs(DROP · FOOL_FIX 표 · 기존 겹침 · 한 글자 · 같은 주제 안 변형 겹침 · 특수문자 변형 자동).
- **문제**: 처음엔 변형 겹침을 라이어 전체로 봐서 주제 사이 같은 단어(아이유 · 싸이)의 변형을 뺌 → 같은 주제만 보게 고침 · Disney+ 특수문자 막힘 → 뺌 · 악기 27 · 과일·채소 32 → -2 하한 20.
- **검증**: topics-check 91 막힘 0 · topics-load dry-run 76 세트 그대로(넣지 않음 15) · 테스트 5/5. **결정**: DG-091.

## 2026-11-10 — 작은 데이터 고침 (G052, GEN · 파일만)
- **무엇을**: V047 fix 중 토르소 · 하정우 remove(나머지 kept) · 시·군·구 "광주" 를 전남광주통합특별시 쪽 정답 · 경기 광주시 변형 2.
- **검증**: topics-check 76 막힘 0 · topics-load dry-run 76 세트 9,529 · 넣지 않음 0. **결정**: DG-090.

## 2026-11-10 — V047 캐치마인드 2차 표본 300 판정 (VERIFY · 판정만 · DB 없음)
- 표본 300(씨앗 20261110) 문제 1 → 0.33% < 5% → 새 14 파일 verified · 남은 연예인 106 읽기 — 논란 4 remove 제안.
- 쓴 것: draw 14 파일 verify 칸 + status · items 불변 · `ai-out/V047.txt` · `audit/v047-raw/` · 13 C122 · CV-180.
- 남은 것: CV-180(설계 확인 뒤 G) · 메뉴 1.

## 2026-11-10 — 캐치마인드 2차 합치기 + 지하철 마무리 (G051, GEN · 파일만 · DB 쓰기 없음)
- **무엇을**: gen.md — V046 fix 2 → metro 13 verified · 웹 catch2 keep 4,621 을 캐치 세트에 합침(g 칸 · etc 나누기 · 연예인 거름).
- **어떻게**: g051-catch2.mjs(연예인 남김 표 · 논란·비속 표 · 같은 말 합침 · etc 를 제목 · 나라 · 몸 낱말 표로 나누고 나머지 개념 · draw-*-2 별도 파일) · topics-check(g · 상한 2,000) · g044-topics-cross(캐치 세트끼리 0) · topics-load dry-run.
- **문제**: 처음엔 웹 var 가 다른 항목 이름과 겹치면 var 만 버려 같은 말 짝이 둘로 남음(예수/예수님 · 월급/봉급 17 쌍) · 대표가 덜 흔한 이름(와이프 · 디스카운트) → 합침 규칙 · 대표 순서로 고쳐 다시(C2) · 탈것-2 36 이 하한 40 에 걸림 → -2 조각은 하한 없음.
- **결정**: DG-089.
- **검증**: topics-check 76 세트 막힘 0 · 캐치 세트 사이 겹침 0 · topics-load dry-run 62 세트(넣지 않음 14) · 테스트 5/5.
- **남은 것**: V047 표본 300 · 적용 라운드 · 메뉴 1.

## 2026-11-10 — V046 수도권 전철 13 세트 + 시·군·구 추가분 대조 (VERIFY · 판정만 · DB 없음)
- 609 역 + 추가분 49 대조 — metro verified 11 · candidate 2(4호선 과천정보타운 미개통 · 경의중앙 변형 "항공대") · 시·군·구 추가분 fix 0.
- 쓴 것: metro-* 13 + kr-municipality verify 칸 + status · items 불변 · `ai-out/V046.txt` · `audit/v046-raw/` · 13 C120 · CV-178~179.
- 남은 것: CV-178 적용(다음 G) · 메뉴 1 · CV-179 설계 결정.

## 2026-11-10 — 수도권 전철 호선별 세트 (G050, GEN · 파일만 · DB 쓰기 없음)
- **무엇을**: gen-next.md — 옛 seoul-subway-station(G049 삭제)을 노선 하나 = 세트 하나로(13).
- **어떻게**: 위키백과 노선 문서 13 원문(action=raw) → g050-metro.mjs(역 목록 표 행마다 첫 역 링크 · 기울임 = 미개통 · 직결 구간 표 · 옛 변형 물려받기) → topics-check(group).
- **문제**: 굵게(''')를 기울임으로 잘못 봐 3호선 신사가 빠짐 → 고침 · 옛 변형 "암사역사공원" 이 별내선 새 역과 겹침 → 안 물려받음 · heredoc 이 정규식 백슬래시를 망가뜨려 Edit 도구로 고침.
- **결정**: DG-088.
- **검증**: topics-check 62 세트 막힘 0 · topics-load dry-run(candidate 13 은 안 넣음) · 테스트 5/5 · 제보 답 파일로 확인.
- **남은 것**: V046 · 메뉴 1 · R090(group 추첨).

## 2026-11-10 — 제시어 적용 · 노래 표기 · 범위 정리 (G049, GEN · DB = #1491 변형만)
- **무엇을**: gen.md — V044 · V045 fixes 적용(찬종 결정 3) · 노래 293 표기 변형 · closed scope · 시·군·구 넓히기 · seoul-subway-station 삭제 · #1491 변형.
- **어떻게**: g049-topics-fix.mjs(dry-run → audit → --apply · 낯선 단어 · 합침 표 · DIFF3) · g049-song-variants.mjs(--fetch KR · JP → 적용 + g049-song-hand.mjs) · g049-scope-muni.mjs(scope · 광역 · 행정시 · 일반구 — 위키백과 2 페이지) · g049-apply-q1491.mjs(두 DB · 백업 · 열린 판 0).
- **문제**: 가타카나 가운뎃점(・)이 song-check 특수문자 → · 로 바꿈 · 일반구 목록은 하위 페이지라 이름은 지식 · 수는 본문 39 와 도별 표로 맞춤 · 블루마블이 #6891 정답과 정규화가 같음(알고 넣음).
- **결정**: DG-087.
- **검증**: topics-check 49 세트 막힘 0 · topics-load dry-run 49 세트 4,432 · topics-load 테스트 5/5 · song-check 막힘 0 · question-check · hint-check-active 막힘 0.
- **남은 것**: 찬종 메뉴 3 → 1 [1] → 테스트 2 · G050(호선별) · V046.

## 2026-11-10 — R089 캐치마인드 그리기 도구 (MAIN · D-346)
- 무엇: op 목록(선 · 채우기) · 공용 1000×1000 격자 · 되돌리기 · 굵기 5 · 팔레트 12 + 세부 색 · 페인트통 · 스포이드 · 도구 띠(옆 기둥 6칸 격자 · 모바일 줄 바꿈) · 단축키.
- 검사: 봇 draw 21 · ui-check r089 4(새 — 세 화면 격자 해시 같음) · 끝 점검은 R089.txt.
- 남은 것: 다시 실행(redo) · 사파리 · 파이어폭스 경계 픽셀 차(체감 A116).

## 2026-11-09 — R088 라이어 바보형 · 0034 (MAIN · D-345)
- 무엇: 0034(제시어 칸 · scope · 라이어 모드 기록 · 캐치 힌트 기록) · topics-load · TopicStore(머리 플래그 · 겹치는 이름) · 라이어 모드 토글 + 바보형 · 추첨 가중 · 캐치 diff 섞기 · scope 표시 · "서구" 안내 · 정규화 측정 스크립트.
- 검사: 봇 liarfool 7(새) · topicsets 9 · ui-check r088 3(새) · 끝 점검은 R088.txt.
- 남은 것: 정규화에 콜론 등 넣을지(설계 — 측정 새 겹침 0) · 바보형 체감(A115) · G049 적용 뒤 메뉴 1.

## 2026-11-09 — R087 테스트 1 피드백 (MAIN · D-344)
- 무엇: 찬종 테스트 1(FHD 125%) 피드백 그대로 — 라이어 설명칸 · 채팅 분리 · 큰 줄 · 기록 패널 · 투표 바퀴 / 캐치마인드 그림판 · 선 · 힌트 셋 / OX 정렬 · 순서대로 표시 · 빙고 · 몇 년도 · 객관식 숨김 · 미니게임 수 1 · 노래 번호.
- 왜 "최소 2개": 고르기 창이 아니라 미니게임만 모드의 미니게임 수 하한 2(R066) → 1.
- 설계 판단 둘: 시민을 죽이면 라이어 승 · 캐치마인드 주제 기본 숨김(07 D-344).
- 검사: vitest 706 · 봇 liar 18 · draw 19 · mgonly 75 · topicsets 8 · ui-check r087(새 · PC 5 + 125% + 모바일 3 · 세 테마) · r082 7 · r083 6.
- 남은 것: 힌트 사용 기록 칸(0034 — R088) · 라이어 바보형 · 추첨 가중(R088 main-next).

## 2026-11-09 — V045 캐치마인드 풀 10 세트 전수 판정 (VERIFY · 판정만 · DB 없음)
- 1,651 항목 전부 판정 — remove 239 + 그림 중복 63(=18%) · diff 36 · 변형 103 · sub 4. 전부 candidate+fixes(문제 비율 8~40%).
- 쓴 것: 캐치 10 파일 verify 칸 + status · items 불변 · `ai-out/V045.txt` · `audit/v045-topics.json` · 13 C117 · CV-176~177.
- 남은 것: CV-176(G049 적용) · CV-177 · 인물 unsure 설계 결정.

## 2026-11-09 — V044 라이어 제시어 15 세트 전수 판정 (VERIFY · 판정만 · DB 없음)
- 851 항목 · fool 2,553 전부 판정(tooClose 177 · tooFar 29 · bad 62) · 1차 조각 7 세트가 과엄해 보정 기준으로 재판정 · 재독 후 교회→성당 추가 · 뉴진스 remove→unsure.
- 쓴 것: 라이어 15 파일 verify 칸 + status(전부 candidate) · items 불변 · `ai-out/V044.txt` · `audit/v044-topics.json` · 13 C112 · CV-174~175.
- 남은 것: CV-174(G049 적용) · CV-175 · unsure(뉴진스 등) 설계 결정.

## 2026-11-09 — 캐치마인드 제시어 풀 (G048, GEN · 파일만 · DB 쓰기 없음)
- **무엇을**: gen-next2.md — 나무위키 캐치마인드 정답 목록을 씨앗으로 그리기 · 보편성 판정 → draw-* 10 세트(diff) · 옛 proverb · idiom4 흡수.
- **어떻게**: g048-seed.mjs(받기 · 파싱 — 이어지는 줄 · "? 빈칸" 꼴) → 기계 거름 → 조각 4(sonnet · 지시서) → GEN 재독(사물 전부 · 캐릭터 전부 · 세트별 목록 전부 — 같은 말 · 상하위 · 문서류 · 종교 · 논란) → g048-build.mjs(표 · 세트 사이 겹침) → topics-check --fill-qid.
- **문제**: 첫 파싱 7,248(줄 이음 놓침) → 고쳐 8,122 · 사물 687 이 상한을 넘음 → 394 · 재실행 때 proverb · idiom4 가 이미 지워져 속담 세트가 비어 막힘 → git 에서 되살려 다시 · 조각 diff 가 2 로 쏠림.
- **결정**: DG-086.
- **검증**: topics-check 50 세트 막힘 0 · 캐치 세트 사이 겹침 0 · topics-load 테스트 5/5.
- **남은 것**: V045 · G049 적용 · 메뉴 1.

## 2026-11-09 — 라이어 제시어 재탄생 (G047, GEN · 파일만 · DB 쓰기 없음)
- **무엇을**: gen-next.md — 외부 목록(toz 6 페이지) + 옛 open 세트를 씨앗으로 라이어 제시어 15 세트를 새로(fool 2~3 · era · sub · diff) · 옛 open 12 삭제 · closed 태그 전부 끔.
- **어떻게**: g047-seed.mjs(씨앗 파싱) → 조각 4(opus · 지시서 한 파일 · 주제 묶음) → GEN 재독(fool 전부 · modern · diff 3) → g047-build.mjs(FIX 표 · 쓰기 · 삭제 · 태그 끔) → topics-check(칸 4 추가) · --fill-qid.
- **문제**: open 하한 60 이 라이어 세트 40~60 과 어긋남 → 라이어 세트만 40~120 · "Queen → 퀸" 고침이 1글자 막힘 → 되돌림 · 조각 판단: 1글자 씨앗(개 · 게 · 회)은 변형으로.
- **결정**: DG-085.
- **검증**: topics-check 42 세트 막힘 0 · topics-load 테스트 5/5 · topics-load dry-run verified 25 세트.
- **남은 것**: V044 · G048(캐치 풀) · 메뉴 1 은 G049 뒤.

## 2026-11-09 — 주제 세트 변형 적용 (G046, GEN · 파일만 · DB 쓰기 없음)
- **무엇을**: gen.md — V043 이 세트 파일 verify.fixes 에 적은 변형 add 171 · remove 1 을 그대로 적용(CV-172) + 구단·기업 영문 약칭 7 허용(CV-173 ②).
- **어떻게**: scripts/g046-topics-fix.mjs(dry-run → --apply · 죽은 변형 · 세트 안 겹침은 건너뛰고 목록에 — 0) · applied G046 · version +1.
- **문제**: 없음(V044 는 없음 — 새 open 8 은 G047 이 재편).
- **결정**: DG-084.
- **검증**: topics-check 막힘 0 · 경고 8 → 8 · topics-load dry-run verified 31 세트 2,604.
- **남은 것**: 메뉴 1(찬종) · G047.

## 2026-11-09 — R086 메뉴 1 리허설 (MAIN · 축소판 · 새 기능 없음)
- 무엇: 실 백업(quizweb-20261109-102032.dump)을 새 DB quizweb_rehearsal 로 복원 → 메뉴 1 순서(migrate 4 · build · topics-load · minigame-load song,ox) → 되돌리기 → 다시 적용(멱등) → 실 데이터 위 smoke · 봇 mgonly · liar · draw · topicsets → 리허설 DB 지움. 실 quizweb 쓰기 0 · 플레이 트리 0.
- 결과: 오류 0 · 되돌린 스키마 = 실 DB 스키마 · smoke 12 · mgonly 75 · liar 15 · draw 16 · topicsets 6/8(candidate 빗장 — 의도 · test DB 8/8).
- 고친 것: reports-report 맥락 보강(판 방식 · 팀전 · 미니게임 라운드 item_key · 라이어/캐치마인드 주제 · 제시어) · 라이어/캐치마인드일 때 팀전 버튼 title.
- 문서: 07 D-343 · 13 A113(테스트 날 체크리스트) · 10 66절 · PLAY-GUIDE 1부(메뉴 1 끝 줄) · 2부 36~39 · 01 16-R086(정합) · 05 · ai-out/R086.txt.
- 남은 것: 전체 배터리 · C ②④⑤⑥⑦ → R087(테스트 뒤).

## 2026-11-09 — 제시어 2차 (G044, GEN · 파일만 · DB 쓰기 없음)
- **무엇을**: gen-next.md — 라이어 · 캐치마인드 제시어의 본체를 open 세트로(18 §9 제시어 풀 원칙): open 8 새로 + closed 세트 liar/draw 를 유명한 것만 남기고 끔.
- **어떻게**: scripts/g044-topics-new.mjs(세트 8 목록 · GEN 작성 · 하위 에이전트 0) → topics-check --fill-qid(새 8 파일만) → g044-topics-cross.mjs(세트 사이 canon 겹침) → g044-tag-fix.mjs(15 세트 · 한 번에 쓰고 바로 push — V043 과 같은 파일). 웹 3(ko.wiki 제목 확인 1 · 영화 흥행 기록 원문 1 · 그 전 묶음 실패 1).
- **문제**: open 하한 60(topics-check 막힘)과 브리프 탈것 50 · 사자성어 40 이 어긋남 → 60 으로 · 새 세트가 디즈니 · 지브리 · 직업 · 올림픽 변형과 겹친 6 → 뺌.
- **결정**: DG-082.
- **검증**: topics-check 39 세트 막힘 0 · 겹침 2(태그 꺼진 closed 세트와만).
- **남은 것**: V044 적정성 · 찬종 눈(나라 40 · 수도 20 · 포켓몬 50) · R087 세트 추첨 가중.

## 2026-11-09 — V043 주제 세트 변형 완전성 전수 (VERIFY · 판정만 · DB 없음)
- 세트 30(us-state 제외) 항목 2,554 전부를 "플레이어가 치는 표기" 로 훑음 — 청크 26(에이전트 8 + 직접 3 세트) · 정규화 기준선(canon.mjs)으로 이미 받는 꼴 제외 · 제안 add 171 · remove 1(재독에서 9 뺌).
- 쓴 것: 세트 30 파일의 `verify` 칸만(round V043 · 앞 verify 는 history) · status · items 불변 · topics-check 막힘 0 · `ai-out/V043.txt` · `audit/v043-topics.json` · 13 C111 · CV-172~173.
- 남은 것: CV-172(G045 적용) · CV-173(설계 결정 — 구단 영문 약칭 · 콜론).


## 2026-11-09 — V041 · V042 fixes 기계 적용 (G043, GEN · 파일만 · DB 쓰기 없음)
- **무엇을**: gen.md — 노래 fix 14 · OX fix 16 · us-state 변형 중복 1 을 파일에 그대로 적용 → verified(18 §0 verified 전환 규칙 첫 적용).
- **어떻게**: scripts/g043-song-fix.mjs(dry-run → --apply) — iTunes lookup 한 번(12 id) 으로 itunes{} 갱신 · year · 변형 · verified 항목은 영문 번역 제목 빼기만 · OX proposal 칸 그대로 · 웹 3(KTX · 에펠탑 · 하늘과 바람과 별과 시).
- **문제**: 처음 쓰기가 들여쓰기 2칸이라 파일 전체가 바뀜 → 1칸으로 다시 · version 을 올렸더니 minigame-load 가 형식 거부(version 1 만) → 되돌림 · ox-0007 편수 출처 엇갈림.
- **결정**: DG-081 · ox-0007 해설 편수 뺌(GEN 판단).
- **검증**: song-check · ox-check --db · topics-check · hint-check-active 막힘 0 · HEAD 14/14 = 200 · minigame-load dry-run 노래 292 · OX 400.
- **남은 것**: chart.rank 14 · 가수 한글 보탬 90 · 0255 · 0159 · 0006 대체(설계 몫).

## 2026-11-09 — OX 10연속 (R085, MAIN · D-342 · 실 DB 쓰기 0)
- **무엇**: OX 10연속(ox) — G041 400 문장(V042 verified 384)을 minigame_items 로 적재 · 문장 10 · O/X · 5초.
- **왜**: 찬종 2026-11-08 ⑴ "OX 퀴즈 — 문장은 새로 생성" · 18 §11 게임 규칙 줄(설계).
- **어떻게**: A 적재(minigame-ox.mjs · 메뉴 1 --game song,ox) → B shared pickOxItems · server oxGame · 화면 OxPick/OxReveal/OxAnswers → C 봇 mgonly +11 · ui-check r085 6 · 그림 보고 고침.
- **검증**: ai-out/R085.txt 4절.
- **남은 것**: A112(5초 · 문장 품질 · 폰 버튼) · V042 candidate 16 이 고쳐지면 다음 메뉴 1 에서 자동 적재.

## 2026-11-08 — 노래 미니게임 둘 (R084, MAIN · D-341 · 실 DB 쓰기 0)
- **무엇**: 노래 맞히기(song) · 이 노래 몇 년도?(songyear) — G040 293곡(V041 verified 278)을 minigame_items 로 적재(새 표 없음) · 각 화면이 Apple 미리듣기를 스트리밍.
- **왜**: 찬종 2026-11-08 ⑻ "30초 듣고 제목·가수 + 이 노래 몇 년도?" · 18 §10 게임 규칙 줄(설계).
- **어떻게**: A 적재(minigame-load song · --allow-candidate 빗장 · 메뉴 1 훅) → B·C 서버 songGames(곡 고르기 · 판정 맵 · 3·2·1+1 · earlyEnd 훅 · scoring 'value') + 화면(songAudio 하나의 audio · 듣기 버튼 · 볼륨 · 실패 보고 · SongGuess · SongYearPlay · 공개 카드) → D 봇 mgonly +19 · ui-check r084 8 · 그림 보고 고침 4.
- **결정**: D-341(소리 정책 · 두 게임 한 항목 · 실패 과반 건너뜀 · 막힌 곡을 아무 조작으로 다시 틀기 — 브리핑에 더함).
- **검증**: ai-out/R084.txt 4절(typecheck · vitest 697 · build · smoke · 봇 · ui-check r084 · r083 · main-behavior).
- **남은 것**: A111(폰 소리 · 30초 · 점수 체감) · 미리듣기 주소 만료 시 lookup 재조회(뒤 라운드) · G043 가 V041 fix 14 반영하면 다시 적재(메뉴 1 자동).

## 2026-11-08 — V040 작은 적용 (G042, GEN · DB 쓰기 — 힌트 15행)
## 2026-11-08 — 노래 293 메타 대조 + us-state 50 (V041, VERIFY · DB 없음 · 웹 있음)
## 2026-11-08 — OX 400 전수 판정 (V042, VERIFY · DB 없음 · 웹 있음)

- **무엇을**: verify-next.md — G041 의 OX 문장 400(참 200 · 거짓 200)의 사실 · 거의 맞는 거짓 · 애매 · 문장 · 쌍 · grade 표본 판정 + verify · status 쓰기.
- **어떻게**: 분야별 7조각(sonnet · 웹 확인 400/400) · 판정 기준 한 파일 · 한국 조각 전부 읽고 기준 맞춘 뒤 나머지 · 재독 fix 16 전부 + 거짓 ok 46 + 참 ok 20 · 파일은 한 번에 쓰기(verify · status 만 · 다른 칸 diff 0 · ox-check 막힘 0).
- **문제**: 사실 오류는 없었으나 해설 2건 틀림 · 연도 함정 2건 약함 · 거짓이 터무니없는 "쉬운 함정" 10.
- **결정**: verified 384 · fix 16(candidate). 설계 확인 CV-171.
- **검증**: 키 400 = items 400 · 다른 칸 diff 0 · 재독 뒤집음 0.
- **남은 것**: CV-170(G043 적용).


- **무엇을**: verify.md — G040 이 iTunes US 로 모은 노래 293(실제 항목 기준 strong 197 · weak 96 — G040 보고의 206 은 빠진 곡 포함 수) 의 미리듣기 · 곡 대응 · 연도 · 판본 · 변형 · 차트를 대조하고 verify · status 를 쓴다 + us-state 50 을 ko 위키와 1:1.
- **어떻게**: previewUrl HEAD 293(3초 간격 · scripts v041-raw/_work/head.mjs) · 멜론 연도별 21 페이지를 받아 파싱해 차트 167 전수 대조 · weak 96 + strong 197 눈 전수 · iTunes 캐시/search/lookup 으로 대체 trackId 찾기 · 웹 검색 14건 · ko.wikipedia 미국의 주 raw 로 이름 · 가입일 · 지역 50 기계 대조 · 파일은 한 번에 쓰고(verify · status 만 · 다른 칸 diff 0 · song-check 막힘 0 · topics-check 막힘 0).
- **문제**: 약한 대응(weak 96)은 다른 곡 0 이었으나 강한 대응(strong) 쪽에서 다른 곡 1 — 브아걸 「Love」 자리에 Must Have Love(2006) · 리믹스 모음(Ivy Mix) · Radio Mix · JP Ver. · 경음악 · Remaster 가 판본 필터를 통과 · 차트 순위 번호 14 밀림.
- **결정**: 판정 verified 278 · fix 14 · rejected 1 · 비블로킹 제안(변형 · 순위)은 notes 로. 설계 확인 CV-169.
- **검증**: HEAD 293/293 200 · 차트 곡·가수 이름 153/167 일치 + 14 순위만 어긋남 · 파일 다른 칸 diff 0 · us-state 이름 50/50 · 연도 50/50 · 지역 50/50.
- **남은 것**: CV-168(G043 적용) · 소리는 듣지 못함 — 찬종 표본 청취.


- **무엇을**: gen.md — V040 fix 12(CV-166) + 핵심 덧붙임 3(CV-167 (a)) 힌트 · crossans-skip 1 · 주제 2(국가하천 +3 · 원소 Tin).
- **어떻게**: VERIFY 제안문을 checkHint · crossans · 정답 글자 · 해설 중복으로 거름 → 그대로 7 · 다듬음 3 · 다시 씀 5 · 웹 5 · scripts/g042-apply-active.mjs(lib G033) · scripts/g042-topics-fix.mjs(g039 applyFixes).
- **문제**: #6490 제안이 벅스 버니 · 루니 툰 돌려 말하기(대안도 해리 · DC · 카사블랑카 · 매트릭스가 활성 정답 → 3 번째에 통과) · #6699 V040 "사실 아님" 판정이 틀림(최유라 = 첫 진행자).
- **결정**: DG-080.
- **검증**: 백업 · 열린 판 0 · 15행 한 트랜잭션 · 재실행 이미 됨 15 · undo dry-run 15/15 · hint-check-active 막힘 0 · crossans 360 → 355 · blind 힌트만 12/15 + 거의 1 · topics-check 막힘 0 · verified 30.
- **남은 것**: 없음(V040 추정 ≈115 는 판 제보로 — CV-166).

## 2026-11-08 — 캐치마인드 (R083, MAIN · 마이그레이션 0033 — 파일만)

- [x] A~C — mode draw · 0033 · 방 상태 DRAW · 출제자 돌림 · 제시어 · 다른 제시어 · 선 조각 중계 · 지우기 · 채팅 정답 · 거부 · 점수 · 기록 · 화면 · 봇 draw 16
- [x] D — ui-check r083 6 · 그림 보고 고침 3(캔버스 높이 · 채팅 입력칸 밀림 · 모바일 도구 한 줄)
- [x] E · F — 끝 점검 · 문서(07 D-340 · 01 16-R083 · 03 · 04 · 10 63절 · 13 A110 · 05 · README · R083.txt)
- 왜: 찬종 2026-11-08 ⑵ "캐치마인드 · 라이어 게임은 방 설정 '방식' 에 … 캐치마인드 그리기 자리는 채팅창을 줄여 확보" (D-330)
- 남은 것: 실 DB 0030~0033 = 찬종 메뉴 1 [1] · 체감 A106~A110

## 2026-11-08 — 방식 틀 + 라이어 게임 (R082, MAIN · 마이그레이션 0032 — 파일만)

- [x] A~B — settings.mode · 0032 · 시작 블록 · 방 상태 LIAR · 상태 기계 · 채팅 잠금 · 키워드 거부 · 투표 · 찬반 · 맞히기 · 점수 · 기록 · 경험 · 순서대로 6 — 99b58e36
- [x] C — 방식 세 버튼 · LiarStage
- [x] D — 봇 liar 15 · ui-check r082 6 · 그림 보고 고침 2
- [x] E — 끝 점검(R082.txt) · 봇 R080 경험 검사 고침
- [x] F 문서 — 07 D-339 · 01 16-R082 · 03 · 04 · 10 62절 · 13 A109 · 05 · README · R082.txt
- 왜: 찬종 2026-11-08 ⑵ "캐치마인드 · 라이어 게임은 방 설정 '방식' 에" · ⑶ 라이어 규칙 (D-330)
- 남은 것: 실 DB 0030~0032 = 찬종 메뉴 1 [1] · 체감 A106~A109 · R083 캐치마인드(main-next)

## 2026-11-08 — G038 다시 쓴 힌트 표본 · 주제 G039 뒤 재대조 (V040, VERIFY)

- **무엇을**: G038 이 고친 crossans 힌트 2,315 중 표본 250(등급별 50) + 핵심(C) 161 전부를 독립 판정하고, G039 가 건드린 주제 세트(태양계 · 국가하천 · 기계 적용 7 · 원소)를 재대조.
- **어떻게**: 입력 411(before/after/cross/기계 판정 포함) → sonnet 조각 5(첫 조각 VERIFY 전부 재독) → fix 12 + p02 4분의 1 재독(보정 3) · 주제는 영문 위키 표 1:1 · 국가하천은 고시 대신 승격 보도 · 지자체 안내 · 위키 항목으로 간접 근거 · 기계 대조 스크립트.
- **결과**: 표본 ok 238 · fix 12 · revert 0 → 전체 fix ≈115 추정. 핵심 161 중 사실은 누설 137(85%) — CV-167 설계 결정. 태양계 32 · 국가하천 verified(+3) → 적재 세트 30.
- **남은 것**: CV-166(fix 12 적용) · CV-167(C 누설 처리). 한계: 표본 11% · 조각 trueCls 기준 불일치 · 제안 문장 기계 재검사 안 함 · 국가하천 고시 원문 못 봄.

## 2026-11-08 — 미니게임 2차 순서대로 · 빙고 (R081, MAIN · 마이그레이션 없음)

- [x] A~C — TopicStore year · orderTopics · bingoTopics · ORDER_EXCLUDE · usedTopics 네 게임 공유 · topicReady 게임별 · 순서대로(카드 5 · 누르기/취소 · 쌍 점수) · 빙고(채우기 · 자동 채움 · 동시 호명 · 2줄 · 끝 조건) · 엔진 isOver · skipWait · 단위 테스트 10 — 7267f089
- [x] D — 봇 mgonly +11 · topicsets +1 · ui-check r081 8/8 · 그림 · 검사로 고침 6 — ffaacab2
- [x] F 문서 — 07 D-338 · 01 16-R081 · 03 한 줄 · 04 R081 · 10 61절 · 13 A108 · 05 · README · R081.txt
- 왜: 찬종 2026-11-08 ⑹ "순서대로 = 글 카드로 시작" · ⑽ "여태 나온 아이디어는 전부 샘플로 조금씩 구현 → 친구들과 플레이" (D-330)
- 남은 것: 실 DB 적재 = 찬종 메뉴 1 [1] · 체감 A107 · A108 · R082(캐치마인드 · 라이어)는 설계

## 2026-11-08 — 미니게임 1차 셋 · 주제 세트 적재 (R080, MAIN · 마이그레이션 0031 — 파일만)

- [x] A 적재 — 0031 topic_sets · topic_items · `scripts/topics-load.mjs`(verified 만 · checkTopic 막힘 세트 제외 · 멱등 · active=false · 파일 안 씀 · --allow-candidate 는 test/dev 만) · `npm run topics:load` · 메뉴 1 빌드 뒤 자동 · 단위 테스트 5 · quizweb_test/dev 30 세트 — 570ed68c
- [x] B~D 게임 — TopicStore(판정 맵 · closed ≥20 · usedTopics · 경험 topic:<slug> · 세트 없으면 안 뽑힘) · 많이 말하기 · 겹치면 무효 · 객관식 10연속(출제 풀 · 같은 중분류 보기 · 쓴 문항에 넣음 · 경험 안 남김) · 제보 버튼 · MINIGAMES 맨 앞 · 봇 mgonly +17 · topicsets 7 — e2b877e1
- [x] E ui-check r080 8/8 · 그림 보고 고침(글 입력칸 · 칩 · 모바일 줄 · 객관식 정답 잘림 · 숫자 보기) — 2ee5a45f
- [x] G 문서 — 07 D-337 · 01 16-R080 · 03 주제 세트 절 · 04 R080 · 10 60절 · 11 · 18 §9 적재 줄 · 13 A107 · 05 · README · R080.txt
- 왜: 찬종 2026-11-08 "특정 주제에 관해 관련 정답을 최대한 많이 말하는 사람이 이기는 것" · ⑽ "여태 나온 아이디어는 전부 샘플로 조금씩 구현 → 친구들과 플레이" (D-330)
- 남은 것: 실 DB 0030 · 0031 · 적재 = 찬종 메뉴 1 [1] · 체감 A106 · A107 · R081(빙고 · 순서대로 · OX)은 설계

## 2026-11-08 — OX 문장 1차 400 (G041, GEN · 파일만)

- **무엇을**: gen-next.md — 18 §11 OX 참/거짓 문장 새로 생성.
- **어떻게**: opus 조각 4(대분류별 · 웹 확인 포함) · scripts/ox-check.mjs(길이 · 부정문 · 함정 · 쌍 · 베낌 2-gram) · GEN 이 겹침 8 다시 씀.
- **결정**: DG-079.
- **검증**: ox-check 막힘 0 · 겹침 0 · 참:거짓 200:200.
- **남은 것**: V042 사실 전수(knowledge 226).

## 2026-11-08 — 노래 데이터 1차 293 + us-state 50 (G040, GEN · 파일만)

- **무엇을**: gen.md — 18 §10 노래(30초 미리듣기 · 제목·가수 · 몇 년도) 1차 + 2차 주제 us-state.
- **어떻게**: 멜론 차트 페이지 33 · scripts/g040-itunes.mjs(캐시 · 3초 간격 · 호출 367) · 관련도 1순위 고르기 + GEN 캐시 대조 · scripts/song-check.mjs · ko 위키 미국의 주.
- **결정**: DG-078.
- **검증**: song-check 막힘 0 · 미리듣기 HEAD 20/20 · topics-check 31 세트 막힘 0.
- **남은 것**: V041 메타 대조(weak 96) · 게임 규칙 결정 3.

## 2026-11-08 — 주제 세트 fixes 적용 · verified 28 (G039, GEN · 파일만)

- **무엇을**: gen.md — V039 verify.fixes 62 + CV-165 설계 결정(원소 변형 · 정본 4 · label · 양곤 · 악기 liar · 태양계 범위).
- **어떻게**: scripts/g039-topics-fix.mjs(기계 적용 · design-fixes.json) · 새 사실만 웹(인천 개편 · 태양계 출처 · 국가하천 고시) · topics-check label · id 규칙.
- **결정**: DG-077.
- **검증**: topics-check 막힘 0 · 경고 41 → 3 · verified 28 · npm test 676.
- **남은 것**: 국가하천 5 · 태양계 32 → V040.

## 2026-11-08 — crossans 전수 · 힌트 2,315 다시 (G038, GEN)

- **무엇을**: gen-next.md — G037 보정 뒤 남은 crossans 힌트 2,724 를 핵심/덧붙임/누설/오탐으로 전부 판정 · 덧붙임·누설 다시 쓰기 · G037 54 중 안 받은 12 제안문.
- **어떻게**: sonnet 조각 28(동시 2 · 첫 조각 GEN 전부 읽고 기준 확인) · 기계 거르기 → 다시 쓰기 · blind 힌트만 250 + 미스 재작성 + 질문+힌트 · g033 lib 그대로(scripts/g038-apply-active.mjs).
- **결정**: DG-076.
- **검증**: 활성 7,151 · hint-check-active 막힘 0 · crossans 360쌍 · checkAnswerSet 0 · blank 0 · undo dry-run 2,315/2,315 · npm test 676.
- **남은 것**: L 재독 25%(전부 못 함) · 고칠 비율 85% → V040 표본 확인.

## 2026-11-08 — V038 반영 · 재정비 2묶음 127 + crossans 보정 (G037, GEN)

- **무엇을**: gen.md — V038 fix 127(질문) + flags(사실 12 · 변형 32 · 비유일 10 · 힌트 6 · 분야 3) + crossans 오탐 보정(CV-162 (c)) + V038 crossans 54 + question-check.mjs + criteria-sync HINT.
- **어떻게**: GEN 이 127 재독(손질 10) · 웹 재확인 6 검색 · 54 는 제안 그대로 + 기계 거르기(새 crossans 12 안 받음) · blind(sonnet 4 조각) · g033 lib 그대로(scripts/g037-apply-active.mjs + 분야 K 단계).
- **결정**: DG-075.
- **검증**: 활성 7,151 · hint-check-active 막힘 0 · checkAnswerSet 막힘 0 · blank 0 · 240자 0 · 127 안 70자 0 · undo dry-run 194/194 + 2/2 · npm test 665/666(실패 1 = MAIN 미커밋 미니게임 코드).
- **남은 것**: G038 crossans 전수(+ 54 중 12 제안문) · question-check 결과로 재정비 3묶음 범위(설계).

## 2026-11-08 — 미니게임 주제 세트 1차 (G036, GEN · 파일만)

- **무엇을**: gen-next.md — D-330 "많이 말하기" 등이 나눠 쓸 주제 세트 30(closed 24 · open 6) 을 18 §9 형식으로.
- **어떻게**: scripts/topics-check.mjs 먼저 · sonnet 조각 2(지리·역사 13 · 문화·과학 11) · 열린 6 은 GEN 직접 · --fill-qid 로 퀴즈 정답 매핑.
- **결정**: DG-074.
- **검증**: topics-check 막힘 0(30 세트 2,548) · npm test 649.
- **남은 것**: V039 전수 대조(조각 지식 작성 세트) · 국가하천 86/89 · §9 형식 제안 4.

## 2026-11-08 — V037 반영 · 알가치 3 질문 재정비 358 적용 (G035, GEN)

- **무엇을**: gen.md — V037 fix 358(질문) + 힌트 다시 + 변형 누락 39 · 사실 의심 36 · 비유일 17 · 알가치·등급 안 바꿈(CV-158 (b)).
- **어떻게**: GEN 이 358 을 한 줄씩 재독(손질 29 · 원문에 없던 종류 단서 · 정답 조각 · 비유일) · 힌트는 질문과 함께 읽어 6 다시 · blind(sonnet) 2번 · 웹 재확인 37 · g033 lib 그대로(scripts/g035-apply-active.mjs) · 결정 문항당 하나.
- **결정**: DG-073.
- **검증**: 활성 7,151 · hint-check-active 막힘 0 · checkAnswerSet 막힘 0 · blank 0 · 240자 0 · 70자 0(오탐 1) · npm test 649 · undo dry-run 382/382.
- **남은 것**: w1 8 찬종 · 비유일 keep 2 · criteria-sync HINT 다름(설계 H11 뒤) — G035.txt 7절.

## 2026-11-08 — 팀전 1차 · 제보 포커스 (R079, MAIN · 마이그레이션 0030 — 파일만)

- [x] A·B 서버 — settings.teamMode · Player.team(켜면 joinOrder 번갈아 · 새 입장 적은 팀 · 같은 판 복귀 팀 유지) · lobby.setTeam / lobby.autoTeams(로비 · 카운트다운만) · 시작 조건(두 팀 ≥1) · 스냅샷 team(팀전일 때만) · result.teams · 이긴 팀 보너스 point_grants team_win(completed 만 · 멱등 인덱스) · 0030 + 0030 없는 DB 폴백(42703) · GrantToast 문구 — 02620e72
- [x] C 화면 — 방식 줄 [팀전] + [자동 배정] · 두 색 칸 · B/R 태그 · 방장 PC 끌기 · 사람 카드 [블루로/레드로] · 👥 팀순 · 판 중 막대 · 결과 팀 줄 · 사무실 흑백 — 955e36b0
- [x] D 봇 team 25/25 · ui-check r079 8/8 · 그림 보고 고침(끌기 중 글자 선택 · 결과 줄 이긴 팀 점수 먼저 · 모바일 결과 1열 — 옛 CSS 덮임) — 73ba50db
- [x] F 제보 창 포커스(⚙ 경유 Alt+B) — r061 6/6 (D-336)
- [x] G 문서 — 07 D-335 · D-336 · 01 §15 · 16-R079 · 03 팀전 절 · 04 R079 · 10 59절 · 13 A106 · 05 · README · R079.txt
- 왜: 찬종 2026-11-08 "블루팀 / 레드팀으로 나눠서 정렬 · 각 팀의 점수를 합쳐서 표기만" · "팀전은 정말 우리 팀을 이기게 하고 싶다는 생각이 크다" (D-329)
- 남은 것: 실 DB 0030 = 찬종 메뉴 1 [1] · 체감 A106 · 2차(밴픽 · 분야 세분화)는 R080 이후

## 2026-11-08 — 플레이 서버 / 개발 환경 분리 (R078, MAIN · 게임 규칙 코드 변경 없음)

- **무엇을**: 찬종 11-08 "개발용 서버를 따로 운용해야 하나? … 배포용 서버와 개발 서버를 두는 게 효율적일까" → D-331(같은 PC · dev 서버 + dev DB · 브랜치 아니라 태그 + worktree). 플레이 3000 은 `C:\work\quiz-web-play` worktree 에서 태그로 고정 · 개발은 이 트리 3001 · quizweb_dev.
  - [x] A 플레이 트리 — play.mjs(worktree · fetch · checkout --detach · 태그 · .env 복사 · npm ci 조건 · cwd 전부 플레이 트리 · play.json · --here · --tree) · ops 메뉴 1 질문 · 2 = keep · 18 · play-tree 단위 5 (23ccd877)
  - [x] B 개발 서버 — dev.mjs 3001 · quizweb_dev · dev DB migrate · QUIZ_DEV_SERVER 빗장 · 쿠키 qw_session-dev · db:dev-init · 메뉴 15 · 16 · 17 · 4 상태 · vite 프록시 3001 (6bd9893c)
  - [x] C 빌드 빗장 — liveServerUp ← play.json(dir · pid) (273caa70)
  - [x] D 실연 ①~⑥ (10 58절) · npm ci 해시 표시를 node_modules 로 옮김
  - [x] E 끝 점검 — typecheck · vitest 41 파일 641 · smoke 12/12(3000 떠 있는 채 빌드) · 봇 mgonly 16/16 · ui-check r061 · main-behavior(G)
  - [x] F 문서 · G main-behavior 낡은 기대
- **찾은 것**: 메뉴 15 는 이미 R074 "오래된 백업 정리" — 브리핑 번호를 지키고 백업 정리를 19 로. 세션 쿠키 이름은 session.ts 한 곳(SESSION_COOKIE) — 봇 · ui-check 는 `qw_session=` 를 찾지만 검사 서버는 QUIZ_DEV_SERVER 가 없어 그대로.

## 2026-11-06 — 소수파 선택지 = 인원 − 1 · 로비 이름 줄 넘침 · 제보 #112~#115 (R077, MAIN)

- **무엇을**: 찬종 11-06 저녁(친구들과 플레이 중) "소수파 고르기에서 인원 수보다 선택지가 적게 · 사무실 모드 하면 글자가 깨져(로비 설정 카드 미니게임 이름 줄이 카드 밖) · 굳이 저렇게 안 보여줘도 · 팝업으로 확인하잖아" + 앱 제보 4.
  - [x] A 넘침 재현(지우기 전 빌드 · 손님만 · 사무실 글꼴 폭 · pc 386px · m360 826px) → 이름 줄 삭제 · 버튼 title · settings-overflow 상설 → 0 (4a35b3d9)
  - [x] B 소수파 n = clamp(인원 − 1, 2, 5) — shared · server · client · 단위 · 봇 11/11 · ui-check 3·4·6명 (35dd0150)
  - [x] C #115 handle(아이디어 보관) · #113 = 데이터 탓(문항 #21 변형에 '파리' · answer_lang 'en' 은 코드가 안 봄) → G033 · #112 · #114 G033
  - [x] D 끝 점검 · E 문서
- **찾은 것**: 넘침은 "테마를 바꿔서 남는" 게 아니라 `.preset-row`(flex 항목 min-width auto)가 nowrap 이름 줄 전체 폭으로 늘어난 것 — 사무실(고정폭 글꼴)에서 폭이 커서 보였다.

## 2026-11-06 — 사무실 모드 문제 카드 흔들림 (R076, MAIN · 작은 라운드)

- [x] A card-jitter 측정(7cd31e90) · [x] B transition none(6e78910c) · [x] C 끝 점검 · D 문서
- **찾은 것**: 시간 막대가 아니라 "transition-duration 1ms"(모든 속성 전이) 가 지문 맞춤을 매 프레임 왕복시켰다(1536×730 · 2초 550번).

## 2026-11-06 — 단축키 문구 · 사무실 모드 2판 · 모바일 화면 움직임 (R075, MAIN)

- **무엇을**: 찬종 11-06 아침 "alt+1~0 도 라고만 적으니 뭔 말인지 몰라 · 사무실 테마는 이모티콘이 글자로만 나오고 출력이 안 된다 · cmd 꾸민 느낌 말고 색 없이 딱딱하게 다시 · 모바일에서 화면이 계속 움직인다(친구 제보 — 원인 찾고 고쳐)".
  - [x] A 단축키 문구 D-324 + ui-check r075 묶음 (51a0a9fb)
  - [x] B 사무실 2판 — office-palette 109종 → 0 · :이름: 다섯 곳 읽힘 (17007c5f)
  - [x] C 모바일 움직임 D-325 — 측정 → 키보드 내림이 원인 → 판 중 유지 · kb-fit · 힌트 자리 · squeeze2 (8b6faaf7)
  - [x] E 일부 — 07 · 10 55절 · 13 A103 · 01 · PLAY-GUIDE (f05203e0)
  - [ ] D 끝 점검(옛 묶음 · 봇 · smoke) · E 나머지(R075.txt · README · push)
- **찾은 것**: 움직임의 거의 전부는 R041 이 넣은 "상태마다 키보드 내림"(한 판 6번 · 360 scrollY 2,300px). 사무실 이모티콘은 글자 크기 10px + 칸 폭 줄임표라 안 보였다.

## 2026-11-06 — 사진 공개 · 내 자리 · 팝업 아래 끝 · 등록 안내 넷 · 사무실 모드 · 밤 다크 · play:stats · 작은 것 넷 (R074, MAIN)

- **무엇을**: 찬종 2026-11-05 밤 "사진 공개되는 타이밍에 사진이 커지면서 스크롤 생기고 화면이 망가져 · 내 자리 하단이 약간 잘려 · 이모티콘 등록 설명이 더 친절해야 · 사무실 모드(cmd 창처럼) · 밤 테마는 너무 반짝반짝 · 실제 맞히는 시간과 정답률 데이터를 같이" + 11-06 "권장대로 · 기본값 넷 ㅇㅇ · 실측 보고서 ㅇㅇ".
  - [x] A 사진 공개 — 재현(실제 판 1536×730: 사진 · 연도 25~27px · 어느 쪽? 123px 넘침 · 어느 쪽? 공개 0.94→1) → 칸 미리(imageDims) · PC 높이 예산 · 같은 <img> · 초성 줄 자리 · which-revealed → live 24/24 · lab 24/24 (e4704264)
  - [x] B 내 자리 이모티콘 (자리 − 10) ÷ 1.2 · 튀어 오름 1.12 → 12/12 · 팝업 172 넘침 0 · 결과 줄 (a55da6e2)
  - [x] C 등록 안내 넷 + emojiDemoSeen + 투어 ④ (47304377 — §C CSS 의 .emoji-pop position 실수도 여기서 지움)
  - [x] D 사무실 모드 1판 · 밤 다크 · 대비 표 (0fd87766)
  - [x] E play:stats (f7662e5a) · F 백업 keep 5 · 0029 · 정규식 · main-behavior 기대 (93c6a658)
  - [x] G 끝 점검 · H 문서 (이 커밋)
- **찾은 것**: 브리핑 가정 "로드 전 3.2em → 원본" 은 재현 안 됨(같은 페이지 메모리 캐시) — 진짜 원인은 높이 예산 · 클래스 충돌 · 초성 줄. 자리 이모티콘 잘림은 DPR 이 아니라 그림자 · 튀어 오를 때. 스크립트로 고치다 정규식 \b · \s 가 깨지는 결함을 live 덤프로 찾음.
- **남은 것**: R074.txt 7절(switch-room 팝업 · 채팅 줄 이모티콘 높이 · 사무실 모드 디테일 · lab 전체 64 재실행).

## 2026-11-05 — 이모티콘 끌어서 등록 · 😊 안내 카드 · 첫 안내 투어 · ⓘ 리뉴얼 (R073, MAIN)

- **무엇을**: 찬종 2026-11-05 "편집 버튼이 애매해 → 드래그해서 단축키 자리에 · 😊 누르면 안내 팝업 항상(다시 보지 않음) · 가입 50P 알림이 없다시피 하니 로비 첫 진입 때 포인트샵 · 뽑기 · 이모티콘 · 단축키 등록법 안내(기존 유저도) · ⓘ 새 기능 위주로 짧게".
  - [x] A 끌어서 등록 — emojiDrag.ts(판단 · 테스트 14) · EmojiPicker Pointer Events(PC 6px · 터치 450ms · 고스트 · 자리 교체 · 자리끼리 바꿈 · 입력창에 놓기 = 넣기) · ✎ · 편집 모드 · 숫자 자리 누르기 삭제 · Alt+1~0 이 입력창 토글을 따름 (db162462)
  - [x] B 😊 안내 카드 — EmojiHelp.tsx · emojiHelpDismissed(prefs · 서버 sanitize · 테스트 3) · EmojiGuide.tsx 삭제(첫 뽑기 → 포인트샵 닫으면 😊 창) · ⓘ 안내 다시 보기 (41a96ccf)
  - [x] C 첫 안내 투어 — Tour.tsx 4단계 · tourSeen · 계정 값 받은 뒤 · LOBBY/GAME_RESULT · 팝업 없을 때 · 가입 선물 창 합침 · ⓘ 처음 안내 다시 보기 (b81213c9)
  - [x] D ⓘ 새 글 — 기능 위주 · 모든 줄 ≤22자 · 업적 한 줄 (e46f0c12)
  - [x] E 끝 점검 — ui-check r073 30/30 · 옛 묶음 셀렉터 · 봇 signup prefs 왕복 (db4ab856 · 문서 커밋)
- **찾은 것**: 끌기 직후 400ms 안의 누르기를 삼킴(r073 첫 실행) → 80ms · shop ui-check 특별 도배 기대 3건이 D-314 뒤로 낡음 → 고침 · 업적은 15 가 아니라 25 · main-behavior 는 R041 기대 넷이 R056 · R067 뒤로 낡아 중간에 멈춤(R073 무관 · 다음 후보).
- **결정**: D-317 · D-318 · D-319 · D-320.
- **검증**: 10 53절 — vitest 597 · typecheck · ui-check r073 30/30 · r057 15/15 · r064 6/6 · shop 32/32 · r068 21/21 · 봇 signup 8/8 · emoji 10/10 · shop 28/28 · grant 12/12 · smoke 11/11.
- **남은 것**: A101(메뉴 3 → 1 뒤 PC · 폰 체감 — 특히 실제 폰 길게 집기) · main-behavior R041 낡은 기대 정리.

## 2026-11-05 — 터널 열림 확인: 최대 5분 · 10초마다 한 줄 · 1.1.1.1 직접 · flushdns · 열리는 순간 브라우저 (R072, MAIN)

- **무엇을**: 찬종 2026-11-05 "왜 링크 자동으로 안 열려 · 지금 바로 고쳐". 09:48 메뉴 1 — 등록 5.2초인데 밖에서 /healthz 45초 내내 ENOTFOUND(23줄) → 브라우저 안 열림. scripts/dev-tunnel.mjs: 주소 받으면 바로 크게 한 번 + 클립보드 · 확인 최대 5분(2초 간격) · 줄은 10초마다 · DNS 는 1.1.1.1 에 직접(resolve4) · OS 만 ENOTFOUND 면 ipconfig /flushdns 한 번 · 200 순간 브라우저 · 5분 넘으면 "주소는 맞습니다 …" 안내(브라우저 안 염).
- **결정**: D-316.
- **검증**: 10 52절 — vitest 580(+ scripts/tunnel-probe.test.mjs 9) · typecheck · 실제 터널(3100 자기 서버 · NO_OPEN=1) 주소 3.4초 · 등록 4.2초 · 열림 7.6초 · 대기 줄 1.
- **남은 것**: A100(다음 메뉴 1) · flushdns 경로는 실제로는 아직 안 탐(단위 테스트만).

## 2026-11-07 — G032 pending 나머지 484 일곱 눈 전수 (V036, VERIFY)

- **무엇을**: V035 가 안 본 pending 484 를 사실·알가치·독립 등급·읽기·힌트·유일성·중복으로 전수 판정. 활성 전환 자료.
- **어떻게**: 문항 고정(targets-g032-484) → sonnet 조각 10(50씩 · 동시 2 · WebFetch 위키 원문 필수) → VERIFY 가 fix 230 전부 + keep 표본 26 + 직접 웹 3 재독 · 정답 대조·crossans 기계 대조.
- **결과**: keep 252 · fix 232 · drop 0 · 질문/힌트 사실 틀림 4(7446 · 7179 · 7043 · 7425) · 해설 틀림 9 · unverified 78 · 독립 등급 일치 70%, 647 합산 편향 없음(v4 3·4 가 후함 · 독립 4 는 7건) · 권고 CV-153 (b).
- **남은 것**: CV-153~156(G034) — ai-out/V036.txt · audit/v036-g032.json. 한계: 조각 엄격함 편차 · keep 252 중 226 은 조각만.

## 2026-11-07 — G032 pending 표본 163 일곱 눈 · G031 힌트 197 · 변형 22 · G030 남긴 것 (V035, VERIFY)

- **무엇을**: G032 가 pending 으로 넣은 647 중 GEN 이 고른 163 을 사실·알가치·독립 등급·읽기·힌트·유일성·중복으로 판정 · G031 등급 1·2 새 힌트 197 · 변형 22 · G030 남긴 읽기·unsure·사실 · V034 가 안 쓴 13·README·05·06 보충.
- **어떻게**: 문항 고정(targets) → sonnet 조각 8(항목 50 마다) → VERIFY 재독(fix·drop·false 일부 + ok 표본) + 웹 직접(7044 · 7386 · G030 사실 4).
- **결과**: G032 keep 57 · fix 105 · drop 1 · 독립 등급 일치 74%(편향 없음) · 사실 false 8 · G031 ok 72.1% · h3 31 · 사실 틀림 7 · 변형 accept 11/22.
- **남은 것**: CV-146~152(G033) — ai-out/V035.txt · audit/v035-*.json. 한계: 조각 판정 중 p3·p4 의 fix 일부는 집계만(재독 안 함).

## 2026-11-06 — crossans 표본 100 · 👎 38 · 실측 대조 첫 회 · G029 blind 28 (V034, VERIFY · 01:03~ · fbae830b · V035 가 늦게 씀)

- **무엇을**: G029 crossans 2,454 중 표본 100 · 👎 많은 문항 38 · 열린 답 2(#2189 · #2653) · 사람 판 67 실측 대조 첫 회(재판정 23) · G029 blind miss 28.
- **어떻게**: VERIFY 직접(조각 0) · 위키 API 약 12 + WebSearch 1.
- **결과**: crossans 핵심 65 · 덧붙임 17 · 오탐 18(규칙 R1·R2 + COMMON 12) · 👎 fix 9(순간접착제 사실 · 고딕 읽기+등급) · 실측 change 2(#1548 · #2611) · G029 반대 2.
- **남은 것**: CV-141~145 적용(G033) — ai-out/V034.txt · audit/v034-*.json. (조각 0 이라 재독 보장 없음 → 설계는 후보 고르기용으로만 믿음.)

## 2026-11-05 — 등급 1·2 hint-v7 표본 판정 · 변형 12 · 사실 4 · 질문 읽기 60 (V033, VERIFY)

- **무엇을**: G028 이 다시 쓴 등급 1·2 힌트 551 중 표본 171(+해설 54)을 독립 판정 · 변형 후보 12 · 사실 의심 4(웹) · 등급 4·5 질문 읽기 60(G030 기준선) · V031 unsure 11 + 해설 1 동의/반대.
- **어떻게**: targets.json 고정(551) → seed 33 표본 → INSTRUCTIONS.md(V032 + 15 새 예시 + h12-core-dropped) → 보정 10 직접 → 조각 5(sonnet 판정자 2 이내) → fix·unsure 전부 + ok 30 직접 재독 + fact 사유 웹 닫기(노먼 1993 · 이정현 · 인간 실격 · 드림웍스 2010 · 하이쿠).
- **결과**: ok 144/171(84.2%, 무작위 86.7%) · fix 18(h2 12) · unsure 9 · 해설 fix 2 · 변형 accept 11(7 은 G029 가 이미 넣음) · reject 1 · 사실 가야산·야단법석 true · 피클스 갈림 · 동래파전 못 닫음 · 질문 읽기 rewrite 13%(등급 4 >160자 30%, ≤160자 0%). 한계: 표본 31% · 판정자 웹 28%.
- **남은 것**: CV-135~140 적용(G030) — ai-out/V033.txt · audit/v033-*.json.

## 2026-11-05 — 등급 3 hint-v7 표본 판정 · 변형 65 · 사실 5 · 제보 읽기 · 평가 13 (V032, VERIFY)

- **무엇을**: G027 이 다시 쓴 등급 3 힌트 2,560 중 표본 308(+해설 67)을 독립 판정 · 변형 후보 57 + 8 · 사실 의심 4 + 제보 #76 · 제보 읽기 5350 · 6662 + 심화형 40 · 평가 검토 후보 13.
- **어떻게**: targets.json 고정(2,560) → seed 32 표본 → INSTRUCTIONS.md(15 §4-1 글자 그대로 + 새 범주 셋) → 보정 10 → 조각 6(sonnet 판정자 2 이내) → fix·unsure 전부 + ok 40 직접 재독 · 변형·사실·읽기·평가는 VERIFY 직접.
- **결과**: 무작위 240 중 ok 83.3% · 전체 ok 240 · fix 37 · unsure 31 · 해설 fix 2 · 변형 accept 40 · 사실 틀림 2(두부 · 힌트 1975) · 아르곤 맞음 · 심화형 일화 20%. 한계: 웹 대조 57/308.
- **남은 것**: CV-127~134 적용(G029) — ai-out/V032.txt · audit/v032-*.json.

## 2026-11-01 — 정답 공개 평가 손질 · 이모티콘 도배 제한 제거 · 다른 하나 찾기 어렵게 · hint:solve · game_questions 등급 열 (R071, MAIN)

- **무엇을**: 찬종 2026-11-01 "권장대로 · 도배 제한 완전히 없애". §A 공개 중 👎 는 사유 하나 골라야 1P(needReason) · 평가 요청은 판마다 무작위 ceil(n/3) 문항(rateAsk · 스냅샷 · 아닌 문항은 줄 없음 · 0P) · 0027 question_feedback.asked · feedback-report 가중 표(가중 0 묶음 · --raw) §B 이모티콘 도배 제한 제거(tuning.emojiRateLimit 기본 꺼짐 · 복원 EMOJI_RATE_LIMIT=1 · 한 소켓 1초 50개 폭주 방어) §C 다른 하나 찾기 격자 4~8 · 1판만 쉬움 · 어려운 쌍 28 §D `npm run hint:solve` §E 0028 game_questions.target_grade · grade · worth + 선정 코드 기록.
- **찾은 것**: 칩 줄을 펼치면 flex-wrap 이 "N초 후" 를 따로 한 줄로 밀고 360 밤 긴 문제에서 입력칸이 26px 밖 → 첫 줄 줄바꿈 막기 · 칩 줄 동안 채팅 칸 최소 높이 186. 실험실 장면은 카드가 좁아 8×8 칸 34px(실제 판 41px). 봇 mgoddone 이 R064 D-265 뒤로 낡은 기대 4/9 였다.
- **결정**: D-313 · D-314 · D-315.
- **검증**: 10 51절 — vitest 571 · typecheck · smoke 12/12 · 봇 rate 26/26 · spam 19/19 · emojilimit 4/4 · emoji 10/10 · shop 28/28 · mgoddone 10/10 · levelmix 15/15 · ui-check r071 12/12 · r068 game 7/7 · main-layout 128/129(A79 그대로) · hint:solve 설계 실측 재현(등급 4 48 = 3 · 22 · 7 · 16) · 실 DB 변경 0(마지막 0026).
- **남은 것**: A99(메뉴 3 → 1 뒤 0027 · 0028 적용 · 체감) · R072 questions.worth_kind · H11 은 hint:solve 1~2주 측정 뒤.

## 2026-11-08 — 미니게임 주제 세트 30 출처 대조 (V039, VERIFY)

- **무엇을**: G036 이 모은 30 세트(2,548 항목)가 대부분 조각 지식으로 쓰여, 출처 페이지를 직접 받아 빠짐·더함·표기·변형·태그를 대조하고 verified / candidate 를 파일에 기록.
- **어떻게**: curl 로 ko/en 위키 API(parse) · Data Dragon 16.22.1 · PokeAPI 를 받아 `v039-raw/_cache`(커밋 안 함) → 세트별 스크립트로 출처 목록 추출 → 파일 name+variants 와 정규화 대조(missing · extra · rename) → 변형 20 · 태그 10 눈으로 → `<slug>.verify.json` → 파일에 verify 칸 + status 만 쓰기(다른 칸 불변 확인) → topics-check 0. 판정 조각(sub-agent) 없이 VERIFY 가 직접.
- **결과**: verified 21(1,442) · candidate 9(fixes 54) · rejected 0. 빠짐 17(5호선 5 · 국가하천 5 · 통화 3 · 인천 구 4) · 더함 3(인천 옛 구) · rename 24. 롤 · 포켓몬 · 나라 · 원소 · 명산 등은 출처와 전부 일치.
- **남은 것**: CV-164(G039 fixes 54 적용) · CV-165(라틴 변형 범위 · 통화 꼴 · open 태그 · 태양계 범위 · 빠진 주제 5). 한계: 올림픽·성경·지브리·MCU 는 개수 + 본문 용어 대조 · 영문↔한글 구단명은 순서 대응 · 열린 5 는 출처 read false · 국가하천 별표 미대조.

## 2026-11-08 — 알가치 3 등급 1·2 재정비 2묶음 · crossans 표본 · 등급 폴백 실측 (V038, VERIFY)

- **무엇을**: V037 에 안 들어간 알가치 3 등급 1·2 368(새 기준 132 · G034 활성 176 · 대조 60)을 19 §8-5(R·S·C)로 판정 + 힌트 속 다른 문항 정답(crossans) 표본 100 + 0028 game_questions 로 등급 폴백 실측.
- **어떻게**: targets 고정(시드 20261109) → sonnet 조각 12(동시 2): 1단계 질문만 → unlock → 2단계(길이 숫자 q_len · q_sent_lens 제공) → check → blind 2 조각 4 → VERIFY 재독 fix 130 전부 + 기계 후보 keep 36 + 대조 + keep 표본 14 → fix→keep 3. crossans 는 힌트 사본(04:02Z)에서 무작위 100(60 + 40)을 직접 판정(핵심·덧붙임·누설·오탐 + 제안문).
- **결과**: fix 127(35%: 새 기준 73% · G034 활성 18% · 대조 0%) · 읽기 b 20% c 0 · dup 14% · cramped 27% · blind 전후 98.5 → 97.7%. crossans: 핵심 38 · 덧붙임 24 · 누설 30 · 오탐 8 → 고칠 힌트 ≈ 1,500. 폴백: 판 12 · 문항 302 · target≠grade 0.
- **남은 것**: CV-161(G037 적용) · CV-162(crossans 범위 설계) · CV-163(폴백 더 쌓고 V039). 한계: 판정자 p10 이 B 를 스크립트로 일괄 저장했다고 보고 · blind 는 천장 · crossans 경계 약 1/3.

## 2026-11-08 — 알가치 3 질문 재정비 1묶음 두 단계 blind (V037, VERIFY)

- **무엇을**: 찬종 D-328(주어 겹침 · 힌트 없이 안 읽힘 · 억지로 줄여 어색)에 맞춰 19 §8-5(R 읽기 blind · S 주어 · C 축약)로 알가치 3 질문 1,047 을 판정(등급 3·4·5 전수 839 · 등급 1·2 기계 후보 148 · 대조 60).
- **어떻게**: 대상 고정(targets.json 시드 20261108) → sonnet 조각 20(52씩 · 동시 2): 1단계 질문만(ask · guess · read) → 저장 뒤 unlock → 2단계(정답·힌트·해설 연 뒤 ask_ok · subj · comp · fix_text · hint_refit · worth_v) → check.mjs → blind 2(고친 질문만 읽기 · 조각 6) → VERIFY 재독(fix 355 · keep 기계 후보 63 · 대조 60 · ask_ok false 7 · 떨어진 3묶음).
- **결과**: fix 358(34%) · 읽기 b/c 26% · cramped 19% · dup 12% · blind 88.7 → 90.7%(되돌린 fix 0) · 알가치 3 유지 62% · 대조 fix 3% vs 기계 28% · 새 기준 해당 132(등급 1·2 남은 1,624 중).
- **남은 것**: CV-157~160 — G035 가 358 적용 + 힌트 다시 + blind 전후 · 알가치 눈금(설계·찬종) · V038 범위. 한계: 판정자 같은 모델 계열 · 1단계 정답률 95%.

## 2026-11-08 — V036 반영 · G032 나머지 484 활성 (G034, GEN)

- **무엇을**: gen.md — V036 fix 묶음 + keep 252 숨은 되풀이 조각 → 484 전부 활성(6,667 → 7,151) · 등급 4 경계 25 · 활성 뒤 crossans · 찬종 "지정한 표기만 정답"(DG-072).
- **어떻게**: G033 lib 그대로(g034-apply-pending · active) · 결정 json · 고친 힌트 blind(sonnet) · 웹 재확인 조각 + GEN 직접 WebFetch · 표기 지정은 정규식 74 를 읽고 판단.
- **결정**: DG-072.
- **검증**: hint-check-active 막힘 0 · checkAnswerSet 막힘 0 · blank 0 · 240자 넘음 0 · undo dry-run 전부 · npm test 643 · criteria-sync --check.
- **남은 것**: 484 가 낀 crossans 경고 297(V037) · 승급 라운드(찬종 결정 대기) — G034.txt 7절.

## 2026-11-07 — V034 · V035 적용 · G032 표본 162 활성 (G033, GEN)

- **무엇을**: gen.md — V035 G032 163 고침 → 162 활성 · V034 CV-141~145 · V035 CV-148~151 · 찬종 "영어로 같은건 빼자" · 제보 #112~#114.
- **어떻게**: scripts/g033-apply-lib(결정 json · 멱등 · before 같을 때만 · 반영 뒤 검사) + g033-apply-pending · g033-apply-active · 고친 힌트는 blind(sonnet 하나) · 제안 속 새 사실은 웹 재확인(하나) · 동시 2 이하.
- **결정**: DG-071.
- **검증**: 백업 대조 바뀐 열 목록(DG-071) · pending 484 그대로 · hint-check-active 막힘 0 · checkAnswerSet 막힘 0 · undo dry-run 전부 · npm test 633 · criteria-sync --check.
- **남은 것**: crossans addon ≈420 · "영문 약어로" 문장 지정 20 · blind miss 2 · 484 활성(V036 뒤) — G033.txt 7절.

## 2026-11-07 — 생성 재개 707 → pending 647 (G032, GEN)

- **무엇을**: gen-next2.md — 19 §5 · 15 §6-1 표대로 700 생성(deep-v6 · score-v4) · 활성은 건드리지 않고 pending 적재.
- **어떻게**: tmp/g032/tools(ctx · central · stage · fix · dup · factcheck · wiki) · 두 묶음 a · b · 단계마다 하위 에이전트(생성 Opus · 판정 sonnet · 동시 3 이하) · scripts/g032-build.mjs → pipeline-load --pending → g032-apply-worth.mjs.
- **결정**: DG-070.
- **검증**: 활성 6,506 · 백업 대조 활성 행 해시 같음 · gate-only 647 · npm test 630 · criteria-sync --check · 표본 재독 40(고침 0 · 사실 의심 2 → V035).
- **남은 것**: 등급 4·5 못 채움(28 · 0) · V035 표본 163 · crossans · 출처 1개 11 — G032.txt 7절. 사용량 한도로 두 번 멈춤.

## 2026-11-06 — 등급 1·2 힌트 1,728 · 활성 전부 힌트 (G031, GEN)

- **무엇을**: 찬종 "권장대로"(15 H0 · H13 — 등급 1·2 에도 단다) → 힌트 없던 등급 1·2 1,728 에 핵심 한 줄(알가치 1 은 + 연결 고리) · 빈 해설 14.
- **어떻게**: G028 흐름 — tmp/g031/tools(plan · prep · hintcheck(40~80 경고) · blind(괄호 지움) · equiv · redo) · 쓰기 Opus 둘 + blind sonnet 동시 · 다섯 묶음마다 scripts/g031-apply-hints.mjs --upto 반영·커밋·push(9번).
- **결정**: DG-069.
- **검증**: 백업 대비 바뀐 것 = general_hint 1,728 · general_hint_version 1,728 · explanation 136 뿐 · 활성 6,506 전부 힌트 · 전부 hint-v7 · hint-check-active 막힘 0 · blind 95.0%(+표기 96.1%) · undo dry-run 1,728 · criteria-sync --check · npm test 621.
- **남은 것**: miss 14 · 변형 후보 20 · 출처 약한 것(knowledge 힌트 · 기사 출처) — G031.txt 7절. 중간에 사용량 한도로 한 번 멈춤(h-25 뒤).

## 2026-11-06 — 질문 친절하게 112 · 등급 1·2 힌트 44 · 변형 +133 · checkHint 꾸밈 낱말 규칙 (G030, GEN)

- **무엇을**: 19 §8 ⓐⓑⓒ+⑨ 로 등급 3·4·5 질문 다시 쓰기(대상 760 고정) · V033 fix 18 + 해설 2 · 안 본 380 H2 뜻풀이 훑기 · 사실 3(3575 · 6625 · 4598) · 변형 남은 4 + G029 H2 가드 131 + ⓑ 표기 2 · 15 §4-1 sync.
- **어떻게**: 판정 sonnet(V033 60 으로 보정 3번 · 1차 대량 판정이 느슨해 작은 묶음으로 재판정) + 기계 ⑨ 후보 → 고치기 Opus 4 → GEN 재독 → scripts/g030-apply-read.mjs --part qNN · blind 질문만 전/후(sonnet). 힌트는 scripts/g030-apply-hints12.mjs --part v033|scan · 변형은 scripts/g030-apply-variants.mjs --part rest|b|guard(guard 는 힌트 43 함께).
- **결정**: DG-068 · CV-135~139 끝.
- **검증**: 백업 대비 바뀐 것 = question_text 113 · general_hint 89 · explanation 11 · question_answers +133 뿐 · 활성 6,506 · 힌트 4,778 전부 hint-v7 · hint-check-active 막힘 0 · explain 0 · blank 0 · crossans 2,467 · blind 102/112 → 99/112 · criteria-sync --check · hint-check 24/24 · npm test 599 · undo 다섯 dry-run.
- **남은 것**: 160자 초과가 줄지 않음(4 115 → 117 · 5 45 → 49) · 판정자 느슨함 · 웹 못 닫은 옛 사실 4 · 변형 후보 2 — G030.txt 7절.

## 2026-11-05 — V032 반영 · 변형 한 번에 2,700 · hint-check-active crossans (G029, GEN)

- **무엇을**: 15 §4-1 예시(V032 H2 · H7 · G028 H12) sync · hint-check-active 에 H12 crossans 경고(scripts/hint-crossans.mjs + 테스트) · V032 fix 37 · unsure 31 · 해설 7 · 사실 2 · 질문 2 · 평가 3 반영 · V030 · V031 · V032 accept 변형을 한 번에.
- **어떻게**: B 는 GEN 직접(위키 원문 약 55 · WebSearch 2 — 전화번호 넷) → scripts/g029-apply-v032.mjs --part hints|explain|read|feedback · blind 56 → 다시 2. C 는 scripts/g029-apply-variants.mjs --part v030|v031|v032(충돌 ⓐⓑⓒ + ★ H2 막힘 가드 — 넣으면 지금 힌트가 막히는 변형 131 은 안 넣음).
- **결정**: DG-067 · CV-127~134 끝.
- **검증**: 백업 대비 바뀐 것 = general_hint 56 · explanation 11 · question_text 3 · question_answers +2,700 뿐 · 활성 힌트 4,778 전부 hint-v7 · hint-check-active 막힘 0 · explain 0 · blank 0 · crossans 2,454 · criteria-sync --check · npm test 599 · undo 일곱 dry-run 통과.
- **남은 것**: H2 가드로 뺀 변형 131(힌트를 고친 뒤 넣을 것) · ⓑ 2 · crossans 덧붙임 이름 · 웹으로 못 닫은 fact — G029.txt 7절.

## 2026-11-05 — V031 반영 + 등급 1·2 기존 힌트 551 hint-v7 · 활성 힌트 전부 hint-v7 (G028, GEN)

- **무엇을**: 15 §4-1 예시 넷 sync(+ 라운드 중 V032 예시 다시 sync) · blind 도구 괄호 지움 · V031 힌트 fix 21 · unsure 18 · 해설 18 · 사실 13 · G025 글 · 모헨조다로 L3 · 제보 #75 · #77 변형 · #78 해설 반영 · 등급 1·2 에 이미 있던 힌트 551 을 hint-v7 핵심 한 줄로(알가치 1 은 + 연결 고리) · 해설 함께 54.
- **어떻게**: B 는 GEN 직접(위키 API 대조 · WebSearch 3) → scripts/g028-apply-b.mjs --part v031|facts|g025|variants · blind 28 → 다시 5. C 는 14 묶음 · 쓰기 Opus 2 동시 + blind sonnet → 다시 쓰기 → blind2 → scripts/g028-apply-hints.mjs 세 번(11:03 · 14:20 · 14:48 · 매번 열린 판 0). 11:5x 찬종 재부팅으로 한 번 멈춤(반영 경계에서) → 재개.
- **결정**: DG-066 · CV-121~126 끝.
- **검증**: 활성 힌트 4,778 전부 hint-v7 · 백업 대비 바뀐 열 = general_hint 579 · version 551 · explanation 73 · question_text 9 · category_id 2 · question_answers +2 뿐 · hint-check-active 막힘 0 · explain 0 · blank 0 · criteria-sync --check · npm test 597 · undo 다섯 dry-run 통과.
- **남은 것**: miss 12(B 6 · C 6) · 변형 후보 · 사실 미확인 · H12 이름 대조 178(서버 R050 이 뒤로 미룸) — G028.txt 7절 · 변형 적용은 G029.

## 2026-11-01 — 힌트 재편 2차: hint-v7 · 등급 3 힌트 2,560 · 해설 함께 359 (G027, GEN)

- **무엇을**: 15 §4-1 예시 다섯 + V031 예시를 hint-v7 에 sync(버전 그대로) · hint-check `blank` 경고 · 등급 3 활성 2,560 힌트 전부 다시 씀(H13 — 알가치 2·3 핵심 한 줄 · 알가치 1 핵심 + 연결 고리) · 핵심이 해설에 있던 359 는 해설을 둘째 줄 사실로(빈 해설 7 새로 씀).
- **어떻게**: 계획(audit/g027-plan.json · 65 묶음 · 알가치 1 → 2 → 3) → 묶음마다 쓰기(Opus) → hintcheck(blank 막힘) → blind(sonnet) → 표기만 다른 답은 GEN 판단으로 맞힘 + 변형 후보 → 다섯 묶음마다 다시 쓰기 → blind2 → scripts/g027-apply-hints.mjs(열린 판 0 · undo 먼저). 22:38~23:59 열린 판 1 이라 10분 간격 대기 · 02:5x 찬종 재부팅으로 한 번 중단 → 03:13 재개.
- **결정**: DG-065 · 찬종 D-311 "권장대로".
- **검증**: 등급 3 hint-v7 2,560/2,560 · 전체 hint-v7 4,227 · 백업 대비 바뀐 열 = general_hint · version 2,560 · explanation 359 뿐 · question_answers 같음 · hint-check-active 막힘 0(explain 17 은 등급 1·2) · 등급 3 explain · blank 0 · criteria-sync --check · npm test 562 · undo dry-run 2,560.
- **남은 것**: miss 25 · 변형 후보 57 · 질문 사실 의심 · H2/H3 경계 — G027.txt 7절 · 등급 1·2 기존 힌트 551 · V030/V031 변형 적용은 다음 라운드.

## 2026-10-31 — hint-v7 표본 판정 · 변형 43 · 사실 13 · worth 재독 · 👎 6 · G025 재독 (V031, VERIFY)

- **무엇을**: G026 이 다시 쓴 등급 4·5 힌트 1,667 중 표본 274(+해설만 39)를 독립 판정 · G026 이 남긴 변형 후보 43 · 사실 의심 13 판정 · V029 재독 9 를 worth.json 에 반영하고 DB 와 전수 대조 · 👎 6 의견 · G025 글 14 · L3 38 재독. DB 쓰기 없음.
- **어떻게**: targets.json 고정(1,667) → seed 31 표본 → INSTRUCTIONS.md(15 §4-1 글자 그대로) → 보정 10 → 조각 7(sonnet 판정자 2 이내) → fix·unsure 전부와 ok 약 98 직접 재독. 변형·사실·G025 는 위키 API · WebSearch 로 직접.
- **결과**: 힌트 ok 238 · fix 19 · unsure 17(+해설만 대상 fix 2 · unsure 1) · 해설 313 중 ok 295 · fix 9 · unsure 9 · 변형 accept 27 · reject 10 · unsure 5 · 사실 틀림 3(식스맨 · 가야산 · 잠실야구장) · G025 글 fix 3 · worth.json 9 반영(DB 다름 0 — CV-111 10 만). 반복 오류: H2 변종(정답 낱말을 다른 말로 가리킴) · 질문이 정의를 다 말한 문항의 힌트 · 단정어.
- **남은 것**: fix 21 반영 · 변형 accept 적용 · 사실 질문 고침 · 15 반복 유형 예시(CV-121~126) — 다음 GEN 라운드·설계. ai-out/V031.txt · audit/v031-*.json.

## 2026-10-31 — 힌트 재편 1차: hint-v7 · 등급 4·5 힌트 1,667 · 해설 함께 356 (G026, GEN)

- **무엇을**: hint-v7(핵심 + 연결 고리 · blind 맞혀야 통과 · 해설 함께) · hint-v6 · deep-v5 SYNC:HINT 얼림 · 등급 4·5 활성 1,667 힌트 전부 다시 씀 · 핵심이 해설에 있던 356 은 해설을 둘째 줄 사실로.
- **어떻게**: 계획(audit/g026-plan.json · 42 묶음) → 묶음마다 쓰기 하위 에이전트(Opus) → hintcheck → blind(sonnet · 힌트 + 대분류) → 다섯 묶음마다 못 맞힌 것 다시 쓰기 → blind2 → scripts/g026-apply-hints.mjs(열린 판 0 · undo 먼저 · 한 트랜잭션) → 커밋·push(8번). 사실은 위키백과 API 원문 등 문서로(web 99.6%).
- **결정**: DG-064 · 찬종 D-311 "권장대로".
- **검증**: 4·5 hint-v7 1,667/1,667 · 백업 대비 바뀐 열 = general_hint · version 1,667 · explanation 356 뿐 · question_answers 같음 · hint-check-active 막힘 0 · 4·5 explain 경고 0 · criteria-sync --check · npm test 562 · undo dry-run 1,667.
- **남은 것**: 15 기준 후보 · 변형 후보 40 · 질문 사실 의심 · miss 31 — G026.txt 7절 · 등급 3 2,560 은 G027~.

## 2026-10-30 — ops 안정화: 서버·터널 로그 · 끄기 대기 · migrate 잠금 10초 · 터널 열림 확인 (R070, MAIN)

- **무엇을**: 찬종 "3 → 1 로 다시 켜도 링크 접속이 안 될 때가 있어 … 로깅을 제대로". 서버 · 터널 창 출력을 `tmp/ops/` 파일에도(ops-run.mjs) · 끄기는 포트 · cloudflared 가 사라질 때까지 기다림 · 켜기는 무응답 잔재를 끄고 새로 · 서버가 죽으면 바로 꼬리 30줄 · DB 확인 줄 · migrate 는 적용할 것이 있을 때만 + lock_timeout 10s · 터널은 등록 + 밖에서 /healthz 200 뒤에만 브라우저 · 메뉴 4 로그 꼬리 · 14 로그 열기.
- **찾은 것**: 새 터널 주소는 4초면 등록되지만 DNS 가 10~20초 없다(`ENOTFOUND`) — 주소가 찍히자마자 연 브라우저가 실패한 이유. Windows Terminal 탭은 창 제목으로 안 닫혀 빈 서버 창이 쌓였다 → 명령줄로 닫음.
- **결정**: D-312 · docs/11 규칙 "GEN 중에도 3 → 1 안전 · 새 마이그레이션이 있을 때만 GEN 커밋 사이에".
- **검증**: 10 50절 — 전부 PORT 3100 · quizweb_test(실 서버 · 실 DB 안 건드림) · 끄기 0.5~0.8초에 포트 빔 · 연속 3 → 1 충돌 0 · migrate 잠금 10.6초 · 터널 23.7초/10.8초 · vitest 562 · smoke 11/11.
- **남은 것**: A98(찬종 다음 3 → 1 때 체감) · 실 서버 첫 적용은 찬종이 3 → 1 할 때(그 전까지 3000 서버는 옛 play 로 뜬 것).

## 2026-10-30 — 알가치 적용 · 유래 10 · 1941 · 질문 240자 · L3 신설 9 (G025, GEN)

- **무엇을**: V029 알가치 6,506 을 questions.worth 에(재독 9 얹음) · CV-111 유래 10 을 질문으로(알가치 3) · CV-112 1941 질문 · QLEN 240(게이트 · sync · G023 건너뛴 3) · 15 §6-1 제작 우선순위 · L3 신설 9 + 문항 38 · 16 두 줄.
- **어떻게**: 계획 한 곳(g025-plan → audit/g025-plan.json) → 단계마다 dry-run → 열린 판 0 → 되돌리기 파일 먼저 → apply → 커밋(A~I). 사실은 문서 원문(WebFetch · 검색 2). 하위 에이전트 0.
- **결정**: DG-063 · 찬종 2026-10-27 "권장대로".
- **검증**: 백업 대비 바뀐 열 = worth 6,506 · category_id 38 · question_text 14 · explanation 10 뿐(difficulty · difficulty_score · general_hint · is_active · question_answers 10,806 같음) · hint-check-active 막힘 0 · 240 넘는 질문 0 · criteria-sync --check 통과 · npm test 562/562 · undo dry-run 3 · 업적 SQL 실행 확인.
- **남은 것**: 배우·영화인 L3 와 R012 원칙 2 충돌 · kind 열 · 보류 L3 3 · 4858 힌트 경고(G026) — G025.txt 7절.

## 2026-10-27 — 힌트 라운드: 힌트 520 · H9 293 · 분야 150 · 민감 4 (G024, GEN)

- **무엇을**: 힌트 없는 v2 3+ 520 새로 쓰기 · H9 "떠먹여 주기" 293 다시 쓰기 · 분야 대기 150 매칭 · 민감 4 손질(6686 비활성 · 5466 · 6813 해설 · 6563 질문 한 구절).
- **어떻게**: 계획 한 곳(g024-plan → audit/g024-plan.json) → 묶음 40(h-01~13 · r-01~08) 마다 쓰기 하위 에이전트(hint-v6 · 문서 원문 대조) → hintcheck 막힘 0 → blind(sonnet · 힌트만) → 판정 문장 꼴만 한 번 다시 씀 → blind 다시 → 적용(열린 판 0 · 되돌리기 파일 먼저) → 커밋. 분야는 GEN 이 150 전부 읽음.
- **결정**: DG-062 · 찬종 2026-10-26 "권장대로"(민감 4).
- **검증**: 힌트 없는 3+ 0 · hint-check-active 막힘 0(G023 변형과 겹친 옛 힌트 2 고침) · 활성 6,506 · 등급 = G023 − 6686 · 점수·worth 변경 0 · undo dry-run 5 · 표본 30 + 30 재독 · npm test 562/562 · criteria-sync 통과.
- **남은 것**: 다시 써도 남은 경계 4 · 분야 그대로 54(L3 신설 후보) · blind 판정자 세기 · 위키 API 대조 허용 여부(G024.txt 7절) · G025 worth 적용.

## 2026-10-26 — 비유일 589 · 변형 9,688 · 시간 의존 106 판정 (V030, VERIFY)

- **무엇을**: G023 이 목록만 남긴 셋을 판정 — 비유일 589(unique/narrow/accept/drop) · 변형 대기 9,963(받음/안 받음/불확실) · 시간 의존 106(pin/keep/drop). DB 쓰기 없음.
- **어떻게**: scripts/v030-targets.mjs → targets.json 고정 · 지시서 3(unique · variants · variants-2) · 변형은 전처리(정규화 같음 · 질문 낱말 · 다른 주 답 · 괄호 병기 쪼개기) 뒤 1차 51 조각 → 받음·불확실 반박 2차 22 조각. 비유일은 589 전수 직접 재독(13 고침), 시간 의존은 직접.
- **결과**: unique 455 · narrow 39 · accept 90(변형 117) · drop 5 · 변형 받음 2,800 · 불확실 964 · 안 받음 5,924 · pin 5. 변형 자가 시험은 20 → 19/30 으로 통과 못 함(CV-115) — 표본 재독으로 풀네임(B5) 136 을 되돌림. ai-out/V030.txt · CV-115~120 · C85.
- **남은 것**: 받음 low/mid 전수 재독 · 웹 쓰임 확인 · 적용(다음 GEN 라운드) · 불확실 964.

## 2026-10-26 — 알가치(worth) 전수 판정 6,507 (V029, VERIFY)

- **무엇을**: 활성 6,507 전수에 알가치 1·2·3 — 판정자 Sonnet 5.5 하위 에이전트 65 조각(조각 100 + 눈금자 10 섞음) + 자가 시험 · 눈금자는 찬종이 확인한 anchors60.md(60 · 설계와 다른 값 25) · 결과 1:1,038 · 2:3,101 · 3:2,368 · 파일 `data/pipeline/audit/v029-worth.json`.
- **어떻게**: scripts/v029-targets.mjs(읽기 전용) → targets.json 고정 → INSTRUCTIONS.md 의 `{{예 20}}` 을 찬종 값으로 채워 prompt.md → 자가 시험 40/40(단 지시서가 눈금자 이름을 예로 들어 새는 시험) → 조각 65(개수 · 순서 · 키 · 값 범위 기계 검사 65/65) → 직접 재독(low 1,312 전부 · 신화 79 · 1∧4·5 60 · 3 60 · 👍👎 35)으로 9 고침 → 집계.
- **결과**: 눈금자 650 판정 중 14 어긋남(2.2%) · 등급×알가치 3: 1등급 85% · 2등급 63% · 3등급 24% · 4등급 13% · 5등급 5%(15) · 알가치 1 ∧ 4·5등급 671 · 분야 3 비율 한국 문학 3% ↔ 브랜드·기업 81%.
- **남은 것**: G025(questions.worth 적용 — 열은 R068 0026 · 6686 건너뜀) · R069(가장 어려운 칸 폴백 비율) · CV-109~114 · C84.

---

## 2026-10-26 — 난이도 v2 적용 · 읽기 고친 문장 · 표시 묶음 (G023, GEN)

- **무엇을**: V027 · V028 · G022 재판정을 DB 에 적용 — difficulty_score ← v2(6,507 · 겹침 200 = V028 · CV-107 25 → 4) · 옛 difficulty 1·2/3/4·5 · 읽기 고친 문장 1,416 · 찬종 제보 6(3813 · 1619 · 2096 · 1438 · 500 · 1941) · 사실 fix 6 · 분야 34 · 변형 379행(안전한 종류만) · H9 는 제안 칸이 없어 목록만.
- **어떻게**: 계획 한 곳(g023-plan → audit/g023-plan.json) → 단계마다 dry-run → 열린 판 0 확인 → apply(되돌리기 파일 먼저 · 한 트랜잭션 · before 와 같을 때만) → 다시 돌려 할 일 0 → 커밋.
- **결정**: DG-061 · 비활성 0(찬종).
- **검증**: 활성 6,507 → 6,507 · 등급 분포 = 계획 · 읽기 기계 검사 1,830 후보 전수 · 표본 60 재독(1 되돌림) · 변형 후보 382 전수 재독(4 제외) + 표본 40 · criteria-sync --check 통과 · 열린 판 0(쓰기 직전 9번).
- **남은 것**: 힌트 없는 3+ 521(G026) · H9 293 · 분야 대기 150 · 변형 대기 9,963 · 비유일 589 · 친숙도 1 후보 177(V029 낮음 후보) · R069 출제 매핑 · 15 §5-1 표 교체(score-v4 · 생성 재개 때).

## 2026-10-26 — 난이도 v2 재판정 2라운드 GEN 반 2,853 (G022, GEN)

- **무엇을**: 설계 지시서(v028-raw/INSTRUCTIONS.md)로 gen 2,853 판정(sonnet 하위 · 72조각 · 눈금자 720 일치 78.2%) · 친숙도(지금 ≤2 899) · 읽기 제안 997 둘째 검토 · 직접 재독 · 사실 의심 웹 16.
- **결과**: v2 1:311 · 2:655 · 3:1,118 · 4:643 · 5:126 · 하 898 → 966 · 읽기 ⓑⓒ 997(g019 적재분 83%) · 검토 ok 903 · fix 91 · reject 3 · 친숙도 1 후보 5 · 힌트 없는 v2 3+ 196.
- **겹침 200 대조**(V028 결과 뒤 마무리): 일치 130(65%) · ±1 199 · GEN −0.115 쉽게 · R2 문항 −0.35.
- **남은 것**: 설계 병합 · G023 적용.

## 2026-10-25 — 묵은 판정 반영 · g019 적재 · 친숙도 1 비활성 (G020, GEN)

- **무엇을**: 묵은 판정 반영 · g019 적재 — 기존 활성 고침 130(CV-60 행정 구역 16 · CV-61 12 · CV-62 4 · CV-64 94 · CV-65 3 · CV-66 · 찬종 제보 4 · drop 비활성 4) · g019a/b 파일 반영(질문 37 · 해설 13 · 힌트 172 · H0 예외 비움 10 · 변형 38 · media 층 21) → 적재 689(게이트 689/689 · 난이도 = 판정자 blind 재채점 4 304 · 3 354 · 2 31) · 친숙도 1 확정 비활성 222(246 − V027 겹침 24) · 활성 6,044 → 6,507 · 실측 상만 19 → 22판 · 중+상 75 → 84 · 전체 120 → 130.
- **어떻게**: A 기존 활성 — 결정 파일(audit/g020-decisions.json · before = DB 값) → g020-apply-active(확인 → 백업 → 적용 · 다시 돌려 할 일 0) / B g019 — g020-g019-decisions.json → g020-apply-g019(파일 제자리 · 재채점 3 의 H0 힌트 27 은 하위 에이전트 · GEN 읽기) → 게이트 / C 백업 → --dry-run → 적재 / D g020-deactivate-fam1(V027 대상 건너뜀) → 실측.
- **결정**: DG-059.
- **검증**: 게이트 689/689 · 적재 = 파일 689 · 같은 정답 누적 3 이상 중 g019 0 · 되돌리기 파일 셋 · 실측 전/후.
- **남은 것**: 적재분 689 는 v2 2라운드 대상(C83 ③ — VERIFY 가 줄을 만들면) · 질문 쪽 쉬운 단서 규칙(CV-86 — 설계) · D 쓰기 때 판 2191 열려 있었음(G020.txt 0-6).

## 2026-10-25 — 미니게임 3차 반영 · 적재 + photoyear 준비 (G021, GEN)

- **무엇을**: 미니게임 3차 적재 — V024 fix 22 반영(54칸) · 그림 교체 6 · photoyear-0012 다른 사진 → 넣음 1,673(활성 1,164 → 1,673 — price 297 · worldprice 323 · photo 339 · estimate 299 · which 415) · 그림 1,002 → 1,529장 · 나라 행(콜라 77 · 휘발유 75 · iPhone 40) · as_of 3 채움 · questions md5 그대로 · photoyear 100 은 데이터만(게임 코드 없음 — MAIN R068).
- **어떻게**: V024 fix 를 proposal 그대로 옮기는 멱등 스크립트(g021-apply-v024) · 그림 6 은 위키미디어 공용에서 다시 골라 g008-img 로 받고 sharp 로 자름(g021-images — 칸만 · 원본은 tmp/g021/orig) · CV-74 변형 3 은 ko 위키 · 기사로 닫음 · 0216 은 CU 페이지 재확인 · g008-check → dry-run(쉬게 함 0) → db:backup → --apply → --mark · as_of 세기(g021-asof).
- **결정**: DG-058.
- **검증**: g008-check 1,784 막힘 0(시작 · 끝) · 적재 전후 minigame_items 표 · questions · question_answers md5 전후 같음 · 다시 돌려도 바뀔 칸 0(멱등).
- **남은 것**: C82(V027 그림 6 재검증 · MAIN R067 as_of 표시 — worldprice 는 품목 asOf · R068 photoyear 게임).

## 2026-10-25 — 상 생성 4차 · 정답 친숙도 (G019, GEN)

- **무엇을**: 상 생성 4차 700 = g019a 게이트 346/346 · 상 133(38%) / g019b 345/345 · 상 214(62%) — 합 691 · GEN 채점 상 347(50%) · ★ 정답 친숙도(15 §5-4 신설) — 쓰기 전 버림 110 · 판정 1 → 격리 2 · 2 비율 21% · 알 가치 2 격리 6 · hint-v6 647 · blind 자기 점검 a 254/320 · b 289/327 → 판정 문장 52 다시 씀 · 200자 초과 0 · 같은 정답 누적 3 이상 0 · 적재 안 함(a = V025 판정 끝 · b = V026 대기).
- **왜**: 찬종(10-21) "아예 들어본 적조차 없는 문제들이 좀 있다" — 정답 이름의 친숙도를 묻는 기준이 없었다(접근성은 중분류 · 알 가치는 "알아 둘 만한가").
- **어떻게**: A — 15 §3-1 200자 줄을 QLEN 안으로 · §4-1 H9 blind 한 줄 · §5-4 정답 친숙도 · hint-v6 · 게이트 lengthCheck. B · C — 묶음마다 생성 13 job → 중앙 검사 → 친숙도 판정(정답 · 분야 · 한 줄 정체만 · 조각마다 보정 예 10) → 채점 → 3 이하 한 번 고침 → 다른 채점자 → 힌트 → blind(힌트만 맞혀 보기) → 판정 문장 걸린 것만 다시 씀 → 다시 맞혀 보기 → 게이트. 하위 에이전트 한 번에 1개 · `tmp/g019/STATE.md` 로 사용량 한도 · 재부팅 뒤 이어서.
- **결정**: DG-057. a 를 보고 b 생성 지시에 "관심 있는 사람 칸 단서 하나라도 있으면 3" 한 줄 → 1차 상 22% → 49%.
- **검증**: 게이트 346/346 · 345/345 · criteria-sync --check 다름 0 · DB 쓰기 0(활성 6,044 그대로).
- **남은 것**: C81(V026 — b 판정 · b 친숙도 둘째 판정자) · 적재는 V 판정 뒤 G.

## 2026-10-26 — 난이도 초급 · 중급 · 고급 · 등급 비율 · 알가치 · 좁은 칸 지문 · 이모티콘 "자주" (R069, MAIN)

- **무엇을**: A 설정 모델(하·중·상 → 단계 하나) · B 선정(등급 계획 · 알가치 · 가장 어려운 칸 · 폴백) · C 좁은 칸 지문 글자 · #70 "자주" 탭.
- **왜**: 찬종 2026-10-26 결정(19 §5) · R068 240자 권고 · 제보 #70.
- **어떤 문제**: worth 는 실 DB 에 아직 전부 NULL(G025 전) → NULL = 2 로 완성 · 검사 DB 에만 seed. 가장 어려운 칸 폴백에서 알가치 1 의 자리를 맨 끝으로(설계 판단).
- **결정**: D-307~D-310 · 13 A97 · CV-113 줄 끝 "설계 결정 — 그대로".
- **검증**: 10 49절 · ai-out/R069.txt.
- **남은 것**: A97 · game_questions 등급 열(제안) · G025 알가치 값.

## 2026-10-26 — 정답 공개 평가 3단계 · photoyear · 미니게임 사진 규칙 · 찬종 제보 20 · 긴 질문 검사 (R068, MAIN)

- **무엇을**: A 제보 UI(#52~57 · 61 · 65 · 66 · 68 · 69 · 71 + 찬종 10-26 ①②③) · B 정답 공개 평가(0026 · 서버 1P · 공개 · 결과 · 로비 · 보고) · C photoyear(게임 · 적재 100) · 240자 검사.
- **왜**: 찬종 R067 빌드 한 판(#52~64 lonysg2 · #65~71 lonysg) + 10-26 결정(설문 팝업 대신 공개 시간 3단계 · 1P).
- **어떤 문제**: 난이도 버튼은 터치 뒤 :hover 가 남아 "켜진 듯" 보였다(CDP 터치 흉내로는 못 봄 → hover:none 흉내) · 풍선 [펌프] 글 왼쪽 붙음 · ⚙ 제보 탭 두 칸 격자 · 평가 목록 nowrap · 찾기 칸 form input:focus · 세레모니 첫 이모티콘만 · 시간 줄바꿈은 머리줄 폭 · "(연습용)" = 어느 쪽? 사진 없는 쪽 상자. 프로필 사진(#71)은 재현 안 됨(터널 포함) → HEIC 추정 · 안내.
- **결정**: D-301~D-306 · 13 A96 · 16 §5-1 표 R068 줄.
- **검증**: 10 48절 · ai-out/R068.txt 끝 점검 표.
- **남은 것**: A96 · 240자 결정(설계 — 15 §3-1 QLEN · 모바일 긴 지문 15px 조건) · #70(자주 쓰는 이모티콘 탭) · #64 아이디어 · questions.worth 채우기(G025).

## 2026-10-25 — 고기 굽기 새로 · 타자 연습칸 · BGM · 기준 날짜 · 위 막대 다섯 (R067, MAIN)

- **무엇을**: §A 고기 굽기 새로(레이아웃 · 숫자 · 똑딱) · §B 타자 연습 입력칸 · §C 연습 BGM 원인 · §D 미니게임 기준 날짜 · §E 위 막대 모으기(A91).
- **왜**: 찬종 R066 빌드 플레이 뒤 넷(캡처 cake-unpressed-2560-report.png) + R066 이 미룬 A91.
- **어떤 문제**: 고기 문구 어긋남은 R066 lab 이 결과 화면만 봐서 못 잡았다(판 진행 중 "시간 끝" 상태에만). BGM 은 제품 빌드 소리 기록 셋 모두 바로 바뀌어 재현 안 됨 — 잠든 오디오 경로만 코드로 찾아 고침. 끝 점검에서 포인트샵 빨간 점이 가끔 안 뜨는 경쟁(잔액 0 기억)을 찾아 고침.
- **결정**: D-294~D-300 · 13 A95 · A91 끝.
- **검증**: 10 47절.
- **남은 것**: A95 · "모은 것 · 뺀 것" 표의 이모티콘 고르기 창 · 결과 화면 버튼 줄(16 §5-1).

## 2026-10-25 — 결과 화면 잘림 원인 확정 + 찬종 제보 #32~#51 (R066, MAIN)

- **무엇을**: §A 결과 화면(채팅에 깔림) · §B 값 · 문구 · 작은 버그 10 · §C 미니게임 흐름 8 · §D 로비 · 포인트샵 · 안내 재편 6 · §F docs/16 작은 라운드 줄. §E(위 막대 모으기)는 R067.
- **왜**: 찬종 R065 빌드 플레이 제보 20건 + 캡처(2560 미니게임만 10판 3명).
- **어떤 문제**: 결과 화면은 R064 때 재현 못 했다 — 검사 채팅이 짧아서. 채팅 25줄을 넣자 고치기 전 빌드에서 바로 잡혔다(0/2). 커서 빠짐(R065)처럼 "검사가 실제와 다른 조건" 이 두 번째.
- **결정**: D-272~D-293 · 13 A94.
- **검증**: 10 46절.
- **남은 것**: A94 · §E(A91) R067 · 고기 문구 어긋남은 lab 에선 재현 안 됨.

## 2026-10-24 — 제보 메뉴 두 갈래 · 제보 중 게임이 방해 안 함 (R065, MAIN)

- **무엇을**: 제보 메뉴 → ① 문제 · 미니게임 제보(최근 목록에서 골라 문항 창) ② 일반 제보. 문제 카드 · 미니게임 머리의 📝 제거. 제보 창이 열려 있으면 미니게임이 키 · 포커스를 가져가지 않게.
- **왜**: 찬종 "미니게임은 템포가 워낙 빠르다보니 '이 미니게임 제보' 버튼을 사실상 쓸 수가 없어 · 제보 중에 미니게임 실행되면 … 커서가 이동".
- **어떤 문제**: 커서가 빠지는 진짜 원인은 MinigameStage 의 play 진입 `activeElement.blur()`(채팅에서 손 떼기)였다 — 키 가로채기만 막아서는 안 고쳐졌다(r065 가 잡음). 채팅칸은 "입력 중이어도 미니게임 키가 먼저" 를 지키려고 typingTarget 에서 뺐다.
- **결정**: D-270 · D-271 · 13 A93.
- **검증**: 10 45절.
- **남은 것**: A93 — 찬종 체감.

## 2026-10-24 — 찬종 제보 #20~#31 · 2560×1313 (R064, MAIN)

- **무엇을**: 결과 화면(#25 #27) · 사진 입력 오류 · 그림(#29 #21) · 크기 · 줄바꿈(#22 #26 #28 #31) · 단축키 · 도배(#30). 문항 4건(#20 #23 #24 #21 뒤)은 G020 몫 — 처리 표시만.
- **왜**: 찬종이 새 모니터(2560×1440 · 100%)에서 R063 빌드로 플레이하며 올린 12건. "특정 환경 제보라도 전 환경을 확인".
- **어떤 문제**: 결과 화면은 2560 에서 판 2185 · 2186 꼴(12문제 · 펼친 목록 / 끊긴 사람이 결과 뒤 빠짐)로 재현해도 정상이었다 — 원인 못 찾음 → 안전장치 + 다음 제보에 예외 · 배치가 오게. 사진 BAD_REQUEST 는 "기기 시간 > 서버 시간 + 250ms 거부" 가 빨리 낼수록 이기는 게임에도 걸려 있었다(DB 판 #2187 run 523 — 찬종 정답은 다음 시도에 들어감). 고르기 창 "튀어나감" 은 줄바꿈이 아니라 넘침(카드가 버튼이라 글이 안 꺾이고 밖으로) — 감사에 넘침도 넣었다. 실험실 장면 폭이 900px 고정이라 큰 화면 감사가 실제와 달랐다 → 방 가운데 칸 폭으로.
- **결정**: D-264~D-269 · 13 A92.
- **검증**: 10 44절.
- **남은 것**: A92 — #25/#27 이 다시 나오면 제보의 errors · layout 으로 원인 잡기.

## 2026-10-23 — 찬종 제보 19건 한 번에 (R063, MAIN)

- **무엇을**: app_reports #1~#19 반영(제보 자리 · 맥락 · 기기 정보 · 로그인 전 / 평가 목록 / 고르기 창 / 설명 문구 / 포인트 · 가입 선물 / 고기 굽기 · 풍선 펌프 · 타자 · 다른 하나 · 사진 d3 / 프로필 카드 · 사진 메뉴 · 창 스크롤 · 위 막대 / 글꼴) · 0025 · 19건 처리 표시.
- **왜**: 찬종 "다 반영해서 … main이 한방에 고치도록" · UX 원칙 "모으고 뺀다".
- **어떤 문제**: 📝 · 사람 카드처럼 "대상 → 한 팝업" 이 원칙이 됐다. 풍선은 펌프마다 서버 왕복(feedback)으로 바람을 알려 미리 볼 수 없게 했다. 고기는 가려진 뒤 익지 않게(색이 시간을 알려 주면 가림이 무의미).
- **결정**: D-256~D-263 · 13 A91.
- **검증**: 10 43절.
- **남은 것**: A91 — 찬종 체감 · "모은 것 · 뺀 것" 표의 미룬 셋.

## 2026-10-23 — 앱 제보 🐞 · 📝 문항 피드백 · 문항 번호 (R061, MAIN)

- **무엇을**: 0024 app_reports · POST /api/reports(서버가 판 · 문항 · 미니게임 채움 · "#번호" · 10초 5번) · 🐞 창(PC 떠 있는 버튼 · Alt+B · 모바일 🐞 · 메뉴) · 📝 문항 창 · 번호 복사 · 문제 단계 questionId · reports:report · reports:handle.
- **왜**: 찬종 "플레이하면서 실시간으로 제보 … 빠짐없이" · "문제전용 피드백, 전반적인 피드백 2가지".
- **어떤 문제**: 📝 를 로비 "지난 판 평가" 창에서 누르면 팝업 하나 규칙 때문에 목록이 닫혔다 → 📝 창은 그 창 위에만 겹쳐 연다.
- **결정**: D-255 · 13 A90.
- **검증**: 10 42절.
- **남은 것**: A90 — 찬종이 플레이하며 써 보기.

## 2026-10-22 — 제보 채택 · 보너스 포인트 (R059, MAIN)

- **무엇을**: 0023 point_grants · 채택 두 칸 · 가짜 판 지급 이관 · POINTS_SQL 넷째 항 · 스크립트 feedback:adopt · points:grant · feedback:report 보강 · 화면 문구 셋 · 보너스 토스트(POST /api/me/grants/claim) · 프로필 · 전적 "+ 보너스".
- **왜**: 찬종 2026-10-21 밤 "가장 도움이 된 제보를 한 유저에게 보너스 포인트".
- **어떤 문제**: 브리핑과 다름 — admin-grant 판이 둘이 아니라 셋(#466 yuja0218 200 더) · yuja0218 잔액은 200 이 아니라 2(이미 씀) → 기준을 "이관 앞뒤 같음" 으로. 알림 API 가 운영자 메모까지 돌려주던 것을 뺐다.
- **결정**: D-254 · 13 A89(업적 "문제 감별사" 는 뺌).
- **검증**: vitest 536 · smoke 12 · 봇 grant 12 · feedback 23 · achievements 9 · mggauge 7 · mgballoon 7 · mgtap 3 · ui-check r059 4 · r056 27 · 실 DB 무변화.
- **남은 것**: A89 체감 · 첫 실제 채택은 찬종이.

## 2026-10-22 — 검사 DB 분리 · 어젯밤 버그 넷 · 평균의 2/3 삭제 · 둘이서 16 게임 (R060, MAIN)

- **무엇을**: 검사 DB quizweb_test · 서버 · 빌드 빗장 · 미니게임만 사이 문구 · 단위 줄바꿈 · 이모티콘 보내면 창 닫힘 · 미니게임 안 동점 공동 순위 · 평균의 2/3 삭제 · 둘이서 점검(봇 mgduo · 01 표) · 사진 남은 시간 막대 · 둘이서 보너스 문구.
- **왜**: 2026-10-21 밤 끝 점검이 찬종 둘의 판을 11번 닫았다 · 모바일 실사용 버그 넷 · 찬종 확정 둘(공동 순위 · 2/3 삭제).
- **어떤 문제**: 사고 경로가 둘 — 검사 서버의 부팅 정리 · **빌드로 실 서버(node --watch)가 다시 뜸**. 검사 DB 만으로는 ② 가 막히지 않아 빌드 빗장을 더했다. GitHub 토큰 만료로 push 403(찬종 다시 로그인 뒤 push). 검사 쪽 실패 셋(봇 이벤트 · 연타 상한 · 줄 수 세기) 고침.
- **결정**: D-253 · 13 A87 · A88.
- **검증**: vitest 532 · smoke 11/11 · 봇 mgonly · emojiinline · near · mgduo 21/23 → 고친 뒤 23/23 · ui-check r060 22/22 · r056 26/26 · r057 15/15 · 실 DB 앞뒤 같음.
- **남은 것**: A87 체감 · A88 · R058 에서 못 돌린 봇 다섯.

## 2026-10-21 — 결과 화면 문제 평가 PC 접힘 · 근접 오답 표 (R058, MAIN)

- **무엇을**: A80 — 결과 화면 "이번 판 문제 평가" PC 기본 접힘(공개 때 👍/👎 를 누른 사람은 펼침 · 모바일 펼침 · 접히면 채팅 칸 R055 처럼 넓게). A83 (나) — 0022 `near_misses`(정답을 포함 · 포함됨 · 거리 ≤2 인 틀린 제출만 · 정규화 글만 · 90일) · `npm run answers:near`. ui-check C-3 고침.
- **왜**: R058 브리핑(A80 · A83 찬종 결정 (나)).
- **어떤 문제**: R057 끝 점검을 "메모리로 못 돌림" 으로 적었으나 실제로는 끝까지 돌았다(봇 57 통과 · 묶음 27 통과) — 10 38절 정정. 실패 넷 중 social · r056 은 검사 쪽(방식 줄 · 공개 높이 재는 때) → 고침. 이번 끝 점검은 봇 51 뒤 메모리로 셸 회수.
- **결정**: D-252 · 13 A80 한 줄 · A83 끝 · A86.
- **검증**: ui-check r056 26/26 · 봇 near 12/12 · vitest 524 · 끝 점검 게이트 · 봇 51 통과.
- **남은 것**: 못 돌린 봇 8 · ui-check 35묶음 + r057(메모리) · mg-r053-twothirds 멈춤 원인 · A82 · A86 체감.

## 2026-10-21 — 미니게임 데이터 3차 + 새 게임 photoyear 1차 (G018, GEN)

- **무엇을**: 미니게임 3차 609(items-3.json — price 100 · photo 120 · estimate 100 · which 120 · worldprice 69) + 새 게임 photoyear(이 사진 몇 년도?) 1차 100(한국 50 · 세계 50 · docs/18 §8 신설) · worldprice 나라 보충(iphone 38→40 · 콜라 43→77 · 휘발유 42→75 — 기존 행 그대로 끝에 덧붙임) · 그림 627장(git 밖 — backups/minigame-g018.zip) · 맞혀 보기 사진 이름 117/120 · 사진 연도 중앙 오차 2년 · g008-check 1,784 막힘 0 · candidate — V023 대기 · 적재 없음.
- **어떻게**: 도구 — g008-check 에 photoyear 규칙 · `--add-rows` · g008-build `--round g018`(기존 품목 rows 는 끝에 덧붙이기만 — 바뀌면 멈춤) · g008-img 에 photoyear. 수집 — 하위 에이전트 12회(한 번에 1개 · 지시 `tmp/g018/MG-INSTRUCTIONS.md` — sources[].note 에 읽은 문장) · 맞혀 보기 1회(사진 이름 120 · 사진 연도 100 — 정답 모름) · GEN 이 게임마다 무작위 그림을 직접 봄(약 100장) · GEN 수정 8(`audit/g018-gen-fixes.json`). 중간에 찬종 요청으로 일시중지 · PC 재부팅 → `tmp/g018/STATE.md` 로 이어서.
- **결정**: DG-056.
- **검증**: g008-check 1·2·3차 + photoyear 1,784 막힘 0 · 그림 칸 627 = 파일 627 · products.json 더하기 552줄 · 지움 0 · DB 쓰기 0.
- **남은 것**: C80(V023).

## 2026-10-21 — 미니게임만 · 이모티콘 나열 · 복수정답 유연화 (R057, MAIN)

- **무엇을**: 설정 "방식 [퀴즈 · 미니게임만]"(0021) · 이모티콘 고르기 창 [바로 보내기 · 입력창에 넣기] · Shift+클릭 · 길게 누르기 · 토큰 · 판정은 글자로 · 복수정답 변환 넷 · npm run answers:flex · 17 2-1.
- **왜**: 찬종 2026-10-21 밤 요청 넷.
- **어떤 문제**: answer_events 는 맞은 제출만 적어 "틀린 제출로 유형 세기" 를 할 수 없었다 → 활성 정답 집합으로 영향 · 충돌을 잼(A83). ③ 끝맺음을 정답 쪽에 쓰면 26 개가 망가져 제출 쪽만. 끝 점검은 메모리 부족으로 셸이 회수돼 봇 12 뒤 멈춤.
- **결정**: D-249 · D-250 · D-251 · 13 A82~A85.
- **검증**: 봇 mgonly 16 · emojiinline 10 · 기존 chat · mask · emoji · spam · shop · game · collide · race · ui-check r057 15/15 · vitest 518 · 끝 점검 일부.
- **남은 것**: 끝 점검 나머지(봇 45 · 묶음 35) · A82 · A83 결정.

## 2026-10-21 — 문제 평가(설문) · 작은 수정 넷 (R056, MAIN)

- **무엇을**: 찬종 요청 "별로인 문제 평가 버튼 + 선택지 + 기타 의견" — 0020 `question_feedback` · POST/GET `/api/feedback/*` · 정답 공개 👍/👎 + 사유 칩 · 결과 화면 "이번 판 문제 평가" · 로비 "지난 판 문제 평가" · `npm run feedback:report`. 작은 수정: 골라 하기 가로 스크롤 · 이모티콘 "없어요" 줄바꿈 · 아바타 → 프로필 카드(사진 크게 · 업적) · 전체 업적 창.
- **왜**: 문항 품질을 사람 평가로 모은다(반영은 GEN — 13 A80). 작은 수정 넷은 찬종이 본 버그 · 요청.
- **어떤 문제**: "다른 사람 프로필"이 없었다(사람을 누르면 강퇴 · 친구 신청 창뿐) → 새 프로필 카드(D-248). 골라 하기는 부모의 `white-space: nowrap` 상속이 원인(D-247). 결과 화면 PC 에서 평가 목록이 채팅 칸을 밀어 냄 → 결과 카드가 남는 높이만 쓰고 목록만 스크롤.
- **결정**: D-246 · D-247 · D-248 · 13 A80(결정 필요 — PC 결과 채팅 최소 120px · 목록 기본 펼침) · A81.
- **검증**: 봇 feedback 23/23 · ui-check r056 22/22 · r056-before 로 두 버그 재현 · 끝 점검 봇 55(shop 1건 다시 통과) · 묶음 34(A79 둘 그대로 · 케이크 다시 통과) · vitest 504 · smoke 12.
- **남은 것**: A80 결정 · A79.

## 2026-10-20 — 기존 활성 마무리: 난이도 1 fix 98 · 힌트 52 · 정리 · 긴 질문 (G017, GEN)

- **무엇을**: 기존 활성 마무리 — 난이도 1 V018 fix 98 반영(94 문항 133행: 질문 36 · 해설 32 · 변형 +59/−5 · 받지 않은 제안 41) · 힌트 52(V019 fix 41 + V018 새 힌트 fix 11 — 비움 0 · 중(3) 힌트 빈 칸 31 → 16) · 정리(CV-55 #27 · #29 비활성 · #2051 공력가열 · #940 · #1035 다시 활성) · A79 긴 질문 3 줄임(200자 초과 0) → 활성 6,044 · 상 952 · 50문제 상만 19 · 중+상 76 · 전체 120 그대로.
- **어떻게**: 98 · 52 를 다 읽고 바꾸거나 받지 않는 것만 `tmp/g017/ov-a.mjs` · `ov-fc.mjs` · `hints.mjs` · `ov-c.mjs` → `g017-decisions.json` → `scripts/g017-apply-active1.mjs --part a|h|c`(g015 복제 + 대표 정답 바꾸기 · 다시 활성 · 질문 200자 검사). 하위 에이전트 1회가 제안 속 새 사실 · 변형 · 힌트를 문서로 다시 엶(A 173 check: true 138 · partial 19 · false 6 · unverified 10 / H: true 36 · partial 6) — 제안 없던 힌트 10 은 문서 후보를 찾아 GEN 이 씀(비움 0). #2051 · #940 · #1035 는 GEN 이 문서(ko 위키 공력가열 · 인플레이션세 · 우리말샘 역사 정보)로 직접 닫음.
- **결정**: DG-055. 규칙: 15 §3-1 질문 200자(A79) · §4-1 H8 비우기 전에 한 번 더 찾기(CV-56) — criteria-sync 로 hint-v5 · deep-v5 HINT 구간.
- **검증**: 다시 돌려 할 일 0(a · h · c) · hint-check-active 힌트 3,816 막힘 0 · 대상 밖 questions · question_answers 해시 같음 · 대상 행 쓰지 않은 칸은 #2051 정답만 바뀜(백업 복원본 대조) · 변형 빠짐 7(넵투누스 · 넵튠 · 열 · 침입외래종 · 생태계교란종 · 유통기한 · 대표 마찰열 → 공력가열) · criteria-sync --check 다름 0.
- **남은 것**: C79.

## 2026-10-20 — 미니게임 1차 · 2차 fix 반영 · 적재 (G016, GEN)

- **무엇을**: 미니게임 1차 V012 fix 63 + 2차 V017 fix 29 반영 · 적재 — verified 1,164 · rejected 11(새로 4: price-0062 · 0098 · which-0078 · photo-0140) · candidate 0 → DB loaded 1,164(price 197 · worldprice 254 · photo 219 · estimate 199 · which 295) · 그림 1,002장 91.2MB · 품목 5 · 파일 status loaded(--mark) · 그림 자름 12 · 교체 3 · zip backups/minigame-2026-10-19.zip.
- **어떻게**: fix 92 · drop 7 을 다 읽고 결정 표(`scripts/g016-apply-v012.mjs` 63 · `g016-apply-v017.mjs` 29 + CV-50 그림 6)로 반영 — 공통 `g016-lib.mjs`(멱등 · `audit/g016-fixes.json` 에 before/after · verify 칸은 그대로). 그림은 `scripts/g016-crop.mjs`(원본을 tmp/g016/orig 에 두고 늘 원본에서 자름) · 새 그림은 `g008-img.mjs`. 변형 제거 제안(CV-49)은 ko 위키 넘겨주기 · 네이버 뉴스 건수로 항목마다 확인(`tmp/g016/variant-evidence.json`).
- **결정**: DG-054(미니게임 반영의 개별 처리). 설계 판단 CV-47 (a) · CV-48 (a) · CV-49 · CV-50 · CV-51 · CV-30 그대로.
- **검증**: g008-check 1차+2차 1,175 막힘 0 · candidate 0 · 결정 표 다시 돌려 바뀔 것 0 · minigame-load 다시 돌려 1,164 · 그림 1,002 그대로 · DB 그림 md5 = 파일 · questions 0 행 변경.
- **남은 것**: C78.

## 2026-10-19 — 기존 활성 난이도 2 V015 fix 243 반영 · CV-39 끝 (G015, GEN)

- **무엇을**: 기존 활성 난이도 2 의 V015 fix 243 반영 — 238 문항 362행(질문 83 · 해설 81 · 힌트 9(비움 2) · 변형 +185 · 빼기 3) · 비활성 1(#2051 마찰열) · 받지 않은 제안 84(변형 82) · 새 사실 · 변형 240건 다시 엶 → 활성 6,043 · 상 950 · 50문제 상만 19 · 중+상 76 · 전체 120 그대로 — CV-39(기존 활성 fix 955) 끝. 순서는 브리핑대로 변형 115 → 단정 · 해설 106 → 정답 비유일 · 사실 13 → 힌트 9(한 항목은 첫 사유의 part 에서 모든 칸을 함께).
- **어떻게**: G014 방법 그대로 — 243 을 다 읽고 바꾸거나 받지 않는 것만 `tmp/g015/ov1.mjs` · `ov-fc.mjs` → `g015-decisions.json` → `scripts/g015-apply-active2.mjs`(g014 복제 + 기존 변형 빼기 remove). 하위 에이전트 1회가 제안 속 새 사실 · 변형 240 을 문서로 다시 엶(true 337 · partial 13 · false 32 · unverified 29 항목) — partial · false 는 문서 문장대로 고치거나 받지 않음.
- **결정**: DG-053(난이도 2 반영의 개별 처리 — 좁은 말 받음 · 기존 오답 변형 빼기 · #2051 비활성 · H0 새로 안 채움).
- **검증**: 다시 돌려 할 일 0(전 part) · hint-check-active 힌트 3,799 막힘 0 · 대상 밖 questions · question_answers 해시 같음 · 대상 행 쓰지 않은 칸 해시 같음(대상 기존 변형 해시는 뺀 3행만큼 바뀜 — 마카로니 · 바이오 플라스틱 · 성호경) · 풀 실측 전후 같음.
- **남은 것**: 난이도 1(757)은 V018 판정 뒤. C77.

## 2026-10-19 — 기존 활성 난이도 3 V013 · V014 fix 586 반영 · 15 H2 한 줄 (G014, GEN)

- **무엇을**: 기존 활성 난이도 3 의 V013 · V014 fix 586 반영 — 556 문항 774행(힌트 362 · 질문 85 · 해설 66 · 변형 +261 · 힌트 비움 31) · 비활성 0 · 받지 않은 제안 138(변형 122 · 힌트 16) · 새 사실 551건 다시 엶(true 721 · partial 65 · false 23 · unverified 22) → 활성 6,044 · 상 950 · 50문제 상만 19 · 중+상 76 · 전체 120 그대로. 순서는 브리핑대로 힌트 사유(h-*) 366 → 변형 109 → 단정 · 해설 · 사실 90 → 정답 비유일 21(한 항목은 첫 사유의 part 에서 모든 칸을 함께). 100건마다 커밋 · push.
- **어떻게**: 586 을 다 읽고 바꾸거나 받지 않는 것만 `tmp/g014/ov1.mjs` · `ov-fc.mjs` 에 적어 `g014-decisions.json` 으로 묶음 → `scripts/g014-apply-active3.mjs --part <b|c|d|e> [--batch k] [--apply]`(멱등 · before 대조 · checkAnswerSet · blankCheck · checkHint · 120자 · revise = 앞 묶음에서 쓴 값을 사실 확인으로 다시 고칠 때). 하위 에이전트(한 번에 하나 · 3회)가 제안 속 새 사실 · 변형 547 + GEN 문장 42 를 문서로 다시 엶 — partial · false 는 note 의 문서 문장대로 고쳐 받음.
- **기계 거름**: 변형 제안 311 중 73 을 스크립트가 솎음(정규화 중복 · 영문 일반어 · 한자) · 힌트 제안 338 중 hint-check 막힘 4(문구 고침) · 같은 정답 활성 대조(H12 · 4글자 조각) — 남은 겹침 6 은 연도 · 말투 수준.
- **결정**: DG-050(같은 정답 쌍은 한쪽만 · 제안 없는 힌트 45 처리) · DG-051(변형 받는 기준 — 넓은 말 · 다른 대상 · 용례 0건) · DG-052(판정자 메모 · 지식 기반 제안 · 사실 확인으로 뒤집힌 것).
- **검증**: 다시 돌려 할 일 0(전 part) · hint-check-active 힌트 3,801 막힘 0 · 대상 밖 questions(id 1~3 MAIN 시험 행 빼고) 값 같음(백업 복원 대조) · 대상 question_answers 기존 행 해시 같음 · 대상 행의 쓰지 않은 칸 해시 같음 · 풀 실측 전후 같음.
- **남은 것**: 난이도 2 fix 243(V015) — G015. C76.

## 2026-10-19 — 못 돌린 검사 전부 돌리기 · 그림 보고 고침 (R055, MAIN)

- **무엇을**: R054 봇 3 · 묶음 4 · R050/R051 18묶음 · 끝 점검(봇 54 · 묶음 33+4 · 게이트). 묶음 실행기 `--shot-dir`.
- **고친 결함**: 풍선 PC 넘침(그림 크기) · 긴 문제 모바일 맞춤이 PC↔모바일 전환 뒤 다시 안 재던 R050 회귀 · 검사 결함 둘(사진 canvas · 전적 그림 찍는 때) — D-245.
- **검증**: 봇 54/54 · typecheck · vitest 496 · smoke 12 · 묶음 37 중 통과 31 · 실패 2(A79 둘). 케이크 · 사진은 2026-10-20 재실행 통과(13/13 · 7/7).
- **남은 문제**: 360 정답 공개 아주 긴 문항 38~80px(13 A79 — 설계 판단 (가)+(다), GEN G017 이 질문 길이를 줄임). 케이크 오차 1건은 재실행에서 재현 안 됨.

---

## 2026-10-19 — 기존 활성 난이도 4·5 V015 fix 126 반영 · 15 §3-2 한 줄 · H2-21 · C2-18 (G013, GEN)

**무엇을 / 왜** — CV-39(설계 판단 "4·5 부터"): 상 풀의 기존 활성 505 를 V015 가 전수 판정한 fix 126 을 DB 활성 행에 반영했다(밤샘 사슬 2/4). 보고서 `ai-out/G013.txt`.

- [x] A 반영 — 백업 `backups/quizweb-20261019-003140.dump` → `scripts/g013-apply-v015a.mjs`(멱등 · before 대조 · 반영 뒤 모습으로 checkAnswerSet · blankCheck · checkHint) · `audit/g013-decisions.json` · `audit/g013-fixes.json`(rows 206 · notTaken 58) · 제안 속 새 사실 · 변형 121건을 하위 에이전트 1이 다시 엶(true 190 · partial 18 · false 1 · unverified 50)
- [x] B 15 §3-2 "한정어인가 변형인가"(CV-41) · criteria-sync(QFACT) · C73 ② H2-21(#5330) · C2-18(#5365) 힌트 새로 씀
- [x] C 실측 — 활성 6,046 → 6,044 · 상 952 → 950 · 상만 19 · 중+상 76 · 전체 120 그대로
- [x] D 문서

**검증** — 대상 밖 questions(id>3 · 대상 128 제외) · question_answers md5 · 대상 행의 쓰지 않은 칸(난이도 · score_version · display_answer · category) md5 반영 전후 같음 · hint-check-active 3,835 막힘 0 · 다시 돌리면 할 일 0.
**어떤 문제** — 확인 모드를 다시 돌리면 이미 넣은 변형 행이 기록에서 빠지던 것을 결정 파일에 반영 전 변형을 넣어 바로잡음.
**남은 것** — 난이도 3 · 2 fix(G014 · G015) · C75

---

## 2026-10-19 — V016 판정 반영 → g009b 475 적재 · 상만 13 → 19판 · 15 두 줄 (G012, GEN)

**무엇을 / 왜** — CV-44 (a)(설계 판단): g009b 485 의 V016 판정(ok 366 · fix 109 · drop 10)을 반영하고 적재해 상 풀을 늘렸다(밤샘 사슬 1/4). 보고서 `ai-out/G012.txt`.

- [x] A 반영 — `scripts/g012-apply-v016.mjs`(G011 스크립트 복제 · 멱등 · question.g012Before · originalTitleVariants 칸 추가) · `audit/g012-decisions.json` · `audit/g012-fixes.json`(rows 331 · notTaken 6) · 제안 속 새 사실 · 변형 106건을 하위 에이전트 1이 다시 엶(true 107 · partial 6 · false 0 · unverified 1) · 새 힌트 23(CV-43 — blind 3 이상인데 힌트 없음 20 · 제안 없는 fix 2 · CV-46 C2-19)
- [x] B 적재 — 백업 `backups/quizweb-20261019-000803.dump` → 게이트 475/475 → 475 적재(정답 표기 702 · 상 256) · 대상 밖 해시 같음 · hint-check-active 막힘 0
- [x] C 실측 — 50문제 상만 13 → 19 · 중+상 66 → 76 · 전체 111 → 120 · 묶음 하나 상만 모두 2판
- [x] D 15 §3-3 한 줄(CV-45) · §4-1 H9 예(CV-46) · criteria-sync · C2-19 고침 · K3-05 · K1-07 그대로
- [x] E 문서

**검증** — 게이트 475/475 · 적재 475 · 대상 밖 questions(id ≤ 5657) · question_answers md5 같음 · 힌트 100 기계 검사 막힘 0 · criteria-sync --check · 반영 스크립트 두 번 돌려 같음.
**어떤 문제** — 같은 작업 폴더의 MAIN 커밋(0727bda R055 A — 이미 끝난 단계)이 push 되지 않은 채 내 커밋 아래에 있어 함께 push 됐다(내용은 건드리지 않음).
**남은 것** — 기존 활성 fix(G013~) · C74

---

## 2026-10-18 — V014 판정 반영 → g009a 459 적재 · 상만 10 → 13판 · H9 한 줄 · CV-38 (G011, GEN)

**무엇을 / 왜** — CV-34 (a)(설계 판단): g009a 464 의 V014 판정(ok 351 · fix 109 · drop 4)을 반영하고 적재해 상 풀을 늘렸다(찬종: "퀄리티 있는 문제 수 늘리는게 우선이야"). 보고서 `ai-out/G011.txt`.

- [x] A 반영 — `scripts/g011-apply-v014.mjs`(멱등 · question.g011Before) · `audit/g011-decisions.json`(fix 113 을 다 읽은 GEN 판단) · `audit/g011-fixes.json`(rows 336 · notTaken 9) · 제안 속 새 사실 · 변형 106건을 하위 에이전트 1이 문서로 다시 엶(true 133 · partial 12 · false 0 · unverified 4) · 새 힌트 28(blind 로 3 이상 · 제안 없는 fix — GEN 이 문서로)
- [x] B 적재 — 백업 `backups/quizweb-20261018-210619.dump` → 게이트 459/459 → 459 적재(정답 표기 693 · 상 191 · score-v3-blind) · 대상 밖 해시 같음
- [x] C 실측 — 50문제 상만 10 → 13 · 중+상 57 → 66 · 전체 102 → 111 · korea 상 1 · media 상 1 → 2
- [x] D 15 §4-1 H9 한 줄(CV-37) · criteria-sync · CV-38 6건 문서로 닫음(#3980 비활성 · 나머지 5 그대로)
- [x] E 문서

**검증** — 게이트 459/459 · 적재 459 · questions(id ≤ 5198 · #3980 제외) · question_answers md5 적재 전 · 뒤 · #3980 뒤 같음 · hint-check-active 막힘 0 · criteria-sync --check · 반영 스크립트 두 번 돌려 같음.
**남은 것** — g009b(V016 판정 뒤) · 기존 활성 fix 955(G012) · C73

---

## 2026-10-18 — 미니게임 데이터 2차 533 (items-2.json · 적재 안 함) (G010, GEN)

**무엇을 / 왜** — 찬종의 1차 수량 안(얼마게요 200 · 사진 200 · 얼마나 150 · 어느 쪽 300 · 빅맥 계열 품목 5~8)을 2차로 채웠다. V012 의 반복 오류(라이선스 칸 · 손질 표시 · 영문 변형 · 연도 표기 · 매출류)를 처음부터 피하게 지시했다. 보고서 `ai-out/G010.txt`.

- [x] A 도구 — g008-check 가 `items*.json` 묶음 파일 전부 · id · 같은 대상 겹침을 합쳐 막음 · `--part` 가 정본과도 대조 · status/verify 규칙 넓힘(CV-28) → 1차 642 막힘 0 / g008-build `--round g010`
- [x] B 수집 — 하위 에이전트 9(price 2 · worldprice 1 · photo 2 · estimate 2 · which 2) + 맞혀 보기 1 · GEN 무작위 30항목 그림 직접 봄
- [x] C 빌드 — items-2.json 533 · products.json 새 품목 2(1차 품목 글자 그대로) · g008-check 1,175 막힘 0 · zip
- [x] D VERIFY 묶음 `audit/g010-verify-targets.json`(전수) · 문서

**검증** — g008-check 1차+2차 1,175 막힘 0 · 1차 items.json 5개 md5 빌드 전후 같음 · products.json 1차 품목 3 해시 같음(diff 는 더하기만) · 맞혀 보기 99/100 · GEN 그림 30항목 31장 문제 0.
**어떤 문제** — 재부팅 전 메모리 부족으로 찬종 요청에 따라 한 번 중단(price-2 저장 0 → 처음부터 다시) · A 커밋의 묶음 파일 정규식 역슬래시가 Git Bash 에서 빠져 items-2 를 못 읽던 것을 C 에서 바로잡음.
**남은 것** — 다음 V 재검증 → 적재(MAIN 또는 G 의 `minigame-load`) · C72

---

## 2026-10-18 — V011 반영 28행 · 15 한 줄씩 · 상 생성 3차 1,000(g009a 464 · g009b 485 — 적재 안 함) (G009, GEN)

**무엇을 / 왜** — V011 판정(CV-21~24)을 활성에 반영하고, 상 풀 회복(50문제 상만 10판)을 위해 상(4) 생성 3차를 두 묶음으로 만들었다(찬종: "퀄리티 있는 문제 수 늘리는게 우선이야"). 보고서 `ai-out/G009.txt`.

- [x] A V011 반영 — 백업 `backups/quizweb-20261017-113041.dump` → `scripts/g009-apply-v011.mjs` 28행(질문 4 · 해설 3 · 힌트 5 · 변형 +15/−1) → `audit/g009-fixes.json`
- [x] B 15 §3-3 SYNC(2회차 ↔ 1회차 힌트) · §4-1 H2 예(이 탑 ↔ 에펠탑) · deep-v5 · hint-v5 SYNC · criteria-sync --check
- [x] C g009a — 생성 500 → 게이트 464/464(격리 36) · 상 251(54%) · 커밋 · push / g009b — 생성 500 → 게이트 485/485(기계 탈락 7 · 격리 8) · 상 296(61%) · 커밋 · push (`scripts/g009-build.mjs`)
- [x] D 미추적 임시 도구 22개 → `tmp/gen-tools/`
- [x] E VERIFY 묶음 `audit/g009a-verify-targets.json` · `g009b-verify-targets.json` · `samples/g009-deep.json`(949) · `audit/g009-gen-fixes.json`(GEN 수정 7)

**검증** — A 대상 밖 questions(#1~3 제외) · question_answers md5 · 대상 행의 쓰지 않는 칸 md5 반영 전후 같음 · hint-check-active 막힘 0 · 활성 5,113 · 상 505 · 힌트 2,924 그대로. C `pipeline-load --gate-only` 464/464 · 485/485 · 같은 정답 누적 3 이상 0(활성 + a + b) · 낱말 뜻 꼴 a 1% · b 1%.
**어떤 문제** — 시스템 남는 메모리가 라운드 내내 0~1.5GB(1.5GB 기준 미달 · 20분 대기 여러 번) → 하위 에이전트를 한 번에 1개씩만 띄움 · 대기 명령이 메모리 부족으로 두 번 멈춰져 찬종 "이어서" 뒤 재개 · 429 한 번(같은 모델로 이어서).
**남은 것** — V013 blind 판정 → G010 적재 · C71

---

## 2026-10-18 — 전적 탭 · 업적(표시만 · 소급) · 풍선 불기 · 연타 10초 (R054, MAIN)

- **무엇을**: GET /api/me/stats + 프로필 "전적 · 업적" 창(두 탭 · 기존 표 읽기만 — D-242) · 0019 achievements · 판정 SQL 한 곳 · 정답 공개 · 미니게임 판 끝 · 뽑기에서 판정 · 토스트 + 채팅 한 줄 · 소급 110행/계정 24(lonysg 8 — D-243) · 풍선 불기 · 연타 10초(D-244).
- **검증**: vitest 496 · typecheck · 빌드 · 소급 재실행 새로 0.
- **남은 문제**: ★ 봇 mgballoon · mgtap · achievements · ui-check 4묶음 — 못 돌림(메모리 · 4시간 · 남는 34~700MB). 그림 docs/design/r054 아직 없음 → 다음 MAIN 첫 일. R053 마지막 재시도(R050/R051 18묶음)도 전부 못 돌림.

---

## 2026-10-17 — ui-check 경량 묶음 · 퀴즈류 그림 확인 · 미니게임 3차 넷 (R053, MAIN)

- **무엇을**: scripts/ui-check-bundles.mjs(묶음 33 · 1.5GB · 재시도) · 퀴즈류 다섯 화면을 처음 그림으로 확인하고 고침(정답 공개 칸 · 모바일 확인 버튼 · 입력칸) · 소수파 · 평균의 2/3 · 다른 하나 찾기 · 게이지 (D-240 · D-241).
- **검증**: 묶음 11 전부 통과 · 봇 42 통과 · 실패 0 · vitest 490 · smoke 12.
- **남은 문제**: R050·R051 ui-check 18묶음 · 봇 9 — 못 돌림(남는 메모리 0.5GB 대 · 4번 시도).

---

## 2026-10-17 — 퀴즈류 미니게임 다섯 · 적재 573 (R052, MAIN)

- **무엇을**: 얼마게요 · 빅맥지수 · 사진 이름 맞히기 · 얼마나 될까 · 어느 쪽? — 0018(항목 · 그림 bytea · 품목) · scripts/minigame-load.mjs(verified 만 · 멱등) · 3단계 선정 · 경험 · 건너뜀 · 더미 연습 · 화면 다섯 (D-239).
- **검증**: 적재 573(형식 거부 0) · 봇 mgquiz 53/53 · vitest 470 · typecheck · 빌드.
- **남은 문제**: ★ 화면 점검(ui-check) · 끝 점검 봇 전체 못 돌림 — 메모리(1.02~1.46GB · 40분). 다섯 게임 그림 없음 → 다음 라운드 첫 일.

---

## 2026-10-17 — 미니게임 2차: 번개손 · 타자 · 완벽한 원 · 각도 맞추기 · 균형 물건 손질 · Q-110 확정 (R051, MAIN)

- **무엇을**: 미니게임 넷(플러그인 defs · shared 순수 함수 reaction · typing(+문장 80) · circle · angle · 화면 넷) · 균형 스테이크 · 딸기 케이크(위에서 본 부채꼴) 손질 · Q-110 (가) 상수 (D-237 · D-238).
- **틀에 더한 것**: 판정 값 null(실격) · submitted(미완) · 표 소수 자리 decimalsFor(번개손 ms 정수 · 각도 최대 둘째). 0018 없음.
- **그림을 보고 고친 것**: 타자 0% 진행 글 거부 → 오류 알림 · React onBeforeInput 은 진짜 beforeinput 이 아님 · 골라 하기 팝업 여섯 개로 PC 720 밖 · 번개손 규칙 그림 찌그러짐 · 케이크 딸기가 다각형 밖.
- **검증**: 게임마다 바로 — 봇 18 · 16 · 13 · 11 · ui-check 14 · 15 · 7 · 6 · 균형 실험실 7. 끝 점검 봇 46/46 · typecheck · vitest 449 · smoke 12.
- **남은 문제**: ★ ui-check 끝 점검 단계 전부 **못 돌림 — 메모리**(R050 몫 포함 · 남는 메모리 1.5~3.0GB · 3GB 기준). 찬종: A61/A69(Fable 여부) · A64(소리) · 실기기 A66~A68.

## 2026-10-17 — V010 반영(상 892 → 505) · 기존 힌트 2 · 미니게임 데이터 1차 642 (G008, GEN)

**무엇을 / 왜** — 설계 판단 CV-18 (a)(V010 blind 값 그대로) · CV-19(상 = 4)를 시행하고, docs/18 형식으로 미니게임 다섯 개의 1차 데이터를 모았다(찬종: "gen은 데이터 수집 및 생성 담당"). 보고서 `ai-out/G008.txt`.

- [x] A V010 반영 — 백업 `backups/quizweb-20261017-021125.dump` → `scripts/g008-apply-v010.mjs` 608행(난이도 바뀜 412) · 대상 밖 해시 같음 · 풀 실측
- [x] B 기존 힌트 2 — `scripts/g008-apply-hints.mjs` #4268 · #641 (hint-v5)
- [x] C~D 미니게임 — 소재 배분 · 수집(하위 에이전트 9 + 사진 맞혀 보기 1) · `g008-img` · `g008-check` 642/642 · `g008-build`
- [x] E VERIFY 묶음 `audit/g008-verify-targets.json`(표본 표시)
- [x] F 백업 `backups/minigame-2026-10-17.zip` · README · .gitignore · 문서
- [x] G 끝 점검 — 활성 5,113 · 미니게임 적재 0 · criteria-sync --check

**검증** — A·B 대상 밖 questions md5 · question_answers md5 · 대상 행의 쓰지 않는 칸 md5 반영 전후 같음 · hint-check-active 막힘 0 · g008-check 642/642 막힘 0 · 사진 맞혀 보기 119/120(못 맞힌 1 은 바꿈) · GEN 이 그림 30 항목(33장)을 직접 봄
**남은 것** — V011 미니게임 재검증 → G009 적재(R052 표) · C70

---

## 2026-10-17 — V009 반영 · G005 483 적재 · 풀 실측 · score-v3 · deep-v5 (G007, GEN)

**무엇을 / 왜** — V009(G005 493 판정 · blind 재채점)와 설계 판단 CV-14~17 을 반영해 적재하고, V009 6절을 다음 생성 규칙으로 되돌려 줬다. 보고서 `ai-out/G007.txt`.

- [x] A 반영 — fix 184 · drop 10 · 힌트 제안 152 읽음(받지 않음 10 → GEN 이 새로 씀) · 제안 없는 3 새로 · 변형 27(코비 뺌) · 질문 12 · 해설 7 · 제안 사실 41 · CV-17 25 다시 열기
- [x] B 겹침 — 같은 정답 누적 3건 이상 0 · 적재분 ↔ 활성 쌍 겹침 5 읽음(실제 2 — 기존 활성 힌트 쪽이라 C69) · 힌트=힌트 같은 문장 0
- [x] C 적재 — 백업 `backups/quizweb-20261017-014210.dump` → `scripts/g007-apply-g005.mjs` → `pipeline-load --round g005` 483 · 기존 활성 행 해시 같음
- [x] D 풀 실측 — 상 17 · 중+상 58 · 전체 102 · 미디어 상 2 · 전체 15 · korea 상 1 · 묶음별
- [x] E 규칙 보강 — 15 §5-1 · §3-3 · score-v3 · deep-v5 · hint-v5 예시 · 13 CV-14~17 끝 · C69

**검증** — gate 483/483 · 적재 483 = g007-load 483 = 보고서 · 활성 5,113 · 상 892 · 힌트 2,921 · 같은 정답 3건 이상 0 · 기존 활성 행 md5 적재 전후 같음 · hint-check-active 막힘 0 · criteria-sync --check
**남은 것** — V010 결과(기존 활성 상 재채점) 반영 · 기존 힌트 2건(#4268 · #641 — C69) · 미니게임 데이터 G008

---

## 2026-10-15 — V008 반영 · 기존 활성 힌트 243행 · hint-v5 (G006, GEN)

**무엇을 / 왜** — V008(기존 활성 힌트 점검 — G002 나머지 · G004 GEN 문구 · H12 후보)의 fix 241행과 설계 판단 CV-11(fix) · CV-12(같은 문장만) · CV-13(MAIN)을 반영했다. 보고서 `ai-out/G006.txt`.

- [x] A 제안 읽기 — 241행 전부 읽음 · 받지 않음 6 · 제안 사실 41(미확인 7 · 약함 4 · 무작위 30) 다시 열어 틀림 2 · 고쳐 받음 4
- [x] B 제안 없는 2 — #671 안전지대 · #1029 하늬바람 새 사실(H8 비움 0)
- [x] C 쌍 — `scripts/g006-pair-check.mjs` 반영분이 낀 쌍 겹침 218 → 29(낱말 겹침 — 읽음) · 힌트=힌트 같은 문장 0 · 목록 밖 2(#3898 · #3990) 더 고침
- [x] D 반영 — 백업 `backups/quizweb-20261015-144003.dump` → `scripts/g006-apply-hints.mjs --apply` 243행 · 재실행 할 일 0
- [x] E hint-v5 · 15 §4-1 예시 · criteria-sync --check · 13 CV-11~13 끝 · C68 · 문서

**검증** — 반영 243 = g006-fixes.json 243 = 보고서 · 활성 4,630 · 힌트 2,447 · 힌트 밖 칸 해시 반영 전후 같음 · hint-check-active 막힘 0 · criteria-sync --check 통과
**남은 것** — V009 판정(C67) → G007 적재 · CV-13(MAIN R050)

---

## 2026-10-15 — 상 생성 2차 — 생성 직후 채점 · 3 이하 한 번 고침 (G005, GEN)

**무엇을 / 왜** — 찬종 "퀄리티 있는 문제 수 늘리는게 우선" · G004 실측 상만 14판 · G003 상 22%(V007). 설계 판단(G004 0절 제안)대로 쉬운 충분 단서를 질문에 두지 않고, 생성 직후 score-v2 로 채점해 3 이하는 한 번 고쳤다. 보고서 `ai-out/G005.txt`.

- [x] A 소재 — 묶음 7 · 작업 18 · 중분류 배분(활성 상이 적은 쪽부터) · 전역 대조(활성 4,630 사본 + 초안) · 쓰기 전 버림 187
- [x] B 생성 500 → 중앙 검사(기계 탈락 2) → 사실(생성 단계에서 문서 열기 · 질문 숫자 대조 · 지식 근거 0)
- [x] C 1차 채점 498(상 205) → 3 이하 292 고침 한 번(고침 227 · 그대로 65) → 다른 채점자 다시(고친 뒤 상 106) → 힌트 464(hint-v4)
- [x] D 게이트 — `generated/g005` → `pipeline-load --round g005 --gate-only` 493/493 · 격리 4(스포츠 알 가치 2) · 누적 3건 이상 0
- [x] E VERIFY 묶음 `audit/g005-verify-targets.json`(493) · `samples/g005-deep.json` · 들어가면 추정 · 문서

**검증** — gate 493/493 · 활성 4,630 그대로 · g005 source_ref 0(DB 쓰기 0) · verify-targets 493 = 정리본 493 = 보고서 · criteria-sync --check 통과 · hintcheck 465/465 막힘 0
**남은 것** — V009 판정(C67) → G006 적재 · korea 상 86(95 미달)

---

## 2026-10-14 — V007 반영 · G003 487 적재 · 기존 힌트 58 고침 · 기준서 결정 10줄 (G004, GEN)

**무엇을 / 왜** — 찬종 "판단 대기 목록에 있는거 전부 너 권장대로 해" · 설계 판단 4 를 기준서에 적고, V007 판정으로 G003 을 고쳐 적재했다. 보고서 `ai-out/G004.txt`.

- [x] A 규칙 → 프롬프트 — 15 결정 10줄 · hint-v4 · deep-v4 · media-v3 · score-v2 · 옛 넷 얼림 · 07 DG-013~023 · 08 Q-108/Q-109 닫음 · 13 CV 끝 — b99588a
- [x] B G003 반영 → 적재 — 백업 `backups/quizweb-20261014-234430.dump` · fix 80 · drop 3 · 변형 한국 표기 확인 · gate 487/487 · **활성 4,143 → 4,630** · DB↔파일 0
- [x] C 기존 활성 힌트 58 — 표본 7 · 쌍 26 · 꼴 21 · #2188 · 힌트↔힌트 3 · 재실행 할 일 0
- [x] D 풀 실측 · 문서 · `ai-out/G004.txt`

**검증** — gate 487/487 · 적재 487 = 정리본 487 · 3~5 힌트 빈 칸 0 · 누적 3건 이상 새로 0 · hint-check-active 2,447 막힘 0 · criteria-sync --check · g004-apply-hints 재실행 할 일 0 · 풀 실측(상 14 · 중+상 48 · 전체 92판)
**남은 것** — G005 생성(상 비율 — 쉬운 충분 단서 금지를 기본으로) · C66(서로의 정답을 단서로 쓰는 쌍 — MAIN 출제 과제 후보)

---

## 2026-10-14 — 상(4~5) 생성 1차 490 (적재 안 함 · V007 대기) (G003, GEN)

**무엇을 / 왜** — 찬종 "퀄리티 있는 문제 수 늘리는게 우선" · 풀 소진 측정에서 상(4~5)이 가장 먼저 바닥난다(50문제 상만 12판). 약한 묶음(korea 26 · sports 39)부터 전 분야 400 목표로 만들었다. MAIN R048·R049 와 동시 라운드. 보고서 `ai-out/G003.txt`.

- [x] A 소재 — 중분류별 배분(15 작업 묶음) · 전역 대조 도구(활성 2건 이상·이번 초안과 같은 답 ban) · 쓰기 전 버린 소재 51 — 12ba172
- [x] B 생성 500(1차 440 + 보충 60, 상한 500) · 중앙 기계 검사 탈락 0 · 사실 1,723 웹 확인 · 지식 근거 0
- [x] C 채점(score-v1 · 생성자와 다른 에이전트 · 분야 섞음) — 상 163/500 · 보충 1회(묶음마다 60% 미만) · 힌트 405(hint-v3 + hint-input · 막힘 0 · 웹 근거 405)
- [x] D 게이트 — `pipeline-load --round g003 --gate-only` 490/490 (격리 10 — 스포츠 알 가치 2) — 579d7c1
- [x] E VERIFY 묶음 `audit/g003-verify-targets.json` 490 · 정리본 `samples/g003-deep.json` · 풀 추정 · 문서

**검증** — 게이트 490/490 · 활성 4,143 그대로(g003 source_ref 0 — DB 쓰기 0) · 같은 정답 누적 3건 이상 0 · 결과 파일 490 = 보고서 490
**남은 것** — V007 판정 · 상 비율 미달(31%)의 원인 판단(C65) · G004 적재

---

## 2026-10-17 — 미니게임 1차(틀 · 케이크 기다리기 · 균형의 수호자 · 골라 하기) · 복사 막기 · PC/모바일 판정 · 태블릿/폴드 · 출제 규칙 · 소리 샘플 (R050, MAIN) — ★ 진행 기록

- [x] **A 복사 막기 + PC/모바일 판정** — `client/src/noCopy.ts`(질문 · 힌트 `.no-copy` — CSS user-select/touch-callout none + copy·cut·contextmenu·dragstart·selectstart 막기 + 전체 선택 복사 때 그 부분만 뺌) · `client/src/uiMode.ts`(PC = hover:hover+pointer:fine AND 폭 ≥1000 · html.ui-pc/ui-mobile · 바뀌면 다시) · styles.css 의 폭 media 29블록을 `:where(.ui-mobile|.ui-pc)` 로(우선순위 그대로) · `client.device` → 참여자 칸 🖥/📱 · 모바일 명단 · ui-check:copy 15/15(고치기 전 빌드 5/15 — 10 FAIL 확인)
- [x] **B 태블릿 · 폴드** — ui-check:devices 9/9(폴드 접힘 344×882 · 펼침 673×841 · iPad mini/Air/Pro · 갤럭시 탭 — 세로·가로 12 크기 × 방 목록 · 로비 · 게임(힌트) · 정답 공개 · 결과 · 샵 · 프로필 · ☰ — 터치 흉내) · 전부 모바일 UI · 가로 넘침 0 · 잘림 0 · 그림 74장(docs/design/r050/20-dev-*) 직접 봄 — **깨진 곳 없음**(고친 것 없음). 초성 글자가 위로 떠 보이는 것은 R040 PC 그림과 같다(글꼴 — 기기 문제 아님)
- [x] **C 출제 규칙(서로의 정답 흘림 · C66)** — select.ts `answerLeaked` · 단계마다 깨끗한 후보 먼저(단계 순서 · 조기 종료 그대로) · game.shownNorm(질문 · 일반 힌트 · 해설 정규화) · 단위 7 · 봇 leak 6/6(기계 대조 시드 8×200: 규칙 끔 흘림 24 · 켬 0 · V008 쌍 같은 판 0 · 200문제 다 냄 / 실제 판 풀 3문제 × 4판 — A 다음은 늘 F)
- [x] **D 미니게임 틀** — 0017(백업 뒤 · minigame_runs/players/rounds/results/rewards(UNIQUE run·계정)/item_experiences · game_players.device) · 상태 MINIGAME · shared minigame.ts(등장 자리 · 판 순위 · 최종 · 보상 · 소수 자리) · server/minigame(engine · defs 플러그인 · hooks) · 설정 체크박스(다시 하기 이어받음) · 포인트 = 맞힌 + 보상 − 쓴 것(points.ts 한 곳) · 연출 · 소리(징글 · BGM 모드) · 로비 골라 하기(연습) · 봇 minigame 62/62
- [x] **E 케이크 기다리기 · 균형의 수호자** — 케이크(기기 시간 · 리듬 · 가림 · 미리 계산 거부) · 균형(shared 다각형 · 서버 넓이 · 그림 SVG · 방향키 가속 · 끌기) · 단위 32(넓이 해석값 · 소수 자리) · ui-check:minigame 17/17(+F 2) · 그림 r050 30~43
- [x] **F 소리 샘플 · 들어 보기 페이지** — /lab/sound(지금 · 만든 후보 · CC0 Kenney 21 · assets/sounds/LICENSES.md) · 그림 50
- [~] **G 문서 · 끝 점검 · 보고서** — 문서 01 · 02 · 03 · 04 · 05 · 07 D-232~236 · 08 Q-110 · 10 · 13 A60~65 · 17 · DB-ADMIN · README · 보고서 ai-out/R050.txt · 끝 점검: 봇 42/42 · typecheck · vitest 406 · smoke 12 ✓ · ★ ui-check 단계들은 Claude Code 메모리 회수로 멈춰 **못 돌림**(본편 363 OK · FAIL 0 까지) — 다시 돌릴 것

---

## 2026-10-14 — 포인트샵 · 뽑기(갓챠) · 특별 이모티콘 보내기·표시 (R049, MAIN) — ★ 진행 기록

- [x] **A 서버** — `GET /api/shop`(잔액 · 테마별 가격·total·owned) · `POST /api/shop/draw`(한 트랜잭션 · 계정 행 FOR UPDATE · 미보유 중 무작위 · 부족 409 insufficient · 완성 409 complete · 없는 테마 404 · 401) · `/api/emoji` 메타 전원 + `ownedSpecial` + `themes` · 특별 도배 따로(10초 3회 · 10초 잠금 · `chat.throttled{kind:'special'}`) · 채팅 항목 `special`(스냅샷 포함) · `SHOP_PRICE_OVERRIDE`(검사용) · 봇 shop 28/28(자기 서버 3005 · 값 10 · bot_01 27번 중복 0 · 28번째 409 · bot_06 동시 2 → 200+409 · 잔액 19→9)
- [x] **B 샵 화면** — ShopPanel(상단 바 🎁 · ☰ · 방 목록 · 게임 중에도) · 내 포인트 · 테마 카드(27칸 격자) · [뽑기 — 20P] / "N점 모자라요" / "완성!" · 갓챠(캡슐 CSS · 누르면 건너뜀 · 코인 소리) · 결과 카드 · [한 번 더](포커스) · [닫기] → 목록 · 방향키 · Esc → 채팅 포커스 · 그림 100~109(0/27 · 2/27 · 7/27 · 27/27 · 밤 · 1920 · 390) — cde21a8
- [x] **C 고르기 창 ✨ 특별 탭 · 10칸** — 가진 것 있을 때만 탭 · 테마 머리글 "치이카와 4/27" · 칸 바꾸기로 1번 칸에 → prefs 저장 확인 · 그림 110 · 111
- [x] **D 표시** — `.special-layer`(chat-foot 위 · 96px · 3초 · 최대 3 · 닉네임) + 로그 32px · `specialDisplayMode()` 분기(localStorage 로 대안 inline 96px) · throttle kind special 안내 · 그림 120~126(float · 3개 · 잠김 · 3초 뒤 · 밤 · 390 · 390 키보드) · 130~132(대안 같은 장면) · ui-check:shop 32/32(첫 돌림 29/32 — 전부 검사 스크립트 쪽: 애니메이션 중 크기 재기 · 칸 바꾸기 모드 안 끔 · 0.2px 반올림 → 고쳐 다시)
- [x] **E 문서 · 끝 점검 · 보고서** — 01 · 03 · 04 · 05 · 07 D-231 · 10(30절) · 13 A57~A59 · DB-ADMIN · README R 표 · **끝 점검**: 봇 전체 39/40 → shop 은 검사 전제(bot_06 잔액 19→20 · 앞 시나리오에서 맞힘) 고쳐 다시 28/28 · verify 단계별 전부(vitest 367 · ui-check 447 · … · shop 32) · 메모리 대기 1번(1.45GB → 3.3GB) · 못 돌린 단계 0 · 보고서 ai-out/R049.txt

---

## 2026-10-14 — 도배 방지 개정 · 단축키 꾹 누름 · 포인트 · 특별 이모티콘 기반 (R048, MAIN) — ★ 진행 기록

- [x] **A 도배 방지** — RULES 5초 5회 · 5초 잠금(채팅 · 이모티콘 같은 값 · 특별 10초 3회 값만) · `checkRate` 창+잠금(answer.ts) · emoji.send 도 같은 함수 + `chat.throttled{kind}` · 화면: 남은 초 카운트다운 · 입력창 경고 테두리 · 잠긴 채 보내면 떨림(글은 남음) · 단위 테스트 5 · 봇 spam 17/17 · ui-check:spam(PC 파스텔·밤 · 모바일 390 — 잠긴 순간 · 3초 뒤)
- [x] **B 꾹 누름** — shortcuts.ts: e.repeat 무시 + keyup 게이트(blur 에 비움). 검사(CDP autoRepeat 5번 → 1번 · keyup 뒤 1번 더)를 **고치기 전 빌드로 먼저 돌려 3건 FAIL 확인** → 고친 뒤 통과
- [x] **C 포인트** — 0016 point_spends · `GET /api/me/points` · 프로필 창 "포인트 N"(게임 중에도) · 봇 points 7/7(API = SQL · 한 문제 맞히면 +1) · 찬종(lonysg — 추정) 133
- [x] **D 특별 이모티콘 기반** — assets/emoji/chiikawa 27 복사 + README + .gitignore · 0016 emoji_themes · theme_id · source_name · account_emojis · scripts/emoji-import.mjs(sharp — 움직이는 GIF 입·출력 확인 · ≤256px ≤1MB · 멱등) · 27 적재(최대 1,029,718B) · /api/emoji 미보유 숨김 · emoji.send 차단 · /api/emoji/1858/image 28프레임 확인
- [x] **검수로 고친 것** — 이모티콘 창이 열린 채 잠기면 창이 안내를 덮음 → 안내를 창 위로
- [x] **끝 점검** — 봇 39/39(flood · emoji 옛 규칙 기대값 → 고쳐 다시) · verify 단계별 전부 통과(vitest 367 · ui-check 447 · spam 19 …) · 메모리 대기 0 · 보고서 ai-out/R048.txt

---

## 2026-10-14 — V006 반영 · 중 힌트 484 고침 · 6절 되먹임 · Q-109 (G002, GEN)

**무엇을 / 왜** — 찬종 "퀄리티 있는 문제 수 늘리는 게 우선" — 생성(G003) 전에 지금 게임에 나가는 중(3) 힌트의 품질을 바로잡는다. V006 fix 484 를 받되, 제안 속 새 사실은 웹으로 다시 확인했다(16 5-2). 보고서 `ai-out/G002.txt`.

- [x] A 웹 확인 484 (지식 근거 402 + 표시 없음 16 + web 66 전부) — 확인됨 243 · 다시 씀 241 · 보류 0 · 받지 않음 0 → `data/pipeline/audit/g002-hint-decisions.json` — 8660751
- [x] B 같은 정답 60쌍 — fix 쪽 92 대조 · 겹침으로 다시 씀 29 · ok 쪽 29 그대로(Q-109)
- [x] C 반영 — 백업 `backups/quizweb-20261014-095404.dump` → `scripts/g002-apply-v006.mjs --apply` 489행(힌트 486 · 질문 2 · 해설 1) · 기록 `g002-fixes.json` · 재실행 할 일 0 — 6808114
- [x] D 되먹임 — 15 §4-1 H2·H3·H9 예시 · hint-v3 입력 + SYNC:QFACT · hint-check single/letter-talk 경고 · `scripts/hint-input.mjs` · 08 Q-109 — 2187bdd
- [x] E 표본 30 기록 · 문서 05 · 07(DG-006~009) · 08 · 13 · 15 · README · `ai-out/G002.txt`

**검증** — DB↔파일 대조 차이 0 · 버전 차이 0 · 활성 4,143 · 3~5 힌트 빈 칸 0 · `hint-check-active` 2,043 막힘 0 · criteria-sync --check · hint-check 17/17 · question-checks 13/13 · g002-apply 재실행 할 일 0
**남은 것** — 바꾼 힌트의 세기 재판정(V007 표본) · Q-109 · Q-108 · CV-05 · CV-06 · C63

---

## 2026-10-13 — V005 반영 · 미디어 200 적재 · 번호 전환(DG · G) · V005 되먹임 (G001, GEN)

**무엇을 / 왜** — 찬종 "이제 퀄리티 있는 문제 수 늘리는 게 우선". V005 판정(ok 162 · fix 36 · unsure 2)을 반영해 미디어 200 을 게임에 넣었다. 보고서 `ai-out/G001.txt`.

- [x] A 번호 정리 — R047 결정 D-174·D-175 → DG-001·DG-002 · README GEN 표 · 15 §0 머리글 현재화 — 700d9b6
- [x] B V005 반영 → `data/pipeline/samples/g001-media.json` · 기록 `data/pipeline/audit/g001-fixes.json` (60행) · 게이트 200/200 — b128006
- [x] C 적재 — 백업 `backups/quizweb-20261013-153910.dump` → `pipeline-load --round g001` 200건 · **활성 3,943 → 4,143** · 다시 돌려도 0건
- [x] C 보정 — #4196 질문 줄바꿈 → 공백 (V005 제안 문구 · 백업 `quizweb-20261013-154211`) · DB 200 = 파일 200 — fb55e4e
- [x] D 규칙·검사 되먹임 — 15 H9 · MD9 · B2 · MD8 · 3-2 · H3 · H4 예시 · criteria-sync · `answerFragments` 경고 · Q-108 (DG-004 · DG-005) — e2c899d
- [x] E 문서 · 보고 — 05 · 07(DG-003~005) · 13(C60 가 끝 · CV-02/03 끝 · C61 · C62) · README · `ai-out/G001.txt`

**검증** — 게이트 200/200 · 적재 뒤 활성 4,143 · 3~5 힌트 빈 칸 0 · 해외축구 25 = sports · 같은 정답 3건 이상 신규 0 · 다시 적재 0건 · DB↔파일 대조 0 · criteria-sync --check · question-checks 13/13

**겪은 문제** — V005 제안 문구 안의 줄바꿈이 적재 뒤에야 보였다(new-05) → 스크립트가 제안 문구에도 줄바꿈 정리를 하게 고치고 1행 보정

---

## 2026-10-13 — 생성 규칙 개정(읽기 좋은 문제 · 작품의 무게) · 미디어 200 정리 (R047, GEN)

**무엇을 / 왜** — 건우가 R037 표본 30건을 표시했다(좋음 23 · 너무 쉬움 5 · 너무 마니악함 2). "보아 앨범명까지 알아야 하나" · "축약돼서 친구들이 '무슨 말이야?'". DB 는 쓰지 않았다.

- A 기준서 3-1 · 5-2 · 7-1(MD10 · MD11) · media-v2 · media-v1 얼림 (DG-001)
- B 200 정리 — 뺌 10 · 단서 교체 44 · 읽기 81 · 새로 10 · 다시 채점 54 · 힌트 28 (DG-002)
- C VERIFY 묶음 다시 — `data/pipeline/audit/r047-verify-targets.json`

**검증** — criteria-sync --check · 200: 노출 0 · 빈칸 0 · 같은 라운드 0 · 게이트 200/200 · 힌트 hint-check 막힘 0

**겪은 문제** — media-v1 이 criteria-sync 로 같이 바뀌어 R037 기록이 흔들렸다 → 되돌리고 SYNC 표시를 빼 얼렸다

---

## 2026-10-06 — 미디어 깊이 기준·게이트 · 해외 드라마 소분류 · 미디어 200 (R037, GEN)

**무엇을 / 왜** — 건우가 R036 샘플을 보고 "좀 더 딥해도 된다" — 팬 세부 70%, 미디어만 알 가치 2 허용, 축구는 스포츠 그대로, 해외 드라마 소분류.

- A 기준서 5-2 · 7-1(MD1~MD9) · media-v1 · pipeline-load 미디어 예외 · 소분류 0011 (D-172) — 커밋 18aec5c
- B 미디어 200 — 장르별 생성 · 전역 대조 · 웹 확인 · score-v1 · 게이트 · 힌트 115 (D-173) · 표본 30 `docs/media-deep-review.md` · VERIFY 묶음 `data/pipeline/audit/r037-verify-targets.json`

**검증**
- 소분류 추가 전 백업 `backups/quizweb-20261005-210221.dump` · migrate 0011 OK · 뷰로 media 확인 · pipeline 테스트 113 통과 · criteria-sync --check
- 200: 노출 0 · 빈칸 0 · 같은 라운드 같은 소재 0(교체 뒤) · 게이트 200/200 · 힌트 115 hint-check 막힘 0

**겪은 문제**
- 생성 에이전트 2개가 세션 한도로, 힌트 에이전트 4개가 네트워크(API 이름 해석 실패)로 멈췄다 — 결과 파일이 없는 것만 다시 띄웠다
- 같은 지식이 장르를 넘어 겹쳤다 — 강철의 연금술사(애니·만화) · 재민이(예능·가요). 후자는 정답 글자가 달라(재민이/재민) 같은 라운드 검사가 놓쳤다 → 변형까지 대조해 찾았다
- 축구 5건이 알 가치 2 로 게이트에서 떨어졌다 — 축구는 미디어 예외가 없다. 이야깃거리 수준으로 바꿨다
- 팬 세부 힌트 19건이 떠먹여 주기·정답 글자였다 — MD9 가 맞았다

**남은 것** — 건우 표본 검토 · VERIFY (미디어 200 + 중 힌트 1,328)

---

## 2026-10-05 — 중 문항 일반 힌트 1,328 · 미디어·콘텐츠 샘플 60 (R036, GEN)

**무엇을 / 왜** — 건우: "힌트가 최대한 많은 게 좋다(상 → 중, 하는 보류)" · "영화·애니·게임 등 미디어 문제도 많으면 좋겠다 — 깊이는 샘플을 보고". 서버·클라이언트 코드는 건드리지 않았다.

- 기준: 4-1 H0 3~5 · H11 보이는 시간(혼자 15초) · `pipeline-load` 힌트 게이트 3 (D-169)
- A 중 1,328 — hint-v3 12묶음 · 묶음마다 hint-check · `scripts/r036-apply-hints.mjs` → 1,328/1,328 (D-170) · VERIFY 목록 `data/pipeline/audit/r036-verify-targets.json`
- B 미디어 샘플 60 — 전역 대조 7 → 교체 6 · 고침 1 · 사실 웹 확인 · score-v1 · 힌트 25 · `docs/media-samples-review.md` (D-171) · 적재 안 함

**검증**
- 적재 전 백업 `backups/quizweb-20261005-160415.dump`
- apply 다시 돌리면 할 일 0 · 활성 3~5 힌트 빈 칸 0 · hint-check 14/14 · criteria-sync --check · db-rule-audit 노출 1(비활성)·의심 5 그대로

**겪은 문제**
- 떠먹여 주기를 기계로 재 보려고 질문 없이 힌트만 LLM 에게 보여 줬다 → 중 95% 맞힘. 이미 받아들인 상 힌트로 기준선을 재니 90% — LLM 맹검으로는 가를 수 없다는 것을 확인하고 일괄 재작성은 하지 않았다 (VERIFY 참고 자료로만)
- 미디어 소재 7건이 기존 DB 와 같은 정답·같은 지식이었다 (겨울왕국 · 스타크래프트 · 테트리스 …) — 전역 대조가 없었으면 그대로 냈을 것
- 미디어 힌트 25 중 12 가 "팬이면 힌트만으로 바로" 지적 → 고침. 미디어 팬 세부는 힌트가 쉽게 세진다

**남은 것** — 건우 검토(Q-105~107) · VERIFY C57

---

## 2026-10-11 — 나가기 · 끊김 규칙 재정비 (자의 즉시 · 타의 60초) · 방 옮기기 · 채팅 기록 · 메인 화면 프로필 (R046) — ★ 진행 기록

- [x] **A 서버 규칙** — 원인 3: 게임 중 나가기 = 끊김과 같게(슬롯 유지 · 방 소속 남음) / DB "열린 방 하나" 가 만든 사람 기준(나가도 그 방이 살아 있으면 못 만듦) / 게임 중 나가기는 채팅에 안 남음.
      ejectPlayer 한 경로(나가기 · 옮기기 · 강퇴 · 차단 · 끊김 60초) · tick 끊긴 시간(전원 끊김 · 일시정지 동안 멈춤) · 같은 게임 점수 되살림 ·
      0015(백업 뒤 — 지금 방장 기준 유일 · 방장 넘길 때 DB 도) · 봇 leave 37/37(60초→4초 · 30초→1.5초 · 따로 띄운 서버)
- [x] **B 옮기기** — 방 안 친구 창에도 [들어가기](다른 방에 있는 친구) · [초대] 같이 / **C 채팅** — 한 말투 · 나간 줄 다음에 방장 줄 /
      **D 메인 프로필** — ProfilePanel 로 꺼내 방 목록 화면에도 · 친구 목록에 바로(onProfileChanged) / **E 밤 첫 글자** — 짙은 남색
- [x] **경우의 수** — 봇 leavematrix 60칸 · ui-check:leave 28(진짜 클릭 · verify 포함)
- [x] **끝 점검** — 봇 37 끝까지(countdown 옛 기대값 → 고쳐 43/43) · verify 는 메모리 부족으로 시작 직후 멈춤 → 단계별 끝까지 통과(ui-check 447 · 소리 5 · social 118 · profile 24 · emoji 16 · leave 28 · vitest 362 · smoke 12) · 보고서 R046

---

## 2026-10-11 — 이모티콘 겹침 · 마지막 퇴장 · 밤 로고 · 닉네임/사진 버그 (R045) — ★ 진행 기록

- [x] **D 닉네임 · 사진** — 진짜 클릭으로 재현: 바꾼 뒤 같은 접속으로 방을 다시 만들면 옛 닉네임(소켓 세션) → patchAccountSession · ui-check --profile · 봇 profile
- [x] **A 이모티콘** — 원인: 경험률 줄이 눌려 칸 바탕이 덮음(겹침 검사로는 안 보임) → 글자 줄 안 눌림 · 이모티콘은 남는 높이만 · ui-check --emoji(10명 · 7크기 · 테마 둘 · 순간)
- [x] **B 마지막 퇴장** — 서버와 같은 기준 · 문구 · 코드 칸 비움 / **C 밤 로고** — 어두운 칸 + 형광 테두리 · 빛나는 Q
- [x] **검수** — 친구 없음 안내 낱말 중간 꺾임(모바일) → keep-all
- [x] **끝 점검** — 봇 35/35 · verify 는 메모리 부족으로 시작 직후 멈춤 → 단계별로 끝까지(ui-check 447 · 소리 5 · social 118 · profile 24 · emoji 16 · vitest 362 · smoke 12) · 보고서 R045

---

## 2026-10-11 — 전체 테스트 · 친구 정리(알림 끄기 · 초대 토스트) · 팝업 규칙 · 원색 삭제 · 정렬 (R044) — ★ 진행 기록

- [x] **0 시작 점검** — 봇 34종 전부 통과 · verify 통과(vitest 362 · smoke 12 · ui-check 546 · 소리 5 · social 92) — R043 커밋 그대로(작업을 stash 해 두고)
- [x] **A 친구** — A-1 실측(화면 13ms · 소켓 8ms · DB 1~3ms · 70초 쉰 뒤 21ms — 로컬 재현 안 됨) · 로딩이 안 풀리던 길(서버 error · 무응답) 막음 · 진단 로그 /
      A-2 원인: 방 안 삭제 확인이 친구 창을 닫으며 함께 사라짐 → 안쪽 단계로 · 나머지 버튼 진짜 클릭 확인 / A-3 🔔 주석 / A-4 친구 숫자 · ☰ 점 · 위 알림 없음 /
      A-5 초대 토스트(수락 · 거절 · ✕ · 게임 중 안 뜸 · 모바일 방 안은 상단 바 아래) · 친구 줄 "나를 초대했어요" / A-6 안내 줄 자리 고정 · 가운데
- [x] **B 팝업 규칙** — useDismiss 한 곳 · 확인 팝업 [취소] → ✕ · 정보 창 뒤 안 어둡게(👥 · ☰ · 사진 편집) · 이모티콘 창 ✕ · 확인 제목 꺾임(✕ 자리) 고침 · 필수 화면 2종
- [x] **C 다듬기** — 원색 삭제 · 밤 테두리·둥글기 = 파스텔 · 이모티콘 scale 1.15 삭제 · 위 기준으로 튀기 · 문제 수 간격 3px · 안내 글 줄임 · PC 폭 맞춤
- [x] **함께 찾은 결함** — 알림 한 줄이 시계 맞추기 때 다시 그려지면 자동 만료가 다시 시작(옛 결함 · 실행마다 다름) → 닫기 함수 고정
- [x] **끝 점검** — 봇 34/34 + verify(vitest 362 · smoke 12 · ui-check 447 · 소리 5 · social 118) 한 번에 통과 · 보고서 R044

---

## 2026-10-10 — 방 코드 · 안내문 · 로딩 · 비밀번호 초기화 · 확인 팝업 · 단축키 · 친구 · 알림 · 초대 (R043) — ★ 진행 기록 (A → B → C → D)

- [x] **A 작은 것들** — 0014(must_change_password · friendships · notifications, 백업 뒤) · 방 목록 내 사진 · BusyButton(만들기·입장·로그인·가입·닉네임·사진) ·
      방에 들어가는 중 화면 · 로그인 안내 가운데·재설정 문구 삭제 · reset-password <아이디> → 0000 + 표시 · 새 비밀번호 화면(0000 금지) · 서버 차단 ·
      경험률 "전체 … 중 … 풀어봄" / "이번 설정으로 낼 수 있는 문제" · 나가기 로비에서도 확인 · 로그아웃·사진 지우기 확인 · 나온 방 코드 미리 채움 ·
      방 코드 6자리(메모리) · 초대 팝업(코드 크게 + 복사) · 모든 팝업 같은 ✕ · 단축키 넘기기·이모티콘만(나머지 주석) · 일시정지 종료 버튼 · 확인 버튼 색(빨강·주황·보라) ·
      만들기 연타 무시 · 봇 roomcode · pwreset · vitest 방 코드
- [x] **B 안내문** — InfoText 한 곳 · 웹 8줄(넘기기 Alt+S · 이모티콘 Alt+1~0 · 방 코드 · 친구·알림) / 모바일 7줄(👥 · ☰) · "~해요" 한 말투
- [x] **C 친구 · 알림 · 초대** — db/friends.ts · social/friends.ts(1초마다 바뀐 상태만 friends.presence) · useSocial · FriendList(참여자 창 줄 모양 · 쪽 넘기기 · 삭제 확인) ·
      방 목록 화면 PC 두 칸(왼쪽 만들기·코드 / 오른쪽 친구) · 🔔(숫자 · 열면 모두 읽음 · 새것 테두리) · 방 안 [친구] [🔔] · 모바일 ☰ 빨간 점 + 친구·알림 ·
      자리 누르기 → 친구 신청(누구나) + 방장 동작 · 초대(친구·접속 중·내 방에 없음·같은 사람 20초) · 방 안에서 다른 방 = 확인 후 옮기기 ·
      게임 중이 아닐 때만 알림 한 줄 · 봇 friends 27/27 · ui-check --social 스크린샷(30~49) · 검수로 고친 것 4(아이디 칸 쪼그라듦 · 같은 색 사진 · QHD 창 폭 · 로그아웃 폭)
- [x] **D 검수 · 마무리** — ui-check:social(92 · verify 포함) · ✕ 자리 통일(창마다 2~3px 차이) · 새비번 화면 로그아웃 폭 · ui-check 옛 기대값 갱신(친구 신청 · 방 코드 문구 · .avail-line ·
      소리 깨우기 CDP 진짜 클릭) · verify 통과 · 문서 01·03·04·05·07(D-205~213)·10·13·PLAY-GUIDE·DB-ADMIN · 보고서 R043 ·
      ★ 전체 봇은 메모리 부족으로 9종에서 멈춤(전부 통과 · 새 3종은 따로 통과)

---

## 2026-10-10 — 아이콘 통일 · 모바일 ☰ · 방장 이전·넘기기 · 소리 전수 점검 · QHD 줄바꿈 · 긴 해설 (R042) — ★ 진행 기록

- [x] **1단계 A·B·E·F·H** — Lucide 선 아이콘(Icon.tsx · lucide-react, 빌드에 포함) · 상단 바 버튼 같은 높이·간격 · 모바일 [제목][👥][☰] (MobileMenu) ·
      QHD "문제 수" 꺾임(라벨 칸 52px 고정 × rem 글자) → em 폭 + D-022 목록에 라벨 추가 · 모바일 로비 라벨 위/고르기 아래 · "혼자선 투표 불가" 정렬 · ⓘ 출처 삭제
- [x] **C 방장 이전 · 넘기기** — rooms/host.ts transferHost 한 곳 · 나가기 즉시(joinOrder 최소 접속자) · 끊김 30초 그대로 · host.transfer · 강퇴/차단 팝업에 "방장 넘기기" · 봇 hostmove
- [x] **D 소리 전수 점검** — sound.ts 진단 기록(__qwSoundLog) · ui-check --sound(verify 포함): 15종 호출·재생 · 키보드 내림이 막지 않음(확인) · ★ "시작!" 소리가 한 번도 안 나던 결함 고침 · 헤드리스는 자동재생 정책을 재현 못 함(실측)
- [x] **G 긴 해설** — ExplainText(최대 4줄 · 글자 맞춤 75% · 그 너머 …) · ui-check [10] 겹침 0
- [x] **마무리** — ui-check 554(라벨 꺾임 게이트 · 자기 점검) · 소리 5/5(verify 포함) · 봇 hostmove · 문서 01·04·05·07(D-200~204)·10·13·PLAY-GUIDE · 보고서

---

## 2026-10-09 — 화면 크기별 글자 · 닉네임 10칸 · 팝업 · 강퇴/차단 · 모바일 참여자 창 · ⓘ · 키보드 · 소리 (R041) — ★ 진행 기록

- [x] **A 화면 크기별 글자 · 닉네임 10칸** — html 글자 clamp(15px, 8px+min(0.625vw,1.111vh), 24px) (PC 배치만) · 지문 px 도 비례 ·
      shared 한도 8→10 · 칸 수 표시 없앰(넘으면 빨강·떨림·안내) · 내 칸(정답자·1등)에서 닉네임 줄이 칸보다 넓어지던 것 고침 ·
      검수 크기에 1536×864 · 1536×730 · 2560×1440. 옛 긴 닉네임 0개
- [x] **B 팝업 통일** — popup.ts(한 번에 하나 — 새 것이 열리면 먼저 것 닫힘) · ConfirmModal(나가기·강제 종료·방장 넘기기) · 메뉴 창·이모티콘·단축키·사진 편집기도 같은 규칙
- [x] **C 강퇴·차단 · 모바일 참여자 창** — host.kick {accountId, ban} (kickDisconnected 합침) · bannedAccountIds · room.kicked · BANNED · PC 칸 누르기 · 👥 PeoplePanel · KickFlow(고르기 → 최종 확인)
- [x] **D ⓘ** 6줄 + ✕ · **E** ⚙ 설정 글자 · +1 닉네임 옆 · 단축키 "지금은 쓸 수 없음" 없앰(방장 전용은 방장에게만) · **F** 새 문제에도 키보드 내림
- [x] **G 소리** — 조작마다 깨우기(pointerup·touchend·click·keydown) · statechange/visibilitychange 로 배경음 이어 틀기 · 무음 1샘플 · 밀린 음 건너뛰기 · 배경음 비중 0.5→1.2
- [x] **마무리** — ui-check 454([6-A0] 팝업·키보드·칸 누르기·상단 바·소리·ⓘ / [6-B] 👥 갱신·10명 계산·ⓘ 한 화면 / [10] 한글 10자 × 8크기 · 뿌리 글자 · +1) ·
      봇 kick(16) · nickname 10칸 · 문서 01·04·05·07(D-192~198)·10·13·PLAY-GUIDE · 보고서. 검수에서: 내 칸 닉네임 줄 폭 · QHD 상한 24 · 강퇴 제목 · ⚙ 크기 · 사진 편집기 뒤 프로필 창 복귀

---

## 2026-10-08 — 화면 다듬기 (R040) — ★ 진행 기록 (단계마다 커밋)

- [x] **1단계 코드 (A 공통 · B 웹 · C 모바일)** — 글자 아바타 정렬 · 연결 종료 화면 · 소감 칸(정답 채팅 제외·가운데·줄임) · 넘기기 버튼 폭 ·
      정답 카드 높이(안내 줄 높이) · 힌트 있음/없음 처음부터(hasGeneralHint) · +1 위치 · 칸 이모티콘 3초 ·
      ★ 닉네임 폭 한도(shared nickname.ts — 한글 1·영어·숫자 0.8·8칸 · 건우 확정) · 긴 옛 닉네임 시작 막기·안내 · FitText("…" 없음) ·
      10칸 번호 · 모바일 메뉴 창 가운데 · 분류 탭 · 키보드(이벤트 때만 내림) · 긴 글 모바일 맞춤(--qs 0.75~1). `ui-check -- --long`
- [x] **2단계 ui-check 게이트 · 봇 · 문서 · 보고서** — ui-check 430(R040 게이트 + [10] 긴 글) · 봇 nickname(16) · generalhint 보강 ·
      스크린샷 79장(한도 길이 닉네임) 검수: 결과 순위 360 줄 꺾임 · ⓘ 창 단축키 숨김 · 재접속 때 닉네임 미반영(서버) 고침.
      문서 01·04·05·07(D-188~191)·10·13·PLAY-GUIDE. DB 실측: 한도를 넘는 계정 1개(chrome).

---

## 2026-10-08 — 모던·깔끔 정리 (R039) — ★ 진행 기록 (A → B → C → D → E, 단계마다 커밋)

- [x] **A 버그·스크롤·모바일** — 방 밖 화면 스크롤(아래 여백 180px) · 긴 문장 잘림(재측정 때 data-wrap 이 '0' 으로 남음) ·
      모바일: 단축키 숨김 · 채팅 로그 폭(내용 폭으로 쪼그라듦) · 키보드 빈 공간(하단 여백 160px + 위치 복귀 없음 → visualViewport 로 복귀) ·
      아이콘만 상단 바 · 작은 버튼 · 확인창 한 줄. ui-check 에 로그인·회원가입·방 목록 PC 5해상도×테마 3 게이트.
- [x] **B 텍스트 다이어트·폰트** — Pretendard 자체 제공(동적 서브셋) + 폼 요소 글꼴 상속 · 단축키 표기·'나' 배지·자리표시 삭제 ·
      스킵 아이콘 · 잠긴 힌트 칸 · 세레머니 한 마디 · 로그인 회원가입 안내 · 채팅 글자 키움. `ui-check -- --shots` 스크린샷 흐름 추가.
- [x] **C 프로필 사진** — 0012 account_avatars(DB 저장) · PUT/DELETE/GET /api/avatar · 원형 편집기(끌기·휠·두 손가락·미리보기 64/32) · 256 webp · 참여자 칸·정답자·결과·채팅 줄. 봇 avatar · ui-check 실제 파일 선택
- [x] **D 이모티콘** — 0013 emojis 표(표준 1,855 · 직접 등록 구조) · 번호로 주고받기(emoji.send) · Twemoji SVG 자체 제공 · 참여자 칸 = 이모티콘(채팅 안 보임) · 순위 · Alt+1~0 · 😊 고르기 창(10칸 · 분류 · 검색 · 칸 바꾸기 계정 저장) · 채팅 로그 한 줄 · 뽀잉 소리 · 1초 20개. 봇 emoji · ui-check 6-E
- [x] **E 스크린샷 검수 · 문서 · 보고서** — 47장(PC 1280·1920 · 모바일 360/390/430 · 키보드 올림/내림 · 테마 3) 찍어 보고 고침:
      모바일 이모티콘 창 넘침(content-box + 버튼 최소 폭) · PC 10칸 비좁음 · "칸 바꾸기" 두 줄 높이 · 칸의 "1위" 가 닉네임과 겹침 ·
      0점 전원 "1위" · 문제 수 입력칸 검은 네모 · 로그인 안내 360px 끊김 · 찍기 흐름(일시정지 유예 5초 · 결과까지 넘기기).
      전/후 `docs/design-review.md`. 이모티콘 직접 등록 SQL 은 백업 뒤 실제로 넣어 목록·그림 확인 → 지움. 문서 01·03·04·05·07(D-182~187)·10·13·PLAY-GUIDE·DB-ADMIN.

---

## 2026-10-08 — 플레이 피드백: 세레머니 · 뒷북 · 채팅 소리 · 300자 · 채팅 스크롤 · 시간 막대 · 모바일 (R038)

### 0. 배경
- 친구들과 다시 플레이. 문제 쪽 피드백은 다음 GEN 라운드 — 이번은 화면·게임만. R036·R037(GEN) 의 0011 소분류는 적용 확인.
- 시작 전 DB 백업 (`backups/quizweb-20261006-150131.dump`). DB 구조 변경 없음.

### 1. 버그 셋 (원인은 R038 보고서 1장)
- 채팅이 말려 올라감 → scroll 이벤트로 "맨 아래" 를 판단하던 방식이 빠른 채팅에서 깨짐 → 사용자 동작으로만 멈춤 (D-178).
- 시간 막대 → 분모가 endsAt − startedAt (재개 뒤 틀림) → RULES 문제 시간, 색 서서히 (D-179). 브리핑의 "30→40 잔재" 추정은 아님.
- 결과 화면 방향키 → 방향키 처리 없음(캐럿 브라우징 추정) → 버튼 묶음 방향키 이동 (D-181).

### 2. 새 기능
- 뒷북: 가드 첫 줄 hrtime 도착 시각 · `noteLateAnswer` · `question.lateAnswers` · shared `formatGapNs` (D-174).
- 세레머니(화면) + 빵빠레 (D-175) · 채팅 300자 (D-176) · 채팅 소리·놀림 소리·음량 설정·계정 저장 (D-177).
- 모바일: 참여자 칸 숨김 · 지문 줄바꿈 · 내보내기 줄 (D-180). 참여자 칸 글자 키움.

### 3. 검증
- ui-check · 봇(새 `late`) · vitest(gap 8건). 숫자는 ai-out/R038.txt.

---

## 2026-10-05 — 화면 정리 2차: 칸 통합 · 참여자 칸 · 스크롤 없음 · 정답 공개 8초 · 다시 하기 즉시 시작 (R035)

### 0. 배경
- 건우가 R034 화면을 써 보고 15개를 짚었다. 큰 줄기 — **공간을 잘 써라 / 설명은 숨겨라.** 규칙 변경 둘(정답 공개 8초 · 다시 하기 즉시 시작).
- 시작 전 DB 백업 (`backups/quizweb-20261005-122806.dump`). DB 구조 변경은 없다.

### 1. 서버
- `RESOLVED_WAIT_MS 8000` + 표시용 `RESOLVED_NOTICE_AT_MS 5000` (D-161).
- `game.again` 분리 — 로비 정리 뒤 곧바로 `requestStart`, 실패하면 방 전체에 안내 (D-162). `game.toLobby` 는 그대로.
- 마지막 문제 정답 공개 중 강제 종료 → `completed` (D-163).
- ★ 정답 공개 구간 입장·재접속자 경험 기록 — 규칙에는 있었는데 구현이 없었다. `recordResolvedWitness` (D-168).

### 2. 화면
- `Lobby.tsx` 전면 재작성 — 상단 바 하나(🔗 · ✏️ · ⚙ · ⓘ · 나가기), 가운데 카드 하나, 채팅 ↓, 방 안 푸터 제거(App).
- `Seat.tsx` 재작성 — 👑 · 나 테두리 · 큰 닉네임 · 구석 점수 · 마지막 메시지 유지·반짝 · 정답자 반짝 · 빈 칸 흐린 카드.
- `Question.tsx` 카드 하나(머리줄 · `QuestionText` · 막대 · 힌트 · 정답 공개 · 행동 줄 · 확인창). `QuestionText.tsx` + `shared/sentences.ts`.
- `GameSettings.tsx` 재작성(카드 없음 · 게스트 칩 · 설명 삭제) · `GameResult.tsx` 순위만 · `Countdown`·`Paused`·`Prefs`(⚙)·`ShortcutBar` 문구 정리.
- `styles.css` R035 절 — 무대 `100vh − 70px`, 참여자 칸 `clamp(190px, 15vw, 300px)`, 채팅 스크롤바 숨김, 모바일 채팅 스크롤 없음.

### 3. 검증
- ui-check 해상도 5종 게이트 · 칸 안 스크롤 검사 · 모바일 검사 · 8초 · 다시 하기 · 칸 메시지 · ↓ · 문장 줄 맞춤.
- 봇 새 `again` + 8초·다시 하기 반영(game · collide · result · difficulty · topics). 숫자는 ai-out/R035.txt.
- 도구 문제 4건 — 10-TESTING 19장 (특히 `QuestionText` key 로 옛 지문이 남던 것).

### 4. 남은 것
- R035 보고서 6장 · 13-PENDING-CHECKS A23~A28.

---

## 2026-10-05 — 친구 3판 피드백: 스킵 투표 · 3열 화면 · 40초 · 닉네임 · 분야 · 설정 저장 (R034)

### 0. 배경
- 건우가 친구들과 세 판. "스킵 투표가 아예 안 된다" / "캐치마인드처럼 양옆에 참여자" / "시간이 짧다" / "닉네임 바꾸고 싶다" /
  "분야를 고르고 싶다" / "설정이 기기마다 따로다". R033 선택(파스텔 기본 · 배경음악 2곡 · 코인) 반영.
- 시작 전 DB 백업 (`backups/quizweb-20261005-043308.dump`).

### 1. 스킵 투표 (D-154)
- 원인: 서버가 문제 시작 때 현황을 안 보냄 + 화면이 직전 필요 표수(null)를 이어받음 → 버튼이 늘 꺼짐 / selfVoted 미전달 → 취소 불가.
  봇은 화면을 거치지 않아 못 잡았다.
- 수정: `beginQuestion` 끝과 재개 때 `broadcastSkipVotes` / 사람마다 `selfVoted` / 화면 행동 줄의 큰 버튼 + "1 / 2" + 점.

### 2. 규칙 (D-151·D-152·D-153)
- 40초 / 일반 힌트 30초 / 초성 15초 (상수만 — 스냅샷·PAUSED 조건은 같은 함수).
- 마지막 문제도 `QUESTION_RESOLVED` 5초 → `advanceAfterResolved` 가 `finishGame` (Q-17 개정).
- 즉시 시작(T02) 경로 · `COUNTDOWN_SEC_MIN/MAX` 삭제.

### 3. 기능 (D-155·D-156·D-157·D-158)
- 분야 7묶음: 0009 `game_topics` + `categories.game_topic` + 뷰 `category_game_topics`. `filterWhere` 하나를 출제 가능 수·출제 풀이 같이 쓴다.
  브리핑 주장(영화·애니/게임/예능·가요가 흩어짐)은 DB 실측으로 사실.
- 닉네임: 기존 PATCH 를 LOBBY 로 좁히고 방 안에 `room.playersUpdated` + 시스템 채팅. `rooms/systemChat.ts` 로 시스템 채팅을 뺐다.
- 설정 저장: 0010 `accounts.prefs` + `GET/PUT /api/auth/prefs` + `client/src/prefsSync.ts`.
- 소리: 오르골·딩동댕·빰빠밤 삭제, 코인 고정.

### 4. 화면 (D-159·D-160)
- `Lobby.tsx` 렌더를 3열로 다시 짰다 — `Seat.tsx`(참여자 칸·말풍선) · `InfoTip.tsx`(ⓘ) · `ShortcutBar.tsx`(접힌 단축키).
  `Question.tsx` 점수판·경험자 줄 삭제, 행동 줄 추가. `GameSettings.tsx` 분야 버튼. `styles.css` R034 절 + 옛 2열 규칙 삭제.
- 단축키 `e.key` → `e.code`.

### 5. 검증
- verify · 봇 전 시나리오 + 새 `topics` · ui-check 두 사람 게임. 숫자는 ai-out/R034.txt.
- 도구 문제 두 건(봇 concur 이벤트 세기 · ui-check 로그인 버튼) — 10-TESTING 18장.

### 6. 남은 것
- 7장 결정 대기(R034 보고서) · 13-PENDING-CHECKS A15~A22.

---

## 2026-10-04 — 첫 플레이 피드백: 시작 5초 고정 · 디자인 전면 개편(테마 3종) · 소리 (R033)

### 0. 배경
- 건우가 친구들과 처음 한 판 했다 — "문제 퀄은 나쁘지 않다. 그런데 UI 나 UX 가 너무 별로다 … 사운드도 하나도 없으니 너무 심심하다."
- 방침: 시안을 따로 고르지 않는다. **실제 게임에 테마를 2~3개 바꿔 끼울 수 있게** 두고 건우가 플레이하며 고른다. 소리도 같다.

### 1. 바로 고칠 것 (A)
- 시작 항상 5초 (D-145, Q-11 개정) — 설정 칸 제거, 서버가 countdown/5 로 맞춘다. 취소·중간 입장·만료 재검증 유지.
- 서버 시각 오프셋 **표시**만 제거 (D-146). 시계 동기화는 그대로.

### 2. 디자인 (B — D-148)
- 테마 3종(파스텔·원색·밤) — `[data-theme]` 토큰만 바꾼다. `client/src/theme.ts` · `Prefs.tsx` · `styles.css` 전면 재작성.
- 문제 카드 강조 / 타이머 작은 숫자 + 막대 / 힌트 자리 미리 확보 / 정답자 가장 크게 + 꽃가루 / 우승자 / 아바타 / 상태 알약 / 움직임.
- ★ 로비도 한 화면 — 세로 칸 두 개로 다시 짰다. **네 화면 × 세 테마 = 12개 게이트 전부 1.00배.**
- 비교 그림: `docs/design-review.md` (`docs/design/*.png` 12장).

### 3. 소리 (C — D-149)
- Web Audio 합성. 배경음악 3 · 정답 효과음 3 · 그 밖 효과음(입장·카운트다운·시작·문제·힌트·마지막 5초·시간 종료·넘김·일시정지·재개·결과·내가 맞힘).
- 오답 무음. 배경음악·효과음 따로 끄기·음량. 첫 조작 뒤부터. localStorage 유지. 문제 푸는 동안 배경음악을 조금 줄인다.

### 4. 실행해 보고 찾은 것
- ★ smoke·ui-check 서버가 Windows 포트 예약(3039~3138)으로 죽었다 → 후보 포트 (D-150).
- ★ 로비 2×2 격자는 카드 높이가 달라 빈자리가 생겼다(1.16배) → 세로 칸 두 개로.
- ★ 로비 하단 여백을 줄이자 좁은 화면에서 토스트가 푸터를 덮었다(ui-check) → 넓은 화면에서만 줄였다.
- ★ 고정폭 글꼴이 한글까지 벌려 보이게 했다 → `.mono` 는 숫자 자리만 맞춘다.
- ★ 건우의 `npm run dev` 서버가 3000 에 떠 있어 봇이 그것을 쓴다 — 시나리오가 남긴 방 때문에 다음 시나리오 방 생성이 막혔다. 시나리오마다 `server/dist/index.js` 를 건드려 재시작시키며 돌렸다(그의 서버는 끄지 않았다).

### 5. 검증
- verify 통과 — vitest **332** · smoke 10 · ui-check **131** (116 → 131. 테마별 게이트·정답자 크기·로비 게이트).
- 봇 22종 전부 통과 (lobby·countdown 은 5초 고정에 맞게 단정을 고쳤다).

---

## 2026-10-04 — 플레이 안내 · 기존 활성 문항 품질 정리(생성 없음) · 시간 의존 검사기 · 상 풀 소진 측정 (R032)

**무엇을 / 왜** — 건우가 이 라운드에 친구들과 플레이한다. 새 문제는 만들지 않고 이미 있는 문항만 고쳤다. 서버·클라이언트 코드는 건드리지 않았다.

- A 플레이 안내 `docs/PLAY-GUIDE.md` (D-140) — 먼저 커밋. 11-DEPLOY · 01-GAME-RULES 의 일시정지 옛 값 30분 → 5분
- B R030 을 뺀 활성 3,262 — 단정어 295 문장 웹 확인 → 고침 25 (D-141) · 한정어 전수 → 고침 33 · 격리 1 · 변형 2 (D-142) · 머리글자 1 · 빈칸 1
- C 시간 의존 검사기 84 → 1 · 고침 3 (D-143)
- D `scripts/measure-pool-exhaust.mjs` — 50문제 상 11판 · 중+상 38판 · 전체 78판 (D-144)

**검증**
- 적용 전 백업 `backups/quizweb-20261004-152850.dump`
- `scripts/r032-apply.mjs` — before 일치 확인 · 한 트랜잭션 · 바뀐 질문의 정답 노출 · 빈칸 · 기존 힌트 hint-check 재검사 · 난이도 4~5 힌트 빈 칸 0 → 질문 55 · 해설 14 · 변형 2 · 내림 1. 다시 돌리면 할 일 0
- 활성 3,948 전체: 빈칸 불일치 0 · 정답이 질문에 낱말로 0 · db-rule-audit 노출 1(manual 비활성)·노출 의심 5 그대로 · 시간 의존 의심 1 · `question-checks` 9/9 · `hint-check` 14/14 · `criteria-sync --check` 통과

**겪은 문제**
- 한정어 점검 에이전트 4묶음이 세션 한도로 죽었다 — 결과 파일이 있는 묶음만 두고 나머지를 다시 띄웠다
- 풀 소진 측정의 "매 판 한 명 교체" 경우는 끝나지 않았다 (새 사람 몫으로 시작 검증이 늘 통과) — 뺐다
- 고친 보일러 문항이 빈칸을 두 번 써 6칸으로 세어졌다 — 적용 스크립트가 잡았다
- 고친 질문에 '단계' 가 들어가 정답 '계' 가 조각으로 드러났다 — 적용 스크립트가 잡았다
- 카베르네 소비뇽 "세계에서 가장 넓게 심긴" 을 확인하니 전체 1위는 생식용 교호 — 와인용으로 한정했다

**남은 것** — 다음 제안은 보고서 5절

---

## 2026-10-02 — V004 반영 · 미확인 사실 웹 확인 · 짝 전수 재검 · 규칙·게이트 보강 · R030 심화 687건 적재 (R031)

**무엇을 / 왜** — V004 판정을 반영하고, V004 가 웹 한도로 남긴 사실을 확인하고, 다시 읽지 않은 짝 약 500건을 재검한 뒤 R030 심화를 적재했다.

- A V004 반영 (D-137) — `scripts/r031-apply-r030.mjs` 가 R030 파일만 고친다 (before 보존 · 격리는 사유 남김 · 고친 문항 재검사)
- B 미확인 사실 96 웹 확인 (D-135) · 단정어 53 (D-136) · 짝 표본 80 → 전수 415 (D-138)
- C 기준서 3-2 · 3-3 · deep-v3 · `pipeline/lib/question-checks.mjs` 게이트 (D-136)
- D 적재 687 (D-139)

**검증**
- `criteria-sync --check` 통과 · `question-checks` 9/9 · `hint-check` 14/14
- `pipeline-load --round r030 --gate-only` → 687 통과 · 막힘 6(알 가치) → 적재 687 · 활성 3,949 · 상 힌트 빈 칸 0 · 정답 행·점수·카테고리 빠진 것 0
- db-rule-audit 노출 1 · 노출 의심 5 그대로

**겪은 문제**
- 짝 재검 표본(11% same)과 전수(34% same)의 비율이 달랐다 — 같은 판정 문장을 전수 쪽이 엄하게 적용. 고침안을 전부 읽고 받았다 (1회차 단서 빼기)
- 같은 라운드 "정답이 다른 질문에 나온다" 만으로 막으면 177건이 걸렸다 → 글 겹침 30% 조건을 더했다
- 단정어 확인 에이전트가 끝 무렵 웹 검색 한도에 닿아 13건은 위키 문서를 직접 열어 확인했다
- 고친 질문에 정답의 유형 낱말(요일·회담 …)이 새로 들어간 12건 — 적용 스크립트의 재검사가 잡았다

**남은 것** — 다음 제안은 보고서 6절

---

## 2026-10-01~02 — 힌트 세기 기준 개정 · V003 반영 · 원문 결함 정리 · 검사기·적재 도구 보강 · 심화 생성 713건(적재 안 함) (R030)

**무엇을 / 왜** — 건우가 힌트 세기 기준을 다시 정했다 (도와주기/떠먹여 주기). 그 기준으로 V003 판정을 반영하고, 같은 기준·도구로 심화 문제를 만들었다.

**C 규칙·도구** — 기준서 4-1(H2·H4·H6·H7·H9·H10) · 3-1(한정어) / hint-v3 · rewrite-v2 · deep-v2(SYNC) / hint-check 경고 2종(자기 검사 14/14) / pipeline-load 힌트 게이트 · `--gate-only` · ★ 질문 노출 게이트 필드 결함 고침 (D-128~D-132)
**A V003 반영** — 힌트 66 · 질문 #1920 · #1925 규정 확인 (D-128)
**B 원문 결함** — 고침 3 · 변형 4 · 내림 1 (D-130). R029 다듬기 재검 5건 (D-129)
**D 심화** — (가) 601 · (나) 118 생성 → 섞은 채점 → 게이트 713 통과 → 힌트 188 (GEN 이 떠먹여 주기 37 다시 쓰게 함) → `data/pipeline/generated/r030/` (D-133). ★ 적재하지 않았다

**검증**
- `criteria-sync --check` 통과 · `hint-check` 14/14 · `r030-apply.mjs` 쓴 뒤 다시 → 할 일 0 · 활성 난이도 4~5 힌트 빈 칸 0
- `pipeline-load --round r022 --gate-only` (이미 적재된 라운드 — 새로 들어갈 것 없음) · `--round r030 --gate-only` → 713 통과 (노출 0 · 힌트 막힘 0)
- 채점 안정: 섞은 기존 360건이 DB 점수와 같음 75~80% · ±1 99%

**겪은 문제**
- ★ 사용량 한도로 서브에이전트가 두 번 끊겼다. 산출 파일을 확인해 끝난 묶음은 다시 돌리지 않았다 ((가) 1~6 은 끊기기 전에 파일을 다 썼다)
- bash heredoc 이 따옴표 많은 내용을 넘기지 못해 Write 도구로 바꿨다
- 모델 블라인드 시험은 보통 사람 대용이 아니었다 (D-134)
- (나) 두 묶음이 같은 소재(전류 전쟁)를 골랐다 → 하나 격리

**남은 것** — C52 VERIFY (`data/pipeline/audit/r030-verify-targets.json`) → 반영 → 적재

---

## 2026-09-30 — 질문 문장 규칙 "자연스럽게" + 기존 문항 128건 다듬기 + 난이도 4~5 일반 힌트 395건 소급 (R029)

**무엇을 / 왜** — 건우 확정 두 가지를 규칙과 기존 데이터에 반영했다 (D-125 · D-126).

**A. 규칙**
- 기준서 3-1 (질문의 길이와 문장) 신설 · 4-1 H0·H1·H7·H8 개정. 두 구간을 SYNC 표시로 감쌌다
- `scripts/criteria-sync.mjs` 가 SYNC 구간도 옮기고 검사한다 (D-127). `--check` 통과
- 새 프롬프트: `question-v4` · `deep-v2` · `hint-v2` · `rewrite-v1`. 옛 판은 지우지 않았다

**B. 질문 다듬기** — 활성 3,263건 전수 판정 → 128건 고침 (DB 반영)
- 서브에이전트가 한 건씩 읽었다 (정규식 판정은 버렸다 — 300건 잡혔지만 대부분 자연스러웠다)
- GEN 이 128건 전부를 읽었다. 7건 손질, hold 1건 해결
- 재채점 없음 (문장만 나눴다)

**C. 일반 힌트** — 난이도 4~5 활성 395건 전부 (DB 반영, hint-v2)
- 비운 문항 0 · hint-check 막힘 0 · 경고 0 (B 뒤의 질문 기준). GEN 이 395건을 읽고 3건을 약하게 고쳤다

**검증**
- `node scripts/criteria-sync.mjs --check` → 모두 같음
- `node scripts/r029-apply.mjs` (쓴 뒤 다시) → 새로 0 / 이미 같음 395 — 다시 돌려도 바뀌지 않는다
- DB: `general_hint_version='hint-v2'` 395행 · 활성 난이도 4~5 가운데 힌트 빈 칸 0
- `db-rule-audit` 수치가 적용 전과 같다 (노출 1 · 노출 의심 5 · 시간 의존 의심 52)
- 봇·ui-check 가 테스트 힌트를 넣는 문항(id 1~3, 난이도 1~2)은 GEN 힌트가 없다 — 테스트 되돌림 규칙(빈 칸에만)과 부딪히지 않는다

**남은 것**
- VERIFY: `data/pipeline/audit/r029-verify-targets.json` (P1 396 · P2 14 · P3 113)
- `pipeline-load` 는 아직 general_hint 를 쓰지 않는다 — R030 심화 적재 때 힌트 단계를 붙여야 한다 (보고서 6절)

**파일**: docs/15-QUALITY-STANDARD.md · scripts/criteria-sync.mjs · scripts/r029-apply.mjs · pipeline/prompts/{question-v4,deep-v2,hint-v2,rewrite-v1}.md · data/pipeline/audit/r029-{question-rewrite,general-hints,verify-targets}.json

---

## 2026-09-30 — 일반 힌트 저장·표시 + 한 글자 초성 + 난이도 비율 확인 (R028)

### 0. 배경
- MAIN 단독. 그 사이 R026(일반 힌트 샘플)·R027(hint-v1 / hint-check) 은 GEN.

### 1. 일반 힌트 (D-122)
- 마이그레이션 0008 — `questions.general_hint` (NULL=없음, 1~120자) + `general_hint_version`. 적용 완료. ★ 데이터 0건.
- 서버: 출제 풀이 읽고(열 없으면 NULL) → 남은 20초에 `question.generalHint` push → 스냅샷은 초성과 **같은 remain**(PAUSED 면 remainingMs).
- 화면: 넓은 화면에서 타이머 옆에. ★ 아래에 쌓았을 때 1.05배로 게이트를 넘어서 옮겼다.

### 2. 한 글자 초성 (D-121 — D-004 개정)
- `generateHint`: 한글 한 음절 → 초성. 그 외 한 글자는 여전히 없음. 활성 61건이 새로 힌트를 얻었다.

### 3. 난이도 비율 (D-123)
- 실제 선정 함수 × 실제 풀 10,000건: 중+상 72.3/27.7 (풀 72.0/28.0), 전체 56.5/31.4/12.2 (풀 56.8/31.1/12.1). 고치지 않았다.

### 4. 도구
- ★ ui-check 가 CDP 포트 예약(9178~9677)으로 건너뛰었다 → 후보 포트를 차례로 시도 (D-124).
- ★ 건너뛰기가 `process.exit` 이라 테스트 힌트가 남았다 → 브라우저가 뜬 뒤 넣도록 옮겼다. 남은 것은 되돌렸다(DB 0건 확인).
- ui-check 한 화면 게이트가 넘치면 **높이 내역**을 찍는다.

### 5. 검증
- verify — vitest **340** / smoke 10 / ui-check **116** (112 → 116. 120자 힌트로 잰다).
- 봇 `generalhint` 16/16 · 회귀 game·pausehint·pause·mask·result·difficulty 통과.

---

## 2026-09-30 — C44 수정 + 심화 샘플 75건 (R027)

- A C44 (D-118): answer-rules `originalTitles` / pipeline-load 목록 전달·note / db-rule-audit note 존중 / 유닛 +6 (28). R022 3문항 파일에 표시.
- B 심화 (D-120): `deep-v1.md` · `hint-v1.md` 신설. (가) 30 + (나) 32 → 전역 대조에서 (나) 13건이 DB 와 같은 지식 → 대체 후보를 **먼저** 대조해 13건 추가 = 75건.
  score-v1 채점은 기존 문항과 섞은 3묶음(서브에이전트). 게이트 통과 59 · 막힘 16.
- 힌트 (D-119): `scripts/hint-check.mjs` — R026 힌트로 돌려 오탐 2가지를 걸러 냈고, R026 의 놓친 부분 노출("저주")을 잡았다. 대상 10 → 힌트 7 · 비움 3.
- 검토 파일 `docs/deep-samples-review.md`. 적재 없음.

---

## 2026-09-29 — 게임 설정에 난이도 선택(하·중·상) 추가 (R025)

### 0. 배경
- ★ MAIN 단독 라운드. 게임 쪽 마지막 작업은 R016 이었다 (R017~R024 는 GEN).
- 건우: "지금까지 만든 문제 난이도가 좀 쉬운 편이다 … 거의 타자 게임 수준이다. 상·중·하 3단계면 좋겠다."

### 1. 확인 (D-116)
- 옛 difficulty 열과 difficulty_score 가 활성 3,263건 **전부 일치**. score NULL 활성 **0건**.
- ★ 브리핑과 다른 점: "상" 은 약 436건이 아니라 **395건**. 0007 주석의 "서버가 옛 열을 쓰고 있다" 는 사실이 아니었다.

### 2. 구현
| 무엇 | 어디 |
|------|------|
| 난이도 단계·매핑·검증·표기 | `shared/src/settings.ts` (`DIFFICULTY_TIERS` / `difficultyScores` / `formatDifficulties`) |
| 출제 가능 수 (Q-21) | `server/src/db/questions.ts` `countAvailableQuestions(ids, difficulties)` |
| 출제 풀 | `server/src/db/questionPool.ts` `loadQuestionPool(difficulties)` — ★ 같은 `difficultyWhere` 를 쓴다 |
| 시작 검증 / 카운트다운 재검증(D-025) | `server/src/game/start.ts` |
| 설정 변경 시 재계산 | `socket lobby.updateSettings` → 난이도가 바뀔 때만 `refreshLobbyInfo` |
| 결과에 난이도 | `GameResultData.difficulties` |
| 설정 UI / 게임 배지 / 결과 표기 | `GameSettings.tsx` / `Question.tsx` / `GameResult.tsx` |

### 3. 실행해 보고 찾은 것
- ★ 마지막 난이도를 끄면 뜨던 안내가 서버 동기화로 곧바로 사라졌다 (ui-check) → 마지막 하나는 끌 수 없게 (D-117).
- ★ `empty` 봇이 `mask` 뒤에 돌면 실패했다 — `mask` 가 방장을 전 문제 경험자로 만들고 지우지 않았다 (R016 부터 있던 순서 의존). 두 시나리오 모두 기록을 지우도록 고쳤다.

### 4. 검증
- verify 통과 — vitest **336** / smoke 10 / ui-check **112** (107 → 112).
- 봇 `difficulty` **32/32** (상만 / 중+상 / 전체 / 다시 하기 / 권한 / 부족 / D-025). 회귀 lobby·countdown·game·result·mask·empty·full·concur 통과.

---

## 2026-09-29 — 채점 기준 확정 + 전체 재채점 + 선별 게이트 + R022 적재 (R024)

### 0. git
- R023 의 push 403 은 건우 VPN 탓이었다. 밀린 3커밋 push → 원격 일치 (0d81bd6).
- ★ GEN 단독 라운드 (VERIFY 없음).

### 1. A — 기준 반영 (D-110 · D-111)
- 기준서 5장 = 외부 기준표. `score-v1.md` 신설, `question-v3.md` 평가 절 교체 — `scripts/criteria-sync.mjs` 가 기준서에서 그대로 넣는다 (`--check`).
- 접근성 = 중분류 한 값 (`data/pipeline/criteria/mid-accessibility.json`, 두 채점 55/63 일치).
- Q-102 반영 + 해설 풀네임 알림 21건 삭제.

### 2. B — 안정성 (D-113)
- 215건 독립 2회: 알 가치 87.9% · 난이도 74.9% 일치, 두 단계 차이 0, 선별 경계 넘나듦 1.9% → 진행.

### 3. C — 전체 재채점 (D-113)
- 3,330건 1차 (31묶음 서브에이전트, 사용 한도로 4묶음 중단 → 1묶음만 다시) → 알 가치 ≤2 96건 2차.
- ★★ 2차 1안(경계만 모음)은 67% 가 뒤집혀 폐기 — 대비 효과로 보인다. 2안(무작위 204건과 섞음) 34%.
- 마이그레이션 0007 적용, DB 2,628건에 세 점수·근거·난이도 3단계 반영.

### 4. D — 선별 게이트 (D-112)
- 과반 규칙으로 DB 52건 내림. `pipeline-load` 에 게이트 (점수 없으면 적재 안 함). 접근성 2 는 풀 단위 보고.

### 5. E — V002 + R022 (D-114)
- same 3 격리. R022 687건 적재 → 활성 3,263. 적재 SQL 매개변수 형 오류 1회(전부 롤백, 고쳐 재적재).
- ★ 표기 게이트가 B10 영문 변형 3개를 떨어뜨림 → 손으로 되살림, C44.

---

## 2026-09-28 — 품질 기준서 확정 준비 + 채점 앵커 후보 + 해설 정리 (R023)

### 0. 방침 — 건우 지시 (D-109)
- ★ 생성하지 않는다. 재채점하지 않는다. R022 를 적재하지 않는다 (VERIFY V002 병행). 기준을 확정할 **재료를 만든다.**

### 1. A — 해설 정리 → D-106
- `scripts/explanation-audit.mjs` (분류만). 3,330건 → 정답 알림 prefix 350 + 분류기 밖 3 = **353건 수정** (DB + 파일). 보류 25.
- ★ 전부 R017·R018. 표본 25·접속어 4·놓친 것 27 을 직접 읽었다.
- ★ 실수: 파일을 1칸 들여쓰기로 다시 써 diff 가 1만 줄이 됐다 → 2칸으로 되돌림. R022 에서 같은 실수로 1칸이 된 r022 파일 2개도 공백만 복구.

### 2. B — 품질 기준서 → D-107
- `docs/15-QUALITY-STANDARD.md` 초판 (규칙마다 근거 한 줄).
- ★★ 충돌 발견: question-v1·v2 의 알 가치 정의가 D-053 이전 "쓸모" 축. g5 는 "맥락" 축 5단계. → `question-v3.md` 초안 (앵커 자리 15개, 해설 규칙).
- ★★ 발견: 선별 기준(D-044)이 seed-gen 적재에 없다. 접근성 1 17건 활성, 접근성 2 11.7% → Q-100.

### 3. C — 채점 앵커 후보 → Q-101
- `docs/anchors-review.md` 50건 + `data/pipeline/audit/r023-anchor-candidates.json`. 제안 점수는 기준서 정의로 새로 매김, 닻은 D-053 건우 판정.
- ★ 같은 지식이 라운드마다 2 와 3 을 오갔다 (명탐정 코난 / 롤드컵). 적재분 난이도 5 는 1건, 알 가치 5 는 50%.

### 4. D — 도구 → D-108
- C37: 2글자 개념어·된소리 대조. 새로 잡힌 것 = 열섬·쎄시봉, 오탐 0. 2회차 짝 면제 (r021p 24건 면제).

### 5. 남은 것
- C40(앵커 표시) → 기준서 5장 채움 → question-v3 확정 → 표본 재채점 / C33·C34 / Q-100 / Q-102

---

## 2026-09-28 — V001 판정 반영 + R021 적재 + 전역 정답 경고 + 규모 확장 4차 — 1회차 완결 (R022)

### 0. 방침
- ★ 모델이 Opus 5.5 로 바뀌었다 (`generator: claude-opus-5-5`).
- ★ 새로 만든 R022 문항은 **판정하지 않았다.** 후보만 파일로 남겼다 (VERIFY 전담).
- ★ DB 컨테이너 `quiz-web-db` 가 5일 전 종료 상태여서 `docker start` 로 띄웠다 (★ 자체 판단 — questions 쓰기에 DB 가 필요했다. 게임 서버·ui-check 는 건드리지 않았다).

### 1. 작업 A — V001 반영 + R021 적재 → D-104
- 242쌍 → 연결 요소 100그룹(전부 2개). ★ 이중 비교 108쌍 중 keep 엇갈림 11 → 기존 유지.
- 신규 유지 제안 18건 중 7건 교체. R021 격리 89건 → **확정 손실률 12.7%**.
- 적재: R020 +5 / R021 +612 / 교체 7건 비활성 → **활성 2,628**. 무결성 0. db:764 서술 수정.
- ★ V031: V001 의 사실 서술 오류 발견(db:1105 질문에 아연이 없다) → Q-97 로 different.
- ★ 누락 3쌍 원인 = 내 작업 순서(격리 → 목록 생성 순서). ★ `seeds-check` 가 `excluded` 를 남기게 했다.

### 2. 작업 B — seed-v3 / C28 / Q-97 → D-101·D-102·D-103
- `pipeline/prompts/seed-v3.md` + `scripts/seeds-global-check.mjs` (예상 정답을 전역 색인에 대조).
- `seeds-check`: `pairedWith` 짝 면제(`exemptedPairs`), `excluded`, `byNewItem`, 이중 비교 제거.
- 판정 프롬프트(`pipeline/src/dedupe-llm.ts`)에 Q-97 절 → dist 재빌드.

### 3. 작업 C — 규모 확장 4차 (남은 78개)
- ★ 남은 소분류를 직접 세었다: **78개** (브리핑과 같다).
- 배치 7개(korea·humanities·science·tech·arts·sports·life). 전역 대조: 대조 797 / 걸림 130 / 버림 88 / 살림 42.
  ★ brands/4 는 나라 이름 답이 다른 나라 답과 겹쳐 **답을 기업 이름으로 돌렸다**.
- 문제: 소재 709 → 성공 702 / 거절 7. ★ 작성 단계에서 답을 바꾼 4건은 전역 대조를 다시 돌렸다 (`data/pipeline/audit/r022-answer-changes.json`).
- `seeds-check r022 --against r021p`: 안쪽 0 / r021p 0 / **DB 31쌍** (26문항). 쌍당 1.66e-5 (R021 8.68e-5).
- 품질: 알 가치 1~2 **0건**. ★★ 그러나 알 가치 평균 3.23·난이도 2.10 으로 크게 내려감 → Q-98.
- acceptedAnswers 빈 배열 65.1% (R021 57.0% → 반등). 2개 이상 25건을 읽고 2건 정리.
- ★ 12개 전에 멈춘 소분류 73/78 (평균 9.1). 사유: 전역 대조 28 / 알 가치·마이너 27 / 시간 의존 14 / 다른 소분류 7 / 경계 6 (겹쳐 셈).

### 4. 작업 D — 2회차 계획 (실행 안 함) → D-105 / Q-99
- 297개 성격 분류(추정): 개념·용어 145 / 인물·작품 97 / 역사 19 / 생물 16 / 장소 14 / 사건 6.
- 2회차 추정 약 870건 (R021 추정 1,400 보다 작다). `seed-r2-v2.md` 확정본 작성(v1 유지).

### 5. 실수와 되돌림
- `seeds-check` 를 인자 없이 돌려 기본값 r017 로 `r017-candidates.json` 을 덮어썼다 → `git checkout` 으로 되돌렸다.

### 6. 남은 것
- C33 (31쌍 판정, VERIFY) → C34 (702건 적재) / Q-98 / Q-99 / C37 (전역 대조 사각지대)

---

## 2026-09-21 — 미판정 처리 + 656건 적재 + 규모 확장 3차 + 2회차 파일럿 (R021)

### 0. 이번 라운드 방침 — ★★ 브리핑 방식이 바뀌었다

건우가 **"목표와 측정 항목은 상세히, 방법은 적지 않는다. 사실 주장을 하지 않는다"** 로 바꿨다.
★ 브리핑에 사실처럼 적힌 것은 **검증 대상으로 다루고 전제로 삼지 않았다.**

★ 이번에 검증한 것 —
- "미판정 6쌍 중 3쌍은 정답이 DB 와 완전히 같다" → ★ 맞았다. 재확인했다
- "남은 138개" → ★ 맞았다. 다시 세어 138개
- "현재 2,030" → ★ **실제는 2,018이다** (적재 후 직접 셌다)
- "조기/조기 게양 같은 것은 불필요한 확장일 수 있다" → ★ **맞았다. 다만 무해하다** (아래 3-4)

---

### 1. 작업 A — 미판정 + 숫자 정답 + 교체

#### A-1. 숫자 정답 되살리기 (C24 → D-097)

★ `seeds-check` 의 라운드 안 충돌 검사에서 **숫자만으로 된 정답을 뺐다.**
★ R020 에서 거절했던 3건(`architecture/3#009`·`baseball/1#010`·`classical/2#010`)을 되살렸다.

#### A-2. ★★ 미판정 8쌍 — 판정하지 못했다

```
06:18 UTC  판정 시도 → 429 (오늘 3번째)
14:16 UTC  8시간 뒤 다시 시도 → ★ 게이트가 막았다
           "오늘(2026-09-21) 429 를 받았다 … 재개 직후 또 429 면 그날 중단한다"
```

★★ **게이트를 우회하지 않았다.** D-056 은 이 프로젝트가 스스로 건 안전장치이고,
기술적으로 뚫을 수 있다는 것이 뚫어도 된다는 뜻은 아니다.

→ ★ 대신 **판정이 필요한 6건만 적재에서 빼** 선을 지켰다. 되살리기 쉽게 기록을 남겼다.

#### A-3. 교체 후보 9건 — ★ 3건만 바꿨다

★ 기준: **신규가 실제로 하나를 더 알려 줄 때만 바꾼다.**
판정의 `keepReason` 이 "간결하다"·"정갈하다" 뿐인 6건은 바꾸지 않았다.

| 바꾼 것 | 왜 |
|---|---|
| `architecture/3#010` 숭례문 (db:28) | ★★ 기존 문장이 "국보 1호" 를 단정한다. 지정번호가 관리용으로 정리된 뒤로는 공식 표현이 아니다. 신규는 "오랫동안 그렇게 불리던" 으로 적어 그 문제를 피하고 2008년 방화·복원을 더한다 |
| `classical/2#003` 베토벤 (db:97) | 기존은 작품을 나열한다. 신규는 교향곡 9번 초연 일화를 준다 |
| `politics/1#006` 게리맨더링 (db:140) | 기존은 정의만 읊는다. 신규는 도롱뇽 어원을 준다 |

★ 바꾸지 않은 6건은 신규 쪽을 격리했다 (판정이 `same` 이므로 둘 다 남길 수 없다).

---

### 2. 작업 B — R020 적재

```
적재 대상 653 − 판정 보류 6 = ★ 647건 적재
활성 문제   1,374 → 2,018건
L3 잎       297개 중 262개에 활성 문제 존재 / ★ seed-gen 이 든 잎 159개
무결성      정답 행 없음 0 / 대표정답 누락 0 / 카테고리 없음 0 / source_ref 중복 0
```

★★ **적재 게이트가 실제로 작동했다** — `world-language/2` 의 `tele`·`auto`·`anti` 등
**금지된 영문 원어 변형 9개를 빼고 적재**했다.

★ 적재 전에 카테고리 트리와 DB 를 대조했다 (잎 297/297, 이름 불일치 0).

★ 교체 3건의 기존 행(db:28·97·140)은 `is_active` 를 내렸다. 지우지 않았다.

---

### 3. 작업 C — 규모 확장 3차 (60개 소분류)

#### 3-1. 결과

```
소분류 60 / 소재 701 → 문제 701 성공 / 거절 0
규칙 검사   expose 0 / exposeSuspect 0 / normCollisionInside 0 / variantCollision 0
알 가치 1~2 0건 / 알 가치 평균 4.67
```

★ 선정 기준 — **시간에 덜 의존하는 소분류를 먼저** 골랐다.
`kr-music/4`(아이돌)·`kr-tv/*`(예능·유행어·광고)는 R020 에서 "시간 의존" 으로 조기 중단이 많이 나온 유형이라 뒤로 미뤘다.

#### 3-2. ★ 라운드 안 충돌 3건을 **거절하지 않고 고쳐 살렸다**

```
동인도회사   brands/1#008 ↔ economy/5#005   → brands 쪽을 "주식회사" 로
밀도         physics/3#010 ↔ world-food/4#011 → 조리 쪽을 "무게" 로
흰색         symbols/3#005 ↔ war-history/5#011 → 군사 쪽을 "백기" 로
```

★★ R020 은 같은 상황에서 9건을 거절했다. **적재 전이고 내가 만든 것이면 고치는 편이 낫다.**

#### 3-3. ★★ 손실률 — 판정하지 못해 **확정할 수 없다**

| | R019 | R020 | **R021** |
|---|---|---|---|
| 대조 대상(DB) | 693 | 1,374 | **2,037** |
| DB 대조 후보 쌍 | 11 | 45 | ★★ **124** |
| 쌍당 후보 비율 | — | 4.99e-5 | ★★ **8.68e-5** |
| 라운드 안 충돌 | 1 | 9 | **3 (전부 고쳐 살림)** |

★★ **대조 대상은 1.48배인데 쌍당 후보 비율이 거의 두 배가 됐다.**
→ R020 의 후보→중복 전환율(약 50%)을 적용하면 손실률 **8~9%** 로 추정된다(★ 추정).

#### 3-4. ★ `acceptedAnswers` — 표본을 직접 읽었다

R020 의 변형 **161개를 전부 읽었다.** 대부분 타당하다 —
사람 이름의 성(채플린·큐브릭), 통용 명칭(숭례문/남대문, 제주도), 한자어·고유어 짝(횡격막/가로막), 약어(IPO·ESS).

★ 브리핑이 짚은 `조기 ← 조기 게양` 은 **불필요한 확장이 맞다.**
다만 더 긴 표기를 인정하는 쪽이라 **플레이어에게 해가 되지는 않는다.**
★ 같은 부류가 6개 남짓이다 (`단편 애니메이션 ← 단편`, `의무 ← 의무 규정`, `광물 ← 핵심광물`).

★★★ **진짜 결함은 다른 데 있었다.** R021 에서 **정규화하면 대표 정답과 같아지는 변형 28개**가 나왔다.
`정지궤도 ← 정지 궤도` 처럼 띄어쓰기만 다른 것으로, 넣어도 판정이 바뀌지 않는다.
→ 전부 제거하고 **적재 게이트에 검사를 넣었다** (D-099). ★ DB 에는 아직 0개였다.

---

### 4. 작업 D — ★★★ 2회차 파일럿

★ 소분류 5개를 성격이 다르게 골랐다 — 생물(`animals/1`) / 장소(`world-geo/1`) /
유물·나라(`kr-history/1`) / 개념(`chemistry/2`) / 사건(`olympic/1`).

★ 프롬프트를 새로 매겼다 — `seed-r2-v1`, `question-r2-v1`. **v2 는 그대로 두었다.**
★★ 핵심 설계: **새 대상을 찾지 않고 1회차에서 이미 쓴 대상을 다시 쓴다.**

#### ★★★ 결과 — 방식은 되지만, 되는 조건이 있다

| | 건수 | 1회차 대비 접근성 |
|---|---|---|
| 답이 1회차와 **같은** 경우 | 24 | **24건 모두 유지** |
| 답이 **달라진** 경우 | 10 | ★ 5건 하락 |

★★ 답이 달라졌다는 것은 **대상이 실질적으로 바뀌었다**는 뜻이다.
`질소`(접근성 4)를 물으려다 `하버-보슈법`(접근성 2)을 묻게 된 것이 그 예다.

★ 중복도 같은 방향이었다 — 답이 같은 24건은 **전부 1회차 짝과만** 걸렸고,
답이 달라진 쪽에서 **의도치 않은 진짜 중복 3건**이 나왔다.

→ **D-098** 로 정리했다. 소분류별 2회차 수확량은 생물 8/12, 장소 8/12, 유물 5/12, 사건 2/10, 개념 1/12.

---

### 5. 남은 것

| # | 무엇 |
|---|------|
| C22 | ★★ 판정되지 않은 8쌍 (R020 잔여) |
| C25·C26 | ★★ R021 701건 적재 여부 / 후보 231쌍 판정 |
| C27·C28 | 2회차를 언제 시작할지 / 짝을 중복 검사에서 면제할지 |
| C29 | 남은 138개를 넓이 순으로 섞어 배분할지 (Q-95) |

---

## 2026-09-21 — R019 695건 적재 + 표기 변형 정리 + 규모 확장 2차 (R020)

### 0. 이번 라운드 방침

★ `questions` 쓰기와 마이그레이션은 허용. ★ 서버 기동·종료와 ui-check 는 하지 않았다.
★★ **작업 C(규모 확장 2차)의 결과는 적재하지 않았다** — 지시가 "파일로만 쌓아라" 였다.

작업 순서는 지시대로 A → B → C 로 고정했다. 순서를 지킨 덕에
**한도(Gemini 429)에 걸렸을 때 A·B 는 이미 끝나 있었다.**

---

### 1. 작업 A — R019 결과 적재

```
R019 생존 695건 → 알 가치 1~2 인 12건 제외 → 683건 적재
활성 문제  693 → 1,374건
채운 소분류 247 → 261개 (297개 중)
무결성 결함 0
```

★ 12건을 뺀 것은 건우 확정(C16)이다. 뺀 12건은 지우지 않고 격리했다 — 사유가 남아야 한다.

---

### 2. 작업 B — 표기 변형 정리 (★★ 220건)

#### B-1. 제거 대상을 먼저 목록으로 뽑았다

★ 지시가 **"220건을 한 번에 지우지 마라. 표본을 직접 읽어 확인하라"** 였다.
★★ **그 지시가 실제로 사고를 막았다.**

4글자 이하 표본을 손으로 읽다가 **분류기가 틀린 것을 4건 찾았다.**

```
모델 T      ← 포드 모델 T       한국어 변형인데 라틴 문자 'T' 때문에 영문 원어로 잡혔다
모델 T      ← T형 포드           같은 이유
몽키 D. 루피 ← 몽키 D 루피        같은 이유
하임리히법   ← 하임리히 manoeuvre  한국어가 섞여 있다
```

→ ★ `classifyVariant()` 에 **한글이 들어 있으면 한국어 변형으로 본다**는 조건을 넣었다.
→ ★ 약어도 마찬가지였다. 첫 판은 `DDoS`·`LoL` 까지 지울 뻔했다 — 둘 다 **사람이 실제로 치는 표기**다.

#### B-1 결과

```
제거한 변형 359개 (문제 220건)
백업        data/pipeline/audit/r020-removed-variants.json
감사 foreignVariant  260 → 0
```

#### B-2. ★★ 지시의 전제가 사실과 달랐다 — 그대로 따르지 않고 보고한다

지시: *"변형 때문인 4건(db:49·92·203·228)은 B-1 로 변형이 빠지면 **자동으로 해소된다.** 확인만 하라"*

★★ **확인해 보니 그렇지 않았다.** 문제의 변형 4개가 **전부 한국어**였다.

```
db:49  음절    ← 글자      한국어
db:92  에도 막부 ← 에도      한국어
db:203 남원시  ← 남원      한국어
db:228 윷놀이  ← 윷        한국어
```

★ 그런데 B-1 은 **"한국어 변형은 건드리지 마라"** 고 못박고 있다. 두 지시가 부딪힌다.
★ B-1 을 돌린 뒤 감사를 다시 돌려 **4건이 모두 그대로 남아 있는 것**을 확인했다.

→ ★★ 프롬프트가 금지하는 **다른 조항**(정답보다 넓은 상위 개념 / 불필요한 축약 —
`빈센트 반 고흐 → 고흐` 와 같은 갈래)을 근거로 떼었다. 근거와 함께
`data/pipeline/audit/r020-removed-korean-variants.json` 에 남겼다.

★ 대표 정답이 그대로 드러난 2건(`db:33` 무궁화 / `db:121` 5)은 지시대로 **`is_active` 를 내렸다.** 지우지 않았다.

```
감사 expose 1(+실제 의심 5) → 0
```

#### B-3. 교체 9건 — ★ 하나씩 읽고 4건만 동의했다

지시가 *"판정이 틀렸을 수 있다. 아니라고 판단되면 그대로 두고 근거를 적어라"* 였다.

- ★ **9건이 아니라 8건이었다.** `football/1#011` 은 같은 대조인데 판정이 엇갈렸다(xr3 keep=a / db14 keep=b).
- ★ 읽어 본 8건 중 **4건에 동의**해 바꿔 끼웠다. 나머지 4건은 근거를 적고 그대로 두었다.
- ★ 되돌리기 위해 `scripts/seeds-restore.mjs` 를 새로 만들었다 (`seeds-discard.mjs` 의 역).

#### B-4. ★★ 규칙을 프롬프트에서 코드로 옮겼다 → D-094

★ 220건이 나온 진짜 원인은 모델이 아니라 **적재가 규칙을 확인하지 않은 것**이다.
→ `pipeline/lib/answer-rules.mjs` 를 만들고 **감사와 적재가 같은 구현을 쓰게** 했다. 유닛 13케이스.

---

### 3. 작업 C — 규모 확장 2차 (60개 소분류)

```
소분류 60 / 소재 685 → 문제 677 성공(거절 8) → 격리 21 → ★ 생존 656건
손실률 4.2%   (0.5 → 3.1 → 3.5 → 4.2)
```

#### ★★★ 상한 12 / 하한 없음이 실제로 작동했다 → D-096

| | R019 | **R020** |
|---|---|---|
| 소분류당 평균 소재 | 12.0 | **11.4** |
| 12 전에 멈춘 소분류 | 0 | **21개** |
| ★★ 알 가치 1~2 | **12건** | ★★ **0건** |
| 알 가치 평균 | 4.19 | **4.66** |

★ 멈춘 사유는 소분류마다 `shortfallReason` 에 적었다. 성격이 뚜렷하게 갈린다 —
**시간이 지나면 답이 바뀌는 것**(인구 순위·발전 비중·구단 기록),
**이름만 묻고 끝나는 것**(개별 수종·개별 전투·음식 이름),
**아는 사람만 아는 것**(개별 작품의 수록곡·배역·설정).

#### ★ 규칙 검사에서 내가 만든 결함 11건을 잡아 고쳤다

★★ `world-language/2`(라틴어·그리스어 어근) 6건이 한 원인이었다 —
**어근의 예시를 한글 음차로 들면 정답이 그대로 드러난다.**

```
(고치기 전) 텔레비전·텔레폰·텔레스코프에 공통으로 든 … 어근은?   → 텔레   ★ 드러난다
(고친 뒤)   먼 곳의 영상을 받아 보는 장치나 먼 곳의 사람과 말하는
            장치의 영어 이름 앞머리에 공통으로 붙는 … 어근은?      → 텔레
```

★ 나머지 5건도 질문만 고쳤다. **정답은 바꾸지 않았다.**

#### ★★ 판정 6쌍이 조용히 빠진 것을 발견했다 → D-095

후보 66쌍 중 60쌍만 판정된 채 `[요약] same 30 / different 30` 이 찍혔다.
★ 마지막 묶음이 실패했는데 **출력에 아무 표시가 없었다.**
★★ 빠진 6쌍 중 3쌍은 정답 문자열이 DB 와 **완전히 같았다**(`웨스트엔드`·`토니상`·`커튼콜`).

→ 판정 스크립트가 `unjudged` / `skippedChunks` 를 남기도록 고쳤다.
→ ★ 다시 돌리려 했으나 **Gemini 429** 로 막혔다. 규칙대로 재시도하지 않고 C22 로 올렸다.

---

### 4. ★ 실수 하나 — 즉시 되돌렸다

문법만 확인하려고 `seeds-dupe-judge.mjs` 를 `import()` 했는데,
★ 이 스크립트는 **최상위에서 바로 실행된다.** 인자가 없어 기본값 `r017` 로 돌아가
`data/pipeline/dedupe/r017-judged.json` 을 덮어썼다.

→ ★ 커밋 전이었으므로 `git checkout` 으로 **즉시 원복**했다. 손실 없다.
→ ★ 이후로는 `node --check` 만 쓴다.

---

### 5. 남은 것

| # | 무엇 | 어디 |
|---|------|------|
| C21 | R020 656건 적재 여부 | 13-PENDING-CHECKS |
| C22 | ★★ 판정되지 않은 6쌍 — **적재 전에 반드시** | 〃 |
| C23 | 판정이 "신규가 낫다" 고 본 9건 | 〃 |
| C24 | 숫자 정답의 라운드 안 충돌에 D-090 을 적용할 것인가 | 〃 |
| C17 | 손실률 곡선(4.2%)을 근거로 남은 소재 수 | 〃 / Q-94 |

★ 남은 소분류는 **138개**다 (브리핑의 "237개" 는 R017·R018 을 빼먹은 수다).

---

## 2026-09-18 — 387건 적재 + 기존 전수 감사 + 규모 확대 1차 (R019)

### 0. 이번 라운드 방침 — ★ 조건이 바뀌었다

★★ 건우가 게임 동작을 확인하고 **적재를 승인했다.** 그래서 이번 라운드에는
`questions` 쓰기와 마이그레이션이 허용되었다. ★ 서버 기동·종료와 ui-check 는 여전히 하지 않았다
(건우가 브라우저를 열어 둘 수 있고, 재시작하면 세션이 끊긴다).

★ 작업 순서는 지시대로 A → B → C → D 로 고정했다.

---

### 1. 작업 A — 387건 적재

**★★ 적재 직전에 카테고리 트리와 DB 가 어긋난 것을 발견했다.**

```
DB 잎 296개  vs  트리 297개        →  L3:religion#6 이 DB 에 없다
이름 불일치 4건   L3:kr-tv#4 / L3:religion#4 / L3:religion#5 / L3:esports#4
```

★★ **이것이 왜 위험한가** — `pipeline-load.mjs` 는 **키로만** 맞춘다.
그대로 적재했다면 R018 의 `religion/5` 문항이 화면에 "종교 의식·상징" 으로 보이는 잎에
**조용히** 들어갔을 것이다. 오류도 나지 않는다.

→ 어긋난 잎에 붙은 문항이 하나도 없음을 먼저 확인하고, `migrations/0006_categories_resync.sql` 을 만들어 적용했다.

| | 결과 |
|---|---|
| 적용한 마이그레이션 | `0005_seed_gen_source` / `0006_categories_resync` |
| 적재 | **387건** (r017 199 + r018 188) |
| 활성 문제 | 306 → **693건** |
| 채운 소분류 | **262개** |
| 무결성 결함 | **0** |
| 프롬프트 버전 기록 | v1 199건 / v2 188건 |

★ 같은 명령을 한 번 더 돌려 **멱등**임을 확인했다 (`(source_id, source_ref)` UNIQUE).
★ 소분류 안에서 정답이 겹친 것은 R017 에서 일부러 살린 `우루과이` 한 쌍뿐이었다.

---

### 2. 작업 B — 기존 문항 전수 규칙 감사 (Q-90)

`scripts/db-rule-audit.mjs` 를 새로 만들었다. ★★ **DB 는 읽기만 한다. `is_active` 를 하나도 내리지 않았다** (지시).

★ `shared/dist` 의 `normalizeAnswer()` / `generateHint()` 를 그대로 쓴다. 다시 만들지 않았다.

| 검사 | 건수 | 비고 |
|------|------|------|
| ★★ 정답 노출 (낱말 경계까지) | **1** | db:228 윷놀이 — 질문에 '윷' 이 낱말로 들어 있다 |
| ★ 노출 의심 (문자열만) | 8 | ★★ 사람이 보니 **6건이 진짜 노출**, 3건은 오탐 |
| 힌트 없음 | 29 | 전부 한 글자 정답. 규칙 위반은 아니다 |
| 긴 정답 | 6 | |
| 시간 의존 의심 | 7 | 전부 오탐이었다 |
| ★★ **외국어·한자 표기 변형** | **260** | ★ `gemini-gen` 220/253 = **87%** / `seed-gen` 4/387 = 1% |
| 변형 3개 이상 | 110 | 그중 gemini-gen 97건 |

**★★ 가장 중요한 발견** — 진짜 노출 6건 가운데 **4건이 표기 변형 때문**이었다.
`에도 막부` 의 변형 `에도`, `남원시` 의 변형 `남원` 이 질문에 그대로 들어 있는 식이다.
→ ★ **변형이 많을수록 그중 하나가 질문에 들어갈 확률이 올라간다.** 13-PENDING-CHECKS 의 C15·C19 로 올렸다.

★ 감사 중에 오탐 하나를 잡아 검사기를 고쳤다 — "아이다"(오페라)가 `이다` 어미로 걸렸다.
어미 검사를 다섯 글자 이상일 때만 하도록 바꿨다.

---

### 3. 작업 C — 프롬프트에 Q-91 기준 반영

★ 확정 문구를 **생성 쪽과 판정 쪽에 같은 문장으로** 넣었다.

```
★★★ 다만 그 문제를 맞히게 해 주는 지식이 같다면 뽑지 마십시오.
  ★★ 같은 소재입니다 — 쿠베르탱 (오륜기 도안 / 근대 올림픽 창시)
  ★★ 서로 다른 소재입니다 — 은 (금메달 몸체 / 원소 기호 Ag), 우루과이 (1950 / 1930)
  ★★ "대상이 같은가" 로 판단하지 마십시오.
```

- `pipeline/prompts/seed-v2.md` (신규. v1 은 남겼다)
- `pipeline/src/dedupe-llm.ts` 의 판정 기준 머리글

---

### 4. 작업 D — 규모 확대 1차 (60개 소분류 × 12)

★ 소재를 **전부 만든 뒤** 문제를 만들었다 (R018 방식 그대로).

| | 결과 |
|---|---|
| 소분류 | **60** (한국 9 / 인문·사회 11 / 자연과학 9 / 기술·의학 6 / 문화·예술 10 / 스포츠·게임 7 / 생활·상식 8) |
| 소재 | 요청 720 / 실제 **720** (100%) — 미달 소분류 없음 |
| 나열한 후보 | 1,606개 → 선택 720 (**44.8%**) |
| ★ 남은 쓸 만한 것 | **588개** ← 상한 추정의 근거 |
| 문제 | ok **710** / 거절 **10** |
| ★ 격리 (중복) | **15** |
| **생존** | **695건** |

**★★ 거절 10건의 성격이 R018 과 다르다.**
R018 의 거절은 "소재가 카테고리에 맞지 않는다" 였는데,
R019 는 **10건 중 6건이 "같은 라운드의 다른 소분류와 답이 같다"** 였다 → D-090.

```
심폐소생술 / 자동심장충격기 / 골든타임   재난·안전 수칙  vs  응급처치
고름                                     의류 명칭       vs  전통 의식주
지퍼                                     의류 명칭       vs  상표가 된 상품명
황도 12궁                                별자리·십이지   vs  별·별자리
```

★ 나머지 4건은 소재 자체가 문제로 성립하지 않는 것이었다
(속설뿐인 유래 / 유일한 답이 없는 경향 / 소분류 경계 위반).

---

### 5. ★★ 세 가지 실측 (지시 D-3·D-4·D-5)

#### (1) 손실률 곡선

| | R017 | R018 | **R019** |
|---|---|---|---|
| 소재 | 200 | 194 | **720** |
| 손실률 | 0.5% | 3.1% | **3.5%** |
| 대조 대상 | 306 | 505 | **693** |

★★ **곡선이 완만해졌다.** 0.5 → 3.1 은 여섯 배였는데 3.1 → 3.5 는 13% 상승이다.
→ Q-94 로 올렸다.

#### (2) 품질 바닥 — ★ 알 가치 1~2 가 **처음** 나왔다

| | R017 | R018 | **R019** |
|---|---|---|---|
| 난이도 평균 | 3.04 | 3.24 | **2.64** |
| 알 가치 평균 | 3.93 | 3.76 | **4.15** |
| **알 가치 1~2** | 0 | 0 | **12건 (1.7%)** |

★ 12건은 소재가 소진된 소분류의 끝자락에서 나왔다 (`쿠키 영상` / `오프닝` / `리스폰` / `미리보기` …).
★★ **12건을 채우려고 밑바닥을 긁은 결과다.** → Q-93 으로 올렸다.

#### (3) 생성자 ↔ 판정자 일치율

| | R017 | R018 | **R019** |
|---|---|---|---|
| 후보 쌍 | 5 | 11 | **35** |
| 일치율 | 100% | 64% | **46%** |

★★ **불일치 19건의 성격이 중요하다 — 전부 라운드 간·DB 대조였다.**
라운드 안 후보는 1쌍(`미르`)뿐이었고 그것은 양쪽 다 `different` 로 일치했다.
→ ★ 생성 세션은 라운드 안을, 판정 단계는 밖을 맡는다. **결함이 아니라 역할 분담이다** (Q-92).

---

### 6. 고친 것

| 무엇 | 왜 |
|------|-----|
| ★★ 중복 판정을 묶음으로 나눴다 | **35쌍을 한 번에 물었더니 세 모델 모두 응답이 잘렸다.** `maxOutputTokens` 4096 초과. 모델이 아니라 한도 문제였다 → D-089 |
| ★ 정답 노출 4건 | `seeds-check` 가 잡았다. 적재 전이고 내가 만든 것이라 직접 고쳤다 (질문 4건 / 정답 2건) |
| ★ 가운뎃점 정답 4건 | `4·19 혁명` 은 자판으로 칠 수 없다. 마침표 표기를 복수 정답에 더했다 → D-092 |
| ★ 어미 검사 오탐 | "아이다" 가 `이다` 어미로 걸렸다. 다섯 글자 이상일 때만 검사한다 |

### 7. 남은 것

- ★★ **R019 695건은 적재하지 않았다.** 지시대로 파일로만 쌓았다 → C16
- ★★ 감사에서 나온 진짜 노출 6건 — **찾기만 했다.** `is_active` 를 내리지 않았다 → C15
- ★ `gemini-gen` 표기 변형 220건 → C19
- ★ 판정이 "신규가 낫다" 고 본 9건의 교체 여부 → C20
- ★ 남은 소분류 **237개** (297 − 60)

---

## 2026-09-17 — 인명 표기 개정 + 좁은 소분류 파일럿 2회차 (R018)

### 0. 이번 라운드 방침

★ R017 과 같다. 다른 세션이 브라우저로 테스트 중이라 게임 트랙을 건드리지 않았다.
서버·ui-check·`questions` 쓰기·마이그레이션 실행을 전부 하지 않았다. DB 는 읽기만 했다.

### 1. ★★ 인명 표기 개정 (Q-85 확정)

프롬프트 B v1 이 두 기준을 함께 적었고 그것이 어긋났다 —
"가장 자연스럽게 치는 표현" 과 "풀네임이 기본" 이 인물마다 갈렸다.
R017 은 예시 목록을 근거로 풀네임을 택했고, 그래서 "바흐" 를 친 사람이 오답이 되는 위험이 생겼다.

★ 건우 확정: **한국에서 그 인물을 부를 때 실제로 쓰는 형태**를 대표로 한다. 갈리면 짧은 쪽.
→ `pipeline/prompts/question-v2.md` (★ **인명 절 하나만** 고쳤다. v1 은 남겼다)

| | 건수 |
|---|---|
| 인명이 정답인 문항 | 40 |
| ★ 바꾼 것 | **21** (바흐·모차르트·쇼팽·러더퍼드·라부아지에·히딩크·쿠베르탱 …) |
| 그대로 둔 것 | 19 (마리 퀴리·벤 존슨·한국 인명·신화 인물 …) |

★★ **표기만 바꾸지 않았다.** 짧아진 정답이 질문에 노출되는지, 힌트가 정답과 같아지는지를
다시 검사했다 (`scripts/r018-apply-name-revision.mjs`). 문제 0건.
★ 옛 표기는 `question.answerRevision` 에 남겼다.

### 2. ★★ 인물 배정 규칙 (Q-87 확정)

R017 의 유일한 중복이 **소분류를 넘어선 것**이었다 (김홍도).
→ 건우 확정: **인물은 장르·분야 소분류가 맡는다. 시대 소분류가 맡지 않는다.**
단 그 인물이 **역사적 사건의 주체**일 때는 시대 소분류가 맡는다.

★ `pipeline/src/categories.ts` 의 경계 설명을 고쳤다. ★★ **바로 그 문장이 중복의 원인이었다** —
"인물·유물·문화유산·사건을 **모두** 시대 소분류에 넣는다" 를 "사건·제도·정책·유물을" 로 바꿨다.

★ R017 200건을 전수 점검했다 (`_assignment-review.json`) — 위반 1 / 예외 허용 7 / 경계선 4.
경계선 4건은 정답이 인물이 아니라 저술·작품·사물이라 Q-89 로 올렸다.

### 3. ★★ 좁은 소분류 파일럿 — 고갈 지점 실측

R017 은 넓은 곳만 골랐다. 이번에는 **일부러 좁은 곳만** 20개 골랐다.
"좁다" 의 기준을 셋으로 정하고 근거를 밝혔다 — 닫힌 목록 / 대상 수가 적음 / 한국에서 알려진 범위가 좁음.

★★ **예상이 절반 이상 빗나갔다.** 20개 중 정말 좁은 곳은 5개뿐이었다.

```
정말 좁았다 (남은 쓸 만한 것 2~3개)
  board-game/5(퍼즐) kr-tv/4(라디오) calendar/4(절기) daily-rule/4(신고번호) kr-screen/4(독립영화)
좁지 않았다 (10~18개 남았다)
  math/4 music-theory/1 design-photo/5 transport/4 theatre/4 symbols/2 …
```

★ 닫힌 목록으로 보였던 교통 표지·악보 기호·수학 기호가 실제로는 대상이 수십 개였다.
★ 반대로 `kr-tv/4` 는 대상이 적어서가 아니라 **경계 조건**(현재 방송 중인 것 금지) 때문에 좁았다.

★ `remainingUsable` / `estimatedCeiling` 을 소재 파일에 새로 넣었다.
R017 은 "남은 364개가 전부 쓸 만한지 확인하지 않았다" 고 스스로 밝혔는데, 그 구멍을 메운 것이다.

### 4. ★★ 중복 대조를 3방향으로 넓혔다

R017 은 두 방향만 쟀고, **소분류 사이 중복을 잴 수 없다**고 스스로 적었다.
→ `seeds-check.mjs --against <round>` 로 라운드 간 대조를 더했다.

| 방향 | 전체 쌍 | 후보 | 실제 중복 |
|------|---------|------|-----------|
| 라운드 안쪽 | 18,528 | 1 | 0 |
| ★ r017 대조 | 38,407 | 4 | **★ 1** |
| 기존 DB | 60,988 | 6 | 4 |

★ r017 대조에서 나온 1건(쿠베르탱)은 **두 방향만 쟀다면 영영 못 찾았을 것이다.**

★★ 그리고 판정에서 처음으로 **생성 세션과 Gemini 의 기준이 갈렸다** — 11쌍 중 7쌍만 일치.
불일치 4쌍은 전부 Gemini 가 `same`, 생성 세션이 `different` 였다. → Q-91 로 올렸다.

### 5. ★ 소재와 문제를 두 단계로 나눴다

R017 은 거절이 0건이었는데, 소재와 문제를 같은 세션이 연달아 만들었기 때문이다.
→ `seeds-ingest`(소재만) + `seeds-attach`(문제 붙이기)로 쪼갰다.

★ 이번 라운드는 세션을 실제로 나누지는 않았지만 **순서를 나눴다** — 20개 소재를 전부 만든 뒤 문제로 넘어갔다.
★★ 그러자 **거절이 처음으로 나왔다** — `energy/4#010`(그린워싱)이 소분류 경계를 벗어났다.
★ 다만 1건은 표본이 너무 작다. 실제 거절률은 세션을 나눠 돌려야 안다.
절차는 `docs/14-GEN-SESSION.md` 에 적었다.

### 6. ★ 적재 코드 정비 (실행하지 않음)

- `pipeline-load.mjs --round <round>` — `generated/<round>/` 를 읽는다
- ★ `--round` 를 주면 `approved/` 는 **아예 읽지 않는다.** 두 경로를 섞지 않는다
- ★ 격리·pending 은 코드가 건너뛴다. 소분류 리프를 못 찾으면 조용히 넘기지 않고 사유를 남긴다
- `migrations/0005_seed_gen_source.sql` 을 **작성만** 했다. 적용하지 않았다
- ★★ 그래서 지금 `--round` 로 돌리면 "sources 에 seed-gen 이 없다" 며 **거부한다.** 확인했다

★ 기존 63건(시드 53 + 외부 공개 문제집(지금은 안 씀) 10) 재배정 스크립트를 점검했다 —
**없다.** `pipeline-remap-subs.mjs` 는 이름이 비슷하지만 파일 배치(JSON)만 고친다.
저장소 전체에 `questions.category_id` 를 UPDATE 하는 코드가 없음을 확인했다.

### 7. 고친 잠복 결함 두 가지

- `seeds-check.mjs` / `seeds-stats.mjs` 가 **메타 파일(`_*.json`)을 문제 파일로 읽으려 했다.**
  ★ R017 에서는 메타 파일을 검사 실행 **뒤에** 만들어서 드러나지 않았다
- 두 스크립트가 **격리된 문항을 집계·후보에 넣고 있었다.** 격리는 R018 에서 생긴 개념이다

★ 스크립트 이름을 라운드 중립으로 바꿨다 (`r017-*.mjs` → `seeds-*.mjs`).
라운드마다 쓰는 도구인데 이름에 라운드가 박혀 있으면 다음 라운드에서 헷갈린다.

### 8. 검증

- `npx tsc -b pipeline` 통과. ★ `shared/dist` 는 건드리지 않았다
- `seeds-check.mjs r017` / `r018 --against r017` — 정답 노출 0 / 힌트-정답 동일 0
- `seeds-dupe-judge.mjs r018` — Gemini 11쌍 판정. 호출 1회 성공 (429 0회)
- `pipeline-load.mjs --round r017,r018 --dry-run` — ★ 읽기는 되고 **소스가 없어 거부**한다 (의도한 동작)
- ★ 게임 트랙 테스트는 **돌리지 않았다.** 다른 세션이 브라우저 테스트 중이었다

### 9. 남은 것

- ★★ **DB 적재 387건** — 승인 대기 (13-PENDING-CHECKS C1)
- ★ `migrations/0005` 적용 — 적재의 선행 조건 (C14)
- ★ 소분류당 목표를 10 → 12 로 올릴지 (C10). ★ 10이면 약 2,900건으로 3,000에 못 미친다
- ★ Q-89(작품 배정) / Q-90(기존 결함 문항) / Q-91(같은 답 다른 지식)
- ★ Sonnet 역검증 — 387건이 기다린다

---

## 2026-09-16 — 문제 데이터 생성 파이프라인 재구축 + 파일럿 200건 (R017)

### 0. 이번 라운드 방침

★ 건우가 다른 터미널에서 브라우저 테스트 중이었다. 그래서 **게임 트랙을 건드리지 않았다.**
서버를 띄우지 않고, `ui-check` 를 돌리지 않고, `questions` 테이블에 쓰지 않고, 마이그레이션도 돌리지 않았다.
★ DB 는 **읽기만** 했고, 생성 결과는 **파일로만** 쌓았다. 적재는 승인 후 다음 라운드다.

### 1. ★★ 구조 전환 — 왜 갈아엎었나

R012 실측에서 두 모델에게 같은 카테고리로 100건씩 만들게 했더니
**정답이 겹치는 쌍이 38%** 나왔다. 겹친 것은 전부 그 분야의 대표 소재였다.

★★ **다양성의 병목이 문장 표현이 아니라 소재 선택이었다.**
카테고리만 주는 한 프롬프트를 고쳐도, temperature 를 조절해도 같은 소재로 돌아온다.

→ 생성을 두 단계로 나눴다. `소분류 → 소재(seed) 여러 개 → 소재당 문제 1개` (D-077).
★ 소재가 기록으로 남으므로 **다음 생성에 금지 목록으로 넣을 수 있다.** 이것이 핵심이다.

### 2. 만든 것

| 무엇 | 어디 |
|------|------|
| ★★ 프롬프트 A (소재 목록 생성) | `pipeline/prompts/seed-v1.md` — 건우 확정본 그대로 |
| ★★ 프롬프트 B (문제 생성) | `pipeline/prompts/question-v1.md` — 건우 확정본 그대로 |
| ★ 소분류 식별자 | `pipeline/lib/subid.mjs` — `"kr-language/1"`. ★ 소분류 이름을 파일명으로 쓰지 않는다 |
| ★★ 소재 저장소 | `pipeline/lib/seedstore.mjs` + `data/pipeline/seeds/` (D-080) |
| ★ 기존 정답 → usedAnswers | `scripts/seeds-init-from-db.mjs` (DB 읽기만) |
| ★★ 프롬프트 A 입력 조립 | `scripts/seeds-banlist.mjs` — ★ 금지 목록이 실제로 들어갔는지 눈으로 본다 |
| ★ 배치 반영 (중단·재개) | `scripts/seeds-ingest.mjs` — ★ 형식 검사에서 어긋나면 예외를 던진다 |
| ★ 규칙 검사 + 후보 추리기 | `scripts/r017-check.mjs` — API 0회 |
| ★★ 중복 판정 | `scripts/r017-dupe-judge.mjs` — 후보만 Gemini 에게 (생성은 Opus) |
| ★ 파일럿 집계 | `scripts/r017-stats.mjs` |
| ★ 저장소 설명 | `data/pipeline/seeds/README.md` |

### 3. 파일럿 — 소분류 20개 × 소재 10개 = 200건

★ 대분류 7개를 고르게 담았다 (한국 3 / 인문사회 3 / 자연과학 3 / 기술의학 3 / 문화예술 3 / 스포츠 3 / 생활 2).
★ 20개 **전부** 기존 문제가 1~2건씩 들어 있는 소분류로 골랐다 — 금지 목록이 실제로 작동하는지 봐야 했다.

| 지표 | 값 |
|------|-----|
| 소재 요청 대비 생성 | 200 / 200 (100%). 미달 0개 |
| 문제 생성 성공 | 200 / 200 (100%). `ok:false` 0건 |
| ★★ 생성분 안에서 정답이 겹친 쌍 | **★ 0쌍** (19,900쌍 전수 중) |
| 기존 306건과의 후보 | 63,200쌍 → **5쌍** (0.008%) |
| ★ 그중 실제 중복 | **1쌍** (Gemini 판정 `same` 확신 1.0) |
| `acceptedAnswers` 빈 배열 | 178 / 200 (89.0%) |
| 알 가치 1~2 | 0건 (평균 3.93) / 난이도 4 이상 29% (평균 3.04) |

### 4. ★★ 이번 라운드에서 가장 값진 실측 — 중복 1건이 **소분류를 넘어서** 났다

```
신규  한국 > 한국사 > 조선 후기
      '씨름', '서당', '무동' 같은 그림으로 조선 후기 서민들의 일상을 익살스럽게 담아낸 화가는?

기존  문화·예술 > 미술·화가 > 한국·동양 미술   (db:196)
      '씨름', '서당', '무동' 등 조선 후기 서민들의 생생한 삶의 모습을 담은 풍속화를 많이 남긴 화가는?
```

★★ **소분류별 금지 목록으로는 원리상 막을 수 없다.** 두 문제가 다른 소분류에 있기 때문이다.
★ 4차 단계(LLM 전역 판정)가 왜 필요한지를 실제로 보여 줬다.
★ 그리고 카테고리 트리의 오래된 문제이기도 하다 — 조선 후기 화가는 시대 축에도 장르 축에도
**합법적으로** 들어간다. 어느 소분류가 맡을지 정하지 않으면 또 난다 (Q-87).

### 5. ★ 격리 설계가 값을 했다

질문에 정답이 노출됐는지 검사할 때 **부분 문자열 포함만으로 자동 탈락시키지 않았다** (D-081).
낱말 경계로 `expose`(실제 노출)와 `exposeSuspect`(격리)를 갈랐다. 격리된 2건 —

```
오탐   정답 "은"(원소)  →  질문의 조사 "…것은 무엇인가요?" 에 걸렸다
진짜   정답 "소한"      →  질문에 "소한이네" 로 정답이 그대로 적혀 있었다.
                          게다가 "둘 중 어느 절기인가" 라고 물어 두 후보를 다 적어 버렸다
```

★ 자동 판정으로는 이 둘이 **똑같이 생겼다.** 자동 탈락이었다면 앞의 것을 잃었을 것이고,
격리가 없었다면 뒤의 것이 그대로 나갔을 것이다. → 뒤의 것은 질문을 고쳤다.

### 6. ★ 중간에 드러난 결함 하나 — Gemini 요청이 20분간 돌아오지 않았다

`fetch` 에 제한 시간이 없어서, 응답이 오지 않는 요청 하나가 파이프라인 전체를 멈췄다.
★★ 더 나쁜 것은 **3+6+12+24초 재시도 사다리가 무의미해진다**는 점이다 — 첫 시도에서 영영 기다린다.

→ `AbortSignal.timeout(LIMITS.requestTimeoutMs)` 를 걸었다. 기본 120초 (D-082).
★ 재실행에서 `3.7-flash` 가 TimeoutError → 503 → 503 으로 포기하고 `3.6-flash` 로 내려가
1회에 성공했다. **체인이 의도대로 동작했다.**

### 7. 정리 (작업 D)

★ 옛 생성 경로를 **지우지 않고 비활성화**했다.
`pipeline/src/gen-prompt.ts` 에 배너를 달고,
`pipeline-bulk.mjs` / `pipeline-generate.mjs` / `pipeline-compare-gen.mjs` 에 `--legacy` 가드를 넣었다.
★ 근거: 기존 253건이 그 경로로 만들어졌고, 새 구조가 더 나쁘면 되돌아와야 한다.

### 8. 검증

- `npx tsc -b pipeline` 통과. ★ `shared/dist` 는 건드리지 않았다 (mtime 확인)
- `node scripts/r017-check.mjs r017` — 정답 노출 0 / 정규화 충돌 0 / 힌트-정답 동일 0
- `node scripts/r017-dupe-judge.mjs r017` — Gemini 판정 5쌍, 생성 세션 판정과 **5/5 일치**
- ★ 게임 트랙 테스트(`npm test` / `ui-check` / 봇)는 **돌리지 않았다.** 건우가 브라우저 테스트 중이었다

### 9. 남은 것

- ★★ **DB 적재** — 건우 승인 대기 (13-PENDING-CHECKS C1)
- ★ Sonnet 역검증 (Q-81) — R017 지시 범위 밖이었다. 다음 라운드
- ★ 판단 필요 4건 — Q-85(인명 표기) / Q-86(소재=정답 79.5%) / Q-87(중복 1건) / Q-88(소분류당 목표)
- ★ `pipeline-load.mjs` 가 `generated/<round>/` 형식을 읽도록 맞추는 작업

---

## 2026-09-15 — Phase 6 마스킹 / Phase 4 결과 화면 / Phase 7 한 화면 (R016)

### 0. 이번 라운드 방침 — 사람 확인이 필요 없는 일을 최대한 한다

건우: "지금 테스트할 시간이 없는데 ★ **이번 주 토큰은 빨리 다 쓰고 싶다.**
내가 확인해야 할 사항은 따로 정리하는 것으로 하고 ★★ 내가 확인 안 해도 되는,
당장 진행이 가능한 것들을 최대한 먼저 시켜라. **테스트는 마지막에 한 번에 하고 싶다.**"

→ ★ 확인 대기 항목을 [13-PENDING-CHECKS.md](13-PENDING-CHECKS.md) 로 모았다 (신설).
  ★ R014·R015·R016 의 항목을 합치고, 중복을 정리하고, A급/B급으로 나눴다.

★★ **Phase 6 을 Phase 4 보다 먼저 했다** (건우 판단).
  ★ 근거: 마스킹이 없는 동안 **규칙이 깨진 채로 돌고 있었다.**
    경험자가 채팅에 정답을 쓰면 그대로 보이고 다른 사람이 베낄 수 있었다 (Q-35).

### 1. Phase 6 — 경험 시스템 / 정답 마스킹

| 무엇 | 어디 |
|------|------|
| ★★ `maskAnswers` 구현 (16케이스) | `shared/src/mask.ts` — Phase 0 의 스텁을 채웠다 |
| ★ `buildNormalizedIndex` 에 `mapEnd` 추가 | `shared/src/normalize.ts` |
| ★★★ 마스킹 파이프라인 (판정과 분리) | `server/src/socket/index.ts` — `maskForBroadcast` |
| ★ 경험자 목록에 색 싣기 | `server/src/game/question.ts` / `rooms/snapshot.ts` |
| ★ 마스킹 칩 렌더 | `client/src/ChatText.tsx` (신규) |

★★ **가장 중요한 것은 분리다** (D-073). 마스킹은 브로드캐스트 직전의 **출력 변환**이고
정답 판정은 수신 직후의 **입력 처리**다. ★ 마스킹 판정이 틀려도 승패는 영향을 받지 않는다.
★ 봇이 그것을 단정한다 — 경험자의 정답이 가려지는 **같은 문제**에서 미경험자가 정상 정답 처리된다.

### 2. Phase 4 — 결과 화면

| 무엇 | 어디 |
|------|------|
| ★ 문제별 기록 (`questionLog`) | `server/src/rooms/types.ts` / `game/question.ts` |
| ★ 사람별 요약 (정답 수 / 평균 / 최속) | `finishGame` 에서 문제별 기록으로 계산 |
| ★★ 결과 화면 본체 | `client/src/GameResult.tsx` — 순위 ‖ 문제별 기록 2열 |

★★ **중단된 문제의 정답은 공개하지 않는다** (D-074). 아무도 못 본 정답을 여기서 보여주면
"경험 기록 없이 정답만 아는" 사람이 생기고, 그 문제가 다시 나오면 그 사람만 유리하다.

★ guide 40절 통계 9종 중 **한 게임 안에서 의미가 닫히는 것만** 넣었다.
  ★ 누적 통계는 개인 통계 화면의 몫이다(09-BACKLOG). 전부 넣으면 한 화면 목표와 충돌한다.

★ `grep -r TEMP-` 가 코드에서 **0건**이다.

### 3. Phase 7 일부 — 스크롤 없이 한 화면

| 화면 | 전 | 후 |
|------|----|----|
| 게임 화면 (1280×720) | 1.66배 | ★★ **1.00배** |
| 결과 화면 | — | ★★ **1.00배** |
| 로비 화면 | 2.54배 | ★ 1.55배 (남았다) |
| 320px 게임 화면 | 1.47배 | 1.17배 |

★★ 세 가지를 **함께** 썼다. 접는 것만으로는 1.1배에서 멈췄다 —
(1) ★★ 넓은 화면 **2열 배치** (D-075) (2) 밀도 조정과 카드 접기 (3) 고정 높이 + 내부 스크롤.

★ 접지 않은 것: 문제 지문 / 남은 시간 / 채팅 입력창. ★ 좌표로 화면 안에 있음을 검사한다.
★★ **ui-check 게이트로 만들었다.** 콘솔에 수치만 남기면 회귀를 막지 못한다.

### 4. ★ 실행해 보고 찾은 것

| 무엇 | 어떻게 드러났나 | 어떻게 고쳤나 |
|------|---------------|-------------|
| ★★ 매칭 구간의 끝이 다음 문자의 시작이었다 | 테스트 #3 — "고 무 줄 아님?" 이 `[가려짐]아님?` 이 되어 문장이 붙었다 | ★ `mapEnd` 를 따로 만들었다 |
| ★★ 봇 시나리오가 한 번 통과하고 한 번 실패했다 | ★ 뽑힌 문제의 정답이 2글자였다. Q-43 때문에 가려지지 않는 것이 **정상**이다 | ★ 정답 3글자 이상 문제만 남기고 시작한다 |
| ★ ui-check 가 "Phase 4 에서 다시 만든다" 문구를 찾고 있었다 | Phase 4 를 만들자 그 문구가 사라져 실패했다 | ★ 새로 생긴 것을 검사하도록 바꿨다 |
| ★★ 하단 여백을 줄이자 토스트가 푸터를 덮었다 | ui-check 겹침 검사가 잡았다 | ★ 스크롤이 남은 로비는 여백 유지, 게임·결과만 줄였다 |
| ★ 히어독으로 패치 스크립트를 쓰다 `\n` 이 진짜 줄바꿈이 됐다 | ui-check 가 문법 오류로 죽었다 | ★ **파일로 써서 실행한다.** 이전 라운드에도 같은 교훈이 있었다 |

### 5. 검증

| 검증 | 결과 |
|------|------|
| `npm run verify` | ★ 통과 |
| vitest | **330** (314 + skip 13 → 330, ★ skip 0) |
| ui-check | ★ **107 / 107** (101 → 107). ★★ 한 화면 게이트 포함 |
| 봇 `mask` / `result` (신설) | 23 / 31 — 전부 통과 |
| 봇 회귀 20종 | ★ 전부 통과 |

### 6. 남은 문제

- ★★ **브라우저 수동 확인 대기** — [13-PENDING-CHECKS.md](13-PENDING-CHECKS.md) 에 A급 9 / B급 10
- ★ **로비는 아직 한 화면이 아니다** (1.55배). 근거와 다음 순서는 D-076
- ★ **모바일 미착수** — 건우 우선순위대로 웹을 먼저 맞췄다
- ★ 개인 통계 화면 없음 (원천 데이터는 전부 쌓이고 있다)
- ★ Gemini 게이트는 열려 있다 (2026-09-15 05:54 UTC 호출 200 OK).
  ★★ 다만 **리셋 시각 가설(D-034)을 가르지는 못한다** — 마지막 429 로부터 5일이 지났다

---

## 2026-09-11 — Phase 5 일시정지 / 재접속 복구 + Q-82·Q-56·Q-83·Q-84 (R015)

### 0. 이번 라운드 방침 — Phase 4 보다 Phase 5 를 먼저 한다

건우 판단의 근거 둘.

1. ★ 터널 URL 이 매번 바뀌고 서버 PC 네트워크가 1~2분 끊긴다.
   ★★ **전원 동시 끊김이 예외가 아니라 일상**이라 활성 0명이 수시로 발생한다.
2. ★★ R014 의 근사 구현(D-061)이 **자동 재개**였다. ★ Q-30 확정 규칙이 금지한 그것이다.
   "친구 한 명이 먼저 접속한 순간 게임이 돌아가면 나머지가 새 URL 을 입력하는 동안 문제가 소모된다."

### 1. Phase 3 브라우저 확인 결과 (건우 실측)

★ 6건 정상 확인 — 한글 IME 조합 중 Enter(판정 경로에서도) / 힌트 남은 10초 /
확인창 Enter 만으로 확정 / 320px 레이아웃 / 게임 중 새로고침 복구 / 도배 제한(PC).
→ [10-TESTING.md](10-TESTING.md) 13-7 에 기록했다.

★★ **모바일은 확인하지 못했다** (건우: "로컬호스트 테스트라 모바일에서 안 해봤다").
→ 16번(iOS 소프트 키보드)을 포함한 모바일 전반을 [09-BACKLOG.md](09-BACKLOG.md) 1-2 로 올렸다.

### 2. 확정 사항 반영

| 항목 | 무엇을 했나 | 결정 |
|------|-----------|------|
| ★★ Q-82 방 종료 두 갈래 | 마지막 활성자 **나가기** → 즉시 폭파 / **끊김** → PAUSED 5분 | D-064 |
| ★★ Q-56 단축키 | 전부 `Alt` 조합 + 안전한 F키 4개 + 화면 안내 + 포커스 복귀 | D-065 |
| ★ Q-83 타이머 정수 표시 | 문제 / 카운트다운 / PAUSED 만료 전부 `Math.ceil` | D-070 |
| ★ Q-84 도배 제한 완화 | 3초 10개 → **1초 20개.** 기준을 예절 → **서버 보호** | D-069 |
| ★ 설정값 분리 | `PAUSE_ABANDON_MS` / `CHAT_RATE_WINDOW_MS` / `CHAT_RATE_MAX` | D-071 |

★★ **Q-15 를 뒤집은 것이 이번 라운드의 가장 무거운 결정이다.**
"나가기와 끊김을 구분하지 않는다" 는 규칙을 **방 종료 판단에서만** 뒤집었다.
★ 점수·경험·슬롯·결과 포함은 여전히 구분하지 않는다. 근거는 D-064 에 전부 적었다.

### 3. Phase 5 구현

| 무엇 | 어디 |
|------|------|
| ★★ 일시정지 본체 (`pauseIfNoActive` / `resumeGame` / `checkAbandon`) | `server/src/game/pause.ts` (신규) |
| ★ `PausedState` (pausedFrom / pausedAt / remainingMs / abandonAt) | `server/src/rooms/types.ts` |
| ★ tick 재배선 — PAUSED 방은 게임 타이머를 건너뛴다 | `server/src/tick.ts` |
| ★ 방 폭파 단일 경로 `destroyRoom` (진입로 4개) | `server/src/rooms/lifecycle.ts` |
| ★ `game.resume` / PAUSED 중 허용·금지 / Q-82 나가기 판정 | `server/src/socket/index.ts` |
| ★★ 스냅샷에 `paused` + **힌트를 `remainingMs` 로 판단** | `server/src/rooms/snapshot.ts` |
| ★ 일시정지 화면 | `client/src/Paused.tsx` (신규) |
| ★★ 단축키 훅 (`useShortcuts` / `useFocusChatOnEscape`) | `client/src/shortcuts.ts` (신규) |
| ★ 단축키 안내 바 | `client/src/ShortcutBar.tsx` (신규) |
| ★ 관측용 `/debug/room/:id` (개발 전용·읽기만) | `server/src/index.ts` |

★★ **설계 판단 셋** — 근거는 07-DECISIONS 에 있다.
- `endsAt` 을 밀지 않고 `remainingMs` 를 저장한다 (D-067)
- 한 방에 두 개의 만료 타이머가 동시에 돌지 않게 한다 (D-066)
- COUNTDOWN 에서 멈춘 방의 막다른 길을 연다 (D-068)

### 4. ★★★ 실행해 보고 찾은 것

| 무엇 | 어떻게 드러났나 | 어떻게 고쳤나 |
|------|---------------|-------------|
| ★★★ **힌트 정보 누출** | ★ PAUSED 중 `endsAt` 이 낡은 값이라, 오래 멈춰 두면 재접속 스냅샷이 "남은 10초 이하" 로 오판해 **힌트를 공개**한다 | ★ PAUSED 중에는 `paused.remainingMs` 로 판단한다. ★ 실측: 낡은 계산 7.1초 vs 실제 27.9초 |
| ★★ COUNTDOWN 에서 멈춘 방의 막다른 길 | ★ 재개 아니면 강제 종료뿐인데 **강제 종료는 게임이 없어서 실패**했다 | `game.cancelCountdown` 을 PAUSED 에서도 허용 (D-068) |
| ★★ PAUSED 중 방장 이전이 멈추면 게임이 죽는다 | ★ 재개는 방장만 할 수 있는데 방장이 안 돌아오면 아무도 누를 수 없다 | ★ PAUSED 중에도 방장 이전 타이머를 돌린다. ★ 30초 뒤 이전 → 새 방장 재개 성공을 실측 |
| ★★ `tick.ts` 가 `socket/index.ts` 를 import 하는 역방향 의존 | 방 폭파 함수를 소켓 파일에 두려다 발견 | `rooms/lifecycle.ts` 로 옮겼다 |
| ★★ ui-check 버튼 라벨 6건이 한꺼번에 깨졌다 | 버튼에 `<kbd>Alt+K</kbd>` 를 붙이자 `textContent` 가 `'이 문제 넘기기 Alt+K'` 가 됐다 | ★ 라벨 추출에서 `<kbd>` 를 제외한다. **사람이 읽는 버튼 이름은 배지와 무관하다** |
| ★ 오프라인 에뮬레이션으로는 PAUSED 를 만들 수 없었다 | `Network.emulateNetworkConditions` 로 offline 을 켜도 이미 열린 WebSocket 이 끊기지 않았다 | ★ 새로고침으로 바꿨다. 사람이 실제로 하는 동작이다 |
| ★ DOM 노드를 `returnByValue` 로 돌려받아 CDP 예외 | `Object reference chain is too long` 으로 실행이 중단됐다 | 페이지 안에서 `=== null` 까지 평가해 **boolean 만** 돌려받는다 |
| ★ 시나리오 안에서 서버 환경 변수를 세워도 적용되지 않았다 | ★ 서버가 시나리오보다 **먼저** 뜬다 | 모듈 최상단 `SCENARIO_ENV` 로 올렸다 |
| ★ `empty` / `countdown` 봇 시나리오가 설계대로 실패했다 | Phase 5·Q-82 로 **동작이 바뀌었다** (자동 시작 → 방장 재개 / 퇴장 → 폭파) | ★ 새 동작을 단정하도록 다시 썼다. **바뀐 규칙을 테스트가 붙잡는 자리다** |

### 5. 검증

| 검증 | 결과 |
|------|------|
| `npm run verify` | ★ 통과 (typecheck / vitest / smoke / ui-check) |
| `server/src/game/pause.test.ts` (신규) | **22 / 22** |
| ui-check | ★ **101 / 101** (68 → 101) |
| 봇 `pause` / `abandon` / `pausehost` / `pausehint` / `flood` | 28 / 9 / 8 / 21 / 10 — **전부 통과** |
| 봇 회귀 (`game` `race` `epoch` `concur` `collide` `full` `lobby` `countdown` `empty` 등 13종) | ★ 전부 통과 (`countdown` 45 / `game` 58) |
| ★★ 남은 시간 보존 | 멈출 때 27,969ms → 재개 후 27,968ms |
| ★★★ 자동 재개 없음 | 3초 / 6초 / 30초 관측 — 전부 `PAUSED` 유지 |
| ★★ Q-84 부하 | 1,100개 투입 중 판정 지연 **2ms** (기준선과 동일) |
| ★★ 만료 폭파 | 설정값 6초로 줄여 검증 — 방 사라짐 / `abandoned` / 경험 기록 0행 |

★ 상세 수치는 [10-TESTING.md](10-TESTING.md) 14장.

### 6. 남은 문제

- ★★ **브라우저 수동 확인 대기.** 일시정지는 창 두 개가 필요하고 순서가 까다롭다 → 10-TESTING 14-6 에 순서를 적었다
- ★★ **모바일 미확인** (PC 에서만 확인했다)
- ★ **터널 환경에서의 재접속 미확인.** 로컬호스트 기준이다. 실제 URL 변경은 확인하지 못했다
- ★★ **스크롤 없이 한 화면이 아니다** — 게임 화면이 뷰포트의 1.47~1.66배 (실측). Phase 7 / 09-BACKLOG 1-3
- ★ 결과 화면은 최소 형태(TEMP-P4-01). Phase 4 에서 다시 만든다
- ★ Q-81(Gemini → Sonnet 역할 재배치)의 실제 세션 운용은 다음 라운드

---

## 2026-09-10 — Phase 3 핵심 게임 루프 + R011 253건 적재 (R014)

### 0. 이번 라운드 방침 — 게임 트랙으로 넘어간다

건우 확정: "★ (가) 로 하자. 문제 생성 결정에 대한 고민은 일단 접수만 시키고
★ **나머지 진행 먼저 하자.** Gemini 한도도 기다릴 겸."

→ Phase 3 가 본체였다. 대량 생성은 하지 않았다.

### 1. 확정 사항 반영

**Q-78 (재개 회계)** — 재개가 성공하면 한도를 돌려준다 (D-056).
★ `resumes` 에 `outcome` 을 두고 `success` 는 소모로 세지 않는다.
★★ 무한 재개가 되지 않는 근거: 재개 직후 429 면 그날이 끝나므로
**성공한 호출을 사이에 끼우지 않고는 두 번 재개할 수 없다.**
회귀 테스트 13건으로 고정했다.

**Q-80 (해설 규칙)** — "등의 조건이 더 있다" 로 열어 둔다 (D-057). g5 자기 점검 11번.
R013 의 `needsRuleDecision` 1건을 닫았다.

**Q-81 (역할 재배치)** — ★★ 구조 변경 (D-058).
Gemini 를 필수 경로에서 뺐다. Sonnet 이 역검증 전량 담당, Gemini 는 표본 감사.

★★ 역검증의 정직성을 **코드가 통제하게** 만든 것이 이 작업의 핵심이다 —
질문 파일에 정답도 카테고리도 넣지 않고, 일치 판정은 `judgeBackcheck`(Gemini 경로와
같은 함수)가 한다. ★ Sonnet 이 "비슷하니 맞았다" 로 흐를 여지를 없앴다.

★ 표본 감사에서 불일치가 나와도 **개별 문제를 뒤집지 않는다.**
근거: Gemini 오판 실측이 반대 방향을 가리킨다 (R010 정상 6건 전부 오탈락 /
R012 탈락 3건 중 2건 오탈락). 성능이 낮은 쪽으로 높은 쪽을 덮으면 품질이 내려간다.

**D-034 관측** — ★ 새 데이터가 없다. 게이트가 막았고(우리 쪽), Google 이 막은 것이 아니다.
★ `pipeline:reset-limit` 로 강제 해제할 수 있었으나 하지 않았다 — 운영 판단이다.

### 2. R011 253건 적재 — 출제 가능 306건

★ 승인 253건 적재. 총 306건 (시드 53 + 외부 공개 문제집(지금은 안 씀) 10 + 생성 243).
소분류 리프 238/297 / 중분류 63/63.

★★ **중복 정리에서 결함을 발견했다** (D-063). 실행해 보고 알았다.

R011 판정 12쌍 중 햄릿 3건이 **순환 쌍**이었다 —
p10(유지 278/내림 168), p11(유지 168/내림 311), p12(유지 311/내림 278).
★★ 쌍 단위로 적용하면 **셋 다 내려가** 그 문제가 출제 풀에서 사라진다.
★ 원인: LLM 쌍 판정은 추이적으로 일관되지 않는다 (A>B, B>C, C>A).
→ ★ 연결 요소를 만들고 그룹마다 하나를 남긴다. 11쌍 → 9그룹 → 10건 내림.

★ 함께 정한 것: 내리는 쪽의 정답 표기를 전부 남기는 쪽에 합친다.
근거 — 스우시 그룹에서 내리는 쪽이 표기 3개, 남기는 쪽이 2개였다. 그대로 내리면
플레이어가 맞힐 수 있었던 표기가 사라진다 (guide 17절의 취지에 반한다).

### 3. ★★ Phase 3 — 핵심 게임 루프

★ 새로 설계하지 않았다. R003 2~3장과 04-PROTOCOL 의 명세를 구현했다.

**임시 코드 3곳 전부 교체** — ★★ `grep -r TEMP-P3` 결과가 **0건**이다.

**★ 구조 결정**

| 무엇 | 어떻게 | 근거 |
|------|--------|------|
| 문제 선정 | ★ `game/select.ts` **순수 함수** | Q-20 "교체 가능한 모듈". ★ DB·소켓 없이 20건 테스트 |
| 정답 판정 | ★★ `game/answer.ts` **동기 함수** | ★ 타입이 async 를 못 쓰게 강제한다 |
| 문제 종료 | ★ `resolveQuestionSync` 첫 두 줄이 장치 A | ★ 이름에 규칙을 박았다 (D-001) |
| 출제 풀 | ★ 게임 시작 때 메모리로 올린다 | ★ 판정 블록에 await 가 필요 없어지는 근거 |

**★★ 실행해 보고 찾은 결함 두 개**

(1) ★★ **활성 0명이어도 문제 타이머가 계속 돌았다** (D-061).
게임 중 퇴장은 슬롯을 유지하므로 전원이 나가도 게임이 남는다.
★ 그 상태에서 tick 이 계속 돌아 **아무도 없는 게임이 끝까지 진행됐다.**
문제가 소진되고 경험 기록은 아무에게도 남지 않는다.
→ ★ 종료 시각을 흐른 만큼 밀어 준다. Phase 5 PAUSED 의 근사다.
★ 그냥 tick 을 건너뛰면 사람이 돌아온 순간 문제가 즉시 종료된다 — 30초를 받지 못한다.

(2) ★★ **새 문제가 시작되면 지문이 화면 밖이었다** (D-062).
채팅을 보려고 스크롤한 상태에서 실측 `top=-371px`.
★ 30초 승부에서 스크롤에 시간을 쓰게 된다.
→ ★ epoch 가 바뀔 때, **그리고 화면에서 벗어나 있을 때만** 끌어온다.
★ 진행 중에는 사용자의 스크롤을 건드리지 않는다.

### 4. ★★★ 동시성 테스트 — 9가지 전부 실측

| 항목 | 실측 |
|------|------|
| ★★ 동시 정답 30회 | ★★ 이중 정답 **0건** / 늦은 정답 87건 전부 `already_resolved` |
| ★★ 장치 B (epoch) | ★★ 낡은 epoch 의 정답 **차단됨.** 올바른 epoch 는 정답 (대조군) |
| ★ 30초 타이머 오차 | ★ **+22ms / +48ms** |
| ★ 힌트 시점 | ★ 남은 **9,934ms** / 1회만 |
| ★ 마지막 문제 즉시 결과 | ★ **0ms** |
| ★ 봇 10명 완주 | ★ 6문제 / 경험 기록 60행 / 동점 공동 순위 |

봇 시나리오 5개 신설 (`game` 58 / `race` 6 / `epoch` 10 / `concur` 25 / `collide` 20 / `full` 15).

### 5. ★★ 테스트가 데이터 양에 의존하고 있었다

★ 문제가 63개 → 306개가 되자 **두 테스트가 조용히 무력화됐다.**
"문제 수 200 > 활성 63" 으로 부족을 만들던 검사가, 306개가 되자 **게임이 실제로 시작됐다.**

★★ 실패는 눈에 보이지만 무력화는 보이지 않는다.
→ ★ 실제 메커니즘(경험 기록)으로 조건을 만들어 데이터 양과 무관하게 했다.
★ 그리고 Phase 3 가 경험 기록을 실제로 쌓게 되자 "경험 기록이 없다" 전제도 깨졌다.
→ ★ 각 시나리오가 시작할 때 자기 계정의 기록을 지운다.

### 6. 검증

`npm run verify` 통과 — typecheck / vitest **292건**(13 건너뜀) / smoke 10/10 / ui-check **68/68**.
★ 테스트가 232 → 292 (+60), ui-check 43 → 68 (+25).

### 7. 남은 문제

- ★ 브라우저 수동 확인이 남았다 (10-TESTING 13-6 의 18항목). ★ 특히 iOS 키보드는 실기기가 필요하다
- ★ Q-79 (p3 기준 20%) — ★ Q-81 로 담당이 바뀌었으므로 **Sonnet 기준으로 다시 재야 한다**
- ★ Gemini 한도 — R013 의 429 상태가 아직 유효하다. 다음 라운드에 UTC 08:00 이후 관측
- ★ R013 50건 샘플이 여전히 역검증 대기다. ★ Q-81 구조로 처리 가능함은 확인했다

---

## 2026-09-10 — 역검증 강화 + 격리 체계 + 3중 역할 분리 (R013)

### 0. 이번 라운드 방침 — 규격을 먼저 정한다

건우 확정: "★ 역검증 틀을 먼저 잡아 놓자. **500건 같은 큰 작업은 최대한 나중에** 하고
샘플만 조금씩 뽑아서 ★ **작업 규격이 정해지면 그 후에 문제생성공장을 돌리자.**"

→ 대량 생성을 하지 않았다. 50건 샘플만 만들었다.

### 1. 역검증을 p3 로 강화했다

**★ 호출을 늘리지 않았다.** 같은 호출의 응답 스키마에 세 필드를 더했다.

```
factualIssues     질문 문장에 사실과 다른 서술이 있는가
uniquenessIssue   답이 여럿일 수 있는가 (한정어 누락)
spellingIssues    인명·작품명 표기가 틀렸는가
```

★★ p3 의 핵심은 프롬프트를 **두 개의 일**로 나눈 것이다.

```
[일 1] 질문만 보고 정답을 맞힌다        ← p2 까지 하던 일
[일 2] ★ 질문 문장 자체를 검토한다      ← 신설
```

★ 그리고 판정 로직을 바꿨다 — **정답이 맞아도 질문에 문제가 있으면 격리한다.**
★ 근거: R012 에서 실제로 통과해 버린 4건이 전부 "정답은 맞는데 질문이 틀린" 경우였다.
R012 의 4건을 프롬프트에 실패 예시로 그대로 박아 넣었다.

**회귀 자료와 1회차 측정** (`data/pipeline/regression/backcheck-p3.json`)

| 측정 | 결과 |
|------|------|
| 재현율 | ★ **4/4** (R012 실패 4건을 모두 잡았다) |
| 오탐 | ★ **0/12** (정상 12건을 하나도 잡지 않았다) |
| 모델 | gemini-3.6-flash |

★★ **2회차 재현성은 측정하지 못했다.** 429 로 막혔다.
★ 1회차 결과만으로 "p3 가 잡는다" 고 단정하지 않는다. **재현 확인이 필요하다.**

★ 회귀 자료의 정합성은 자동 테스트로 고정했다 (10-TESTING 12장).
측정 자체는 verify 에 넣지 않았다 — ★ 커밋마다 한도를 태우면 며칠 뒤 verify 가 실패한다.

### 2. 격리 체계 — 어느 자동 단계도 버리지 않는다

건우 지시대로 `verdict` 에 `quarantine` 을 넣고 **모든 자동 탈락 경로를 격리로 바꿨다** (D-051).

★ 폐기가 일어나는 곳은 `pipeline-apply-decisions.mjs` **하나뿐**이다.

기존 `reject` 16건을 재분류했다. ★ 원래 판정 근거를 지우지 않고 옮겨 담았다.
★ 그 16건 중 최소 2건이 오탈락으로 확인된 것들이다(쐐기문자 / 카롤루스 대제).

### 3. ★★ 과다 필터링 감지에서 결함 두 개를 찾았다 (내 결함)

**(1) 검증 미실행을 필터링으로 세고 있었다**

429 로 역검증을 못 한 50건이 '역검증 격리' 로 집계되어 격리율 100%가 되었다.
★ 그러면 경고가 "판정 로직이 잘못됐다" 를 가리킨다. **틀린 진단이다.** 원인은 한도다.
→ `backcheck_not_run` 을 비율의 분모에서 뺐다. 별도 경고로 따로 알린다.

**(2) 배치별로 보지 않아 깨진 배치가 묻혔다**

★ 50건 배치가 100% 격리되었는데 전체 530건 기준 12.5%여서 경고가 나오지 않았다.
→ 전체와 배치별을 **둘 다** 본다.

★ 둘 다 회귀 테스트로 고정했다 (`quarantine.test.ts`).

### 4. ★★ 더 큰 결함 — 역검증 없이 35건이 통과했다 (내 결함)

50건을 15건씩 나눠 역검증하다 첫 청크에서 429 를 맞았다.
★ catch 블록이 **현재 청크만** 격리하고 `break` 했다.
★★ 그래서 뒤 청크 35건이 **역검증 없이 accept 로 통과했다.**

★ 그 스크립트가 자기 주석에 적어 둔 원칙이 "검증 없이 통과시키지 않는다" 다.
★ 원칙을 글로만 남기면 지켜지지 않는다는 것을 또 확인했다 (R012 소분류 원칙 위반과 같은 유형).

**고친 것 세 가지**
1. 루프가 끝난 뒤 **역검증 기록이 없는 항목을 전부 쓸어 담아** 격리한다
2. 게이트가 막았을 때 `process.exit` 하지 않고 **전량 격리한 배치를 저장한다**
   ★ 근거 — 그냥 나가면 이전 실행이 남긴 **잘못된 배치 파일이 디스크에 그대로 남는다**
3. 배치 메타에 `backcheckRan` 을 남긴다. ★ 적재 판단의 전제다

★ 규칙 검사는 API 를 쓰지 않으므로 격리된 항목에도 기록만은 남기게 했다.
★ 근거 — 공짜로 얻는 정보를 버리면 재판정할 때 근거가 줄어든다.

### 5. 알 가치 척도를 다시 썼다 (g4)

건우가 "알 가치 3" 11건 중 7건을 명시적으로 살렸다.
★ 하한만 3으로 내리는 것은 부족하다고 판단했다 — **척도 자체가 낮게 보고 있었다.**

원인: g3 는 **"쓸모"** 축이었고, 건우 기준은 **"맥락으로 이어지는가"** 였다 (D-053).

R011 257건 재평가: 통과 253 / 제외 4 (전부 알 가치 미달).
★ 접근성 3이었던 31건 중 29건 통과 — 접근성 기준은 건드리지 않았음이 확인된다.

### 6. 한 게임 안 정답 중복 금지 — 명세만 (Q-76)

★ 구현하지 않았다. Phase 3 항목이다.

**정답 비교는 복수 정답 배열 전체로 한다.** 대표 정답만 보지 않는다 (D-054).
★ 근거 — 판정이 `answer_norm` 전체로 이루어지므로 중복 판단도 같아야 한다.

**문제가 부족해지는 경우**: ★ 3단계를 신설했다 — 1명 이상 미경험이면 정답 중복을 허용한다.
★ 근거 — 정답 중복 금지 때문에 게임이 **일찍 끝나는 것**이 정답 중복보다 나쁘다.

### 7. 50건 샘플 — 부분완료

★ Opus 가 직접 생성했다. R012 에서 오류가 났던 분야를 일부러 넣었다
(화학·원소 8 / 서양사 7 / 보드게임·체스 6 / 한국 대중음악 5 + 12개 중분류 × 2).

| 단계 | 결과 |
|------|------|
| 생성 | 50건 |
| 규칙 검사 | ★ **50/50 통과** |
| ★★ Gemini 역검증 | ★★ **0건 — 실행하지 못했다 (429)** |
| 자기 검토 | ★ 5건에서 결함을 찾아 고쳤다 |

★★ **난이도가 내려가지 않았다** — 이것이 확인하려던 것이다.

| 난이도 1~2 비율 | |
|-----------------|--|
| R011 (정확성 요구를 강하게 넣은 뒤) | ★ 91% |
| ★ R013 (g4, 자기 점검 8~10 추가) | ★★ **48%** |

★ g4 의 자기 점검 10번("정확성을 높이는 방법은 어려운 소재를 피하는 것이 아니라
확신 없는 서술을 빼고 한정어를 넣는 것이다")이 의도대로 작동한 것으로 보인다(추정).
★ 표본이 50건이고 생성자가 Opus 라 R011(Gemini)과 조건이 다르다. **단정하지 않는다.**

### 8. Sonnet 세션 지시서 (docs/12-SONNET-SESSION.md)

무엇을 하고 무엇을 하지 않는지, 입출력 파일 경로, Opus 가 읽는 결과 형식을 적었다.

★ 두 세션 병행은 **동시가 아니라 번갈아** 하도록 정했다.
★ 근거 — (1) Gemini 일 한도를 나눠 쓴다 (2) `dist` 가 하나다 (3) git 작업 트리가 하나다.

### 9. 남은 문제

- ★★ **Gemini 일 한도** — 이번 라운드에 성공한 호출이 **1회**다. 세 작업이 막혔다:
  회귀 2회차 / lite 모델 측정(A-3) / 50건 샘플 역검증(D-2)
- ★ **Q-62 규칙의 재개 회계** — 재개가 **성공해도** 그 회차를 소모한다.
  ★ 스크립트 하나만 돌릴 수 있어서 우선순위를 내가 골라야 했다. 건우 판단 항목으로 올렸다
- ★ D-034 의 "UTC 자정 초기화" 가정이 관측과 어긋난다 (추정. 05-STATUS 참조)
- ★ p3 의 질문 문장 문제 기준 20%는 **실측 없이 정한 값**이다. 조정이 필요하다
- ★ R011 252건은 **이번 라운드에도 적재하지 않았다** (건우 지시)

---

## 2026-09-10 — Gemini vs Claude Code 생성 비교 + 카테고리 체계 다듬기 (R012)

### 0. 건우 검수 결과가 방향을 바꿨다

건우가 R011 샘플 257건을 직접 읽고 판단했다. 그 결과 **내 R011 판단 하나가 틀렸음이 확인됐다.**

> "난이도는 다 괜찮다. 접근성 수치가 중요한 것 같다.
> ★ 난이도가 높아서 아무도 몰랐더라도 알아가면 좋은 상식이라면 불만 없다."

★ 나는 "아무도 못 맞히면 30초가 낭비된다" 며 접근성 하한 4를 권했다.
★ **정답 공개 5초에 해설이 나온다**(guide 21절). 낭비가 아니라 배우는 시간이다.
게임에 이미 있는 장치를 계산에 넣지 않은 판단이었다.

→ 걸러내는 기준을 난이도에서 **알 가치**로 바꿨다 (D-044).

### 1. Gemini vs Claude Code 생성 비교 105건씩

★ 조건을 같게 맞췄다 — 같은 소분류 21개 × 5건, 같은 프롬프트(p2+g3), 카테고리는 입력.
★ **교차 검증**: Gemini 생성분은 Claude Code 가, Claude Code 생성분은 Gemini 가 역검증했다.

| 항목 | Gemini | Claude Code |
|------|--------|-------------|
| 최종 통과 | 103/105 (98.1%) | **104/105 (99.0%)** |
| 카테고리 어긋남 | 0 | 0 |
| 접근성 평균 | 4.17 | **4.32** |
| 난이도 평균 | 2.05 | **2.38** |
| 난이도 4 이상 | 3건 | **12건** |
| ★ 알 가치 평균 | 4.31 | **4.60** |
| 알 가치 5 | 34건 | **62건** |
| ★ 복수 정답 평균 | 2.41개 | **2.86개** |

★ **양쪽 사이 정답 겹침 40쌍** — 두 모델이 같은 소재로 쏠린다.
병행 생성으로 규모를 두 배로 늘릴 수는 없다는 뜻이다.

### 2. ★★ 이 비교가 양쪽과 무관한 내 결함을 찾아냈다

```
"H.O.T."  → 마침표로 끝난다 → 서술형으로 판정 → 탈락
"S.E.S."  → 같은 이유로 탈락
```

★ 양쪽 모델이 **같은 곳에 걸렸다.** 모델 품질 차이가 아니라 **규칙 검사의 결함**이었다.
약어의 마침표를 서술형으로 오판했다 → `isDottedAbbreviation` 예외를 넣었다.
★ `Apple Inc.` 는 계속 걸러낸다 (토막이 5자다).
★ API 호출 0회로 3건을 회복했다 (`pipeline-recheck-rules.mjs`).

### 3. ★ 사실 오류 검토 — Gemini 쪽에서 3건

역검증은 정답만 확인하므로 **질문 문장의 오류를 잡지 못한다.** 직접 읽어 찾았다.

```
"라틴어 '수소(Hydrargyrum)'에서 유래한…"
   ★ Hydrargyrum 은 '물 같은 은' 이다. 수소가 아니다
"교황 그리구리우스 7세"
   ★ 그레고리우스 7세의 오타
"'전사들의 후예', '캔디'…"
   ★ 곡명은 「전사의 후예」 다
```

★ 그리고 **정답 유일성 위반 1건** —
"체스판에서 가로와 세로 방향의 직선으로 거리 제한 없이 이동할 수 있는 기물은?" → 룩
★ **퀸도 가로·세로 직선으로 무제한 이동한다.** "~만" 이 빠져 유일성이 깨졌다.
★ 내 역검증이 "룩" 이라 답해 통과시켰다. **내가 놓쳤다.**

★ Claude Code 쪽에서는 사실 오류를 찾지 못했다. 단 자기 생성분이므로 이 판단에는
자기 편애가 개입할 수 있다. ★ 그래서 결론은 사실 오류만으로 내리지 않았다.

### 4. ★ Gemini 탈락 2건이 표기 변형 누락 때문이었다

```
"설형문자"   변형에 "쐐기문자" 가 없다 → 내가 쐐기문자라 답해 불일치 → 탈락
"카를 대제"  변형에 "카롤루스 대제" 가 없다 → 같은 이유로 탈락
```

★ 둘 다 **같은 대상의 다른 표기**다. 오탈락이다.
★ 이것이 복수 정답 배열 품질(2.41 vs 2.86)이 실제로 무엇을 뜻하는지 보여준다 —
이 게임은 정확 문자열 일치로만 판정하므로(guide 16절) 변형 누락이 곧 오답 처리다.

### 5. 알 가치 축 도입 (프롬프트 g2 → g3)

건우가 걸러야 할 것을 정의했다 — "진짜 엉뚱한 퀴즈 (알 필요도 없는 사람 이름이나 연도 문제)".

★ 세 축을 분리했다: 접근성(분야) / 난이도(문항) / **알 가치(답을 듣고 알아서 좋았는가)**.
★ 프롬프트에 오해 방지 문구를 넣었다 —
"★★★ 이것은 '어려운 문제를 만들지 말라' 는 뜻이 아니다."
근거: R011에서 난이도 1~2가 91%였다. 잘못 읽으면 더 쉬워진다.

**결과**: 난이도 평균 1.46 → 2.05(Gemini) / 2.38(Claude Code) 로 올랐다.
★ 그리고 **알 가치 1~2가 양쪽 모두 0건**이었다.
R011에서 나온 백인천·샤모니 유형이 g3 에서는 나오지 않았다.

### 6. ★★ 카테고리 체계 다듬기 — 소분류 원칙을 세우고 내 위반을 테스트로 잡았다

R011에서 중분류 경계는 적었으나 **소분류는 검토하지 않았다.** 포함 관계가 4곳에 있었다.

★ 다섯 원칙을 세웠다 (D-045). 특히 —
- ★ **"인물" 소분류를 두지 않는다** (감독·배우·선수·방송인·작가)
- ★ **"기록·순위" 소분류를 두지 않는다** — **알 가치 1인 문제를 유도한다**
  실측 증거: "1982년 KBO 최고 타율 0.412 선수?" 가 "야구 > 선수·기록" 에서 나왔다

**★★ 원칙을 단위 테스트로 고정했더니 내 위반 3건을 잡았다.**
```
kr-tv|라디오·성우          원칙 2 위반
esports|e스포츠 대회·선수   원칙 2 위반
religion|기타 종교·종파     원칙 4 위반
```
★ 내가 세운 원칙을 내가 어겼다. 원칙을 글로만 남기면 지켜지지 않는다.

소분류 15개를 삭제·개편하고 고아가 된 기존 문제 21건을 재배정했다.
★ 그중 1건은 **재배정하지 않고 검수 대기로 올렸다** — "페이커의 본명은?" 은
인물의 신상을 묻는 문제여서 새 트리에 자리가 없다.
★ 억지로 끼워 넣으면 원칙을 우회하는 셈이 된다.

### 7. 카테고리 계층을 DB 에 넣었다 (0003)

대분류 7 / 중분류 63 / 소분류 297. `questions.category_id` 는 **소분류**를 가리킨다.

★ SQL 366행을 손으로 쓰지 않고 생성했다 (`gen-migration-0003.mjs`).
근거: `categories.ts` 와 SQL 이 어긋나는 순간 아무도 알 수 없다.

★ 리프 key 를 이름이 아니라 순번으로 만들었다 — `L3:{midKey}#{순번}`.
소분류 이름이 바뀌어도 과거 통계가 깨지지 않는다.

★ R011의 "대분류 → 기존 key 임시 매핑" 을 제거했다. 정보를 잃는 매핑이었다.

### 8. 중복 판정을 LLM 으로 바꿨다 — ★ 건우 판정과 12/12 일치

★ R011의 문자 2-그램 자카드가 실패한 것을 실측으로 확인했다 —
실제 중복 쌍의 유사도가 0.13~0.50, 정상 쌍이 0.00. **임계값을 그을 수 없다.**

→ 유사도를 판정에서 빼고 LLM 에게 맡겼다.
★ 검증: 건우가 정답을 알려준 R011 12쌍에 대해 **12/12 (100%) 일치**.

★ 프롬프트에서 결정적이었던 것: "문장이 닮았는지가 아니라 **묻는 대상과
필요한 지식이 같은가**를 본다" 를 앞에 두고 실측 사례를 예시로 넣은 것이다.

★ 비용: 후보 추리기가 32,896쌍 → 12쌍으로 줄이므로 **호출 1회**로 끝났다.

### 9. ★ DB 사후 정리 경로 — 첫 실행에서 진짜 중복을 찾았다

```
#7  (manual 시드)  "그리스 신화에서 제우스의 아내는?"        → 헤라
#60 (외부 공개 문제집(지금은 안 씀))         같은 질문            → 헤라
```

★ 시드와 외부 공개 문제집(지금은 안 씀) 사이의 중복이다. **파일 단계 검사로는 구조적으로 잡을 수 없었다.**
★ 자동으로 지우지 않는다. `is_active` 만 내리고 이력을 남긴다.

### 10. Actions 정기 실행 폐기 (Q-71) + 로컬 대량 생성

★ Actions 를 넣은 근거가 무너졌다 —
"무료 한도가 좁아 매일 조금씩" 이었는데 R011 실측에서 한도가 좁지 않았고,
★ 병목은 카테고리 트리의 너비였다.
★ 그리고 **Claude Code 를 러너에서 돌릴 수 없다.** 더 나은 쪽을 못 쓰게 된다.

→ `pipeline-bulk.mjs` 로 대체했다. 중단·재개가 되고, 소분류별 누적 건수를 한눈에 본다.
★ 진행 상태를 별도 카운터로 두지 않았다 — `processed/` 를 훑어 센다.
별도로 두면 두 숫자가 어긋나는 순간 어느 쪽이 맞는지 알 수 없다.

### 11. ★★ 429 를 맞았고, Q-62 확정 규칙이 정확히 작동했다

R011 이후 처음으로 429 를 맞았다. 오늘 누적 **62회 호출 / 345,089토큰** 지점이다.
(R011은 29회 / 164,338토큰에 429 가 없었다)

```
07:46  429
       ★ 15분 대기
08:02  재개 (게이트가 재개를 기록)
       ★ 첫 호출에서 또 429
       → 그날 중단. 두 번 재개하지 않았다
```

★ **확정 규칙대로 동작했다.** Q-62 의 "재개 후 또 429 면 그날 중단" 이 그대로 지켜졌다.

★ 그 과정에서 결함 두 개를 찾아 고쳤다.
1. `pipeline-score-worth.mjs` 가 429 를 맞고 **그냥 죽어** 이미 평가한 250건을 잃었다.
   → 429 를 잡아 받은 것을 저장하고 재개하게 했다. ★ 내 실수다
2. ★ `checkGate` 가 Q-62 와 어긋나 있었다 — 실행 중에는 재개되는데
   **재시작은 무조건 막혔다.** 15분이 지나도 다시 시작할 수 없었다.
   → 게이트도 같은 규칙을 따르게 했다 (`canResumeNow`).

### 12. R011 샘플에 새 기준 적용 (E-1)

알 가치는 **Claude Code 가 매겼다.** R011은 Gemini 생성분이므로 이것이 교차 평가다.
(Gemini 로 매기려 했으나 429 로 막혔다)

| 결과 | 값 |
|------|-----|
| 대상 | 257건 |
| ★ 통과 | **252건** |
| 제외 | 5건 (전부 알 가치 미달) |
| ★ 접근성 3이었던 31건 | **29건 통과** |

★ 건우가 "접근성 3~5면 아주 좋다" 고 했고 29/31 이 통과했다. 기준 구현이 맞다.
★ 걸린 2건은 접근성 때문이 아니라 알 가치 때문이고,
그 2건이 **건우가 직접 지목한 유형**(백인천 타율 / 샤모니 개최 도시)이다.

### 13. 검증

| 항목 | 결과 |
|------|------|
| `npm run verify` | 통과. Vitest **214건**(13 skip) + smoke 10/10 + ui-check 43/43 |
| 신규 단위 테스트 | 21건 (R011 193 → 214) |
| ★ 원칙 위반 검출 | 소분류 원칙 테스트가 내 위반 3건을 잡았다 |
| 0003 마이그레이션 | 적용·검증 완료 (level 0:16 / 1:7 / 2:63 / 3:297) |
| LLM 중복 판정 | ★ 건우 판정과 12/12 일치 |

### 14. 남은 문제

- ★ 건우가 정할 것: 생성 방식(Gemini / Claude Code / 병행) / 알 가치 하한 / 카테고리 승인
- ★ 양쪽 사이 소재 겹침 40쌍 — 병행 생성의 실효를 제약한다
- 역검증이 **질문 문장의 사실 오류를 잡지 못한다** (구조적 한계. Q-73)
- 다음 라운드: 500건 대량 생성 + Claude Code 사용량 측정

---

## 2026-09-09 — 방향 전환: Gemini 직접 생성 + 카테고리 체계 (R011)

### 0. 무엇이 바뀌었는가

★ 건우 지시로 **외부 공개 문제집(지금은 안 씀)을 문제 확보 수단에서 폐기했다.**
사유: 규칙 필터와 역검증을 통과한 문제조차 서구 대중문화·비디오게임에 편중되어 있었다.
★ 코퍼스 자체가 이 게임의 대상 이용자와 맞지 않으므로 필터를 더 조여도 해결되지 않는다.

폐기했지만 **지우지 않았다** (건우 지시).
어댑터와 워크플로를 남긴 이유: (1) 소스 무관 인터페이스가 실제로 동작한다는 증거,
(2) 다음 소스를 붙일 때의 참조 구현. → 실행만 막았다.

### 1. 카테고리 체계 (작업 C)

건우 초안 **대분류 7 / 중분류 48** → 최종 **대분류 7 / 중분류 63 / 소분류 294**.
전부 `pipeline/src/categories.ts` 한 파일에 있고 `enabled: false` 로 끌 수 있다.

★★ **설계 과정에서 나온 가장 중요한 발견** — 건우가 든 반례가 계층 문제가 아니었다.

```
"훈민정음을 만든 왕?"  (한국사 > 조선 전기)
"한글을 창제한 왕?"    (한국 문화유산 > 기록유산)   → 중복인데 검사를 빠져나간다
```

★ 이것은 중분류 검사의 결함이 아니라 **카테고리 목록의 결함**이다.
"한국 문화유산" 이라는 중분류가 있으면 조선 시대 유물 문제는 두 곳에 **합법적으로** 들어간다.
어느 계층에서 검사해도 막을 수 없다.

→ 규칙: **중분류는 하나의 주제 축으로만 나눈다.**
같은 대상을 다른 축(인물 / 유물 / 명작 / 기록)으로 다시 묶는 중분류를 만들지 않는다.

이 규칙으로 초안에서 뺀 것 / 쪼갠 것 / 합친 것 (전체 내역은 R011.txt 3-3)

| 조정 | 대상 | 근거 |
|------|------|------|
| 삭제 | 인물(위인·현대 유명인) | ★ 정답이 인물인 문제는 거의 모든 중분류에서 나온다 |
| 축소 | 건축·유적 → 건축 | 유적 문제는 해당 시대 역사로 보낸다 |
| 분할 | 세계사 → 서양사 / 동양사 / 전쟁·군사사 | 하나로는 소분류가 15개 넘게 필요하다 |
| 분할 | 생물·인체 → 생물학 / 인체·해부 | |
| 분할 | 격투기·기타 종목 → 농구·배구·기타 구기 / 격투기·육상·수영 | ★ "기타" 는 중복 검사 단위로 쓸 수 없다 |
| 흡수 | 단위·측정 → 수학·수 상식의 소분류 | 중복 없이 낼 수 있는 문제가 금방 고갈된다 |
| 병합 | 색·기호·상징 + 교통 표지·생활 규칙 → 기호·상징·표지 | 같은 지식 유형이고 각각 너무 좁았다 |
| 추가 | ★ 세계 문학 | **초안의 가장 큰 누락.** 한국 문학만 있었다 |
| 추가 | 만화·웹툰 / 음악 이론·악기 / 공연·연극·뮤지컬 / 에너지·환경 / 재료·건설 / 의복·패션 / 반려동물·원예 | "넓을수록 좋다" 지시 |

### 2. 중복 판정 — ★ 실측이 내 설계의 한 부분을 반박했다

3단계 설계: 정답으로 후보 추리기 → 카테고리로 의심 강도 → 질문 유사도로 최종 구분.

★ 1단계는 압도적으로 효과가 있었다. **전수 32,896쌍 → 후보 12쌍.**

★★ 그런데 3단계(유사도)는 **의도한 일을 하지 못했다.**

| 실제 중복인 쌍 | 유사도 |
|---|---|
| 토이 스토리 / 베토벤 / 스우시 / 기생충 / 버버리 / 플레밍 | 0.13 ~ 0.50 |
| **실제로 다른 문제** (빵의 어원 / 브라질 공용어 → 포르투갈어) | **0.00** |

모델이 문장을 완전히 바꿔 쓰기 때문에 같은 문제여도 유사도가 0.13까지 내려간다.
★ 0.13과 0.00 사이에 선을 그으면 이 표본(8쌍)에서는 갈리지만 **과적합이다.** 임계값을 손대지 않았다.

★★ 더 중요한 관측 — **정답이 겹치면 카테고리와 무관하게 12쌍 중 11쌍이 진짜 중복이었다.**
그리고 건우 원칙("다른 카테고리 + 같은 정답 → 문제없음")의 반례가 나왔다.

```
world-geo > 대륙·바다  "가장 넓은 대양은?"   → 태평양
earth     > 해양       "가장 넓은 바다는?"   → 태평양     ★ 대분류가 다른데 같은 문제다
theatre   > 연극 고전  vs  world-lit > 시·희곡          ★ 둘 다 햄릿
```

★ 유일한 무해 사례는 오히려 **같은 중분류 안**에 있었다.
→ 결론: 카테고리는 자동 폐기 판단에 쓰지 않는다. **의심 강도(정렬)** 에만 쓴다.
→ 위 반례는 다시 카테고리 목록의 문제다. 경계를 더 좁혀야 한다(건우 판단 항목).

### 3. 생성 프롬프트 (작업 D-1)

★ 접근성과 난이도를 **별도 필드로 분리했다** (건우 지시, D-038).
R010의 `krAccessible` 하나에 "분야를 아는가" 와 "문항이 어려운가" 가 섞여 있었다.

★ 새로 넣은 제약: 정답 유일 / 주관적 수식어 금지 / **시간이 지나면 답이 바뀌는 문제 금지** /
서술형 정답 금지 / 질문에 정답 노출 금지 / 카테고리는 입력.

### 4. ★ 프롬프트를 실측으로 한 번 고쳤다 (g1 → g2)

첫 실측에서 탈락 10건 중 **5건이 한 가지 원인**이었다 — `answer_in_question`.

```
"국왕의 권력을 제한한 대헌장의 라틴어 명칭은?" → 마그나 카르타 (answers 에 "대헌장")
"샹파뉴 지역에서 생산되는 발포성 와인은?"     → 샴페인       (answers 에 "샹파뉴")
"방바닥 밑의 구들장을 덥히는 난방 방식은?"     → 온돌         (answers 에 "구들장")
"'목폴라'라고도 불리는 스웨터 형태는?"        → 터틀넥       (answers 에 "목폴라")
```

★ 규칙 검사가 옳았다. 이 게임은 채팅으로 답을 받으므로,
**질문에 적힌 낱말을 그대로 옮겨 치면 아무것도 모르는 사람이 이긴다.**
★ 결함은 규칙이 아니라 생성 쪽에 있었다 → 프롬프트에 실패 예시 4개와 자기 점검 목록을 넣었다.

**결과**: g2 로 다시 돌린 18건에서 `answer_in_question` **0건 / 생존율 100%.**

### 5. ★ 표기 변형 하나 때문에 문제를 버리지 않는다

`answer_shape` 탈락 3건의 원인은 질문도 정답도 아니었다.

```
"애플"          변형에 "Apple Inc."              → 마침표로 끝나 서술형 판정
"오페라의 유령"  변형에 "The Phantom of the Opera" → 단어 5개로 서술형 판정
```

→ `sanitizeVariants()` 를 만들어 **그 변형만 떼어내고 문제는 살린다.**
떼어낸 것은 검수 메모에 남긴다. ★ `displayAnswer` 가 형식에 안 맞으면 걸러내지 않는다 —
그것은 규칙 검사가 잡아야 하고, 여기서 조용히 고치면 검사를 우회하는 셈이 된다.

### 6. 단계별 게이트 (작업 D-5) — ★ 목표를 못 맞췄고, 그대로 적는다

건우의 "모델 여러 개 동시 검수" 대신 **단계별 게이트**를 택했다.
싼 모델로 전량 역검증하고, 애매한 것만 상위 모델로 올린다.

| 지표 | 값 |
|------|-----|
| 1단계에서 끝난 것 | 260/270 (96.3%) |
| 상위 모델 승급 | 10건 (3.7%) |
| 역검증 토큰 | 45,897 (건당 170) |
| ★ 역검증 **호출 수** | **18회.** 게이트 없이 전량 상위 모델이면 11회 → **1.64배** |

★ 목표는 1.2~1.5배였다. **넘겼다.** 원인은 승급 대상이 그룹당 1~2건인데
그것 때문에 호출 하나를 통째로 쓴 것이다.
→ 코드를 고쳤다. 승급을 **실행 끝에 한 번만** 부른다 → 11 + 1 = 12회(1.09배).
★ 이번 샘플은 고치기 전 방식으로 생성되었다.

★ 게이트가 잡아낸 것 — `"'가장자리'를 뜻하는 순우리말은?" → 언저리`
역검증이 "변두리" 라 답하고 "테두리" 를 대안으로 냈다. **진짜 애매한 문제였다.**
★ 이것이 "생성에도 역검증을 유지한다"(건우 지시)의 실증이다.
생성은 원본이 없으므로 모델이 애매한 문제를 **지어낼** 수 있다.

### 7. ★★ 429 가 한 번도 나지 않았다 — 그리고 R010 수치가 왜 틀렸는지 찾았다

**R011 실측 (2026-09-09 UTC 01:08 ~ 01:32)**

| 지표 | 값 |
|------|-----|
| 슬롯 요청 = LLM 도달 | **270** |
| 최종 통과 | **257건 (95.2%)** |
| 중분류 커버 | ★ **63/63 전부** (중분류당 3~5건) |
| API 호출 | 29회 |
| 토큰 | 164,338 (사고 21.0%) |
| 통과 1건당 토큰 | **639** |
| **429** | ★ **0회** |
| 15분 재개 | 0회 (발동하지 않았다) |

★★ R010은 "호출 4회 / 18,236토큰에서 429" 였다. 오늘은 29회 / 164,338토큰에 아무 일도 없었다.
그 차이를 조사해 **내 도구의 결함**을 찾았다.

```
pipeline-models.mjs   생 fetch 를 쓴다        → 상태 파일에 전혀 기록되지 않았다
pipeline-compare.mjs  GeminiClient 를 쓰지만  → saveState 를 부르지 않았다
```

★ R010 때 그날 먼저 `pipeline:models`(후보 5개 × 프로브 2종 × 재시도 최대 3회)와
`pipeline:compare` 를 돌렸다. **그 호출들이 하나도 세어지지 않았다.**
→ "4회 호출에 429" 라는 관측은 실제 소비보다 훨씬 작은 수치였다.
그 수치를 근거로 "한도가 매우 좁다" 고 추정했는데 그 추정의 근거가 부실했다.
→ 둘 다 고쳤다. 이제 프로브 호출도 예산에 센다.

★ 다만 R010의 429 자체는 실재했다. 어제 일을 다시 측정할 수는 없으므로
"프로브 호출이 세어지지 않아 관측치가 작았다" 까지가 **확인된 것**이고,
"그것이 429의 원인이었다" 는 **추정**이다.

### 8. 상위 모델 503 낭비 요청 집계 (작업 A)

★ 지시대로 별도 집계했다.

| 모델 | 낭비된 요청 |
|------|-----------|
| gemini-3.8-flash | ★ **10회** |
| gemini-3.6-flash | 2회 |
| gemini-3.7-flash | 2회 |
| **합계** | **14회** (전체 HTTP 요청 43회의 32.6%) |

★ 3.8-flash 는 11번의 생성 호출 중 **10번 503** 이었다. 실질적으로 못 쓴다.
★ "1회만 시도하고 내려간다"(R010, `attemptsForNonFinalModel: 1`)는 실제로 적용되어 있음을
코드로 확인했다(`config.ts:142`, `gemini.ts:238-243`). 그 규칙이 없었다면 낭비가 4배였다.

### 9. 429 → 15분 대기 → 1회 재개 (작업 A / Q-62 확정 이행)

구현했다. 상태 파일에 **구간(segment)** 을 나눠 기록한다 — 429 사이 각 구간의 건수·토큰·호출.
★ 하루에 몇 번 재개했고 각 구간에서 몇 건을 처리했는지 알 수 있다.

★ **이번에 429 가 나지 않아 재개 경로는 실행되지 않았다.** 코드는 있고 실측은 없다.
그대로 보고한다. 15분이 적절한지도 **판단 근거가 없다** — 그대로 둔다.

★ Actions 시간 제한: 걸리지 않는다. GitHub 호스팅 러너의 작업 최대 실행 시간은 6시간이고
최악의 경우(429 + 15분 대기 + 재개)도 1시간 미만이다. `timeout-minutes: 90` 을 명시했다.
★ 확인 필요: 공개 저장소 표준 러너의 과금 정책. 정책이 바뀌면 대기 방식을 재검토해야 한다.

### 10. 적재·검수 재사용 (작업 E)

R010의 파일 기반 흐름을 그대로 쓴다. 새로 만들지 않았다.

- `source_id = 'gemini-gen'` 신설 (`migrations/0002`)
- 라이선스 하드코딩(`'CC-BY-SA-4.0'`)을 없애고 `sources.license` 를 읽게 했다
- 화면 문구: `문제 출처` → **`일부 문제 출처`** (D-042)
- ★ **자동 적재하지 않는다.** 건우 판단 전이므로 검수 대기로 둔다

★ 적재 스크립트의 잠복 결함을 하나 고쳤다 — 중복 조회가 `items[0].sourceId` 하나만 봤다.
소스가 하나일 때는 맞았지만 이제 출처가 다른 문제가 함께 있다.
→ `(source_id, source_ref)` 쌍으로 조회한다.

### 11. 검증

| 항목 | 결과 |
|------|------|
| `npm run verify` | 통과 (수치는 R011.txt 6장) |
| 신규 단위 테스트 | ★ 28건. 전부 R011 실측에서 나온 실제 케이스 |
| 카테고리 트리 불변식 | 대분류 참조 / key 중복 / 소분류 2개 이상 / 생성 순서 |
| 생성 순서 | mustSample 우선 + 대분류 번갈아 (중간에 끊겨도 골고루) |
| Actions 워크플로 | ★ `pipeline-generate.yml` 신설. **실제 실행은 여전히 미검증** |

### 12. 남은 문제

- ★ **병목이 옮겨갔다.** 무료 한도가 아니라 **카테고리 트리의 너비**다.
  소분류 294개에 1,000건을 채우려면 소분류당 3.4건인데, 중분류당 3~5건에서 이미 중복이 났다
- ★ **난이도가 거의 1~2 뿐이다** (1:152 / 2:93 / 3:11 / 4:1). 건우가 원한 "2~3 섞기" 가
  지금 프롬프트로는 안 된다. 난이도를 **입력으로 지정**해야 한다 (다음 라운드)
- 인접 중분류 경계 (태평양 / 햄릿 사례)
- Actions 워크플로 실제 실행 검증
- 카테고리 계층 마이그레이션 0003 (건우가 목록을 확정한 뒤)

---

## 2026-09-08 — Track D 착수: 문제 데이터 파이프라인 전 구간 구현 (R010)

### 1. 모델 확정 (Q-59 종결)

★ "목록에 있다고 쓸 수 있는 것이 아니다" 를 확인하려 실제로 호출했다.
R005에서 겪은 404 는 없었고, **다른 문제**가 나왔다 — **503 "high demand"** 다.

| 모델 | 최소 프롬프트 | 실제 크기 프롬프트 | 품질(함정 회피) |
|------|--------------|------------------|---------------|
| 3.8-flash | 2회째 200 | ★ 5회째 200 (45초 대기) | 통과 |
| 3.7-flash | 2회째 200 | 2회째 200 | 통과 |
| 3.6-flash | 1회 200 | ★ 1회 200 | ★ 6/6 |

★ **한 번의 503 을 "쓸 수 없다" 로 단정하면 안 된다.** 재시도로 구분했다.
★ 그러나 품질 차이를 찾지 못했다(세 모델 모두 함정 회피, 일본 인명 성만 표기 포함).
→ 체인 방식으로 확정했다. 상위 모델은 **1회만** 시도하고 내려간다.
  재시도로 매달리면 요청을 낭비하고 그 낭비가 429 를 자초한다.

★ **실제로는 20건 전부 3.6-flash 가 가공했다.** 지시대로 명시한다 —
더 높은 모델을 쓸 수 있었으나 무료 티어 가용성 때문에 쓰지 못했다.
품질 손실은 관측되지 않았다.

### 2. 429 처리와 예산 가드 (Q-54 이행) — ★ 가공 코드보다 먼저 만들었다

★ 그 순서가 옳았음이 바로 증명되었다. 첫 배치가 **2회 호출 만에 429** 를 맞았다.

게이트가 설계대로 동작했다.
- 상태 파일에 `rateLimited: true` 기록
- 다음 실행이 시작하지 않음 (★ 종료 코드 0. 게이트에 걸린 것은 실패가 아니다)
- 지금까지의 결과는 버리지 않고 저장

**한도 실측 (D-034)**

| 관측 | 값 |
|------|-----|
| 429 까지 성공한 호출 | 2회 (약 7,700~10,500토큰) |
| 429 응답 헤더의 한도 정보 | 없음 |
| 429 직후 최소 호출 | ★ 5개 모델 전부 200 |
| 429 직후 실제 크기 호출 | ★ 다시 429 |

★ 어느 차원(RPD/RPM/TPM)인지는 **확인 불가**다. 그러나 관측된 것은 명확하다 —
작은 호출은 통과하고 큰 호출은 막힌다(토큰 기반), 창은 하루보다 짧다.

**대응**: 호출 간격 4초→30초, 배치 10→5, 상위 모델 재시도 1회, 자체 상한, 상태 파일 커밋.

★ **규칙과 실측이 어긋나는 지점을 혼자 결정하지 않았다.**
Q-54의 "429 → 그날 중단" 은 일일 한도를 전제한다. 실측은 더 짧은 창을 가리킨다.
→ 기본 동작은 규칙 그대로 두고, **사람이 판단해 해제**하는 명령만 만들었다
  (`npm run pipeline:reset-limit`. 자동 호출하는 곳이 없다).
→ 규칙 조정은 Q-62, 유료 전환은 Q-63 으로 올렸다.

### 3. ★ 예산 카운터 버그를 스스로 찾아 고쳤다

첫 배치에서 `items` 가 100 으로 기록됐다. 그런데 LLM 에 실제로 도달한 것은 20건이었다.
`stats.input` 을 예산에 더하고 있었기 때문이다.
★ 429 로 중간에 멈추면 손도 대지 않은 건수까지 소비로 기록되어
**남은 예산을 실제보다 적게 본다.** → `llmProcessed` 를 따로 세어 그것을 쓴다.

### 4. 규칙 필터 — ★ 오차단을 두 번 좁혔다

| 단계 | 차단율 | 오차단 |
|------|-------|-------|
| 처음 | 20.8% | ★ 3건 |
| 1차 좁힘 (부정어 있을 때만 차단) | 12.3% | ★ 2건 |
| 2차 좁힘 (인용구 제외 + "is one of" 만) | **10.8%** | **0건** |

★ 차단된 것을 **전수 검토**했다(27건 → 16건 → 14건. 표본이 아니라 전수).

발견한 오차단과 원인
- `"세가의 마스코트는?"` — "of these" 껍데기는 **떼어낼 수 있다.** 떼어내도 정답이 유일하다
- `"…the phrase \"Do not pass Go\"…"` — ★ 부정어가 **인용구 안**에 있었다.
  질문의 논리가 아니라 인용된 게임 문구다 → 인용구를 지운 뒤 부정어를 찾는다
- `"…play as one of the characters, Ellen and Keats?"` — "one of" 가 **배경 설명**이었다
  → 계사(is/was) 뒤에 오는 경우만 잡는다

★ R002가 경고한 "느슨한 필터가 멀쩡한 문제 9%를 버린다" 를 그대로 재현했고,
전수 검토로 잡았다. 그 케이스들을 단위 테스트로 고정했다(33건).

### 5. ★★ 역검증 판정 결함 — 오탈락 6건 전부

첫 실측에서 역검증이 6건을 탈락시켰다. **전부 오탈락이었다.**

```
"원 한 바퀴는 몇 도인가?"   우리 정답 [360, 360도, …]
   역검증 답 "360도" (일치!)   alternatives ["360도", "360"]   → 탈락
"알츠하이머는 어느 부위?"    우리 정답 [뇌, Brain]
   역검증 답 "뇌" (일치!)      alternatives ["뇌", "대뇌"]      → 탈락
```

★ 원인: 모델이 alternatives 에 **같은 답의 표기 변형**을 넣었다.
R002 설계가 말한 "정답이 여럿" 은 **서로 다른 대상**을 뜻한다(일본/캐나다/폴란드처럼).
표기 변형은 오히려 우리가 원하는 것이다. 그것을 근거로 버리면 안 된다.

**고친 방법**
- alternatives 중 **우리 정답 집합 밖에 있는 것**만 비유일성의 증거로 센다
- 모델 답이 우리 집합과 일치하면, 집합 밖 대안이 있어도 **버리지 않고 검수 대기**로 둔다
- ★ 부수 이득: 집합 밖 대안은 **추가할 표기 변형 후보**다.
  실제로 검수에서 `드럼` 에 `드럼 세트` / `드럼킷` 을 추가했다
- 프롬프트에도 "alternatives 에는 서로 다른 대상만" 을 명시했다 (p1 → p2)

### 6. ★ 재판정 경로 (D-035) — 규칙을 고쳐도 데이터를 잃지 않는다

규칙을 고쳤으니 효과를 확인해야 한다. 다시 가공하면 토큰이 든다.
★ 하루 몇 만 토큰인 상황에서 **규칙을 개선할수록 데이터를 잃는** 구조였다.

→ 저장된 모델 응답만으로 판정을 다시 계산하는 경로를 만들었다.
**API 호출 0회로 오탈락 6건을 회복했다.**
★ R002 2-3의 "원본과 가공 결과를 함께 보관한다" 가 실제로 값을 한 지점이다.

### 7. 100건 배치 — ★ 부분완료 (20건만 LLM 도달)

| 지표 | 값 |
|------|-----|
| 수확 | 130건 (요청 3회, 19초) |
| 규칙 필터 차단 | 10.8% |
| LLM 도달 | ★ **20건** (목표 100건. 429 로 중단) |
| 1차 가공 탈락 | 10건 |
| 역검증·규칙 탈락 | 0건 (판정 수정 후) |
| **최종 통과** | **10건** |
| ★ 생존율 | **29.4%** — R002 추산 25%와 부합 |
| 복수 정답 평균 | 3.1개 (2~5) |
| 1건당 토큰 | 약 912 (사고 39.6%) |

★ 목표를 채우지 못한 것을 통과로 보고하지 않는다. 원인은 무료 한도이고 Q-63 으로 올렸다.

### 8. 검수·적재 실제 1회 통과

10건을 직접 검수하고(1차 판단) → 승인 → `approved/` → DB 적재 → 게임 확인까지 통과시켰다.

- 적재 결과 출제 가능 **63건** (시드 53 + 10)
- 두 번 돌려도 안전함 확인 ("적재할 새 문제가 없다")
- ★ 봇 테스트가 63건을 인식했다 — 파이프라인 문제와 시드 문제가 구분 없이 출제 대상이 되었다
- ★ 검수에서 표기 변형을 손으로 추가하는 흐름도 실제로 해 봤다(JSON 직접 편집)

★ 건우의 최종 검수가 남아 있다. 내 승인은 기술적 1차 판단이다.

### 9. 라이선스 (D-036)

★ Q-41이 요구한 **화면 출처 표기가 전혀 없었다.**
D-031 기준 4(지켜야 하는 조건)에 해당하므로 이 라운드에 고쳤다 — 화면 2곳에 추가.
`DATA_LICENSE.md` 와 `questions.license` 는 이미 있었다.
파생 데이터의 share-alike 는 저장소가 Public 이고 가공 결과가 커밋되므로 자연히 충족된다.

### 10. 검증

| 항목 | 결과 |
|------|------|
| `npm run verify` | 통과. typecheck + Vitest **165건**(13 skip) + smoke 10/10 + ui-check 43/43 |
| 파이프라인 단위 테스트 | 33건 신규. 실측에서 나온 실제 케이스 기반 |
| 게이트 동작 | 429 후 다음 실행이 시작하지 않음 (종료 코드 0) |
| 적재 재실행 안전성 | 확인 |
| Actions 워크플로 | ★ 작성 완료, **실제 실행 미검증** |

### 11. 남은 문제

- ★ **Q-63 유료 전환** — 무료 한도로는 1,000건 목표에 수십 일이 걸린다
- ★ **Q-62 429 종류 구분** — 확정 규칙(그날 중단)을 조정할지
- Actions 워크플로 실제 실행 검증
- 100건 배치 완주 (한도 회복 후 `npm run pipeline:process -- --limit 100`)
- 위키데이터 어댑터 (Q-40 순서상 다음)

---

## 2026-09-08 — 알림을 토스트로 전환 + 성공 후 잔존 결함 수정 (R009)

건우가 Phase 2 재확인에서 4항목을 통과 확인하고 UX 문제 2건을 지적했다.

### 1. 지적 1 — 배너가 스크롤 최상단에 있어야 보인다

**★ D-027 이 절반만 이뤄진 상태였다.**
표시 경로는 만들었지만, 로비가 스크롤이 길어서 아래쪽을 보고 있으면 화면 밖이었다.
"표시 경로를 만들었다" 는 달성했고 "사람 눈에 도달한다" 는 미완이었다.

→ 화면 고정 토스트로 바꿨다. 표시 경로는 그대로 한 곳이다(D-027 원칙 유지).

**위치를 아래로 정한 근거** (D-032)

| 후보 | 장점 | 문제 |
|------|------|------|
| 위쪽 | 모바일 키보드에 안 가려진다 | ★ Phase 3의 문제 지문·남은 시간을 가린다 |
| **아래쪽** | ★ Phase 3의 핵심 정보를 안 가린다. 시선·손이 이미 아래에 있다 | iOS 키보드에 가려질 수 있다 |

지시가 "Phase 3에서 문제 지문과 남은 시간을 가리지 않을 위치를 지금 고를 것" 이었으므로
게임의 핵심 정보 쪽을 피했다. iOS 키보드 한계는 09-BACKLOG 에 적었다.

**실측으로 잡은 것**: `.wrap` 아래 여백을 처음 140px 로 잡았더니 320px 에서
푸터의 로그아웃 버튼과 겹쳤다. 180px 로 늘려 해결했다.
겹침 여부는 ui-check 가 좌표로 검사한다(채팅 입력창 / 전송 버튼 / 푸터).

**단순하게 유지했다** (지시): 중요도 분류·호버 정지·여러 개 쌓기를 만들지 않았다.
표시 슬롯이 `ToastContent | null` 하나이므로 개수 상한 장치도 필요 없다.
같은 에러 연타는 App 이 매번 새 객체를 넣어 effect 가 재실행되면서
타이머만 다시 시작된다. 별도 장치가 없다.

지속 시간 7초: 세 줄 합계 70~90자, 초당 10~13자 → 6~9초의 중간.

### 2. 지적 2 — 성공한 뒤에도 이전 에러가 남는다  ★ 실제 결함

빈 방 ID 로 실패 → 올바른 ID 로 입장 성공 → 방 안에서도
"방 ID를 입력해 주세요." 가 남았다.
★ 이미 해결된 문제를 화면이 계속 문제라고 말한다. 자동 만료로는 해결되지 않는다.

**원인**: 지시의 추정이 맞았다. 띄우는 코드는 여러 곳인데 걷어내는 코드가 없었다.
`setNotice` 호출 지점은 5곳, `setNotice(null)` 은 사용자 닫기 하나뿐이었다.

**고친 방법 — 한 곳에서** (D-032)

`viewKey`(loading / terminated / auth / room:방ID / home)를 계산하고,
그 값이 바뀌면 알림을 지운다. 화면마다 각자 지우지 않는다.

★ 이 effect 는 에러 effect 보다 **먼저** 선언해야 한다.
한 커밋에서 둘이 함께 실행되면 나중에 선언된 쪽이 이긴다. 에러가 남는 편이 안전하다.

**어디까지 했고 왜 멈췄는가**: "에러 원인 해소" 를 코드별로 짝짓지 않았다.
화면 전환 + 자동 만료로 이번 증상이 전부 해결되고, 남는 경우를 찾지 못했다.
코드별 짝짓기는 코드가 늘 때마다 짝을 추가해야 하고 빼먹으면 정확히 지금과 같은 결함이 된다.
설정값 에러는 화면에 실시간 검증 문구가 이미 있어 원인 해소가 그쪽에 보인다.

### 3. ui-check 갱신 (D-028 규칙 1)

★ **"보인다" 를 DOM 존재로 판정하지 않기로 했다.**
R008의 배너는 DOM 에 있었지만 스크롤을 내리면 화면 밖이었다.
DOM 검사만으로는 통과했을 것이다. 이번 결함을 잡지 못했다는 뜻이다.

→ `getBoundingClientRect()` 로 화면 좌표를 구해 뷰포트 안에 완전히 들어오는지 본다.
조작 대상과의 겹침도 사각형 교차로 계산한다.

추가한 항목
- ★ 스크롤을 맨 아래로 내린 뒤 게임 시작 → 알림이 뷰포트 안에 보이는가
- ★ 알림이 채팅 입력창 / 전송 버튼 / 푸터를 가리지 않는가 (좌표)
- ★ 같은 에러 연타 시 하나만 있는가
- 닫기로 즉시 사라지는가 / 자동으로 사라지는가
- ★ 화면 전환(방 생성) 시 이전 알림이 사라지는가
- message / detail / code 세 줄이 모두 있는가

**결과 43항목** (레이아웃 10 + 동작 33). 전부 통과.

★ 이 도구의 네 번째 오탐도 기록했다. 배너를 토스트로 바꾸면서 검사 선택자
(`.notice-code`)를 함께 고치지 않아 에러 표시 3건이 실패로 나왔다.
표시 방식을 바꾸면 검사도 함께 고쳐야 한다.

### 4. DB 정리 — ★ 지시받은 추정이 틀렸다

지시: "계정 edge / chrome 은 ui-check 가 만든 것으로 보인다. 정리 로직이 왜
동작하지 않았는지 확인해 고쳐라."

**확인 결과 ui-check 가 만든 것이 아니다.**

| 근거 | 내용 |
|------|------|
| 이름 규칙 | ui-check 는 `uic{stamp}_h` / `uic{stamp}_g` 만 만든다. `edge` / `chrome` 을 만들 수 없다 |
| 시각 | 두 계정은 2026-09-08 10:02:32 / 10:02:37 (KST) 생성. ★ 내 첫 ui-check 실행은 10:37 이었다. **35분 전**이다 |
| 정리 결과 | `uic%` 계정은 **0개**였다. 실행마다 "테스트 계정 2개 정리" 로그도 남아 있었다 |

★ 즉 **정리 로직은 동작했다.** 두 계정은 건우가 Edge / Chrome 두 브라우저로
Phase 2 수동 확인을 하며 만든 것으로 보인다(이름과 시각이 그것을 가리킨다).

★ 다만 R008 보고서에서 내가 "건우가 쓴 계정으로 **보여** 지우지 않았다" 라고
추정으로 남긴 것이 혼동의 원인이었다. 근거(시각·이름 규칙)를 함께 적었어야 했다.

**그래도 실제 구멍이 하나 있었다.** 정리는 `finally` 에서만 했다.
프로세스가 강제 종료되면(Ctrl+C, 타임아웃) `finally` 가 돌지 않아 계정이 남는다.
→ ★ **시작할 때도 `uic%` 를 한 번 쓸어낸다.** 실측 확인: 가짜 `uic` 계정 2개를
심어 두고 실행하니 "앞선 실행의 잔여 계정 2개 정리" 로 사라졌다.
★ 사람이 만든 계정은 건드리지 않는다(접두어로만 지운다).

남아 있던 데이터는 지시대로 지웠다. accounts=0 / rooms=0 / games=0 / questions=53.

### 5. UI 완성도 처리 방침 (D-031)

Phase 7까지 참을 것과 지금 고칠 것의 기준을 정했다.

★ **지금 고친다** — 정보가 도달하지 않는다 / 기능을 오해하게 만든다 / 조작을 막는다 /
숫자·상태가 틀리게 보인다 / 핵심 상호작용을 방해한다
**Phase 7로 미룬다** — 여백·정렬·색·애니메이션·일관성. 정보는 도달하고 조작도 되는 것

기록 위치: 09-BACKLOG.md "1-2. UI 다듬기 (Phase 7)" 절을 새로 만들었다.

★ 이번 두 지적은 **둘 다 결함**으로 분류했다.
지적 1을 "보기 불편한 것" 으로 보지 않은 이유: **안 보이면 없는 것과 같다.**
R008 결함의 본질이 "서버는 거부했는데 사람이 모른다" 였고,
스크롤을 올려야 보이는 것은 실질적으로 같은 상태다.

### 6. 검증

| 항목 | 결과 |
|------|------|
| `npm run verify` | **통과.** typecheck + Vitest 132건 + smoke 10/10 + ui-check **43/43** |
| 320px 토스트 실측 | 높이 133px, 세 줄(message 1 + detail 3 + code) 전부 표시, 뷰포트 안, 가로 넘침 없음 |
| 겹침 좌표 검사 | 채팅 입력창 / 전송 버튼 / 푸터 전부 겹치지 않음 |
| 잔여 계정 청소 | 가짜 `uic` 계정을 심어 실측 확인 |

### 7. 남은 문제

- 건우 확인 4항목 (R009 보고서 7장). ★ 특히 "스크롤을 내린 상태에서 게임 시작"
- iOS 소프트 키보드와 아래쪽 고정 토스트 (09-BACKLOG)
- Track D 는 다음 라운드

---

## 2026-09-08 — 브라우저 확인에서 나온 결함 수정 + 사람 경로 검증 체계 (R008)

### 1. 결함: "게임 시작" 을 눌러도 아무 반응이 없다

**★ 원인은 지시받은 추정과 달랐다.**
지시에는 "클라이언트가 버튼을 disabled 로 만들었을 가능성이 높다" 고 되어 있었다.
코드를 확인한 결과 `disabled` 는 `만들기` / `입장` / 회원가입 제출 버튼에만 있고
**"게임 시작" 에는 없었다.**

실제로는 전부 정상이었다. 버튼이 활성이었고, 클릭이 전달되었고,
서버가 `NOT_ENOUGH_QUESTIONS` 로 옳게 거부했고, 클라이언트가 그 에러를 상태에 저장까지 했다.

**★ 없던 것은 표시 경로 하나다.**
`App.tsx` 가 안내 문구를 화면마다 각자 그리고 있었고,
`{notice && …}` 가 **방이 없는 화면의 return 안에만** 있었다.
로비 화면의 return 에는 없었다.
→ 로비에서 발생하는 **모든** 서버 에러가 보이지 않았다. `NOT_ENOUGH_QUESTIONS` 만의 문제가 아니었다.

**고친 방법 — 개별 수정이 아니라 구조 (D-027)**

1. **셸을 하나만 둔다.** 화면별 `return` 을 없애고 `view` 를 계산해 한 곳에서 렌더한다.
   `<Notice>` 는 화면 종류와 무관하게 항상 같은 자리에 있다.
   ★ Phase 3의 문제 화면을 만들어도 표시를 빼먹을 수 없다
2. **`detail` 을 함께 보여준다.** 실제 숫자와 해야 할 일이 거기 있다
3. **조용히 반환하는 코드를 없앤다.** 빈 방 ID 로 "입장" 을 누르면 무반응이었다
4. **핸들러 예외도 사람에게 알린다.** `guard.ts` 는 로그만 남기고 끝냈다.
   ★ `INTERNAL` 은 그때까지 한 번도 전송되지 않는 코드였다
5. **`BAD_REQUEST` 에 어느 요청인지 담는다.** 받은 값은 담지 않는다

**전수 점검 결과**: 서버 에러 코드 11종 전부에 대해 사람 경로 도달 가능성을 표로 확인했다.
수정 전에는 로비 화면에서 6종이 도달 불가였고 `INTERNAL` 은 전송 자체가 없었다.
표는 D-027 에 있다.

★ 도달할 수 없는 경로가 하나 남아 있고 그것은 의도적이다 —
설정값 범위 위반은 클라이언트가 서버로 보내지 않는다(숫자 한 글자마다 에러가 왕복하면
화면이 에러로 도배된다). 그 경로의 안전장치는 에러 전파가 아니라 `validateRoomSettings`
**코드 공유**다(D-026). 서버 쪽 거부는 봇 테스트가 따로 검증한다.

### 2. "내보내기" 버튼 — 구현되어 있고 동작한다

건우가 접속 종료 상태를 만들었으나 버튼을 찾지 못했다고 보고했다.

**확인 결과**: Q-15 확정 기능이 Phase 1에 구현되어 있고 정상 동작한다.
자동 확인으로 렌더와 동작(목록에서 사라지는 것, 시스템 메시지)까지 검증했다.

**★ 재현하지 못했다.** 가장 유력한 설명은 **방장이 아닌 창에서 봤을 가능성**이다.
이 버튼은 조건 세 개가 모두 맞아야 나타난다 — 내가 방장 / 상대가 접속 종료 표시 / 5초 경과.
방장 창을 닫아 접속 종료를 만들면 남은 창은 방장이 아니므로 보이지 않는다.
★ 확인 불가다. 건우의 화면을 직접 보지 못했다.

**★ 그러나 문서에 실제 결함이 있었다.**
`05-STATUS.md` 의 Phase 1 표에 **이 기능 행이 아예 없었다.**
구현은 되어 있는데 문서에 없었으므로 "구현되었는지" 를 문서로 확인할 수 없었다.
→ 행을 추가하고 표시 조건까지 적었다. ★ 문서가 사실과 다른 것이 결함보다 나쁘다.

**발견성도 보강했다.** 접속 종료자가 있을 때 안내를 띄운다.
방장에게는 "내보내기로 자리를 비울 수 있습니다(방장만 가능)",
방장이 아니면 "방장만 할 수 있습니다".
★ 조건부로 나타나는 UI 는 **왜 안 보이는지도** 알려줘야 한다.

### 3. 프록시 로그 — ★ 지시받은 전제가 실측과 달랐다

지시: "탭 닫기·새로고침 때 나는 정상 로그이므로 조용히 처리하라."

**세 상황을 각각 재현했다.**

| 상황 | 프록시 로그 |
|------|-----------|
| socket.io 연결을 FIN 없이 강제 종료 (3회) | **없음** |
| ★ 실제 Chrome 에서 프록시 경유 WebSocket 을 맺고 탭 닫기 | **★ 없음** |
| ★ 서버 프로세스가 죽기 | ★ `ECONNRESET` → 이어서 `ECONNREFUSED` 반복 (14줄) |

★ **이 로그는 "서버가 사라졌다" 를 정확히 알려주고 있었다.**
탭을 닫아서 나는 로그가 아니다. 침묵시키면 "서버를 안 켰다" 를 알 수 없게 된다.
지시에도 "정상적 종료만 걸러라" 가 있었고, 실측 결과 **걸러야 할 정상적 종료가 없었다.**

→ 침묵시키지 않고, 한 줄로 바꾸고 5초 안의 반복을 모았다.
서버 강제 종료 시 **20줄 → 2줄.** 두 줄 모두 원인과 조치를 담고 있다.

★ 구현 함정: `proxy.on('error')` 를 달아도 Vite 자신의 로그는 그대로 나온다.
처음에 그렇게 만들었더니 로그가 오히려 **늘었다**(14 → 20줄).
`customLogger` 로 그 한 종류만 가로채는 방식으로 고쳤다.

### 4. ui-check 를 정식 도구로 승격 (Q-61 (B) 승인)

`ws` 를 devDependency 로 추가하고 `scripts/ui-check.mjs` 로 옮겼다.
`npm run verify` 에 포함했다. Chrome 이 없으면 **실패가 아니라 건너뛰기**다.

**★ 레이아웃 측정에서 동작 확인까지 확장했다** (제안받은 항목).
실제 Chrome 을 조작해 버튼을 누르고 화면을 읽는다. 소켓을 직접 부르지 않는다.
두 사람이 필요한 검사는 별도 브라우저 컨텍스트로 만든다(쿠키 분리 = 시크릿 창).

**결과: 31항목.** 레이아웃 10 + 동작 21.
★ 이 도구가 R008의 두 결함을 **수정 전에 자동으로 재현**했다.

**★ 이 도구가 스스로 틀린 적이 세 번 있다.** 전부 실측으로 잡았다.

| 오탐 | 원인 |
|------|------|
| "50문제" 가 2줄로 보였다 | 사각형 개수를 셌다. 브라우저는 글자 종류 경계에서 상자를 쪼갠다 |
| 없는 배지를 있다고 판정 | 안내 문구에도 "접속 종료" 가 들어 있었다 |
| 방 ID 를 `/` 로 읽어 게스트 입장이 실패 | 방 없는 화면에도 "초대 링크로 입장" 이 있었다 |

★ 교훈: **텍스트로 화면 상태를 판정하지 않는다.** 구조(선택자·주소)로 판정한다.

### 5. ★ 같은 유형의 사고가 세 번 반복된 것에 대한 대책 (D-028)

| 라운드 | 사고 |
|-------|------|
| R005 | 봇이 사람과 다른 경로로 서버를 띄워 실행 불가를 놓쳤다 |
| R006 | 고치고 실행 확인 게이트를 만들었다 |
| R007 | 봇이 소켓으로 직접 요청해 클라이언트를 우회했다 |

★ 세 번 모두 **"서버는 옳은데 사람이 쓰는 경로에서는 다르게 동작한다"** 다.

**구조적 원인**: 봇은 소켓 클라이언트다. 사람의 경로는 브라우저 → 클라이언트 코드 → 소켓이다.
봇은 중간을 건너뛰므로 **클라이언트 코드의 결함은 원리적으로 잡을 수 없다.**
봇 테스트를 더 열심히 써서 해결되는 문제가 아니다.

**대책**: 계층별 검증 범위를 표로 못 박고, 규칙 세 개를 세웠다 (D-028).

1. 서버에 새 거부 경로를 만들면 ui-check 에 "사유가 화면에 도달하는가" 를 추가한다
2. 조건부로 나타나는 UI 를 만들면 ui-check 에 "실제로 나타나는가" 를 추가한다
3. 자동화할 수 없는 것은 목록으로 관리하고 매 라운드 사람에게 확인받는다

★ 자동화하지 **않기로** 한 것과 그 이유도 적었다. 특히 한글 IME 는
CDP 로 가짜 조합 이벤트를 만들 수는 있으나 그것은 실제 IME 의 동작이 아니다.
**통과가 아무것도 보장하지 못하는 테스트는 있는 것이 더 위험하다.**

### 6. 확인 절차 문서 개선

건우가 절차를 따라가다 두 번 막혔다. 그 관점으로 10-TESTING 7장을 다시 썼다.

- **조건부 UI 의 조건을 명시했다.** "카운트다운 초" 입력란은
  시작 방식을 "카운트다운" 으로 먼저 골라야 나타난다 — 이것이 빠져 있었다
- ★ **"무엇이 안 보이는 것이 정상인가" 를 적었다.** 게임 시작 후 타이머가 없는 것을
  결함으로 오해했다. Phase 별 "지금 없는 것" 표를 절차 맨 앞에 넣었다
- 임시 패널 문구도 고쳤다 — "문제와 30초 타이머는 Phase 3에서 나옵니다.
  지금 보이지 않는 것이 정상입니다."
- "어느 창이 방장인지 항상 의식한다" 를 준비 절차에 넣었다
- 2번 창의 `Phase 2` 표시로 옛 빌드를 구분하는 방법을 넣었다

### 7. 검증

| 항목 | 결과 |
|------|------|
| `npm run verify` | **통과.** typecheck + Vitest 132건(13 skip) + smoke 10/10 + ui-check 31/31 |
| ui-check 수정 전 | ★ 두 결함을 자동으로 재현 (15/17) |
| ui-check 수정 후 | ★ 31/31 |
| Chrome 없는 환경 | 건너뛰기 동작 확인 (`UICHECK_CHROME` 에 없는 경로 지정 → 종료 코드 0) |
| 프록시 로그 | 서버 강제 종료 시 20줄 → 2줄. 탭 닫기는 원래부터 0줄 |

### 8. 남은 문제

- 건우 재확인 4항목 (R008 보고서 8장)
- "내보내기 버튼이 안 보였다" 는 재현하지 못했다 — **확인 불가**.
  재확인 절차 (3)번에 "안 보이면 먼저 이것을 확인한다" 를 넣었다
- Track D 는 다음 라운드

---

## 2026-09-07 — Phase 2 (로비 설정 / 경험률 / 게임 시작) + UI 라벨 규칙 (R007)

### 1. UI 결함 수정 — "전송" 버튼 글자가 세로로 쪼개졌다

**무엇을 했는가**: 원인을 추측하지 않고 헤드리스 Chrome(CDP)으로 실제 레이아웃을 측정했다.

측정 방법은 `Range.getClientRects()` 로 만들어진 줄 상자의 **top 값 종류를 세는** 것이다.
높이를 line-height 로 나누는 추정이 아니라 브라우저가 실제로 만든 줄을 센다.

> ★ 처음에는 사각형 **개수**를 셌는데, 브라우저가 글자 종류 경계에서 텍스트 상자를
> 쪼개기 때문에 "50문제" 같은 숫자+한글 라벨을 한 줄인데도 줄바꿈으로 오탐했다.
> 도구 자체의 오탐을 먼저 잡고 나서 판정했다.

**원인**: 버튼이 flex 항목이고 기본값이 `flex-shrink: 1` / `min-width: auto` 였다.
같은 행의 입력창이 `width: 100%` 라 버튼이 한 글자 폭까지 눌렸고,
`white-space` 기본값이 `normal` 이라 한글 두 글자 사이에서 줄이 바뀌었다.

★ 720px 화면에서도 버튼 폭이 56.9px 로 눌려 있었다. 좁은 화면만의 문제가 아니었다.
★ "복사" 버튼만 멀쩡했던 이유는 그 하나에만 `white-space: nowrap` 이 있었기 때문이다.
즉 규칙이 아니라 우연이었다.

**규칙으로 고쳤다** (D-022)

1. `button` / `.badge` / `.seat` / `.preset` 전체에 `white-space: nowrap`
2. 모든 버튼에 `flex: 0 0 auto` (늘어나야 하는 `.tab` 은 클래스가 덮어쓴다)
3. "입력 + 버튼 한 줄" 배치를 `.field-row` **하나로 통일**했다.
   `.invite-row` / `.chat-input` 처럼 전용 클래스를 여러 개 두는 것이 이 버그의 구조적 원인이었다
4. `h1`(방 제목)은 제외 — 30자까지 허용되므로 여러 줄이 되는 것이 정상이다

**함께 발견한 것**: 같은 원인으로 **"방 나가기" 버튼도 390px 이하에서 두 줄로 쪼개져 있었다.**
지적받은 곳만 고쳤다면 그것은 그대로 남았을 것이다.
참가자 줄에는 `flex-wrap: wrap` 을, 방 제목 쪽에는 `min-width: 0` 을 추가했다
(긴 제목이 버튼을 화면 밖으로 밀어내지 않게).

**검증**: 320 / 360 / 390 / 480 / 720px 에서 로그인·로비·카운트다운 3화면.
수정 전 5/10 → 수정 후 **15/15 통과** (검사 대상 라벨 로비 21개 / 카운트다운 15개).

### 2. Phase 2 구현

| 영역 | 내용 |
|------|------|
| 설정 검증 | `shared/settings.ts` 의 `validateRoomSettings()` 를 서버·클라이언트가 공유 (D-026). 테스트 35건 |
| 문제 풀 집계 | `db/questions.ts`. ★ 출제 대상 조건(`status='approved' AND is_active AND question_type`)을 파일 한 곳에만 둔다 |
| 경험률 | Q-12. "53문제 중 0문제 (0.0%)". ★ 분모 0 방어. 로비 진입·참가자 변동 시에만 조회 |
| 출제 가능 수 | Q-21. 참가자 중 한 명 이상이 미경험인 문제 수. ★ 게임 시작 직전 반드시 재조회 |
| 카운트다운 | T01~T04. 전역 tick 이 처리. 방마다 타이머를 두지 않는다 |
| 클라이언트 표시 | 서버 `endsAt` + 시계 오프셋. ★ 0에 도달해도 상태를 바꾸지 않고 서버 이벤트를 기다린다 |
| 게임 레코드 | `db/games.ts`. games / game_players INSERT. ★ 진행 중 `final_score` 를 쓰지 않는다 |

**동시성에서 신경 쓴 것 두 가지**

1. **`room.startingGame` 동기 게이트.** 게임 시작은 DB 조회(await)를 포함하므로,
   그 사이 tick 이 다시 돌거나 방장이 버튼을 두 번 누르면 게임이 두 번 시작된다.
   await **앞에서** 플래그를 동기적으로 세우는 것이 유일한 방어다.
2. **await 뒤 상태 재확인.** 조회를 기다리는 동안 방장이 카운트다운을 취소했거나
   사람이 다 나갔을 수 있다. "검증했으니 지금도 유효하다" 는 가정을 두지 않았다.

**함께 고친 정합성 문제 하나**

방이 사라지는 경로가 두 개인데(마지막 참가자 퇴장 / 활성 0명 10분) 열린 `games` 행을
닫는 처리가 없었다. 그대로 두면 다음 기동에서 부팅 정리 절차가 `server_restart` 로
**잘못** 기록한다. `rooms/lifecycle.ts` 의 `closeOpenGame()` 하나를 두 경로가 함께 부르게 했다.
★ 한쪽만 고치면 나머지 경로에서 같은 문제가 남는다.

### 3. 판단이 필요했던 것

**즉시 시작(T02)인데 Phase 3가 없다** → 상태를 `QUESTION_ACTIVE` 로 올리고 문제를 내지 않는다.
"게임이 시작되기 직전 상태" 라는 Phase 2 목표에 맞다.
★ 임시 코드에 `TEMP-P3-01` ~ `03` 표식을 달고 05-STATUS.md 에 목록을 만들었다.
소스에서 `TEMP-P3` 를 grep 하면 세 자리가 다 나오고, Phase 3 완료 조건은 그 결과가 0건이 되는 것이다.

**카운트다운 중 활성 0명** → PAUSED 를 구현하지 않았다 (D-023).
★ 부분 구현하면 막다른 길이 생긴다. PAUSED 중에는 방 삭제 타이머가 멈추는데
나오는 경로(resume / 30분 포기 → GAME_RESULT)가 Phase 2에 없어 **방이 영구히 남는다.**
대신 T04 의 확정 조건("활성 ≥ 1")만 지켜 만료를 보류했다.
최종 규칙과 다른 점은 "남은 시간을 재계산하지 않는다" 하나다.
`tick.ts` 에 교체할 자리를 주석으로 남기고, 봇 시나리오 `empty` 로 현재 동작을 단정했다.
★ Phase 5에서 그 테스트가 실패하는 것이 교체를 빼먹지 않게 하는 장치다.

**카운트다운 만료 시점에 출제 가능 수가 부족해지면** → LOBBY 로 되돌리고 이유를 알린다 (D-025).
명세에 없던 경로다. 자동으로 문제 수를 줄이는 것은 "설정한 값과 실제 값이 조용히 달라지는" 것이라
택하지 않았다.

**참가자 집합에 접속 종료자를 포함한다** (D-024). 로비의 접속 종료자는 여전히 슬롯을 갖고
그 게임에 참가하므로, 빼면 돌아온 사람이 이미 경험한 문제를 받는다.

### 4. 검증

| 항목 | 결과 |
|------|------|
| `npm run verify` | **통과.** typecheck + Vitest 132건(13 skip) + smoke 10/10 |
| `npm run bot -- lobby` | **36/36 단정 통과** |
| `npm run bot -- countdown` | **33/33 단정 통과** |
| `npm run bot -- empty` | **3/3 단정 통과** |
| Phase 1 회귀 (join / duplicate / reconnect / host) | 전부 통과 |
| UI 실측 (320~720px, 3화면) | **15/15 통과** |
| 브라우저 실제 화면 | 헤드리스 Chrome 스크린샷으로 로비·카운트다운 확인 |

★ 봇 테스트는 R006에서 정한 대로 **사람과 같은 경로**(`server/dist/index.js`)로 서버를 띄운다.

> ★ 이번에 한 번 걸린 것: 이전 세션에서 띄워 둔 서버가 3000번을 잡고 있어
> 봇이 **옛 빌드**에 붙었고 첫 실행이 "경험률 수신 대기 시간 초과" 로 실패했다.
> R006의 사고와 같은 종류(테스트가 의도한 대상과 다른 것을 검증)이므로
> 낡은 프로세스를 종료하고 봇이 직접 띄우게 한 뒤 다시 돌렸다.

### 5. 남은 문제

- 브라우저 수동 확인 — 건우가 직접 (R007 보고서 7장)
- PAUSED (Phase 5), 결과 화면 (Phase 4), 문제 출제 (Phase 3)
- UI 실측 스크립트를 정식 도구로 승격할지 (Q-61). `ws` 를 전이 의존성으로 쓰므로
  정식화하려면 devDependency 추가가 필요하다 — 의존성 추가는 혼자 결정하지 않는다

---

## 2026-09-07 — `npm run dev` 실행 불가 사고 수정 (R006)

### 무엇이 일어났는가

`npm run dev` 가 서버를 띄우지 못했다.

```
Error [ERR_MODULE_NOT_FOUND]: Cannot find module 'server\src\config.js'
imported from server\src\index.ts
```

Phase 1 코드는 정상이었다. **깨진 것은 dev 실행 경로 하나였다.**

### 원인

tsconfig 의 `moduleResolution: NodeNext` 는 상대 import 에 컴파일 결과물의 확장자(`.js`)를
쓰도록 요구한다. 반면 `node --experimental-strip-types` 는 import 문자열을 재작성하지 않고
문자 그대로 파일을 찾는다. 두 규칙이 각각 옳고 조합이 불가능하다.

실측 확인: `--experimental-strip-types` 로 `'./dep.js'` 는 실패, `'./dep.ts'` 는 성공.
Node 22.18 에는 `.js` → `.ts` 재매핑이 없다.

★ 저장소 전체 상대 import 57건을 감사했다. 전부 `.js` 확장자로 **일관**되어 있었다.
즉 소스가 틀린 것이 아니라 **실행기 선택이 틀렸다.**

### ★ 왜 R005에서 발견되지 않았는가

정직하게 적는다. 세 검증이 각각 다른 이유로 못 잡았다.

| 검증 | 왜 못 잡았는가 |
|------|--------------|
| typecheck | `tsc` 는 `./config.js` 를 컴파일 후 파일로 해석한다. TS 관점에서 이 코드는 옳다 |
| build | 같은 이유. 컴파일이 성공하고 `dist/config.js` 가 실제로 만들어진다 |
| 봇 테스트 21항목 | ★ **서버를 `node server/dist/index.js` 로 띄웠다.** 컴파일 산출물이라 정상 동작했다. `npm run dev` 는 한 번도 실행하지 않았다 |

**★ 세 번째가 이번 사건의 본질이다.** 테스트가 사람이 쓰는 실행 경로와 다른 경로를 썼다.
그래서 "테스트 전부 통과"와 "실행 불가"가 동시에 성립했다.

typecheck·build 통과는 컴파일 가능성만 보장한다. **실행 가능성은 보장하지 않는다.**

### 어떻게 고쳤는가

세 선택지를 비교하고 **"dev 도 컴파일 산출물을 실행한다"** 를 택했다.
근거는 [07-DECISIONS.md](07-DECISIONS.md) D-020.

핵심 이유: 다른 선택지는 깨진 경로를 *고치지만*, 이것은 그 경로를 *없앤다*.
이제 `npm run dev` / `npm start` / `smoke` / `bot` 이 전부 같은 파일을 실행한다.
소스를 한 줄도 고치지 않았고 의존성도 늘리지 않았다.

### 재발 방지

1. `npm run smoke` — 빌드 → 기동 → `/healthz` → 클라이언트 서빙 → 소켓 핸드셰이크 →
   종료 → 포트 해제. 9항목
2. `npm run verify` = typecheck + test + smoke. **라운드 종료 게이트**
3. `npm run bot` 이 서버가 없으면 사람과 같은 경로로 직접 띄운다
4. `server/package.json` 의 깨진 `dev` 스크립트를 **제거**했다. 남겨 두면 다시 밟는다
5. dist 부재 시 `--force` 빌드 (tsbuildinfo 만 남아 빌드가 no-op 되는 함정)
6. [10-TESTING.md](10-TESTING.md) 0장에 "매 라운드 마지막에 `npm run verify`" 를 절차로 넣었다
7. 같은 문서 7장에 **브라우저 수동 확인 절차**를 넣었다.
   한글 IME 조합 중 Enter 와 모바일 화면은 봇으로 검증할 수 없다

### 작업 중 발견한 것

**smoke 스크립트 자체의 오탐 1건.**
종료 판정을 `exit` 콜백의 `code` 만으로 했는데, Windows 에서 `child.kill()` 은 즉시 종료라
`code=null, signal='SIGTERM'` 이 온다. `code` 만 보면 "신호로 종료됨"과 "아직 안 죽음"이
둘 다 `null` 이라 구분되지 않았다. 첫 실행에서 실제로 이 오탐이 났다.
→ `signal` 을 함께 추적하고 판정 기준을 "프로세스 소멸 + 포트 해제" 로 바꿨다.

**클라이언트는 문제가 없었다.** Vite 는 `'./api.js'` 를 `/src/api.ts` 로 정상 해석한다.
실측으로 확인했다(`/src/App.tsx` 응답에 `from "/src/api.ts"` 가 보인다).

### 검증

| 항목 | 결과 |
|------|------|
| `npm run dev` | ★ 정상 기동. `/healthz` 200 |
| `npm run smoke` | 9/9 통과 |
| `npm run bot` (서버 없는 상태) | 자동 기동 → duplicate 시나리오 통과 → 자동 종료 |
| `npm run dev:client` | Vite 5173 정상. `/api` 401(미로그인), `/healthz` 프록시 200 |
| Vite 모듈 해석 | `from "/src/api.ts"` — `.js` 지정자를 `.ts` 로 해석 확인 |
| Vitest | 97건 통과 / 13건 skip |
| typecheck / build | 통과 |

### 남은 문제

- 브라우저 수동 확인 4항목은 건우가 직접 해야 한다 (10-TESTING.md 7장)
- 터미널 Ctrl+C 로 graceful shutdown 핸들러가 실행되는지는 확인하지 못했다 (확인 필요)
- Track D 는 다음 라운드로 미뤘다

### 다음 작업

**R007 = Track D** (문제 데이터 파이프라인). R005 9-4의 순서 그대로.

---

## 2026-09-07 — Phase 1 완료 (계정 / 세션 / 방) + Gemini·터널 검증

### 무엇을 했는가

Phase 1 전체(계정·세션·방·방장·메모리 방 관리 구조·클라이언트·봇 클라이언트)와
그에 앞선 두 가지 검증 — Gemini API 키·모델·프롬프트, 그리고 Q-53(터널 URL 유지 여부).

### 왜 했는가

Phase 1은 그 자체 기능보다 **Phase 3의 게임 상태가 얹힐 뼈대를 세우는 것**이 목적이다.
전역 tick, 방 레지스트리, 인바운드 공통 검사, 개인별 브로드캐스트, 스냅샷 생성이 그것이다.
이것을 나중에 만들면 Phase 3에서 전부 뜯어야 한다.

Q-53은 운영 절차가 두 갈래로 남아 있어 닫아야 했다.
Gemini는 Track D 착수 전에 "쓸 수 있는가"를 확인해야 했다.

### 발견한 문제와 해결

**1. ★ R002가 전제한 Gemini 모델을 쓸 수 없다**

`gemini-2.5-flash` / `gemini-2.5-flash-lite` 는 `GET /models` 목록에는 나오지만
`generateContent` 호출 시 404 를 반환한다.

> "no longer available to new users. Please update your code to use models/gemini-3.6-flash"

→ **목록 존재 여부만으로 판단하면 안 된다.** 실제 호출로 확인해야 한다.
검증 스크립트가 후보를 순서대로 호출해 첫 성공 모델을 쓰도록 만들었다.
1차 가공 `gemini-3.6-flash`, 역검증 `gemini-3.5-flash-lite` 로 잠정 채택(Q-59).

**2. ★ 사고(thinking) 토큰이 크다**

프롬프트 1,481 / 출력 1,291 인 요청의 `totalTokenCount` 가 5,403이었다.
차이 약 2,631이 사고 토큰이다.
→ **TPM 한도를 계산할 때 보이는 토큰의 3~4배로 잡아야 한다.** Q-54에 기록했다.

**3. 로컬 `.env` 키와 GitHub Secrets 키가 서로 다른 값이다**

양쪽을 각각 검증했더니 둘 다 유효하지만 값이 다르다(길이 39자 / 53자).
의도한 것이면 문제없으나, 한쪽을 폐기했을 때 혼동이 생긴다. Q-60으로 올렸다.

**4. PowerShell 5.1이 BOM 없는 `.ps1` 을 ANSI로 읽어 한글이 깨졌다**

`verify-tunnel-resilience.ps1` 이 파서 에러로 실행되지 않았다.
→ `.ps1` 은 UTF-8 BOM + CRLF 로 저장한다. `.gitattributes` 정책과 별개로
PowerShell 5.1의 제약이다.

**5. 봇 클라이언트가 부분 갱신 이벤트를 반영하지 않아 검증이 무의미했다**

처음 작성한 봇은 `room.state` 스냅샷만 받고 `room.playerJoined` /
`room.connectionChanged` 를 무시했다. 그래서 "참가자 1명", "활성 인원 2명" 처럼
서버가 옳게 동작하는데도 틀린 값을 보고했다.
→ 부분 갱신 핸들러를 넣고, **표시 유예 5초와 활성 인원 즉시 반영을 실제로 단정하도록** 고쳤다.
로그만 찍고 검증하지 않는 테스트는 없는 것보다 나쁘다.

**6. `RULES.HEARTBEAT_INTERVAL_MS` 가 30초로 잘못 들어가 있었다** (지시받은 수정)

Q-02 확정값은 4분인데 상수는 30,000이었다. 240,000으로 고쳤다.
클라이언트가 아직 heartbeat 를 보내지 않아 동작에는 영향이 없었으나,
RULES 상수의 존재 이유가 "규칙 수치를 한 곳에 모아 놓치지 않게 하는 것"이므로
그 안에 틀린 값이 있으면 목적 자체가 무너진다.
→ 전체 대조 결과 다른 불일치는 없었고, 누락된 상수 6개를 보강했다(R005 3장).

### 영향 범위

새로 만든 것

- `server/src/` — config / seq / tick / auth(password, session) / db(accounts, rooms) /
  http(authRoutes) / rooms(types, registry, emit, snapshot) / socket(guard, index)
- `client/src/` — api / useRoom / AuthScreen / Lobby, App 전면 교체
- `scripts/` — bot.mjs / reset-password.mjs / verify-gemini.mjs / verify-tunnel-resilience.ps1
- `.github/workflows/verify-gemini.yml`

고친 것

- `shared/src/protocol.ts` — HEARTBEAT_INTERVAL_MS 수정, 상수 6개 추가
- `docs/` — 02 / 05 / 07 / 08 / 10 / 11

### 검증

| 항목 | 결과 |
|------|------|
| Vitest | 97건 통과 / 13건 skip |
| typecheck / build | 통과 |
| 비밀값 차단 6항목 | 전부 정상. **히스토리 유출 0건** |
| Gemini 키 (로컬 / Secrets) | 양쪽 유효. 로그에 키 노출 0건 |
| Gemini 판정 정확도 | 샘플 6문제 **6/6 기대와 일치** |
| Gemini 복수 정답 배열 | 변형 많은 6문제 accept 6/6, **평균 4.0개.** "잉글랜드" 함정 회피 |
| Gemini 역검증 | 5/5 일치. **비유일 정답 2건을 ambiguous=true 로 정확히 탐지** |
| **Q-53 터널 URL 유지** | **유지됨.** 100초 차단 후 같은 URL 200, WebSocket 재연결, bootedAt 동일 |
| 방화벽 규칙 제거 | 확인됨 (QUIZWEB* 0건) |
| 봇 join 11명 | 10명 입장 / 11번째 ROOM_FULL |
| 봇 duplicate | session.terminated 수신 + 첫 연결 끊김 + 방 승계 |
| 봇 reconnect | 활성 인원 즉시 1, 표시 유예 2.7초 true → 7.2초 false, 색상 유지 |
| 봇 host | 10초 미이전 → 30초 이전 → 복귀해도 미반환 |
| 봇 chat | 10명 × 20개 = 200건 전송 / 200건 수신, 누락 0 |
| 방 오류 구분 | ROOM_NOT_FOUND / ROOM_CLOSED / ALREADY_HAS_ROOM |
| 계정 규칙 | 아이디 대소문자 무시, `Player` ≠ `player`, 비번 3자 거부 |
| 로그인 실패 메시지 | 아이디 없음과 비번 오류가 동일 문구 |
| **부팅 정리 회귀** | 방 8개 잔존 → 재시작 → 0개 → **같은 사람이 방 재생성 성공** |

### 남은 문제

- 게임 로직 전체 미구현 (Phase 2 이후)
- `maskAnswers()` 미구현 (Phase 6). 테스트 13건 skip 대기
- Track D 미착수. R006에서 시작한다
- Q-54(Gemini 한도) / Q-59(모델 확정) / Q-60(키 불일치) 미결

### 다음 작업

**R006 = Track D** (문제 데이터 파이프라인). 게임 Phase와 라운드 단위로 번갈아 진행한다.
그 다음 R007 = Phase 2 (로비 설정·경험률·게임 시작).

---

## 2026-09-07 — Phase 0 완료

### 무엇을 했는가

Phase 0 전체. 저장소 문서 골격, 모노레포 스캐폴딩, DB(스키마·마이그레이션·시드·백업),
shared 순수 함수 구현과 테스트, 최소 서버·클라이언트, 외부 공개(터널) 검증.

### 왜 했는가

R001에서 Phase 0을 신설한 이유는 "인프라 제약을 Phase 5에서 발견하면 되돌리는 비용이 크다"였다.
게임 로직을 만들기 전에 **실제로 외부에서 접속되는 walking skeleton** 을 먼저 세운다.

### 발견한 문제와 해결

**1. 부팅 시 정리 절차가 없으면 방을 다시 만들 수 없게 된다** (설계 결함)

`rooms` 에 "1인당 열린 방 1개" 부분 UNIQUE 인덱스가 있는데, 방 삭제는 메모리에서 일어난다.
프로세스가 죽으면 `closed_at` 이 NULL인 방이 DB에 남고, 메모리에는 없으므로 영원히 닫히지 않는다.
그 사람은 다시는 방을 만들 수 없다. **로컬 PC 서버는 껐다 켜는 것이 일상이라 반드시 발생한다.**

→ `server/src/db/bootCleanup.ts` 를 만들어 부팅 시 잔여 게임(`server_restart`)과 방을 닫는다.
`question_experiences` 는 삭제하지 않는다(guide 25절).

**2. `buildNormalizedIndex` 의 인덱스 매핑이 이모지에서 어긋났다** (실제 버그)

정규화 결과 문자열과 원문 인덱스 대응표를 만들 때 **코드 포인트 단위로 세고 있었다.**
이모지처럼 서로게이트 페어(코드 유닛 2개)인 문자에서 `norm.length` 와 `map.length` 가 어긋나
이후 인덱스가 전부 밀렸다. 테스트가 잡았다.

→ 코드 유닛마다 map 항목을 하나씩 넣도록 고쳤다.
이 함수는 Phase 6 마스킹의 기반이므로 여기서 잡은 것이 다행이다.

**3. `g` 플래그 정규식으로 `.test()` 를 호출하고 있었다** (잠재 버그)

`ZERO_WIDTH_RE` 에 `g` 플래그가 있는데 `.test()` 를 호출하면 `lastIndex` 가 전진해
같은 입력에 대해 호출마다 다른 결과가 나온다.

→ 판정용 비-global 정규식을 분리했다. 회귀 테스트를 추가했다.

### 영향 범위

새로 만든 것: `docs/` 12개, `shared/src/` 5개 모듈 + 4개 테스트, `server/src/`,
`client/src/`, `migrations/0001_init.sql`, `scripts/` 5개, `data/seed/`,
`docker-compose.yml`, `.env.example`, `vitest.config.ts`

### 검증

| 항목 | 결과 |
|------|------|
| Vitest | **97건 통과**, 13건 skip(Phase 6 예정) |
| 빌드 | shared / server / client 전부 성공 |
| 마이그레이션 | 15개 테이블 생성 확인 |
| 시드 | 53문제 / 정답 표기 139행 |
| 부팅 정리 절차 | 잔여 방 1 → 0, 게임 `server_restart`, 제약 해소 후 방 생성 성공 |
| 커넥션 풀 유휴 종료 | `dbActiveMs` 가 약 60초에서 멈춤 (설정대로 동작) |
| Q-14 제약 | 같은 사람의 두 번째 방 생성이 DB에서 거부됨 |
| 헬스체크 | 로컬·터널 양쪽 200 |
| **WebSocket 터널 통과** | `transport=websocket` 확인 |
| 시계 오프셋 (로컬) | RTT 1ms / offset +4.5ms |
| 시계 오프셋 (터널) | RTT 133~257ms / offset −21~+49.5ms |
| 터널 종료 시 서버 영향 | **없음.** `bootedAt` 유지 확인 |
| cloudflared 재시작 | **URL 변경됨** (quick tunnel은 프로세스 시작 시 새로 발급) |

### 남은 문제

- **네트워크 단절(프로세스는 생존) 시 URL 유지 여부를 강제로 재현하지 못했다.**
  방화벽 규칙에 관리자 권한이 필요했다. 로그 분석상 URL은 프로세스 시작 시 1회 발급되므로
  유지될 것으로 **추정**하나 확인이 필요하다. 절차는 `11-DEPLOY.md` 에 두 경우를 모두 적었다
- `maskAnswers()` 미구현 (Phase 6). 테스트 13건이 skip 상태로 대기 중
- 게임 로직 전체 미구현 (Phase 1 이후)

### 다음 작업

Phase 1 — 계정 / 방. 상세는 `05-STATUS.md` 의 Phase 1 표.

---

## 2026-09-04 — 저장소 초기화 (R003)

Git 저장소를 만들고 R001~R003 설계 기록을 백업했다.
의사결정 기록이 로컬에만 있는 상태를 해소하는 것이 목적이었다.

- `.gitignore` 로 `.env` 계열과 `tmp/` 차단. `git add --dry-run` 으로 실검증
- `.gitattributes` 로 개행을 LF 고정
- `ai-out/README.md` 에 "정본은 docs/" 명시

커밋: `4aae952`(R001~R002 기록), `0a40239`(R003 기록)

## 2026-11-10 — V050 이모지 제목 문항 751 전수 판정 (VERIFY · 판정만 · DB 없음)

- 무엇을: 블라인드 3(이모지 + 갈래만) → 판정 3(유일성 · 보편성 · 세대 · 변형 · 힌트). 결과 ok 578 · fix 151 · drop 22.
- 쓴 것: generated/g057 41 파일 verify 칸만 · `ai-out/V050.txt` · `audit/v050-emoji.json` · `v050-blind.json` · 13 C131 · CV-185~186 · scripts/v050-merge.mjs.

- V051(2026-11-11): 노래 2차 정리 대조 — 레전드 63 동의 60 · 엇갈림 3 · titleKo 변형 5 · genre 틀림 2 · weak 45 · 웹 0 · `ai-out/V051.txt` · `audit/v051-song.json` · 13 C136.

- V052(2026-11-12): gpt 다듬기 시범 06·07 전수 검수 — ok 180 · fix 4 · taste 9 · 재구성 쪽 3 · fact 3 → 다듬기 · 블라인드 175/187 · `ai-out/V052.txt` · `audit/v052-tone.json` · 13 C138.
