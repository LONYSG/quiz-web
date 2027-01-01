// G194 ① — 묶음 024~032(등급 4~5)의 숨길 것: 금 넷(gold-r3.1) · 정답 꼴 금(gold-form) · 바꾼 사실 넷(seeded-NNN) · 시험지(sheet-0101). 다시 돌려도 같은 결과. 차례: 이것 → base.mjs → flags.mjs(RECHECK_BASE=0101) → pilot.mjs --set batch-024 …
import fs from 'node:fs'; import { J, W, DIR, canon } from '../recheck/lib.mjs'; import { evidence, pagesOf } from '../recheck/check.mjs';
const rd = (p) => JSON.parse(fs.readFileSync(p, 'utf8')), raw = new Map(rd(DIR + '/../../../../tmp/recheck/base-raw-0101.json').rows.map((c) => [c.id, c])), old = new Map(rd(DIR + '/base.json').cards.map((c) => [c.id, c]));
const NOS = ['024', '025', '026', '027', '028', '029', '030', '031', '032'], KEYS = fs.readdirSync(DIR + '/r4').filter((f) => /^batch-(\d+|k01)-key\.json$/.test(f) && f < 'batch-024'), K01 = 'batch-k01-key.json';
const seen = new Set([...KEYS, K01].flatMap((f) => J('r4/' + f).random));
// 정답 꼴 금 — 이미 쉬거나 답이 바뀐 장의 옛 글
const FORM = { '024': 9053, '025': 10530, '026': 12064, '027': 10675, '028': 11348, '029': 12661, '030': 10798, '031': 2367, '032': 10893 };
const fm = new Map(J('../g187-answer-form.json').cards.map((x) => [x.id, x])), have = J('r4/gold-form.json'), hv = new Set(have.cards.map((c) => c.id));
const add = Object.values(FORM).filter((i) => !hv.has(i)).map((i) => { const x = fm.get(i); return { id: i, a: old.get(i).a, group: 'answerForm', why: `${x.v} — ${x.why}`, expect: { name: { v: [x.v === 'A' ? 'phrase' : 'coined'] } }, ev: (x.urls ?? []).slice(0, 1).map((url) => ({ at: 'name', url })), words: [] }; });
if (add.length) W('r4/gold-form.json', { ...have, note: have.note + ` · G194 가 더한 ${add.length}(글은 r4/sheet-0101.json)`, cards: [...have.cards, ...add] });
// 금 넷 — 등급 4~5 묶음에서 눈에 안 띄게 하나(멀쩡한 것) 빼고는 등급 4~5. 글이 바뀐 장은 금을 정한 때의 옛 글을 시험지로. 끝 묶음(032)의 금은 실전 장이 될 수 없는(이미 본) 장만
const G = { '024': [119, 9896, 1244, 10694], '025': [854, 10131, 9696, 12538], '026': [2519, 10576, 9688, 10962], '027': [13582, 11661, 12965, 10545], '028': [13194, 12168, 12403, 3744], '029': [1166, 12607, 1195, 12080], '030': [13359, 12878, 9062, 10808], '031': [13830, 11319, 9488, 12073], '032': [6912, 11867, 9646, 739] };
const r31 = new Set(J('gold-r3.1.json').cards.map((c) => c.id)), same = (i) => { const a = old.get(i), b = raw.get(i); return a && b && ['q', 'a', 'hint', 'exp'].every((f) => a[f] === b[f]) && [...a.also].sort().join('|') === [...b.also].sort().join('|'); };
const use = Object.values(G).flat(); if (new Set([...use, ...Object.values(FORM)]).size !== 45) throw new Error('금 겹침');
for (const i of use) if (!r31.has(i) || !old.has(i) || (!same(i) && !seen.has(i))) throw new Error('금? ' + i); for (const i of G['032']) if (!seen.has(i)) throw new Error('끝 묶음 금은 이미 본 장만 ' + i);
for (const i of Object.values(FORM)) if (raw.get(i)?.a === old.get(i).a || (raw.has(i) && !seen.has(i))) throw new Error('정답 꼴 금? ' + i);
const sheet = [...Object.values(FORM), ...use.filter((i) => !same(i))];
W('r4/sheet-0101.json', { done: true, note: 'base-0101.json 에 옛 글 그대로 끼워 넣는 시험지 장(정답 꼴 금 · 금을 정한 뒤 글이 바뀐 금) — 실 DB 는 이미 쉬거나 고친 글 · 싣지 않는다', cards: sheet.map((i) => ({ ...old.get(i), sheet: true })) }, 0);
const gp = J('r4/gold-plan.json'); for (const n of NOS) gp.gold[n] = [...G[n], FORM[n]]; gp.tail = ['023', '032']; gp.note = gp.note.split(' · 024~032')[0] + ' · 024~032(G194): 넷은 gold-r3.1(하나는 멀쩡한 장 · 셋은 거의 등급 4~5 · 글이 바뀐 것은 시험지의 옛 글), 하나는 정답 꼴 금'; W('r4/gold-plan.json', gp);
// 바꾼 사실 — 009~021 에서 두 판정이 다 멀쩡하다고 한 장(칸은 모두 해설)
const S = {
  '024': [[208, '1983년', '1973년', 'DNS 는 1983년에 만들었다'], [803, '1882년', '1912년', 'mitosis 는 1882년 플레밍이 만든 말이다'], [9858, '1981년', '1961년', '슐러미스가 나타난 것은 1981년이다'], [2839, '2018년', '2008년', 'XO 기준이 10년으로 는 것은 2018년이다']],
  '025': [[849, '1840년', '1810년', '동소체 개념은 1840년에 제안했다'], [2133, '1879년', '1899년', '오토클레이브는 1879년 발명이다'], [3435, '1898년', '1928년', '메이저리그의 보크 규칙은 1898년이다'], [3670, '1927년', '1947년', '최남선의 소개는 1927년이다']],
  '026': [[1522, '1907년', '1927년', '반감기 원리의 발견은 1907년이다'], [2760, '1748년', '1718년', '놀레의 기록은 1748년이다'], [4050, '1998년', '1988년', '파워퍼프걸은 1998년 첫 방송이다'], [4435, '1849년', '1749년', '동국세시기는 1849년이다']],
  '027': [[2421, '1935년', '1955년', '리히터 규모는 1935년이다'], [2777, '1794년', '1834년', '펄햄의 책은 1794년이다'], [4254, '2020년', '2010년', '이건희는 2020년에 세상을 떠났다'], [4901, '1924년', '1954년', '코너킥 직접 골 인정은 1924년이다']],
  '028': [[3463, '1927년', '1957년', '방습 셀로판은 1927년이다'], [4299, '1947년', '1967년', '캐논 사명 변경은 1947년이다'], [4713, '1949년', '1919년', '악의 꽃 금지 해제는 1949년이다'], [4827, '1972년', '1952년', '보스턴 마라톤 여성 정식 참가는 1972년이다']],
  '029': [[3474, '1875년', '1835년', '갈륨 발견은 1875년이다'], [4084, '1991년', '1997년', '신들의 트라이포스는 1991년이다'], [4674, '1981년', '1991년', '파크시티로 옮긴 것은 1981년이다'], [5193, '1937년', '1907년', '쇼의 판본은 1937년이다']],
  '030': [[1113, '1938년', '1908년', '피핑의 계산은 1938년이다'], [2181, '1987년', '1967년', '품새로 바뀐 것은 1987년이다'], [4391, '2013년', '2003년', '일본의 채취 성공은 2013년이다'], [3566, '1958년', '1948년', '비키니 핵실험은 1958년까지다']],
  '031': [[2927, '1967년', '1987년', '아시안 챔피언 클럽 토너먼트는 1967년이다'], [4661, '1931년', '1921년', '포르쉐 컨설팅 회사는 1931년이다'], [4812, '1843년', '1823년', '라이프치히 음악원은 1843년이다'], [3227, '1922년', '1952년', '문화 지체는 1922년 저서의 말이다']],
  '032': [[2096, '1965년', '1985년', '타이브레이크 첫 선은 1965년이다'], [4816, '1865년', '1845년', '미완성 교향곡 초연은 1865년이다'], [2173, '1955년', '1945년', '아인슈타인의 장례는 1955년이다'], [371, '2014년', '2004년', '포타슘 단독 표기는 2014년부터다']],
};
const P = pagesOf(), dup = new Set(), before = new Set(fs.readdirSync(DIR + '/r4').filter((f) => /^seeded-(\d+|k01)\.json$/.test(f) && (f < 'seeded-024' || /k01/.test(f))).flatMap((f) => J('r4/' + f).cards.map((c) => c.id))), out = {};
for (let b = 9; b <= 21; b++) { const d = `batch-${String(b).padStart(3, '0')}/out`; for (const f of fs.readdirSync(`${DIR}/${d}`).filter((x) => /^j-.*-[AB]\.json$/.test(x))) for (const r of J(`${d}/${f}`).cards ?? []) (out[r.id] ??= []).push(...(r.fact?.items ?? [])); }
for (const [no, l] of Object.entries(S)) W(`r4/seeded-${no}.json`, { done: true, rev: 'r4', base: 'base-0101.json', note: '시험지에서만 사실 하나를 바꾼 카드(batch-009~021 에서 두 판정이 멀쩡하다고 한 장) — 실 DB 는 그대로 · 판정자에게 주지 않는다 · 다시 쓰지 않는다 · 싣지 않는다', cards: l.map(([id, from, to, truth]) => {
  if (dup.has(id) || before.has(id) || !seen.has(id) || use.includes(id)) throw new Error('겹침 ' + id); dup.add(id); const c = raw.get(id), o = { question: c.q, hint: c.hint, explain: c.exp }; if (o.explain.split(from).length !== 2) throw new Error(id + ' 구절');
  const key = /\d+/.exec(from)[0], it = out[id].find((i) => i.v === 'ok' && i.at === 'exp' && i.quote?.includes(key) && !evidence(i, P)); if (!it) throw new Error('인용 없음 ' + id);
  return { id, grade: c.grade, where: 'exp', original: o, changed: { ...o, explain: o.explain.replace(from, () => to) }, from, to, truth, url: it.url, quote: it.quote }; }) });
console.log('바꾼 장', dup.size, '정답 꼴', add.length, '시험지', sheet.length); for (const n of NOS) console.log(n, gp.gold[n].join(' '));
// 누출 — 판정 쪽 글에 답이 들었나
const R = ['role-judge', 'RULES-r4', 'role-arbiter', 'role-also', 'role-fact', 'role-counter', 'role-review', 'role-material', 'role-blind'].map((f) => [f, fs.readFileSync(`${DIR}/r4/${f}.md`, 'utf8')]);
for (const n of NOS) for (const id of [...gp.gold[n], ...S[n].map((x) => x[0])]) { const a = (old.get(id) ?? raw.get(id)).a; if (canon(a).length > 1) for (const [f, t] of R) if (canon(t).includes(canon(a))) console.log('글에 있음', n, f, id, a); }
