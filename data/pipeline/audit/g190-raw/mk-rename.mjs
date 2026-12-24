// ② 이름 바꾸기 — 가름표(아래) + 지금 실 DB(tmp/g190/live.json) + tmp/g190/namu-all.json → rename.json(전체 권장) · rename-004 … rename-009.json(싣기 도구 load.mjs 가 읽음)
//   다시 만들기(008 · 009 는 재검수가 실린 뒤 꼭): g125-db … dump.mjs tmp/g190/live.json → node collect.mjs → node mk-rename.mjs. 고칠 글은 [옛 구절, 새 구절] 이라 글이 바뀌었으면 멈춘다
//   쉼 후보는 싣기 파일에 넣지 않는다(찬종이 보고 정한다)
import fs from 'node:fs'; import { J, ctxOf, check } from '../g188-raw/gate.mjs'; import { canon, norm } from '../recheck/lib.mjs';
const A = 'data/pipeline/audit/g190-raw/', live = J('tmp/g190/live.json'), M = new Map(live.map((r) => [r.id, r])), ctx = ctxOf(live.filter((r) => r.act)), N = J('tmp/g190/namu-all.json');
const T = '문서 제목이 표준', SP = '띄어쓰기만 — 재검수 두 판정이 바꾸자고 했으나 도구 흠으로 못 실은 장';
// id: { b 묶음, a 새 대표, why, q·h·e: [[옛, 새]], add: [인정 답 더함], okay: [받아들인 걸림], okayWhy }
export const EDIT = {
  8891: { b: '004', a: '스승의 날', why: SP }, 2192: { b: '006', a: '인공눈', why: SP }, 3738: { b: '007', a: '회귀 분석', why: `${SP} · 문서 제목도 같음 · 질문에 있던 "분석"을 덜어냄`, q: [['추정하는 분석의 이름은', '추정하는 통계 방법의 이름은']] },
  746: { b: '004', a: '입체주의', why: `${T} · 교과서도 두 이름을 같이 씀` },
  10653: { b: '004', a: '일사병', why: `${T} · 생활에서도 더 익숙한 말`, e: [['열탈진을', '일사병을']] },
  9709: { b: '004', a: '루이지애나 구입', why: T }, 5128: { b: '004', a: '스탕달 신드롬', why: T },
  2482: { b: '004', a: '광속', why: `${T} · 지금 이름은 질문의 "속도"와 겹침` },
  5105: { b: '004', a: '양자 터널링', why: `${T} · 질문의 "양자"가 새 이름을 흘려 덜어냄`, q: [['통과하는 양자 현상입니다', '통과하는 현상입니다']] },
  4358: { b: '005', a: '선한 사마리아인 법', why: T }, 68: { b: '005', a: '노출 효과', why: T },
  2108: { b: '005', a: '세븐스 이닝 스트레치', why: '문서는 없음 · 지금 이름은 반만 옮긴 말이고 질문의 "7회"와도 겹침(V178 이 올린 장)' },
  11696: { b: '006', a: '솔라 세일', why: T, e: [['태양돛은', '솔라 세일은']] },
  5597: { b: '006', a: '카두케우스', why: `${T} · 지금 이름은 질문의 "지팡이"와 겹침` },
  5260: { b: '006', a: '노노그램', why: `${T} · 지금 이름은 상품에서 온 별명` },
  10562: { b: '006', a: '코르누코피아', why: `${T} · 지금 이름은 질문의 "뿔"과 겹침`, e: [['풍요의 뿔이', '코르누코피아가']] },
  2572: { b: '007', a: '골든 라즈베리', why: T }, 1212: { b: '007', a: '27세 클럽', why: T },
  12762: { b: '007', a: '노출요법', why: `${T} · 지금 이름은 질문의 "치료"와 겹침`, e: [['노출 치료는', '노출요법은']] },
  2549: { b: '008', a: '십자군 전쟁', why: `${T} · 질문은 원정을 묻는데 십자군은 군대 이름` },
  12476: { b: '008', a: '북학파', why: `${T} · 질문이 "유파"를 물음`, e: [['북학은', '북학파는']] },
  1304: { b: '008', add: ['초당 프레임'], why: '이름은 그대로(더 익숙함) · 문서 제목을 인정 답으로만' },
  1891: { b: '008', add: ['욕구 계층 이론'], why: '이름은 그대로(교과서 이름) · 문서 제목을 인정 답으로만' },
  1893: { b: '009', a: '로르샤흐 테스트', why: `${T} · 지금 이름은 질문의 "검사"와 겹침` },
  2485: { b: '009', a: '질량-에너지 동등성', why: T },
  8732: { b: '009', a: '틴들 현상', why: `${T} · 교과서도 같은 이름 · 질문 끝의 "현상"을 덜어냄`, q: [['드러나는 현상은 무엇일까요?', '드러나는 것을 무엇이라고 할까요?']] },
  1835: { b: '009', a: '사회계약론', why: T },
};
export const REST = { 12067: '문서 없음 · 우리말로 굳은 이름이 아님(whispering gallery 를 옮긴 말)', 12812: '문서 없음 · 영어 관용 표현이라 국내에서 만날 곳이 없음', 8787: '문서 없음 · 알려진 이름은 "환상통"(문서 있음)인데 통증만 가리켜, 살리려면 질문을 환상통으로 다시 써야 함', 9814: '문서 없음 · 만날 곳이 드문 기념일', 11113: '문서 없음 · 만날 곳이 드문 기념일(우리에게 익숙한 것은 11월 4일 점자의 날)', 11568: '문서 없음 · 국내에서 쓰는 곳이 드문 이름', 9817: '문서 없음 · 만날 곳이 드문 기념일', 2552: '문서 없음 · 전술을 풀어 쓴 말. 살리려면 "만구다이"(문서 있음)를 묻게 다시 쓰기' };
const KEEP = { 3248: '연극 교과서 이름이 사실주의 · 문서는 예술 전반', 2771: '달력 · 뉴스의 이름이 유엔의 날', 2249: '꼬리말(제도)만 다름', 1885: '새 이름의 "복종" · "실험"이 질문에 있음 · 지금 이름이 더 흔함', 5705: '생활에서 낫아웃이 훨씬 익숙 · 새 이름은 질문의 "스트라이크"와 겹침', 6910: '꼬리말(현상)만 다름 · 뉴스는 열돔', 6354: '생활에서 잠수병이 훨씬 익숙', 3218: '꼬리말(제도)만 다름', 11197: '여행 · 방송에서 마니차가 더 익숙', 3197: '꼬리말(푸드)만 다름 · 코셔가 익숙', 602: '교과서 이름이 자연상수', 1444: '빅뱅이 훨씬 익숙 · 새 이름은 질문의 "우주"와 겹침', 11897: '새 이름의 "아이돌" · "징크스"가 질문에 있음', 1788: '생활에서 팬데믹이 훨씬 익숙(찬종의 보기)', 1129: '병원 · 뉴스 이름이 아나필락시스', 6565: '꼬리말(제)만 다름', 1333: '꼬리말(제도)만 다름', 182: '문서 제목은 줄임말 · 정식 이름이 뉴스에서 익숙', 12010: '꼬리말(베팅법)만 다름', 11109: '질문이 "표시를 통틀어" 물어 셈여림표가 맞음 · 음악 교과서 이름', 11342: '문서 제목은 줄임말(이미 인정 답)', 6242: '뉴스 이름이 다우 지수', 3274: '새 이름의 "전쟁"이 질문에 있음 · 뉴스는 사이버전', 2988: '꼬리말(제)만 다름', 7305: '질문이 낮춰 말하는 표현 "신파"를 물음', 7266: '교과서 이름이 런던 스모그 · 새 이름의 1952년이 질문에 있음', 6391: '교과서 이름이 나폴레옹 법전', 6750: '교과서 · 뉴스 이름이 밴드왜건 효과 · 힌트가 그 이름의 유래', 1577: '사진 용어 문서는 없음 · 골든아워가 익숙', 10464: '"우분투(철학)" 문서가 따로 있음 — 이름 같음', 9945: '문서는 염지로 이어지나 다른 조리 · 요리책의 익숙한 이름', 11673: '놀이 문서를 못 찾음 — 이름을 바꿀 근거 없음', 12212: '"트리플 크라운" 문서가 있고 이름 같음', 11033: '문서는 법률 이름 · 질문은 책임을 물음', 8762: '문서 제목이 "역선택"으로 같음', 13981: '문서 제목은 패권(이미 인정 답) · 그람시의 말은 헤게모니', 1946: '이미 문서 제목과 같음', 1921: '이미 문서 제목과 같음(G188)', 9313: '이미 문서 제목과 같음(묶음 007 에서 바뀜)' };
const out = [], B = {}; let stop = 0;
for (const [i, p] of Object.entries(EDIT)) { const r = M.get(+i), S = { q: r.q, h: r.h, e: r.e, a: p.a ?? r.a, also: [...r.also], g: r.g }; if (!r.act) { console.log('★ 꺼진 장', i); stop++; continue; }
  for (const k of ['q', 'h', 'e']) for (const [x, y] of p[k] ?? []) { if (S[k].split(x).length !== 2) { console.log('★ 옛 구절이 없음', i, x); stop++; } S[k] = S[k].replace(x, y); }
  S.also = [...S.also.filter((t) => canon(t) !== canon(S.a)), ...(p.a && canon(r.a) !== canon(p.a) ? [r.a] : []), ...(p.add ?? [])];
  const bad = check({ id: r.id, a: r.a, also: r.also, q: r.q, hint: r.h, exp: r.e, grade: r.g, path: '' }, S, ctx).filter((m) => !(p.okay ?? []).some((o) => m.includes(o))); if (bad.length) { console.log('걸림', '#' + i, r.a, '→', S.a, bad.join(' / ')); stop++; }
  (B[p.b] ??= []).push({ id: r.id, act: 'edit', was: { q: r.q, h: r.h, e: r.e, a: r.a, also: r.also, g: r.g, act: r.act, ref: r.ref, sid: r.sid }, set: S, ...(p.okay ? { okay: p.okay, okayWhy: p.okayWhy } : {}), why: p.why });
  out.push({ b: p.b, id: r.id, a: r.a, to: S.a, verdict: p.a ? '바꿈' : '그대로', why: p.why, parts: ['q', 'h', 'e'].filter((k) => p[k]), add: p.add }); }
for (const x of N) { if (EDIT[x.id]) continue; const base = { b: x.b, id: x.id, a: x.a, to: x.newA, v: x.v }; if (REST[x.id]) out.push({ ...base, verdict: '쉼 후보', why: REST[x.id] }); else if (!x.act) out.push({ ...base, verdict: '이미 쉼', why: '재검수 · G187 에서 쉼' });
  else if (x.v === 'other') out.push({ ...base, verdict: '그대로', why: `이름은 맞고 같은 제목의 다른 문서가 열린 것 — ${x.why}` }); else if (KEEP[x.id]) out.push({ ...base, verdict: '그대로', why: KEEP[x.id] }); else if (x.v === 'wider') out.push({ ...base, verdict: '그대로', why: `더 넓은 문서(${x.newA})만 있음 — 바꾸면 다른 문제가 됨` }); else if (x.v === 'spelling') out.push({ ...base, verdict: '그대로', why: '적는 법만 다름 — 문서 꼴도 이미 받음' }); else { console.log('★ 가름 없음', x.b, x.v, x.id, x.a); stop++; } }
fs.writeFileSync(A + 'rename.json', JSON.stringify({ done: !stop, cards: out }, null, 1)); for (const b of ['004', '005', '006', '007', '008', '009']) fs.writeFileSync(`${A}rename-${b}.json`, JSON.stringify({ done: !stop, cards: B[b] ?? [] }, null, 1));
const n = {}; for (const x of out) n[x.verdict] = (n[x.verdict] ?? 0) + 1; console.log(out.length, n, Object.entries(B).map(([k, v]) => `${k}:${v.length}`).join(' '), stop ? `★ ${stop}` : '걸림 없음');
fs.writeFileSync('tmp/g190/rev-a.json', JSON.stringify(Object.values(B).flat().map((c) => ({ id: c.id, was: { a: c.was.a, q: c.was.q, h: c.was.h, e: c.was.e, also: c.was.also }, now: { a: c.set.a, q: c.set.q, e: c.set.e, also: c.set.also }, why: c.why })), null, 1));
fs.writeFileSync('tmp/g190/rev-k.json', JSON.stringify(out.filter((x) => x.v && x.v !== 'other' && x.verdict !== '이미 쉼').map((x) => ({ id: x.id, a: x.a, 문서제목: x.to, 권장: x.verdict, 까닭: x.why, q: M.get(x.id).q })), null, 1));
fs.writeFileSync('tmp/g190/rev-b.json', JSON.stringify(N.filter((x) => x.v === 'other' && x.act).map((x) => ({ id: x.id, a: x.a, also: x.also, q: x.q, 문서: x.why, path: x.path })), null, 1));
