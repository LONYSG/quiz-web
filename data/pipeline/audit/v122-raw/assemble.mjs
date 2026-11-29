import fs from 'node:fs';
const R = (p) => JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, ''));
const sent = R('C:/work/quiz-web/web-desk/tone/보낼것/영상카드-01.json').items;
const mat = new Map(R('C:/work/quiz-web/web-desk/tone/보낼것/새재료-142.json').items.map((x) => [x.answer, x]));
const verd = new Map();
for (const k of ['k1', 'k2', 'k3', 'k4']) for (const r of R(k + '.out.json')) verd.set(r.key, r);
const grade = new Map(R('grade-map.json'));
const braw = new Map(R('blind-raw.json').map((b) => [b.key, b]));
const s0 = R('step0.json');
// 영상에 표시된 난이도(1~6회: 그 영상 안 차례)
const vd = {};
for (let n = 3; n <= 8; n++) {
  const q = R('C:/work/quiz-video/data/questions-' + n + '.json');
  q.questions.forEach((x, i) => (vd[`${n - 2}-${i + 1}`] = x.difficulty));
}
const BL = {
  '2-3': ['miss', '헛수고 비유 + 겨울 동해안 생선 — "말짱 도루묵"을 모르는 모델이 명태로 답함 · 질문은 도루묵 하나로 떨어진다(wide 아님)'],
  '2-5': ['miss', '학술 용어 자체를 모름(오청) · 질문은 하나로 떨어진다'],
  '3-4': ['near', '환지통(감각이 아니라 통증) — 질문이 "감각을 느끼는 현상"이라 정답과 갈린다'],
  '4-4': ['same', '"와우 신호"(느낌표 뺀 꼴) — 인정 답에 "와우 신호"가 없다: normalizeAnswer 가 느낌표를 지우지 않아 "와우!신호"≠"와우신호"(실측) · 지금 DB #4741 의 정답은 "와우 신호"', true, '와우 신호'],
  '6-5': ['same', '프린스 루퍼트의 눈물 — 영어 이름을 그대로 옮긴 꼴 · 인정 답에 넣어도 무방', true, '프린스 루퍼트의 눈물'],
  '10-4': ['near', '택시캡 수 — 질문이 요구한 별명이 아닌 틀린 말(오타 수준) · 추가 안 함'],
};
const FIXMAP = {
  '1-4': { fix: [{ field: 'exp', span: '식객이 궁궐에 몰래 들어가 그 옷을 되찾아 온 덕분에', why: '영상 해설은 이미 왕에게 바친 털옷을 식객이 "훔쳐 왔다"고 쓴다 — "되찾아"는 맞은 값이 아니다(옷의 임자가 왕으로 바뀐 이야기와 뜻이 어긋남)', right: '식객이 궁궐에 몰래 들어가 그 옷을 훔쳐 온 덕분에', kind: 'meaning' }] },
  '5-5': { fix: [{ field: 'exp', span: '1920년대 중반 전구 제조사들은 가정용 백열전구의 평균 수명을 천 시간으로 맞추기로 했습니다.', why: '힌트("가정용 백열전구가 얼마나 오래가야 하는지 제조사들이 함께 정한 사례")와 같은 사실을 해설 첫 문장이 되풀이한다(hint-check explain 경고와 같은 곳) — 해설은 합의 뒤 이야기(벌금 등)에서 시작해야 한다', right: '첫 문장을 지우고 "기준보다 오래 가는 전구를 만든 제조사가 벌금을 냈다"는 뒷이야기에서 시작(영상 해설에 있는 사실)', kind: 'repeat' }] },
  '7-1': { fix: [{ field: 'exp', span: '포크로 찍기도 힘들 만큼 얇게 썬 감자', why: 'G123 뒤 설계가 지운 옛 구절("포크로 찍을 수도 없을 만큼")에 기댄 말 — 출처에 없고 지금 해설 파일 · 재료에는 종잇장처럼/가능한 한 얇게만 있다', right: '종잇장처럼 얇게 썬 감자', kind: 'material' }] },
  '7-4': { fix: [{ field: 'exp', span: '왕은 자신이 누리는 호사에 어떤 불안이 따라붙는지 몸소 느껴 보게 한 것이었죠.', why: '왕의 뜻은 전해지는 이야기인데 단정으로 적었다(앞 문장은 "~고 전해집니다"로 끝나나 이 문장은 사실처럼 선다). 또 앞 문장의 "음식에도 손을 대지 못한 채"는 긴 해설에 없는 줄임(긴 해설은 "무슨 맛이었을까요?") — 경미', right: '왕은 자신이 누리는 호사에 어떤 불안이 따라붙는지 느껴 보게 하려 했다고 합니다 (+ "음식에도 손을 대지 못한 채"는 "음식 맛도 모른 채"로)', kind: 'legend' }] },
  '9-3': { fix: [{ field: 'q', span: '이끼나 젖은 흙에 살고 몸길이가 길어야 1.5밀리미터 남짓인 이 동물은 몸이 바싹 말라도 몇 년씩 견딥니다. 어떤 동물일까요?', why: '(경미) 질문만으로는 이끼 · 젖은 흙에 살고 건조를 견디는 담륜충 · 선충도 들어갈 틈이 있다 — 블라인드(haiku)는 완보동물로 맞혔고 힌트 "다리 네 쌍"이 곧 좁혀 주므로 게임에서는 풀린다. 다만 힌트 없이 답이 하나로 서려면 단서가 하나 더 필요하다', right: '질문에 완보동물만 가리키는 단서를 더하되 해설(우주 노출)과 겹치지 않게 — 예: 뭉툭한 다리가 달린 통통한 몸. 힌트 "다리 네 쌍"과 겹치므로 힌트를 재료의 다른 사실로 바꾸는 데까지 gpt 가 고른다', kind: 'wide', soft: true }] },
  '12-2': { fix: [{ field: 'exp', span: '똥이 창자를 지날 때 이 부분들이 서로 다르게 눌러 모서리를 만듭니다.', why: '재료는 뻣뻣한 곳이 모서리를 만든다는 것을 "아마 ~일 것"(후 교수의 가설 · 확인 모델링은 진행 중)으로 적는다 — 해설이 단정으로 바꿨다', right: '"…이 부분들이 서로 다르게 눌러 모서리를 만드는 것으로 보입니다"', kind: 'legend' }] },
};
const KEEP_OK = {
  '3-2': { keep: ['hint'], why: '영상 힌트 "영어로는 \'벌레\'라는 뜻입니다"는 정답 이름의 영어 뜻을 그대로 줘 질문과 함께 보면 바로 "버그"가 떠오른다 — 지금 카드 힌트(게임 업데이트 공지에서 이것을 수정했다는 내용을 자주 볼 수 있습니다)는 뜻풀이를 주지 않는다. 영상에 이미 나간 3회 힌트 자체도 걸리는 칸이라 설계가 찬종에게 가져간다' },
};
const VOICE_DROPPED = [];
const cards = {};
for (const x of sent) {
  const k = x.key;
  const v = verd.get(k);
  const fx = FIXMAP[k];
  const o = { cardId: x.cardId, verdict: fx ? 'fix' : 'ok', keep: [], fix: [] };
  if (fx) o.fix = fx.fix;
  if (KEEP_OK[k]) { o.keep = KEEP_OK[k].keep; o.keepWhy = KEEP_OK[k].why; }
  for (const f of v.fix || []) if (!fx) VOICE_DROPPED.push([k, f.kind, (f.span || '').slice(0, 50)]);
  if (v.note) o.note = v.note;
  const g = grade.get(k);
  Object.assign(o, { grade: g.grade, gradeWhy: g.gradeWhy, worth: g.worth, worthKind: g.kind, worthWhy: g.worthWhy, gradeBefore: x.grade, worthBefore: x.worth });
  if (vd[k] != null) o.videoDifficulty = vd[k]; else o.designSlot = +k.split('-')[1];
  const b = braw.get(k);
  if (b) { const e = BL[k]; o.blind = e ? e[0] : 'match'; o.blindAnswer = b.given; if (e) { o.lack = e[1]; if (e[2]) o.add = true; if (e[3]) o.addText = e[3]; } }
  o.answer = { main: x.answer, also: x.also || [] };
  const m = mat.get(x.answer);
  if (!x.cardId && m) o.leaf = [m.major, m.mid, m.sub].join(' > ');
  cards[k] = o;
}
cards['10-4'].note = (cards['10-4'].note || '') + ' · 인정 답 판단: "하디-라마누잔 수"를 빼는 쪽(영상 힌트는 그대로)';
const web = {
  '9-3 힌트 다리 네 쌍': { url: 'https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&titles=Tardigrade', quote: 'They are short and plump, with four pairs of legs, each ending in claws', result: '맞음' },
  '12-2 힌트 유대류 · 주머니': { url: 'https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&titles=Wombat', quote: 'Wombats are short-legged, muscular quadrupedal marsupials … One distinctive adaptation of wombats is their backward pouch.', result: '맞음' },
  '12-5 힌트 포물선과 닮았지만 다른 모양': { url: 'https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&titles=Catenary', quote: 'The catenary curve has a U-like shape, superficially similar in appearance to a parabola. … Galileo … recognizing that it was different from a parabola.', result: '맞음(한국어판 현수선도 "포물선과 비슷해보여 혼동될 수 있다")' },
  '7-1 질문 덩이줄기': { url: 'https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&titles=Potato', quote: 'Potatoes are underground stem tubers of the plant Solanum tuberosum', result: '맞음(감자 = 땅속줄기의 덩이줄기)' },
};
const spell = {
  '몬더그린': { dict: '없음(몬데그린도 없음)', wiki: 'ko 「몬더그린」 문서 있음', main: '몬더그린', also: [], note: '사전에 없어 위키 제목' },
  '셜록 홈스': { dict: '표제어 "셜록 홈스(Sherlock Holmes)" · "=홈스"', main: '셜록 홈스', also: ['홈스', '셜록 홈즈', '홈즈'], note: '"셜록 홈즈"는 사전에 없다 — 흔한 표기라 인정 답으로 둔다' },
  '고별 교향곡': { dict: '표제어 "고별 교향곡(告別交響曲)"', main: '고별 교향곡', also: ['고별', '하이든 교향곡 45번'], note: '띄어쓰기 달라도 normalizeAnswer 가 맞춘다' },
  '감자칩': { dict: '표제어 "감자칩" · "포테이토칩" 둘 다 있음', main: '감자칩', also: ['포테이토칩'], note: '둘 다 사전 표기 — 대표는 영상 표기 감자칩' },
  '다모클레스의 검': { dict: '"다모클레스의 검"은 없음 · 표제어 "다모클레스"의 풀이가 \'다모클레스의 검\' 전설이라 쓰고 칼로도 씀', main: '다모클레스의 검', also: ['다모클레스의 칼'], note: '영상 표기 유지' },
  '페트리코': { dict: '"페트리코" · "페트리코르" 없음', wiki: 'ko 위키에도 「페트리코」 문서 없음', main: '페트리코', also: ['페트리코르'], note: '사전 · 위키 모두 항목을 못 찾음 — 영상 표기 유지' },
  '완보동물': { dict: '표제어 "완보동물(緩步動物)" 있음 · "곰벌레" · "물곰" 없음', wiki: 'ko 위키 「완보동물」 본문이 "물곰 · 곰벌레"를 병기하고 곰벌레는 완보동물로 넘겨줌', main: '완보동물', also: ['곰벌레', '물곰'], note: '대표 = 완보동물(사전 표제어)' },
  '택시 수': { dict: '"택시 수" · "택시수" · "하디-라마누잔 수" 모두 없음', wiki: 'ko 위키에 「택시 수」 문서 없음(1729 문서 안에서 다룸)', main: '택시 수', also: ['택시수'], note: '"하디-라마누잔 수"는 인정 답에서 빼는 쪽(영상 힌트 "하디가…"와 부딪치고 실제로 쓰는 사람이 드물다)' },
  '전기수': { dict: '표제어 "전기수(傳奇叟)" — 예전에 이야기책을 전문적으로 읽어 주던 사람', main: '전기수', also: [], note: '한자 병기 없이 전기수' },
  '웜뱃': { dict: '표제어 "웜뱃(wombat)" · "웜벳" 없음', main: '웜뱃', also: ['웜벳'], note: '웜벳은 비표준 표기 — 흔한 오표기라 인정 답으로만 둔다' },
  '현수선': { dict: '표제어 "현수선(懸垂線)" ≒ 수곡선 · 커티너리 / "커티너리" 표제어도 있음(=현수선) / "카테나리" · "현수곡선" 없음', main: '현수선', also: ['커티너리', '카테나리', '현수곡선'], note: '대표 = 현수선' },
};
const special = {
  '10-4': '인정 답 "하디-라마누잔 수"를 빼는 쪽이 맞다 — 힌트는 영상 글 그대로(하디 일화가 핵심) · 별칭은 사전 · 위키에 없고 쓰는 사람이 드물다',
  '7-4': '질문 "왕좌"는 그대로 둬도 된다 — 키케로(재료)는 황금 침상, 설계가 연 위키(Sword of Damocles)는 "sat on the king\'s throne"이라 쓴다(둘 다 근거). 짧은 해설은 왕좌를 쓰지 않아 영향 없음. 힌트 "뉴스에서 빗댐"은 재료에 받침 구절이 없으나 널리 쓰이는 쓰임이라 게임 문제는 아님(설계가 출처를 더하면 됨)',
  '4-1': '새 힌트 "초기에는 양쪽 귀에 꽂는 관 대신 한쪽 귀를 대고 듣는 도구였습니다"는 영상 긴 해설 마지막 문단(한쪽 귀로 듣는 초기 청진기)에 있어 ok. 질문 "듣는"은 의사를 꾸미는 말이라 낱말 오탐',
  '4-5': '질문 "믿었던" = 17~18세기 화학자를 꾸미는 말 · 낱말 오탐',
  '6-2': '질문 "발견된" = 병마용을 꾸미는 말 · 낱말 오탐 · 정답이 드러나지 않는다',
};
const out = {
  done: true,
  anchors: { gradeWithin1: '10/10', gradeSame: '10/10', worthSame: '9/10', detail: 'g1 · g2 각 묶음에 금 표본 10(등급 1~5 + 알가치 앵커 5)을 섞음 — 등급 10/10 같음 · 알가치 g1-a2(금 3→2) 하나만 어긋남' },
  cards, web, spelling: spell,
  step0: { dbDiff: s0.db.length, haeDiff: s0.hae.map((h) => h.key), qv: '6-1~6-5 질문 · 힌트 · 해설 묶음과 같음', note: '7-1 영상 해설이 G123 뒤 바뀜 — 옛 문장 "포크로 찍을 수도 없을 만큼" → "종잇장처럼"' },
  voiceDropped: VOICE_DROPPED, special,
};
fs.writeFileSync('../v122-videocards.json', JSON.stringify(out, null, 1));
const c = {};
Object.values(cards).forEach((x) => (c[x.verdict] = (c[x.verdict] || 0) + 1));
console.log(c, 'keep', Object.entries(cards).filter(([k, x]) => x.keep.length).map(([k, x]) => k + ':' + x.keep));
console.log('fix:', Object.entries(cards).filter(([k, x]) => x.verdict === 'fix').map(([k]) => k).join(','));
console.log('dropped judge fixes:', JSON.stringify(VOICE_DROPPED));
