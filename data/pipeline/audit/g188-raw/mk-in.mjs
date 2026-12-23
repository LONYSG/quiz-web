// 재료 담당 · 인정 답 눈에게 줄 입력
import fs from 'node:fs'; import { J } from './gate.mjs';
const all = J('tmp/g188/all.json').rows, m = new Map(all.map((r) => [r.id, r])), F = new Map(J('data/pipeline/audit/g187-answer-form.json').cards.map((c) => [c.id, c])), D = 'data/pipeline/audit/recheck/batch-001/', C = new Map(J(D + 'closed.json').cards.map((c) => [c.id, c])), Z = new Map(J(D + 'closure.json').cards.map((c) => [c.id, c])), N = new Map(J(D + 'final.json').cards.map((c) => [c.id, c]));
const card = (id, x) => { const r = m.get(id); return { id, a: r.a, also: r.also, q: r.q, h: r.hint, e: r.exp, ...x }; };
const nm = (id, more = {}) => { const f = F.get(id); return card(id, { ask: 'name', to: f.later.to, qIdea: f.later.qfix, before: f.why, ...more }); };
const left = (id, ...p) => card(id, { ask: p.join(' · '), why: p.map((k) => ({ part: k, flaw: (C.get(id).rewrite ?? []).filter((x) => x.part === k).flatMap((x) => x.issues.map((i) => i.why)), stuck: (Z.get(id)?.parts?.[k] ?? N.get(id)?.parts?.[k])?.why })) });
const G = {
  1: [9053, 9554, 9558, 10352, 10359, 10621, 10675].map((i) => nm(i)),
  2: [...[10694, 10762, 10796, 10798, 10941, 10962].map((i) => nm(i)),
    card(900, { ask: 'name · question · fact', to: '찬물', why: '정답이 구절이라 쉬게 한 장이다. "작은 화상 · 얼음 대신 · 약 20분"의 처치를 우리나라 공공기관 · 병원 글이 무엇으로 식히라고 하는지(찬물 · 수돗물 · 시원한 물 · 미지근한 물) 그대로 적는다. 얼음을 대지 말라는 까닭도. 사람들이 낼 만한 답 가운데 받아야 할 것(수돗물 등)도 적는다' }),
    card(1921, { ask: 'name · question · fact', to: '13개 식민지', why: '정답이 구절이라 쉬게 한 장이다. 줄무늬가 무엇을 나타내는지 미국 정부 · 백과가 무엇이라 적는지(식민지 / 처음 독립한 주)' })],
  3: [left(648, 'hint'), left(1585, 'hint'), left(1785, 'hint'), left(2414, 'hint'), left(2641, 'hint'), left(9016, 'hint'), left(9041, 'hint', 'question'), left(9146, 'hint')],
  4: [left(9336, 'hint'), left(10045, 'hint'), left(7391, 'hint', 'explain'), left(12207, 'hint'), left(9202, 'question'), left(5465, 'question')],
  5: [left(12557, 'question'), left(13338, 'question'), left(9738, 'explain'), left(2011, 'question'),
    card(9708, { ask: 'hint · name', to: '생명의 열쇠', why: '인정 답 "생명의 열쇠"를 넣으려는데 힌트의 "생명의 숨"과 글자가 겹친다. 질문의 상형 기호를 떠올릴 다른 장면이 있어야 한다. "생명의 열쇠"가 앙크를 부르는 이름으로 쓰이는지도 본다(name). 대표 정답은 그대로 앙크' }),
    card(10382, { ask: 'question · hint', why: '질문의 "폐가 있어 … 물고기"가 정답 폐어를 거의 그대로 풀어 준다. "폐 · 허파 · 물고기/어"를 함께 쓰지 않고도 이 무리를 하나로 가를 대표 특징(여름잠 · 물이 마르면 진흙 속에서 버팀 · 물 위로 올라와 숨 쉼 등)을 찾는다. 가물치 · 말뚝망둥어 · 미꾸라지 같은 이웃과 갈려야 한다' }),
    card(9583, { ask: 'explain · fact', why: '해설이 "마리 퀀트"가 누구인지 말하지 않고 시작한다. 이름의 우리말 표기(메리 퀀트 / 마리 퀀트 — 외래어 표기 · 언론 쓰임)와 어느 나라의 무슨 일을 한 사람인지, 지금 해설의 두 이야기(소녀들이 발명자 · 차 이름)가 맞는지' }),
    card(7220, { ask: 'hint · fact', why: '힌트 끝 "이야기가 전합니다"가 어색한 말투다. 굴원과 이 경기가 이어지는 이야기를 문서로 확인하고, 사람들이 이 경기를 볼 때 떠올리는 장면도 찾는다' }),
    card(5833, { ask: 'explain · fact', why: '"보루시아는 프로이센의 라틴어"는 말이 어긋난다(프로이센을 라틴어로 부르는 이름). 맥주 회사 이름에서 따왔다는 것도 확인' })],
  6: [10925, 11605, 11443, 11348, 8797, 11208, 12661, 10334, 12063, 11309].map((i) => nm(i, { note: '앞 판의 근거가 약하다고 적힌 장. 두 군데 넘게 찾아본다' })),
};
for (const [k, v] of Object.entries(G)) fs.writeFileSync(`data/pipeline/audit/g188-raw/in/m-${k}.json`, JSON.stringify({ cards: v }, null, 1));
const later = new Set([255, 11977, 13934]); // 묶음 005 · 006 의 장 — 그 묶음이 실린 뒤에
const A = J('data/pipeline/audit/g187-also-form.json').cards.filter((c) => !later.has(c.id)); fs.writeFileSync('data/pipeline/audit/g188-raw/in/also.json', JSON.stringify({ cards: A.map((x) => { const r = m.get(x.id); return { id: x.id, a: r.a, q: r.q, also: r.also, look: x.t }; }) }, null, 1));
console.log(Object.entries(G).map(([k, v]) => k + ':' + v.length).join(' '), 'also', A.length);
