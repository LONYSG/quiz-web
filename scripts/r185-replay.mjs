// =============================================================================
// ★ R185 ⓐ — 찬종이 시험 화면에서 한 두 문제(tmp/liar-bot/play/결과.jsonl)를 본게임 코드에 되돌려 돌린다
//   node scripts/r185-replay.mjs <이름> <A|B> <1|2 문제> [묶을 저장소 폴더]     진짜 시각대로라 1번 3분 · 2번 4분 반 — 나란히 돌린다
//   사람 말 · 사람 표 · 단계가 바뀐 때 = 기록 그대로. 도담의 표는 단계가 끝나는 순간 기록의 것으로 맞춘다(흐름이 달라지지 않게) → 재는 것은 듣기 · 때 · 짝뿐이다.
//   남기는 것: tmp/r185/replay-<이름>.json · .md
// =============================================================================
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { liarStore, loadReal, openRoom, readKey, ROOT, save, say, watchApi } from './liar-real.mjs';

const [, , BASE, VOICE, NO, SRC] = process.argv, NAME = `${BASE}-${VOICE}${NO}`;
const R = await loadReal(path.join(ROOT, `tmp/r185/${NAME}.bundle.mjs`), SRC ? path.resolve(SRC) : ROOT);
const { BOT_ID } = R.shared, L = readFileSync(path.join(ROOT, 'tmp/liar-bot/play/결과.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((l) => l.game === '261231132436');
const T = (l) => Date.parse(l.at), first = L.findIndex((l) => l.k === 'round' && l.no === Number(NO)), stop = L.findIndex((l, i) => i > first && l.k === 'round');
L.splice(0, first); if (stop > 0) L.splice(stop - first);
const T0 = T(L[0]), END = T(L.filter((l) => l.k === 'line').at(-1)) + 9_000;
const rounds = L.filter((l) => l.k === 'round'), names = ['준호', '서연', '태민'], id = (n) => (n === '도담' ? BOT_ID : n);
const phases = L.filter((l) => l.k === 'phase').map((l) => ({ at: T(l) - T0, no: 1, phase: l.phase }));
const people = L.filter((l) => l.k === 'line' && names.includes(l.who)).map((l) => ({ at: T(l) - T0, who: l.who, x: l.x, kind: l.kind }));
const votes = L.filter((l) => (l.k === 'vote' || l.k === 'final')).map((l) => ({ at: T(l) - T0, k: l.k, who: l.who, x: l.x }));

const api = watchApi(R.makeApi(readKey()), (c) => calls.push({ ...c, at: c.at - S0, system: undefined }));
const calls = [], trace = [], out = [];
let S0 = 0, done = false;
globalThis.__liarReal = { emit: (room, e, p) => { if (e === 'chat.message') out.push({ at: Date.now() - S0, who: p.system ? '' : p.nickname, x: p.text }); }, trace: (_r, what, d) => trace.push({ at: Date.now() - S0, what, ...d }), finish: () => (done = true) };
R.setBotSettingsForTest({ open: 'friends', monthlyUsd: 1 });
R.setMoneyForTest({ spent: 0 });
R.setBotBrain(R.makeLiarDodam(api), 'liar');
const store = liarStore(R), room = openRoom(R, { names, voice: VOICE, settings: { minigameRounds: 2 } });
const itemOf = (kw) => store.sets.flatMap((s) => s.items).find((x) => x.label === kw || x.name === kw);
R.eng.liarTestRounds(room, rounds.map((r) => ({ itemId: itemOf(r.제시어).id, foolWord: null, liar: id(r.라이어), order: r.차례.map(id) })));
const log = console.log; console.log = () => {};
S0 = Date.now();
R.eng.startLiarGame(room, store, new Map());
// 도담의 설명이 나가는 때도 기록과 같게(뜸은 무작위라 — 9.0초 · 3.6초)
const SAY = NO === '1' ? 8_900 : 3_500;
let pi = 1, pp = 0, vi = 0;
const cur = () => room.game.liar.cur;
await new Promise((ok) => {
  const h = setInterval(() => {
    const now = Date.now(), t = now - S0, r = cur();
    if (t > END - T0 || done) { clearInterval(h); return ok(); }
    R.LIAR_BOT.SAY_WAIT_MS = [SAY, SAY];
    // 사람 말 · 표
    while (pp < people.length && people[pp].at <= t) { const p = people[pp++]; const g = say(R, room, p.who, p.x); if (!g.ok) out.push({ at: t, who: p.who, x: `(막힘) ${p.x}` }); }
    while (vi < votes.length && votes[vi].at <= t) {
      const v = votes[vi++];
      if (v.who === '도담') continue;
      // 마지막 사람의 표가 단계를 끝낸다 → 그 앞에 도담의 표를 기록의 것으로
      const next = phases[pi]; if (next && Math.abs(next.at - v.at) < 60) fix(r, v.at);
      if (v.k === 'vote') R.eng.liarVote(room, v.who, id(v.x)); else R.eng.liarFinal(room, v.who, v.x);
    }
    // 단계 — 기록의 때가 되면 끝내고 · 그 전에는 엔진의 시간이 다 돼도 붙든다
    const next = phases[pi];
    if (cur().phase === next?.phase && cur().no === next.no) { while (phases[pi] && cur().phase === phases[pi].phase && phases[pi].at <= t + 400) pi += 1; }
    const n2 = phases[pi];
    if (n2 && n2.at <= t && !(cur().phase === n2.phase && cur().no === n2.no)) {
      const c = cur();
      // 도담의 설명이 아직이면 기다린다
      if (c.phase === 'describe' && c.order[c.turn] === BOT_ID && now - c.phaseStartedAt < 15_000) R.eng.checkLiar(room, Math.min(now, c.phaseEndsAt - 1));
      else { fix(c, t); c.phaseEndsAt = now; R.eng.checkLiar(room, now); if (cur().phase === n2.phase) pi += 1; }
    } else R.eng.checkLiar(room, Math.min(now, cur().phaseEndsAt - 1));
  }, 100);
});
/** 이 단계에 도담이 기록에서 낸 표 */
function fix(r, at) {
  const from = phases.filter((p) => p.at <= at - 60 && p.no === r.no).at(-1)?.at ?? 0;
  const v = votes.filter((x) => x.who === '도담' && x.at >= from && x.at <= at + 60).at(-1);
  if (r.phase === 'vote' && v?.k === 'vote') r.votes.set(BOT_ID, id(v.x));
  if (r.phase === 'final' && r.accused !== BOT_ID && v?.k === 'final') r.finalVotes.set(BOT_ID, v.x);
}
room.game.liar.bot?.end();
console.log = log;
await new Promise((r) => setTimeout(r, 1500));
const usd = R.moneyNow().spent;
save(path.join(ROOT, `tmp/r185/replay-${NAME}.json`), { name: NAME, voice: VOICE, usd, out, trace, calls });
const sec = (t) => (t / 1000).toFixed(1).padStart(6), rows = [
  ...out.map((l) => [l.at, l.who ? `${l.who === '도담' ? '**도담**' : l.who}: ${l.x}` : `_${l.x}_`]),
  ...trace.filter((t) => ['heard', 'call', 'drop', 'said', 'done', 'listened', 'replied', 'held'].includes(t.what)).map(({ at, what, ...d }) => [at, `    · ${what} ${JSON.stringify(d)}`]),
  ...phases.map((p) => [p.at, `--- ${p.no} ${p.phase} (기록)`]),
].sort((a, b) => a[0] - b[0]);
save(path.join(ROOT, `tmp/r185/replay-${NAME}.md`), `# ${NAME} · 글 ${VOICE} · $${usd.toFixed(4)}\n${rows.map(([t, x]) => `${sec(t)}  ${x}`).join('\n')}\n`);
const heard = trace.filter((t) => t.what === 'heard').length, call = trace.filter((t) => t.what === 'call').length;
console.log(`${NAME} ${VOICE} · $${usd.toFixed(4)} · 듣기 ${heard} · 말 ${call} · 거둠 ${trace.filter((t) => t.what === 'drop').length} · 도담의 말 ${out.filter((l) => l.who === '도담').length}`);
process.exit(0);
