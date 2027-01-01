// 동시에 도는 에이전트 세기 — 묶음이 여럿이어도 합쳐서 10개(G185 · docs/33 §8). 넘기면 줄을 세운다
//   node slots.mjs take batch-002 j-002-01-A j-002-01-B …   자리를 잡는다 → "띄움" 에 나온 것만 지금 띄운다 · 나머지는 "줄"
//   node slots.mjs next batch-002                          ★ 제 묶음만 꺼낸다(G194 · 묶음 여럿도 됨). take 도 제 묶음만 띄운다. 제 것이 줄에만 있고 도는 것이 없으면 몇 분 뒤 다시 next
//   node slots.mjs next                                    (묶음 없이 = 옛 방식: 모든 묶음에서 꺼낸다 — 한 창이 묶음 둘을 다 맡을 때만) 끝난 것을 비우고 줄에서 꺼낸다 → "띄움" 에 나온 것을 띄운다(에이전트 하나가 끝날 때마다)
//   node slots.mjs free batch-002 j-002-01-A …              실패 · 취소한 것을 비운다(줄에서도 뺀다)
//   node slots.mjs list
//   끝남 = <묶음>/out/<이름>.json 이 자리를 잡은 뒤에 저장됐고 done: true. 출력 자리가 다르면 이름을 묶음 폴더 아래 길로(retry/out/review-31-1 처럼).
//   gpt 러너는 세지 않는다(다른 계정). 앞 묶음이 먼저 — 줄에서 꺼낼 때 묶음 번호가 작은 것부터.
import fs from 'node:fs';
import path from 'node:path';
import { DIR, ROOT } from './lib.mjs';
export const MAX = 10, OLD = 90 * 60e3;
/** 순수 셈: 상태 { run:[{set,name,at}], wait:[…] } → 끝난 것을 비우고 줄에서 채운다 */
export function step(st, now, isDone, max = MAX, only = null) {
  const run = st.run.filter((x) => !isDone(x)), ended = st.run.filter((x) => isDone(x)), all = [...st.wait].sort((a, b) => a.set.localeCompare(b.set) || a.at - b.at || a.k - b.k), mine = (x) => !only || only.includes(x.set), wait = all.filter(mine), rest = all.filter((x) => !mine(x)), start = [];
  while (run.length < max && wait.length) { const x = { ...wait.shift(), at: now }; run.push(x); start.push(x); }
  return { st: { run, wait: [...wait, ...rest] }, start, ended };
}
const F = process.env.SLOTS_FILE ?? path.join(ROOT, 'tmp/recheck/slots.json'), LOCK = F + '.lock', nap = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const outOf = (x) => path.join(process.env.RECHECK_ROOT ?? DIR, x.set, x.name.includes('/') ? x.name + '.json' : `out/${x.name}.json`);
const done = (x) => { try { return fs.statSync(outOf(x)).mtimeMs > x.at && JSON.parse(fs.readFileSync(outOf(x), 'utf8')).done === true; } catch { return false; } };
function main() {
  const [cmd, set, ...names] = process.argv.slice(2); if (!['take', 'next', 'free', 'list'].includes(cmd) || (['take', 'free'].includes(cmd) && !names.length)) throw new Error('take <묶음> <이름…> | next | free <묶음> <이름…> | list');
  fs.mkdirSync(path.dirname(F), { recursive: true });
  for (let i = 0; ; i++) { try { fs.mkdirSync(LOCK); break; } catch { try { if (Date.now() - fs.statSync(LOCK).mtimeMs > 15000) fs.rmdirSync(LOCK); } catch {} if (i > 200) throw new Error('자물쇠가 안 풀림 ' + LOCK); nap(100); } }
  try {
    const now = Date.now(); let st = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, 'utf8')) : { run: [], wait: [] }; const id = (x) => x.set + ' ' + x.name, mine = new Set(names.map((n) => `${set} ${n}`));
    if (cmd === 'free') st = { run: st.run.filter((x) => !mine.has(id(x))), wait: st.wait.filter((x) => !mine.has(id(x))) };
    if (cmd === 'take') { const have = new Set([...st.run, ...st.wait].map(id)); names.forEach((name, k) => { if (have.has(`${set} ${name}`)) console.log('이미 있음', set, name); else st.wait.push({ set, name, at: now, k }); }); }
    if (cmd !== 'list') { const r = step(st, now, done, MAX, set ? (cmd === 'next' ? [set, ...names] : [set]) : null); st = r.st; for (const x of r.ended) console.log('끝남', id(x)); for (const x of r.start) console.log('띄움', id(x)); if (cmd === 'next' && !set && new Set(r.start.map((x) => x.set)).size > 1) console.log('★ 다른 묶음 것이 섞였다 — next <제 묶음> 으로 부르면 제 것만 꺼낸다'); fs.writeFileSync(F, JSON.stringify(st, null, 1)); }
    console.log(`도는 중 ${st.run.length}/${MAX} · 줄 ${st.wait.length}`); if (cmd === 'list') for (const x of [...st.run, ...st.wait]) console.log(st.run.includes(x) ? ' 도는 중' : ' 줄', id(x)); for (const x of st.run) if (now - x.at > OLD) console.log(`★ ${Math.round((now - x.at) / 60e3)}분째 답이 없음 — 죽었으면 free: ${id(x)}`);
  } finally { fs.rmdirSync(LOCK); }
}
if (process.argv[1]?.endsWith('slots.mjs')) main();
