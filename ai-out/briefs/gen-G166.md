[GEN G166 — ★ **고침-33 싣기(V155 ok 30장 전부)** : **실 DB 쓰기(굴 5435) → 이어서 이 PC 의 dev 에도 같은 스크립트로** · 카드 글은 고치지 않는다 · 검색 없음 · 하위 에이전트 없이 · 어림 20~30분 · "G166 끝"]  (이 파일이 지시 전체 · 방법 = `ai-out/briefs/gen-G159.md`(고침-32 싣기)와 **같은 꼴** — 그 파일과 그것이 가리키는 `gen-G157.md` 를 먼저 읽고 **아래 적은 것만 바꾼다** · 스크립트 `scripts/g159-apply.mjs` 꼴 → `g166-apply.mjs` · 꼬리표 '#g166-' · 앞 보고 `ai-out/G165.txt` · 판정 보고 `ai-out/V155.txt`) (설계 2026-12-22)

실행 모델: Opus 5.6

찬종이 한 말(그대로): `gen-G165.md` 의 네 줄 그대로.

■ 시작 전: `git fetch` → `git merge --ff-only origin/main`. 다시 불렸을 때: DB 에 '#g166-' 가 있으면 실린 것.
■ 이것만 바꿔 읽는다:
 · **첫 값**: 실 활성 **11,836** · #13162 / dev **11,352** · #13156(G165 끝 값). 다르면 멈추고 보고(dev 만 다르면 dev 는 싣지 않고 보고). 끝 점검 최대값 = 첫 값 + 30. 백업 `ssh quizdojang 'sudo -n quizdojang-backup g166'`. 실에 열린 판이 있으면 G165 처럼 끝날 때까지 기다린다.
 · **싣는 것**: 판정 `data/pipeline/audit/v155-fix33.json`(31장 = ok 30 · fix 1 n16641 Q 자료)의 verdict `ok` **30장 전부**(스크립트로 다시 센다). 카드 = `web-desk/tone/받은것/새카드-고침-33.json` · 재료 = `web-desk/tone/보낼것/새카드-고침-33.json` 의 `material` · `chunk`. 등급 · 알가치 · `answer` · `add` · `adds` · `drop` · `swap` = v155-fix33 값(n16385 참회록은 등급 4).
 · n15667 싱잉볼 · n15768 타르초는 이 30장 안에 있다(33차 때 need 로 남았던 두 장 — DB 에 그 key 가 없는지 확인하고 싣는다).
 · n16641 은 싣지 않는다(다음 고침으로).
■ 보고 `ai-out/G166.txt`(G159 꼴 · 짧게 — 실은 장수 · 못 실은 장 · 실 · dev 끝 값 · 실 활성 등급 분포 한 줄).
■ 끝: 내 산출물만 파일 이름으로 `git add`(★ `git add -A` · `git add .` 금지) · 커밋 제목 `G166 끝` → `git fetch` → 뒤처져 있으면 `git pull --rebase`(`--autostash` 없이) → push · 멈춘다. `찬종-확인.md` 에는 쓰지 않는다.
