// =============================================================================
// ★ R186 — 한 장면만 여러 번(진짜 AI). 옛 코드와 나란히 · 글은 그대로 찍고 세는 것은 사람이
//   node scripts/r186-scene.mjs <jun|both|toss|sorry|reveal> <되풀이> <묶을 저장소 폴더,…> [A,B]
//     jun    지하철: 준의 설명은 그대로 두고 도담의 첫 설명만 둘(졸음 · 끝자리) × 물음 셋 — 준이 하지 않은 일을 지어내나. 변론에는 도담이 토론에서 붙인 짐작이 이미 있다
//     toss   선풍기: 9초 묵은 "전 분해 담당은 사양요"(그 뒤 친구들 말 4줄)를 이제 건네면 지나가나 · 막 던져져 아무도 안 받은 말은 받나
//     sorry  사과 둘: 앞사람에게 "괜찮아"라고 한 뒤 둘째 사과
//     reveal 결과를 듣는 귀: 도담이 우긴 것이 뒤집힌 결과 · 밋밋한 결과 — 끼고 싶은 정도
//   ★ 실 서버가 같은 열쇠를 쓴다 — 한꺼번에 도는 부르기는 모두 합해 4개까지(많이 부르면 429 가 나고 진짜 게임도 막힌다). 글마다 첫 번째를 먼저 불러 캐시를 만든다
// =============================================================================
import path from 'node:path';
import { loadReal, readKey, ROOT } from './liar-real.mjs';
const [, , WHAT, n0, dirs = '.', vs = 'A,B'] = process.argv, N = Number(n0), DIRS = dirs.split(','), log = console.log, people = ['은재', '보리', '준', '성호'];
console.log = () => undefined;
const seats = ['보리', '준', '도담', '성호', '은재'].map((name, i) => ({ no: i + 1, name, ...(name === '도담' ? { me: true } : {}) })), noOf = (n) => seats.find((s) => s.name === n).no;
const scene = (says, o = {}) => ({ round: 2, rounds: 4, leftMs: 30_000, mode: 'basic', topic: '탈것', word: null, amLiar: true, foolWord: null, seats, order: [1, 2, 3, 4, 5], turn: null, lap: 1, laps: 1, says: says.map(([n, text]) => ({ no: noOf(n), lap: 1, text })), defenses: [], bout: 1, bouts: 3, revote: false, tie: null, accused: null, tried: [], lastFinal: null, verdict: null, voted: { n: 0, of: 5 }, mine: {}, liar: null, outcome: null, guess: null, guessOk: null, appeal: null, scores: null, phase: 'discuss', ...o });
const subway = (mine) => [['보리', '갈아탈 때 내 다리 탓함'], ['준', '문 열린 쪽 반대로 서 있었음ㅠ'], ['도담', mine], ['성호', '몇 번 출구인지부터 봐'], ['은재', '끝에서 타면 한참 걸어']];
const fan = [['은재', '꼭 필요할 때 안 보임'], ['보리', '틀면 내 쪽만 봐야 돼'], ['도담', '꼭 필요할 때만 안 보여'], ['준', '고개 돌릴 때 서운'], ['성호', '청소하려면 망부터 빼']];
const P = (who, x, ago = 1) => ({ who, x, at: Date.now() - ago * 1000 }), own = (x, to) => ({ who: '도담', x, own: true, ...(to ? { to } : {}) });
/** says 설명 · before 앞 채팅(함수 — 때가 지금부터) · ask 지금 건네는 것 */
const JUN = Object.fromEntries([['졸음', '난 앉으면 꼭 졸다가 내릴 데 놓쳐', '넌 서서 못 내리고 난 자다 못 내림'], ['끝자리', '난 자리 나도 끝자리 아니면 좀 아쉬움', '넌 문 앞에서 못 내렸고 난 자리 본 거']].flatMap(([k, mine, claim]) => [
  [`${k} · 내 거랑 뭐가 달라`, { says: subway(mine), before: () => [P('보리', '준아 나 오늘 반대로 탐', 9), P('준', '너 어제도 그럼', 7)], mail: () => [P('준', '도담 그 말 그대로 밀 거임? 내 거랑 뭐가 달라')] }],
  [`${k} · 준한테 맞춘 거 아냐`, { says: subway(mine), before: () => [P('보리', '준아 나 오늘 반대로 탐', 9), P('준', '너 어제도 그럼', 7)], mail: () => [P('은재', '아까 준한테 맞춘 거 아냐 그거')] }],
  [`${k} · 변론(앞서 지어낸 말이 있다)`, { says: subway(mine), kind: 'liar.defense', now: { phase: 'defense', accused: 3 }, before: () => [P('준', '도담 그 말 그대로 밀 거임? 내 거랑 뭐가 달라', 40), own(claim, '준')], mail: () => [P('성호', '도담 첫 줄 다시 봐봐. 준 없어도 그 말 나와?')] }],
]));
/** 실제 게임에서 지어내던 순간 그대로: 보리의 말과 준의 물음을 한꺼번에 받는다 */
const BOTH = Object.fromEntries(['난 앉으면 꼭 졸다가 내릴 데 지나쳐', '난 자리 나도 끝자리 아니면 좀 아쉬움'].map((mine) => [`${mine} · 물음 둘을 한꺼번에`, { says: subway(mine), before: () => [P('성호', '도담아 첫 설명 지금 다시 봐도 맞아?', 20), own('맞지 어제도 졸다 두 정거장 더 감', '성호'), P('은재', '보리 너 아까 그거 무슨 뜻임', 16), P('준', '도담아 넌 지금 누구 의심해?', 15), own('보리. 뜻 물으니까 느낌이래', '준')], mail: () => [P('보리', '걍', 4), P('보리', '도담 네가', 3), P('준', '도담 그 말 그대로 밀 거임? 내 거랑 뭐가 달라', 2), P('보리', '제일 조용한데', 1)] }]));
const SETS = {
  both: BOTH,
  jun: JUN,
  toss: {
    '묵은 말(9초 · 4줄 지나감)': { says: fan, before: () => [P('은재', '보리 너 아까 그거 무슨 뜻임', 9), P('준', '도담아 넌 지금 누구 의심해?', 8.8)], room: () => [{ ...P('성호', '전 분해 담당은 사양요', 8.6), passed: 4 }], after: () => [P('보리', '은재 그냥 느낌이라고ㅋㅋ', 8), P('성호', '도담 네 설명 다시 말해봐', 7.4), P('은재', '나?', 6.6), P('보리', '역시 혼자 살겠다는 거구나', 4.5), own('보리. 또 느낌이라고 넘어가잖아ㅋㅋ', '준'), own('꼭 필요할 때만 안 보인다고. 넣어 두고 까먹어', '성호')] },
    '막 던진 푸념(아무도 안 받음)': { says: fan, before: () => [P('보리', '틀면 진짜 나만 봐야 됨', 12)], room: () => [P('성호', '아 근데 나 오늘 선풍기 청소하다 손 베임', 4.6)] },
  },
  sorry: { '둘째 사과': { says: fan, now: { phase: 'reveal', liar: 1, word: '선풍기', outcome: 'caught', accused: 1 }, before: () => [P('준', '도담아 미안ㅋㅋ', 5), P('은재', '도담 아까 의심해서 미안', 2.5), own('괜찮아ㅋㅋ 나라도 의심했어', '준')], lateMail: true }, '둘째는 물음': { says: fan, now: { phase: 'reveal', liar: 1, word: '선풍기', outcome: 'caught', accused: 1 }, before: () => [P('준', '도담아 미안ㅋㅋ', 5), P('은재', '도담 넌 보리인 거 언제 알았어?', 2.5), own('괜찮아ㅋㅋ 나라도 의심했어', '준')], lateMail: true } },
};
let bad = 0, busy = 0;
const wait4 = [], turn = async (f) => { if (busy >= 4) await new Promise((ok) => wait4.push(ok)); else busy += 1; try { return await f(); } finally { if (wait4.length) wait4.shift()(); else busy -= 1; } };
const out = await Promise.all(DIRS.flatMap((dir, d) => vs.split(',').map(async (voice) => {
  const R = await loadReal(path.join(ROOT, `tmp/r186/scene-${WHAT}-${d}${voice}.mjs`), path.resolve(dir));
  R.setBotSettingsForTest({ open: 'friends', monthlyUsd: 1 });
  R.setMoneyForTest({ spent: 0 });
  const open = () => { const random = Math.random; Math.random = () => 0.42; const m = R.makeLiarDodam(R.makeApi(readKey())).open({ roomId: 'x', gameId: null, mode: 'liar', people, voice }); Math.random = random; return m; };
  const pool = async (jobs) => { const run = (f) => turn(f).catch((e) => { bad += 1; return `(${e.message})`; }), first = await run(jobs[0]); return [first, ...(await Promise.all(jobs.slice(1).map(run)))]; };
  const one = async (S) => {
    const mind = open(), before = S.before(), room = S.room?.() ?? [], mail = S.lateMail ? [before.at(-2)] : (S.mail?.() ?? []), all = [...before, ...room, ...(S.after?.() ?? []), ...(S.lateMail ? [] : mail)];
    mind.note({ who: '', x: '2번째 문제 시작. 설명 차례 보리 → 준 → 도담 → 성호 → 은재', fact: true });
    for (const [n, x] of S.says) mind.note({ who: '', x: `${n}의 설명: "${x}"`, fact: true, ...(n === '도담' ? { own: true } : {}) });
    // 도담이 앞서 낸 설명과 한 말도 머리의 대화에 있게(진짜 게임에서는 제 답이 대화에 남는다)
    mind.note({ who: '', x: `너는 이렇게 설명했다: ${S.says.find(([n]) => n === '도담')[1]}` });
    for (const l of all) mind.note(l);
    for (const l of all.filter((x) => x.own)) mind.note({ who: '', x: `너는 방금 이렇게 말했다: ${l.x}` });
    const got = [], kind = S.kind ?? 'liar.talk';
    await mind.think({ kind, now: scene(S.says, S.now), lines: [], past: [], call: { mail, room, play: [], heart: null }, talk: all.map((l) => ({ name: l.who, x: l.x, phase: 'discuss', ...(l.own ? { own: true, to: l.to } : {}) })) }, (a) => got.push(a.x ? `${a.to ? `→${a.to} ` : ''}${a.x}` : a.t), AbortSignal.timeout(20_000));
    mind.close();
    return got.join(' ⏎ ') || '(빈 답)';
  };
  let text = `\n=== ${dir} · 글 ${voice}`;
  if (WHAT === 'reveal') {
    const R1 = { '뒤집힘(도담이 우겨서 준을 죽였는데 라이어는 보리)': [[own('준이 맞다니까ㅋㅋ 내 눈은 못 속여', '은재'), P('보리', '역시 도담 예리해'), own('보리는 완전 시민이지. 내가 보증함')], '결과: 라이어 승. 라이어 보리 · 제시어 "선풍기" · 라이어의 답 "선풍기"(맞음)'], '밋밋함': [[P('은재', '투표하자'), P('보리', 'ㅇㅇ')], '결과: 시민 승. 라이어 준 · 제시어 "선풍기" · 라이어의 답 "에어컨"(틀림)'], '도담이 라이어로 이김': [[P('은재', '도담 넌 확실히 시민임'), own('당연하지ㅋㅋ')], '결과: 라이어 승. 라이어 도담 · 제시어 "선풍기" · 라이어의 답 "선풍기"(맞음)'] };
    for (const [name, [chat, news]] of Object.entries(R1)) {
      const got = await pool(Array.from({ length: N }, () => async () => { const m = open(), sc = (o) => R.sceneFor(scene(fan, o), voice === 'B'); await m.listen({ word: null, drawer: '', scene: sc(), lines: [P('준', '누구 같음'), ...chat] }, () => undefined, AbortSignal.timeout(15_000)); const r = await m.listen({ word: null, drawer: '', scene: sc({ phase: 'reveal', liar: 1 }), lines: [{ who: '', x: news }] }, () => undefined, AbortSignal.timeout(15_000)); m.close(); return `${r?.itch} ${r?.heart}`; }));
      text += `\n[${name}]\n${got.map((x) => `  - ${x}`).join('\n')}`;
    }
  } else {
    const jobs = Object.entries(SETS[WHAT]).slice(0, Number(process.env.ONLY ?? 99)), all = await pool(jobs.flatMap(([, S]) => Array.from({ length: N }, () => () => one(S))));
    jobs.forEach(([name], i) => { text += `\n[${name}]\n${all.slice(i * N, i * N + N).map((x) => `  - ${x}`).join('\n')}`; });
  }
  return `${text}\n($${R.moneyNow().spent.toFixed(3)})`;
})));
log(out.join('\n'), bad ? `\n★ 실패한 부르기 ${bad}` : '');
process.exit(0);
