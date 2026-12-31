# 게임 상태 머신과 Socket 프로토콜

> 게임 규칙 자체는 [01-GAME-RULES.md](01-GAME-RULES.md) 가 정본이다.
> 이 문서는 그 규칙을 **어떤 상태 전이와 어떤 이벤트로** 구현하는지를 정한다.

---

## 1. ★ 동시성 설계 원칙 — 가장 먼저 읽을 것

이 프로젝트에서 **가장 깨지기 쉽고, 깨졌을 때 가장 발견하기 어려운** 규칙이다.

### 원칙

1. **방 단위 직렬 처리.** Node는 단일 스레드 이벤트 루프이므로, 하나의 이벤트 핸들러가
   `await` 없이 끝까지 실행되는 동안 다른 이벤트가 끼어들 수 없다.
2. **★ 판정과 상태 전환은 하나의 동기 실행 블록에서 수행한다. 그 블록 안에 `await` 를 절대 넣지 않는다.**
3. **판정에 필요한 데이터는 문제 시작 시점에 메모리로 미리 로드한다** —
   정답 집합, 참가자별 경험 여부, 힌트, 마스킹용 표기.
4. **DB 기록은 상태 전환이 끝난 뒤 비동기로 한다.** DB 쓰기 실패가 게임 진행을 막지 않는다.
5. 모든 인바운드 이벤트에 서버 수신 시 단조 증가 시퀀스를 부여한다.

### 왜 이렇게까지 강조하는가

누군가 "여기서 경험 여부를 한 번 더 확인하자"며 판정 블록에 `await` 한 줄을 넣는 순간,
그 지점에서 다른 이벤트가 끼어들 수 있게 되어 **두 명이 동시에 정답자가 될 수 있다.**

- 에러가 나지 않는다
- 평소에는 정상 동작한다
- 동시 입력이 정확히 겹치는 순간에만 발생한다
- 재현이 매우 어렵다

**대응**: 판정 함수 이름에 규칙을 박아 넣고(`resolveQuestionSync`), 함수 상단에 이유를 주석으로 남기고,
동시 정답 100회 반복 테스트를 CI에 넣는다.

### 두 겹 방어 장치

**장치 A — `resolved` 플래그**

상태 전환 함수의 첫 줄에서 동기적으로 확인·설정한다.

```
if (q.resolved) return;   // 이미 끝난 문제
q.resolved = true;        // 여기서 즉시 세운다
```

이 두 줄 사이에 `await` 가 없으므로 두 번째 요청이 끼어들 수 없다.
`QUESTION_ACTIVE → QUESTION_RESOLVED` 가 문제당 정확히 한 번만 일어난다.

**장치 B — `epoch` (문제 세대 번호)** ★

클라이언트는 `chat.send` / `skip.vote` / `host.forceSkip` 에 **자신이 보고 있는 epoch** 를 담는다.
서버는 수신 시 현재 문제의 epoch와 비교해, 다르면 **정답 판정에서 제외하고 채팅으로만 표시한다.**

**왜 상태 검사만으로는 부족한가.**
사용자가 `QUESTION_RESOLVED` 구간(5초)에 "훈민정음"을 입력했고, 그 메시지가 네트워크 지연으로
5초 뒤 **다음 문제가 시작된 직후** 서버에 도착했다면, 서버 상태는 이미 `QUESTION_ACTIVE` 이므로
상태 검사를 통과한다. 그리고 새 문제의 정답이 우연히 "훈민정음" 이면 정답 처리된다.

이것이 게임 규칙이 명시적으로 금지한 바로 그 상황이다. epoch가 다르면 판정하지 않으므로 원천 차단된다.

> epoch는 **재개(PAUSED → 원래 상태)에서는 증가시키지 않는다.** 같은 문제를 이어서 하기 때문이다.
> 증가하는 시점은 새 문제를 시작할 때뿐이다.

---

## 2. 상태 정의

`room.state` 6종. `game.endReason` 5종은 [01-GAME-RULES.md](01-GAME-RULES.md) 6장 참조.

### LOBBY

| 항목 | 내용 |
|------|------|
| 보유 데이터 | room{id,title,hostAccountId} / players[] / settings / settingsLocked=false / chatBuffer(500) / lastGameSettings / experienceRates / hostGraceUntil |
| 채팅 | O (정답 판정 대상 없음) |
| 스킵 투표 | X |
| 방장 액션 | 설정 변경 / 게임 시작 / 접속 종료자 강제 퇴장 |
| 입장·퇴장 | O |
| 시간 제한 | 없음. 활성 0명 10분이면 방 삭제 |

### COUNTDOWN

| 항목 | 내용 |
|------|------|
| 추가 데이터 | countdownEndsAt / settingsLocked=true |
| 채팅 | O (정답 판정 대상 없음) |
| 스킵 투표 | X |
| 방장 액션 | **카운트다운 취소** / 접속 종료자 강제 퇴장. 설정 변경은 불가 |
| 입장 | **O** (카운트다운 중 신규 입장 허용) |
| 시간 제한 | 설정값(3~60초). 만료 시 첫 문제 시작 |

### QUESTION_ACTIVE

| 항목 | 내용 |
|------|------|
| 추가 데이터 | game{id,startedAt,plannedQuestionCount,usedQuestionIds} / currentQuestion{epoch, index, questionId, text, categoryName, **answersNorm(Set)**, displayAnswer, **answersRaw**, hint, hintPushed, explanation, **experiencedAccountIds(Set)**, startedAt, endsAt, **resolved**} / skipVotes(Set) / scores(Map) |
| 채팅 | O |
| 정답 판정 | 조건: `state=QUESTION_ACTIVE` AND `resolved=false` AND `epoch 일치` AND `수신시각 ≤ endsAt` AND `발신자 connected` AND `미경험자` AND `정규화 일치` |
| 스킵 투표 | O (활성 2명 이상) |
| 방장 액션 | 강제 스킵 / 강제 종료 / 접속 종료자 강제 퇴장 |
| 입장 | O (중간 참가) |
| 시간 제한 | **정확히 40초** (R034). 남은 30초에 일반 힌트(있는 문제만), 남은 15초에 초성 힌트를 서버가 push (`generalHintPushed` / `hintPushed` 로 1회만) |

### QUESTION_RESOLVED

| 항목 | 내용 |
|------|------|
| 추가 데이터 | resolution{epoch, reason, winnerAccountId, displayAnswer, explanation, nextAt} |
| 채팅 | **O** (입력창을 닫지 않는다) |
| 정답 판정 | **X.** 이 구간의 메시지는 어떤 문제의 정답으로도 판정되지 않는다 |
| 스킵 투표 | X. 강제 스킵 요청은 무시한다 |
| 방장 액션 | 강제 종료 / 접속 종료자 강제 퇴장 |
| 입장 | O. **★ 이 구간 입장자도 경험 기록을 남긴다** (정답을 봤기 때문) |
| 시간 제한 | 5초. **마지막 문제에서는 이 상태를 거치지 않는다** |

> `epoch` 는 이 상태에서 아직 증가하지 않는다. 다음 문제를 시작할 때 증가한다.

### PAUSED ★

| 항목 | 내용 |
|------|------|
| 추가 데이터 | **pausedFrom**(어느 상태에서 멈췄는지) / pausedAt / **remainingMs** / 그리고 멈추기 전의 currentQuestion 전체, epoch, resolved, skipVotes, hintPushed, scores 를 그대로 보존 |
| 채팅 | O (**정답 판정은 하지 않는다**) |
| 정답 판정 | X |
| 스킵 투표 | X |
| 방장 액션 | **재개** / 강제 종료 / 접속 종료자 강제 퇴장 |
| 입장·퇴장 | O |
| 시간 제한 | ★★ **5분.** 초과 시 **방 폭파** (게임은 `abandoned` 로 닫힌다). Q-82 개정. 설정값 `PAUSE_ABANDON_MS` |
| 서버 tick | **PAUSED 방은 건너뛴다.** 타이머가 흐르지 않는다 |
| 방 삭제 타이머 | ★ **적용하지 않는다.** PAUSED 는 자기 만료 타이머(5분)만 갖는다 (D-066) |
| 방장 이전 타이머 | 활성 0명 동안 **정지한다** (이전할 대상이 없다). ★★ 단 활성 ≥ 1 이면 **PAUSED 중에도 돈다** — 방장이 안 돌아오면 아무도 재개를 누를 수 없기 때문이다 |

### GAME_RESULT

| 항목 | 내용 |
|------|------|
| 추가 데이터 | result{gameId, endReason, ranking[], lastQuestionReveal, abortedNote} |
| 채팅 | **O** (결과 화면에서도 유지) |
| 정답 판정 / 스킵 | X |
| 방장 액션 | 다시 하기 / 로비로 / 접속 종료자 강제 퇴장 |
| 입장 | O (결과 화면을 본다) |
| 시간 제한 | 없음. 방장 액션 대기. 활성 0명 10분이면 방 삭제 |

---

## 3. 전이표

형식: `[ID] 출발 → 도착 / 트리거 / 조건 / 부수 효과`

### 게임 시작

| ID | 전이 | 트리거 | 조건 | 부수 효과 |
|----|------|--------|------|----------|
| T01 | LOBBY → COUNTDOWN | 방장 `game.start` | startMode=countdown, 문제 수 1~200, 카운트다운 3~60, **출제 가능 수 ≥ 설정 수**, 활성 ≥ 1 | settingsLocked=true, countdownEndsAt 설정 |
| ~~T02~~ | (삭제 — R034 / D-153) | | 시작은 항상 5초 카운트다운(T01 → T04)이다. 즉시 시작 경로를 코드에서 지웠다 | |
| T03 | COUNTDOWN → LOBBY | 방장 `game.cancelCountdown` | — | settingsLocked=false |
| T04 | COUNTDOWN → QUESTION_ACTIVE | `now ≥ countdownEndsAt` | 활성 ≥ 1, **출제 가능 수 ≥ 설정 수 (재확인)** | games INSERT, 점수 0 초기화, **[문제 시작 공통 절차]** |

> **T04 에서 출제 가능 수를 다시 확인한다** (Phase 2 구현에서 추가, D-025).
> 카운트다운 중 신규 입장이 허용되므로(Q-11) 참가자 집합이 바뀔 수 있고,
> 출제 가능 수는 참가자 집합의 함수다. 사람이 나가면 줄어들 수 있다.
> 부족하면 게임을 시작하지 않고 **LOBBY 로 되돌리고 이유를 알린다.**
>
> ★ **Phase 2 시점의 한계**: 활성 0명이면 T20(PAUSED)로 가야 하지만
> PAUSED 가 Phase 5이므로, 지금은 T04 의 "활성 ≥ 1" 조건만 지켜 **만료를 보류**한다.
> 사람이 돌아오면 그때 시작된다. 근거와 차이점은 [07-DECISIONS.md](07-DECISIONS.md) D-023.

### 문제 종료 — 정답 공개 경로 (경험 기록 O)

| ID | 전이 | 트리거 | 조건 | 부수 효과 |
|----|------|--------|------|----------|
| T06 | QUESTION_ACTIVE → QUESTION_RESOLVED | 정답 일치 메시지 | 2장 판정 조건 전부 만족 (★ R034 — 마지막 문제도 여기로 온다) | `resolved=true`(동기), 정답자 +1, **경험 기록**, answer_events INSERT, game_questions UPDATE(correct), nextAt=now+5000 |
| T07 | QUESTION_ACTIVE → QUESTION_RESOLVED | `now ≥ endsAt` | resolved=false, 마지막 문제 아님 | 정답 공개, **경험 기록**, resolution=timeout |
| T08 | QUESTION_ACTIVE → QUESTION_RESOLVED | 스킵 투표 임계 도달 | 활성 ≥ 2, votes ≥ threshold, 마지막 문제 아님 | **시간 종료와 동일 경로.** 정답 공개, **경험 기록**, resolution=skip_vote |
| T09 | QUESTION_ACTIVE → QUESTION_RESOLVED | 방장 `host.forceSkip` | resolved=false, 마지막 문제 아님 | T08과 동일. resolution=host_skip |
| T10 | QUESTION_RESOLVED → **GAME_RESULT** | `now ≥ nextAt` | **마지막 문제** (index ≥ total) | ★★ R034 (Q-17 개정 / D-152) — 마지막 문제도 T06~T09 로 정답을 공개하고 **5초 뒤** 결과로 간다. endReason=completed, `lastQuestionReveal` 에 정답을 담는다 |

### 문제 종료 — 정답 미공개 경로 (경험 기록 X)

| ID | 전이 | 트리거 | 조건 | 부수 효과 |
|----|------|--------|------|----------|
| T11 | QUESTION_ACTIVE → GAME_RESULT | 방장 `host.forceEnd` | 언제든 | **정답 미공개, 경험 미기록.** game_questions.resolution=aborted, 현재 점수로 순위 확정, endReason=force_ended. **이미 지나간 문제의 경험 기록은 삭제하지 않는다** |
| T12 | QUESTION_RESOLVED → GAME_RESULT | 방장 `host.forceEnd` | — | 정답은 이미 공개됐고 경험 기록도 이미 남았다. 그대로 유지. endReason=force_ended (★ R035 — 마지막 문제면 completed) |
| T13 | PAUSED → GAME_RESULT | 방장 `host.forceEnd` | — | T11과 동일 처리 |
| T14 | PAUSED → **방 폭파** | ★ **PAUSED 5분 초과** (설정값) | — | ★★ Q-82 개정. 결과 화면으로 가지 않고 **방이 사라진다.** games 는 `abandoned` 로 닫힌다. 정답 미공개, 경험 미기록. ★ 근거: 아무도 없는 방에 결과 화면을 띄워 둘 이유가 없다 |
| T24 | 게임 중 → **방 폭파** | ★★ **마지막 활성자의 `room.leave`** | 게임 중(COUNTDOWN/QUESTION_\*/PAUSED) | ★★★ Q-82. **즉시 폭파한다.** PAUSED 로 가지 않고 5초도 기다리지 않는다. games 는 `abandoned` 로 닫히고, 진행 중이던 문제는 `aborted`. 정답 미공개, 경험 미기록 |

### 다음 문제 / 게임 완료

| ID | 전이 | 트리거 | 조건 | 부수 효과 |
|----|------|--------|------|----------|
| T15 | QUESTION_RESOLVED → QUESTION_ACTIVE | `now ≥ nextAt` | 다음 문제 선정 가능 | **[문제 시작 공통 절차]**. epoch += 1, skipVotes 초기화 |
| T16 | QUESTION_RESOLVED → GAME_RESULT | `now ≥ nextAt` | **다음 문제 선정 불가** | endReason=no_questions, abortedNote="출제할 수 있는 문제가 모두 소진되어 조기 종료되었습니다" |

### 일시정지 ★

| ID | 전이 | 트리거 | 조건 | 부수 효과 |
|----|------|--------|------|----------|
| T20 | COUNTDOWN → PAUSED | 활성 0명 | **즉시. 유예 없음** | pausedFrom=COUNTDOWN, remainingMs = countdownEndsAt − now |
| T21 | QUESTION_ACTIVE → PAUSED | 활성 0명 | 즉시 | pausedFrom=QUESTION_ACTIVE, remainingMs = endsAt − now. currentQuestion/epoch/resolved/skipVotes/hintPushed 보존 |
| T22 | QUESTION_RESOLVED → PAUSED | 활성 0명 | 즉시 | pausedFrom=QUESTION_RESOLVED, remainingMs = nextAt − now |
| T23 | PAUSED → pausedFrom | **방장 `game.resume`** | 활성 ≥ 1 | 종료 시각 = now + remainingMs 로 재계산, **epoch 증가 없음**, 전원에게 `game.resumed` 로 새 종료 시각 브로드캐스트 |

> **LOBBY와 GAME_RESULT는 PAUSED로 가지 않는다.** 타이머가 없으므로 멈출 것이 없고,
> 기존 방 삭제 경로(활성 0명 10분)를 그대로 탄다.

> ★★ **T24(즉시 폭파)와 T21(PAUSED)의 갈림길은 "어떻게 이탈했는가" 하나다** (Q-82).
> 나가기 버튼이면 T24, 그 외(끊김·새로고침·터널·창 닫기)면 T20~T22 다.
> 판정은 `room.leave` 핸들러에서 **markDisconnected 하기 전에** 한다 —
> 끊은 뒤에 세면 자기 자신이 이미 빠져 활성 0명이 되어 구분할 수 없다.

> ★ **방 폭파 경로는 하나다** (`destroyRoom`). 진입로는 넷 —
> (1) T24 마지막 활성자 나가기 (2) T14 PAUSED 만료
> (3) 로비·결과 화면에서 마지막 참가자 퇴장 (4) 활성 0명 10분 (Q-14).

### 결과 화면 이후

| ID | 전이 | 트리거 | 부수 효과 |
|----|------|--------|----------|
| T30 | GAME_RESULT → LOBBY → **COUNTDOWN** | 방장 `game.again` | settings ← lastGameSettings, 점수·진행 초기화, **경험 기록 유지**, **접속 종료자 슬롯 반환** → ★★ R035: **곧바로 T01 (5초 카운트다운)**. 부족하면 LOBBY + 안내 |
| T31 | GAME_RESULT → LOBBY | 방장 `game.toLobby` | T30 의 로비 정리까지만. **자동 시작하지 않는다** (R035 부터 T30 과 다르다) |

### 상태를 바꾸지 않는 전이

| ID | 트리거 | 부수 효과 |
|----|--------|----------|
| T-JOIN | `room.join` | players 추가 또는 재연결, colorIndex 배정, `room.state` 스냅샷 전송, 경험자 목록 갱신 브로드캐스트, **스킵 임계값 재평가**, PAUSED였다면 그대로 유지(자동 재개 없음) |
| T-LEAVE | 소켓 disconnect 또는 `room.leave` | connected=false. 점수·경험·슬롯 유지. **스킵 분모·활성 인원 즉시 반영 → 임계값 재평가.** 표시는 **5초 후**. 방장이었다면 hostGraceUntil=now+30s. **활성 0명이 되면 즉시 PAUSED** |
| T-RECONNECT | 같은 계정 새 소켓 | 기존 players 항목에 재연결. **색상·점수 유지**, "접속 종료" 표기 제거, 스냅샷 전송. **방장 권한은 돌려주지 않는다.** 같은 계정의 기존 소켓이 살아 있으면 끊고 `session.terminated` 전송 |
| T-HOST | hostGraceUntil 만료 | 입장 순서가 가장 빠른 활성 플레이어에게 이전. 게임을 중단하지 않는다. **PAUSED 중(활성 0명)에는 이 타이머가 정지한다** |
| T-KICK | 방장 `host.kickDisconnected` | 대상이 disconnected일 때만. players에서 제거 → 슬롯 즉시 반환. **game_players 레코드는 유지**(그 게임 결과에는 남는다) |
| T-ROOMDEL | 활성 0명 10분 | 방 삭제, rooms.closed_at 기록. **PAUSED 중에는 이 타이머가 정지한다** |

### [문제 시작 공통 절차]

T02 / T04 / T15가 공통으로 수행한다. **순서가 중요하다.**

1. 문제 선정 (★ **3단계** 알고리즘, 이미 출제한 문제 제외, ★ **이미 쓴 정답 제외**). 실패하면 T16
2. 정답 집합 로드 — `question_answers.answer_norm` 전체를 Set으로 메모리에 적재
   ★ **동시에 `usedAnswerNorms` 에 이 문제의 정답 전부를 합친다** (R013 / Q-76)
3. 마스킹용 원문 표기 목록(`answersRaw`) 적재
4. 힌트 미리 계산 (`shared/generateHint`)
5. 경험자 집합 계산 — 현재 참가자 각자의 경험 여부
6. **epoch += 1**, resolved=false, skipVotes 초기화, hintPushed=false
7. startedAt = now, endsAt = startedAt + 40000 (R034)
8. game_questions INSERT
9. `question.started` 브로드캐스트 (개인별 `selfExperienced` 포함)

> 1~5는 DB 접근이 있어 `await` 를 포함한다. 이 절차는 판정 블록이 아니므로 허용된다.
> **핵심은 6~9가 끝난 뒤에는 판정에 필요한 모든 데이터가 메모리에 있다는 것이다.**
> 그래서 정답 판정 블록에서 `await` 가 필요 없어진다.

### ★★ 문제 선정 3단계 알고리즘 (Q-76. ★ R014 구현 완료)

> ★ 구현: `server/src/game/select.ts` 의 `selectNextQuestion()`.
> ★★ **순수 함수다.** Room 을 받지 않고 입력만 받는다 — Q-20 의 "교체 가능한 모듈" 요구다.
> ★ 그래서 DB 도 소켓도 없이 단위 테스트로 전 경로를 검증할 수 있다 (20건).
> ★★ **그 안에 await 가 없다.** tick 이 부르고, 30초 타이머 시작 전에 끝나야 한다.

> ★ 게임 상태에 `usedQuestionIds: Set<number>` 와
> ★ `usedAnswerNorms: Set<string>` 을 둔다. 둘 다 게임 시작 때 비운다.

```
selectNextQuestion(room):
  pool = 출제 대상 전체
         (status='approved' AND is_active AND question_type='short_answer')
         MINUS room.usedQuestionIds

  # ── 1단계: 전원 미경험 AND 정답 미사용
  s1 = pool 중 (현재 참가자 전원이 미경험) AND (정답 교집합 ∩ usedAnswerNorms = ∅)
  if s1 비어 있지 않음: return 무작위(s1), stage=1

  # ── 2단계: 1명 이상 미경험 AND 정답 미사용
  s2 = pool 중 (1명 이상 미경험) AND (정답 교집합 ∩ usedAnswerNorms = ∅)
  if s2 비어 있지 않음: return 미경험자수_가중_무작위(s2), stage=2

  # ── ★ 3단계 (신설): 정답 중복을 허용한다
  #   ★ 근거: 정답 중복 금지 때문에 게임이 일찍 끝나는 것이 더 나쁘다 (01-GAME-RULES 7절)
  s3 = pool 중 (1명 이상 미경험)
  if s3 비어 있지 않음: return 미경험자수_가중_무작위(s3), stage=3

  return null   # → T16 조기 종료 (endReason=no_questions)
```

★ **정답 비교는 `answer_norm` 의 교집합**으로 한다 (01-GAME-RULES 7절의 근거 참조).
  대표 정답만 비교하지 않는다 — 판정에 쓰이는 것이 `answer_norm` 전체이므로
  중복 판단도 같은 기준이어야 한다.

★ **경험 규칙이 정답 중복 금지보다 우선한다.**
  3단계에서도 "1명 이상 미경험" 조건은 유지된다.
  ★ 경험 규칙에는 예외를 만들지 않는다 (기존 규칙).

★ `stage` 를 `game_questions` 에 기록한다 (컬럼 신설 필요).
  ★ 근거: "정답 중복 금지가 실제로 얼마나 발동하는가" 를 운영자가 알아야 한다.
  ★ 화면에는 표시하지 않는다 — 플레이어에게 알릴 이유가 없다.

★★★ **등급 계획 · 알가치** (R069 · D-308 · docs/19 §5) — 게임 시작 때 `planGrades(문항 수, 단계)` = 등급 목록(비율 × 문항 수 · 큰 나머지 반올림 · 섞음)을 `game.gradePlan` 에 둔다. 문항 i 의 목표 등급 g = gradePlan[i].
  각 단계(1 → 2 → 3 — ★ 경험 단계가 등급보다 먼저) 안에서, 흘림 없는 후보 먼저, 그 안에서:
  ```
  가장 어려운 칸(g = 초급 3 · 중급 4 · 고급 5):  g 알가치 3 → g 알가치 2(NULL) → g−1 알가치 3 → g−1 알가치 2
                                                 → 그 밖 등급은 나머지 칸 규칙 → 마지막에 알가치 1(g−1 → g)
  나머지 칸:  등급 순서 g → g−1 → … → 그다음 g+1 … (단계가 읽는 등급 안)
              그 등급의 3·2(NULL) 를 미경험자 수 × (3 → 2 · 2/NULL → 1) 로 가중 무작위 · 3·2 가 없으면 그 등급의 알가치 1 · 없으면 다음 등급
  ```
  ★ 목표와 다른 등급에서 냈으면 "등급 폴백" · 가장 어려운 칸을 알가치 3 으로 못 채웠으면 "알가치 폴백" — 서버 로그 한 줄("등급 g→실제 s · 알가치 w") · 게임 끝 관측값. `game_questions` 에는 열이 없어 남기지 않는다(마이그레이션 없음 — 열 추가는 제안).

★ **성능** — 정답 교집합 검사를 매번 DB 로 하지 않는다.
  ★ 게임 시작 때 출제 대상의 `(question_id, answer_norm[])` 을 한 번 읽어 메모리에 둔다.
  ★ 근거: 출제 가능 문제가 수천 건이 되어도 문자열 Set 교집합은 메모리에서 즉시 끝난다.
    매 문제마다 DB 를 다시 읽으면 문제 시작 절차가 느려지고,
    그 절차는 30초 타이머 시작 전에 끝나야 한다.

### ★★ Phase 3 구현과 명세의 대조 (R014)

★ 명세대로 구현했다. ★ **명세와 다르게 한 것과 명세에 없던 것을 여기 적는다.**

#### ★ 명세에 없던 것 — 추가한 것

| 무엇 | 왜 | 근거 |
|------|-----|------|
| ★★ **활성 0명이면 문제 타이머를 멈춘다** | ★ 게임 중 퇴장은 슬롯을 유지하므로 전원이 나가도 게임이 남는다. ★★ tick 이 계속 돌면 **아무도 없는 게임이 끝까지 진행된다.** 실측으로 발견했다 | D-061. Phase 5 의 T21(PAUSED)을 상태 없이 근사한 것이다 |
| ★ `record_failed` 시작 실패 사유 | ★ 게임 레코드를 못 만들면 경험 기록이 남을 곳이 없다. 게임을 시작하지 않는다 | D-059 (임시 코드 03 교체) |
| ★ `game.returnedToLobby` 이벤트 | ★ 결과 → 로비 복귀에서 상태·설정·참가자가 함께 바뀐다. 클라이언트가 유추하면 서버와 어긋난다 | Phase 2 의 `state` 추가와 같은 이유 |
| ★ `game_questions.selection_stage` | ★ 정답 중복 금지가 실제로 얼마나 발동하는지 운영자가 알아야 한다 | 마이그레이션 0004 / D-054 |
| ★ 새 문제 시작 시 스크롤 | ★ 채팅을 보다가 새 문제가 시작되면 지문이 화면 밖이었다 (실측 top=-371px) | D-062 |

#### ★ 명세보다 좁힌 것

| 무엇 | 명세 | 구현 | 근거 |
|------|------|------|------|
| `chat.send` 의 `epoch` | "★ epoch 필수" | ★ 타입은 `number \| null` 을 받되, **없으면 판정하지 않는다**(`epoch_mismatch`) | ★ 필수로 만들어 `BAD_REQUEST` 를 내면 옛 클라이언트가 **채팅조차 못 한다.** ★ 채팅은 되고 판정만 안 되는 것이 규칙의 의도에 맞다 (guide 12절: 모든 메시지가 채팅으로 남는다) |
| `skip.vote` | epoch 포함 | ★ epoch 가 다르면 `INVALID_STATE` 로 **거부하고 알린다** | ★ 사용자가 누른 버튼이 무시되면 고장으로 받아들인다 (R008 교훈) |

#### ★ 확인한 것 — 명세대로 동작한다 (봇 실측)

| 항목 | 실측 |
|------|------|
| ★★ 동시 정답 30회 | ★ `question.resolved` 두 번 온 문제 **0건** / 늦은 정답 87건 전부 `already_resolved` |
| ★★ 장치 B (epoch) | ★ 낡은 epoch 의 정답 **판정 안 됨** / 같은 정답을 올바른 epoch 로 보내면 정답 (대조군) |
| ★ 30초 타이머 오차 | ★ **+22ms / +48ms** (tick 주기 100ms) |
| ★ 힌트 시점 | ★ 남은 **9,934ms** 에 push / 한 번만 |
| ★ 마지막 문제 즉시 결과 | ★ `question.resolved` → `game.result` 간격 **0ms** |
| ★ 경험 기록 | ★ 정답 공개 문제 × 그 순간 접속자 (봇 10명 6문제 → **60행**) |
| ★ 동점 공동 순위 | ★ `1위 1위 1위 1위 5위 5위 …` |

### ★★ Phase 5 구현과 명세의 대조 (R015)

★ 명세(T20~T23)대로 구현했다. ★ **명세와 다르게 한 것과 명세에 없던 것을 여기 적는다.**

#### ★★ R014 의 근사 구현(D-061)에서 무엇이 달라졌는가

| 항목 | R014 근사 (D-061) | ★ R015 정식 |
|------|------------------|------------|
| 상태 | `QUESTION_ACTIVE` 유지 | ★ `PAUSED` 로 전이 |
| 화면 | 아무 표시 없음 | ★ "일시정지" 화면 |
| ★★ 재개 | ★★ **자동** (사람이 돌아오면 바로 진행) | ★★★ **방장이 눌러야 한다** |
| 타이머 보존 | `endsAt` 을 밀어 준다 | ★ `remainingMs` 로 저장 |
| 만료 | 없음 (방 삭제 10분) | ★ 5분 → **방 폭파** (Q-82) |
| 대상 | `QUESTION_ACTIVE` 만 | ★ `COUNTDOWN` / `QUESTION_RESOLVED` 도 |

★★ **자동 재개를 없앤 것이 가장 중요하다.** 근사 구현은 Q-30 확정 규칙을 위반하고 있었다.

#### ★ 명세에 없던 것 — 추가한 것

| 무엇 | 왜 | 근거 |
|------|-----|------|
| ★ `remainingMs` 저장 방식 (`endsAt` 을 밀지 않는다) | ★ 밀어 두면 **"지금 멈춰 있다"** 를 표현할 값이 없다. 재접속자가 남은 시간을 잘못 본다 | D-067 |
| ★★ `game.pauseStatus` | ★ 복귀 현황(N/M)이 바뀌면 화면이 바뀌어야 한다. ★★ 그러나 재개되지는 않는다 | 자동 재개 금지와 화면 갱신을 분리하기 위해 |
| ★ `paused.canResume` | ★ 클라이언트가 "내가 방장인가" 로 유추하면 방장 이전 직후에 서버와 어긋난다 | 서버 권한 원칙 |
| ★★ `game.cancelCountdown` 을 PAUSED 에서도 허용 | ★ `COUNTDOWN` 에서 멈춘 방은 재개 아니면 강제 종료뿐이었고, **강제 종료는 게임이 없어서 실패**했다. 막다른 길이었다 | D-068 |
| ★ `/debug/room/:id` (개발 전용, 읽기만) | ★ PAUSED 를 소켓으로 관찰하면 **관찰 행위가 activeCount 를 바꿔** 상태가 달라진다 | 테스트 관측 도구. `isProduction` 이면 열지 않는다 |

#### ★ 확인한 것 — 명세대로 동작한다 (봇 실측 / R015)

| 항목 | 실측 |
|------|------|
| ★★ 남은 시간 보존 | 멈출 때 **27,969ms** → 재개 후 **27,968ms** (6초 멈춰 둔 뒤) |
| ★★★ 자동 재개 없음 | 사람이 돌아온 뒤 3초 / 6초 관측 — 여전히 `PAUSED` |
| ★★ 재개 권한 | 비방장 `game.resume` → `NOT_HOST` |
| ★★ PAUSED 중 방장 이전 | 30초 유예 뒤 이전되고, **새 방장이 재개할 수 있었다** |
| ★★ 힌트 정보 누출 방어 | 20초 멈춘 뒤 재접속 — `hintRevealed=false`, 힌트 문장 자체가 내려오지 않았다 |
| ★ 재개 후 힌트 | 재개로 다시 계산된 기준으로 **남은 9,983ms** 에 push. 두 번 오지 않았다 |
| ★★ 만료 폭파 | 설정값 6초로 줄여 검증 — 방이 사라지고 games 가 `abandoned` 로 닫혔다. 경험 기록 **0행** |
| ★★★ 마지막 활성자 나가기 | **즉시** 방이 사라졌다 (PAUSED 로 가지 않았다) |
| ★★ 마지막 활성자 끊김 | `PAUSED` (폭파되지 않았다) |

### ★★ Phase 6 · Phase 4 구현과 명세의 대조 (R016)

★ 명세(5장 마스킹 파이프라인 / 8장 개인별 페이로드)대로 구현했다.
★ **명세와 다르게 한 것과 명세에 없던 것을 여기 적는다.**

#### ★ 명세에 없던 것 — 추가한 것

| 무엇 | 왜 | 근거 |
|------|-----|------|
| ★ `buildNormalizedIndex` 의 `mapEnd` | ★ `map[e]` 는 **다음 문자의 시작**이라 그대로 쓰면 매칭 뒤의 공백까지 먹는다. ★★ "고 무 줄 아님?" 이 "[가려짐]아님?" 이 되어 문장이 붙는다 | R016 실측 |
| ★ `experiencedPlayers` (닉네임 → 닉네임+색) | ★ 이 게임은 사람을 **색으로** 구분한다(guide 47절). 경험자 목록만 검은 글씨면 누구인지 다시 읽어야 한다. ★ 닉네임으로 색을 역추적하면 동명이인에서 엉킨다 | D-011 확장 |
| ★★ `game.result.questions[]` / `playerStats[]` | ★ 결과 화면이 요구한 "문제별 정답자와 응답 시간"(guide 40절 4·5번) | Phase 4 |
| ★ 중단된 문제의 `displayAnswer = null` | ★★ 아무도 못 본 정답을 결과 화면에서 공개하면 **경험 기록 없이 정답만 아는 사람**이 생긴다 | D-074 |

#### ★ 확인한 것 — 명세대로 동작한다 (봇 실측 / R016)

| 항목 | 실측 |
|------|------|
| ★★★ 미경험자 판정 (#14) | 경험자의 정답이 가려지는 **같은 문제**에서 미경험자가 같은 정답을 쳐서 정상 정답 처리됐다 |
| ★★ 경험자 채팅 마스킹 | 타인 화면에 정답 문자열이 없다. 나머지 말("정답 … 맞지?")은 그대로 남는다 |
| ★★ 본인 화면 (#16) | 원문 그대로 + `masked=true` |
| ★ 공개 뒤 (#15) | `QUESTION_RESOLVED` 에서 같은 말을 치면 가려지지 않는다 |
| ★ 마스크 길이 | 정답 길이와 무관하게 센티널 1글자 |
| ★ 이모지 인덱스 | `🍎 정답 🍎` 에서 이모지는 남고 정답만 사라진다 |
| ★★ 결과 화면 | 문제별 기록 3건 / 동점 공동 순위 `1,1` / 평균·최속 계산 일치 |
| ★★ 중단 문제 | `displayAnswer=null`, 사유 `aborted`, 마지막 문제 정답 공개도 없음 |
| ★★ 다시 하기 | 3초 관측 — **자동으로 시작되지 않는다** |

---

## 4. 동시 발생 시나리오

| 시나리오 | 처리 |
|---------|------|
| 두 사람이 거의 동시에 정답 | 서버 이벤트 큐 순서대로 처리. 먼저 처리된 쪽이 장치 A로 `resolved` 를 세우고 정답자가 된다. 두 번째는 첫 줄에서 return하고 일반 채팅으로만 표시된다. **"오답입니다" 를 보내지 않는다** |
| 타이머 만료 vs 정답 | 둘 다 같은 전환 함수를 호출하고 장치 A로 하나만 성공. **추가로 정답은 "수신 시각 ≤ endsAt" 을 요구한다.** tick이 100ms 주기라 만료 후 최대 100ms 동안 상태가 아직 ACTIVE인데, 그 사이 도착한 늦은 답을 시각으로 잘라낸다 |
| 스킵 임계 도달 vs 정답 | 장치 A로 하나만 성공. 먼저 처리된 쪽의 사유가 기록된다 |
| 방장 강제 스킵 vs 정답 | 위와 동일. **강제 스킵 요청에도 epoch를 담는다.** 방장이 확인창을 띄운 사이 문제가 끝났다면 확인을 눌러도 epoch가 달라 무시된다(다음 문제를 스킵해 버리는 사고 방지) |
| 방장 강제 종료 vs 정답 | 강제 종료가 먼저면 상태가 GAME_RESULT가 되어 정답은 무시. 정답이 먼저면 인정되고(점수·경험 기록) 이어서 T12로 종료. **강제 종료에는 epoch를 담지 않는다**(게임 전체 액션이므로) |
| 정답 확정 직후 도착한 메시지 | `resolved=true` 이고 상태도 RESOLVED이므로 채팅으로만 표시 |
| **RESOLVED 구간 입력이 다음 문제 정답과 우연히 일치** | **장치 B(epoch)로 차단.** 필수 테스트 항목이다 |
| 스킵 투표 중 인원 변동 | 인원 변동 이벤트 처리 블록 **안에서 동기적으로** 임계값을 재평가한다. 도달했으면 그 자리에서 T08. 다음 tick으로 미루면 그 사이 도착한 정답과 순서가 불명확해진다 |
| 마지막 플레이어가 정답과 동시에 끊김 | 서버 수신 순서가 결정한다. 정답이 먼저면 인정되고(그 순간 아직 접속 중이므로 경험 기록도 남는다) 이어서 활성 0명 → **즉시 PAUSED**. disconnect가 먼저면 미접속 플레이어의 메시지이므로 판정하지 않는다 |
| 같은 사람이 정답을 연타 | 첫 번째만 정답 처리, 나머지는 채팅. **rate limit이 정상적인 연타(초당 3개 수준)를 막지 않아야 한다** |
| 경험자가 정답을 입력 | 판정에서 제외되고 마스킹 대상이 된다. **두 경로는 완전히 분리되어 있다**(5장) |
| ★ 문제 선정이 3단계로 내려감 (R013) | 정답 중복을 허용해 출제한다. `game_questions.stage=3` 으로 기록하고 **화면에는 표시하지 않는다**. ★ 조기 종료보다 정답 중복이 낫다는 판단이다 (Q-76) |
| **PAUSED 중 도착한 메시지** | 채팅으로만 표시한다. 판정하지 않는다. epoch가 같아도 상태 검사에서 걸린다 |
| **재개 직후 도착한 낡은 메시지** | epoch는 재개 시 증가하지 않으므로 통과할 수 있다. 그러나 `수신 시각 ≤ endsAt` 조건과 `resolved` 플래그가 남아 있어 잘못된 정답 인정은 일어나지 않는다. 다만 **재개 직후 몇 초간은 멈추기 전에 보낸 메시지가 늦게 도착해 정답 처리될 수 있다.** 이는 "멈추기 전에 이미 답을 알고 보낸 것"이므로 규칙 위반이 아니라고 판단한다 |

---

## 5. 마스킹과 정답 판정의 분리 ★

- **정답 판정은 "수신 직후의 입력 처리"** 다. 입력은 **항상 클라이언트가 보낸 원문**이다
- **마스킹은 "브로드캐스트 직전의 출력 변환"** 이다. 출력만 바꾼다
- **두 경로는 데이터를 공유하지 않는다.** 마스킹 결과가 판정 입력으로 흘러갈 수 있는 코드 경로가
  존재해서는 안 된다

### `chat.send` 파이프라인 (순서 고정)

```
단계 1  검증 (동기)
        세션 / 방 소속 / 길이 100자 / rate limit
        초과 시 chat.throttled 를 본인에게만 보내고 종료

단계 2  판정 경로 (동기, await 금지)
        입력: rawInput   ★ 이 단계는 마스킹을 전혀 알지 못한다
        조건 전부 만족 시 resolveQuestionSync('correct', accountId)

단계 3  브로드캐스트 경로 (동기)
        maskedText = maskAnswers(rawInput, ...)   ← 마스킹 조건일 때만
        발신자에게는 원문 + masked 플래그, 나머지에게는 치환본

단계 4  DB 기록 (비동기, 여기서부터 await 허용)
        정답 문자열과 일치한 메시지만 answer_events INSERT
        일반 채팅은 여기(answer_events)에 저장하지 않는다 · ★ R178 채팅 기록은 chatlog/log.ts 가 따로 모아 쓴다(판정 · 전송 길에서 기다리지 않음)
```

**단계 2가 단계 3보다 먼저인 이유**: 정답이 확정되면 `question.resolved` 를 보내야 하는데,
그보다 먼저 `chat.message` 가 나가야 화면에 "철수: 훈민정음" 다음에 "정답! 철수" 가 뜬다.
그래서 단계 2에서는 **판정만** 하고, `question.resolved` emit은 단계 3 이후에 한다.
전환과 전송을 분리해도 원자성은 `resolved` 플래그가 보장한다.

### 마스킹 대상 조건

```
state === QUESTION_ACTIVE
AND resolved === false
AND experiencedAccountIds.has(sender.accountId)
```

**미경험자의 메시지는 절대 마스킹하지 않는다.** 설령 마스킹 조건 판정이 틀리더라도
단계 2는 이미 원문으로 판정을 끝냈으므로 정답 판정은 영향을 받지 않는다.
**이 이중 안전성이 파이프라인을 이 순서로 고정하는 이유다.**

### 인덱스 매핑 구현 지침

정규화는 공백을 지우고 문자를 바꾸므로, 정규화 문자열에서 정답을 찾아도
원문의 어느 구간을 가려야 하는지 알 수 없다. `shared/buildNormalizedIndex()` 가 이를 해결한다.

1. 원문에 **NFC를 먼저 전체 적용**해 `rawNfc` 를 만든다
   (NFC는 시퀀스 단위로 결합하므로 문자 단위로 적용하면 인덱스가 어긋난다)
2. `rawNfc` 를 순회하며 `norm` 과 `map`(norm의 **코드 유닛**마다 rawNfc 인덱스)을 만든다
3. 정답 후보를 정규화 길이 **내림차순**으로 정렬한다 (긴 것 우선 치환)
4. `norm` 에서 찾는다. 정규화 길이 2 이하면 **전체 일치일 때만**
5. 찾은 구간을 `map` 으로 `rawNfc` 구간으로 되돌린다
6. 매칭 구간을 **모두 수집한 뒤 한 번에 조립한다** (치환하며 진행하면 인덱스가 어긋난다)

**부작용**: 표시되는 채팅 텍스트가 NFC 정규화된 형태가 된다. 시각적으로 동일하므로 문제없다.

---

## 6. 타이머

### 서버

- **전역 tick 하나**로 모든 방을 순회한다. 방마다 타이머를 두지 않는다
  (타이머 핸들이 방 생명주기와 엉키면 누수와 중복 실행이 생긴다)
- tick 주기 **100ms**
- **PAUSED인 방은 건너뛴다**

매 tick에서 방마다 순서대로 검사한다.

1. COUNTDOWN: `now ≥ countdownEndsAt` → T04
2. QUESTION_ACTIVE:
   a. `hintPushed=false` AND `endsAt − now ≤ 10000` → 힌트 push, hintPushed=true
   b. `now ≥ endsAt` → T07
3. QUESTION_RESOLVED: `now ≥ nextAt` → 마지막 문제면 T10, 아니면 T15 / T16
4. ★ **PAUSED: `now ≥ paused.abandonAt` → T14 (방 폭파).** 한 명이라도 돌아오면 `abandonAt` 을 다시 잡아 **처음부터 다시 센다**
5. hostGraceUntil 만료 → T-HOST (**활성 0명이면 정지**. ★ PAUSED 중에도 활성 ≥ 1 이면 돈다)
6. 방 삭제 조건 (활성 0명 10분) → T-ROOMDEL (**PAUSED 중이면 적용하지 않는다**. 대상은 LOBBY / GAME_RESULT)
7. ★★ **활성 0명 → 즉시 PAUSED (T20~T22).** PAUSED 인 방은 1~3을 건너뛴다

**"정확히 30초" 에 대하여.** `setTimeout(30000)` 단독은 이벤트 루프가 바쁘면 지연되고 보정되지 않는다.
그래서 **절대 시각(`endsAt`)을 저장하고 100ms tick에서 비교한다.** 최대 오차 +100ms이며
사용자가 인지할 수 없다. **중요한 것은 정답 인정 경계가 tick이 아니라 `endsAt` 이라는 점이다.**
즉 tick 오차가 게임 판정에 영향을 주지 않는다.

**힌트를 서버가 push하는 이유.** 문제와 함께 미리 보내면 클라이언트가 30초 시점에 이미
힌트를 갖고 있어 개발자 도구로 볼 수 있다. 재접속 스냅샷에도 **남은 시간 15초 이하일 때만**(일반 힌트는 30초 이하) 포함한다 (R034).

### 클라이언트 — 시계 오프셋

```
1. t0 = Date.now() 를 담아 time.ping 전송
2. 서버가 { t0, tServer } 로 time.pong 응답
3. t1 = Date.now()
4. rtt = t1 − t0,  offset = tServer − (t0 + rtt / 2)
```

- 측정 시점: 연결 직후 **3회(200ms 간격)**, 이후 **30초마다**, **가시성 복귀 시 즉시**
- **채택 값: 최근 5회 중 RTT가 가장 작은 측정의 offset.** 평균이나 중앙값이 아니다.
  RTT가 작을수록 편도 지연의 비대칭이 작아 추정이 정확하다. NTP와 같은 원리다
- 남은 시간 = `endsAt − (Date.now() + offset)`
- **클라이언트 타이머가 0에 도달해도 어떤 상태 전환도 하지 않는다.**
  "결과 확인 중…" 만 표시하고 서버 이벤트를 기다린다

**백그라운드 복귀 시**: `visibilitychange` 에서 (1) `time.ping` 재측정 → (2) `state.resync` 전송.
오프셋 재측정을 **먼저** 하는 이유는, 모바일 브라우저가 백그라운드에서 타이머를 조이거나 멈추고
절전 복귀 시 시스템 시각이 보정되기도 하기 때문이다. 낡은 오프셋으로 스냅샷을 받으면
남은 시간이 틀리게 표시된다.

**실측 (R004)**: 로컬 직결 RTT 1ms / 오프셋 +4.5ms.
Cloudflare 터널 경유 RTT 133~257ms / 오프셋 −21 ~ +49.5ms.
터널 경유에서는 측정마다 오프셋이 70ms 폭으로 흔들렸고, **RTT 최소 측정을 채택하는 방식이
실제로 유의미하게 작동했다.**

---

## 7. Socket 이벤트 목록

> **Phase 1까지 구현된 것은 아래 표의 ✅ 항목이다.**
> 나머지는 타입만 `shared/src/protocol.ts` 에 확정해 두었다. 구현 상태는 [05-STATUS.md](05-STATUS.md).
>
> 인증·세션 이벤트(`server.hello` `session.established` `session.terminated`)와
> 시각 동기화(`time.ping` `time.pong`), `heartbeat` 도 전부 구현되어 있다.

### 공통 규약

- 이름은 `영역.동작` 점 표기
- 인증은 HTTP 핸드셰이크의 httpOnly 쿠키로. 소켓 이벤트로 로그인하지 않는다
- 모든 C→S 이벤트를 서버가 순서대로 검사한다:
  세션 → 방 소속 → 권한 → 상태 적합성 → 페이로드 스키마
- **클라이언트가 버튼을 숨기더라도 서버가 모든 액션의 권한과 상태를 다시 검사한다**
- **서버는 `QUESTION_ACTIVE` 중에 정답 문자열을 절대 클라이언트로 보내지 않는다**

### 인증 / 세션

| 이벤트 | 방향 | 페이로드 |
|--------|------|---------|
| `server.hello` | S→C | `{ serverTime, bootedAt, phase }` |
| `session.established` | S→C | `{ accountId, nickname, serverTime }` |
| `session.terminated` | S→C | `{ reason: 'another_connection' }` |
| ★ `session.revoked` (R136) | S→C | `{ reason: 'logout' \| 'revoked' }` — 세션이 없어져(로그아웃 · 관리자 비밀번호 초기화 · 만료) 서버가 그 소켓을 끊기 직전에 보낸다. 화면은 처음 화면(로그인)으로 간다(로그아웃하는 탭 자신은 무시) · docs/21 3절 |

### 방 / 로비

| 이벤트 | 방향 | 페이로드 | Phase 1 |
|--------|------|---------|:-------:|
| `room.create` | C→S | `{ title }` | ✅ |
| `room.created` | S→C | `{ roomId }` | ✅ |
| `room.join` | C→S | `{ roomId }` | ✅ |
| `room.leave` | C→S | `{}` | ✅ |
| `room.left` | S→C | `{ roomId }` | ✅ |
| `room.notInRoom` | S→C | `{}` — ★ R066 (D-293) 접속(재접속)했는데 방에 없다(끊긴 사이 빠짐). 클라는 방 화면이면 비우고 시작 화면 + [다시 들어가기] | ✅ |
| `room.state` | S→C | **전체 스냅샷** (9장) | ✅ |
| `room.playerJoined` | S→C | `{ player, players[], activeCount }` | ✅ |
| `room.playerLeft` | S→C | `{ accountId, players[], activeCount }` | ✅ |
| `room.playersUpdated` | S→C | `{ players[], activeCount }` | ✅ |
| `room.connectionChanged` | S→C | `{ accountId, connected, activeCount }` | ✅ |
| `room.hostChanged` | S→C | `{ hostAccountId, nickname }` | ✅ |
| `host.kickDisconnected` | C→S | `{ accountId }` (방장) | ✅ |
| `state.resync` | C→S | `{}` → 서버가 `room.state` 응답 | ✅ |
| `error` | S→C | `{ code, message, detail }` | ✅ |
| `lobby.updateSettings` | C→S | `{ questionCount, startMode, countdownSec, difficulties?, topics? }` (방장) | ✅ ★★ R033: `startMode`·`countdownSec` 은 **무엇을 보내도 거부하지 않고 `countdown` / `5` 로 맞춘다** (Q-11 개정 — 형식은 그대로 둔다). 게임 시작 직전에도 한 번 더 맞춘다. ★ R025: `difficulties` 는 `('easy'\|'medium'\|'hard')[]`. **보내지 않으면 지금 값을 유지한다.** 빈 배열·모르는 값은 `BAD_REQUEST`. 바뀌면 서버가 출제 가능 수를 다시 세어 `lobby.settingsUpdated` 로 한 번 더 보낸다. ★★ R034: `topics` 는 `('korea'\|'history'\|'science'\|'arts'\|'sports'\|'life'\|'media')[]` — 난이도와 같은 규칙(안 보내면 유지 / 빈 배열·모르는 값 `BAD_REQUEST` / 바뀌면 다시 셈). 출제 가능 수는 **난이도 × 분야** · ★★★ R079 `teamMode: boolean`(안 보내면 유지 · 켜기는 2명 이상 — 아니면 `BAD_REQUEST` · 켜는 순간 자동 배정 → `room.playersUpdated`) — 아래 "R079 — 바뀐 것" |
| `lobby.settingsUpdated` | S→C | `{ settings, settingsLocked, availableQuestionCount }` | ✅ |
| `lobby.experienceRates` | S→C | `{ rates: [{ accountId, experienced, total }] }` | ✅ |

#### Phase 2 구현에서 명세보다 넓어진 부분

R003 명세는 `lobby.settingsUpdated { settings, availableQuestionCount }` 였다.
구현에서는 **`settingsLocked` 를 함께 보낸다.**

이유: 설정 잠금은 `settings` 와 함께 변하는 값인데(카운트다운 시작·취소 시)
클라이언트가 상태(`room.state`)에서 유추해야 한다면 그 유추 규칙이 서버와
어긋나는 순간 "입력창이 열려 있는데 서버가 거부하는" 상태가 된다.
★ 서버가 계산한 값만 신뢰하게 만드는 것이 이 프로젝트의 일관된 방침이다
(Phase 1의 `activeCount` 와 같은 이유).

**`availableQuestionCount` 는 참가자 집합이 바뀔 때만 다시 계산한다.**
설정값과 무관하고(참가자 집합의 함수다) 방장이 숫자를 한 글자 고칠 때마다
DB를 조회하면 안 되기 때문이다(docs/02-ARCHITECTURE.md "DB 접근 규칙").
★ 단 **게임 시작 직전에는 캐시를 믿지 않고 반드시 다시 조회한다** (Q-21).
그 값이 `games.planned_question_count` 에 기록된다.

`lobby.experienceRates` 는 로비 진입 / 참가자 변동 시점에만 보낸다.
★ 주기적으로 보내지 않는다. 경험 기록은 게임이 끝나야 늘어나므로
로비에 있는 동안 값이 바뀔 일이 없다.

**`error.code`** — `UNAUTHENTICATED` `NOT_IN_ROOM` `NOT_HOST` `INVALID_STATE`
`BAD_REQUEST` `ROOM_FULL` `ROOM_NOT_FOUND` `ROOM_CLOSED` `ALREADY_HAS_ROOM`
`NOT_ENOUGH_QUESTIONS` `INTERNAL`

> ★ **`error` 는 사람 화면에 반드시 도달해야 한다** (R008 / D-027).
> 클라이언트는 화면 종류와 무관하게 `Notice` 배너 한 곳에서만 표시한다.
> `detail` 에 실제 숫자와 해야 할 일이 들어 있으므로 `message` 만 보여주면 안 된다.
>
> ★ `INTERNAL` 은 핸들러가 예외를 던졌을 때 전송한다.
> R008 이전에는 로그만 남기고 전송하지 않았고, 그래서 사용자에게는
> "버튼을 눌렀는데 아무 일도 없다" 와 구분되지 않았다.
> ★ 예외 메시지 자체는 담지 않는다. 이벤트 이름과 seq 만 담는다.
>
> ★ `NOT_ENOUGH_QUESTIONS` 를 `INVALID_STATE` 와 구분하는 이유는
> 원인이 설정값이고 사용자가 문제 수를 줄이면 해결되기 때문이다.

> ★ `ROOM_NOT_FOUND` 와 `ROOM_CLOSED` 를 구분하는 것이 guide 49절 요구다.
> 메모리에 방이 없으면 DB를 보고 `closed_at` 으로 판별한다.

#### 구현이 명세보다 넓어진 부분 (Phase 1에서 확정)

R003 명세는 `room.playerJoined { player }` 처럼 변경분만 보내는 형태였다.
구현에서는 **참가자 목록 전체와 `activeCount` 를 함께 보낸다.**

이유는 두 가지다.

1. 클라이언트가 목록을 부분 갱신하려면 순서(joinOrder)와 방장 표시를 스스로 재계산해야 한다.
   서버가 이미 정렬해 갖고 있으므로 그대로 보내는 편이 단순하고 어긋날 여지가 없다.
   10명 × 필드 7개는 전송량이 무의미하다.
2. `activeCount` 는 스킵 투표 분모의 근거다(guide 22절).
   ★ 클라이언트가 `players` 배열에서 세면 안 된다. 표시용 `connected` 는 5초 유예가 걸려 있어
   실제 활성 인원과 다르다(Q-15 보완 / Q-29). **서버가 계산한 값만 신뢰해야 한다.**

`room.playersUpdated` 는 명세에 없던 이벤트다.
**접속 종료 표시가 5초 유예 뒤에 바뀌는 순간**을 알리기 위해 추가했다.
끊김 자체는 `room.connectionChanged` 로 즉시 알리지만, 표시 전환은 그보다 5초 늦다.
그 시점에 아무 이벤트도 없으면 화면이 갱신되지 않는다.
★ tick 이 매번 브로드캐스트하지 않고 **표시 상태가 실제로 바뀔 때만** 보낸다.

### 게임 진행

| 이벤트 | 방향 | 페이로드 |
|--------|------|---------|
| `game.start` | C→S | `{}` (방장) — ✅ Phase 2 |
| `game.cancelCountdown` | C→S | `{}` (방장) — ✅ Phase 2 |
| `game.countdownStarted` | S→C | `{ endsAt, state, settingsLocked, settings }` — ✅ Phase 2 |
| `game.countdownCancelled` | S→C | `{ state, settingsLocked, settings, reason? }` — ✅ Phase 2 |
| `game.started` | S→C | `{ gameId, totalQuestions, state }` — ✅ Phase 2 |

> **Phase 2 구현에서 세 이벤트에 `state` 를 추가했다.**
> 명세대로 `{ endsAt }` 만 보내면 클라이언트가 "카운트다운이 시작되었으니 상태는
> COUNTDOWN 일 것" 이라고 유추해야 한다. 상태 전이 규칙이 서버와 클라이언트
> 두 곳에 생기는 것이므로, 서버가 확정한 값을 그대로 보낸다. 비용은 필드 하나다.
>
> `game.countdownCancelled.reason` 은 방장 취소(값 없음)와
> 출제 가능 수 부족으로 인한 자동 취소(`'not_enough_questions'`)를 구분한다 (D-025).
>
> ★ `game.started.gameId` 는 **null 일 수 있다.** 상태 전이를 동기로 끝낸 뒤
> `games` INSERT 를 하기 때문이다. INSERT 가 실패하면 null 로 남는다.
> Phase 3에서는 그 경우 게임을 시작하지 않도록 바꿔야 한다 (TEMP-P3-03).
| `question.started` | S→C | `{ epoch, index, total, text, categoryName, startedAt, endsAt, experiencedPlayers[], selfExperienced, state }` — ✅ Phase 3. ★★ 정답·힌트·해설 미포함 (봇이 페이로드 키를 검사한다). ★ R016 에서 `experiencedNicknames[]` → `experiencedPlayers[{accountId,nickname,colorIndex}]` |
| `question.experiencedUpdated` | S→C | `{ epoch, experiencedPlayers, selfExperienced }` — ✅ Phase 3 (R016 에서 필드명 변경) |
| `question.hint` | S→C | `{ epoch, hint \| null }` — ✅ Phase 3. 남은 **15초** 시점에 서버가 push (초성. R034) |
| `question.generalHint` | S→C | `{ epoch, hint }` — ✅ **R028.** 남은 **30초** 시점에 서버가 push (R034). ★ **일반 힌트가 있는 문제에만** 보낸다(없으면 이벤트 자체가 없다). 한 문제에 한 번 |
| `question.resolved` | S→C | `{ epoch, reason, winnerAccountId, displayAnswer, explanation, scores[], nextAt \| null, state }` — ✅ Phase 3. ★ R034 — 마지막 문제도 `nextAt` 이 있고 `state=QUESTION_RESOLVED` (5초 뒤 `game.result`) |
| ★ `game.returnedToLobby` | S→C | `{ state, settings, settingsLocked, players[], activeCount }` — ✅ Phase 3 **명세 추가** (T30/T31) |

### 일시정지 ★

| 이벤트 | 방향 | 페이로드 |
|--------|------|---------|
| `game.resume` | C→S | `{}` (방장) — ✅ Phase 5 |
| `game.paused` | S→C | `{ state, pausedFrom, remainingMs, pausedAt, abandonAt }` — ✅ Phase 5 |
| `game.pauseStatus` | S→C | `{ returned, total, abandonAt }` ★ PAUSED 중 복귀 현황이 바뀔 때. **게임은 재개되지 않는다** — ✅ Phase 5 |
| `game.resumed` | S→C | `{ state, epoch, endsAt \| nextAt \| countdownEndsAt }` ★ 새 종료 시각을 반드시 담는다 — ✅ Phase 5 |

### 채팅 / 스킵 / 방장

| 이벤트 | 방향 | 페이로드 |
|--------|------|---------|
| `chat.send` | C→S | `{ text, epoch }` — ✅ Phase 3. ★ `epoch` 가 없거나 다르면 **판정만 하지 않는다.** 채팅은 그대로 나간다 (3장 대조 표 참조) |
| `chat.message` | S→C | `{ id, seq, accountId, nickname, colorIndex, text, masked, ts }` ★ text/masked는 수신자별로 다를 수 있다 |
| `chat.throttled` | S→C | `{ retryAfterMs }` — ✅ Phase 3. **본인에게만** |
| `skip.vote` | C→S | `{ vote: boolean, epoch }` — ✅ Phase 3 |
| `skip.voteUpdated` | S→C | `{ epoch, votes, threshold, activeCount, selfVoted }` — ✅ Phase 3. ★★ **투표자 명단을 보내지 않는다** (봇이 키를 검사한다). ★★ R034 — **문제 시작 때마다** 한 번 보낸다(0표 / 필요 표수 — 이것이 없어 화면 투표 버튼이 꺼져 있었다, D-154). 재개 때도 보낸다. **사람마다** 보내며 `selfVoted` 는 받는 사람 본인의 투표 여부다 |
| `host.forceSkip` | C→S | `{ epoch }` (방장, 확인창 후) — ✅ Phase 3. ★ 낡은 epoch 는 거부한다 |
| `host.forceEnd` | C→S | `{}` (방장, 확인창 후) — ✅ Phase 3. ★★ epoch 를 담지 않는다 (게임 전체 액션) |
| `host.kickDisconnected` | C→S | `{ accountId }` (방장) |
| `game.again` / `game.toLobby` | C→S | `{}` (방장) — ✅ Phase 3. ★★ 서버 동작이 동일하다 |
| `game.result` | S→C | `{ gameId, endReason, ranking[], lastQuestionReveal, ★ questions[], ★ playerStats[], ★ difficulties[], ★ topics[], abortedNote, endedQuestionCount, totalQuestions }` — ✅ Phase 4 (R016). ★ `difficulties` 는 R025, `topics` 는 R034
  · `questions[]` = `{ index, text, categoryName, displayAnswer\|null, reason, winnerAccountId, responseMs, experiencedCount }`
    ★★ `displayAnswer` 는 **공개된 문제만** 값이 있다. 중단(aborted)된 문제는 null 이다
  · `playerStats[]` = `{ accountId, correct, avgResponseMs, fastestMs }` |

### 시각 / 연결 유지

| 이벤트 | 방향 | 페이로드 |
|--------|------|---------|
| `time.ping` | C→S | `{ t0 }` |
| `time.pong` | S→C | `{ t0, tServer }` |
| `heartbeat` | C→S | `{}` |
| `state.resync` | C→S | `{}` → 서버가 `room.state` 응답 |

**Socket.IO 설정**: `pingInterval: 15000`, `pingTimeout: 10000`.
네트워크가 조용히 끊겼을 때 최악 약 25초 안에 감지된다. 기본값(25/20초, 최악 45초)보다 빠르고,
너무 짧게 잡았을 때의 모바일 오탐도 피한다.

**heartbeat의 현재 목적**: 원래 목적(무료 호스팅의 슬립 방지)은 로컬 PC 서버로 바뀌며 사라졌다.
그래도 이벤트를 남겨 둔 이유는 (a) 나중에 클라우드로 옮길 때 다시 필요해지고,
(b) Socket.IO 엔진 레벨 ping과 달리 **애플리케이션 레벨에서 "이 클라이언트가 살아 있다"** 를
확인할 수 있어 Phase 1의 활성 표시에 쓸 수 있기 때문이다.
**DB에 접근하지 않는다.**

---

## 8. 개인별 페이로드 분리

경험자 닉네임이 전원 공개로 바뀌었으므로(규칙 개정), 실제로 수신자마다 값이 달라야 하는 것은
**`chat.message` 의 `text` / `masked` 하나뿐이다.**

`question.started` 의 `selfExperienced` 는 클라이언트가 `experiencedPlayers` 에서
자기 accountId를 찾아 유추할 수도 있지만, **서버가 명시적으로 보낸다.**
클라이언트가 목록을 뒤져 판단하는 로직은 accountId 비교 실수 하나로
"배지가 안 뜨거나 남에게 뜨는" 버그가 되기 때문이다. 비용은 필드 하나다.

★★ R034 개정 — `skip.voteUpdated` 도 **사람마다** 보내고 `selfVoted`(본인 투표 여부)를 담는다.
옛 설계는 "클라이언트 로컬 상태로 관리" 였는데, 실제로는 화면이 그 값을 바꾸지 않아 **투표 취소가 되지 않았다** (D-154).
10명 방에서 개별 emit 10회는 무시할 수 있다. 명단은 여전히 보내지 않는다 — 본인 것만 본인에게 간다.

**메커니즘**: 브로드캐스트 헬퍼 두 종류만 둔다. 무거운 일반화 장치를 만들지 않는다.

- `emitRoom(room, event, payload)` — 방 전체에 동일 페이로드. 대부분이 이것을 쓴다
- `emitRoomPerPlayer(room, event, base, overrideFn)` — `overrideFn(player)` 이 부분 객체를
  반환하면 병합해 개별 emit. **사용처는 세 곳뿐이다.**
  `overrideFn` 은 반드시 동기 함수여야 한다

---

## 9. 재접속 상태 복구 스냅샷 (`room.state`)

**중간 참가 / 재접속 / resync 가 같은 페이로드를 쓴다.** `reason` 필드로 구분한다.
중간 참가자에게 필요한 항목은 재접속자에게 필요한 항목의 부분집합이고,
두 경우의 차이(점수가 0인가, 색상이 새로 배정되는가)는 서버가 스냅샷을 만들 때 이미 값으로 정해진다.

```
{
  reason: 'join' | 'reconnect' | 'resync',
  serverTime, seq,
  me: { accountId, nickname, colorIndex, isHost, connected },
  room: { id, title, hostAccountId, state, maxPlayers,
          settings, settingsLocked, availableQuestionCount },
  players: [{ accountId, nickname, colorIndex, connected, isHost, joinOrder, score }],
  countdown: { endsAt } | null,
  game: { gameId, totalQuestions, questionIndex } | null,   ★ Phase 2에서 추가
  question: {
    epoch, index, total, text, categoryName, startedAt, endsAt,
    hint: string | null,          ★ 남은 시간 15초 이하일 때만 값이 온다 (R034). 그 전에는 반드시 null
    experiencedPlayers[], selfExperienced, resolved,
    resolution: { reason, winnerAccountId, displayAnswer, explanation, nextAt } | null
  } | null,
  paused: { pausedFrom, remainingMs, pausedAt, abandonAt,
            returned, total, canResume } | null,   ★ Phase 5
  skip: { votes, threshold, activeCount, selfVoted } | null,
  chat: [{ id, seq, accountId, nickname, colorIndex, text, masked, ts }],  최근 200개
  result: { gameId, endReason, ranking, lastQuestionReveal, abortedNote } | null,
  experienceRates: [{ accountId, experienced, total }] | null
}
```

### 스냅샷 생성 시 주의

- **힌트는 반드시 남은 시간 조건을 서버가 검사한 뒤에 넣는다.**
  빼먹으면 재접속만으로 힌트를 미리 보는 우회로가 생긴다
- **정답 문자열을 `QUESTION_ACTIVE` 스냅샷에 절대 넣지 않는다**
- **★ 과거 채팅의 마스킹을 재계산하지 않는다.**
  현재 문제의 정답을 기준으로 과거 메시지를 다시 마스킹하면 안 된다.
  마스킹은 브로드캐스트 시점에 확정되므로, `chatBuffer` 에 `{ rawNfc, maskedText | null, senderAccountId }`
  를 함께 저장해 두고 스냅샷은 저장된 값을 그대로 쓴다.
  수신자가 발신자면 `rawNfc`, 아니면 `maskedText ?? rawNfc`
- PAUSED 상태면 `question.endsAt` 대신 `paused.remainingMs` 로 남은 시간을 표시한다
- ★★★ **힌트 공개 판단도 PAUSED 중에는 `paused.remainingMs` 로 한다.**
  ★ `endsAt` 은 멈춘 순간의 낡은 값이라 시간이 갈수록 "남은 시간이 줄어든 것처럼" 보인다.
  ★ 그대로 믿으면 **멈춘 시점에 28초가 남은 문제의 힌트가 재접속자에게 공개된다.**
    실측(R015): 20초 멈춰 두면 낡은 계산은 7.1초, 실제 남은 시간은 27.9초였다. 정보 누출의 크기가 그만큼이다.
- ★★ **일반 힌트(R028)도 같은 규칙이다** — `question.generalHint` 는 남은 시간(PAUSED 면 `paused.remainingMs`) 30초 이하일 때만 담는다 (R034). 없는 문제는 늘 `null`
- ★ `paused` 에는 서버가 계산한 `canResume` 을 함께 담는다. 클라이언트가 방장 여부로 유추하지 않는다

---

## 10. 시퀀스 번호

- 프로세스 전역 단조 증가 카운터. 모든 인바운드 소켓 이벤트 처리 시 가장 먼저 발급
- 자료형은 `number` (Number.MAX_SAFE_INTEGER까지 안전. BigInt는 불필요한 복잡도)
- 프로세스 재시작 시 0부터 시작한다. 재시작하면 진행 중이던 게임 자체가 사라지므로 문제없다.
  **통계와 사후 검증은 `answer_events.response_ms` 로 한다.** seq는 같은 문제 안의 순서 확인용이다

**남기는 위치**

| 위치 | 내용 |
|------|------|
| 로그 | `seq / 시각 / roomId / accountId / event / epoch / 요약`. 정답 관련 이벤트는 판정 결과(eligible / matched / accepted 또는 거부 사유)도 남긴다. **★ 채팅 본문을 로그에 남기지 않는다**(길이와 일치 여부만) |
| DB | `answer_events.submitted_seq` 에만 |
| 클라이언트 | `chat.message` 에 실어 보낸다. 정렬·중복 제거와 재접속 시 이어붙이기에 쓴다 |

---

## ★ R034 — HTTP 추가·변경

| 경로 | 내용 |
|------|------|
| `PATCH /api/auth/nickname` `{ nickname }` | ★ 허용 상태를 **LOBBY 또는 방 밖**으로 좁혔다(옛: 결과 화면도 허용). 겹치면 409 `{ field:'nickname', message:'이미 사용 중인 닉네임입니다…' }`, 게임 중이면 409. 성공하면 방 안에 `room.playersUpdated` + 시스템 채팅 "○○ 님이 △△(으)로 이름을 바꿨습니다" |
| `GET /api/auth/prefs` | `{ ok, prefs \| null }` — 계정에 저장된 화면·소리 설정. null = 저장한 적 없음 |
| `PUT /api/auth/prefs` `{ theme, bgmOn, bgmTrack, bgmVolume, sfxOn, sfxVolume }` | 저장. 서버가 형식을 거른다(`theme ∈ pastel/pop/night`, `bgmTrack ∈ bounce/chip`, 음량 0~1). 모르는 키는 버린다 |

---

## ★ R035 — 바뀐 것

| 항목 | 내용 |
|------|------|
| `QUESTION_RESOLVED` | ★ **8초** (`RULES.RESOLVED_WAIT_MS`). `question.resolved.nextAt = 공개 시각 + 8000`. 화면은 남은 5초(`RESOLVED_NOTICE_AT_MS`)부터 "N초 후 다음 문제" 를 띄운다 — 표시용, 전이와 무관 |
| T30 `game.again` | ★★ 로비 정리(T31 과 같다) **뒤 곧바로 T01**(5초 카운트다운). 참가자 = 그 순간 접속 중인 사람. 출제 가능 수 부족 → LOBBY 에 남고 방 전체에 `error{code:'NOT_ENOUGH_QUESTIONS', message:'다시 하기를 시작하지 못했습니다. …'}`. 결과 이벤트 순서: `game.returnedToLobby` → `lobby.settingsUpdated` → `game.countdownStarted` |
| T31 `game.toLobby` | 그대로 (자동 시작 없음) |
| T12 `host.forceEnd` | ★ QUESTION_RESOLVED(또는 거기서 멈춘 PAUSED)이고 **마지막 문제**면 `endReason='completed'`, abortedNote 없음. 그 밖은 기존대로 `force_ended` |
| 입장·재접속 (QUESTION_RESOLVED) | ★ 그 문제의 경험 기록을 남긴다 (01-GAME-RULES 12장 — R035 에서 구현, D-168) |

---

## ★ R038 — 바뀐 것

| 항목 | 내용 |
|------|------|
| `question.lateAnswers` (S→C, 새) | `{ epoch, late: [{ accountId, nickname, colorIndex, diffNs }] }` — 뒷북 명단 전체(도착 순). `diffNs` 는 정답자와의 서버 도착 시각 차(나노초, **문자열** — JSON 숫자 정밀도 때문). 새 뒷북이 생길 때마다 보낸다 (D-174) |
| `room.state` 스냅샷 `resolution.late` | 같은 명단 (재접속해도 보인다) |
| `chat.send.text` | 최대 **300자** (`RULES.CHAT_MAX_LENGTH`). 넘으면 BAD_REQUEST (D-176) |
| 도착 시각 | 가드가 첫 줄에서 `process.hrtime.bigint()` 로 잰다(`RoomCtx.arrivedNs`). 판정·전이에는 쓰지 않는다 — 정답 인정 경계는 여전히 `endsAt` |
| `GET/PUT /api/auth/prefs` | `chatOn`, `chatVolume`(0~1) 추가 (D-177) |
| RULES | `LATE_ANSWER_WINDOW_MS 3000` · `TIMER_FADE_MS 15000` · `TIMER_WARN_MS 10000` · `TIMER_URGENT_MS 5000` (화면 표시용) |

## ★ R039 — 바뀐 것

| 항목 | 내용 |
|------|------|
| `emoji.send` (C→S, 새) | `{ emojiId: number }` — ★ 번호만. 목록에 없는 번호·정수 아님 → BAD_REQUEST. **정답 판정·마스킹·answer_events 를 거치지 않는다.** 사람마다 1초 20개(`RULES.EMOJI_RATE_WINDOW_MS`·`EMOJI_RATE_MAX`), 넘치면 조용히 버린다 (D-187) |
| `chat.message` (S→C) | `emojiId?: number` 추가 — 있으면 이모티콘 줄(`text` 는 빈 문자열). 스냅샷의 채팅 기록에도 같은 칸 |
| `PlayerView.avatarV` | `number \| null` — 프로필 사진 버전(바꾼 시각 ms). null = 사진 없음 |
| `GET /api/avatar/:accountId` | 사진(webp/jpeg/png). `?v=` 와 함께 쓰면 오래 캐시 |
| `PUT /api/avatar` | 본문 = 이미지 바이트(`Content-Type` image/webp·jpeg·png), 200KB 상한(413). 형식 불일치 400. ★ 방 안에서 LOBBY 가 아니면 409. 성공하면 방 사람들에게 플레이어 목록을 다시 보낸다 |
| `DELETE /api/avatar` | 사진 지우기 (같은 409 규칙) |
| `GET /api/emoji` | `{ emojis: [{ id, kind, code, char, name, tags, category }], defaults: [번호 10개] }` |
| `GET /api/emoji/:id/image` | 직접 등록 그림 |
| `GET /emoji/<code>.svg` | 표준 그림 (Twemoji, 우리 서버 · 1년 캐시) |
| `GET/PUT /api/auth/prefs` | `emojiSlots`(양의 정수 10개 이하) 추가 |

## ★ R040 — 바뀐 것

| 항목 | 내용 |
|------|------|
| `question.started` · 스냅샷 `question` | `hasGeneralHint: boolean` 추가 — 일반 힌트 **여부만**. 내용(`generalHint`)은 그대로 남은 30초에 `question.generalHint` (D-189) |
| 닉네임 검증 (`POST /api/auth/signup` · `PATCH /api/auth/nickname`) | 길이 대신 **폭**: shared `nicknameFits` (한글 1 · 영어·숫자 0.8 · 8칸). 넘으면 400 + "닉네임이 너무 깁니다 — 한글 8자 · 영어·숫자 10자까지" (D-188) |
| 오류 `NICKNAME_CHANGE_REQUIRED` (새) | 게임 시작(`game.start` · `game.again`) — 방에 한도를 넘는 옛 닉네임이 있으면 **방 전체에** `error` (message 에 이름). `room.join` — 그런 계정이 LOBBY 가 아닌 방에 새로 들어오려 하면 그 사람에게 |
| 재접속 | 닉네임·사진이 바뀌어 있으면 방에 플레이어 목록을 다시 보낸다 |
| RULES | `NICKNAME_MAX_LENGTH` 12 → 20(안전 상한일 뿐) · `SEAT_EMOJI_MS 3000` (칸 이모티콘, 화면 전용) |

## ★ R041 — 바뀐 것

| 항목 | 내용 |
|------|------|
| `host.kick` (C→S, 새) | `{ accountId, ban: boolean }` — 방장만 · 어느 상태에서나 · 자기 자신 BAD_REQUEST. 방에 `room.playerLeft` + 시스템 채팅 "○○ 님을 내보냈습니다/차단했습니다" · 진행 중이면 경험자·스킵 투표 다시 계산 (D-194) |
| `host.kickDisconnected` | 남겨 둔 옛 이름 — `host.kick` 과 같은 처리(ban=false). 접속 중인 사람도 된다 |
| `room.kicked` (S→C, 새) | 당한 사람에게만 `{ roomId, banned }`. 그 소켓은 방 채널에서 빠진다(연결은 유지 — 방 목록으로) |
| 오류 `BANNED` (새) | `room.join` — 그 방에서 차단된 계정 |
| 닉네임 한도 | 10칸 (shared `NICKNAME_MAX_UNITS`). 안내 문구 `NICKNAME_LIMIT_HINT` "한글 10자 · 영어·숫자 12자까지" |

## ★ R042 — 바뀐 것

| 항목 | 내용 |
|------|------|
| `host.transfer` (C→S, 새) | `{ accountId }` — 방장만 · 접속 중인 다른 사람에게만(아니면 BAD_REQUEST / INVALID_STATE) · 어느 상태에서나 (D-200) |
| `room.hostChanged` | `reason` 추가: `grace`(끊김 30초) / `left`(★ 나가기 즉시) / `handover`(★ 넘기기). 방에 시스템 채팅 "○○ 님이 방장이 되었습니다" · 일시정지 중이면 `game.pauseStatus` 를 다시 보낸다 |
| 방장 나가기 | `room.leave` — 방장이면 남은 접속자 중 가장 먼저 들어온 사람에게 **즉시** 넘긴다 |

## ★ R043 — 바뀐 것

| 항목 | 내용 |
|------|------|
| 방 코드 | 스냅샷 `room.code`(6자리 문자열). `room.join { roomId }` 는 **코드 또는 옛 긴 id** 둘 다 받는다 (D-205) |
| `room.create` | 같은 소켓에서 진행 중인 만들기 요청이 있으면 다음 요청은 무시(연타) (D-209) |
| HTTP `POST /api/auth/password` (새) | `{ password }` — must_change_password 계정만(아니면 409). 0000 이면 400. 성공하면 표시를 풀고 `{ ok }`. `/api/auth/me` · 로그인 응답에 `mustChangePassword` (· me 에 `avatarV`) |
| 오류 `PASSWORD_CHANGE_REQUIRED` | 초기화된 계정의 모든 소켓 동작 (D-207) |
| `friends.list` → `friends.state` | `{ friends:[{accountId,nickname,avatarV,status}], incoming:[…], outgoing:[…] }`. status = `{ kind: offline/online/lobby/game, count?, roomId? }` |
| `friends.presence` (S→C) | `{ accountId, status }` — 서버가 1초마다 **바뀐 것만** |
| `friends.request` | `{ loginId }` 또는 `{ accountId }` — 상대가 이미 나에게 신청했으면 바로 친구 |
| `friends.respond` | `{ accountId, accept }` · `friends.cancel` / `friends.remove` `{ accountId }` |
| `friends.invite` | `{ accountId }` — 내가 방에 있고 · 친구이고 · 접속 중이고 · 그 방에 없고 · 같은 사람 20초에 한 번 |
| `friends.result` (S→C) | `{ action, ok, message }` — 요청한 사람에게 (버튼 로딩이 여기서 풀린다) |
| `notifications.list` → `notifications.state` | `{ items:[{id,kind,fromAccountId,fromNickname,fromAvatarV,roomId,roomCode,createdAt,read}] }` |
| `notifications.read` · `notifications.dismiss {id}` | 모두 읽음 · 하나 지우기 |
| `notifications.new` (S→C) | `{ kind, fromNickname }` — 받는 사람에게 즉시 (화면은 게임 중이 아니면 알림 한 줄) |

## ★ R044 — 바뀐 것

| 항목 | 내용 |
|------|------|
| 소켓 이벤트 | 새것 · 바뀐 것 없음. 🔔 화면은 뺐지만 `notifications.*` 는 그대로 — ★ 방 초대(초대 토스트 · 친구 줄)가 이 목록을 읽는다 (D-214) |
| 화면 쪽 | `friends.result` 대신 `error` 가 와도 버튼 로딩을 푼다 · 8초 안에 답이 없으면 풀고 "응답이 늦어요" (R044 A-1) |
| 서버 로그 | `friends.request` 처리가 300ms 를 넘으면 `[friends] 신청 느림 Nms (아이디 찾기 · 저장)` (진단) |
| `PUT /api/me/prefs` theme | `pastel` · `night` 만 (원색 `pop` 삭제 — D-218) |

## ★ R046 — 바뀐 것 (D-225 · D-226)

| 항목 | 내용 |
|------|------|
| `room.leave` | ★ **어느 상태에서나 즉시 빠진다**(옛: 게임 중에는 끊김처럼 남았다). 서버 → 나간 사람 `room.left` · 방 → 채팅 "○○ 님이 나갔습니다." + `room.playerLeft`. 곧바로 `room.create` · `room.join` 이 된다 |
| 끊김 | 그대로 `room.connectionChanged`. ★ 끊긴 채 `DISCONNECT_REMOVE_MS`(60초 · 전원 끊김 · 일시정지 동안 멈춤)가 지나면 서버가 나가기와 같은 처리(`room.playerLeft` · 채팅) |
| 다시 들어옴 | 끊겨 빠졌던 사람이 같은 게임에 `room.join` → 점수를 되살린 스냅샷 · 채팅 "다시 들어왔습니다. (점수 N점 이어서)". 5초 넘게 끊겼다 돌아오면 "다시 들어왔습니다." |
| `host.kick` | 같은 한 경로(즉시 빠짐). 당한 사람 `room.kicked` (그대로) |
| 방장 이전 순서 | "○○ 님이 나갔습니다." 다음에 `room.hostChanged` · "방장이 되었습니다" |
| DB | 0015 — 열린 방 유일 = `host_account_id`. 방장을 넘기면 DB 도 |
| 설정값 (서버 env) | `DISCONNECT_REMOVE_MS`(기본 60000) · `HOST_TRANSFER_GRACE_MS`(기본 30000) — 테스트에서 줄인다 |

## ★ R048 — 바뀐 것 (D-228 · D-229 · D-230)

| 항목 | 내용 |
|------|------|
| `chat.send` 도배 방지 | **5초 5회 · 6번째부터 5초 잠금**(서버 판정 — `checkRate` 창+잠금). 넘으면 보낸 사람에게만 `chat.throttled { retryAfterMs, kind: 'chat' }` — 잠긴 동안 보낼 때마다(남은 시간). 풀리면 창을 비운다 |
| `emoji.send` | 채팅과 따로 세되 같은 값 → `chat.throttled { retryAfterMs, kind: 'emoji' }` (옛: 조용히 버림). ★ **특별 이모티콘(theme_id)은 가진 사람만** — 아니면 `error BAD_REQUEST "가지고 있지 않은 이모티콘입니다."` |
| `GET /api/emoji` | 로그인 세션으로 **가진 특별 이모티콘만** 목록에 포함(`themeId` 필드 추가 — null = 누구나). 로그인 없이는 특별 0개 |
| `GET /api/me/points` (새) | `{ ok, earned, spent, balance }` — earned = answer_events.accepted 수 · spent = point_spends 합. 401 if 로그인 없음 · no-store |
| 설정값 (서버 env) | `CHAT_RATE_WINDOW_MS`(5000) · `CHAT_RATE_MAX`(5) · `CHAT_RATE_LOCK_MS`(5000) · `EMOJI_RATE_*`(같음) · `SPECIAL_EMOJI_RATE_*`(10000 · 3 · 10000 — R049) — 기본값은 RULES |

## ★ R049 — 바뀐 것 (D-231 · 포인트샵 · 뽑기 · 특별 이모티콘)

| 항목 | 내용 |
|------|------|
| `GET /api/emoji` | **전원에게 모든 활성 특별 이모티콘의 메타**(남이 보낸 것을 그리려고) + `ownedSpecial: [내가 가진 특별 id]` + `themes: [{ id, key, name, price, active }]`. 로그인 없이는 `ownedSpecial` 빈 배열. 보내기는 여전히 가진 사람만 |
| `GET /api/shop` (새) | `{ ok, balance, themes: [{ key, name, price, total, owned: [emoji id] }] }` — 401 if 로그인 없음 · no-store. balance = answer_events.accepted 수 − point_spends 합 |
| `POST /api/shop/draw` (새) | `{ themeKey }` → `{ ok, emoji: { id, name, themeKey }, balance, owned, total, price }`. **한 트랜잭션**: 계정 행 `SELECT … FOR UPDATE`(같은 계정의 동시 뽑기를 직렬로 — 잔액이 음수가 되지 않는다) → 잔액 재계산 → **아직 갖지 않은 것 중 `randomInt`** → `account_emojis` INSERT + `point_spends(reason 'gacha', ref 'theme:<key>/emoji:<id>')`. 오류: 401 · 404 `없는 테마예요.` · 409 `{ reason: 'complete' }` 다 모음 · 409 `{ reason: 'insufficient', message: 'N점 모자라요.' }` · 500 롤백 |
| `emoji.send` 특별 | 특별(theme_id)은 **표준과 따로** 센다 — 10초 3회 · 넘으면 10초 잠금 → `chat.throttled { retryAfterMs, kind: 'special' }`. 방의 `specialTimestamps` · `specialLocks`(로비 복귀 · 게임 시작 때 비움) |
| `chat.message` | `special?: true` — 특별 이모티콘 줄. 스냅샷의 채팅 기록 · 재접속에도 같은 칸 |
| 설정값 (서버 env) | `SHOP_PRICE_OVERRIDE`(검사용 · 0 = DB 의 `emoji_themes.price` — 실제 서버 .env 에 두지 않는다. 봇 shop 이 자기 서버에서 10 으로) |
| RULES (shared) | `SPECIAL_FLOAT_MS` 3000 · `SPECIAL_FLOAT_MAX` 3 · `SPECIAL_FLOAT_PX` 96 — 화면(떠 있는 큰 반응)만 쓴다 |

## ★ R054 — 바뀐 것 (D-242 ~ D-244)

| 항목 | 내용 |
|------|------|
| `GET /api/me/stats` | `{ ok, quiz{games, correct, byTopic[], byTier[], avgResponseMs}, minigames[{key, name, runs, wins, best, unit, better, accuracy}], points{correct, rewards, spent, balance, recent[]}, achievements[{key, earnedAt}] }` — 로그인 · no-store |
| `achievement.earned` (S→C · 새 · 본인에게) | `{ key, name, desc }` — 방 채팅에는 시스템 한 줄 "🏅 닉네임 — 업적" |
| 미니게임 키 | + `'balloon' \| 'tap'` |
| `minigame.submit` 풍선 | `{ startMs, endMs }` 한 번 — 서버가 크기를 다시 계산 · reveal `{ burst }`(판 결과 때만) |
| `minigame.submit` 연타 | `{ count, final }` — 0.25초마다 임시 · 마감 때 마지막 · 초당 20 넘으면 BAD_REQUEST |

## ★ R053 — 바뀐 것 (D-240 · D-241)

| 항목 | 내용 |
|------|------|
| 미니게임 키 | + `'minority' \| 'oddone' \| 'gauge'`(★ R060 `'twothirds'` 삭제 — 설정의 모르는 키는 버린다 · 옛 minigame_runs 행은 그대로) |
| `minigame.submit` 소수파 | `{ pick: 1~5 }` 임시(바꿀 수 있다 · 마감 때 마지막) · 공개 reveal `{ counts, minority[] }` |
| ~~`minigame.submit` 2/3~~ (R060 삭제) | `{ value: 0~100 정수 }` 한 번 · reveal `{ mean, target, n }` |
| `minigame.submit` 다른 하나 | `{ index, elapsedMs }` — 틀리면 임시(+2초 · `minigame.feedback { correct:false, index, wrong }`) · 맞으면 확정 · params `{ size, base, odd, oddIndex, penaltyMs }`(Twemoji 코드) |
| `minigame.submit` 게이지 | `{ elapsedMs }` 한 번 — 서버가 params `{ periodMs, phase0, hidden, hidePct }` 로 위치를 다시 계산 |

## ★ R052 — 바뀐 것 (D-239)

| 항목 | 내용 |
|------|------|
| 미니게임 키 | + `'price' \| 'worldprice' \| 'photo' \| 'estimate' \| 'which'`(퀴즈류) — 설정 `minigameKeys` 기본 열하나 전부 |
| 보기 `round` | + `reveal`(정답 공개 roundResult 때만 — 가격 · 정답 · 값 · 빅맥 전체 rows) · `itemId`(★ R136 준비 · 판 진행 중에는 판마다 바뀌는 겉 번호 `run-NNNNNN` · 정답 공개 때 진짜 번호 · 그림 번호 `params.imageId` 도 겉 번호 — docs/21 9절) · `private.experienced`(이미 본 문항 — 그 문항 점수 0) · 판 결과 행 `extra.experienced` |
| `minigame.submit` 숫자 셋 | `{ value, elapsedMs }` — value > 0 · 한 번(얼마게요 · 빅맥 · 얼마나). params: 얼마게요 `{ name, brand, category, imageId }` · 빅맥 `{ nameKo, unit, imageId, target{cc, countryKo}, shown[3 rows], fxAsOf }` · 얼마나 `{ question, unit, kind, imageId, displayDecimals }` |
| `minigame.submit` 사진 | `{ text, elapsedMs }` 여러 번 — 맞으면 확정 · 틀리면 임시(시도 수) · params `{ imageId, revealMode, category, revealMs }` |
| `minigame.feedback` (S→C · 새 · 친 사람에게만) | `{ token, roundIndex, correct, timeMs? , text? }` — 사진의 맞음/틀림 |
| `minigame.submit` 어느 쪽 | `{ choice: 'a'\|'b', elapsedMs }` 한 번 · params `{ stem, kind, unit, a{label, imageId}, b{label, imageId} }` |
| `GET /api/minigame/image/:imageId` | 퀴즈류 그림(DB bytea · 로그인 · `Cache-Control: private, max-age=86400`) · 없으면 404 · 로그인 아니면 401 |
| 연습(`minigame.practice`) 퀴즈류 | 더미 3문항 · params.dummy = true · 그림 없음(imageId null) |

## ★ R051 — 바뀐 것 (D-237 · D-238)

| 항목 | 내용 |
|------|------|
| 미니게임 키 | `'cake' \| 'balance' \| 'reaction' \| 'typing' \| 'circle' \| 'angle'` — 설정 `minigameKeys` 기본 여섯 전부 |
| `minigame.submit` 번개손 | `input = { elapsedMs }` — 판 시작부터 누른 순간(기기 ms). 서버가 판 구성(signalMs · fakes)으로 성급 · 속음 · 반응 ms 판정 · 흐른 시간 + 250ms 상한. params = `{ quickdraw, signalMs, fakes[{ atMs, kind: 'color'\|'sound'\|'text' }], windowMs }` |
| `minigame.submit` 타자 | 치는 동안 `{ text, final: false }`(0.4초마다 · 0% 도 받음) · 완성 `{ text, elapsedMs, final: true }` — 문장과 같아야(NFC) · 글자당 40ms 보다 빠르면 BAD_REQUEST. params = `{ lang, size, text }` |
| `minigame.submit` 원 | `{ points: [x, y, t][] }` — 칸 0~1 · t 기기 ms · 20~1200개 · t 줄지 않음 · 8초(+0.2) 안 · 마지막 t ≤ 흐른 시간 + 250ms. 점수는 서버가 다시 계산(다른 칸은 무시) |
| `minigame.submit` 각도 | `{ deg, final, elapsedMs }` — 0~180 · 움직이는 동안 0.25초마다 임시 · 확정 · 마감 때 마지막 임시. params = `{ target }` · private = `{ start }` |
| 판 결과 행 | `value` 가 null 일 수 있다(번개손 실격) · `submitted` false + `extra.unfinished`(타자 미완 — 진행률 순위) · `decimals` 는 게임별(번개손 0 · 각도 최대 2) · extra: 번개손 `{ reactMs, foul, fakeKind }` · 타자 `{ timeSec, pct }` · 원 `{ stroke(64점), cx, cy, r, coverageDeg, flaw }` · 각도 `{ deg, target }` |
| 테이블 | 0018 없음 — 0017 의 minigame_* 표 그대로(키는 글자 · CHECK 없음) |

## ★ R050 — 바뀐 것 (D-232 ~ D-235)

| 항목 | 내용 |
|------|------|
| 상태 `MINIGAME` (새) | 퀴즈 판: `QUESTION_RESOLVED`(정답 공개 8초 끝) → **MINIGAME** → 다음 문제(`QUESTION_ACTIVE`) 또는 결과. 로비 연습: `LOBBY` → MINIGAME → `LOBBY`. ★ 일시정지 대상 아님(pausableFrom 에 없다) — 모두 끊겨도 끝까지, 끝난 뒤 다음 문제가 시작되자마자 PAUSED |
| `minigame.state` (S→C · 새) | `{ state, minigame }` — 단계가 바뀔 때 · 누가 확정할 때마다 **보기 전체**(사람마다 — 균형의 시작 점 · 구경 여부 · 내 제출 여부가 다르다). 보기: token · key · practice · phase(intro · rules · ready · play · roundResult · final · outro) · phaseStartedAt · phaseEndsAt · roundIndex · roundCount · round(params · playMs · private · reveal · itemId · ★ R067 `asOf` · `fxAsOf` — 수집 기준 날짜 'YYYY-MM-DD' 또는 null · 준비 · 판 · 정답 공개 내내 · D-299) · participants(기기 포함) · submittedCount · selfSubmitted · spectating · roundResults(판마다 decimals · rows) · totals · final(rank · total · reward) · afterQuestionIndex. 스냅샷 `minigame` 같은 꼴(재접속 · 중간 입장) |
| `minigame.ended` (S→C · 새) | `{ state, practice, settingsLocked? }` — 퀴즈면 곧이어 `question.started` 또는 `game.result` |
| `minigame.submit` (C→S · 새) | `{ token, roundIndex, input }` — 참가자만 · play 단계만 · token · 판 번호가 맞아야. 케이크 `input = { elapsedMs }`(기기에서 잰 ms — 서버는 음수 · 판 길이 넘음 · **실제 흐른 시간 + 250ms 보다 긴 값**을 BAD_REQUEST) · 균형 `input = { top, bottom, final, elapsedMs }`(0~100 · 움직이는 동안 0.25초마다 임시 · 마감 때 확정 · 서버가 넓이를 다시 잰다) |
| `minigame.practice` (C→S · 새) | `{ key }` — 방장 · LOBBY · 설정 잠기지 않았을 때. 방 사람 전원이 연습 판 |
| `host.forceEnd` | MINIGAME 에서도 — 연습이면 로비로 · 퀴즈 판이면 미니게임을 닫고(최종 결과 전이면 보상 없음) 게임 강제 종료 |
| `client.device` (C→S · 새) | `{ kind: 'pc' \| 'mobile' }` — 접속할 때마다 · 판정이 바뀔 때마다. 방에 있으면 `room.playersUpdated`. `PlayerView.device` 추가(아직 모르면 null) |
| 설정 | `minigames: boolean`(기본 false) · `minigameKeys: ('cake' \| 'balance')[]`(기본 전부 · 최소 1) — `lobby.updateSettings` 는 보낸 필드만 바꾼다 · 다시 하기 이어받음 |
| `GET /api/me/points` | `{ ok, earned, correct, rewards, spent, balance }` — earned = correct(맞힌 수) + rewards(미니게임 보상). 샵 잔액도 같은 식 |
| 출제 선정 | `selectNextQuestion` 에 `shownNorm`(이 판에서 보여 준 질문 · 일반 힌트 · 해설의 정규화) — 흘림 후보를 같은 단계 안에서 뒤로 (C66 · D-233) |
| 설정값 (서버 env · 검사용) | `RESOLVED_WAIT_MS` · `MINIGAME_PHASE_SCALE`(0~5 · 판 진행 시간은 바꾸지 않는다) — 실제 서버에 두지 않는다 |

## ★ R096 — 바뀐 것 (D-353 · 노래 맞히기 방식 · 마이그레이션 없음)

| 항목 | 내용 |
|------|------|
| 설정 `mode` | `'song'` 더함 · 새 칸 `songCount`(5~20 · 10) · `songCategories`(`'kr' \| 'pop' \| 'jpop'`[]) · `songDecades`(`'2000' \| '2010' \| '2020'`[]) · `songLegend`(bool · 기본 true) · `songGenres`(한국 장르 9종[]) — 보낸 것만 바꿈 · 검증 shared `validateSongSettings` · 실패 field `'song'` |
| 상태 | **퀴즈와 같다**(QUESTION_ACTIVE → QUESTION_RESOLVED → … → GAME_RESULT) · `game.started.mode = 'song'` · `totalQuestions` = 곡 수 |
| `question.started` · 스냅샷 `question` | `song: { previewUrl, cover(600판), durationMs } \| null`(퀴즈 문항 null) · `text` = '' · `categoryName` '노래' · `questionId` = ★ R136 판정 전에는 **겉 번호**(곡 id 는 `question.resolved` 부터) · `hasGeneralHint` false — 제목 · 가수는 보내지 않는다 |
| `question.hint` | 남은 15초 · 값 = titleKo 초성(낱말마다 · 띄어쓰기 유지) |
| `question.resolved` · 스냅샷 `resolution` | `song: { id, title, artist, year, chips[], cover, winnerMs, failSkipped } \| null` · 매 곡 `rateAsk: true` |
| `chat.send` (곡 진행 중) | 제목 정답 → 그 글은 `chat.message` 로 안 나가고 시스템 줄 "○○ 님 정답!" · 가수(제목 아님) → 글 안 나감 + 본인에게 `song.artistHint { epoch, message }` |
| `song.fail` (C→S) | `{ epoch }` — 미리듣기 재생 실패 · 같은 사람 한 번 · 접속자 과반이면 `resolveQuestionSync('skip_vote')` + `failSkipped` |
| 결과 `game.result` | `mode: 'song'` · `questions[].song`(공개된 곡 = 위 공개 칸 · 중단된 곡 `{ id }`) |
| HTTP | `GET /api/minigame/song-meta` → `{ items: [{ category, genre, year, legend }] }`(로비 칩 수 · 제목 없음) · `POST /api/minigame/song-rate { gameId, songId, vote: 1\|0\|-1, reasons[] }`(사유 unknown · too_easy · label · preview — 👎 만 · 지금 방의 이미 공개된 곡만 · 403 · 포인트 없음) |
| 기록 | games.mode 'minigame'(CHECK 그대로) + minigame_runs 'song' · rounds(곡마다) · results(맞힌 사람 points 1 · 평가 input.rate) · minigame_item_experiences 'song' |

## ★ R085 — 바뀐 것 (D-342 · OX 10연속 · 마이그레이션 없음)

| 항목 | 내용 |
|------|------|
| 미니게임 키 | `'ox'`(OX 10연속) — MINIGAMES 맨 앞 · 기본 선택에 들어감 · scoring 'correct' |
| round.params | `{ statement, category }`(대분류) · 연습 `dummy: true` — 정답 없음 |
| round.reveal | `{ answer: boolean, explanation, statement }` |
| `minigame.submit` input | `{ pick: true(O) \| false(X), elapsedMs }` — 5초 안 여러 번(마지막) · 그 밖은 `minigame.rejected` |
| `minigame.feedback` | `{ result: 'set', pick }` (본인에게만) |
| 판 결과 행 | value = 맞으면 마지막으로 누른 ms(아니면 null) · extra `{ pick, correct, changes }` · 안 누르면 submitted false |
| 경험 | `minigame_item_experiences` 키 `ox` · item_key = `ox-NNNN` |
| 적재 | `minigame_items.game = 'ox'`(0018 재사용) · `minigame-load.mjs --game ox` · 메뉴 1 `--game song,ox` |

## ★ R084 — 바뀐 것 (D-341 · 노래 둘 · 마이그레이션 없음)

| 항목 | 내용 |
|------|------|
| 미니게임 키 | `'song'`(노래 맞히기) · `'songyear'`(이 노래 몇 년도?) — MINIGAMES 맨 앞 · `minigameKeys` 기본에 들어감 |
| `MinigameInfo.scoring` | `'value'` 더함 — 판 값이 곧 판 점수(노래 맞히기) |
| `minigame.state` round.params | song · songyear = `{ previewUrl }`(+ songyear `min` 1950 · `max` 올해) · 연습은 `dummy: true` — 제목 · 가수 · 연도 · 그림 없음 |
| round.reveal (공개) | `{ title, artist, year, artworkUrl }` · ★ R092 song 은 `winner`(계정 \| null) · `winnerMs` 더함 · 건너뛴 곡 `{ …, skipped: true, fails }` |
| `minigame.submit` input | song `{ text, elapsedMs }`(여러 번) · songyear `{ value, elapsedMs }`(여러 번 — 마지막) · 둘 다 `{ fail: true }`(재생 실패 보고 · 판마다 한 번 — 두 번째는 `minigame.rejected`) |
| `minigame.feedback` (본인에게만) | song ★ R092 `{ result: 'ok' \| 'artist' \| 'wrong', part?: 'title' \| 'artist', text }`(ok = 제목 맞힘 +1 · 곡 끝 · artist = 가수를 침 · 점수 없음 — shared `SongFeedback` · 옛 'dup' 없어짐) · songyear `{ result: 'set', value }` |
| 판 결과 행 extra | song ★ R092 `{ won, firstMs, tries, points, fail? }`(옛 R084 행 `{ title, artist, firstMs, bothMs, … }` 은 표에서 읽기만 호환) · songyear `{ guess, off, fail? }` · 건너뜀 `{ skipped: true }` |
| 판 일찍 끝 | song ★ R092 — 누가 제목을 맞히는 순간(그 뒤 입력 not_now) · 둘 다 — 접속자 과반 실패 보고(엔진 `earlyEnd` 훅) |
| 경험 | `minigame_item_experiences` 키 `song` · `songyear` · item_key = `song-NNNN` |
| 적재 | `minigame_items.game = 'song'`(0018 재사용) · `scripts/minigame-load.mjs --game song [--allow-candidate]` |

## ★ R083 — 바뀐 것 (D-340 · 캐치마인드 · 0033)

| 항목 | 내용 |
|------|------|
| 설정 `mode` | `'draw'` 더함 — 라운드 2~10 · teamMode 같이 `BAD_REQUEST` |
| 방 상태 | `DRAW` 더함 · `game.started` · `game.result` mode 'draw' |
| `game.start` 거부 | 1명 "캐치마인드는 2명부터 할 수 있어요." · 제시어 0 |
| `draw.state` (S→C · 사람마다) | `{ state, draw: DrawView \| null }` — round · rounds · phase(draw · reveal) · phaseStartedAt/EndsAt · topic · nameKo · keyword(출제자 · 공개 뒤만) · drawer · amDrawer · spectating · participants · solved[{accountId, ms}] · mySolved · canReroll · strokes[{id, color, width, pts}] · scores(공개 때). 스냅샷 `draw` 같은 꼴(늦게 들어온 사람은 선 전부) |
| `draw.stroke` (C→S 출제자 · S→C 전원) | C→S `{ id, color('#111111' \| '#e5383b' \| '#2563eb' \| '#16a34a' \| 'erase'), width(1~60), pts: [x, y, …] 0~1000 정수 · 조각 ≤ 400점 }` — 같은 id 는 이어 붙임 · S→C `{ round, id, color, width, pts(이번 조각) }` |
| `draw.clear` · `draw.reroll` (C→S 출제자) | `{}` — 지우기 → S→C `draw.clear { round }` · 다른 제시어(10초 · 선 없음 · 1회) → `draw.state` |
| ★ R087 `draw.hint` (C→S 출제자) | `{ kind: 'length' \| 'initial' \| 'topic' }` — draw 단계 · 각 1회 → 시스템 줄 + `draw.state`(hints) · 다시 · 출제자 아님 → `draw.rejected` |
| ★ R087 `DrawView` 바뀜 | `topic` · `nameKo` 는 **출제자 · [주제] 힌트 뒤 · 공개 뒤에만**(그 밖은 null) · `hints { length?: '○○ ○○○ · 5글자(띄어쓰기 있음)', initial?: 'ㄱ', topic?: 세트 이름 }` · `hintsLeft`(출제자만 · 남은 힌트) · 조각 간격 `CHUNK_MS` 200 → 50 |
| `chat.send` (DRAW) | 맞힌 정답은 채팅으로 안 나가고 시스템 줄 · 출제자 키워드 · 글자 수 힌트 / 맞힌 사람 · 구경꾼 키워드 → 본인에게 `draw.chatRejected { reason: 'keyword' \| 'length_hint', message }` |
| 거름 | 출제자 아님 · 때 아님 · 이상한 점 → 본인에게 `draw.rejected { reason }` |

## ★ R082 — 바뀐 것 (D-339 · 방식 · 라이어 · 0032)

| 항목 | 내용 |
|------|------|
| 설정 `mode` | `'quiz' \| 'minigame' \| 'liar'` — 보낸 것이 이긴다 · minigameOnly 만 보내면 그것으로 정함 · 라이어 = minigameRounds 2~10 · teamMode 같이 `BAD_REQUEST` |
| 방 상태 | `LIAR` 더함 |
| `game.start` 거부 | 라이어 3명 미만 `BAD_REQUEST` "라이어 게임은 3명부터 할 수 있어요." · 제시어 0 "제시어가 없어요(주제 세트 적재 전) — 다른 방식으로 해 주세요." |
| `game.started` · `game.result` | `mode: 'liar'` |
| `liar.state` (S→C · 사람마다) | `{ state, liar: LiarView \| null }` — round · rounds · phase(assign · describe · vote · revote · tally · defense · final · guess · reveal) · phaseStartedAt/EndsAt · topic · nameKo · keyword(시민 · 공개 뒤만) · amLiar · spectating · participants · order · turn · says · myVote · votedCount · candidates · accused · accusedTried · lastTally{stage, votes, counts, top} · myFinal · lastFinal{yes,no,eligible,passed} · liar/outcome(guess · reveal 때) · guess/guessOk/scores(reveal 때). 스냅샷 `liar` 같은 꼴 |
| `chat.send` (LIAR) | 설명 · 항변은 차례인 사람만 · 키워드 담은 글 거부 → 본인에게 `liar.chatRejected { reason: 'not_turn' \| 'keyword' \| 'too_long', message }` · 차례 말은 기록되고 다음 차례로 |
| `liar.vote` (C→S) | `{ target }` — vote/revote 때 · 자기 · 지목됐던 사람 · 후보 밖 거름 |
| `liar.final` (C→S) | `{ yes: boolean }` — final 때 · 지목된 사람 거름 |
| `liar.guess` (C→S) | `{ text }` — guess 때 · 라이어만 · 한 번 |
| ★ R091 `liar.appeal` · `liar.appealVote` (C→S · D-348) | `liar.appeal {}` — phase `appeal`(맞히기 오답 직후 · 8초) · 라이어만 → phase `appealVote`(10초) / `liar.appealVote { yes: boolean }` — appealVote 때 · 라이어 빼고 참가자 · 바꿀 수 있음 · 접속자가 다 내면 바로 집계(인정 > 기각 = 인정). 때가 아니면 `not_now` · 라이어 본인 표 · 라이어 아닌 사람의 이의제기 `bad`(liar.rejected) |
| ★ R091 `LiarView` 더함 | phase 에 `appeal` · `appealVote` · 이 두 단계부터 `guess` · `guessOk` · `keyword` 를 모두에게 · `myAppealVote`(true · false · null) · `appealVoted` · `appealEligible` · `appeal`(공개 때 `{guess, yes, no, passed}` · 없으면 null) · 채팅 키워드 거부는 appeal 단계부터 풂 |
| ★★ R087 `liar.say` (C→S) | `{ text }` — **설명칸**: describe(차례인 사람) · defense(지목된 사람) · 60자 · 키워드 거부 → 기록(`says[{accountId, text, auto, kind: 'say' \| 'defense', bout}]`) · 다음으로 / 거부는 본인에게 `liar.chatRejected { reason: 'not_turn' \| 'keyword' \| 'too_long' \| 'not_now' }` |
| ★★ R087 `chat.send` (LIAR) 바뀜 | 차례와 **무관하게** 누구나 · 기록 안 됨 · 키워드 담은 글만 거부(공개 전) |
| ★★ R090 `draw.redo` · `draw.ops` · `draw.hist` (D-347) | C→S `draw.redo {}`(출제자) → 되돌린 작업 하나 다시: op 면 S→C `draw.redo { round, op }`(목록 끝에 · op 통째) · 지우기면 S→C `draw.clear { round }` / `draw.undo` 가 **전체 지우기**를 되돌리면 S→C `draw.ops { round, ops }`(보이는 목록 통째 — 받는 쪽은 격자를 처음부터) / 할 것 수가 바뀔 때마다 S→C `draw.hist { round, undo, redo }` · `DrawView.hist { undo, redo }` / 새 op(첫 조각 · 채우기 · 지우기)면 다시 실행 비움 · 빈 그림의 `draw.clear` 는 아무것도 안 함 · 스택은 서버에만(늦게 온 사람 = 보이는 op 만) |
| ★ R090 설정 `liarTopics` · `drawTopics` · `GET /api/minigame/topics` | `lobby.updateSettings` 에 `liarTopics` · `drawTopics`(slug 배열 \| null · 보낸 것만 바뀜 · 300 개 이하) · 시작 때 고른 것이 0 이면 `game.start` 오류 "제시어 주제를 하나 이상 골라 주세요." / HTTP `GET /api/minigame/topics`(로그인) → `{ ok, liar: [{ topic, nameKo, count, optIn }], draw: [...] }` |
| ★★ R089 `draw.fill` · `draw.undo` (C→S 출제자 · S→C 전원) | C→S `draw.fill { id, x, y(0~999 정수), color('#rrggbb' \| 'erase') }` → S→C `draw.fill { round, id, x, y, color }` · C→S `draw.undo {}` → 마지막 op 하나 제거 → S→C `draw.undo { round, id }` · 되돌린 id 의 조각은 거름 / `draw.stroke` 색은 `#rrggbb` 아무거나(옛 4색 고정 풂) / `DrawView.strokes` = op 목록(`kind?: 'stroke' \| 'fill'` · fill 은 x · y) |
| ★★ R088 설정 `liarMode` | `'basic' \| 'fool'`(기본 basic · 보낸 것만 바꿈) · `LiarView.mode` · `foolWord`(공개 때) · 바보형 라이어는 맞히기 · 공개 전까지 `amLiar: false` · `keyword` = 받은 단어 / `DrawView.diff`(공개 때 1~3) / 미니게임 `params.scope`(있을 때) · `minigame.feedback.hint`(겹치는 이름 안내) · `draw.chatRejected.reason 'ambiguous'` |
| ★★ R087 `LiarView` 더함 · 투표 | `bout` · `bouts`(LIAR.VOTE_BOUTS 3) · vote 후보 = 전원(자기 빼고 — 지목됐던 사람도) · revote = 동률자(바퀴 안 REVOTES 2번) · `lastFinal{yes(죽인다), no(살린다), …, passed: yes > no}` · `liar.final { yes }` 의 뜻 = 죽인다 · liar_rounds.votes 각 기록에 `bout` |
| 거름 | 때가 아니거나 이상한 값 → 본인에게 `liar.rejected { reason }`(오류 창 없음) |
| ★ R174 구경 중에 냄 | 라이어 `liar.rejected { reason: 'spectator' }` · 미니게임 `minigame.spectating { token }`(S→C · 본인에게만) → 화면이 "구경 중! 다음 ○○부터 함께해요"를 다시 띄운다 |
| `host.forceEnd` | LIAR 에서도 됨 |

## ★ R081 — 바뀐 것 (D-338 · 순서대로 · 빙고 · 마이그레이션 없음)

| 항목 | 내용 |
|------|------|
| 미니게임 키 | `bingo` · `order` — `settings.minigameKeys` 기본에 포함 · MINIGAMES 맨 앞 |
| order 판 params | `{ topic, nameKo, basis, cards: [{ id, label }] ×5 }` — 연도 · 정답은 안 보냄 · reveal `{ answer: [{ id, label, year }] }`(오래된 순) |
| order `minigame.submit` | `{ order: itemId[] }`(0~5개 · 서로 다름 · 그 판 카드만) — 바뀔 때마다 보낸다(마지막 상태 · 제출 수는 첫 입력부터) · 5개일 때만 값 = 맞은 쌍 0~10 · rows extra `{ order, pairs }` |
| bingo 판 | 판 0 = 채우기(params `phase: 'fill'`) · 판 1~12 = 호명(`phase: 'call', call, calls`) · params `{ topic, nameKo, size: 4, toWin: 2 }` · 머리 "채우기" / "호명 n" |
| bingo `round.private`(참가자 본인에게만) | `{ board: [{ id, label, marked } \| null] ×16, manual, lines, bingoAt, bingos, history: [{ round, accountId, label, auto, onBoards, mine }] }` |
| bingo 채우기 submit · feedback | `{ text }` → 나에게만 `{ result: 'ok' \| 'dup' \| 'wrong' \| 'full', label, text, cell?, filled }`(방 알림 없음 — 화면이 cell 로 바로 채움) |
| bingo 호명 submit | `{ cell: 0~15 }` — 자기 판의 안 칠한 칸 · 한 번 · 빙고한 사람은 거름 · 안 내면 서버 자동 |
| bingo reveal | 채우기 `{ phase: 'fill', manual: {accountId: n} }` · 호명 `{ phase: 'call', round, calls: [{ accountId, label, auto, onBoards }], newBingo: accountId[], over }` · rows extra `{ call, auto, lines, bingoAt, marked }` · 값은 끝난 판에서만 |
| 엔진 | 판 결과 뒤 `isOver` 면 최종으로(빙고) · 일찍 끝내기에서 `skipWait`(빙고한 사람) 제외 · finalizeRound 가 안 낸 사람에게도 값 |

## ★ R080 — 바뀐 것 (D-337 · 미니게임 1차 셋 · 0031)

| 항목 | 내용 |
|------|------|
| 미니게임 키 | `many`(많이 말하기) · `unique`(겹치면 무효) · `choice`(객관식 10연속) — `settings.minigameKeys` 기본에 포함 · MINIGAMES 맨 앞 |
| `minigame.submit` input — many | `{ text, elapsedMs? }`(글 40자) — 몇 번이고 보낸다(늘 임시 값 · 300번 상한). 빈 글 = 거름(`minigame.rejected`) |
| `minigame.feedback` — many (본인에게만) | `{ token, roundIndex, result: 'ok' \| 'dup' \| 'wrong', label?, text, id?, count }` — count = 지금까지 맞힌 수. 남에게는 아무것도 안 간다 · `submittedCount` 도 오르지 않는다 |
| `minigame.submit` · feedback — unique | `{ text, elapsedMs? }` → `{ result: 'ok' \| 'wrong', label, text }`(정답 목록 안인지만) · 다시 보내면 바뀐다(마지막 것) · 제출 수는 첫 입력부터 센다(countProvisional) |
| `minigame.submit` — choice | `{ choice: 0~3, elapsedMs }` — 한 번만 |
| 판 params | many `{ topic, nameKo, timeSec, total }` · unique `{ topic, nameKo }` · choice `{ text, category, options[4] }` (연습은 `dummy: true`) — 정답은 안 보낸다 |
| 판 reveal(정답 공개 때만) | many `{ nameKo, total, labels: {itemId: label}, missed: label[] }` · unique `{ nameKo }` · choice `{ answer, answerText, questionId }` |
| 판 결과 rows[].extra | many `{ found: itemId[], wrong: text[], count, tries, only: itemId[] }` · unique `{ text, itemId, label, dup, win, valid }` · choice `{ choice, correct }` |
| 제보 | 새 종류 없음 — `POST /api/reports` kind `question` · reasons `['answer']` · minigameKey `many` · at(연 시각) · 글 채움(화면) |
| DB (0031) | `topic_sets` · `topic_items` — 03 "주제 세트" 절 · 적재 `npm run topics:load [-- --apply]` |

## ★ R079 — 바뀐 것 (D-335 · 팀전 1차 · 0030)

| 항목 | 내용 |
|------|------|
| 설정 `teamMode` | `boolean`(기본 false) — `lobby.updateSettings` 는 보낸 필드만 바꾼다(★ 서버가 채워 주는 칸은 level · topics · minigame* · teamMode — **questionCount 는 늘 함께 보낸다**) · 켜기는 2명 이상(아니면 `BAD_REQUEST` "팀전은 2명 이상일 때 켤 수 있어요.") · false → true 순간 joinOrder 번갈아 자동 배정 + `room.playersUpdated` · 끄면 `room.playersUpdated`(team 모두 null) · 다시 하기 · 로비로 이어받음 |
| `lobby.setTeam` (C→S · 새) | `{ accountId, team: 'blue' \| 'red' }` — 방장은 누구나 · 본인은 자기만(남이면 `BAD_REQUEST` "다른 사람의 팀은 방장만 바꿀 수 있어요.") · LOBBY · COUNTDOWN 에서만(그 밖 `BAD_REQUEST` "팀은 로비에서만 바꿀 수 있어요.") · 팀전 꺼짐 `BAD_REQUEST` · 형식 틀림 `BAD_REQUEST` · 바뀌면 `room.playersUpdated` |
| `lobby.autoTeams` (C→S · 새) | `{}` — 방장(아니면 `NOT_HOST`) · 조건은 setTeam 과 같다 · joinOrder 번갈아(블루부터 · 결정적) → `room.playersUpdated` |
| 스냅샷 · 참가자 보기 | `players[].team: 'blue' \| 'red' \| null` — 팀전이 꺼져 있으면 늘 null(서버 메모리 값은 남는다). `room.state` · `room.playerJoined` · `room.playersUpdated` · `game.returnedToLobby` 모두 같은 꼴 |
| `game.start` 거부 | teamMode 인데 한 팀이 0명 → `BAD_REQUEST` "팀전은 두 팀에 한 명 이상 있어야 해요." · `game.again` 이 같은 이유로 못 시작하면 방 전체에 `error { code: BAD_REQUEST, message: "다시 하기를 시작하지 못했습니다. …", detail: 'settings' }` |
| `game.result` · 스냅샷 `result` | `teams: { blue: { score, members: accountId[] }, red: {…}, winner: 'blue' \| 'red' \| null, bonus: number } \| null` — 팀전 판만 · score = 결과 순간 방에 있는 팀원 점수 합 · bonus = 이긴 팀 한 사람당 P(completed 만 · 무승부 0) |
| 보너스 기록 | 서버가 `point_grants`(reason 'team_win' · ref 'game' · games.id) 에 이긴 팀 전원 한 행씩 · 접속자는 seen_at 채움 · 끊긴 사람은 `POST /api/me/grants/claim` 이 다음 로그인 때 돌려준다(reason 'team_win') |
| DB (0030) | `games.team_mode` · `game_players.team` · point_grants CHECK(reason + team_win · ref_type + game) · 부분 유일 인덱스 — 03 "팀전" 절 |

## ★★ R129 — 바뀐 것 (D-385)

- `solo.start { items?, royal? }`(화면 → 서버): `royal` = 화면이 본 "왕도는 있다" 값(숫자 P) · `true` = 값 확인 없이(봇) · 없음/그 밖 = 안 삼. 서버는 DB 의 지금 띠로 값 · 출발점을 다시 정한다 — 못 사는 띠(띠 없음 · 화이트 · BELT 꺼짐) · 값이 다름 · 잔액 모자람이면 판을 열지 않고 `error { code: INVALID_STATE, message }`(아이템 값이 모자랄 때와 같은 꼴).
- `solo.started { lives, firstAt, correct, royal? }` — `correct` = 시작 때의 맞힌 개수(왕도면 15 · 30 · 40 · 50 · 아니면 0) · `royal = { from, price }`(산 판만).
- `solo.question.correct` · `solo.result.correct` · `solo.state.correct` · `solo.end.correct` 는 건너뛴 문제를 **포함**한다. 문제 차례 `n` 은 그대로 1 부터(건너뛴 문제는 나가지 않은 문제).
- `solo.end.royal = { skipped, price } | 없음` · `solo.end.earned.solo` 는 실제로 푼 맞힘만(건너뛴 문제 0P). `solo.end.asked` = 실제로 낸 문제 수.

## ★★★ R128 — 바뀐 것 (D-383 · D-384)

- `question.started` · 스냅샷 `question` · `solo.question` 에 `video: { badge: true } | null` — **딱지만**(영상 번호 · 제목 · 주소는 보내지 않는다 — 제목이 정답을 흘릴 수 있다).
- `question.resolved` · 스냅샷 `resolution` 에 `video: { no, title, date, url, t } | null`(url = `https://youtu.be/<id>?t=<t>` · t = 문제가 시작되는 초(내림)) · `gain`(정답자가 받은 판 점수 — 보통 1 · 기출 2 · 정답자 없으면 0). `game.result.questions[]` 에도 `video`.
- `solo.result` 에 `video`(위와 같은 꼴 · 맞혀도 틀려도 넘겨도) · `points`(맞힘 1 · 기출 맞힘 2 · 아니면 0) · `pausedAt`(멈춘 판). `solo.end.wrongs[].video` · `solo.end.earned.video`(맞힌 문제 포인트 가운데 기출 덤).
- 혼자 하기 일시정지(해설 단계만): 화면 → 서버 `solo.pause { n, why: 'button' | 'away' | 'link' }` · `solo.resume {}` / 서버 → 화면 `solo.paused { n, pausedAt, why }` · `solo.resumed { firstAt, lives, correct }`(firstAt = 3초 뒤 새 문제) · `solo.state` 에 `pausedAt` · 멈춘 판이면 `question`(끝난 문제 카드) · `last`. 멈춘 판에서 `solo.next` = 이어 하기. 해설 중 `solo.away` · 소켓 끊김도 멈춤. 문제 중 `solo.pause` 는 무시.
- `GET /api/solo/me` 에 `paused`(멈춘 판 — 메모리 · DB) · `GET /api/me/points` 에 `video`(같이 하기 기출 덤 · 잔액에 들어감) · `soloVideo`(혼자 하기 `solo` 안의 덤 · 보여 주기만).

## ★ R126 — 바뀐 것 (D-380)

- `solo.next { n, skip? }`(화면 → 서버 · 혼자 하기): `skip` 없음 = 해설 중 모바일 탭 → 점 카운트로(R123 그대로 · `solo.count`) · **`skip: true` = 버튼 · PC Enter → 남은 해설 + 점 카운트를 건너뛰고 곧바로 다음 문제**(`solo.question`). 조건은 같다 — 그 문제가 끝났고 · 번호가 맞고 · 다음 문제가 아직 안 나갔을 때만(두 번 보내도 한 문제만). 판이 끝난 문제는 서버가 이미 `solo.end` 를 보냈으니 화면이 곧바로 끝 화면으로 간다.
- ★★ R127 — `solo.end` 에 `earned: { solo, belt }`(이 판에서 받은 포인트: 맞힌 문제 1P씩 + 띠 차액) · `/api/me/points` 에 `solo`(혼자 하기 맞힘 갈래 — `grants` 는 그것을 뺀 지급) · 잔액 식은 같다(D-381).

## ★ R175 — 새벽 업데이트 공지

- `site.update { at: number | null, postponed?: true }`(서버 → 화면): 붙을 때마다 한 번(없으면 `at: null`) + 바뀌는 순간 모두에게. `postponed` = 공지하던 것을 취소("업데이트가 미뤄졌어요" 한 번). 띠 · 10분/1분 전 알림은 화면이 `at` 으로 만든다(`shared updateBand · updateToast`).
- `POST /internal/admin/update-plan { at, postponed? }`(루프백 + 비밀값 · 아니면 404): 예약 장치가 1분마다 같은 값을 보낸다. 메모리에만 둔다.

## ★★★ R178 — 봇 자리(도담)

- `room.botAdd {}` · `room.botRemove {}`(화면 → 서버 · 방장): 거절은 `error`(NOT_HOST · ROOM_FULL · INVALID_STATE + 사람 말). 조건 = 방장 · 지인 · 손님 아님 · 설정이 열림 · 캐치마인드 방 · 로비 · 자리 있음 · 방마다 하나(`server/src/rooms/bot.ts` botAddBlock).
- `room.bot { seat: { name, colorIndex, joinOrder } | null, canAdd } | null`(서버 → 사람마다): 자리가 바뀔 때 · 방장이 바뀔 때 · 설정이 바뀔 때. `canAdd` = 이 사람이 부르고 뺄 수 있는 방장. 보일 것이 없으면 null.
- `room.state` 의 `bot` = 같은 값. **보일 것이 없으면 칸 자체가 없다**(꺼진 서버는 전과 같은 모양).
- 도담은 `players` · `activeCount` 에 없다. 정원과 견줄 때만 자리 하나로 센다. 목록 줄 `players` = 찬 자리 수 + `ai: 1`(도담이 있을 때만).
- `POST /internal/admin/bot-settings`(루프백 + 비밀값): 설정을 DB 에서 다시 읽는다(값은 싣지 않음).

## ★★★ R179 — 도담이 끼는 캐치마인드

- 그림 보기 · 채팅에서 도담을 가리키는 값 = `'bot'`(shared BOT_ID). `players` · `participants` · `voters` · `solved` 에는 없다.
- `draw.state` 의 `draw` 에 도담이 있는 판만 `botNoticed` · `botSolved` · `folds`(접은 차례 수 — 바뀌면 문제 번호가 같아도 새 차례).
- `game.result` 의 `solo { mine, bot, done, pick }`(혼자 하기만 · pick = 'wait' 이면 뒤에 옴) → `game.botPick { gameId, pick | null }`.
- 부르기는 머리(`server/src/bot/brain.ts` setBotBrain)가 있을 때만 된다 — 없으면 설정이 열려 있어도 `canAdd: false`.
- ★★★ R180 — `room.bot` 에 방장(canAdd)에게만 `price { price, priceUnit, orderPrice }` · `order { text, on } | null`(null = 관리 설정이 주문 칸을 끔 · 글은 쓴 사람에게만).
- `room.botOrder { text, on }`(방장 · 로비 · 도담이 앉아 있을 때 · 200자로 자름). `room.botAdd` 의 거절에 "현재 개발중인 모드입니다"(INVALID_STATE).
- `game.botPoints { gameId, points: { charged, refunded } }`(값을 낸 사람에게만) · 다시 붙으면 `result.botPoints`(역시 그 사람에게만). `points.changed { balance }` = 시작할 때 뺀 뒤.
- `draw.state` 의 `botHold` = 도담이 아직 첫 획 전(시계를 멈춰 보인다 — 첫 획에 새 `phaseEndsAt` 이 온다).
- 검사 서버만: `draw.testBot { delayMs, silent, fail, deaf, junk, quiet, say, only }` · `draw.testBotSeen`(가짜 머리가 받은 것).

## ★★★ R183 — 도담이 앉는 라이어 게임

- `liar.state` 에 `attempt`(시도 번호 — 바뀌면 문제 번호가 같아도 새 판) · `redo`(앞 시도가 무효). 도담은 `participants` · `order` · `says` · `accused` · `liar` · `scores` 에 `'bot'`.
- ★ `appealEligible` 은 이의제기 투표에서만 값이 있고 그 밖에는 0(접속자에서 라이어를 뺀 수라 공개 전 정체가 샜다).
- `room.bot` 의 `seat.score` = 도담의 누적 점수(라이어 게임 중 · 결과까지). 방식을 바꾸면 `room.bot` 이 새 값으로 다시 온다.
- 머리의 약속 = `server/src/liar/botLook.ts`(LiarLook) · 끼우는 곳 = `setBotBrain(머리, 'liar')`. 검사 서버의 `draw.testBot` 에 `stop` · `liar { say, vote, defense, kill, guess, appeal, appealVote, talk, done }`.
- ★ R184 `game.result` · 다시 붙을 때의 결과: `bot?: { name, colorIndex, score }` — 라이어 판에 도담이 앉았던 때만(도중에 멎었어도). `ranking` 에는 없다.
- ★ R184 검사 서버만: `liar.testRounds { rounds: [{ itemId, foolWord, liar, order }] }`(방장) — 이 방의 다음 문제들을 그대로 낸다.

## ★★★ R181 — 솔로 그림왕 (`server/src/drawsolo/index.ts`)

- 화면 → 서버: `drawsolo.start` · `.sync` · `.stroke { id, color, width, pts, round, rr }` · `.fill` · `.undo` · `.redo` · `.clear` · `.item { n, kind: 'change' | 'time' }` · `.submit { n, auto }` · `.next { n }` · `.resume` · `.quit` · `.close` · `.report { n, text, device }`. n · round = 몇 번째 그림(지난 그림의 것은 버림) · rr = 제시어를 바꾼 횟수.
- ★ R182 — 요청마다 `run`(판 번호) · `n` · `rr` 이 붙고 하나라도 다르면 버린다: `.stroke` · `.fill` · `.undo` · `.redo` · `.clear` · `.item { …, kind, left }`(left = 화면에 보이던 남은 횟수 — 같은 구매가 다시 오면 다르다) · `.submit { …, auto }` · `.next { run, n }` · `.report { run, n, … }` · `.resume { run }`. run 이 없으면(배포 전에 열어 둔 화면) 새로고침을 권하는 `error`.
- 서버 → 화면: `drawsolo.state`(판의 모습 전부 — shared `DrawSoloView` · phase draw · judge · result · held · end) · `drawsolo.none` · `drawsolo.itemDone { ok }` · `drawsolo.reported { n, error }` · `points.changed`. 그림판은 같이 하기와 같은 `draw.fill` · `draw.undo` · `draw.redo` · `draw.ops` · `draw.clear` · `draw.hist`(round = n).
- 붙으면(새 탭 · 다시 붙음 · 서버 다시 켬) 도는 판의 `drawsolo.state` 가 저절로 온다. 거절은 `error`(INVALID_STATE — 닫힘 · 한도면 "현재 개발중인 모드입니다").
- HTTP `GET /api/drawsolo/me` → open · best · runs · words · running · rules. `/healthz` 의 `solo` 와 안쪽 API `live.soloActive` 에 이 판도 든다. 안쪽 API `POST drawsolo-settings`.
