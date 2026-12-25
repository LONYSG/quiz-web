// G192 이름 바꾸기(011 · 014 · k01 · 001~003) — g190-raw/mk-rename.mjs 의 꼴. 가름표(아래) + 지금 실 DB(tmp/g192/live.json) + tmp/g192/namu-all.json → all.json(전체 권장) · rename.json(싣기 도구 load.mjs 가 읽음 · 한 파일)
//   다시 만들기: g125-db … g190-raw/dump.mjs tmp/g192/live.json → collect.mjs → mk-rename.mjs. 고칠 글은 [옛 구절, 새 구절] 이라 글이 바뀌었으면 멈춘다. 쉼 후보는 싣기 파일에 넣지 않는다
import fs from 'node:fs'; import { J, ctxOf, check } from '../g188-raw/gate.mjs'; import { canon } from '../recheck/lib.mjs';
const A = 'data/pipeline/audit/g192-raw/', live = J('tmp/g192/live.json'), M = new Map(live.map((r) => [r.id, r])), ctx = ctxOf(live.filter((r) => r.act)), N = J('tmp/g192/namu-all.json');
const T = '문서 제목이 표준';
// id: { b 묶음, a 새 대표, why, q·h·e: [[옛, 새]], okay: [받아들인 걸림], okayWhy }
export const EDIT = {
  9329: { b: '011', a: '튜링 테스트', why: `${T} · 지금 이름은 질문의 "검사"와 겹침` },
  9101: { b: '011', a: '단성생식', why: T, e: [['처녀생식으로', '단성생식으로']] },
  4871: { b: '011', a: '소빙하기', why: T },
  12384: { b: '011', a: '대하드라마', why: '문서 제목 · 질문이 갈래를 묻고 "KBS"는 질문에 이미 있음' },
  10318: { b: '014', a: '추상화', why: `${T} · 질문도 그림을 묻게 끝을 고침`, q: [['구성하는 미술은 무엇일까요?', '구성하는 그림은 무엇일까요?']], e: [['추상 미술에서', '추상화에서']] },
  920: { b: '014', a: '쓰나미', why: `${T} · 생활에서도 더 익숙한 말`, e: [["일본어 이름인 쓰나미는 '항구의 파도'라는 뜻입니다.", "쓰나미는 일본어로 '항구의 파도'라는 뜻입니다."]] },
  2862: { b: '014', a: '영구동토층', why: `${T} · 뉴스에서도 더 익숙한 말` },
  12538: { b: 'k01', a: '토륨 원자로', why: `${T} · 질문도 원자로를 묻게 끝을 고침`, q: [['바꿔 쓰는 원자력 발전 방식은 무엇일까요?', '바꿔 쓰는 원자력 발전 설비는 무엇일까요?']], e: [['토륨 연료 사이클의 출발 물질인 토륨-232는', '토륨 원자로에 넣는 토륨-232는']] },
  11297: { b: 'k01', a: '타브', why: T, e: [['타블라투어는 르네상스와', '타브는 르네상스와']] },
  9488: { b: 'k01', a: '골드버그 장치', why: T },
  9062: { b: 'k01', a: '불가능의 삼각정리', why: T },
  9696: { b: 'k01', a: '영국-잔지바르 전쟁', why: T, e: [['앵글로-잔지바르 전쟁이', '영국-잔지바르 전쟁이']], okay: ['낱말 "전쟁"'], okayWhy: '질문이 어느 전쟁인지 묻는 갈래 말 · 전부터 있던 것' },
  1195: { b: 'k01', a: '법률 불소급의 원칙', why: T, okay: ['새 대표의 낱말 "원칙"'], okayWhy: '갈래 말이라 이름을 흘리지 않음 · 전부터 있던 것' },
  9646: { b: 'k01', a: '대여과기', why: T, e: [['그레이트 필터를', '대여과기를']] },
  8775: { b: 'k01', a: '반향실 효과', why: `${T} · 질문이 "환경"을 물어 끝을 고침`, q: [['더 강해지는 환경은 무엇일까요?', '더 강해지는 현상은 무엇일까요?']], e: [['처음 이 말은 소리가 여러 번 반사되면서 더 크게 울리는 공간을 가리켰습니다.', '반향실은 처음에 소리가 여러 번 반사되면서 더 크게 울리는 공간을 가리켰습니다.']] },
  12344: { b: '001', a: '피로 파괴', why: `${T} · 지금 이름은 질문의 "금속"과 겹침`, e: [['원인은 금속 피로였습니다', '원인은 피로 파괴였습니다']] },
  8788: { b: '001', a: '브레인 프리즈', why: T },
  708: { b: '001', a: '무중력', why: `${T} · 생활에서 훨씬 익숙한 말`, okay: [], },
  12906: { b: '001', a: '재플리시', why: T, e: [['일본어식 영어의 예로', '재플리시의 예로']] },
  10876: { b: '001', a: '페어플레이 점수', why: `${T} · 질문의 "점수"를 덜어냄`, q: [['순위를 가른 점수는 무엇일까요?', '순위를 가른 기준은 무엇일까요?']], e: [['페어플레이 포인트로', '페어플레이 점수로']] },
  3802: { b: '002', a: '전향력', why: `${T} · 교과서도 같은 이름` },
  1488: { b: '002', a: '고균', why: `${T} · 지금 이름은 질문의 "세균"과 겹침` },
  11865: { b: '003', a: '물 중독', why: T, e: [['수분 중독이', '물 중독이']] },
};
export const REST = { 10820: '문서 없음 · 디자인 · 환경 전공 밖에서 만날 곳이 드묾', 10399: '문서 없음 · 문구의 이름을 만날 곳이 드묾', 9648: '문서 없음(열리는 것은 게임) · 이 이름을 만날 곳이 드묾' };
const ASKED = { 8782: '문서 없음 · 쉴지 이미 여쭌 장(이름은 안 건드림)', 10872: '문서 없음 · 쉴지 이미 여쭌 장(이름은 안 건드림)' };
const KEEP = { 12523: '철갑기병이 쉬운 우리말 · 질문과 힌트(개마무사)가 병종 전반을 물어 그리스말 이름은 좁음', 12370: '입증책임이 뉴스에서 훨씬 익숙 · 문서 제목은 이미 인정 답', 12909: '이미 문서 제목과 같음', 7388: '질문이 사람 이름을 딴 말을 물음', 1486: '시조새가 훨씬 익숙', 2131: '방역 · 뉴스 이름이 인수공통감염병', 6410: '줄임말이 훨씬 익숙 · 정식 이름은 이미 인정 답', 1521: '교과서 이름이 방사성 붕괴', 2165: 'pH 가 훨씬 익숙', 614: '교과서 이름이 셋잇단음표', 1826: '근친교배가 더 익숙', 4335: '우리말 종목 이름', 963: '중계 · 공식 이름이 추가 시간', 2421: '지진 발표의 이름이 규모', 3117: '교과서 이름이 연역법', 2752: '교과서 이름이 증산 작용', 3229: '꼬리말(현상)만 다름', 2470: '꼬리말(설)만 다름',
  7426: '문서는 느와르 전체를 다루고 질문은 옛 할리우드 흑백 영화의 필름 누아르 · 표준 표기도 누아르', 1229: '꼬리말(의 기적)만 다름 · "기적"은 질문에 있음', 8531: '꼬리말(의 기적)만 다름', 6900: '앞말(지반)만 다름 · 뉴스 이름이 액상화', 11488: '앨범이 더 익숙 · 새 이름은 질문의 "음반"과 겹침', 4805: '뉴스 이름이 세계 여성의 날 · 새 이름은 질문의 "국제"와 겹침', 4804: '"의" 하나만 다름', 1333: '꼬리말(제도)만 다름', 11595: '"의" 하나만 다름', 10523: '질문이 행동을 물음 · 교과서 이름이 시민 불복종', 1167: '질문이 뉴턴의 법칙을 물음 · 교과서 이름이 만유인력', 7029: '뉴스 이름이 힉스 입자', 10103: '짧은 이름이 더 익숙 · 긴 이름은 이미 인정 답', 13645: '교과서 이름이 삼원색 · 문서도 같은 말로 적음', 3275: '뉴스 이름이 하이브리드전' };
const out = [], L = []; let stop = 0; const inN = new Set(N.map((x) => x.id));
for (const [i, p] of Object.entries(EDIT)) { const r = M.get(+i), S = { q: r.q, h: r.h, e: r.e, a: p.a, also: [...r.also], g: r.g }; if (!r.act) { console.log('★ 꺼진 장', i); stop++; continue; } if (!inN.has(+i)) console.log('  목록 밖(메모에서 온 장)', i, r.a);
  for (const k of ['q', 'h', 'e']) for (const [x, y] of p[k] ?? []) { if (S[k].split(x).length !== 2) { console.log('★ 옛 구절이 없음', i, x); stop++; } S[k] = S[k].replace(x, y); }
  S.also = [...S.also.filter((t) => canon(t) !== canon(S.a)), ...(canon(r.a) !== canon(p.a) ? [r.a] : [])];
  const bad = check({ id: r.id, a: r.a, also: r.also, q: r.q, hint: r.h, exp: r.e, grade: r.g, path: '' }, S, ctx).filter((m) => !(p.okay ?? []).some((o) => m.includes(o))); if (bad.length) { console.log('걸림', '#' + i, r.a, '→', S.a, bad.join(' / ')); stop++; }
  L.push({ id: r.id, act: 'edit', was: { q: r.q, h: r.h, e: r.e, a: r.a, also: r.also, g: r.g, act: r.act, ref: r.ref, sid: r.sid }, set: S, ...(p.okay?.length ? { okay: p.okay, okayWhy: p.okayWhy } : {}), why: p.why });
  out.push({ b: p.b, id: r.id, a: r.a, to: S.a, verdict: '바꿈', why: p.why, parts: ['q', 'h', 'e'].filter((k) => p[k]) }); }
const did = new Set();
for (const x of N) { if (EDIT[x.id] || did.has(x.id)) continue; did.add(x.id); const base = { b: x.b, id: x.id, a: x.a, to: x.newA, v: x.v }; const add = (verdict, why) => out.push({ ...base, verdict, why });
  if (!x.act) add('이미 쉼', '이미 쉬는 장'); else if (REST[x.id]) add('쉼 후보', REST[x.id]); else if (ASKED[x.id]) add('그대로', ASKED[x.id]); else if (KEEP[x.id]) add('그대로', KEEP[x.id]);
  else if (x.v === 'other') add('그대로', `이름은 맞고 같은 제목의 다른 문서가 열린 것 — ${x.why}`); else if (x.v === 'wider') add('그대로', `더 넓은 문서(${x.newA})만 있음 — 바꾸면 다른 문제가 됨`); else if (x.v === 'spelling') add('그대로', '적는 법만 다름 — 문서 꼴도 이미 받음'); else { console.log('★ 가름 없음', x.b, x.v, x.id, x.a); stop++; } }
if (!process.argv.includes('--no-write')) { fs.writeFileSync(A + 'all.json', JSON.stringify({ done: !stop, cards: out }, null, 1)); fs.writeFileSync(A + 'rename.json', JSON.stringify({ done: !stop, cards: L }, null, 1)); }
const n = {}; for (const x of out) n[x.verdict] = (n[x.verdict] ?? 0) + 1; console.log(out.length, n, stop ? `★ ${stop}` : '걸림 없음');
fs.writeFileSync('tmp/g192/rev-a.json', JSON.stringify(L.map((c) => ({ id: c.id, was: { a: c.was.a, q: c.was.q, h: c.was.h, e: c.was.e, also: c.was.also }, now: { a: c.set.a, q: c.set.q, e: c.set.e, also: c.set.also }, g: c.was.g, why: c.why })), null, 1));
fs.writeFileSync('tmp/g192/rev-k.json', JSON.stringify(out.filter((x) => x.v && x.v !== 'other' && x.verdict !== '이미 쉼').map((x) => ({ id: x.id, a: x.a, 문서제목: x.to, 권장: x.verdict, 까닭: x.why, q: M.get(x.id).q })), null, 1));
fs.writeFileSync('tmp/g192/rev-b.json', JSON.stringify(N.filter((x) => x.v === 'other' && x.act).map((x) => ({ id: x.id, a: x.a, also: x.also, q: x.q, 문서: x.why, path: x.path })), null, 1));
