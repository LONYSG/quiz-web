// 인정 답 시험(G186) — 금 표본의 인정 답 낱말 + V172 가 뒤집은 것(examples.json 의 alsoTests)을 확인 줄(role-also) · 가름(role-arbiter)에 통과시킨다
//   node also-test.mjs make                      also-test/merged.json · in/also-NN.json (기대값은 안 적는다)
//   → Sonnet role-also → out/also-NN.json → node merge.mjs --set also-test arb → Opus role-arbiter → out/arb-NN.json → node merge.mjs --set also-test close
//   node also-test.mjs score                     받아야 할 답 통과 · 빼야 할 답 뺌(확인 줄 · 가름 뒤) — 어긋난 것은 줄로
//   RECHECK_ROOT 로 다른 자리에서 돌릴 수 있다(구실 글을 고칠 때마다 새 자리에서)
import fs from 'node:fs';
import path from 'node:path';
import { DIR, REV4, J, W, canon, rng, shuffle } from './lib.mjs';
import { goldCards, cardsForCheck, list } from './check.mjs';
import { accepts, clashOf } from './decide.mjs';
const root = path.join(process.env.RECHECK_ROOT ?? DIR, 'also-test'), get = cardsForCheck(), want = { accept: true, add: true, keep: true, reject: false, remove: false };
const raws = (c) => [c.a, ...c.also], rows = [...goldCards().flatMap((g) => list(g.words).filter((w) => ['accept', 'reject', 'remove'].includes(w.expect)).map((w) => ({ id: g.id, t: w.t, want: w.expect, rule: w.rule, src: '금' }))), ...J('examples.json').alsoTests.map((x) => ({ id: x.id, t: x.t, want: x.want, src: 'V172', kind: x.kind }))];
for (const r of rows) { const c = get(r.id); r.now = accepts(r.t, c); r.ask = r.now ? (raws(c).some((t) => t === r.t) ? 'doubt' : null) : 'candidate'; } // null = 띄어쓰기 · 너그러운 꼴로 게임이 이미 받음 → 확인 줄에 오르지 않는다
const step = process.argv[2];
if (step === 'make') {
  if (fs.existsSync(path.join(root, 'out'))) throw new Error('이미 돌린 자리 — RECHECK_ROOT 를 새로'); const by = new Map(); for (const r of rows) if (r.ask) (by.get(r.id) ?? by.set(r.id, []).get(r.id)).push(r);
  const cards = shuffle([...by.keys()], rng(186)).map((id) => ({ id, also: shuffle(by.get(id), rng(id)) })), N = 12;
  W(path.join(root, 'merged.json'), { done: true, rev: REV4, cards: cards.map(({ id, also }) => ({ id, fields: {}, rewrite: [], arbiter: [], fact: [], wait: [], blind: [], also: also.map((r) => ({ t: r.t, by: ['A'], why: [], kind: r.ask })) })) });
  for (let i = 0; i * N < cards.length; i++) W(path.join(root, `in/also-${String(i + 1).padStart(2, '0')}.json`), { rev: REV4, batch: `also-0${i + 1}`, cards: cards.slice(i * N, i * N + N).map(({ id, also }) => { const c = get(id); return { id, card: { question: c.q, answer: c.a, also: c.also, hint: c.hint, explain: c.exp, path: c.path, grade: c.grade }, items: also.map((r) => ({ t: r.t, kind: r.ask, ...(r.ask === 'candidate' && clashOf(r.t, c).length ? { clash: clashOf(r.t, c).slice(0, 4) } : {}) })) }; }) });
  console.log('장', cards.length, '· 낱말', rows.filter((r) => r.ask).length, '· 게임이 이미 받아 안 묻는 것', rows.filter((r) => !r.ask).length);
} else if (step === 'score') {
  const rd = (n) => JSON.parse(fs.readFileSync(path.join(root, n), 'utf8')).cards, L = new Map(rd('line.json').map((c) => [c.id, c.also])), cf = path.join(root, 'closed.json'), C = fs.existsSync(cf) ? new Map(rd('closed.json').map((c) => [c.id, c.also])) : null, yes = (v) => ['add', 'keep'].includes(v), t = {}, Fin = C && new Map(rd('closed.json').map((c) => [c.id, c.finalAnswers])), took = (r) => { const l = Fin.get(r.id); return l?.length ? accepts(r.t, { a: l[0], also: l.slice(1) }) : r.now; }; // 가름 뒤 = 마지막 답 줄을 판정 코드에 넣어 정말 받아지는가(다른 말을 넣어 함께 받아지는 것까지)
  for (const r of rows) { const f = (M) => (r.ask ? M?.get(r.id)?.find((x) => canon(x.t) === canon(r.t))?.v ?? '없음' : r.now ? 'keep' : '없음'), a = f(L), b = C ? f(C) : null, w = want[r.want], k = `${r.src} ${w ? '받아야' : '빼야'}`; (t[k] ??= { 모두: 0, '확인 줄': 0, '보류(가름으로)': 0, '가름 뒤': 0 }).모두++; if (a === 'hold') t[k]['보류(가름으로)']++; else if (yes(a) === w) t[k]['확인 줄']++; if (b && took(r) === w) t[k]['가름 뒤']++;
    if ((b ?? a) === '없음' || (C ? took(r) : yes(a)) !== w) console.log(`어긋남 [${r.src}${r.kind ? ' · ' + r.kind : ''}] #${r.id} ${get(r.id).a} ← ${r.t} | 바람 ${r.want} · 확인 줄 ${a}${b ? ` · 가름 뒤 ${b}` : ''}`); }
  console.table(t);
} else throw new Error('make | score');
