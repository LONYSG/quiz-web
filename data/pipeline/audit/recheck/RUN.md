# 묶음 하나를 돌리는 차례(판 r4 · G185 · docs/33 §7 · §8)

★ 2026-12-24 밤부터 7 · 9 의 다시 쓰기는 **gpt 가 아니라 Opus 하위 에이전트**(gpt 주간 한도 25% · 찬종). 방식 = `ai-out/briefs/_claude-쓰기.md`. 아래 표의 "gpt" 는 그렇게 읽는다.

모두 `data/pipeline/audit/recheck/` 에서. `M="node merge.mjs --set batch-002"`. 하위 에이전트에게는 `r4/role-*.md` 와 받은 입력 하나만 준다(`-key.json` · `seeded-*` · `gold-*` 는 주지 않는다).

| 차례 | 돌리는 것 | 나오는 것 → 누가 |
|---|---|---|
| 0 묶음 만들기 | `node pilot.mjs --set batch-002`(번호 차례로) | `r4/batch-002.json` · `batch-002/b-0N-1 · -2.json` |
| 1 가림 | Haiku `role-blind` | `out/b-0N-1 · -2.json` |
| 2 판정 입력 | `node pilot.mjs --set batch-002 --judge j-002-01 <1차 답 9개(쉼표)> <2차 답 9개>`(17번) | `in/j-002-NN.json` |
| 3 판정 둘 | Sonnet `role-judge` × 2 | `out/j-002-NN-A · -B.json` |
| 4 합치기 | `$M pair` | `in/fact · also · counter-NN` → Sonnet |
| 5 | `$M arb` | `in/arb-NN` → Opus `role-arbiter` |
| 6 닫기 | `$M close` | `closed.json` · `in/material-NN` → Sonnet `role-material` → `handoff-NN` |
| 7 다시 쓰기 | `node handoff-lint.mjs …` 앞뒤로 | gpt → `written-NN` |
| 8 검수 | `$M review` → 1차 → `$M review2` → 2차 | `in/review-NN-1 · -2` → Sonnet `role-review` |
| 9 되돌림 한 번 | (재료가 틀렸으면 `retry/fixes.json` 먼저) `$M retry` → gpt(`retry/rw-NN.md`) → `$M retry-review` → `$M retry-review2` | `retry/…` |
| 10 끝 | `$M final` · `$M report --gold` | `final.json` · 보고 숫자 |
| 11 싣기 | `load.mjs`(머리글) | GEN · 설계 |

고친 뒤 가림(`after1 · after2 · after-score`)은 docs/33 §8 에서 뺐다 — 도구만 남아 있다.

**동시 10개**(묶음 둘이 겹쳐 돌아도 합쳐서): 띄우기 전에 `node slots.mjs take batch-002 j-002-01-A …` → "띄움" 에 나온 것만 띄운다. 하나 끝날 때마다 `node slots.mjs next batch-002`(★ 제 묶음 이름을 붙인다 — G194)가 다음에 띄울 제 것을 준다. `take` 도 제 것만 띄운다 — 옆 줄의 몫을 꺼내지 않는다. 이름 없이 부르면 옛 방식(모든 묶음에서 꺼냄). 제 것이 줄에만 있고 도는 것이 없으면 몇 분 뒤 다시 `next batch-002`. 실패한 것은 `free`. 출력이 `out/<이름>.json` 이 아니면 길로 적는다(`retry/out/review-11-1`).

**받자마자 꼴 검사**: `node lint.mjs batch-002 j-002-01-A` — 걸린 자리만 같은 에이전트에게 돌려준다. 구실 글이 에이전트에게도 스스로 돌리라고 말한다. 검수도 된다(G190): `node lint.mjs batch-009 review-01-1 review-01-2` · 되돌림은 길로 `retry/out/review-21-1`.

묶음마다 폴더(`batch-NNN/`)와 이름(`j-NNN-…`)이 갈린다. 같이 쓰는 것은 `tmp/recheck/pages`(문서 저장 · 자물쇠 있음)와 `tmp/recheck/slots.json`(자물쇠 있음)뿐이다. 재료 · gpt 작업 파일을 `tmp/` 에 둘 때는 이름에 묶음 번호를 넣는다.

스스로 시험: `check.mjs --selftest` · `merge.test.mjs` · `handoff-lint.mjs --selftest` · `load.test.mjs`.

**구실 글(role-also · role-arbiter)을 고쳤으면**(G186): `RECHECK_ROOT` 를 새 자리로 두고 ① `merge.mjs --set regress7 pair` → Sonnet role-also → `arb` → Opus role-arbiter → `close` → `verify`(바뀌는 것 0 이어야 한다) ② `also-test.mjs make` → Sonnet → `merge.mjs --set also-test arb` → Opus → `close` → `also-test.mjs score`(금 낱말 + V172 가 뒤집은 것). 기대값은 에이전트에게 주지 않는다.

**싣기에서 걸린 장**(G186): 걸린 것만 빼고 나머지를 싣는다. 무엇이 빠졌는지는 "빠진 칸" 줄, ★ 는 꼭 고쳐야 하던 칸의 옛 글이 남은 것. 하나씩 빼도 안 풀리거나 남는 것이 없으면 "걸림".

**12-24 새 판(G189)**: 정답 꼴 칸(`name` 의 `phrase` · `coined`)이 들었다. 되돌리려면 `r4/prev-1223/` 의 일곱 파일을 제자리로. 정답 꼴 시험은 examples.json 의 `formTests` · 금은 `r4/gold-form.json`.

**base 가 둘이다(G189)**: 묶음 001~006 과 시험(also-test · regress7)은 `base.json`(12-23), 묶음 007 부터는 `base-1224.json` · `flags-1224.json`. 도구가 부른 줄의 묶음 이름(`batch-007` · 길 속의 `j-007-…`)을 보고 스스로 고른다. 묶음 이름이 안 든 길로 부를 때만 `RECHECK_BASE=1224` 를 앞에 붙인다(보기: `handoff-lint.mjs tmp/…/x.json`). 다시 뜨기: `base.sql` → `tmp/recheck/base-raw-<이름>.json` → `RECHECK_BASE=<이름> node base.mjs` → `RECHECK_BASE=<이름> node flags.mjs`.
007~014 의 금 다섯 가운데 하나는 정답 꼴 금(`r4/gold-form.json`)이고, 이미 쉬거나 고친 카드의 옛 글이다(`r4/sheet-1224.json`) — 싣기는 금을 건너뛴다.

**closure 의 답 목록은 합쳐진다(G190)**: `values.addAlso` · `removeAlso` 는 closed 의 것 위에 더해진다 — 손으로 옮겨 적지 않아도 잃지 않는다. closed 가 더하려던 답을 거두려면 `dropAlso`, closed 가 빼려던 답을 살리려면 `addAlso` 에 적는다. `answer` · `grade` · `cat` 은 그대로 덮는다. 띄어쓰기만 다른 대표 정답(스승의날 → 스승의 날)도 이제 실린다 — closure 에서 뺄 까닭이 없다.

**묶음 015~023(G191)**: `base-1225.json` · `flags-1225.json`(12-24 23:50 의 실 DB — 001~008 · k01 · 이름 바꾸기가 실린 글)을 읽는다. 도구가 묶음 번호로 스스로 고른다(007~014 는 그대로 1224). 015~021 = 400장 · 022 = 남은 374장 · 023 = 시범 · 금 · 보기로 써서 한 번도 실전 장으로 안 본 328장. 숨긴 것은 묶음마다 아홉(금 5 · 바꾼 사실 4) 그대로다. ★ 판정 묶음 수가 022 는 16개 · 023 은 14개다(나머지는 17개). 023 의 금 넷은 등급 4 장이고, 023 의 실전 장 가운데에는 앞 묶음에서 금으로 쓴 카드가 들어 있다(이번에는 진짜로 보고 싣는다). 고른 스크립트 = `../g191-raw/plan.mjs` · 확인 = `../g191-raw/check-batches.mjs`.

**묶음 024~032(G194 · 등급 4~5)**: `base-0101.json` · `flags-0101.json`(01-01 17:46 의 실 DB · 켜진 12,411장 — 001~021 · k01 · 이름 바꾸기 · G193 쉼이 실린 글)을 읽는다. 도구가 묶음 번호로 스스로 고른다(015~023 은 그대로 1225). 024~030 = 400장씩 · 031 = 376장 · 032 = 시범 · 금 · 보기로 써서 한 번도 실전 장으로 안 본 176장(12-23 의 쉼 후보 가운데 29장이 여기 있다). 숨긴 것은 묶음마다 아홉 그대로. ★ 판정 묶음 수가 031 은 16개 · 032 는 8개다(나머지는 17개). 금 가운데 글이 바뀐 것은 금을 정한 때의 옛 글을 끼웠다(`r4/sheet-0101.json`) — 싣지 않는다. 바꾼 사실 36장은 등급 3 이 거의 다다(등급 4~5 의 본 장이 적어서). 고른 스크립트 = `../g194-raw/plan.mjs` · 확인 = `../g194-raw/check-batches.mjs`.
