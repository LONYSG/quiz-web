// ★ R185 — 되돌려 돌린 기록(tmp/r185/replay-*.json)을 같은 잣대로 나란히: node scripts/r185-replay-report.mjs before-B after-B after-A
//   "도담에게 온 말"은 듣기가 me 로 가린 것(어느 코드에서나 같은 뜻) · 답 = 그 사람에게 처음 나간 말(to 또는 혼자 물었을 때) — 말이 온 때부터
import { readFileSync } from 'node:fs';
const mid = (l) => (l.length ? [...l].sort((a, b) => a - b)[Math.floor((l.length - 1) / 2)] : NaN), s = (ms) => (ms / 1000).toFixed(1);
for (const name of process.argv.slice(2)) {
  const waits = [], none = [], lines = [], long = [];
  let usd = 0, heard = 0, calls = 0, drop = 0, burst = 0, talk = 0, wasted = 0;
  for (const no of [1, 2]) {
    const d = JSON.parse(readFileSync(`tmp/r185/replay-${name}${no}.json`, 'utf8')), T = d.trace;
    usd += d.usd;
    heard += T.filter((t) => t.what === 'heard').length;
    calls += T.filter((t) => t.what === 'call').length;
    drop += T.filter((t) => t.what === 'drop' && !['liar.guess', 'liar.say'].includes(t.why)).length;
    wasted += d.calls.filter((c) => c.end !== 'end_turn').length;
    const mine = d.out.filter((l) => l.who === '도담');
    talk += mine.length;
    // 2초 안에 잇달아 나간 말(한 부르기의 여러 줄인 변론은 빼고)
    const said = T.filter((t) => t.what === 'said');
    for (let i = 1; i < said.length; i += 1) if (said[i].at - said[i - 1].at < 2000 && said[i].why !== 'liar.defense') burst += 1;
    // 온 말 → 답: 부르기에 실린 mail 과 그 부르기에서 나간 말
    const open = new Map();
    let call = null;
    for (const t of T) {
      if (t.what === 'heard') for (const x of t.me) if (!open.has(x)) open.set(x, d.out.find((l) => l.at <= t.at && `${l.who}: ${l.x}` === x && l.at > t.at - t.ms - 5000)?.at ?? t.at);
      if (t.what === 'call') call = t;
      if (t.what === 'said' && call) {
        const who = new Set(call.mail.map((m) => m.split(': ')[0]));
        const to = who.has(t.to) ? t.to : who.size === 1 && !t.to ? [...who][0] : null;
        const got = to ? call.mail.filter((m) => m.startsWith(`${to}: `) && typeof open.get(m) === 'number') : [];
        if (got.length) {
          const w = t.at - open.get(got.at(-1));
          waits.push(w);
          lines.push(`${s(w)} ${got.join(' / ')}`);
          for (const m of got) open.set(m, null);
        }
      }
    }
    for (const [x, at] of open) if (at !== null) none.push(x);
    for (const l of mine) if (/제발/.test(l.x)) long.push(l.x);
  }
  console.log(`${name}: 듣기 ${heard} · 말 부르기 ${calls} · 거둠 ${drop} · 도담의 말 ${talk} · 온 말 ${waits.length + none.length} · 답까지 가운데 ${s(mid(waits))} / 가장 긴 ${s(Math.max(...waits))}초 · 답 없음 ${none.length} · 2초 안 잇달아 ${burst} · 문제당 ${(usd * 50).toFixed(1)}센트(끊긴 부르기 ${wasted})`);
  console.log(`   느린 셋: ${lines.sort((a, b) => parseFloat(b) - parseFloat(a)).slice(0, 3).join(' | ')}\n   답 없음: ${none.join(' | ') || '없음'}`);
}
