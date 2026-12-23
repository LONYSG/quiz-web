# 크리스마스 특집 — 있는 카드 검토 (XMAS)

입력 `data/pipeline/audit/xmas-raw/existing-N.json`(실 DB 에서 읽은 카드). 실 DB 는 고치지 않는다. 출력 `data/pipeline/audit/xmas-raw/existing-N.review.json` 하나만 쓴다(임시 파일은 Temp · git 금지).

먼저 `data/pipeline/audit/recheck/r4/RULES-r4.md` 를 읽는다(흠 보는 눈). 카드마다:
1. 영상에 쓸 만한가: 해설에 이야기가 있나 · 크리스마스 특집에서 뜬금없지 않나 · `fit: "good" | "weak" | "no"`(까닭 한 줄).
2. 지금 글의 흠을 눈으로(질문 · 힌트 · 해설 · 정답 · 인정 답).
3. 사실을 다시: 문서를 `node data/pipeline/audit/recheck/page.mjs wiki "제목" 낱말` (enwiki · dict · url · search) 로 열어 해설 · 질문 · 힌트의 문장마다 맞음/틀림/못 찾음.
4. 흠이 있거나(틀림 · 못 찾음 · 힌트 약함 · 해설 빈약) 영상용으로 이야기가 더 필요하면 **고친 글 안**을 낸다. 영상 해설은: 이야기를 끝까지 · 한 줄기만 · 30초쯤(공백 빼고 150~300자) · "~습니다" · 연 문서의 사실만 · 널리 퍼진 설은 "이런 이야기도 전해집니다". 질문은 친절하게 "~일까요?" · 힌트는 보면 답이 떠오르는 핵심(글자 수 금지 · 정답 · 인정 답 글자 금지).
꼴:
{"done":true,"cards":[{"id":512,"fit":"good","fitWhy":"","grade":1,"facts":[{"at":"q|hint|exp","text":"...","v":"ok|wrong|unverified","url":"","quote":""}],"flaws":["..."],"fixed":{"question":"","hint":"","explanation":""}|null,"taste":"이 문제의 맛 한 줄","sources":[{"site":"","title":"","url":""}]}]}
grade 는 1(누구나)~5. 마지막 답은 두 줄.
