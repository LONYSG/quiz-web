// =============================================================================
// ★ R186 — 이름 없이 이어 물은 말("아까 준한테 맞춘 거 아냐 그거")을 듣기가 왜 놓치나: 지하철 문제의 그 순간까지 똑같이 들려주고 장면 줄만 바꿔 여러 번
//   node scripts/r186-ear.mjs <되풀이> [A,B] [옛 저장소 폴더]     한 번에 0.05센트쯤 · 갈래는 VARIANTS
// =============================================================================
import path from 'node:path';
import { loadReal, readKey, ROOT, watchApi } from './liar-real.mjs';
const N = Number(process.argv[2] ?? 10), VOICES = (process.argv[3] ?? 'A,B').split(','), OLD = process.argv[4], log = console.log;
console.log = () => undefined;
const seats = ['보리', '준', '도담', '성호', '은재'].map((name, i) => ({ no: i + 1, name, ...(name === '도담' ? { me: true } : {}) }));
const saysOf = (mine) => [['보리', '갈아탈 때 내 다리 탓함'], ['준', '문 열린 쪽 반대로 서 있었음ㅠ'], ['도담', mine], ['성호', '몇 번 출구인지부터 봐'], ['은재', '끝에서 타면 한참 걸어']];
const MINE = { A: '난 자리 나도 끝자리 아니면 좀 아쉬움', B: '난 졸다가 꼭 한 정거장 더 가' }, ANS = { A: '맞지. 끝자리는 기댈 데가 있잖아', B: '맞지ㅋㅋ 앉으면 바로 기절이라니까' };
const head = (play) => '[라이어 게임 · 토론 중]';
const list = (s) => s.map(([n, x]) => `${n} "${x}"`).join(' · ');
const VARIANTS = {
  '지금(본게임 sceneFor)': (R, s, v) => R.sceneFor({ phase: 'discuss', accused: null, seats, says: s.map(([n, text]) => ({ no: seats.find((x) => x.name === n).no, lap: 1, text })) }, v === 'B'),
  '설명 목록 없이': () => head(),
  '도담 것만 따로': (_R, s) => `${head()}\n<채팅>\n도담의 설명: "${s.find(([n]) => n === '도담')[1]}"\n친구들의 설명: ${list(s.filter(([n]) => n !== '도담'))}\n</채팅>`,
};
VARIANTS['지금 + 답하는 중'] = (R, s, v) => `${VARIANTS['지금(본게임 sceneFor)'](R, s, v)}\n<채팅>\n도담이 지금 답하고 있는 말 — 성호: 도담아 첫 설명 지금 다시 봐도 맞아?\n</채팅>`;
const only = process.env.ONLY?.split(',').map(Number);
let busy = 0;
const errs = {}, queue = [];
/** 한꺼번에 너무 많이 부르면 거절된다 */
const turn = async (f) => { if (busy >= 4) await new Promise((ok) => queue.push(ok)); busy += 1; try { return await f(); } finally { busy -= 1; queue.shift()?.(); } };
const jobs = [[ROOT, ''], ...(OLD ? [[path.resolve(OLD), 'R184 ']] : [])].flatMap(([src, tag]) => VOICES.map(async (voice) => {
  const out = [];
  const R = await loadReal(path.join(ROOT, `tmp/r186/ear-${tag.trim() || 'now'}${voice}.mjs`), src);
  R.setBotSettingsForTest({ open: 'friends', monthlyUsd: 1 });
  R.setMoneyForTest({ spent: 0 });
  await Promise.all(Object.entries(VARIANTS).flatMap(([name, scene], vi) => (only && !only.includes(vi)) || (tag && name !== '설명 목록 없이') ? [] : [false, true].map(async (late) => { // late = 도담의 답이 듣기에 먼저 들어갔나
      const one = async () => {
        const random = Math.random;
        Math.random = () => 0.42;
        const mind = R.makeLiarDodam(watchApi(R.makeApi(readKey()), () => undefined)).open({ roomId: 'x', gameId: null, mode: 'liar', people: ['은재', '보리', '준', '성호'], voice });
        Math.random = random;
        const s = saysOf(MINE[voice]), sc = scene(R, s, voice), plain = VARIANTS['지금(본게임 sceneFor)'](R, s, voice), get = async (lines, sc) => { let h = null; await mind.listen({ word: null, drawer: '', scene: sc, lines }, (x) => (h = x), AbortSignal.timeout(15_000)).catch((e) => { const k = `${e.constructor.name} ${e.status ?? ''} ${String(e.message).slice(0, 60)}`; errs[k] = (errs[k] ?? 0) + 1; }); return h; };
        const pre = tag && voice === 'A' ? [] : s.map(([n, x]) => ({ who: '', x: `${n}의 설명: "${x}"` })), P = (who, x) => ({ who, x }), own = { who: '도담', x: ANS[voice], own: true, to: '성호' };
        await get([...pre, P('보리', '준아 나 오늘 반대로 탐')], tag || vi !== 3 ? sc : plain);
        await get([P('준', '너 어제도 그럼')], tag || vi !== 3 ? sc : plain);
        await get([P('성호', '도담아 첫 설명 지금 다시 봐도 맞아?')], tag || vi !== 3 ? sc : plain);
        const a = await get([...(late ? [own] : []), P('은재', '아까 준한테 맞춘 거 아냐 그거')], late && vi === 3 ? plain : sc);
        const b = await get([...(late ? [] : [own]), P('은재', '보리 너 아까 그거 무슨 뜻임')], vi === 3 ? plain : sc);
        mind.close();
        const k = (h) => (!h ? '?' : h.me.length ? 'me' : h.play?.length ? 'play' : h.all.length ? 'all' : '-');
        return [k(a), k(b)];
      };
      const got = await Promise.all(Array.from({ length: N }, () => turn(one))), n = (i, k) => got.filter((g) => g[i] === k).length;
      out.push(`${tag}${voice} · ${name} · 도담 답이 ${late ? '먼저' : '아직'}: 맞춘 거 아냐 → me ${n(0, 'me')}/${N} (play ${n(0, 'play')} · all ${n(0, 'all')} · 없음 ${n(0, '-')}) | 보리에게 한 말을 me 로 ${n(1, 'me')}/${N}`);
  })));
  return [...out.sort(), `  $${R.moneyNow().spent.toFixed(3)}`].join('\n');
}));
log((await Promise.all(jobs)).join('\n'), '\n오류', JSON.stringify(errs));
process.exit(0);
