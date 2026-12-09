// web-desk/newq — 조각 새 방식(2026-11-27 · 찬종 고름): 조각 하나 = 소분류 2개 + 그 칸에 이미 있는 정답을 조각 안에
//   까닭: 대분류 단위 조각은 web 이 대표 개념부터 떠올려 후보 320개 중 300개가 겹쳤다(32~41). 8,524줄 목록은 web 이 다 대조 못 한다.
//   node web-desk/newq/_도구/_build2.mjs --plan <plan.json>   plan = [{ "nn": "43", "lane": "easy", "grade": 1, "subs": ["대 > 중 > 소", "…"] }, …]
//   node web-desk/newq/_도구/_build2.mjs --sparse [N]          빈 소분류 N개(기본 40)를 활성 정답 수 적은 차례로 찍기(고를 때 보기)
//   DB 는 읽기만(quizweb · 활성 + 꺼진 것). 결과 파일(받은것/결과-NN.json)은 없을 때만 빈 채로 만든다. _check.mjs 는 그대로(새재료-(59+NN)).
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
const D = 'C:/work/quiz-web/';
const H = D + 'web-desk/newq/';
import { psql } from './_db.mjs'; // ★ 12-06 실 DB(ssh) — 5434 는 11-30 사본
const arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : (process.argv[i + 1] ?? ''); };

const rows = psql(`select g.name_ko, m.name_ko, s.name_ko, q.is_active, q.display_answer
  from categories s join categories m on m.id = s.parent_id join categories g on g.id = m.parent_id
  left join questions q on q.category_id = s.id where s.level = 3 order by 1, 2, 3, q.display_answer;`).split('\n');
const subs = new Map(); // "대 > 중 > 소" → { act, answers[] }
for (const l of rows) {
  const [g, m, s, act, ans] = l.split('\t'); const k = `${g} > ${m} > ${s}`;
  const o = subs.get(k) || { act: 0, answers: [] }; if (act === 't') o.act++; if (ans) o.answers.push(ans + (act === 't' ? '' : '(꺼짐)')); subs.set(k, o);
}

// 아직 DB 에 없는 새재료(sub 가 적힌 것 · 조각 43 부터)도 그 칸의 목록에 — 시범 칸을 다시 팔 때 같은 것을 또 내지 않게
const T = D + 'web-desk/tone/보낼것/';
for (const f of readdirSync(T).filter((f) => /^새재료-\d+\.json$/.test(f))) {
  let j; try { j = JSON.parse(readFileSync(T + f, 'utf8')); } catch { continue; }
  for (const it of j.items || []) {
    if (!it.sub) continue; const k = `${it.major} > ${it.mid} > ${it.sub}`; const o = subs.get(k); if (o) o.answers.push(it.answer + '(새 카드 대기)');
  }
}

if (process.argv.includes('--sparse')) {
  const N = +(arg('--sparse') || 40) || 40;
  for (const [k, o] of [...subs].sort((a, b) => a[1].act - b[1].act).slice(0, N)) console.log(`${String(o.act).padStart(3)}  ${k}`);
  process.exit(0);
}

const plan = JSON.parse(readFileSync(arg('--plan'), 'utf8'));
const GRADE = { 1: '쉬움(등급 1) — 친구들 대부분이 들어 봤거나, 들으면 "아 그거!" 하는 것', 4: '어려움(등급 4)', 5: '어려움(등급 5)',
  2: '쉬움(등급 2) — 퀴즈에 익숙하지 않은 20~30대도 10초 안에 대부분 맞힌다(이름이 한 번 생각나야 하는 정도 · docs/19)',
  3: '보통(등급 3) — 퀴즈 좋아하는 대졸 넷이 힌트를 보고 맞히는 일이 많다(방 정답률 45~70% · 교과 · 뉴스에서 본 낱말 · docs/19)' };
const LANE = { 1: 'easy', 2: 'easy', 3: 'mid', 4: 'hard', 5: 'hard' };
for (const p of plan) {
  const key = 6001 + (+p.nn - 1) * 20; const per = p.per || 10;
  if (per > 20) throw new Error('한 조각 20 까지(key 칸이 20)');
  const parts = p.subs.map((k) => { const o = subs.get(k); if (!o) throw new Error(`없는 소분류: ${k}`); return [k, o]; });
  const majs = new Set(parts.map(([k]) => k.split(' > ')[0]));
  const t = `조각 ${p.nn} — 새 문항 재료 ${per}개(지시서대로 · chunk = "${p.nn}") · ★ 새 방식: 소분류 두 칸만 판다
- 길: ${GRADE[p.grade]} · "lane": "${p.lane || LANE[p.grade]}" · "grade": ${p.grade}
- 칸(이 두 소분류에서만 · 반씩 비슷하게):
${parts.map(([k, o]) => `  · ${k}  (지금 게임에 ${o.act}개)`).join('\n')}
- "major" = 칸의 첫 이름 · "mid" = 둘째 이름 · ★ "sub" = 셋째 이름(소분류)을 재료마다 더 적는다.
- key: n${key} 부터 차례로(n${key}, n${key + 1}, …)
- ★ 이 칸에 이미 있는 정답 — 이것과 같은 대상(다른 표기 · 영어 이름 포함)은 만들지 않는다. 프로젝트의 "_있는정답.txt"(전체 목록)도 그대로 피한다.
${parts.map(([k, o]) => `  · ${k.split(' > ')[2]}: ${o.answers.length ? o.answers.join(' · ') : '(없음)'}`).join('\n')}
- ★ 같은 꼴을 여럿 내지 않는다 — 예: "아카데미 ○○상" 다섯 · "○○선(배)" 넷처럼 이름만 바꾼 정답은 한 칸에 하나만(조각 67 에서 아카데미 상 다섯이 나왔다 · 문제가 다 비슷해진다).
- ★ (12-01 새 규칙 · 지시서 v1.5) 널리 알려진 '설'(유래설 · 일화 · 속설 · 전해 오는 이야기)은 버리지 않는다 — story 줄에 "legend": true 를 붙여 낸다. 설 줄의 출처는 그 이야기가 실제로 돌고 있음을 보여 주는 페이지 하나면 된다(언론 칼럼 · 잡지 · 기관 · 회사 소개 글 · 블로그도 됨 · quote 는 연 페이지의 문장 그대로). 사실이 아니라고 밝혀진 설이면 그 사실도 한 줄 더(이쪽은 확실한 출처). core(질문이 물을 사실)와 정답은 지금처럼 확실한 출처로 잡고, 설을 core 로 삼지 않는다. 지어낸 이야기 · 살아 있는 사람에 대한 뜬소문은 설이 아니다.
- ★ (12-07 새 규칙 · 지시서 v1.7) 재료 하나에는 core 말고 **서로 다른 사실이 적어도 세 줄**(hintIdea 한 줄 + story 두 줄 이상 · 같은 말을 바꿔 두 줄로 내지 않는다 · core 와 같은 말 다시 쓰지 않는다). 문서 하나에 한 줄뿐이면 문서를 하나 더 열고, 그래도 세 줄이 안 모이면 그 후보는 버리고 다음 후보로. 뒷이야기를 요구하는 것은 아니다 — 뜻 · 쓰임 · 유래 · 이름의 까닭 · 언제 누가 · 그래서 어떻게 됐나 가운데 서로 다른 것이면 된다.
- ★ (12-08 새 규칙 · 지시서 v1.8) quote 는 **그 주소의 페이지를 직접 열어 읽은 글에서만** 복사한다 — 검색 결과 목록에 보인 글 조각은 쓰지 않는다. 페이지를 못 열어 검색 결과 글밖에 못 봤으면 그 줄에 "snippet": true 를 적고(core 는 snippet 으로 내지 않는다 — 그 후보는 버린다), 페이지 읽기가 아예 안 되는 채팅이면 재료를 만들지 말고 "페이지 읽기 안 됨"이라고만 답한다.
- ★ (12-09 새 규칙 · 지시서 v1.9) **브라우저 확장(Claude in Chrome)이 연결돼 있으면 문서는 반드시 그 브라우저로 직접 열어 읽는다** — 먼저 브라우저를 쓸 수 있는지 확인하고, 쓸 수 있으면 검색 결과 글이나 다른 가져오기 도구로 대신하지 않는다. 브라우저가 없을 때만 다른 방법으로 열고, 결과 JSON 의 "note" 맨 앞에 "브라우저: 씀" 또는 "브라우저: 못 씀(까닭)" 을 적는다.
- ★ (12-01) 사람 이름은 정답으로 삼지 않는다 — 교과서에 나오거나 누구나 아는 사람(미켈란젤로 · 뉴턴 · 아인슈타인 · 마이클 잭슨 급)만 예외다. 사람이 재미있으면 그 사람이 만든 것 · 한 일 · 남긴 개념을 정답으로 잡는다.
- 칸이 좁아도 기준은 그대로다: 어려운 것은 이름을 몰라도 "오~ 이런 개념이" 하는 배울 가치가 있는 것 — 자잘한 사람 이름 · 작은 지명 · 마니아만 아는 것은 내지 않는다. 쉬운 것은 정말 널리 아는 것만. 모자라면 ${per}개를 못 채워도 된다.${per > 10 ? ' 길어서 끊기면 "남은 개수: N" 으로 멈춘다(지시서 8절) — "계속" 하면 이어 쓴다.' : ''}
`;
  // ★ 12-02 시범(찬종 고름): plan 에 "cand": "<번호>" 가 있으면 _cand.mjs 가 거른 후보 목록을 붙인다 — web 은 떠올리지 않고 여기서 고른다
  let c = '';
  if (p.cand) {
    const g = JSON.parse(readFileSync(H + `_도구/후보/거름-${p.cand}.json`, 'utf8'));
    c = `- ★★ 시범(새 방식): **아래 후보 목록에서 골라** 재료를 찾는다. 후보는 이미 게임에 있는 정답 · 대기 중인 재료와 기계로 대조해 같은 것을 지운 목록이다 — 새로 떠올려 겹치는지 대 보는 수고는 하지 않아도 된다.
  · 기준(배울 가치 · 사람 이름 아님 · 출처가 잡히는 것)에 맞는 것만 고른다. 목록이 모두 마땅치 않으면 목록 밖에서 골라도 되지만, 그때는 _있는정답.txt 대조를 지금처럼 한다.
  · "비슷한 이름 있음" 표시가 붙은 후보는 그 이름과 **같은 대상이면 버리고**, 다른 대상이면 써도 된다.
  · 결과 JSON 맨 위 "dropped" 에 지금처럼 버린 수를 적고, 더해 "fromList": 목록에서 고른 수 · "offList": 목록 밖에서 고른 수 를 적는다.
${p.subs.map((k) => [k.split(' > ')[2], g.subs[k] || g.subs[k.split(' > ')[2]]]).map(([s, o]) => { if (!o) throw new Error(`후보 없음: ${s}`); return [s, o]; }).map(([s, o]) => `  · ${s} 후보 ${o.keep.length}: ${o.keep.map((x) => x.name + (x.near ? `(비슷한 이름 있음: ${[...new Set(x.near.map((s) => s.replace(/^.*\((.*)\)$/, '$1')))].join(', ')})` : '')).join(' · ')}`).join('\n')}
`;
  }
  writeFileSync(H + `보낼것/조각-${p.nn}.txt`, t + c);
  if (!existsSync(H + `받은것/결과-${p.nn}.json`)) writeFileSync(H + `받은것/결과-${p.nn}.json`, '');
  console.log(`조각-${p.nn} · ${p.lane} ${p.grade} · ${parts.map(([k, o]) => `${k.split(' > ')[2]}(${o.act})`).join(' + ')} · 대분류 ${[...majs].join('/')}`);
}
