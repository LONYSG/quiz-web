// G191 ② — 묶음 015~023 의 숨길 것: 금 다섯(gold-plan) · 정답 꼴 금(gold-form) · 바꾼 사실 넷(seeded-NNN) · 시험지(sheet-1225). 다시 돌려도 같은 결과
import fs from 'node:fs'; import { J, W, DIR, canon } from '../recheck/lib.mjs'; import { evidence, pagesOf } from '../recheck/check.mjs';
const rd = (p) => JSON.parse(fs.readFileSync(p, 'utf8')), raw = new Map(rd(DIR + '/../../../../tmp/recheck/base-raw-1225.json').rows.map((c) => [c.id, c])), old = new Map(rd(DIR + '/base.json').cards.map((c) => [c.id, c]));
const NOS = ['015', '016', '017', '018', '019', '020', '021', '022', '023'], done = [...Array(14)].map((_, i) => String(i + 1).padStart(3, '0'));
// 정답 꼴 금 — 이미 쉬거나 답이 바뀐 장의 옛 글(끝 묶음에서 진짜로 볼 장과 안 겹침)
const FORM = { '015': 900, '016': 10334, '017': 1921, '018': 2273, '019': 11605, '020': 2481, '021': 11309, '022': 11373, '023': 8797 };
const fm = new Map(J('../g187-answer-form.json').cards.map((x) => [x.id, x])), have = J('r4/gold-form.json'), hv = new Set(have.cards.map((c) => c.id));
const add = Object.values(FORM).filter((i) => !hv.has(i)).map((i) => { const x = fm.get(i); return { id: i, a: old.get(i).a, group: 'answerForm', why: `${x.v} — ${x.why}`, expect: { name: { v: [x.v === 'A' ? 'phrase' : 'coined'] } }, ev: (x.urls ?? []).slice(0, 1).map((url) => ({ at: 'name', url })), words: [] }; });
if (add.length) W('r4/gold-form.json', { ...have, note: have.note + ` · G191 이 더한 ${add.length}(글은 r4/sheet-1225.json)`, cards: [...have.cards, ...add] });
W('r4/sheet-1225.json', { done: true, note: 'base-1225.json 에 옛 글 그대로 끼워 넣는 시험지 장(정답 꼴 금) — 실 DB 는 이미 쉬거나 고친 글 · 싣지 않는다', cards: Object.values(FORM).map((i) => ({ ...old.get(i), sheet: true })) }, 0);
// 금 넷 — gold-r3.1 가운데 등급 1~3 · 글과 인정 답이 금을 정한 때와 같은 것. 013 · 014 에 쓴 것 · 두 판정이 기대값을 거절한 둘(10166 · 13392)은 뺌. 덜 최근에 쓴 것부터
// 끝 묶음(023)은 등급 1~3 의 금이 모두 실전 장이라 등급 4 의 금을 쓴다
const last = {}; for (const n of done) for (const i of J(`r4/batch-${n}-key.json`).gold) last[i] = Number(n);
const same = (i) => { const a = old.get(i), b = raw.get(i); return a && b && ['q', 'a', 'hint', 'exp'].every((f) => a[f] === b[f]) && [...a.also].sort().join('|') === [...b.also].sort().join('|'); };
const T4 = [2020, 868, 4196, 4502], el = J('gold-r3.1.json').cards.filter((c) => raw.get(c.id)?.grade <= 3 && same(c.id) && !(last[c.id] >= 13) && ![10166, 13392].includes(c.id)).sort((a, b) => (last[a.id] ?? 0) - (last[b.id] ?? 0) || a.id - b.id);
console.log('쓸 수 있는 금', el.length, el.map((c) => `${c.id}:${c.group}:${last[c.id] ?? '-'}`).join(' ')); for (const i of T4) if (!same(i)) throw new Error('금 글 바뀜 ' + i); if (el.length < 32) throw new Error('금 모자람');
// 흠 있는 것과 멀쩡한 것이 묶음마다 섞이게 — 두 줄을 번갈아 나눈다
const use = el.slice(0, 32), G = Object.fromEntries(NOS.slice(0, 8).map((n) => [n, []])); let k = 0; for (const l of [use.filter((c) => c.group === 'clean'), use.filter((c) => c.group !== 'clean')]) for (const c of l) G[NOS[k++ % 8]].push(c.id); G['023'] = T4;
const gp = J('r4/gold-plan.json'); for (const n of NOS) gp.gold[n] = [...G[n], FORM[n]]; gp.tail = '023'; gp.note = gp.note.split(' · 015~023')[0] + ' · 015~023(G191): 넷은 gold-r3.1(글이 그대로인 것 · 013 · 014 에 쓴 것은 뺌 · 023 은 등급 4 의 금), 하나는 정답 꼴 금'; W('r4/gold-plan.json', gp);
// 바꾼 사실
const S = {
  '015': [[11866, 'exp', '1998년', '1978년', 'FAST 는 1998년에 만들었다'], [6852, 'exp', '1903년', '1953년', '클론은 1903년 웨버가 만든 말이다'], [5994, 'exp', '1905년', '1935년', '코롯코프 소리는 1905년에 발견했다'], [6417, 'exp', '1943년', '1923년', '라바콘 특허는 1943년이다']],
  '016': [[6121, 'exp', '2005년', '1995년', '딥 스로트의 정체는 2005년에 드러났다'], [1372, 'exp', '1988년', '1968년', '일본 전보에는 1988년 전까지 가타카나를 썼다'], [6226, 'exp', '1998년', '2004년', '첫 구글 두들은 1998년이다'], [523, 'exp', '1991년', '1981년', '첫 매직아이 책은 1991년 말에 나왔다']],
  '017': [[7122, 'exp', '1940년대', '1970년대', '모티 마할이 널리 알린 것은 1940년대다'], [12010, 'hint', '18세기', '16세기', '마틴게일은 18세기 프랑스에서 유행했다'], [7321, 'exp', '1949년', '1969년', '첫 인공 수정체 이식은 1949년이다'], [185, 'exp', '1957년', '1977년', '첫 디지털 사진은 1957년이다']],
  '018': [[4725, 'exp', '1977년', '1957년', '첨탑 색 조명은 1977년에 시작했다'], [2045, 'exp', '1945년', '1925년', '클라크의 글은 1945년이다'], [2936, 'exp', '450개', '150개', '어른 몸의 림프절은 약 450개다'], [12158, 'hint', '1950년대', '1970년대', '먼로는 1950년대의 섹스 심벌이었다']],
  '019': [[13368, 'exp', '1928년', '1968년', '피톤치드는 1928년에 만든 이름이다'], [13850, 'exp', '1913년', '1953년', '자각몽이라는 용어는 1913년에 처음 썼다'], [1374, 'exp', '11,172개', '2,350개', '2.0 은 11,172 음절을 다시 배치했다'], [6712, 'hint', '2008년', '1988년', '국새 문양 후보로 검토된 것은 2008년이다']],
  '020': [[3025, 'exp', '1911년', '1941년', '초전도는 1911년에 발견했다'], [4881, 'hint', '1979년', '1977년', '갤럭시안은 1979년에 나왔다'], [3154, 'exp', '1830년대', '1930년대', '보호관찰은 1830년대 미국에서 발전했다'], [6581, 'exp', '1519년', '1719년', '요아힘스탈러는 1519년에 만들었다']],
  '021': [[7236, 'exp', '1842년', '1892년', '시아노타입은 1842년에 내놓았다'], [13703, 'exp', '1860년', '1910년', '인생게임의 원형은 1860년 무렵이다'], [2536, 'exp', '1841년', '1891년', '지젤은 1841년에 초연했다'], [2863, 'exp', '2015년', '2005년', '이회성은 2015년에 뽑혔다']],
  '022': [[1673, 'exp', '1,200시간', '200시간', '대나무 필라멘트는 1,200시간 넘게 갔다'], [6965, 'exp', '1980년대', '1960년대', '한국 독립영화는 1980년대부터다'], [727, 'exp', '2013년', '2003년', '장편 은퇴는 2013년이다'], [6964, 'exp', '1993년', '1983년', '오박사네 사람들은 1993년이다']],
  '023': [[3494, 'hint', '1960년', '1964년', '로마 올림픽은 1960년이다'], [11296, 'exp', '60번', '40번', '가온 다는 MIDI 60번이다'], [3270, 'hint', '1,425일', '425일', '포위는 1,425일이었다'], [6908, 'exp', '1986년', '1966년', '그린워싱은 1986년에 만든 말이다']],
};
const P = pagesOf(), seen = new Set(), before = new Set(done.concat('k01').flatMap((n) => J(`r4/seeded-${n}.json`).cards.map((c) => c.id))), out = {};
for (const b of ['004', '005', '006', '007', '008']) for (const f of fs.readdirSync(`${DIR}/batch-${b}/out`).filter((x) => /^j-.*-[AB]\.json$/.test(x))) for (const r of J(`batch-${b}/out/${f}`).cards) (out[r.id] ??= []).push(...r.fact.items);
for (const [no, l] of Object.entries(S)) W(`r4/seeded-${no}.json`, { done: true, rev: 'r4', base: 'base-1225.json', note: '시험지에서만 사실 하나를 바꾼 카드(batch-004~008 에서 두 판정이 멀쩡하다고 한 장) — 실 DB 는 그대로 · 판정자에게 주지 않는다 · 다시 쓰지 않는다 · 싣지 않는다', cards: l.map(([id, where, from, to, truth]) => {
  if (seen.has(id) || before.has(id)) throw new Error('겹침 ' + id); seen.add(id); const c = raw.get(id), o = { question: c.q, hint: c.hint, explain: c.exp }, f = { hint: 'hint', exp: 'explain' }[where]; if (o[f].split(from).length !== 2) throw new Error(id + ' 구절');
  const key = /[\d,]+/.exec(from)[0], it = out[id].find((i) => i.v === 'ok' && i.at === where && i.quote?.includes(key) && !evidence(i, P)); if (!it) throw new Error('인용 없음 ' + id);
  return { id, grade: c.grade, where, original: o, changed: { ...o, [f]: o[f].replace(from, () => to) }, from, to, truth, url: it.url, quote: it.quote }; }) });
console.log('바꾼 장', seen.size, '정답 꼴', add.length); for (const n of NOS) console.log(n, gp.gold[n].join(' '));
// 누출 — 판정 쪽 글에 답이 들었나
const R = ['role-judge', 'RULES-r4', 'role-arbiter', 'role-also', 'role-fact', 'role-counter', 'role-review', 'role-material', 'role-blind'].map((f) => [f, fs.readFileSync(`${DIR}/r4/${f}.md`, 'utf8')]);
for (const n of NOS) for (const id of [...gp.gold[n], ...S[n].map((x) => x[0])]) { const a = (Object.values(FORM).includes(id) ? old : raw).get(id).a; if (canon(a).length > 1) for (const [f, t] of R) if (canon(t).includes(canon(a))) console.log('글에 있음', n, f, id, a); }
