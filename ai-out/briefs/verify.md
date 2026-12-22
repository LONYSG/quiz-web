[VERIFY V168 — ★★★ 화면 판정 없음 · 한 부: **고침-44(21장)** · 어림 20~30분 · 하위 에이전트 한 번에 6개까지 · ui-check 를 돌리지 않는다 · "V168 끝"]  (이 파일이 지시 전체다 · 방법 = `ai-out/briefs/verify-V167.md` 의 2부와 같은 꼴 — 그 파일과 그것이 가리키는 `verify-V166.md` · `verify-V165.md` · `verify-V158.md` … 를 먼저 읽고 아래 적은 것만 바꾼다 · 앞 보고 `ai-out/V167.txt` · 설계 2026-12-23)

실행 모델: Sonnet 5.6(바꾸지 않는다). 찬종이 한 말: `verify-V158.md` 에 적힌 것 그대로.

■ 시작 전: `git fetch` → `git merge --ff-only origin/main`. `git add` 는 내 파일만 이름으로. DB 는 읽기만(실 = 터널 5435). 다른 창은 돌지 않는다.
■ 입력: `web-desk/tone/받은것/새카드-고침-44.json`(`"done": true`) · 고치기 전 `web-desk/tone/보낼것/새카드-고침-44.json`(fixes · `again: true` 3장) · 지시 `web-desk/tone/지시-고침-44.md`.
■ 볼 것: fixes 가 짚은 것이 고쳐졌는가 · 고친 힌트가 답을 떠올리게 하는가(갈래) · 새 사실이 맞는가 · 정답 글자 조각(checkHint) · 손대지 말라는 칸을 바꿨는가 · 질문이 바뀐 장은 등급을 다시 · 침대차가 "침대칸"과 갈리는가 · HACCP 이 무엇의 이름을 묻는지 서는가.
■ again 3장이 또 걸리면 더 고치게 하지 않는다 — 접을지(reject · 까닭) · 재료가 모자란지(need) · 작은 흠이라 ok + 덧말인지. **새로 걸린 18장이 또 걸려도 이번이 마지막 판이다**: 작은 흠은 ok + 덧말, 큰 흠은 reject(까닭) — fix 로 남기지 않는다(조사 · 쓰기 파이프라인을 여기서 한 번 닫는다).
■ 겹침: 실 DB 에서 새로(실 활성 12,504).
■ 결과: `data/pipeline/audit/v168-fix44.json`(`"done": true`) · 보고 `ai-out/V168.txt`(실을 것 수 · 등급 · 알가치 · reject 목록) → 커밋 · push("V168 끝").
