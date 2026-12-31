// =============================================================================
// ★ R185 — 듣기만 떼어 재기: 찬종의 두 문제에서 사람이 한 말을 하나씩 차례로 듣게 하고, 사람이 정한 답과 견준다(도담의 말은 기록의 것 그대로)
//   node scripts/r185-ear.mjs <되풀이> [옛 저장소 폴더]     나란히 돌려 2분 안쪽 · 한 바퀴 1센트쯤
//   앞 저장소를 주면 그쪽은 한 줄씩(옛 방식), 지금 것은 이어 친 줄을 묶어 듣게 한다(bot/ear.ts 의 규칙과 같다)
// =============================================================================
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { loadReal, readKey, ROOT, save, watchApi } from './liar-real.mjs';

const N = Number(process.argv[2] ?? 3), OLD = process.argv[3];
const L = readFileSync(path.join(ROOT, 'tmp/liar-bot/play/결과.jsonl'), 'utf8').split('\n').filter(Boolean).map((l, i) => ({ ...JSON.parse(l), row: i + 1 })).filter((l) => l.game === '261231132436');
/** 사람이 정한 답(기록의 줄 번호) — ME 도담에게 온 말 · NOT 분명히 도담에게 한 말이 아님. 나머지(놀림 · 애매한 말)는 세지 않는다 */
const ME = [30, 32, 40, 44, 46, 52, 70, 145, 156, 214, 219, 235, 237, 239, 260, 276];
const NOT = [112, 114, 116, 130, 132, 134, 137, 143, 178, 180, 182, 184, 187, 191, 200, 202, 204, 206, 212, 268];
const names = ['준호', '서연', '태민'];

async function once(R, joined, voice) {
  const raw = [], mind = R.makeLiarDodam(watchApi(R.makeApi(readKey()), (c) => raw.push(`${c.end} ${c.use.input_tokens}+${c.use.cache_read_input_tokens} ${c.got}`))).open({ roomId: 'x', gameId: null, mode: 'liar', people: names, voice }), got = [];
  let pend = [], group = null, says = [], phase = 'assign', accused = null, seats = [];
  const no = (n) => seats.find((s) => s.name === n)?.no ?? null;
  for (const l of L) {
    if (l.k === 'round') {
      says = [];
      seats = l.차례.map((n, i) => ({ no: i + 1, name: n, ...(n === '도담' ? { me: true } : {}) }));
    }
    if (l.k === 'phase') {
      phase = l.phase;
      accused = l.accused ? no(l.accused) : null;
    }
    if (l.k !== 'line') continue;
    const talk = l.kind === '말' || l.kind === '변론';
    if (l.kind === '설명') {
      says.push({ no: no(l.who), lap: 1, text: l.x });
      pend.push({ who: '', x: `${l.who}의 설명: "${l.x}"` });
      group = null;
    } else if (!l.who) {
      pend.push({ who: '', x: l.x });
      group = null;
    } else if (talk && l.who === '도담') {
      pend.push({ who: '도담', x: l.x, own: true, ...(l.to ? { to: l.to } : {}) });
      group = null;
    } else if (talk) {
      const t = Date.parse(l.at), on = group !== null && group.who === l.who && t - group.at <= 4000;
      group = { who: l.who, at: t, x: on ? [...group.x, l.x] : [l.x] };
      pend.push({ who: l.who, x: joined ? group.x.join(' / ') : l.x });
      let h = null;
      const scene = R.sceneFor({ phase, accused, seats, says }, voice === 'B');
      await mind.listen({ word: null, drawer: '', scene, lines: pend }, (x) => (h = x), AbortSignal.timeout(15000)).catch(() => null);
      got.push({ row: l.row, who: l.who, x: l.x, h: !h ? '?' : h.me.length ? 'me' : h.play?.length ? 'play' : h.all.length ? 'all' : '-' });
      pend = [];
    }
  }
  mind.close();
  got.forEach((g, i) => (g.raw = raw[i]));
  return got;
}

const tally = (l) => {
  const n = new Map();
  for (const x of l) n.set(`${x.who} "${x.x}"`, (n.get(`${x.who} "${x.x}"`) ?? 0) + 1);
  return [...n].map(([k, c]) => `${k} ${c}`).join(', ');
};
async function run(name, src, joined, voice) {
  const R = await loadReal(path.join(ROOT, `tmp/r185/ear-${name}.mjs`), src);
  R.setBotSettingsForTest({ open: 'friends', monthlyUsd: 1 });
  R.setMoneyForTest({ spent: 0 });
  const all = await Promise.all(Array.from({ length: N }, () => once(R, joined, voice)));
  const miss = all.flat().filter((x) => ME.includes(x.row) && x.h !== 'me'), wrong = all.flat().filter((x) => NOT.includes(x.row) && x.h === 'me');
  save(path.join(ROOT, `tmp/r185/ear-${name}.json`), all);
  log(`${name} ${N}번: 놓침 ${miss.length}/${ME.length * N}, 남의 말을 내 말로 ${wrong.length}/${NOT.length * N}, $${R.moneyNow().spent.toFixed(3)}`);
  log(`   놓침: ${tally(miss)}`);
  log(`   잘못: ${tally(wrong)}`);
}
const log = console.log;
console.log = () => undefined;
const jobs = [run('new-B', ROOT, true, 'B')];
if (OLD) jobs.push(run('old-B', path.resolve(OLD), false, 'B'));
if (process.env.A) jobs.push(run('new-A', ROOT, true, 'A'));
await Promise.all(jobs);
process.exit(0);
