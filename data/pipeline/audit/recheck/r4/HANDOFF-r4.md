# 다시 쓰기에 넘기는 재료(판 r4)

두 판정 → 합치기 → 사실 전담 · 확인 줄 → 가름 → **재료(이 꼴)** → 다시 쓰기(gpt) → 고친 글 검수. 한 줄이라도 비면 넘기지 않는다. 넘기기 전에 `node data/pipeline/audit/recheck/handoff-lint.mjs <파일>`.

파일 = `{"done":true,"rev":"r4","batch":"handoff-01","cards":[ … ]}`

```json
{"rev":"r4","id":0,"hash":"base.json 의 hash(그사이 바뀌었나)","grade":1,"path":"대 > 중 > 소",
 "original":{"question":"","answer":"","also":[],"hint":"","explain":""},
 "answerScope":{"kind":"정답의 종류","mustDistinguish":["가를 이웃 답 — 무엇으로 가르나"],"finalAnswers":["대표","인정 답 — 넣고 뺀 뒤 확정된 것 전부"]},
 "purpose":"이 답을 알면 ___할 때 ___을 이해하거나 설명할 수 있다",
 "rewrite":["hint"],"oneSided":["hint"],"mustChange":[],
 "locked":[{"field":"question","keepsWhat":"이 칸이 이미 말하는 정보와 장면 — 새 글이 가져가지 않는다"},{"field":"explain","keepsWhat":"…"}],
 "protectedText":["그대로 둘 문장"],
 "issues":[{"field":"hint","code":"story","text":"문제 구절","why":"까닭","direction":"어느 재료로 어떻게(추천 — 문장이 아니다)","uses":["F2"]}],
 "facts":[{"id":"F1","role":"core|context|hint|explain|significance","text":"사실 한 문장",
   "scope":{"who":"누구 · 무엇에게 맞는 말인가","limit":"어디까지 — 시대 · 지역 · 일부/전부 · 한 연구"},
   "certainty":"fact|legend|claim|estimate",
   "causal":"없음 | 문서가 말한 까닭을 그대로 한 줄",
   "sourceId":"S1"}],
 "sources":[{"id":"S1","url":"","quote":"확인한 대목 그대로"}],
 "forbidden":{"words":["드러내면 안 되는 글자"],"paraphrase":["글자를 피하면서 뜻을 그대로 주는 풀이"],"claims":["확인 못 해 쓰면 안 되는 주장"]},
 "short":["재료가 모자란 칸과 무엇이 모자란지"]}
```

| 칸 | 새로 생긴 까닭 |
|---|---|
| `facts[].scope` · `certainty` · `causal` | 재료의 낱말을 썼다고 그 문장이 새로 주장하는 것까지 허락된 것은 아니다. `causal` 이 "없음"이면 "때문에 · 그래서 · 덕분에"로 잇지 않는다 |
| `forbidden.paraphrase` | 정답의 글자를 비켜 가며 뜻을 옮긴 힌트는 답을 준 것과 같다 |
| `locked[].keepsWhat` | 잠근 칸을 그대로 두면서 그 칸의 몫을 빼앗지 않게 |
| `issues[].uses` | 추천이 어느 재료에 기대는지. 번호가 없는 추천은 넘기지 않는다 |
| `oneSided` · `mustChange` | 한쪽 눈만 흠이라 한 칸(원문이 멀쩡할 수 있다) · 틀린 사실이나 샌 답이라 꼭 바꿀 칸 |

돌려받는 꼴 — `usedFacts` 는 **문장마다**(문장 차례대로 · 그 문장이 기댄 재료 번호 전부):
```json
{"rev":"r4","id":0,"status":"written","hint":"새 글","usedFacts":{"hint":[{"s":"첫 문장 그대로","f":["F2"]},{"s":"둘째 문장 그대로","f":["F2","F3"]}]}}
{"rev":"r4","id":0,"status":"need","need":[{"kind":"needHint","field":"hint","why":"지금 재료로 왜 안 되는지","want":"어떤 사실이 있으면 되는지"}]}
```

| 고칠 것 | 있어야 하는 재료 |
|---|---|
| 말투만 | 원문 사실 + `certainty`(확인된 것 · 전승 · 누구의 말) |
| 힌트만 | 질문과 **다른 길**의 직접 단서 1개 이상(되도록 2) |
| 질문만 | 대표 사실 + 맥락 또는 가를 단서 1개 이상 |
| 해설만 | 원리 · 의의 · 차이 · 쓰임 가운데 1~2개 |
| 세 칸 다 | 대표 사실 + 맥락 + 힌트 연결 고리 + 해설 거리 1~2개 |
| 낯선 이름을 살림 | 위에 더해 그 이름이 왜 중요한가(`significance`) |

- 같은 말을 세 줄로 쪼갠 것은 재료 하나다. 세는 것은 줄 수가 아니라 **서로 다른 기억의 길**이다.
- `finalAnswers` 는 가름이 끝난 뒤의 것(`closed.json`)을 그대로 옮긴다. 힌트를 쓴 뒤 인정 답이 늘면 답이 샌다.
- 글자 수 · 첫 글자 · 글자 조립 · 상품명은 힌트 재료로 넘기지 않는다(글자 수는 그 수 자체에 뜻이 있을 때만).
- `need` 갈래: needCore(대표 사실) · needContext(쓰임 · 상황 · 가름) · needHint · needExplain · needScope(답의 범위 미정) · needSource(근거 모자람) · **needDirection(추천이 인정 답 · 피할 말 · 잠근 칸과 부딪침)**.
- 돌려보낼 때는 까닭과 쓸 재료를 같이: "번역 부분을 빼고 F3 의 쓰는 장면으로".
- 묶음 크기: 말투 40~50 · 힌트만 30~40 · 질문 + 힌트 20~30 · 세 칸 15~20 · 범위가 얽힌 카드 10~15.
- 일부러 사실을 바꾼 시험 카드는 넘기지 않는다(`merge.mjs close` 가 만든 재료 목록에서 재료를 챙기기 전에 뺀다).
