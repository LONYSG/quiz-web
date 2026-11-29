#!/usr/bin/env node
// =============================================================================
// G123 — 영상 문제 = 게임 카드로 맞추기 ① (실 DB 읽기만 · DB 는 안 바꾼다)
//   1) web-desk/vscript/영상후보.json — 영상 후보 장부(1~6회 30 + 7~14회 40)
//   2) web-desk/tone/보낼것/새재료-142.json — 활성 카드가 없는 정답의 재료(다시 연 구절만)
//   3) web-desk/tone/보낼것/영상카드-01.json — "영상 글로 카드 쓰기" 묶음(1~6회 30 + 7~14회 중 카드 없는 것)
//   재료의 구절 대조 = data/pipeline/audit/g123/check.mjs(data/pipeline/audit/g123/fetch.mjs 로 다시 연 페이지) · 손으로 고른 1~6회 사실 = data/pipeline/audit/g123/hand.json
//   사용 node scripts/g123-pack.mjs
// =============================================================================
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { normalizeAnswer } from '../shared/dist/normalize.js';
import { check } from '../data/pipeline/audit/g123/check.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
process.chdir(ROOT);
try { process.loadEnvFile?.('.env'); } catch { /* */ }
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, ''));
const QV = 'C:/work/quiz-video/data/';
const HAE = 'web-desk/vscript/받은것/해설/';

// ── 영상 70문제 ──
const EP = read('web-desk/vscript/회차.json').episodes;
const G14 = read('web-desk/vscript/보낼것/등급-0714.json').items;
const list = [];
for (const e of EP.filter((e) => e.no <= 6)) {
  const qs = read(`${QV}questions-${e.no + 2}.json`);
  if (qs.episode.no !== e.no) throw new Error('questions 파일 회차 어긋남 ' + e.no);
  e.questions.forEach((q, i) => {
    const v = qs.questions[i];
    if (normalizeAnswer(v.answer) !== normalizeAnswer(q.answer)) throw new Error('정답 어긋남 ' + e.no + '-' + (i + 1));
    list.push({ key: `${e.no}-${i + 1}`, answer: q.answer, ledgerId: q.id, video: e.no, slot: i + 1, state: e.state === '올림' ? '올림' : '영상',
      script: `quiz-video/data/questions-${e.no + 2}.json#${i + 1}`, also: v.also ?? [], grade0: v.difficulty,
      v: { question: v.question, hint: v.hint, explanation: v.explanation }, sources: qs.episode.description.sources });
  });
}
const haeFiles = fs.readdirSync(HAE);
for (const x of G14) {
  const f = haeFiles.find((f) => f.startsWith(x.key + '-'));
  const j = f ? read(HAE + f) : null;
  const [no, slot] = x.key.split('-').map(Number);
  list.push({ key: x.key, answer: x.answer, video: no, slot, state: '대본', script: f ? HAE + f : null, also: [], grade0: x.slot,
    v: j ? { question: j.question, hint: j.hint, explanation: j['글'] } : null, sameAs0714: j ? (j.question === x.question && j.hint === x.hint) : null });
}

// ── 표기만 다른 같은 대상(찾는 말) · 다른 대상(같은 말이 걸려도 뺀다) ──
const ALT = { '완보동물': ['곰벌레', '물곰'], '도로표지병': ['캣츠아이', '캣츠 아이'], '3점식 안전벨트': ['안전띠', '안전벨트', '3점식 안전띠'], '현수선': ['커티너리', '카테나리', '현수곡선'],
  '줄리메컵': ['줄리메 컵', '쥘리메컵', '쥘 리메 컵'], 'QR코드': ['QR 코드'], '와우! 신호': ['와우 신호'], '셜록 홈스': ['셜록 홈즈'], '페트리코': ['페트리코르'],
  '다모클레스의 검': ['다모클레스의 칼'], '택시 수': ['택시수', '하디-라마누잔 수'], '상표의 보통명사화': ['보통명사화'], '카메라 옵스큐라': ['카메라 옵스쿠라'],
  '웜뱃': ['웜벳'], '감자칩': ['포테이토칩'], '글라스 하모니카': ['유리 하모니카', '글래스 하모니카'], '세이버메트릭스': ['세이버매트릭스'] };
const OTHER = { 8507: '아킬레우스(신화 인물) — 아킬레스건과 다른 대상', 8262: '부루마블 — 모노폴리와 다른 게임', 8595: '셜록(BBC 드라마 · 이모지 카드) — 소설 탐정 셜록 홈스와 다른 대상' };
const NOTE_ALT = {
  '3점식 안전벨트': '카드 정답은 "안전띠"(인정 답 "3점식 안전띠") — 영상은 3점식이라는 설계를 묻는다 · 넓은 말 쪽 카드 · 정답 표기를 맞출지 설계가 본다',
  '도로표지병': '카드 정답은 "캣츠아이"(퍼시 쇼가 발명한 것) — 영상 정답은 갈래 이름 "도로표지병" · 같은 대상으로 본 브리프 예시대로 · 정답 표기를 맞출지 설계가 본다',
  '상표의 보통명사화': '카드 정답 "보통명사화" — 표기만 다름',
  '카메라 옵스큐라': '카드 정답 "카메라 옵스쿠라" — 표기만 다름(인정 답에 "카메라 옵스큐라")',
  '줄리메컵': '카드 정답 "줄리메 컵" — 띄어쓰기만 다름', 'QR코드': '카드 정답 "QR 코드" — 띄어쓰기만 다름', '와우! 신호': '카드 정답 "와우 신호" — 느낌표만 다름',
  '글라스 하모니카': '인정 답 "유리 하모니카"로도 걸림 — 같은 카드',
};

const c = new pg.Client({ connectionString: process.env.DATABASE_URL }); await c.connect();
const rows = (await c.query(`select id::int, is_active, status, display_answer, category_id, difficulty_score, worth, inactive_reason, question_text, general_hint, explanation from questions`)).rows;
const qa = (await c.query(`select question_id::int qid, answer_text, answer_norm, is_primary from question_answers order by is_primary desc, id`)).rows;
const cats = new Map((await c.query('select id,name_ko,parent_id from categories')).rows.map((r) => [r.id, r]));
await c.end();
const catPath = (id) => { const p = []; let x = cats.get(id); while (x) { p.unshift(x.name_ko); x = cats.get(x.parent_id); } return p.join(' > '); };
const R = new Map(rows.map((r) => [r.id, r]));
const byNorm = new Map(); const put = (n, id) => { if (!byNorm.has(n)) byNorm.set(n, new Set()); byNorm.get(n).add(id); };
for (const r of rows) put(normalizeAnswer(r.display_answer), r.id);
for (const a of qa) put(a.answer_norm, a.qid);
const isEmoji = (r) => /이모지가 나타내는/.test(r.question_text);
const varsOf = (id) => qa.filter((a) => a.qid === id && !a.is_primary).map((a) => a.answer_text);

// ── 1. 장부 ──
const ledger = [];
for (const it of list) {
  const hit = new Map();
  for (const n of [it.answer, ...(ALT[it.answer] ?? [])]) for (const id of byNorm.get(normalizeAnswer(n)) ?? []) if (!OTHER[id]) hit.set(id, n);
  const act = [...hit.keys()].map((id) => R.get(id)).filter((r) => r.is_active && r.status === 'approved');
  const off = [...hit.keys()].map((id) => R.get(id)).filter((r) => !r.is_active);
  let main = null;
  if (it.ledgerId && act.some((r) => r.id === it.ledgerId)) main = R.get(it.ledgerId);
  else main = act.filter((r) => !isEmoji(r)).sort((a, b) => a.id - b.id)[0] ?? act[0] ?? null;
  const e = { key: it.key, answer: it.answer, cardId: main?.id ?? null, also: act.filter((r) => r !== main).map((r) => r.id),
    grade: main?.difficulty_score ?? null, worth: main?.worth ?? null, category: main ? catPath(main.category_id) : null,
    state: it.state, video: it.video, slot: it.slot, script: it.script, missing: !main };
  if (main && normalizeAnswer(main.display_answer) !== normalizeAnswer(it.answer)) e.note = NOTE_ALT[it.answer] ?? `카드 정답 "${main.display_answer}"`;
  else if (NOTE_ALT[it.answer] && main) e.note = NOTE_ALT[it.answer];
  if (e.also.length) e.alsoWhy = e.also.map((id) => `#${id} ${isEmoji(R.get(id)) ? '이모지 카드' : '같은 정답 글 카드'}`).join(' · ');
  if (!main && off.length) e.inactive = off.map((r) => ({ id: r.id, why: r.inactive_reason }));
  if (it.answer === '앙파상') { e.state = '뺌'; e.note = '활성 카드 없음 — 꺼진 카드만(#348 알가치 2 로 선별에서 빠짐 · #5718 친숙도 1) · 영상 후보에서 뺀다(설계가 다른 문제로 바꾼다) · 재료 · 카드 안 만듦'; }
  const othersHit = Object.keys(OTHER).filter((id) => [it.answer, ...(ALT[it.answer] ?? [])].some((n) => byNorm.get(normalizeAnswer(n))?.has(+id)));
  if (othersHit.length) e.notSame = othersHit.map((id) => `#${id} ${OTHER[id]}`);
  if (it.video >= 7) e.provisional = true;
  ledger.push(e);
  it.L = e;
}
fs.writeFileSync('web-desk/vscript/영상후보.json', JSON.stringify({
  note: '영상 후보 장부 — 설계가 관리(G123 이 2026-11-29 처음 만듦 · DB 는 안 바꿈). 정답마다 지금 실 DB 의 활성 카드(approved · is_active)를 띄어쓰기를 무시한 정답 · 인정 답 · 표기만 다른 말로 찾았다. 글 카드와 이모지 카드가 함께 있으면 글 카드가 cardId · 나머지는 also. grade = difficulty_score · worth = 알가치 · category = 분류 경로(카드가 없으면 null). state = 올림(유튜브에 올림) · 영상(완성 · 자료) · 대본(7~14회 · 대본 검수 중) · 뺌. ★ 7~14회의 video/slot 은 임시(provisional) — 설계가 회차를 다시 짠다. missing: true = 활성 카드 없음 → 보낼것/새재료-142.json 에 재료.',
  at: new Date().toISOString(), items: ledger }, null, 1) + '\n');

// ── 2. 재료 ──
const VS = JSON.parse(fs.readFileSync('data/pipeline/audit/g123/vstory-facts.json', 'utf8'));
const HAND = JSON.parse(fs.readFileSync('data/pipeline/audit/g123/hand.json', 'utf8'));
const MAT = {
  '몬더그린': { also: [], cat: [ '생활·상식', '세계 언어·어원', '언어 심리' ], core: 'h-5', care: '실제 가사(laid him on the green)는 CSMonitor · wordorigins 로 받침 · 메리엄 웹스터 페이지는 403 — 사전에 실린 일은 CJR(2008) 글로만' },
  '셜록 홈스': { also: ['셜록 홈즈', '홈스', '홈즈'], cat: ['문화·예술', '세계 문학', '19세기 소설'], core: 'h-1', care: '영상 해설 줄기 = 221B 편지(위키 221B Baker Street · Mental Floss) · 힌트(외과의사 모델) = 결과-13 의 조지프 벨 사실 · 결과-05(라이헨바흐 · 되살림)는 다른 줄기 — 해설에 섞지 않는다 · 결과-13 b-14 · b-18 · b-19(Scottish Field) 는 페이지를 못 열어 뺐다' },
  '고별 교향곡': { also: ['고별', '하이든 교향곡 45번'], cat: ['문화·예술', '클래식 음악', '작품·악곡'], core: 'h-4', care: '"다음 날 보내 주었다"는 하이든이 늘그막에 전기작가에게 들려준 이야기(h-2) — 전해지는 이야기로 쓴다 · 1766년이 아니라 1772년(결과-02 doubt)' },
  '감자칩': { also: ['포테이토칩'], cat: ['생활·상식', '세계 음식·요리', '아메리카 음식'], core: 'a-1', legend: true, care: '크럼 · 밴더빌트 일화는 학자들이 거의 다 틀렸다고 본 전설(a-8 ~ a-20) — 영상도 "~전해집니다"로 썼다 · 카드도 전해지는 이야기로만, 단정하지 않는다 · 감자칩이 1817년 요리책까지 거슬러 간다는 사실(a-23)' },
  '다모클레스의 검': { also: ['다모클레스의 칼'], cat: ['생활·상식', '세계 언어·어원', '외국어 표현'], core: 'c-8', legend: true, care: '키케로가 전하는 일화(전설 — 브리태니커 c-16) · 다모클레스 실존은 확인 안 됨 · 칼은 "말총 한 올"(키케로) · 영상 질문의 "왕좌"는 재료로는 "황금 침상"(c-7)' },
  '페트리코': { also: ['페트리코르'], cat: ['자연과학', '지구과학·기상', '대기·기상'], core: 'c-5', care: '페트리코 ≠ 지오스민 — 페트리코는 돌 · 흙에서 증류한 기름 · 그 냄새의 이름(c-4 · c-5), 지오스민은 흙냄새를 내는 성분 가운데 하나(c-11) · 이름 = petra + ichor(c-6)' },
  '완보동물': { also: ['곰벌레', '물곰'], cat: ['자연과학', '동물', '동물의 습성·생태'], core: 'c-1', care: '우주에 있던 기간이 문서마다 다름(ESA 12일 c-4 · 열흘 c-7) — "열흘쯤" · 별명 곰벌레 · 다리 네 쌍(영상 질문 · 힌트)은 재료에 받친 구절이 없다' },
  '택시 수': { also: ['택시수', '하디-라마누잔 수'], cat: ['자연과학', '수학·수 상식', '유명한 수·정리'], core: 'c-8', care: '"침대에서 벌떡" 같은 몸짓은 하디 원문에 없다(결과-04 doubt) · 문병 해는 1917/1918 문서마다 다름' },
  '전기수': { also: [], cat: ['한국', '한국사', '조선 후기'], core: 'c-1', care: '칼로 찔렀다는 이야기는 정조의 말로 전해지는 것(c-9) — 전해지는 이야기로 · "10년 일해 집을 샀다"는 출처 없음(쓰지 않는다)' },
  '웜뱃': { also: ['웜벳'], cat: ['자연과학', '동물', '포유류'], core: 'd-6', care: '창자 길이 · 네모가 생기는 구간이 문서마다 다름(6m · 마지막 50cm d-11 / 약 10m · 마지막 17% d-19 · d-20) — 숫자는 한쪽만 쓰지 말고 피하는 쪽' },
  '현수선': { also: ['커티너리', '카테나리', '현수곡선'], cat: ['자연과학', '수학·수 상식', '도형·기하'], core: 'c-1', care: '가우디가 훅의 암호를 알고 썼다는 말은 문서에 없다 — "같은 원리"로만 잇는다(결과-17 doubt)' },
};
const nextKey = (() => { let mx = 0; for (const f of fs.readdirSync('web-desk/tone/보낼것').filter((f) => /^새재료-\d+\.json$/.test(f) && f !== '새재료-142.json')) for (const it of read('web-desk/tone/보낼것/' + f).items ?? []) mx = Math.max(mx, +String(it.key).replace(/\D/g, '')); return mx; })();
const matItems = []; const dropped = []; let kn = nextKey;
const missing = list.filter((it) => it.L.missing && it.L.state !== '뺌');
for (const it of missing) {
  const m = MAT[it.answer]; if (!m) throw new Error('재료 정의 없음 ' + it.answer);
  const facts = [];
  for (const f of HAND[it.answer] ?? []) facts.push({ ...f, from: '다시 찾아 연 문서(G123)' });
  for (const s of VS[it.answer] ?? []) for (const f of s.facts) facts.push({ ...f, from: 'web-desk/vstory/받은것/' + s.file });
  const ok = [];
  for (const f of facts) {
    const r = check(f.url, f.quote);
    // 두 단 PDF · 띄어 쓴 표기 등 손으로 본 것
    const manual = { 'c-16': '두 단 PDF 의 줄 나눔(같은 문장 — pdftotext 로 확인)', 'c-17': '페이지는 "attracted by" — 뜻 같음(손으로 확인)', 'c-15': '보관본 첫머리가 "Damocles, a courtier of Dionysius I of Syracuse, in Sicily, tyrant from 405 to 367 BCE" — 뜻 같음 · "flourished 4th century" 만 없음' }[f.id];
    if (r.r === 'found' || ((r.r === 'near' || r.r === 'partial') && (r.ratio ?? 0) >= 0.7) || (manual && r.r !== 'unopened')) ok.push({ ...f, check: r.r === 'found' ? 'found' : 'near — ' + (manual ?? `구절 ${Math.round((r.ratio ?? 0) * 100)}% 일치(따옴표 · 띄어쓰기 차이)`) });
    else dropped.push({ key: it.key, answer: it.answer, id: f.id, from: f.from, text: f.text, url: f.url, why: r.r === 'unopened' ? '페이지를 못 엶(403 · 보관본 없음)' : `구절 없음(${r.r} ${r.ratio ?? ''})` });
  }
  const core = ok.find((f) => f.id === m.core);
  const seen = new Set();
  const story = ok.filter((f) => f !== core).filter((f) => { const k = f.from + f.id; if (seen.has(k)) return false; seen.add(k); return true; })
    .map((f) => ({ text: f.text, url: f.url, quote: f.quote, part: f.part, ...(f.legend ? { legend: true } : {}), ref: `${f.from.replace('web-desk/vstory/받은것/', '')}#${f.id}`, check: f.check }));
  kn++;
  it.matKey = 'n' + kn;
  matItems.push({ key: it.matKey, answer: it.answer, also: m.also, major: m.cat[0], mid: m.cat[1], sub: m.cat[2], gradeGuess: it.grade0,
    core: core ? { text: core.text, url: core.url, quote: core.quote, ref: `${core.from.replace('web-desk/vstory/받은것/', '')}#${core.id}`, check: core.check } : null,
    story, hintIdea: null, legend: !!m.legend, care: m.care, why: `영상 ${it.key} 의 정답 — 영상 해설의 줄기(재료 = 영상 이야기를 모은 출처 · 이번에 주소를 다시 열어 구절을 본 것만)`,
    spellNote: '표준국어대사전 검색이 이 PC 에서 열리지 않음(302) — 영상 표기 그대로 · 설계가 표기를 본다', storyDropped: dropped.filter((d) => d.key === it.key).length, spelling: 'video',
    video: { key: it.key, script: it.script } });
}
const MATF = `web-desk/tone/보낼것/새재료-${String(Math.floor(142)).padStart(3, '0')}.json`;
fs.writeFileSync(MATF, JSON.stringify({ done: true, chunk: '새재료-142', lane: 'video', grade: null, made: 'GEN G123 · 2026-11-29 · 영상 정답 중 활성 카드가 없는 것 · 구절은 이번에 주소를 다시 열어 대조(data/pipeline/audit/g123/fetch-log.json)', items: matItems }, null, 1) + '\n');

// ── 3. 영상카드-01 ──
const pack = [];
for (const it of list) {
  if (it.L.state === '뺌') continue;
  if (it.video >= 7 && !it.L.missing) continue;
  const r = it.L.cardId ? R.get(it.L.cardId) : null;
  pack.push({ key: it.key, answer: it.answer, also: r ? varsOf(r.id) : (MAT[it.answer]?.also ?? it.also), cardId: r?.id ?? null,
    video: it.v, card: r ? { question: r.question_text, hint: r.general_hint, explanation: r.explanation } : null,
    sources: it.sources ? sourcesOf(it.sources, it.slot) : (it.matKey ? [...new Set(matItems.find((m) => m.key === it.matKey).story.map((s) => s.url))] : []),
    ...(it.matKey ? { material: `보낼것/새재료-142.json#${it.matKey}` } : {}), grade: r?.difficulty_score ?? null, worth: r?.worth ?? null });
}
function sourcesOf(src, slot) { const out = []; let on = false; for (const s of src) { if (/^\d+번 /.test(s)) { on = s.startsWith(slot + '번 '); continue; } if (on) out.push(s.replace(/^·\s*/, '')); } return out; }
// 재료를 묶음 안에 같이(gpt 가 파일을 따로 열지 않게)
for (const p of pack) if (p.material) { const m = matItems.find((x) => 'n' + x.key.slice(1) === p.material.split('#')[1]); p.materialFacts = { core: m.core, story: m.story.map(({ text, quote, url, legend }) => ({ text, quote, url, ...(legend ? { legend } : {}) })), care: m.care }; }
fs.writeFileSync('web-desk/tone/보낼것/영상카드-01.json', JSON.stringify({ done: true, note: 'G123 · 2026-11-29 — 영상 1~6회 30문제(카드 있음 = 갱신 · 없음 = 새 카드) + 7~14회 중 활성 카드가 없는 정답(새 카드). 지시 = web-desk/tone/지시서-영상카드.md. video = 영상에 쓴 글(1~6회 = quiz-video questions-N.json · 6회는 11-29 낮에 고친 판 / 7~14회 = 받은것/해설/<회>-<자리>-*.json) · card = 지금 실 DB 글(없으면 null) · materialFacts = 새재료-142 의 구절(새 카드만).', items: pack }, null, 1) + '\n');

fs.writeFileSync('data/pipeline/audit/g123/summary.json', JSON.stringify({ dropped, pack: pack.length, mat: matItems.length, list: list.length,
  sameAs0714: list.filter((x) => x.sameAs0714 === false).map((x) => x.key) }, null, 1));
console.log('장부', ledger.length, '· 카드 있음', ledger.filter((e) => !e.missing).length, '· 없음', ledger.filter((e) => e.missing && e.state !== '뺌').length, '· 뺌', ledger.filter((e) => e.state === '뺌').length);
console.log('재료', matItems.length, '건 · 뺀 사실', dropped.length, '· 묶음', pack.length, '장');
