# XMAS — 마지막 읽기 (고르는 사람에게 가기 직전)

먼저 `data/pipeline/audit/xmas-raw/recheck-brief.md`(사실 보는 법 · 문서 도구)와 judge-brief.md 의 2항(읽는 눈)을 읽는다. 입력의 글은 판정 뒤 gpt 가 한 번 고친 마지막 글이라 **고친 자리를 다시 본 눈이 아직 없다.**

카드마다:
1. 해설 · 질문 · 힌트의 문장을 출처(`sources` url 먼저 · `node data/pipeline/audit/recheck/page.mjs url|wiki|enwiki …`)와 대 본다. 틀림 · 못 찾음 문장은 고치거나 들어낸다. 널리 퍼진 설을 사실처럼 쓴 문장은 "이런 이야기도 전해집니다"로.
2. 읽는 눈: 질문이 한 번에 통하고 답이 하나인가 · 질문 · 힌트가 정답을 말하지 않는가 · 힌트에 정답/인정 답 글자 없음 · 해설이 앞뒤로 이어지고 150~300자(공백 빼고) · "~습니다" · 곁가지 없음 · `taste` 에 해설과 어긋난 말 없음.
3. 인정 답: 같은 대상을 실제로 그렇게 부르는 것만. 넓은 말은 뺀다.
4. **필요한 곳만** 고친다. 괜찮은 글은 그대로. 고쳐도 안 되는 카드(정답이 둘 · 핵심 사실이 안 선다)는 drop.
출력(지정 파일 · 한 번에): {"done":true,"cards":[{"key":"","changed":false,"question":"","hint":"","explanation":"","also":[],"taste":"","drop":false,"note":"고친 것/뺀 까닭 한 줄"}]} 받은 장 전부, question·hint·explanation·also·taste 는 안 바뀌어도 최종 글을 적는다. git 금지 · 저장소에서는 그 파일만. 마지막 답 두 줄.
