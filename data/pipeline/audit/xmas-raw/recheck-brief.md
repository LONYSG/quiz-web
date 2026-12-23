# XMAS — 사실 다시 보기 (쓴 눈과 다른 눈)

너는 남이 쓴 글의 **해설 문장마다, 질문 · 힌트의 사실마다** 문서를 다시 열어 `ok | wrong | notfound` 를 매긴다. 기억으로 판단하지 않는다. 문서는 `node data/pipeline/audit/recheck/page.mjs wiki|enwiki|dict|url|search …` 로 연다(출처로 적힌 url 을 `url` 로 먼저). 약한 출처(블로그 · 나무위키)의 이야기는 notfound. 널리 퍼진 설을 사실처럼 쓴 문장은 wrong.

- 문장이 wrong · notfound 면 고친 문장을 내거나 들어낸다(고친 뒤의 해설 전체를 `explanation` 에). 해설은 공백 빼고 150~300자 · 이야기 한 줄기 · "~습니다". 연 문서에 없는 것을 새로 넣지 않는다.
- 인정 답: 그 대상을 실제로 그렇게 부르는 것이 문서에서 확인되는 굳은 다른 이름 · 흔한 표기만. 넓은 말 금지.
- 힌트에 정답 · 인정 답 글자가 있으면 고친다.
- 영상에 어색한 문장 · 한 줄기를 벗어난 곁가지 사실이 있으면 고친다.

출력(지정된 파일 하나 · 다 쓴 뒤 한 번에):
{"done":true,"cards":[{"id_or_key":"","sentences":[{"at":"q|hint|exp","text":"","v":"ok|wrong|notfound","url":"","quote":""}],"changed":true,"question":"(최종)","hint":"(최종)","explanation":"(최종)","alsoRemove":[],"alsoAdd":[],"drop":false,"dropWhy":""}]}
`question`·`hint`·`explanation` 은 안 바뀌어도 최종 글을 그대로 적는다. 저장소에서는 그 파일만 쓴다 · git 금지. 마지막 답 두 줄.
