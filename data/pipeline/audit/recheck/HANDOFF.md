# 다시 쓰기에 넘기는 재료(판 r3)

판정(13칸) → 가름(답의 범위 · 인정 답 확정) → 재료 → **이 꼴로** → 다시 쓰기. 한 줄이라도 비면 넘기지 않는다.

```json
{"rev":"r3","id":0,"hash":"base.json 의 hash(그사이 바뀌었나)","grade":1,"path":"대 > 중 > 소",
 "original":{"question":"","answer":"","also":[],"hint":"","explain":""},
 "answerScope":{"kind":"정답의 종류","mustDistinguish":["가를 이웃 답 — 무엇으로 가르나"],"finalAnswers":["대표","인정 답 — 더하고 뺀 뒤 확정된 것 전부"]},
 "purpose":"이 답을 알면 ___할 때 ___을 이해하거나 설명할 수 있다",
 "rewrite":["question","hint","explain"],"locked":["건드리지 않을 칸"],"protectedText":["그대로 둘 문장"],
 "issues":[{"field":"hint","code":"story","text":"문제 구절","why":"까닭","direction":"어느 재료로 어떻게"}],
 "facts":[{"id":"F1","role":"core|context|hint|explain|significance","text":"","certainty":"fact|legend|claim","sourceId":"S1"}],
 "sources":[{"id":"S1","url":"","evidence":"확인한 대목의 요지"}],
 "forbidden":["쓰면 안 되는 것 — 확인 못 한 주장 · 드러내면 안 되는 답 글자"]}
```

돌려받는 꼴:
```json
{"rev":"r3","id":0,"status":"written","question":"","hint":"","explain":"","usedFacts":{"question":["F1"],"hint":["F2"],"explain":["F3"]}}
{"rev":"r3","id":0,"status":"need","need":[{"kind":"needHint","why":"지금 재료로 왜 안 되는지","want":"어떤 사실"}]}
```

| 고칠 것 | 있어야 하는 재료 |
|---|---|
| 말투만 | 원문 사실 + 그 사실이 확인된 것인지 · 전승인지 · 누구의 말인지(`certainty`) |
| 힌트만 | 질문과 **다른 길**의 직접 단서 1개 이상(되도록 2) |
| 질문만 | 대표 사실 + 맥락 또는 가를 단서 1개 이상 |
| 해설만 | 원리 · 의의 · 차이 · 쓰임 가운데 1~2개 |
| 세 칸 다 | 대표 사실 + 맥락 + 힌트 연결 고리 + 해설 거리 1~2개 |
| 낯선 이름을 살림 | 위에 더해 그 이름이 왜 중요한가(`significance`) |

- 같은 말을 세 줄로 쪼갠 것은 재료 하나다. 세는 것은 줄 수가 아니라 **서로 다른 기억의 길**이다.
- `finalAnswers` 는 답의 범위와 인정 답 판정이 끝난 뒤에만 채운다(힌트를 쓴 뒤 인정 답이 늘면 답이 샌다).
- 글자 수 · 첫 글자 · 글자 조립 · 상품명은 힌트 재료로 넘기지 않는다(글자 수 자체에 뜻이 있을 때만).
- `need` 갈래: needCore(대표 사실) · needContext(쓰임 · 상황 · 가름) · needHint · needExplain · needScope(답의 범위 미정) · needSource(근거 모자람).
- 돌려보낼 때는 까닭과 쓸 재료를 같이: "번역 부분을 빼고 F3 의 쓰는 장면으로".
- 묶음 크기(시범에서 20장과 40장을 견준다): 말투 40~50 · 힌트만 30~40 · 질문 + 힌트 20~30 · 세 칸 15~20 · 범위가 얽힌 카드 10~15.
