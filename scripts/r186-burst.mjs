// =============================================================================
// ★ R186 — 몰아 말하기 재기: 10초 안에 도담이 네 줄 넘게(네 줄부터) 말한 묶음 · 그 가운데 온 말의 답이 아닌 줄 · 이미 지나간 말에 답한 줄 · 온 말의 답까지
//   node scripts/r186-burst.mjs <폴더> <이름,…> [갈래=기본]      라이어(scripts/r184-live.mjs 가 남긴 것)
//   node scripts/r186-burst.mjs draw <live-….json> …             캐치마인드(scripts/r185-live.mjs 가 남긴 것)
//   "지나간 말" = 답이 아닌 줄(to 가 있음)인데, 그 사람의 마지막 말 뒤로 다른 친구의 말이 둘 넘게 지나간 것 — 낱낱은 SHOW=1 로 찍어 사람이 읽는다
// =============================================================================
import { readFileSync } from 'node:fs';
const [dir, ...rest] = process.argv.slice(2), mid = (l) => [...l].sort((a, b) => a - b)[Math.floor((l.length - 1) / 2)] ?? 0;
const groups = (says) => { const out = []; let g = []; for (const s of says) { g = g.filter((x) => s.at - x.at <= 10_000); g.push(s); if (g.length >= 4) { const last = out.at(-1); if (last && last.includes(g[0])) last.push(s); else out.push([...g]); } } return out; };
const jobs = dir === 'draw' ? rest.map((f) => { const j = JSON.parse(readFileSync(f, 'utf8')); return { name: f, rec: j.rec, T: j.trace }; })
  : rest[0].split(',').map((n) => { const g = JSON.parse(readFileSync(`${dir}/채점/${n}-${rest[1] ?? '기본'}.json`, 'utf8')); return { name: n, rec: g.rec, T: readFileSync(`${dir}/${n}.trace.jsonl`, 'utf8').trim().split('\n').map(JSON.parse).filter((t) => t.room === g.room) }; });
for (const { name, rec, T } of jobs) {
  const chat = rec.filter((r) => r.who && !['대본', '설명', '미제출', '단계'].includes(r.kind)), says = chat.filter((r) => r.who === '도담' && r.kind !== '변론'), rep = T.filter((t) => t.what === 'replied'), said = T.filter((t) => t.what === 'said');
  for (const s of says) {
    const near = (l) => l.find((t) => Math.abs(t.at - s.at) < 60);
    s.reply = !!near(rep); s.to = near(said)?.to;
    const src = s.to && chat.filter((r) => r.who === s.to && r.at < s.at - 300).at(-1);
    s.old = !s.reply && src ? new Set(chat.filter((r) => r.who !== '도담' && r.who !== s.to && r.at > src.at && r.at < s.at)).size >= 2 : false;
  }
  const G = groups(says), ms = rep.map((r) => r.ms / 1000);
  console.log(`${name}: 도담의 말 ${says.length}줄 · 10초 안 네 줄부터의 묶음 ${G.length}개(${G.map((g) => g.length).join(' · ') || '-'}줄) · 그 안에서 온 말의 답이 아닌 줄 ${G.flat().filter((s) => !s.reply).length} · 지나간 말에 답한 줄 모두 ${says.filter((s) => s.old).length} · 온 말의 답까지 가운데 ${mid(ms).toFixed(1)} 가장 긴 ${Math.max(0, ...ms).toFixed(1)}초(${ms.length}건, 6초 안 ${ms.filter((x) => x <= 6.05).length}) · 부르기 ${T.filter((t) => t.what === 'call').length} 거둠 ${T.filter((t) => t.what === 'drop').length}`);
  if (dir !== 'draw') {
    // 온 물음(대본에서 도담에게 한 말) → 그 사람에게 간 답: 부르기가 이은 것 · 없으면 그 뒤 12초 안에 그 사람 이름으로 간 첫 말
    const asks = rec.filter((r) => r.kind === '대본' && (r.to === true || /맞춘 거 아냐/.test(r.x))).map((a) => { const r = rep.find((t) => t.x.includes(a.x) && t.at >= a.at - 200 && t.at - a.at < 30_000), s = said.find((t) => t.to?.split(',').map((x) => x.trim()).includes(a.who) && t.at > a.at && t.at - a.at < 12_000), at = Math.min(r?.at ?? Infinity, s?.at ?? Infinity); return { ...a, sec: (at - a.at) / 1000 }; });
    const named = asks.filter((a) => a.x.includes('도담') && !/미안|네가$/.test(a.x)), show = (l) => `${l.filter((a) => a.sec <= 6.05).length}/${l.length} 6초 안 · 가운데 ${mid(l.map((a) => a.sec)).toFixed(1)} · 가장 긴 ${Math.max(...l.map((a) => a.sec)).toFixed(1)}`;
    console.log(`   온 말 모두 ${show(asks)} | 이름 부른 물음 ${show(named)} | 맞춘 거 아냐 ${asks.filter((a) => /맞춘/.test(a.x)).map((a) => a.sec.toFixed(1))}초 | 6초 넘음: ${asks.filter((a) => a.sec > 6.05).map((a) => `${a.sec.toFixed(1)} ${a.x}`).join(' / ')}`);
    const rev = Object.groupBy(chat.filter((r) => r.who === '도담' && r.phase === 'reveal'), (r) => r.round);
    console.log(`   결과 뒤 도담의 말(문제별): ${[1, 2, 3, 4].map((n) => `${n}) ${(rev[n] ?? []).map((r) => r.x).join(' ⏎ ') || '없음'}`).join(' | ')}`);
    console.log(`   필수 행동 ${JSON.stringify(T.filter((t) => t.what === 'done').reduce((o, t) => ({ ...o, [t.why.slice(5)]: (o[t.why.slice(5)] ?? 0) + 1 }), {}))} 변론 ${new Set(rec.filter((r) => r.who === '도담' && r.kind === '변론').map((r) => `${r.round}-${r.bout}`)).size} · 거둔 딴 얘기 ${T.filter((t) => t.what === 'skip').length} · 먼저 답한 물음 ${T.filter((t) => t.what === 'addressed').length}`);
  }
  if (process.env.SHOW) for (const g of G) console.log(g.map((s) => `    ${s.t ?? ''} ${s.reply ? '답' : '  '}${s.old ? '★지난' : ''} ${s.x}`).join('\n'), '\n');
}
