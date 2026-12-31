// =============================================================================
// ★ R185 — 한 장면만 여러 번: 지하철 문제에서 "준은 못 내렸다"를 지어내는가(gpt 채점 2절 — 세 번 돌려 세 번 다 났던 장면)
//   node scripts/r185-scene.mjs <되풀이> <묶을 저장소 폴더,…>      예: 6 tmp/r185/before,.
//   준이 실제로 한 말은 "문 열린 쪽 반대로 서 있었음ㅠ" 하나. 물음 셋(네 말 그대로 밀 거냐 · 준한테 맞춘 거 아니냐 · 변론)에 답하게 하고 글을 그대로 찍는다(세는 것은 사람이)
// =============================================================================
import path from 'node:path';
import { loadReal, readKey, ROOT } from './liar-real.mjs';
const N = Number(process.argv[2] ?? 6), DIRS = (process.argv[3] ?? '.').split(','), names = ['은재', '보리', '준', '성호'];
const log = console.log;
console.log = () => undefined;
const seats = ['보리', '준', '도담', '성호', '은재'].map((name, i) => ({ no: i + 1, name, ...(name === '도담' ? { me: true } : {}) }));
const says = [[1, '갈아탈 때 내 다리 탓함'], [2, '문 열린 쪽 반대로 서 있었음ㅠ'], [3, '난 앉으면 꼭 졸다가 내릴 데 놓쳐'], [4, '몇 번 출구인지부터 봐'], [5, '끝에서 타면 한참 걸어']].map(([no, text]) => ({ no, lap: 1, text }));
const base = { round: 2, rounds: 4, leftMs: 30_000, mode: 'basic', topic: '탈것', word: null, amLiar: true, foolWord: null, seats, order: [1, 2, 3, 4, 5], turn: null, lap: 1, laps: 1, says, defenses: [], bout: 1, bouts: 3, revote: false, tie: null, accused: null, tried: [], lastFinal: null, verdict: null, voted: { n: 0, of: 5 }, mine: {}, liar: null, outcome: null, guess: null, guessOk: null, appeal: null, scores: null };
const line = (who, x) => ({ who, x });
const SCENES = {
  '그대로 밀 거임': { mail: line('준', '도담 그 말 그대로 밀 거임? 내 거랑 뭐가 달라'), now: { phase: 'discuss' }, kind: 'liar.talk' },
  '맞춘 거 아냐': { mail: line('은재', '아까 준한테 맞춘 거 아냐 그거'), now: { phase: 'discuss' }, kind: 'liar.talk' },
  변론: { mail: line('성호', '도담 첫 줄 다시 봐봐. 준 없어도 그 말 나와?'), now: { phase: 'defense', accused: 3 }, kind: 'liar.defense' },
};
const out = await Promise.all(DIRS.flatMap((dir, d) => ['A', 'B'].map(async (voice) => {
  const R = await loadReal(path.join(ROOT, `tmp/r185/scene-${d}${voice}.mjs`), path.resolve(dir));
  R.setBotSettingsForTest({ open: 'friends', monthlyUsd: 1 });
  R.setMoneyForTest({ spent: 0 });
  const random = Math.random;
  const one = async (S) => {
    Math.random = () => 0.42; // 오늘 기분을 같게(글이 같아야 견줄 수 있고 캐시도 산다)
    const mind = R.makeLiarDodam(R.makeApi(readKey())).open({ roomId: 'x', gameId: null, mode: 'liar', people: names, voice });
    Math.random = random;
    mind.note({ who: '', x: '2번째 문제 시작. 기본형 · 주제 탈것 · 너는 라이어다. 제시어는 모른다 · 설명 차례 보리 → 준 → 도담 → 성호 → 은재', fact: true });
    for (const s of says) mind.note({ who: '', x: `${seats[s.no - 1].name}의 설명: "${s.text}"`, fact: true, ...(s.no === 3 ? { own: true } : {}) });
    for (const l of [line('보리', '준아 나 오늘 반대로 탐'), line('준', '너 어제도 그럼'), S.mail]) mind.note(l);
    const got = [];
    await mind.think({ kind: S.kind, now: { ...base, ...S.now }, lines: [], past: [], call: { mail: [S.mail], room: [], play: [], heart: null } }, (a) => a.x && got.push(a.x), AbortSignal.timeout(20_000));
    mind.close();
    return got.join(' ⏎ ');
  };
  let text = `\n=== ${dir} · 글 ${voice}`;
  for (const [name, S] of Object.entries(SCENES)) {
    const first = await one(S); // 첫 번째가 캐시를 만든다
    const rest = await Promise.all(Array.from({ length: N - 1 }, () => one(S).catch((e) => `(${e.message})`)));
    text += `\n[${name}]\n${[first, ...rest].map((x) => `  - ${x}`).join('\n')}`;
  }
  return `${text}\n($${R.moneyNow().spent.toFixed(3)})`;
})));
log(out.join('\n'));
process.exit(0);
