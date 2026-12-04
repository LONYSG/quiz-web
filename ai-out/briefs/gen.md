[GEN G128 — ★ **A 노래 새 곡 싣기(web song 결과 01~07 · 약 273곡) — iTunes 미리듣기 찾기 · 정답 표기 채우기 · 분류 칸 → items.json → 실 DB(굴 5435) · dev + B 새 카드 13차 싣기(V126 ok 100장 전부 + 고침-12 ok 9장 · 맨 아래 6절)** : 실 DB 쓰기 · iTunes 공개 API 만 열기(다른 검색 없음) · 하위 에이전트 없이 · 어림 3~4시간(iTunes 조회가 대부분 — 3초 간격)]  (이 파일이 지시 전체 · DB 길 = 앞 판 `gen-G127.md` 0절 그대로 · 노래 칸 · 규칙 = docs/18 §10 · 본보기 스크립트 `scripts/g040-itunes.mjs`(조회 · 고르기) · `scripts/g049-song-variants.mjs` + `g049-song-hand.mjs`(표기 변형) · 검사 `scripts/song-check.mjs` · `scripts/g061-song.mjs` · 적재 `scripts/minigame-load.mjs --game song`) (설계 2026-12-03)

실행 모델: Opus 5.5 (`claude --model claude-opus-5-5`)

찬종이 한 말(그대로):
> 너무 올드하거나 비주류라서 있을 가치가 없음. (12-03 — 67곡을 지움 · 아래 "다시 넣지 않는 곡")
> 다 유명하고 좋음. (12-03 — web 이 고른 곡 · 07 판정의 drop 7곡까지 전부 그대로 둔다)
> 외국어곡들 정답 처리 넓게 해주는거 맞지? (12-03 — 띄어쓰기 · 한국어 음차 · 원어 다 맞게)

━━ 0. 실 DB 에 닿는 길 · 백업 ━━
 · `gen-G127.md` 0절 그대로(굴 5435 · `scripts/g125-db.mjs` · 주소 값 안 찍음 · 백업 `sudo -n quizdojang-backup g128` · 굴이 안 닿으면 dev 만).
 · 닿으면 먼저 읽기만: `minigame_items` game='song' 활성 수 **189** · 쉼 **36** 안팎(12-03 설계가 67행 지움). 크게 다르면 멈추고 보고.
 · MAIN R138 이 같은 때 돌 수 있다 — 이 판은 `data/minigame/song/` · `data/pipeline/audit/g128-*` · `scripts/g128-*.mjs` 와 minigame_items 의 song 행만 쓴다. client · server · shared · migrations 는 건드리지 않는다.

━━ 1. 입력 ━━
 · `web-desk/song/받은것/결과-01.json` ~ `결과-07.json` 의 `songs`(01 55 · 02 48 · 03 45 · 04 47 · 05 41 · 06 21 · 07 16 = 273). 07 의 `judge` 는 **전부 그대로 둔다**(찬종 — drop 7 도 남김) → 이 판에서 할 일 없음.
 · 칸: title · alt · artist · year · lang · chart{source · year · rank} · famous. 결과마다 `opened`(연 차트 페이지)는 sources 로 옮긴다(곡의 chart.source 와 맞는 페이지 · 못 맞추면 그 조각의 opened 전부).
 · ★ **다시 넣지 않는 곡**: `web-desk/song/삭제필요.md` 67곡(찬종이 지움) — 결과에 섞여 있으면 빼고 보고.
 · 이미 있는 곡(items.json · 정규화 제목 + 가수)과 같으면 빼고 보고. **제목만 같고 가수가 다르면 다른 곡 — 넣는다**: 이번에 알려진 것 Beautiful(워너원 ↔ 크러쉬) · Happy(Pharrell Williams ↔ DAY6) · LILAC(아이유 ↔ 미세스 그린 애플(쉼)). 이때 두 곡의 titleVariants 가 서로 겹치는 경고는 괜찮다(정답 = 제목이라 어느 곡이든 그 제목이 맞음).
 · 세글자(엠투엠) = V041 에서 "iTunes US 에 원곡 없음 · 믹스 판뿐"으로 rejected 였다 — 이번에도 원곡이 없으면 빼고 보고(믹스 판 쓰지 않음).

━━ 2. 제목 다듬기(정본) ━━
 · 공식 제목에서 덧붙임을 뗀다: `(feat. …)` · `(Feat. …)` · ` - Clean Ver.` 꼴 · 괄호 속 영문 병기. 예: "Seven (feat. Latto) - Clean Ver." → **Seven** · "Fighting (Feat. 이영지)" → **Fighting** · "UNFORGIVEN (feat. Nile Rodgers)" → **UNFORGIVEN** · "SPOT! (feat. JENNIE)" → **SPOT!** · "Small girl (feat. 도경수)" → **Small girl** · "해야 (HEYA)" → **해야**(HEYA 는 변형) · "뛰어(JUMP)" → **뛰어**(JUMP 는 변형). 가수 칸의 "(feat. …)" · "(with …)"도 뗀다(최예나 · AKMU).
 · 뗀 원래 꼴은 titleVariants 에 남겨도 된다(특수문자 규칙 song-check SPECIAL 을 넘으면 넣지 않음).

━━ 3. iTunes 미리듣기 찾기(g040 방식 그대로 · 공개 API · 3초 간격 · 403/429 면 60초 쉼) ━━
 · 계획 파일 `data/pipeline/audit/g128-plan.json` → 캐시 `data/pipeline/audit/g128-raw/itunes/` → 고른 것 `g128-itunes-picked.json`. 스크립트는 `scripts/g128-itunes.mjs`(g040 을 본떠 · pick() 규칙 그대로: 가수 대응 · 제목 대응 · Inst./Remix/Live/Karaoke/Sped Up/Acoustic 판 제외 · previewUrl 있음 · releaseDate 연도 ±2 · 여러 판이면 가장 이른 판).
 · 검색어: "<가수 한글> <제목>" → "<가수 영문> <제목>" → alt 꼴. 가수 영문은 결과의 alt · 아는 공식 영문 표기(BTS · BLACKPINK · IU …).
 · **strong 대응만 싣는다.** weak · 없음은 싣지 않고 보고 표(제목 · 가수 · 이유 · 가장 가까운 후보)에 — 설계가 본다. 미리듣기 주소는 HEAD 로 200 · 오디오인지 확인.
 · 이 대응(가수 + 제목 + 연도)이 곧 "실제로 있는 곡" 확인이다 — 차트 순위를 다시 찾아보지 않는다.

━━ 4. 칸 채우기(기존 곡 꼴 그대로 · 본보기 = items.json 의 Gee) ━━
 · id = 이어지는 `song-NNNN` · status `verified` · createdRound `G128` · qid null · chart = 결과의 chart(rank null 이면 null 순위 그대로) · tags = 기존 꼴(pool · 연대 · K-Pop/팝/J-Pop).
 · category: lang ko → kr · en → pop · ja → jpop(단 05 의 Golden(HUNTR/X) · Soda Pop(Saja Boys) 은 lang 표시와 상관없이 **kr** · 케이팝 데몬 헌터스 곡 — 설계 결정). pool: kr 2000년 이후 → kpop-year · pop → pop · jpop → jpop(1999 First Love 는 jpop · legend true · legendWhy 한 줄).
 · genre(kr 필수 · 9종 `SONG_KR_GENRES`): 곡마다 GEN 이 고르고 genreWhy 한 줄(기존 곡 분포와 같은 감).
 · **titleKo**(초성 힌트 재료 · 한글 · 숫자 · 기호만): 한국어 제목은 그대로 · 영문/일본어 제목은 한국에서 흔히 읽는 한글 음차(예: Gee → 지 · DNA → 디엔에이 · うっせぇわ → 웃세와). 한국어 통용 제목이 있으면 그것(炎 → 호무라 · First Love → 퍼스트 러브).
 · ★ **titleVariants = 정답 넓게(찬종)**: ① web 의 alt 전부 ② titleKo ③ iTunes KR · JP trackName(g049 ① 방식 · lookup country=KR · JP) ④ 영문 제목이면 한글 음차 한 가지 이상 · 한글 제목이면 공식 영문 표기 ⑤ 일본어 제목이면 원어 · 한국 통용 제목 · 한글 음차 · 로마자. 빠진 걸로 알려진 것: **DNA → 디엔에이** · **나의 X에게 → 나의 엑스에게**. 정본과 정규화로 같은 것 · 특수문자 규칙 넘는 것은 넣지 않음.
 · artistVariants: 영문/한글 표기 둘 다(iTunes artistName 포함).

━━ 5. 검사 → 싣기 ━━
 · `node scripts/song-check.mjs` · `node scripts/g061-song.mjs` · `npx vitest run scripts/minigame-song.test.mjs` 통과(막힘 0 · 새 경고는 보고에).
 · dev 먼저: `node scripts/g125-db.mjs 5434 quizweb_dev -- node scripts/minigame-load.mjs --game song` (preview) → `--apply`. 그다음 실: 같은 꼴로 5435 quizweb · preview 에서 "쉼 N" 이 0 이 아니면 멈추고 보고(지금 활성 곡이 빠지면 안 된다) → `--apply`.
 · 실 활성 노래 수 전후(189 → ?) · 분류별(kr · pop · jpop) · 연대별 수를 보고에.

━━ 6. B — 새 카드 13차 싣기(V126 · 방법 = `gen-G127.md` 1 · 2 · 4절 그대로 · 스크립트 `scripts/g127-apply.mjs` 를 본떠 `g128-apply.mjs` · 꼬리표 '#g128-' · 멱등 · --undo · 카드 글은 한 글자도 고치지 않는다 · iTunes 조회가 도는 동안 한다) ━━
찬종(12-03 그대로): > 빼지 말고 다 넣자. 난이도 높은 문제니까 당연히 어려운게 나오지.
 · **13차**: 판정 `data/pipeline/audit/v126-newcards.json` 의 verdict ok **100장 전부**(알가치 1 · smallName 18장도 **뺌 없이** 싣는다 — 찬종). 카드 = `web-desk/tone/받은것/새카드-171.json` ~ `새카드-185.json` 의 같은 key(status ready) · 재료 = `web-desk/tone/보낼것/새재료-171.json` ~ `185`. fix 9(n8206 · n8249 · n8269 · n8309 · n8322 · n8387 · n8423 · n8444 · n8462) · need 33 은 싣지 않는다.
 · **고침-12**: `data/pipeline/audit/v126-fix12.json` 의 ok **9장**(n7963 · n7986 · n7987 · n8001 · n8086 · n8166 · n8167 · n7783 · n7165) — 카드 = `web-desk/tone/받은것/새카드-고침-12.json` · 등급 · 알가치 = v126-fix12 값(다시 매긴 것 · carried). 이미 실 DB 에 있는 key 면 다시 싣지 않고 보고. fix 3(n8003 · n8024 · n8083) · need 2 는 싣지 않는다.
 · 등급 · 알가치(· worthKind) = v126 값 그대로 · 인정 답 = v126 의 add · answer.also(G127 과 같은 게이트). V126 보고의 추가 가운데 싣는 장 것: n8230 +박공지붕 · n8243 +베서머 공법 · n8264 +은코 문자 · n8328 +로지 리베터 · n8342 +소라이츠 역설 · n8382 +뢰로 삼각형 · n8409 +플랑드르의 들판에서 · n8426 +똔레삽 호수 · n8441 +마이미바이러스(n8322 · n8387 · n8003 은 fix 라 이번에 안 실음).
 · 대표 정답: n8370 → **이중진자**(옛 "이중 진자"는 인정 답). 설계 결정 — n8241 **자카드 직기** · n8325 **윈저 왕가** · n8401 **블룸스데이** 는 대표 그대로 두고 위키 꼴(자카르 직기 · 윈저가 · 블룸즈데이)을 인정 답에 더한다.
 · 고침-12 의 대표 정답 바꾸기(G127 에서 fix 라 못 한 둘 — V125 정답 표기 표): n7963 초화산 · n8166 테르미도르의 반동 은 그 표대로(옛 정답 · 표의 인정 답은 인정 답으로 · 게이트에 걸리면 옛 정답 그대로 싣고 보고).
 · 게이트(같은 정답 · 힌트/질문에 정답 글자 · 꼴) 그대로 — 걸리면 그 장은 싣지 않고 보고. 분류는 재료의 major · mid · sub.
 · 먼저 읽기: 실 활성 문항 **8,799** · 맨 큰 id **#10125** 안팎 → 싣고 나서 8,799 + 실은 수. 끝 점검 = G127 4절(hint-check-active · grade-fresh-check · 다시 읽어 대조 · 다시 --apply → 실을 것 없음) · dev 도 같게.
 · **10회 영상**: `찬종-유튜브링크.md` 에 10회 주소가 있고 장부(`web-desk/vscript/회차.json`)가 올림이면 video-sync 를 G127 3절 꼴로(카드 142 · 5311 · 9852 · 9850 · 9341 · 기출 45 → 50). 아직이면 건너뛰고 보고에 한 줄.
 · **11회 영상(12-04 설계가 더함 · 10 · 11회 둘 다 장부에 올림으로 적었다)**: 같은 꼴로 11회도(카드 299 · 5147 · 4428 · 6363 · 9237 · 기출 50 → 55).
 · **인정 답 더하기 한 장(12-04 · 찬종에게 온 제보)**: 문항 1805("한 마디의 박 수")에 인정 답 `박의 개수` · `박자의 개수` · `한 마디의 박의 개수` · `한 마디에 들어가는 박의 개수` · `마디당 박 수` 를 더한다(note `#g128 제보`) — "박자" 한 낱말은 다른 개념이라 넣지 않는다. dev · 실 둘 다.
 · 보고에 더할 것: 실은 수(13차 / 고침-12) · 못 실은 것과 까닭 · 새 카드 id 범위 · **실 DB 활성의 등급 분포(1~5 장수 · %)** · 대표 정답 · 인정 답 결과 · 되돌리기 명령.
 · 안 부딪치게: MAIN R138 이 돈다 — `server/` · `shared/` · `client/` · `scripts/`(내 g128 파일 말고)는 add 하지 않는다. gpt 가 `web-desk/tone/받은것/새카드-고침-13.json` 을 쓰는 중일 수 있다 — 읽지 않는다.

━━ 보고 `ai-out/G128.txt`(짧게 · A 노래 먼저 · B 카드 다음) ━━
 · 입력 273 → 뺌(삭제 목록 · 이미 있음 · 세글자 등 · 이유별 수) → iTunes strong / weak / 없음 수 → 실은 수 · 실 활성 전후 · 분류 · 연대 표 · weak · 없음 표 · 제목 다듬은 표(전 → 후) · titleKo 를 음차로 지은 곡 표(외국어 제목만).
■ 끝: 내 산출물만 **파일 이름으로** `git add`(data/ 는 이름으로만 · g128-raw 캐시도) · 커밋 전 `git fetch` → `git rebase --autostash` · push · "G128 끝" 한 줄 · 멈춘다. `찬종-확인.md` 에는 쓰지 않는다.
