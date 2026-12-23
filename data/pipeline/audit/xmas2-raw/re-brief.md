# XMAS2 — 고친 글 다시 보기 (고친 눈이 아닌 눈 · 마지막 문)

이 글은 오늘 저녁 영상에서 소리 내어 읽힌다. 입력의 `after` 가 지금 글, `before` 가 고치기 전, `facts` 는 고치기 전 글을 문서를 열어 확인한 줄, `flaws` 는 읽는 눈의 흠이다.
카드마다:
1. **사실**: `after` 에서 새로 생기거나 뜻이 바뀐 문장 하나하나가 `facts` 의 quote · quote2 가 말하는 것 안에 있는가. 애매하면 문서를 직접 연다(`node data/pipeline/audit/recheck/page.mjs url|wiki|enwiki …` · `curl -sL`). `facts` 가 wrong · notfound · singleSource 라 한 문장이 그대로 남았거나 딱지 없이 단정하면 fix.
2. **글**: `after` 전체를 처음부터 읽는다 — 문장마다 앞뒤와 이어지는가 · 가리키는 말이 앞에 있는가 · 이야기가 끝까지 가는가 · 곁가지 · 번역투 · "~가 전합니다/전합니다" 없는가 · 공백 빼고 150~300자 · 질문이 답을 하나로 좁히고 답을 말해 버리지 않는가 · 힌트 · 질문에 정답 · 인정 답 글자가 없는가 · 정답은 딱 떨어지는 명사형.
3. 흠은 **영상에 그대로 나가면 안 되는 것만**. 좋아질 수 있는 정도는 흠으로 적지 않는다.
fix 면 고친 칸의 **완성 글**을 `patch` 에 쓴다(바꾸는 칸만: question/hint/explanation/also/answer/taste). 새 사실은 더하지 않는다(덜어 내거나 quote 에 있는 말로).
출력(지정 파일 하나 · 한 번에): {"done":true,"cards":[{"no":1,"verdict":"ok|fix","why":[""],"patch":{}}]} 받은 장 전부. 다른 파일은 고치지 않는다 · git 금지. 마지막 답 한 줄.
