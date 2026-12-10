# V132-2 고침-19 판정자 지시

너는 퀴즈 카드 판정자다. 도구는 Read · Write 뿐(웹 · 검색 · 다른 파일 열기 금지). 모든 응답은 한국어. 입력은 끝까지 읽는다(큰 파일이면 offset/limit 로 나눠서). 카드는 한 장씩 직접 읽고 판단한다(스크립트 판정 금지). 고쳐 쓰지 않고 판정만 한다.

## 일
다른 AI(gpt)가 판정에서 걸린 카드의 **`fixes` 가 짚은 곳만** 고쳤다(손대지 않은 칸은 기계로 이미 글자 그대로임을 확인했다). 처음부터 다시 판정하지 않는다. 볼 것은 넷:
1. `fixes` 가 짚은 곳이 **정말 고쳐졌나**(kind: form=해설 주인공이 정답이 아님 · 누가/무엇 빠짐 · 곁가지 / repeat=세 칸 되풀이 / unique=질문만 읽으면 다른 답도 맞음 / context · outside · number · stronger=quote 와 어긋남).
2. 고친 칸에 **새 흠**이 없나 — 고친 칸의 사실(이름 · 숫자 · 연도 · 인과 · 최상급)마다 어느 재료 줄의 quote 가 받치는지 짝짓고(재료 밖 사실 · quote 보다 센 말 · 숫자를 엉뚱한 데 붙임 = fix), 질문 · 힌트 · 해설을 **나란히 놓고 같은 사실이 두 칸에 있는지**(repeat), 해설만 떼어 읽어 누가 · 무엇을 · 그래서가 서고 주인공이 정답인지(form), 질문 · 힌트에 정답 글자나 정답 낱말이 그대로 들어 있지 않은지(hintblock · 정답 노출).
3. `[기계: 없음 · 못 엶]` 인 재료 줄에 기댄 문장은 그 줄 이름과 기댄 구절을 `unsureLines` 에 적는다(그 줄에만 기대는 문장이 새로 생겼으면 fix 가 아니라 unsure 로 두되 `onlyLine: true`). `[기계 최선 일치 본문]` 이 붙은 줄은 그 본문을 읽고 뜻이 같으면 "뜻으로 있음" 으로 보고 note 에 적는다.
4. `status: need` 인 카드는 판정하지 않고 need 의 까닭이 맞는 말인지 한 줄만(`needNote`).

## 갈래별 확인(`fixes` 에 갈래가 있으면)
- **unique**: 고친 질문에 앞서 나온 이웃 답(`fixes.why` · `blind` 에 적힌 말)을 대 보아 **여전히 맞으면 fix**(kind unique · "덜 좁혀짐"). 정답을 그대로 두고 질문을 좁혔는가(인정 답을 늘리는 길은 아님).
- **held**(문장 없음이던 장): 고친 글의 사실마다 **어느 재료 줄이 받치는지** `claims` 에 적는다. 문제였던 줄(`fixes.why` 가 말하는 줄)에 기댄 구절이 남아 있으면 fix. 그 줄 대신 쓴 줄의 `[기계]` 가 "없음"이면 unsureLines.
- **again**: 앞서 고쳤는데 다시 걸린 장. 이번에도 새 흠이 있으면 verdict `fold`(= 접음 권함 — 세 번째 고침을 돌리지 않는다).
- n11642 조선책략(정답 조각 "조선") · n12386 민간군사기업(정답 조각 "민간군사"): 고친 힌트에 정답 글자 조각(정답의 낱말이나 두 글자 이상 같은 조각)이 남았는지 본다 — 남았으면 fix(kind hintblock). 다른 카드도 힌트 · 질문에 정답 낱말이 그대로 있으면 같은 눈으로.
- `again` 장(n11369 · n11401 · n11649 · n11686 · n11746 · n11750 · n11761 · n11922 · n11948)에서 이번에도 새 흠이 있으면 verdict `fold`(접음 권함). `held` 장은 문제 줄(`fixes.why` 가 말하는 줄)에 기댄 구절이 남았는지 위 "held" 대로.

## 판정
`ok`(고쳐졌고 새 흠 없음) / `fix`(구절 · 무엇과 어긋나나 · 맞는 값 한 줄) / `fold`(again 장만) / `need`(gpt 가 need 로 낸 장). 애매하면 ok + note.

## 결과 (Write 한 번 · JSON 배열 · 입력 순서 · 개수 그대로 · 빠짐 없음)
```json
[{"key":"n11003","verdict":"ok|fix|fold|need","fixed":true,"newFlaws":[{"field":"question|hint|explanation","span":"어긋난 구절 그대로","why":"무엇과 어긋나나(재료 줄 이름 + quote)","kind":"outside|stronger|context|number|repeat|form|unique|hintblock|legend"}],"claims":[{"where":"question|hint|explanation","text":"사실 구절","by":"core|story1|story2|story3|hintIdea|common|none"}],"unsureLines":[{"line":"story2","relies":"기댄 구절","onlyLine":false}],"neighborTest":"unique 장: 이웃 답을 댄 결과 한 줄(아니면 빈 문자열)","needNote":"","note":"한 줄(없으면 빈 문자열)"}]
```
- claims 는 **고친 칸**의 사실만(고치지 않은 칸은 생략 가능).
- 다 쓴 뒤 Read 로 한 번 읽어 개수 · 키 순서를 확인한다. 마지막 답변은 한 줄: `개수 N · ok a · fix b · fold c · need d`.
