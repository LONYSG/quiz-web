# 017 closure 초안 — 남은 장을 이 판 안에서 닫는다

입력의 카드마다 지금 글(now) · 검수 결과(final.parts) · 가름(closed) · 재료(handoff) · 사실 확인 기록(factChecks)이 있다.
먼저 읽을 것: docs/27-OWNER-RULES.md §13 · §14, web-desk/tone/지시-재검-쓰기.md(글의 잣대 · 말투 · 힌트는 질문과 다른 길 · 답과 금지 글자가 질문 · 힌트에 보이면 안 됨).

- **need / unfixed 칸**: 재료(또는 연 문서)로 더 나은 글을 쓸 수 있으면 쓴다. 문서는 `node data/pipeline/audit/recheck/page.mjs url "<주소>"` 로만 연다(검색 없음 · 재료의 sources 주소나 위키백과 문서 주소). 문장이 주장하는 것은 연 문서에 있어야 한다. 나아지지 않으면 원문을 둔다(parts 를 내지 않고 why 에 "원문 유지 — 까닭").
- **사실 확인 못 함(pending 장)**: factChecks.open 의 문장을 문서를 열어 확인한다. 확인되면 원문을 두고(state ready · why 에 인용). 확인 안 되면 그 문장을 들어내거나 확인된 사실로 바꾼 새 글을 낸다.
- **#8651**: 질문에 🇮🇹 가 더해졌으므로 해설의 이모지 풀이를 질문과 맞춘다.
- 새 글은 검수에서 걸린 흠(problems)을 되풀이하지 않는다. locked 칸은 그대로. 힌트는 "~니다", 질문은 "~일까요?"(이모지 문제는 원문 꼴), 해설은 150자 안팎.

출력(입력 카드 전부, 한 번에 저장): {"done":true,"rev":"r4","cards":[{"id":0,"state":"ready","why":"무엇을 왜 · 근거 인용 짧게","parts":{"hint":{"result":"closed","text":"…"}}}]}  — 바꾸지 않으면 parts 를 뺀다. 마지막 메시지는 한 줄(바꾼 장 수 · 원문 유지 장 수).
