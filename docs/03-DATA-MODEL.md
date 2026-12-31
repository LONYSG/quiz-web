# 데이터 모델

스키마 정본은 `migrations/0001_init.sql` 이다. **SQL 파일의 주석이 이 문서와 같은 내용을 담고 있다.**
이 문서는 테이블 간 관계와 "왜 이렇게 설계했는가" 를 설명한다.

---

## 1. 소유 관계 (단방향)

```
  게임 서버  ──읽고 쓴다──▶  accounts  sessions  rooms  games  game_players
                             game_questions  question_experiences  answer_events

  게임 서버  ──읽기만────▶  questions  question_answers  categories
                                  ▲
  파이프라인 ──쓴다────────────────┘
  (Track D)  ──쓴다──▶  sources  question_raw  review_queue
```

**게임 서버와 파이프라인은 코드가 분리되어 있고 유일한 접점은 이 스키마다.**
파이프라인이 게임 서버를 호출하거나 그 반대의 일은 없다.

---

## 2. 테이블 목록

### 문제 도메인

| 테이블 | 역할 |
|--------|------|
| `sources` | 출처와 라이선스. 문제별 라이선스 추적의 근거 |
| `categories` | 카테고리. 문자열이 아니라 테이블인 이유는 아래 참조. ★ R034 `game_topic` 칸 (게임 출제용 분야 묶음) |
| `game_topics` | ★ R034 — 게임 출제용 분야 묶음 7개 (아래 "분야 묶음" 절) |
| `question_raw` | 소스 원본 보관. 가공 규칙이 바뀌면 여기서 다시 돌린다 |
| `questions` | 문제 본체 |
| `question_answers` | 복수 정답 표기. 판정은 오직 이 테이블로 한다 |
| `review_queue` | 검수 상태 (파이프라인 전용) |

### 게임 도메인

| 테이블 | 역할 |
|--------|------|
| `accounts` | 계정. ★ R034 `prefs` (jsonb — 화면·소리 설정) · ★★ R137(0046) `stat_exclude`('bot' 봇 · 검사 계정 / 'exception' 예외 사람 / NULL 보통) · `stat_exclude_note` · `stat_exclude_at` — **통계에서 빼는 사람 = stat_exclude 에 값이 있는 사람**(shared/src/statExclude.ts · 실 서버는 아이디 모양을 보지 않는다) |
| `sessions` | 세션 (토큰 해시만 저장) |
| `rooms` | 방 레코드 (참가자 목록은 메모리에만) |
| `games` | 게임 단위 기록 |
| `game_players` | 게임 참가와 최종 점수·순위 |
| `game_questions` | 게임에서 출제된 문제와 그 결말 |
| `question_experiences` | **계정 × 문제. 영구 보존 자산** |
| `answer_events` | 정답 문자열과 일치한 메시지. 통계 원천 |

---

## 3. 주요 설계 판단

### `question_answers` 를 배열 컬럼이 아니라 별도 테이블로

1. `UNIQUE (question_id, answer_norm)` 로 **"정규화하면 같아지는 중복 변형"을 DB가 막아준다.**
   `New York` 과 `newyork` 을 둘 다 넣으려 하면 삽입이 거부된다
2. 표기 변형 추가·삭제가 이 프로젝트에서 자주 일어나는 작업이라 행 단위 관리가 낫다
3. `note` 로 검수 맥락을 남길 수 있다

조인이 하나 늘지만 문제 로딩은 게임 시작 시 한 번뿐이고 판정은 메모리에서 하므로 성능 영향이 없다.

### `display_answer` 와 `question_answers` 의 관계

- `display_answer` 는 **화면 표시 전용**이다. 판정에 쓰지 않는다
- 판정은 오직 `question_answers.answer_norm` 집합과의 비교로만 한다
- `display_answer` 에 해당하는 행이 `question_answers` 에 반드시 있어야 한다 (`is_primary=true`)

**분리하는 이유**: 대표 표기는 "보기 좋은 형태"(`빈센트 반 고흐`)여야 하고,
판정 집합은 "실제로 칠 법한 모든 형태"(`반 고흐` / `고흐` / `반고흐` / `van gogh`)여야 해서
목적이 다르다. 하나로 합치면 둘 중 하나가 반드시 나빠진다.

### `answer_norm` 은 미리 계산해 저장한다

`shared/normalizeAnswer()` 의 결과를 저장한다.
**★ 서버의 정답 판정과 파이프라인의 저장이 반드시 같은 함수를 써야 한다.**
다르면 DB에 저장된 정규화 값과 런타임 판정이 어긋나 정답이 조용히 오답 처리된다.

`NORMALIZE_VERSION` 이 바뀌면 이 컬럼 전체를 재계산해야 한다.

### `status` 와 `is_active` 를 분리

- `status` — 승인 여부 (`pending_review` / `approved` / `rejected`)
- `is_active` — 현재 서비스 노출 여부

승인된 문제라도 품질 문제가 발견되면 빼야 하는데, `status` 를 `rejected` 로 되돌리면
검수 이력이 오염된다. **"승인 여부"와 "현재 노출 여부"는 다른 축이다.**

### `categories` 를 테이블로

guide 40절이 카테고리별 성적 통계를 요구하고 52절이 카테고리 선택·제외를 확장 후보로 든다.
문자열로 박아두면 이름을 바꿀 때 과거 통계가 깨진다.
**소급 입력이 매우 비싸므로 처음부터 넣었다.**

### `game_players.final_score` 를 게임 진행 중에 UPDATE하지 않는다

점수는 `answer_events` 로부터 완전히 계산할 수 있다. 문제마다 UPDATE하면
같은 정보를 두 번 쓰는 것이 된다. 게임 종료 시 한 번 확정 값을 넣는다(의도적 비정규화).

부수 효과로 **프로세스가 죽어도 `answer_events` 로 점수를 재구성할 수 있다.**

### `question_experiences` 는 `ON CONFLICT DO NOTHING` 으로 삽입

경험자도 그 문제를 다시 보게 되므로(판정에서만 제외된다) 덮어쓰면
**"처음 경험한 시점"이 손실된다.**

### `answer_events` 는 "정답 문자열과 일치한 메시지" 만 저장

일반 오답 채팅은 저장하지 않는다. guide 54절의 "미친 듯이 입력하는" 특성상 양이 매우 많고,
채팅 로그는 DB에 저장하지 않기로 확정했다. ★ **R178 에서 바뀜** — 개선용 통계를 위해 모든 방의 글을 90일 남긴다(맨 끝 "채팅 기록" 절).

`matched` / `was_eligible` / `accepted` / `reject_reason` 을 함께 남겨
**"왜 정답이 안 됐는지"** 까지 추적할 수 있게 한다. guide 18절의 순서 추적과
동시 정답 사후 검증에 쓴다.

---

## 4. DB가 강제하는 게임 규칙

애플리케이션 버그를 DB가 막아 준다.

| 제약 | 강제하는 규칙 |
|------|--------------|
| `accounts.nickname UNIQUE` | 닉네임 전역 유일 + 대소문자 구분 (PostgreSQL `text` 는 기본이 대소문자 구분) |
| `accounts.login_id UNIQUE` | 아이디 유일 (소문자 정규화 저장) |
| `rooms` 부분 UNIQUE `(created_by) WHERE closed_at IS NULL` | 1인당 동시 보유 방 1개 |
| `game_questions UNIQUE (game_id, question_id)` | 한 게임 안에서 같은 문제 중복 출제 금지 |
| `question_experiences PK (account_id, question_id)` | 경험 중복 기록 방지 |
| `question_answers UNIQUE (question_id, answer_norm)` | 정규화 중복 변형 차단 |
| `questions` 부분 UNIQUE `(source_id, source_ref)` | 같은 소스의 같은 문제 중복 적재 방지 |

> `rooms` 의 부분 UNIQUE는 **부팅 시 정리 절차와 세트로만 안전하다.**
> [02-ARCHITECTURE.md](02-ARCHITECTURE.md) 2장 참조.

---

## 5. guide 40절 통계 역검증

향후 통계 후보 9종이 이 스키마로 전부 계산 가능한지 확인했다.

| # | 지표 | 계산 방법 | 가능 |
|---|------|----------|------|
| 1 | 플레이한 문제 수 | `game_questions` ⋈ `game_players`, `gq.started_at >= gp.joined_at` (중간 참가 반영) | O |
| 2 | 정답 수 | `game_questions.winner_account_id` 카운트 | O |
| 3 | 정답률 | 2 / 1 | O |
| 4 | 문제별 정답 여부 | `game_questions` | O |
| 5 | 문제별 응답 시간 | `answer_events.response_ms` | **부분** |
| 6 | 카테고리별 성적 | `game_questions` ⋈ `questions.category_id` ⋈ `categories` | O |
| 7 | 게임별 점수 | `game_players.final_score` 또는 `answer_events` 집계 | O |
| 8 | 게임 참가 기록 | `game_players` ⋈ `games` | O |
| 9 | 문제 경험 기록 | `question_experiences` | O |

**5번의 제약**: 정답 문자열을 친 사람의 응답 시간만 남는다. 오답을 친 사람의 반응 시간은 남지 않는다.
guide 40절의 예시가 "평균 정답 시간 3.1초" 이므로 요구는 충족한다.
더 넓은 범위가 필요해지면 "문제별 첫 메시지 시각" 테이블을 추가하면 된다(컬럼 변경 없이 가능).

**교차 검증 항목**: `game_questions.winner_account_id` 로 센 정답 수와
`answer_events.accepted = true` 로 센 정답 수가 **일치해야 한다.**
불일치는 판정 로직 버그의 신호다. [10-TESTING.md](10-TESTING.md) 에 테스트로 등록한다.

---

## 6. 쓰기 빈도

30문제 게임 한 판 기준.

| 테이블 | 쓰기 시점 | 횟수 |
|--------|----------|------|
| `accounts` | 가입 / 변경 | 0 |
| `sessions` | 로그인 / 15일마다 | 0 |
| `rooms` | 방 생성 / 삭제 | 0~2 |
| `games` | 시작 / 종료 | 2 |
| `game_players` | 참가 / 종료 확정 | 20 |
| `game_questions` | 문제 시작 / 해결 | 60 |
| `question_experiences` | 정답 공개 시 배치 INSERT | 30회 (최대 300행) |
| `answer_events` | 정답 문자열 일치 시 | 30~90 |
| **합계** | | **약 150~200회** (약 18분에 걸쳐) |

초당 0.2회 수준이다. 중요한 것은 횟수가 아니라 **"DB를 깨워 두는 시간"** 이다.
[02-ARCHITECTURE.md](02-ARCHITECTURE.md) 3장의 DB 접근 규칙 참조.

---

## 7. 문제 선정 쿼리 지침

경험 기반 문제 선정은 "참가자 전원이 미경험인 문제" 를 찾아야 한다.

**게임 시작 시 참가자별 경험 문제 ID 집합을 한 번에 조회해 메모리로 올리고,
선정은 메모리에서 수행한다.**

```sql
SELECT account_id, question_id FROM question_experiences
 WHERE account_id = ANY($1)
```

이러면 매 문제마다 DB를 다시 조회하지 않고, "판정 데이터를 메모리에 미리 로드한다"는
동시성 설계 원칙과도 일관된다. 중간 참가자가 생기면 그 사람의 집합만 추가 조회한다.

---

## 8. 마이그레이션

```bash
npm run db:migrate          # 적용되지 않은 것을 순서대로 적용
npm run db:migrate -- --dry # 적용 대상만 출력
npm run db:reset            # ★ 전부 삭제 후 재적용 (개발용)
```

- 파일명 순서가 곧 적용 순서다 (`0001_`, `0002_`, ...)
- **마이그레이션 하나가 한 트랜잭션이다.** 중간에 실패하면 전부 롤백된다
- 적용 이력은 `schema_migrations` 테이블에 남는다
- **한 번 커밋된 마이그레이션 파일은 수정하지 않는다.** 새 파일을 추가한다

## 9. 백업

```bash
npm run db:backup                 # backups/quizweb-YYYYMMDD-HHmmss.dump
npm run db:restore -- <파일>
```

DB가 로컬에만 있으므로 **이것이 유일한 안전장치다.**
특히 `question_experiences` 는 한 번 잃으면 복구할 방법이 없다.
`pg_dump` 는 컨테이너 안에서 실행한다(호스트의 클라이언트 버전이 낮을 수 있다).


---

## ★★★ 영상 · 유튜브 기출 · 멈춘 혼자 하기 판 (R128 / 0044 — D-383 · D-384)

| 표 · 열 | 꼴 | 누가 쓰나 |
|---|---|---|
| `videos` | id int PK(= 장부 no · 영상 고유 번호 · serial 아님) · series text('daily' · 'collection' … · 소문자 꼴 CHECK) · series_no int · video_date date · title text(1~200) · file_name · youtube_url · youtube_id(꼴 CHECK) · publish_at · uploaded_at · length_sec · state('draft' · 'done' · 'uploaded') · created_at · updated_at · 유일 (series, series_no) | scripts/video-sync.mjs 만(장부가 정본 · 사람이 손으로 고치지 않는다) |
| `video_questions` | PK (video_id, position) · video_id FK CASCADE · question_id FK questions **SET NULL**(문제가 지워져도 줄은 남음) · answer_text(그때 영상 표기) · t_question numeric(7,1) NOT NULL · t_hint · t_answer · t_explain(자리만) · shown_grade 1~5 · topic · 색인 question_id | 같음 |
| `answer_events.video_id` · `solo_answers.video_id` | int null · 외래 키 없음 | 서버(맞힌 그때 대표 기출 영상) — 포인트 덤의 근거 |
| `solo_runs.paused_at` · `pause_state` | timestamptz · jsonb | 서버(해설 때 멈춘 판 · 이어 하면 비움 · 판 끝 기록이 비움) · 부팅 정리는 paused_at 이 있는 열린 판을 닫지 않는다 |

- 포인트 식(POINTS_SQL) = answer_events.accepted 수 + **기출 맞힘 수(video_id)** + 미니게임 보상 + point_grants(혼자 하기 'solo' 한 줄에 기출 덤 포함) − point_spends.
- 되돌리기: 0044 머리.

## ★ questions 의 일반 힌트 칸 (R028 / 0008)

| 열 | 형식 | 규칙 |
|----|------|------|
| `general_hint` | `text` NULL | ★ 남은 30초(R034)에 **그대로** 화면에 보일 한 문장. **NULL = 힌트 없음.** 공백뿐인 값 금지(CHECK). **최대 120자**(CHECK) |
| `general_hint_version` | `text` NULL | 만든 기준 (예: `hint-v1`). ★ `general_hint` 가 있으면 **필수**(CHECK) |

- ★ 채우는 쪽은 **GEN 의 적재 스크립트**다. 게임 서버는 읽기만 한다.
- ★ 120자 상한의 근거: 넓은 화면에서 타이머 옆 자리에 들어가야 "스크롤 없이 한 화면" 게이트(1.00배)가 지켜진다.
  ★ ui-check 가 **120자짜리 테스트 힌트**로 그 경우를 잰다.
- ★ 서버는 이 열이 없어도(0008 미적용) 동작한다 — NULL 로 읽고 경고 한 줄을 남긴다.
- ★ 봇·ui-check 는 테스트할 때 비어 있는 행에만 잠깐 넣고(`bot-test` / `ui-check` 버전 표시) 끝나면 그 표시가 있는 행만 되돌린다.

---

## ★ 분야 묶음 (R034 / 0009)

| 대상 | 형식 | 규칙 |
|------|------|------|
| `game_topics(key, name_ko, sort_order)` | 표 | 7묶음 — `korea` 한국 / `history` 역사·사회 / `science` 과학·기술 / `arts` 문화·예술 / `sports` 스포츠 / `life` 생활 / `media` 미디어·콘텐츠. ★ 키는 `shared/src/settings.ts` 의 `GAME_TOPICS` 와 같아야 한다 (smoke 가 대조) |
| `categories.game_topic` | `text` NULL → `game_topics.key` | ★ **설정은 이 한 칸.** 대분류(level 1)에 기본 묶음, 중분류(level 2)에 예외, 소분류(level 3)는 비워 둔다. 옛 평면 카테고리(level 0)는 자기 값 |
| 뷰 `category_game_topics(category_id, game_topic)` | 뷰 | 자기 → 부모 → 조부모 중 처음 값이 있는 것. 출제 가능 수와 출제 풀이 이 뷰로 거른다 (`server/src/db/questions.ts` `topicWhere`) |

- ★ 통계용 트리(대·중·소분류)는 그대로다. 묶음은 게임 출제용이다.
- ★ 새 소분류는 중분류를, 새 중분류는 대분류 기본값을 따르므로 **손대지 않아도 출제된다.**
- ★ 묶음이 없는(NULL) 활성 문제는 출제되지 않는다 — smoke 가 0건인지 매번 확인한다.
- 바꾸는 법: [DB-ADMIN.md](DB-ADMIN.md) "분야 묶음 바꾸기". 서버 재시작 없이 다음 로비 갱신·게임 시작부터 반영된다.

## ★ 계정별 화면·소리 설정 (R034 / 0010)

| 열 | 형식 | 규칙 |
|----|------|------|
| `accounts.prefs` | `jsonb` NULL | `{ theme, bgmOn, bgmTrack, bgmVolume, sfxOn, sfxVolume }`. NULL = 저장한 적 없음. 형식은 서버(`sanitizePrefs`)가 거른다 |

## ★ 프로필 사진 (R039 / 0012)

| 열 | 형식 | 규칙 |
|----|------|------|
| `account_avatars.account_id` | bigint PK → accounts ON DELETE CASCADE | 계정당 1장 |
| `image` · `mime` | bytea · `image/webp`·`jpeg`·`png` | 브라우저가 256×256 으로 잘라 올린다. 서버가 앞머리 바이트로 형식을 다시 본다 |
| `bytes` | integer ≤ 204800 | 200KB 상한 (DB CHECK + 서버) |
| `updated_at` | timestamptz | 화면 주소의 `?v=`(밀리초) — 바꿀 때마다 주소가 달라져 캐시가 안전하다 |

- 세션 조회가 LEFT JOIN 으로 `avatar_v` 를 함께 읽어 방 플레이어(`avatarV`)로 전한다.
- ★ DB 에 둔 이유 (D-184): 백업 한 번에 사진까지 들어가 새 PC 로 옮기기 쉽다.

## ★ 이모티콘 (R039 / 0013)

| 열 | 형식 | 규칙 |
|----|------|------|
| `emojis.id` | serial | ★★ **화면·소켓·설정 저장은 전부 이 번호로** |
| `kind` | `standard` / `custom` | 표준(그림 = Twemoji 파일 `/emoji/<code>.svg`) / 직접 등록(그림 = DB) |
| `code` · `char` | text UNIQUE · text | 표준만. Twemoji 파일 이름(소문자 16진, ZWJ 없으면 fe0f 뺌) · 원래 글자 |
| `name_ko` · `tags` · `category` · `sort_order` | | 검색(이름·검색어) · 분류 탭 · 순서. 분류: custom · smileys · people · animals · food · activities · travel · objects · symbols · flags |
| `image` · `mime` | bytea ≤ 1MB · png/gif/webp/apng/svg+xml | 직접 등록만(움직이는 형식 허용). CHECK: custom 은 image·mime 필수, standard 는 code 필수 |
| `active` | boolean | 끄면 목록에서 빠진다(지우지 않는다 — 옛 채팅·10칸이 번호를 쓴다) |

- 표준 1,855행은 `scripts/gen-emoji-migration.mjs` 가 emojibase(한국어) + @twemoji/svg 로 만든다 — SVG 가 없는 51개, 피부색 변형·구성 요소 제외.
- 서버는 목록을 메모리에 두고 30초가 지난 다음 요청 때 다시 읽는다. 개인 10칸은 `accounts.prefs.emojiSlots`(번호 10개).
- 직접 등록 SQL: [DB-ADMIN.md](DB-ADMIN.md) "이모티콘 직접 등록".


## ★ 비밀번호 초기화 · 친구 · 알림 (R043 / 0014)

| 표 · 열 | 형식 | 규칙 |
|---------|------|------|
| `accounts.must_change_password` | boolean, 기본 false | 관리자 초기화(`reset-password -- <아이디>`)만 true 로 둔다. true 면 새 비밀번호를 정하기 전까지 소켓 동작 · 방 입장 불가. 새 비밀번호를 정하면 false (D-207) |
| `friendships` | (requester_id, addressee_id) PK · status `pending`/`accepted` · created_at · accepted_at | 두 사람 사이 한 줄 — `LEAST/GREATEST` 유일 인덱스로 방향이 달라도 하나뿐. CHECK 자기 자신 금지. 거절·취소·삭제 = 줄 삭제. 계정이 지워지면 함께 지워진다(CASCADE) |
| `notifications` | id bigserial · account_id(받는 사람) · kind `friend_request`/`friend_accepted`/`room_invite` · from_account_id · room_id(text, 초대만) · created_at · read_at | 친구 신청 알림의 정본은 friendships 줄(수락·거절하면 신청 알림을 지운다). 같은 사람의 옛 초대는 새 초대로 바뀐다. 사라진 방의 초대는 목록을 보낼 때 지운다. 최근 50개만 보낸다 |

- 방 코드(6자리)는 DB 에 두지 않는다 — 방과 함께 메모리에만 있다 (D-205).
- 마이그레이션 전 백업: `backups/quizweb-20261010-160233.dump`.

## ★ 포인트 · 특별 이모티콘 테마 (R048 / 0016 — D-229 · D-230)

| 표 · 열 | 형식 | 규칙 |
|---------|------|------|
| **포인트 (번 것)** | — | 별도 열 없음. `answer_events` 에서 `accepted = true` 인 수(계정별 · 2026-09-10 처음부터 전부 — 옛 기록도 그대로 인정). 봇 계정도 센다(상관없다 — 찬종) |
| `point_spends` | id bigserial · account_id · amount(>0) · reason('gacha' 등) · ref(이모티콘 id 등) · created_at | 쓴 포인트. **잔액 = 번 것 − 합** — 잔액 열을 두지 않는다(두 표에서 언제든 재구성). ★ R049 — 뽑기(`POST /api/shop/draw`)가 **한 트랜잭션**(계정 행 `FOR UPDATE` → 잔액 재계산 → 부족이면 409) 안에서 `reason='gacha'` · `ref='theme:<key>/emoji:<id>'` 로 넣는다. 되돌리기 · 보기 SQL 은 DB-ADMIN |
| `emoji_themes` | id · key(UNIQUE — `assets/emoji/<key>/` 폴더 이름) · name_ko · price(뽑기 한 번 포인트) · sort_order · active | 테마. 지금 `chiikawa` "치이카와" 20포인트 |
| `emojis.theme_id` · `emojis.source_name` | FK(nullable) · text | 특별 이모티콘 = `kind='custom'` · `category='special'` · theme_id 있음. 그림은 0013 처럼 DB 에(≤256px · ≤1MB 로 줄여 넣음). source_name = 가져온 파일명(테마 안 유일 — 다시 가져올 때 건너뜀) |
| `account_emojis` | (account_id, emoji_id) PK · obtained_at | 누가 어떤 특별 이모티콘을 가졌나. ★ R049 개정 — theme_id 가 있는 이모티콘의 **메타는 전원**이 받고(남이 보낸 것을 그리려고 · `GET /api/emoji` 의 `ownedSpecial` 로 내 것 구분) **가진 사람만** 보낼 수 있다(emoji.send). 뽑기는 `account_emojis` 에 (account_id, emoji_id) 한 줄 — PK 가 중복을 막는다 |

- 원본 그림: `assets/emoji/<key>/` (git 에는 폴더·README 만 — `.gitignore` `assets/emoji/*/` · 정본은 DB). 가져오기 `node scripts/emoji-import.mjs --theme <key> --name <이름> --price <포인트>`.
- 마이그레이션 전 백업: `backups/quizweb-20261014-110042.dump` · 적재 전 `backups/quizweb-20261014-110443.dump`.

## ★★★ 미니게임 기록 · 보상 · 기기 종류 (R050 / 0017 — D-232 · D-234)

| 표 · 열 | 형식 | 규칙 |
|---------|------|------|
| `minigame_runs` | id · game_id(null = 로비 연습) · room_id · minigame_key · practice · after_question_index · seed · started_at · ended_at · end_reason(completed · force_ended · abandoned · server_restart) | 미니게임 한 판. 서버가 재시작되면 끝나지 않은 판을 server_restart 로 닫는다(부팅 정리) |
| `minigame_players` | (run_id, account_id) PK · device('pc' · 'mobile') · color_index · final_rank · total_points · reward | 그 판의 참가자(시작 때 방에 있던 사람) |
| `minigame_rounds` | (run_id, round_index) PK · item_key · params jsonb · seed · started_at | 판 안의 라운드(공개 설정) |
| `minigame_results` | (run_id, round_index, account_id) PK · submitted · input jsonb · value · error · elapsed_ms · rank · points | 참가자별 라운드 결과 — **행 수 = 라운드 × 참가자**(미제출도 행이 있다) |
| `minigame_rewards` | id · run_id · account_id · amount(>0) · rank · created_at · **UNIQUE(run_id, account_id)** | ★★ 보상 — 같은 판 결과가 두 번 지급되지 않는다(재접속 · 서버 재시작 · 중복 이벤트). 연습 판은 넣지 않는다 |
| `minigame_item_experiences` | (account_id, minigame_key, item_key) PK · run_id · created_at | 퀴즈류 미니게임(R052)의 경험 — item_key = 문항 id(price-0001 …). 정답 공개 순간 접속 중 참가자에게 · 연습 판은 넣지 않는다 |
| `game_players.device` | text | 게임 시작 때 참가자의 기기 종류(🖥/📱 — 클라이언트가 알린 값 · 판정에 쓰지 않는다) |
| ★ 포인트 (개정) | — | **번 것 = answer_events.accepted 수 + minigame_rewards 합** · 잔액 = 번 것 − point_spends 합. 식은 server/src/db/points.ts `POINTS_SQL` 한 곳(샵 잔액 · 뽑기 트랜잭션 · /api/me/points). ★ `game_players.final_score` 는 이제 맞힌 수 + 보상이다(R050 전에는 맞힌 수) |

## ★★★ 퀴즈류 미니게임 항목 · 그림 · 품목 (R052 / 0018 — D-239)

| 표 · 열 | 형식 | 규칙 |
|---------|------|------|
| `minigame_items` | item_id PK(`<game>-NNNN`) · game · status('loaded') · payload jsonb(파일 항목 그대로 — verify 칸 뺌) · image_ids text[] · attribution · as_of date · tags text[] · source_file · loaded_at · active | **적재본** — 정본은 파일(data/minigame/ · docs/18). scripts/minigame-load.mjs 가 status verified 만 넣는다(같은 id 는 갱신). 파일에서 빠지거나 verified 가 아니게 되면 active=false(지우지 않는다 — 경험 기록이 남아 있다) |
| `minigame_images` | image_id PK(파일 이름 — price-0001 · which-0001-a · bigmac …) · mime · width · height · bytes · data **bytea** · license · attribution · source_url · loaded_at | ★ 그림의 정본(백업 포함). '어느 쪽?' 은 a · b 두 장이라 항목 표와 나눴다. 서빙 GET /api/minigame/image/:imageId(로그인 · private 캐시 하루) |
| `minigame_products` | product_id PK(bigmac · iphone · netflix) · payload jsonb(나라 행 rows · 환율 기준일 · 출처) · image_id · as_of · fx_as_of · loaded_at | 빅맥 계열 품목 |
| `minigame_rounds.item_id` | text | 퀴즈류 라운드의 문항 id(피지컬은 NULL) |

- 출제: 게임 시작 때 `minigame_items`(active) · `minigame_products` 를 메모리로(60초 캐시) · 참가자 경험을 함께 읽는다(퀴즈 풀과 같은 꼴 — D-054). 얼마게요는 `priceAsOf` 1년 지난 항목을 내지 않는다.

## ★★ 업적 (R054 / 0019 — D-243)

| 표 · 열 | 형식 | 규칙 |
|---------|------|------|
| `achievements` | (account_id, key) PK · earned_at · value · game_id · run_id · backfilled | 표시만(포인트 없음). 판정은 기존 표(server/src/db/achievementsSql.ts) — 이 표는 "언제 얻었나". 소급 scripts/achievements-backfill.mjs(멱등) |
- 전적(GET /api/me/stats)은 새 표 없이 기존 표에서 읽는다(D-242).

## ★★★ 문제 평가(설문) (R056 / 0020 — D-246)

| 표 · 열 | 형식 | 규칙 |
|---------|------|------|
| `question_feedback` | id bigserial · question_id FK · account_id FK(계정 지우면 같이) · game_id FK(null 허용 · 판 지우면 null) · vote smallint (-1 · 1) · reasons text[] · comment text(≤200) · created_at · updated_at · **UNIQUE (question_id, account_id)** · 인덱스 question_id | 한 사람 한 문제 한 평가 — 나중 것이 이긴다(game_id 는 최근 판) · 취소 = 행 삭제 · 사유 코드는 shared/src/feedback.ts · 서버가 **그 판(game_players)에 있었고 그 문제가 그 판(game_questions)에 나왔는지** 본다 · 지우지 않는다(17 3절) |
- 보고: `npm run feedback:report [--since YYYY-MM-DD] [--no-bots]`(읽기만 · tmp/feedback-report.md). 문항 반영은 GEN 몫.
- ★ 정답 공개 이벤트(question.resolved · 재접속 스냅숏 resolution)에 questionId 가 실린다(R056 — 공개 뒤라 알려도 된다).

## ★★★ 미니게임만 판 (R057 / 0021 — D-249)

| 표 · 열 | 형식 | 규칙 |
|---------|------|------|
| `games.mode` | text NOT NULL DEFAULT 'quiz' · CHECK ('quiz', 'minigame') | 옛 행은 전부 'quiz'. 'minigame' 판은 setting_question_count = planned_question_count = ended_question_count = 0 · game_questions · answer_events 0 행 |
| `games.setting_minigame_rounds` | smallint · null 허용 | 미니게임만 판의 N(2~10) · 퀴즈 판은 null |
- 미니게임 기록(minigame_runs · players · rounds · results · rewards)은 퀴즈 판 안 미니게임과 같은 표 · game_id 로 붙는다(after_question_index = null). game_players.final_score = 순위 점수 합.
- 전적(GET /api/me/stats)의 "퀴즈 판 수" 는 mode = 'quiz' 만 센다.

## ★★ 앱 제보 (R061 / 0024 — D-255)

- ★ **R063 / 0025** — `account_id` **NULL 허용**(로그인 전 제보 — screen 'auth' · 'password-change' 만 서버가 받는다) · `login_hint` ≤40(로그인 칸 아이디 · 비밀번호 아님) · `ip_hash` ≤32(비로그인 때만 · sha256(ip + 비밀 앞 8자) 앞 16자 — 원 IP 없음 · 속도 제한 10초 3번). `device` 에 `screen`(모니터 CSS px) · `dpr`(배율) · `theme` · `ui` 추가.
- ★ **R064 (D-264)** — 마이그레이션 없음 · `device` jsonb 에 `errors`(브라우저 최근 예외 ≤5 × 200자 — window error · promise · 화면 경계에서 잡은 것) · `layout`(가운데 화면 카드별 위-아래 px 한 줄 ≤200) 추가.
- ★ **R063 / 0025 · point_grants** — reason 에 `'signup'`(가입 선물 50P — 가입 한 문장(CTE) 안에서 · 봇 제외 · 기존 회원 소급은 0025 가 한 번 · seen_at null → 토스트).

| 표 · 열 | 형식 | 규칙 |
|---------|------|------|
| `app_reports` | id bigserial · account_id FK(계정 지우면 같이) · created_at · **kind**('bug' · 'awkward' · 'idea' · 'question' · 'other') · **text** ≤500 · reasons text[](📝 사유 — R056 코드) · **screen**(≤60 — `lobby` · `room` · `game:question` · `game:reveal` · `game:result` · `minigame:<key>:<phase>` · `shop@room` …) · room_id · game_id FK null · question_id FK null · question_index · minigame_key · minigame_run_id FK null · minigame_item(`photo-0303`) · device jsonb(mobile · viewport · ua 120자 · build 짧은 해시 · emojiInsert) · recent jsonb(최근 소켓 이벤트 **이름** 20개 · 시각) · handled_at · note ≤200 · 인덱스 (created_at) · (handled_at) | POST /api/reports(로그인 · 10초 5번) · **판 · 문항 · 미니게임 판은 서버가 채운다**(공개 전 문항도 id 만) · 글의 첫 `#번호` · `photo-0303` 은 칸이 비어 있으면 붙인다(있는 id 만) · 읽기 `npm run reports:report` · 처리 `reports:handle` · 채팅 원문 없음 · ★ R065 — 제보 메뉴 최근 목록에서 고른 **지난** 대상(at)이면 game_id · minigame_run_id 는 **제보자가 참가한 판만**(문항 = game_questions × game_players 중 at 에 가장 가까운 판 · 미니게임 = 그 key · at ±10분 · minigame_players) · 못 찾으면 null(거부 없음) · 칸은 그대로(마이그레이션 없음) · ★ R066 — 일반 제보도 **창을 연 때의 미니게임 판**(at = 연 시각 · 연 때 화면의 key · 참가한 판)을 붙인다 · 연 때 미니게임이 아니었으면 minigame_key · run · item 은 null(보낼 때 방이 미니게임이어도) |

## ★★ 포인트 지급 · 제보 채택 (R059 / 0023 — D-254)

| 표 · 열 | 형식 | 규칙 |
|---------|------|------|
| `point_grants` | id bigserial · account_id FK(계정 지우면 같이) · amount int > 0 · reason text('feedback_adopted' · 'feedback_monthly_top' · 'admin') · ref_type text null('question_feedback') · ref_id bigint null · note text null(≤200 — 운영자 메모 · 화면에 안 나감) · created_at · **seen_at** null · 인덱스 (account_id, created_at) | **사람이 스크립트로만 쓴다**(`npm run feedback:adopt` · `points:grant`) · 서버는 seen_at 만 적는다(POST /api/me/grants/claim — 로그인 뒤 토스트 한 번) · 지우지 않는다 |
| `app_reports` + (R177 / 0054) | **adopted_at** timestamptz null · **adopted_grant_id** FK point_grants null | 앱 제보 채택 = 처리 표시 + 제보마다 5P 지급(reason 'feedback_adopted' · ref_type `'app_report'` · ref_id = 제보 번호) + 두 칸, 한 트랜잭션 · 부분 유일 색인 `point_grants_app_report_uq (ref_id) WHERE ref_type = 'app_report'` 가 두 번 가는 것을 막음 · 되돌리기는 함수 `report_adopt_revoke(ids)` 가 그 지급 줄만 지움 · 규칙 한 곳 = `shared/src/reportAdopt.ts`(스크립트 · 관리 페이지) · 카이지 83건은 묶음 지급 #543 하나를 가리킴 |
| `question_feedback` + | **adopted_at** timestamptz null · **adopted_grant_id** FK point_grants null(지급 지우면 null) | 채택 = 한 트랜잭션(지급 행 + 두 칸) · 이미 채택이면 거부 |
- ★ 포인트 = answer_events.accepted 수 + minigame_rewards 합 + **point_grants 합** − point_spends 합(server/src/db/points.ts POINTS_SQL 넷째 항). 전적 · 업적은 minigame_rewards 만 읽는다(지급은 전적이 아니다).
- ★ 이관(0023): 2026-10-21 수동 지급을 넣은 가짜 미니게임 판(minigame_key 'admin-grant' · #274 · #463 · #466 → 70 · 200 · 200)을 point_grants('admin' · seen_at 채움)로 옮기고 그 판을 지웠다 — 잔액 그대로(123qwe 97 · yuja0218 2).

- ★★★ **R079 / 0030 · point_grants** — reason 에 `'team_win'`(팀전 승리 보너스 — **서버가 쓴다**(finishGame · completed 만) · clamp(ceil(이긴 팀 점수/4),1,5)P · 결과를 본 접속자는 seen_at 채움) · ref_type 에 `'game'`(ref_id = games.id) · **부분 유일 인덱스 `point_grants_team_win_uq (ref_type, ref_id, account_id) WHERE reason = 'team_win'`**(한 판 한 사람 한 번 · ON CONFLICT DO NOTHING). reason CHECK 전체 = feedback_adopted · feedback_monthly_top · admin · signup(0025) · rate(0026) · team_win(0030).

## ★★★ 팀전 (R079 / 0030 — D-329 · D-335)

| 표 · 열 | 형식 | 규칙 |
|---------|------|------|
| `games.team_mode` | boolean NOT NULL DEFAULT false | 팀전 판이었나(시작 때 설정 그대로 · 옛 판 false) |
| `game_players.team` | text null · CHECK (null · 'blue' · 'red') | 시작 때 · 중간 참가 때 그 사람 팀(팀전 아닌 판 · 옛 행 null) · 판 중에는 바뀌지 않는다(바꾸기는 로비 · 카운트다운만) |

- 팀 점수 · 승패는 저장하지 않는다 — game_players.final_score + team 으로 언제든 다시 센다. 보너스는 point_grants(위).
- ★ 0030 없는 DB: insertGame · insertGamePlayers 가 42703 을 한 번 보면 옛 꼴로 쓰고(팀 기록 · 보너스 없이) 게임은 그대로 시작한다.

## ★★★ 주제 세트 (R080 / 0031 — D-330 · D-337 · docs/18 §9)

| 표 · 열 | 형식 | 규칙 |
|---------|------|------|
| `topic_sets.topic` | text PK | 파일 이름 slug(`seoul-gu`) |
| `topic_sets.name_ko · kind · version · as_of · status · liar · draw · time_sec · tags · count · source · verify` | 파일 머리 그대로(kind CHECK closed/open · tags · source · verify jsonb) | status = 적재 때 파일 값(실 DB 는 verified 만) |
| `topic_sets.loaded_at · active` | timestamptz · boolean | 마지막 적재 시각(= §9 의 "loaded" — 파일은 안 바꾼다) · 파일에서 빠졌거나 verified 가 아니면 false |
| `topic_items.id` | text PK `<slug>-NNN` | 영구 · FK topic → topic_sets(ON DELETE CASCADE) · seq = 파일 순서 |
| `topic_items.name · label · variants · tags · year · draw · liar · qid · note · active` | name 정본 · label 화면용(null = name) · variants · tags jsonb · year int · qid int(퀴즈 대표 정답 문항) | 판정 = name + variants(퀴즈 정규화) |

- 적재 = `scripts/topics-load.mjs`(메뉴 1 이 자동) · 멱등 · 지우지 않음. 경험 기록은 새 표 없이 `minigame_item_experiences`(minigame_key many/unique · item_key `topic:<slug>`). 객관식 10연속은 표가 없다(퀴즈 문항 · 경험 기록 안 함).
- 되돌리기: `DROP TABLE IF EXISTS topic_items; DROP TABLE IF EXISTS topic_sets;`(0031 머리) — 표가 없으면 서버는 빈 저장소로 두 게임만 뺀다.

- ★ R081 — 마이그레이션 없음: 순서대로는 `topic_items.year`(0031 그대로)를 읽고 · 경험은 `minigame_item_experiences`(minigame_key order/bingo · item_key `topic:<slug>`).

## ★★★ 라이어 게임 (R082 / 0032 — D-339)

| 표 · 열 | 형식 | 규칙 |
|---------|------|------|
| `games.mode` | CHECK ('quiz' · 'minigame' · **'liar'**) | 열은 0021 · 0032 는 CHECK 만 넓힘 |
| `liar_rounds` | id · game_id(FK · UNIQUE(game_id, round)) · round · topic · item_id · keyword · liar_account_id · participants · turn_order · says · votes(jsonb — 단계별 [{stage, accusedNo, votes, result}]) · outcome(caught · escaped · notfound) · accused · keyword_guess · guess_ok · scores · created_at | 라운드 하나 한 행 · 서버가 공개 때 쓴다(fire-and-forget) |

- 경험: `minigame_item_experiences`(minigame_key 'liar' · item_key = topic_items.id · run_id NULL). 점수는 game_players.final_score(포인트 아님).

## ★★★ 캐치마인드 (R083 / 0033 — D-340)

| 표 · 열 | 형식 | 규칙 |
|---------|------|------|
| `games.mode` | CHECK + **'draw'** | |
| `draw_rounds` | id · game_id(UNIQUE(game_id, round)) · round · drawer_account_id · topic · item_id · keyword · rerolled · strokes_count · participants · solved(jsonb [{accountId, ms}]) · outcome(all · some · none) · scores · created_at · ★ R088 hints(jsonb { length?, initial?, topic? }) | 그림 하나 한 행 · 그림(선 좌표)은 저장 안 함 |

## ★ 라이어 맞히기 이의제기 (R091 / 0036 — D-348)

| 표 | 더한 칸 | 뜻 |
|---|---|---|
| `liar_rounds` | appeal(jsonb · 없으면 null) | 이의제기 `{ guess, yes, no, passed }` — 라이어의 답 · 인정 수 · 기각 수 · 인정됐나(인정이면 guess_ok true) |

- 되돌리기: `ALTER TABLE liar_rounds DROP COLUMN IF EXISTS appeal;`
- 읽기: `npm run liar:appeals`(인정된 것 · `--all` 기각도 · DATABASE_URL 로 다른 DB) — 변형 후보 목록.

## ★★★ 두 자리 · 문제 라이선스 걷기 (R109 / 0039 — D-369)

- `accounts.is_friend boolean NOT NULL DEFAULT false` — 베타(지인) 주소에 들어갈 수 있는 계정. 0039 가 돌 때 있던 계정은 전부 true(칸이 처음 생길 때만). 바꾸는 길 = `scripts/friend-set.mjs`(ops 메뉴 21).
- `emoji_themes.restricted boolean NOT NULL DEFAULT false` — 베타 자리에서만 나오는 테마(치이카와 = true).
- `games.site text`('public' | 'friend' · 옛 판 NULL) — 판을 연 자리. 게임 시작 때 따로 한 줄 UPDATE(실패해도 판은 간다).
- `sources.license` NOT NULL 제약을 풀고 `sources.license` · `questions.license` 의 'CC-BY-SA-4.0' 값을 NULL 로(칸은 둔다 · 코드가 화면 · 응답에 쓰는 곳 없음 — 확인). `pipeline-load` 는 `sources.license` 를 그대로 복사하므로 새 문항도 NULL. `scripts/seed.mjs` 기본값도 NULL.
- 되돌리기: 0039 머리 주석.

## ★★ 주제 추첨 group · 주제 고르기 optIn · 객관식 저장 보기 (R090 / 0035 — D-347)

| 표 | 더한 칸 | 뜻 |
|---|---|---|
| `topic_sets` | "group"(text · 없으면 null) · opt_in(boolean · 기본 false) | 같은 group 의 세트 = 주제 자동 추첨에서 한 자리(지하철 13 = "metro") · opt_in = 방장 주제 고르기에서 기본 체크 해제 — 둘 다 topics-load 가 머리 `group` · `optIn` 에서 |
| `question_choices`(새) | question_id bigint PK → questions(ON DELETE CASCADE) · options jsonb(문자열 배열 · 오답 셋) · round text · loaded_at | 객관식 5연속의 저장 보기 — 정본 `data/minigame/choice/options.json`(verified 만) → `scripts/choice-load.mjs --apply`(멱등 · 파일에서 빠진 문항은 지움 · 메뉴 1) |

- 되돌리기: `ALTER TABLE topic_sets DROP COLUMN IF EXISTS "group", DROP COLUMN IF EXISTS opt_in; DROP TABLE IF EXISTS question_choices;`
- 방 설정(메모리) `liarTopics` · `drawTopics`(slug 목록 · null = opt_in 아닌 세트 전부) — DB 칸 없음.

## ★★ 제시어 데이터 칸 · 라이어 모드 (R088 / 0034 — D-345)

| 표 | 더한 칸 | 뜻 |
|---|---|---|
| `topic_items` | fool(jsonb 문자열 배열) · era(classic · modern) · sub · diff(1~3) | 18 §12 — 바보형 단어 · 시대 · 소분류 · 난이도(없으면 null) |
| `topic_sets` | scope(text) | 주제 이름 아래 정답 범위 한 줄(없으면 안 보임) |
| `liar_rounds` | mode('basic' · 'fool' · 기본 basic) · fool_word | 바보형에서 라이어가 받은 단어 |
| `draw_rounds` | hints(jsonb) | R087 출제자 힌트 |

- 경험: minigame_item_experiences('draw' · 항목 id · run_id NULL).

## ★★ 근접 오답 (R058 / 0022 — D-252 · A83 (나))

| 표 · 열 | 형식 | 규칙 |
|---------|------|------|
| `near_misses` | id bigserial · question_id FK · account_id FK(계정 지우면 같이) · game_id FK(null 허용 · 판 지우면 null) · normalized text(1~40자 — **정규화 글**) · nearest text(가장 가까운 정답 · 정규화) · distance smallint(편집 거리 — 포함 · 포함됨이면 길이 차) · kind text('contains' · 'contained' · 'edit') · created_at · 인덱스 question_id · created_at | 문제가 열려 있는 동안(공개 전 · 같은 epoch) **미경험자의 틀린 제출 가운데 정답에 가까운 것만** — 기준은 shared/src/nearMiss.ts(포함은 정답 2자 이상 · 포함됨은 제출 2자 이상 · 거리는 ≤ 2 · 2자 정답은 ≤ 1). 판정 · emit 이 끝난 뒤 void(판정 지연 0) · 한 판 한 문제 한 사람 5행(메모리 셈) · 통계 제외 딱지(accounts.stat_exclude — R137 · 옛: login_id 정규식) 붙은 사람은 INSERT 의 SQL 이 거른다 · **보관 90일 — 서버 부팅 때 지움**(bootCleanup · 주기 작업 없음) |
- 보고: `npm run answers:near [-- --since 7 | 2026-10-21] [--with-bots]`(읽기만 · tmp/answer-near-report.md — 문항별 행 · 사람 수 · 예 · 정답). 반영(정답 변형 추가)은 GEN 몫.
- `answer_events` 는 그대로 맞은 제출만(Q-52) — 틀린 제출은 이 표에만 · 원문 채팅은 여전히 DB 에 없다(01 9장).

## ★ 채팅 속 이모티콘 토큰 · 고르기 창 설정 (R057 — D-250)

- 표 추가 없음. 채팅은 여전히 DB 에 남기지 않는다(9장) — 토큰(표준 = 유니코드 글자 · 특별 = `:sp:<번호>:`)은 채팅 글 안에만 있다. 이모티콘만 1~3개면 chat.message 에 `emojiIds`(번호들 · emojiId 는 첫 번호).
- `accounts.prefs.emojiInsert`(boolean) — 고르기 창 "입력창에 넣기" (없거나 false = 바로 보내기).
- ★ 정답 판정 경로가 기다리지 않게 가진 특별 이모티콘을 메모리에 60초 둔다(GET /api/emoji · emoji.send 가 채움 · 뽑기 뒤 지움).

## ★★★ 채팅 기록 · 게임 설정 (R178 / 0055)

| 표 | 칸 | 규칙 |
|---|---|---|
| `chat_logs` | at · room_id · game_id(외래키 없음) · mode · phase('LOBBY' · 'QUESTION_ACTIVE' · 'DRAW:draw' · 'LIAR:describe' …) · item_no(몇 번째 문제 · 그림 · 판) · speaker('person' · 'bot') · account_id FK(계정 지우면 같이 · 봇은 null) · kind · reason(거절 까닭) · text(원문) · emoji_ids | 같이 하기 방에서 사람이 보낸 글 한 줄씩. kind = chat 보통 · answer 정답 · late 늦은 정답 · masked 가려진 글(원문) · reject 거절 · say 설명 · defense 변론 · guess 라이어의 답 · emoji. 도배로 버린 글 · 미니게임 입력칸의 답은 없다 |
| `chat_daily` | day(한국 날짜) · mode · who('people' · 'excluded' = stat_exclude · 'bot') · kind('*' = 전체) · messages · speakers | 하루가 끝나면 한 번 셈 · 이름 없음 · 계속 남음 |
| `game_settings` | key · value(jsonb) · updated_at | 관리 페이지가 쓰고 게임 서버가 읽음 · `bot` = 도담 설정(shared `bot.ts` BotSettings) · 줄이 없거나 깨졌으면 꺼짐 |

- 쓰는 길: `noteChat()`(메모리 줄 · 최대 1만 줄) → 3초마다 모아 한 번에 · DB 가 죽으면 15초마다 다시 · 서버를 끌 때 남은 것을 씀(최대 5초).
- 지우기: 켤 때 + 하루 한 번 — 90일 지난 원문(그날 통계가 있는 것만). 관리 DB 역할(quiz_admin)은 `chat_logs` 를 읽지 못한다.
- 보기: `npm run chat:stats [-- --days 30 | --from 2027-01-01 --to 2027-01-07] [--with-excluded]`(읽기만 · 이름을 찍지 않음).

## ★★★ 솔로 그림왕 (R181 / 0058 · R182 / 0059)

| 표 | 칸 | 규칙 |
|---|---|---|
| `drawsolo_runs` | account_id FK · started_at · ended_at · end_reason(lives · quit · closed) · score · passed · stage · rules(시작할 때의 숫자) · device · site · state | 판 하나. `state` = 이어 하는 데 필요한 것 전부(하는 중에만 · 끝나면 NULL). 한 사람에 열린 판 하나(`drawsolo_runs_open_uq`). 최고 점수 = 끝난 판의 max(score) |
| `drawsolo_pics` | run_id FK · n · word_id · word · stage · limit_ms · draw_ms · how(button · time) · strokes · ops · pass · why(blank · letters · miss · void · NULL = 통과) · guesses · letters(read · kind · by · out · why) · bonus · points · items · tokens · usd · judge_ms | 그림 하나. `ops`(작은 그림)는 90일 뒤 비움 · 나머지는 남음 |

- ★ R182(0059): `drawsolo_runs.shown` text[] = 그 판에서 보여 준 낱말(차례대로 · 옛 판은 NULL → 그림 기록으로 셈). `state` 에 seq(저장 번호 — 작은 번호는 큰 번호를 못 덮음) · tries(이 그림에 물은 횟수) · voids. 아이템 값(`point_spends`)과 아이템이 든 state 는 한 거래 · 그림 줄과 판의 점수 · 돌려줄 값은 한 문장.
- `app_reports.kind` 'draw_judge' · `drawsolo_pic_id`(그림 하나에 제보 하나 · 다시 보내면 글만 바뀜). `point_spends.reason` 'drawsolo-item' · ref `drawsolo:<판>:<몇 번째>:<change|time>:<이 판의 몇 번째 구매>`(없던 그림이면 줄을 지움).
- 돈 = `bot_usage` 갈래 '그림왕'(game_id NULL). `game_settings` 'drawsolo' = 설정(shared `drawSolo.ts`).

## ★★★ 도담의 돈 · 포인트 (R180 / 0057)

| 표 | 칸 | 규칙 |
|---|---|---|
| `bot_usage` | at · game_id(외래키 없음 · 게임 밖 = null) · kind(말 · 밑그림 · 듣기 · 새 눈 · 투표 · 한마디 · 주문 풀기 · 말수) · model · input · output · cache_write · cache_read · usd · ms · first_ms · est(끊겨서 어림) · why(정상이 아닌 끝) | AI 를 부를 때마다 한 줄. 월 한도 = 이번 달(설정의 시작하는 날 · 한국 0시부터) usd 합 |
| `bot_games` | game_id PK · at · account_id(값을 낸 방장) · spend_id(point_spends) · questions · price · price_unit · order_price · ordered · order_text · paid · played · charged · settled_at | 도담이 낀 게임 하나. 포인트를 빼는 것과 한 트랜잭션 · 정산은 settled_at 이 빈 것만(한 번) · 켤 때 남은 것을 `bot_draw_rounds.played` 수로 정산. order_text 는 90일 뒤 비움 · 관리 역할은 못 읽음 |

- `game_settings` 의 `bot_state` = `{ why: 'cap' | 'credit' | 'key' | 'model' | null, since }`(게임 서버가 쓰고 관리 페이지가 읽음).
- `point_spends.reason` 'draw-bot' · ref 'game:<id>' — 정산하면 쓴 만큼으로 고친다(0 이면 줄을 지움).

## ★★★ 도담이 있는 라이어 판 (R183 / 0060)

| 표 | 칸 | 규칙 |
|---|---|---|
| `bot_liar_rounds` | game_id(외래키 없음) · attempt(시도 번호 — 무효도 셈) · round(문제 번호) · at · mode · liar(도담이 라이어였나) · played(값을 받나) · why · answers · memory | 시도마다 한 줄. memory = 방에 보인 설명 · 변론 · 채팅 · 공개된 일 + 도담 자신의 행동(남의 표 · 거절된 글 없음) · 90일 뒤 비움 |
| `liar_rounds` | + bot · bot_liar | 도담이 참가했나 · 라이어였나. 도담이 라이어면 `liar_account_id` = NULL. participants · turn_order · says · votes 의 도담은 `'bot'`. 무효는 줄이 없다 |
| `bot_games` | + mode('draw' · 'liar') · ★ R184(0061) voice('A' · 'B' · 그림은 NULL) | 문제당 어림값을 방식마다 따로 센다 · 그 게임 내내 쓴 글 |

- `point_spends.reason` 'liar-bot'. `game_settings` 'bot' 에 `liar { open, price, priceUnit, orderPrice, voice }`(없으면 꺼짐 · voice 가 없으면 A).
- ★ R184 `bot_usage.kind` 의 라이어 갈래: 라이어 채팅 · 듣기 · 설명 · 표 · 변론 · 추측 · 결과 · 주문 · 말수(그림 쪽 이름과 안 겹친다).
- ★ R185 로비 갈래: `로비 인사` · `로비 말` · `로비 듣기` · `로비 말수`(game_id 는 NULL — 문제당 어림값에 안 섞인다). 마이그레이션 없음. 로비 지갑은 메모리에만(서버를 다시 켜면 가득).
- ★ R184 남는 자리: 받은 낱말 · 답은 **게임 기록**(`liar_rounds` · `bot_liar_rounds.memory` · 채팅 기록의 거절 줄 — 사람과 같음)에만. **AI 진단**(서버 로그 · 검사 서버의 trace · `bot_usage`)에는 갈래 · 숫자 · 오류 종류만.

## ★★★ 도담이 있는 캐치마인드 판 (R179 / 0056)

| 표 | 칸 | 규칙 |
|---|---|---|
| `bot_draw_rounds` | game_id(외래키 없음) · turn(차례 번호 · 접은 차례도 셈) · round(문제 번호) · at · drew(도담이 그렸나) · played(실제로 진행됐나) · why(아니면 까닭) · keyword · noticed_ms(알아챈 때) · solved_ms(맞혀 끝낸 때) · answers(머리가 제대로 답한 횟수) · ops(마지막 그림 `{grid, ops}` = shared drawThumb 꼴 · 최대 20만 글자) | 도담이 있는 판만 차례마다 한 줄. 포인트 셈(R180) = `played` 줄 수. ops 는 90일 뒤 비움(chatlog/daily.ts) · 줄은 남음 |

- ★ R180(0057): `first_ms` = 도담 차례에 첫 획까지 · `played` 는 도담이 멎은 뒤의 그림이면 거짓(why '도담이 멎음').
- `draw_rounds`: 도담이 그린 그림은 `drawer_account_id` = NULL. participants · solved · scores 에 도담은 없다. 접은 차례는 줄이 없다.
- 혼자 하기(끝날 때 사람 1명 + 도담): `game_players.final_rank` = NULL(final_score 는 남음).
