import fs from 'node:fs';
const R = (p) => JSON.parse(fs.readFileSync(p, 'utf8').replace(/^﻿/, ''));
const inp = R('web-desk/tone/보낼것/새카드-고침-28.json').items;
const out = new Map(R('web-desk/tone/받은것/새카드-고침-28.json').cards.map((c) => [c.key, c]));
const prev = new Map(R('data/pipeline/audit/v146-newcards.json').cards.map((c) => [c.key, c]));
const bl = { n15063: { A: ['민회(에클레시아)', [], 'match'], B: ['에클레시아(민회)', [], 'match'] }, n15126: { A: ['수륙재', ['시식회'], 'match'], B: ['수륙재(水陸齋)', ['아귀 시식(施食)', '우란분재'], 'match'] } };
// 이 창이 매긴 질문 바뀐 장의 등급 · 알가치(판정자 없이 이 창이 읽고 매김)
const RE = { n15063: { grade: 4, gradeWhy: '4 — 질문이 고대 아테네 시민 총회의 표결이라고 직접 말해 이름만 떠올리면 됨(전 판 4 와 같음)', worth: 2, worthKind: '개념', worthWhy: '민주정 교양 개념' }, n15126: { grade: 4, gradeWhy: '4 — 질문에 물과 뭍(水陸)이 들어 이름 뜻으로 가까워짐(전 판 5 → 한 단계 쉬워짐)', worth: 2, worthKind: '유래', worthWhy: '조선 불교 의례' } };
const NOTE = {
  n15041: { fixed: [['hint', '협회 이름의 인공지능이 빠지고 "미국의 관련 학회"로 — 인정 답 낱말 없음 · 게이트 통과']], note: '새 힌트가 질문 · 해설과 다른 사실(1984년 회의에서 처음 등장)이라 흠 없음. "관련 학회"가 조금 뭉툭하나 읽힘.' },
  n15045: { fixed: [['explanation', '첫 문장이 시나리오(클립 목표 · 지구 자원)를 한 구절로 먼저 말하고 보스트롬이 예측이 아니라 위험을 보이려 했다고 끝맺음 — story2 quote 그대로']], note: '앞 판이 "이 시나리오"의 풀이를 요구해 생긴 첫 문장이 질문의 시나리오를 한 번 다시 말한다(약한 repeat · 해설만 읽어 서려면 불가피) — ok + note.', weak: [{ field: 'explanation', kind: 'repeat', why: '첫 문장이 질문의 시나리오를 되풀이(앞 판이 요구한 form 풀이의 대가) — fix 까지는 아님' }] },
  n15063: { fixed: [['question', '질문이 일화(광장 · 회의장)에서 core(고대 아테네 시민 총회) + 표결로 바뀜 · 해설의 일화와 겹치지 않음'], ['hint', '표결 방식(돌멩이 · 깨진 도기 조각)으로 — hintIdea 그대로']], note: '질문이 "고대 아테네"로 좁혀져 "민회"도 맞는 답이 됐다(블라인드 A 의 첫 답이 "민회(에클레시아)"). 그런데 V146 권고로 인정 답에서 "민회"를 뺐으니 **"민회"만 쓴 사람이 틀림으로 채점될 수 있다** → 인정 답에 "민회"를 되돌릴지 설계가 정할 것(질문이 아테네로 좁아졌으니 로마 민회와는 안 섞임). 한국어 위키 "민회"는 지금 다른 문서.' },
  n15066: { fixed: [['hint', '힌트가 마르크스가 변증법을 역사에 적용하며 사회 · 물질 조건을 강조했다(story2 quote)로 바뀜 — 질문과 다른 사실']], note: '힌트가 정답을 좁히는 힘은 약하나(헤겔 · 마르크스 계보) 되풀이는 아님. 해설 둘째 문장은 그대로.' },
  n15090: { fixed: [['explanation', '"파괴적 기술이라는 말을 처음 쓴 클레이턴 크리스텐슨"으로 사람 풀이가 붙고 고객에 집중하라는 조언이 거꾸로 작용한다는 결론으로 끝맺음']], note: '조지프 바워는 풀이 없이 "함께 쓴"으로만 나온다(공저자 정도라 읽힘). 마지막 문장("기존 고객의 요구에만 집중하면 새 시장이나 저가 시장에서 시작되는 변화를 놓칠 수 있다")은 story2 결론 + core 를 이은 풀이 — 뜻은 안 달라지나 한 quote 에 그대로 있지는 않음(ok + note).' },
  n15102: { fixed: [['explanation', '"우라늄-235와 달리"로 바로잡음(story1 quote "달리") · 질문과 되풀이되던 둘째 문장 삭제']], note: '해설이 한 문장으로 줄어 이야기가 끝맺지 않는다(토륨-232 는 혼자서는 안 된다에서 멈춤 · story2 한 달가량 붕괴 · story3 시험 가동은 힌트가 이미 씀) — 새 흠이라기보다 약함. ok + note(필요하면 설계가 한 줄 보강).', weak: [{ field: 'explanation', kind: 'form', why: '해설 한 문장 · 끝맺음 약함(질문 · 힌트와 함께 읽으면 섬)' }] },
  n15126: { fixed: [['question', '질문에 물과 뭍(core quote 의 "물과 육지") 단서가 들어 시식 · 우란분재와 갈림']], note: '블라인드: 질문만 → 수륙재(다른 후보 시식회 · mid) · 질문+힌트 → 수륙재(水陸齋)(다른 후보 아귀 시식 · 우란분재 · mid) — V146 의 시식 · 우란분절로 감 → 수륙재로 고쳐짐. "물과 뭍"이 이름(水陸)의 뜻이라 쉬워짐(등급 5 → 4). 해설 · 힌트는 그대로.' },
  n15062: { fixed: [['hint', '"의회" → "국회의원들"로 — 게이트 통과 · story2 quote(연방의회 246명)와 뜻 같음']], note: '"국회의원들"은 스위스 연방의회 의원의 풀어 씀(힌트만 읽으면 스위스 의회라는 풀이는 약함). 질문 · 해설 글자 그대로(기계).' },
  n15083: { fixed: [['hint', '"의료기관" → "병원과 요양원 등"으로 — 게이트 통과 · hintIdea quote(hospitals · nursing homes)와 같음']], note: '질문 · 해설 글자 그대로(기계). 새 힌트에 정답 · 인정 답 조각 없음.' },
};
const cards = [];
for (const it of inp) {
  const g = out.get(it.key);
  const p = prev.get(it.key);
  const N = NOTE[it.key];
  const qc = !!RE[it.key];
  const changedOk = it.hintOnly ? JSON.stringify(g.changed) === '["hint"]' : true;
  const gr = qc ? RE[it.key] : { grade: p.grade, gradeWhy: p.gradeWhy, worth: p.worth, worthKind: p.worthKind, worthWhy: p.worthWhy };
  const b = bl[it.key];
  cards.push({
    key: it.key, status: g.status, changed: g.changed, gptNote: g.note || '', verdict: 'ok', advice: N.note.startsWith('질문이') && it.key === 'n15063' ? '인정 답 "민회" 되돌리기 검토' : '', fixed: true,
    pointed: it.fixes.map((f) => ({ field: f.field, fixed: true, note: N.fixed.filter((x) => x[0] === f.field).map((x) => x[1]).join(' / ') || '고쳐짐' })),
    newFlaws: N.weak || [], unsureLines: [], note: N.note,
    unchangedCheck: 'changed 밖 칸 그대로(기계 · 이상 0 · p2-unchanged)' + (it.hintOnly ? ` · hintOnly: changed=${JSON.stringify(g.changed)}${changedOk ? ' 힌트만' : ' ★ 힌트 밖도 바뀜'}` : ''),
    again: !!it.again, hintOnly: !!it.hintOnly, questionChanged: qc, hintGate: [],
    grade: gr.grade, gradeWhy: gr.gradeWhy, worth: gr.worth, worthKind: gr.worthKind, worthWhy: gr.worthWhy, carried: !qc,
    blindAnswer: b ? b.A[0] : null, blindOthers: b ? b.A[1] : [], blindAnswerWithHint: b ? b.B[0] : null, blindOthersWithHint: b ? b.B[1] : [], blindClass: b ? b.A[2] : null, blindClassWithHint: b ? b.B[2] : null,
    answer: { main: g.answer, also: g.also, spelling: p.answer.spelling, note: '' }, smallName: false,
  });
}
const counts = { ready: cards.length, ok: cards.filter((c) => c.verdict === 'ok').length, fix: 0, need: 0 };
const json = { done: true, note: '고침-28 9장(ready 9) — 앞 판이 짚은 흠이 고쳐졌는지 전·후 글 대조(이 창이 읽음) · 질문을 고친 2장(n15063 · n15126)은 블라인드 haiku(질문만 · 질문+힌트) · 그 2장 등급 · 알가치는 이 창이 다시 매김 · changed 밖 칸 글자 대조(기계) · 힌트 게이트(checkHint) 9장 막힘 0', counts, cards };
fs.writeFileSync('data/pipeline/audit/v148-fix28.json', JSON.stringify(json, null, 1));
console.log(counts, cards.map((c) => c.key + (c.hintOnly ? '(h)' : '') + ':' + c.unchangedCheck.slice(-30)).join('\n'));
