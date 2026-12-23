// G187 ① 그물 — 켜진 카드의 정답에서 문장 · 구절형(A) · 굳지 않은 말(B) 후보를 넓게 뜬다(판단은 하지 않는다)
//   node net.mjs <live.json> <out.json>
import fs from 'node:fs';
const [, , IN, OUT] = process.argv, live = JSON.parse(fs.readFileSync(IN, 'utf8')).rows;
export const emoji = (c) => /이모지/.test(c.q) || /\p{Extended_Pictographic}/u.test(c.q);
const DIR = /(오른|왼|좌|우|위|아래|안|밖|앞|뒤|동|서|남|북|바깥|시계|반시계|가로|세로|대각선)(쪽|측|편|로|에서|방향)|방향|순서|차례|먼저|나중|왼손|오른손|왼발|오른발|거꾸로/;
const JOSA = /(에서|으로|부터|까지|에게|보다|처럼|마다|하고|이나|과|와|을|를|이|가|은|는|에|로|도|만|후|전|중|때|및|또는)$/;
const EOMI = /(하는|되는|있는|없는|않는|은|는|던|을|ㄹ|할|될|한|된|진|간|온|난)$/;
const END = /(다|기|음|함|됨|임|것|하기|되기|않음|없음|있음|지|요|까|라|자|려|서|고|며|면|게|히|이|준다|한다|된다|수|곳|날|때|쪽|편|일|점|법|사람|이유|때문)$/;
export function why(a, also) {
  const w = a.trim().split(/\s+/), n = [...a.replace(/\s/g, '')].length, r = [];
  if (/^[\d\s.,:%\-+~/년월일시분초세기명개번점회도층원억만천백]+$/.test(a)) return r;
  if (w.length >= 3) r.push('낱말 셋 이상');
  if (w.length >= 2 && w.slice(0, -1).some((x) => JOSA.test(x) && [...x].length >= 2)) r.push('조사');
  if (w.length >= 2 && w.slice(0, -1).some((x) => EOMI.test(x))) r.push('꾸미는 꼴');
  if (w.length >= 2 && /(^|\s)\S+의(\s|$)/.test(a)) r.push('의');
  if (END.test(a) && (w.length >= 2 || /(다|하기|되기|함|됨|않음|없음|있음|한다)$/.test(a))) r.push('끝이 풀이말');
  if (DIR.test(a)) r.push('방향 · 순서');
  if (/[가-힣]/.test(a) && n > 12) r.push('12자 넘음');
  if (/[,·→←+&/]/.test(a)) r.push('이음표');
  if (w.length >= 2 && also.some((x) => /^[가-힣]+$/.test(x) && x.length >= 2 && x.length <= n - 2)) r.push('인정 답이 더 짧은 한 낱말');
  return r;
}
if (process.argv[1]?.endsWith('net.mjs')) {
  const out = [], cnt = {}; let em = 0;
  for (const c of live) { if (emoji(c)) { em++; continue; } const r = why(c.a, c.also); if (r.length) { out.push({ id: c.id, r }); for (const x of r) cnt[x] = (cnt[x] ?? 0) + 1; } }
  const two = live.filter((c) => !emoji(c) && /\s/.test(c.a.trim()) && !out.some((o) => o.id === c.id));
  fs.writeFileSync(OUT, JSON.stringify({ total: live.length, emoji: em, cand: out, rest2: two.map((c) => c.id) }));
  console.log({ total: live.length, emoji: em, 걸림: out.length, cnt, '안 걸린 두 낱말': two.length, '한 낱말 나머지': live.length - em - out.length - two.length });
}
