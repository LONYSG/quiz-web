// merge.mjs · decide.mjs 의 스스로 시험(node merge.test.mjs) — 지어낸 한 장으로
import { mergeCard, closeCard, arbProblems, factProblems, needsArb, verdictOf } from './merge.mjs';
import { checkDecision, standalone } from './decide.mjs';
export function selftest() {
  const U = 'https://example.org/a', U2 = 'https://example.net/b', TXT = { [U]: '딱따구리는 탁목조라고도 하며 북한에서는 [[딱따구리|클락새]] 라 부른다. [[오색 딱다구리새]] 와 나무쪼기를 한다', [U2]: '1901년에 처음 적었다고 한다' }, P = { opened: (u) => u in TXT || /blog/.test(u), has: (u, q) => (TXT[u] ?? '').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').includes(q.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')), raw: (u) => [TXT[u] ?? ''] }, noClash = { clash: () => [] };
  const card = { id: 0, q: '나무줄기를 쪼아 속의 곤충을 찾고, 긴 혀로 잡아 끌어내는 새는 무엇일까요?', a: '딱따구리', also: ['탁목조'], hint: '숲에서 빠른 망치 소리를 냅니다.', exp: '1901년에 처음 적혔습니다.', grade: 1 };
  const good = () => ({ id: 0, fact: { v: 'ok', items: ['q', 'rel', 'hint', 'exp'].map((at) => ({ at, text: at === 'exp' ? '1901년에 처음 적힘' : '사실 ' + at, v: 'ok', url: U, quote: '딱따구리는' })) }, unique: { v: ['ok'] }, sangsik: { target: 'keep', reach: 'a', payoff: 'mid', v: 'fine' }, name: { v: 'na' }, question: { v: 'ok', flaws: [] }, hint: { v: 'narrow' }, explain: { v: 'ok', flaws: [] }, voice: { v: 'ok' }, spelling: { v: 'ok' }, also: { items: [{ t: '탁목조', v: 'keep' }] }, grade: { v: 1 }, cat: { v: 'ok' }, dup: { v: 'ok' } });
  const mk = (fa = () => {}, fb = () => {}, cand) => { const a = good(), b = good(); fa(a); fb(b); return mergeCard(0, a, b, card, cand); }, rows = []; let bad = 0;
  const T = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++; rows.push(`${ok ? '맞음' : '★★ 틀림'} | ${name} | ${JSON.stringify(got)}${ok ? '' : ' ← 바람 ' + JSON.stringify(want)}`); };
  const say = (m) => ({ 고침: m.rewrite.map((r) => r.part + ':' + r.s + (r.oneSided ? '(원문 유지 엄하게)' : '')).join(' '), 가름: m.arbiter.map((q) => q.k).join(' ') }), H = (v) => (r) => { r.hint = { v, why: 'x' }; }, Q = (...f) => (r) => { r.question = { v: 'fix', flaws: f, why: 'x', lacking: 'y' }; }, V = (at, text) => (r) => { r.voice = { v: 'fix', spots: [{ at, text, why: 'x' }] }; };
  T('멀쩡 · 멀쩡', { ...say(mk()), same: mk().same }, { 고침: '', 가름: '', same: true });
  T('힌트 둘 다 repeat', say(mk(H('repeat'), H('repeat'))), { 고침: 'hint:both', 가름: '' });
  T('힌트 한쪽만', say(mk(H('repeat'))), { 고침: 'hint:one(원문 유지 엄하게)', 가름: '' });
  T('힌트 둘 다 흠인데 갈래가 다름', say(mk(H('repeat'), H('story'))), { 고침: 'hint:one(원문 유지 엄하게)', 가름: '' });
  T('해설 말투만 한쪽', say(mk(V('explain', '이야기가 전합니다'))), { 고침: 'explain:one(원문 유지 엄하게)', 가름: '' });
  T('질문 둘 다 Q1', say(mk(Q('Q1'), Q('Q1', 'Q4'))), { 고침: 'question:both', 가름: '' });
  T('질문 한쪽만 → 가름', say(mk(Q('Q9'))), { 고침: '', 가름: 'question' });
  T('질문의 말투만 한쪽 → 가름(환율 꼴)', say(mk(V('question', '나무줄기를 쪼아'))), { 고침: '', 가름: 'question' });
  const W1 = (r) => { r.fact.v = 'wrong'; r.fact.items[3].v = 'wrong'; };
  T('사실 틀림은 둘 다여도 가름이 확정', say(mk(W1, W1)), { 고침: '', 가름: 'fact' });
  T('연도를 둘 다 같은 문서로 → 다른 문서로 다시', mk().fact.map((f) => f.at + ':' + f.kind), ['exp:second']);
  T('서로 다른 문서면 다시 안 봄', mk((r) => { r.fact.items[3].url = U2; }).fact.length, 0);
  const un = (r) => { r.fact.v = 'unverified'; r.fact.items[2] = { at: 'hint', text: '사실 hint', v: 'unverified' }; };
  T('둘 다 못 봄 → 사실 전담 · 한쪽이 봤으면 끝', [mk(un, un).fact.map((f) => f.at + ':' + f.kind), mk(un).fact.map((f) => f.at + ':' + f.kind)], [['hint:open', 'exp:second'], ['exp:second']]);
  const D = (r) => { r.sangsik.target = 'drop'; }; T('둘 다 쉼 / 한쪽만 쉼', [mk(D, D).rest, say(mk(D)).가름], [true, 'rest']);
  const G = (n) => (r) => { r.grade.v = n; }; T('등급 1 ↔ 3 / 2 · 2 / 1 ↔ 2 / 2 ↔ 3', [say(mk(G(1), G(3))).가름, mk(G(2), G(2)).grade, mk(G(1), G(2)).grade ?? '그대로', mk(G(2), G(3)).grade], ['grade', 2, '그대로', 2]);
  T('대표 정답 · 답의 범위는 둘 다여도 가름', say(mk((r) => { r.unique.v = ['multi']; r.spelling = { v: 'rename', to: 'x' }; }, (r) => { r.unique.v = ['multi']; r.spelling = { v: 'rename', to: 'x' }; })).가름, 'unique spelling');
  const C = (...t) => (r) => { r.also.items.push(...t.map((x) => ({ t: x, v: 'candidate', rule: 'A4', why: 'x' }))); };
  const mc = mk(C('클락새', '탁 목조'), C('클락새'), { machine: [{ t: '딱다구리', rule: 'A3' }], real: [{ t: '동고비', from: 'room', n: 2 }, { t: '클락새', from: 'solo', n: 1 }] });
  T('인정 답 후보의 합집합 · 이미 받는 것은 뺌', [mc.also.map((x) => x.t + '<' + x.by.join('+')), mc.already], [['클락새<A+B+solo', '딱다구리<machine', '동고비<room'], ['탁 목조']]);
  // 넣기의 문
  const add = (t, quote, url = U, more = {}) => { const d = checkDecision({ t, v: 'add', rule: 'A4', why: '다른 이름', same: '같은 새를 부른 말이다', counter: '다른 새를 부르는 보기를 못 찾음', url, quote, ...more }, card, P, noClash); return d.p.length ? '되돌림' : d.v; };
  T('인용에 없는 이름', add('클락새아님', '딱따구리는 탁목조라고도'), 'hold'); T('긴 이름의 일부', standalone('컨베이어', '포드의 컨베이어시스템을 썼다'), '긴 이름의 일부로만 나옴'); T('조사가 붙은 독립된 낱말', standalone('화도', '화도(華道)라고도 한다. 화도는 꽃을'), null);
  T('링크의 줄인 표시(식분 꼴)', add('클락새', '북한에서는 클락새 라 부른다'), 'hold'); T('묶인 이름의 일부(블랙아웃 꼴)', add('딱다구리새', '오색 딱다구리새 와 나무쪼기를'), 'hold'); T('풀린 글에 그대로', add('나무쪼기', '와 나무쪼기를 한다'), 'add');
  T('지어낸 인용 / 까닭 없음', [add('뚝딱새', '뚝딱새라고 부른다'), add('나무쪼기', '와 나무쪼기를 한다', U, { same: '' })], ['되돌림', '되돌림']); T('블로그 단독', add('나무쪼기', '와 나무쪼기를 한다', 'https://blog.naver.com/x/1'), 'reject');
  T('다른 카드의 답과 부딪침', checkDecision({ t: '동고비', v: 'add', why: '다른 이름' }, card, P, { clash: () => [7] }).v, 'reject'); T('약자의 한글 읽기는 주소 없이', checkDecision({ t: '씨피유', v: 'add', rule: 'A5', why: '약자 읽기' }, { ...card, a: 'CPU', also: [] }, P, noClash), { v: 'add', p: [] });
  T('이미 든 답을 add / 새 후보를 keep', [checkDecision({ t: '탁목조', v: 'add', why: 'xxxx' }, card, P, { kind: 'doubt' }).p.length, checkDecision({ t: '새', v: 'keep', why: 'xxxx' }, card, P).p.length], [1, 1]); T('거절인데 물음 번호 없음', checkDecision({ t: '새', v: 'reject', why: '넓은 말이라서' }, card, P).p.length, 1);
  T('가름이 볼 것: 더하기 · 보류 · 둘이 낸 범위 거절 / 한쪽만 낸 거절은 안 봄', [needsArb({ v: 'add' }), needsArb({ v: 'hold' }), needsArb({ v: 'reject', ask: 2 }, { by: ['A', 'B'] }), needsArb({ v: 'reject', ask: 2 }, { by: ['A'] })], [true, true, true, false]);
  // 가름
  const qx = (x) => arbProblems({ k: 'question' }, { v: 'fix', why: '까닭이 여섯 자 넘음', lacking: '망치 소리', ...x }, card, P).p.length;
  T('고치기: 원문 구절 없음 / 질문에 없는 구절 / 있는 구절', [qx({}), qx({ spot: '체온' }), qx({ spot: '긴 혀로' })], [1, 1, 0]); T('Q9: 조각이 질문에 없음 / 있음', [qx({ spot: '긴 혀로', flaws: ['Q9'], leak: '저 + 체온 → 저체온증' }), qx({ spot: '긴 혀로', flaws: ['Q9'], leak: '긴 혀 + 새 → 긴혀새' })], [1, 0]);
  T('사실 전담: 같은 문서로 다시 봄', factProblems({ kind: 'second', seen: U }, { v: 'ok', url: U, quote: '딱따구리는 탁목조' }, P).length, 1);
  // 닫기
  const cl = (m, ctx) => { const r = closeCard(m, card, ctx); return [r.state, r.rewrite.map((x) => x.part + ':' + x.issues.map((i) => i.key).join('+')).join(' '), r.pending.join(' ')]; }, F1 = new Map([['exp4', { v: 'ok' }]]);
  T('확인 줄 전 → 완료 아님', cl(mk(), { fact: F1 }), ['pending', '', '인정 답 확인 줄']); T('사실 전담 전 → 완료 아님', cl(mk(), { alsoDone: true }), ['pending', '', '사실 전담']); T('다 끝난 멀쩡한 장', cl(mk(), { alsoDone: true, fact: F1 }), ['complete', '', '']);
  const mq = mk(Q('Q9')); mq.arbiter[0].n = 'g1'; T('가름 전 / 가름이 그대로 / 가름이 고침', [cl(mq, { alsoDone: true, fact: F1 })[2], cl(mq, { alsoDone: true, fact: F1, arb: new Map([['g1', { v: 'keep' }]]) })[0], cl(mq, { alsoDone: true, fact: F1, arb: new Map([['g1', { v: 'fix', flaws: ['Q1'], spot: 'x', why: 'y', lacking: 'z' }]]) }).slice(0, 2)], ['가름 question', 'complete', ['ready', 'question:Q1']]);
  T('넣은 답이 힌트에 보임 → 힌트도 고침', cl(mk(), { alsoDone: true, fact: F1, also: [{ t: '망치 소리', v: 'add', by: ['A'], n: 'x1' }], arb: new Map([['x1', { v: 'add' }]]) }), ['ready', 'hint:답이 샘', '']);
  const mu = mk(un, un); T('못 본 사실이 남음 / 그 칸을 다시 쓰면 풀림', [cl(mu, { alsoDone: true, fact: new Map([['hint3', { v: 'unverified' }], ['exp4', { v: 'ok' }]]) })[2], (() => { const m = mk((r) => { un(r); H('story')(r); }, un); return cl(m, { alsoDone: true, fact: new Map([['hint3', { v: 'unverified' }], ['exp4', { v: 'ok' }]]) })[0]; })()], ['사실 확인 못 함', 'ready']);
  T('검수: 새 글이 나음 / 우열 없음 / 원문이 나음 / 흠 있음 / 꼭 고쳐야 하는데 원문이 나음', [{ better: 'new', problems: [] }, { better: 'same', problems: [] }, { better: 'old', problems: [] }, { better: 'new', problems: [1] }, { better: 'old', problems: [], mustChange: true }].map(verdictOf), ['pass', 'keepOriginal', 'keepOriginal', 'back', 'back']);
  console.log(rows.join('\n')); console.log(`\n스스로 시험 ${rows.length - bad}/${rows.length}`); return bad;
}
process.exit(selftest() ? 1 : 0);
