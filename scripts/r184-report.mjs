// ★ R184 — 진짜 AI 실행(scripts/r184-live.mjs)의 기록을 표로: node scripts/r184-report.mjs A B [long order …]
import { existsSync, readdirSync, readFileSync } from 'node:fs';
const med = (l) => (l.length ? [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)] : null), p90 = (l) => (l.length ? [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * 0.9))] : null), sec = (x) => (x === null ? '-' : `${(x / 1000).toFixed(1)}초`);
const cols = process.argv.slice(2), out = new Map(), put = (k, i, v) => { if (!out.has(k)) out.set(k, cols.map(() => '')); out.get(k)[i] = v; };
const more = [];
cols.forEach((name, i) => {
  const T = readFileSync(`tmp/r184/${name}.trace.jsonl`, 'utf8').trim().split('\n').map((l) => JSON.parse(l)), U = JSON.parse(readFileSync(`tmp/r184/${name}.usage.json`, 'utf8'));
  const G = readdirSync('tmp/r184/채점').filter((f) => f.startsWith(`${name}-`) && f.endsWith('.json') && !f.includes('dry')).map((f) => JSON.parse(readFileSync(`tmp/r184/채점/${f}`, 'utf8')));
  const played = U.rounds.filter((r) => r.played).length;
  put('유효하게 끝난 문제', i, `${played}/${U.rounds.length}`);
  // 필수 행동 — 부른 까닭마다 냈나(방에 보인 것 + trace 의 done)
  const need = { 'liar.say': 0, 'liar.vote': 0, 'liar.final': 0, 'liar.guess': 0, 'liar.appealVote': 0 }, did = { ...need };
  const key = new Map();
  for (const t of T) { if (t.what === 'call' && t.why in need) key.set(`${t.room}|${t.round}|${t.why}|${t.phase}`, (key.get(`${t.room}|${t.round}|${t.why}|${t.phase}`) ?? 0) + 1); if (t.what === 'done' && t.why in did) did[t.why] += 1; }
  const missing = G.flatMap((g) => g.rec.filter((r) => r.kind === '미제출' && r.who === '도담')).length;
  const calls = (w) => T.filter((t) => t.what === 'call' && t.why === w).length;
  put('필수 행동(냄/부름)', i, Object.keys(need).map((w) => `${w.slice(5)} ${did[w]}/${calls(w)}`).join(' · '));
  put('도담의 미제출 설명', i, missing);
  const lat = (k) => U.usage.filter((u) => u.kind === k && !u.est && u.first_ms !== null).map((u) => u.first_ms), full = (k) => U.usage.filter((u) => u.kind === k && !u.est).map((u) => u.ms);
  for (const k of ['라이어 듣기', '라이어 채팅', '라이어 설명', '라이어 표', '라이어 변론', '라이어 추측', '라이어 결과']) { const f = lat(k), a = full(k); put(`${k} — 첫 글 / 끝(가운데 · 90%)`, i, f.length ? `${sec(med(f))} · ${sec(p90(f))} / ${sec(med(a))} · ${sec(p90(a))} (${f.length}번)` : '-'); }
  // 직접 온 질문(대본이 도담에게 물은 말) → 그 뒤 도담의 첫 말까지(같은 단계 안)
  const ask = [], steal = [];
  for (const g of G) {
    const R = g.rec;
    R.forEach((r, j) => {
      if (r.kind !== '대본') return;
      const end = R.findIndex((x, q) => q > j && x.kind === '단계'), next = R.slice(j + 1, end < 0 ? undefined : end).find((x) => x.who === '도담');
      if (r.to) { const left = (end < 0 ? Infinity : R[end].at) - r.at; ask.push({ g: g.name, x: r.x, phase: r.phase, ms: next ? next.at - r.at : null, left, kind: r.phase === 'defense' ? '변론 중' : /^도담|도담(아|이야)/.test(r.x) ? '이름' : /^선장님/.test(r.x) ? '호칭' : '이름 없음' }); }
    });
  }
  const answered = ask.filter((a) => a.ms !== null && a.ms <= 6000), room = ask.filter((a) => a.ms !== null || a.left > 6000);
  put('직접 온 질문에 6초 안', i, `${answered.length}/${room.length} (${Math.round((answered.length / Math.max(1, room.length)) * 100)}%) · 가운데 ${sec(med(ask.filter((a) => a.ms !== null).map((a) => a.ms)))}`);
  for (const k of ['이름', '호칭', '이름 없음', '변론 중']) { const l = room.filter((a) => a.kind === k); put(`  ${k}`, i, l.length ? `${l.filter((a) => a.ms !== null && a.ms <= 6000).length}/${l.length}` : '-'); }
  more.push(...room.filter((a) => !(a.ms !== null && a.ms <= 6000)).map((a) => `${name} ${a.g} [${a.phase}] ${a.x} → ${a.ms === null ? '답 없음' : sec(a.ms)}`));
  // 남의 말을 가로챔 — 대본이 도담에게 묻지 않은 말을 "나에게 온 말"로 듣고 답한 것
  const lines = new Map(G.flatMap((g) => g.rec.filter((r) => r.kind === '대본').map((r) => [`${r.who}: ${r.x}`, r.to === true])));
  const talk = T.filter((t) => t.what === 'call' && t.why === 'liar.talk'), wrong = talk.filter((t) => t.mail.length && t.mail.every((m) => lines.get(m) === false));
  put('도담에게 온 말로 잘못 들음(부름 가운데)', i, `${wrong.length}/${talk.filter((t) => t.mail.length).length}`);
  more.push(...wrong.map((t) => `${name} 잘못 들음? ${t.mail.join(' / ')}`));
  put('채팅을 부른 까닭', i, `온 말 ${talk.filter((t) => t.mail.length).length} · 놀자 ${talk.filter((t) => !t.mail.length && t.play).length} · 던진 말 ${talk.filter((t) => !t.mail.length && !t.play && t.toss).length} · 끼고 싶어 ${talk.filter((t) => t.heart).length} · 조용해서 ${T.filter((t) => t.why === 'liar.idle' && t.what === 'call').length}`);
  put('듣기로 함(안 말함)', i, T.filter((t) => t.what === 'listened').length);
  // 늦어서 버린 것
  const drop = T.filter((t) => t.what === 'drop'), by = {};
  for (const d of drop) { const k = `${d.why.slice(5)}→${d.to}${d.waiting ? '(답을 기다리던 중)' : `(못 나간 줄 ${d.left})`}`; by[k] = (by[k] ?? 0) + 1; }
  put('거둔 부르기 / 모든 부르기', i, `${drop.length}/${T.filter((t) => t.what === 'call').length}`);
  put('거둔 것의 종류', i, Object.entries(by).map(([k, n]) => `${k} ${n}`).join(' · ') || '-');
  put('키워드로 막힌 말', i, T.filter((t) => t.what === 'blocked').length);
  put('대화를 새로 엶', i, T.filter((t) => t.what === 'fresh').map((t) => `${t.round}번째 문제(${t.size}토큰)`).join(' · ') || '-');
  // 돈
  put('쓴 돈 · 문제당', i, `$${U.usd.toFixed(3)} · ${((U.usd / Math.max(1, played)) * 100).toFixed(1)}센트`);
  const kinds = {};
  for (const u of U.usage) kinds[u.kind] = (kinds[u.kind] ?? 0) + u.usd;
  put('갈래마다(센트/문제)', i, Object.entries(kinds).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k.replace('라이어 ', '')} ${((v / Math.max(1, played)) * 100).toFixed(1)}`).join(' · '));
  const sum = (f, k) => U.usage.filter((u) => !k || u.model.includes(k)).reduce((n, u) => n + f(u), 0), cached = (k) => `${Math.round((sum((u) => u.cache_read, k) / Math.max(1, sum((u) => u.input + u.cache_write + u.cache_read, k))) * 100)}%`;
  put('캐시에서 읽은 몫(말 / 듣기)', i, `${cached('opus')} / ${cached('haiku')}`);
  put('말 대화의 끝 크기(토큰)', i, Math.max(...U.usage.filter((u) => u.model.includes('opus')).map((u) => u.input + u.cache_write + u.cache_read)));
  put('실패한 부르기', i, U.usage.filter((u) => u.why && u.why !== 'abort').map((u) => u.why).join(' · ') || 0);
  // AI 티의 재료
  const say = G.flatMap((g) => g.rec.filter((r) => r.who === '도담' && r.kind === '설명').map((r) => [...r.x].length)), chat = G.flatMap((g) => g.rec.filter((r) => r.who === '도담' && r.kind === '말').map((r) => [...r.x].length)), fr = G.flatMap((g) => g.rec.filter((r) => r.kind === '설명' && r.who !== '도담').map((r) => [...r.x].length));
  put('설명 글자(도담 / 친구 가운데)', i, `${med(say)} / ${med(fr)}`);
  put('채팅 글자(가운데 · 6자 이하 · 40자 넘음)', i, `${med(chat)} · ${chat.filter((n) => n <= 6).length}/${chat.length} · ${chat.filter((n) => n > 40).length}`);
  const gap = [];
  for (const g of G) { const d = g.rec.filter((r) => r.who === '도담' && r.kind === '변론'); d.forEach((r, j) => j && d[j - 1].round === r.round && gap.push(r.at - d[j - 1].at)); }
  put('변론 줄 사이(가운데 · 가장 짧음)', i, gap.length ? `${sec(med(gap))} · ${sec(Math.min(...gap))} (${gap.length + 1}줄 안팎)` : '-');
});
console.log(`| 잰 것 | ${cols.join(' | ')} |\n|---|${cols.map(() => '---|').join('')}`);
for (const [k, v] of out) console.log(`| ${k} | ${v.join(' | ')} |`);
if (more.length) console.log(`\n${more.map((x) => `- ${x}`).join('\n')}`);
if (existsSync('tmp/r184/spent.json')) console.log(`\n모두 $${Object.values(JSON.parse(readFileSync('tmp/r184/spent.json', 'utf8'))).reduce((a, b) => a + b, 0).toFixed(3)}`);
