**라이어 투표의 긴 닉네임과 같이 하기 일시정지 화면부터 확인하는 걸 추천합니다.** 라이어는 고를 사람의 이름이 단추 밖으로 밀릴 수 있고, 일시정지 화면은 저장된 360×600 사진에서도 단추 높이 차이와 안내 문구의 짧은 끝줄이 보입니다.

360 CSS px 기준으로 현재 코드와 저장된 R133 사진을 대조했습니다. 삼성 인터넷에서 새로 재현하지는 않았습니다. 확신도는 코드에서 확인되는 동작과 실제 글자 폭에 따라 달라지는 부분을 구분해 매겼습니다.

| # | 종류 | 화면 · 상태 | 파일:줄 | 왜 그렇게 되는지 | 확신 |
|---|---|---|---|---|---|
| 1 | 1. 좁아지는 칸 | 같이 하기 → 공방 목록 → 30자에 가까운 제목의 방. 앞부분이 같은 방 두 개는 목록에서 이름을 구별하기 어렵습니다. | [Directory.tsx:83](/C:/work/quiz-web/client/src/gongbang/Directory.tsx:83) · [styles.css:11743](/C:/work/quiz-web/client/src/styles.css:11743) · [CreateRoom.tsx:111](/C:/work/quiz-web/client/src/gongbang/CreateRoom.tsx:111) | 상태 칸이 52px을 먼저 차지하고 오른쪽 인원수와 잠금 아이콘도 폭을 씁니다. 제목은 남은 폭에서 한 줄로 줄임표 처리됩니다. 목록에서 줄을 누르면 입장 동작으로 이어집니다. | 높음 |
| 2 | 1. 좁아지는 칸 | 노래 모드 → 최종 결과 → 긴 곡을 10자 닉네임의 참가자가 맞힌 줄. 곡명과 가수명이 빨리 잘립니다. | [SongStage.tsx:222](/C:/work/quiz-web/client/src/SongStage.tsx:222) · [styles.css:11463](/C:/work/quiz-web/client/src/styles.css:11463) | 표지는 32px 고정이고, 정답자 이름과 응답 시간도 폭이 줄지 않습니다. 곡명과 가수명이 들어 있는 칸만 줄고, 두 줄 모두 각각 줄임표로 끝납니다. | 중간 |
| 3 | 3. 고정 문구 줄바꿈 | 같이 하기 → 판 일시정지 → 방장이 재개할 수 있는 상태. 360×600 사진에서 재개 안내 끝의 `세요.`만 다음 줄에 남습니다. | [Paused.tsx:102](/C:/work/quiz-web/client/src/Paused.tsx:102) · [styles.css:249](/C:/work/quiz-web/client/src/styles.css:249) · [360×600 사진](/C:/work/quiz-web/docs/design/r133/r133c-방-일시정지-방장-재개-단추-360x600.png) | 안내를 일반 `.note` 문단 하나로 그려, 카드 안쪽 폭이 부족하면 문장 끝이 잘게 꺾입니다. 390×844 사진에서는 한 줄입니다. | 높음 |
| 4 | 4. 같은 줄 단추 높이 차이 | 같은 일시정지 화면의 [재개]와 [종료]. 두 단추의 위아래 끝이 어긋납니다. | [Paused.tsx:104](/C:/work/quiz-web/client/src/Paused.tsx:104) · [styles.css:326](/C:/work/quiz-web/client/src/styles.css:326) · [styles.css:3975](/C:/work/quiz-web/client/src/styles.css:3975) | 줄의 세로 중심은 맞추지만 [종료]에만 `.tiny`의 작은 글자와 위아래 3px 여백이 적용됩니다. 저장 사진에서도 차이가 보입니다. | 높음 |
| 5 | 4. 같은 줄 단추 높이 차이 | 혼자 하기 → 마지막 문제가 아닌 문제의 해설 → [일시정지]와 [다음 문제]가 같이 보일 때. | [SoloScreen.tsx:769](/C:/work/quiz-web/client/src/solo/SoloScreen.tsx:769) · [styles.css:11995](/C:/work/quiz-web/client/src/styles.css:11995) · [styles.css:12388](/C:/work/quiz-web/client/src/styles.css:12388) | 버튼의 최소 높이가 각각 36px과 44px입니다. 폭 720px 이하에서는 [다음 문제]만 남은 가로폭까지 채웁니다. | 높음 |
| 6 | 7. 창이 뜨는 자리 | 공방 목록 하단의 [빠른 입장 옵션]은 가운데에, 바로 옆 [방 만들기]는 화면 맨 아래에 뜹니다. | [Directory.tsx:164](/C:/work/quiz-web/client/src/gongbang/Directory.tsx:164) · [CreateRoom.tsx:81](/C:/work/quiz-web/client/src/gongbang/CreateRoom.tsx:81) · [styles.css:2734](/C:/work/quiz-web/client/src/styles.css:2734) · [styles.css:11806](/C:/work/quiz-web/client/src/styles.css:11806) | 두 창 모두 같은 바탕 틀을 쓰고, [방 만들기]에만 모바일에서 아래에 붙이는 규칙이 적용됩니다. | 높음 |
| 7 | 8. 상태가 바뀌면 단추가 움직임 | 방 → ☰ → 초대 → [코드 복사]나 [링크 복사]. 누른 단추가 `복사됨`으로 바뀌는 동안 옆 단추도 움직입니다. | [InvitePopup.tsx:42](/C:/work/quiz-web/client/src/InvitePopup.tsx:42) · [styles.css:3946](/C:/work/quiz-web/client/src/styles.css:3946) · [styles.css:12491](/C:/work/quiz-web/client/src/styles.css:12491) | 복사한 단추의 글자가 1.6초 동안 짧아집니다. 두 단추의 폭은 글자에 맞고 줄 전체는 가운데 정렬이라, 옆 단추의 가로 좌표도 바뀝니다. | 높음 |
| 8 | 8. 상태가 바뀌면 단추가 움직임 | 라이어 → 변론 뒤 최종 투표 → [죽인다]와 [살린다]를 번갈아 선택. 체크가 옮겨갈 때 두 단추의 경계도 움직입니다. | [LiarStage.tsx:438](/C:/work/quiz-web/client/src/LiarStage.tsx:438) · [styles.css:10214](/C:/work/quiz-web/client/src/styles.css:10214) · [styles.css:272](/C:/work/quiz-web/client/src/styles.css:272) | 선택된 단추에만 `✓`를 글자로 덧붙입니다. 각 단추가 글자 폭만큼 커지는 구조라 선택을 바꾸면 단추 사이의 경계가 이동합니다. | 높음 |

**다른 종류의 흠**

- **선택 표시까지 들어갈 공간이 부족합니다.** 라이어 첫 투표에서 한글 10자 닉네임 두 개가 같은 줄에 오도록 하고 하나를 선택하면 글자나 체크가 단추 테두리까지 밀릴 수 있습니다. 모바일에서 단추 두 개를 한 줄에 배치하고, 이름은 줄바꿈 없이 표시하며, 선택한 뒤에만 체크를 덧붙입니다. **중간.** 실제 단말에서 이름과 체크의 오른쪽 끝을 단추 테두리와 비교하면 확인됩니다. [LiarStage.tsx:418](/C:/work/quiz-web/client/src/LiarStage.tsx:418) · [styles.css:10165](/C:/work/quiz-web/client/src/styles.css:10165) · [styles.css:10345](/C:/work/quiz-web/client/src/styles.css:10345)
- **닫기 단추의 실제 누름 영역이 창마다 다릅니다.** [방 만들기]의 ✕는 28×28px입니다. 초대 창처럼 `Sheet`를 쓰는 창은 같은 크기로 보여도 모바일에서 누름 영역을 44×44px로 넓힙니다. [방 만들기]의 정원 −/+도 각각 36px로, 화면 원칙의 최소 40px에 못 미칩니다. **높음.** [CreateRoom.tsx:88](/C:/work/quiz-web/client/src/gongbang/CreateRoom.tsx:88) · [CreateRoom.tsx:120](/C:/work/quiz-web/client/src/gongbang/CreateRoom.tsx:120) · [styles.css:3818](/C:/work/quiz-web/client/src/styles.css:3818) · [styles.css:11803](/C:/work/quiz-web/client/src/styles.css:11803) · [styles.css:12219](/C:/work/quiz-web/client/src/styles.css:12219) · [화면 원칙](/C:/work/quiz-web/docs/26-UI-PRINCIPLES.md:32)

**자동 검사에 더할 측정**

1. 360×600에서 한글 10자 닉네임·30자 방 제목·`미디어와 콘텐츠`·기출 딱지를 해당 화면에 넣고, 문서와 열린 창 안쪽의 가로 넘침을 각각 잽니다.
2. 제목·닉네임·안내는 글자 자체의 사각형을 재서 잘림과 마지막 줄에 한두 글자만 남는 경우를 잡습니다.
3. 위 막대에서 하던 단추 높이·세로 중심 비교를 카드와 창의 행동 줄에도 적용합니다. 복사·투표 전후에는 같은 단추의 좌표를 비교합니다. [기존 검사](/C:/work/quiz-web/scripts/ui-check-r132-screens.mjs:17)
4. 단추 중앙뿐 아니라 가장자리도 눌러 실제 누름 영역을 잽니다. 이미 있는 중앙 가림 검사로는 28px과 44px의 차이를 잡기 어렵습니다. [기존 검사](/C:/work/quiz-web/scripts/ui-check-r130-clip.mjs:106)