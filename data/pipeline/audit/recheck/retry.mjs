// 되돌림 1회 · 끝 결과 · 고친 뒤 가림 — merge.mjs 가 부른다(G185 · V171 이 tmp/recheck/v171/retry · final · blind 로 따로 돌린 것)
//   node merge.mjs --set batch-NNN <차례>
//     retry          검수 2차의 back → retry/handoff-31(..).json + retry/rw-31(..).md (통과한 칸은 새 글로 잠근다 · 한 번만)
//                    재료가 틀렸던 장은 먼저 retry/fixes.json 에: {"cards":[{"id":0,"facts":[{"id":"F1","text":"바꿀 글","append":"덧붙일 글","limit":"덧붙일 울타리"}],"claims":["쓰면 안 되는 주장"]}]}
//     retry-review   retry/written-NN.json → retry/in/review-NN-1.json(순서를 섞는다)
//     retry-review2  retry/out/review-NN-1.json 이 있으면 → retry/in/review-NN-2.json
//     final          장마다 끝 결과 → final.json(되돌릴 칸이 있는데 되돌림을 안 돌렸으면 멈춘다)
//     after1 · after2 · after-score   고친 질문 · 힌트를 가림으로 다시 풀기(after/b-N-1 · -2.json → after/out)
import fs from 'node:fs';
import { REV4, W, rng } from './lib.mjs';
import { accepts } from './decide.mjs';
import { s, list } from './check.mjs';
const PARTS = ['question', 'hint', 'explain'], SIZE = 40, BLIND = 5;
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8')), need = (f) => { if (!fs.existsSync(f)) throw new Error('아직 없음: ' + f); const j = read(f); if (j.done !== true) throw new Error('done 없음 ' + f); return j; };
const tagsOf = (dir, re) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((x) => re.test(x)).map((x) => x.match(/\d+/)[0]).sort() : []);
const written = (dir) => { const H = new Map(), Wn = new Map(), tags = tagsOf(dir, /^written-\d+\.json$/); for (const t of tags) { for (const c of read(`${dir}/handoff-${t}.json`).cards) H.set(c.id, c); for (const c of need(`${dir}/written-${t}.json`).cards) Wn.set(c.id, c); } return { H, Wn, tags }; };
export const passed = (r) => ['pass', 'retryPass'].includes(r);
/** 되돌아온 칸만 다시 쓰게 재료를 새로 묶는다 — rows = 한 장의 검수 결과 */
export function retryCard(h0, w, rows, fix) {
  const h = structuredClone(h0), back = rows.filter((r) => r.v === 'back'), parts = back.map((r) => r.part), done = rows.filter((r) => r.v === 'pass').map((r) => r.part);
  h.rewrite = parts; for (const k of ['oneSided', 'mustChange']) h[k] = list(h[k]).filter((p) => parts.includes(p));
  h.locked = PARTS.filter((p) => !parts.includes(p)).map((p) => ({ field: p, keepsWhat: done.includes(p) ? `새 글(검수 통과)로 잠금: ${w[p]}` : (list(h0.locked).find((l) => l.field === p)?.keepsWhat ?? `지금 글: ${h.original[p]}`) }));
  for (const p of done) h.original[p] = w[p];
  const f0 = [h.facts[0]?.id].filter(Boolean);
  h.issues = back.flatMap((r) => r.problems.map((z) => ({ field: r.part, code: '되돌림-' + z.type, text: z.text ?? '', why: z.why, direction: `지난 새 글: "${w[r.part]}" — 검수 지적을 고쳐 다시(재료: ${list(z.use).join(' ')})`, uses: list(z.use).length ? z.use : f0 })));
  for (const r of back) if (!r.problems.length) h.issues.push({ field: r.part, code: '되돌림', text: '', why: '원문으로 돌아갈 수 없는 칸인데 새 글이 더 낫지 않았음', direction: `지난 새 글: "${w[r.part]}" — 다시`, uses: f0 });
  for (const x of list(fix?.facts)) { const f = h.facts.find((y) => y.id === x.id); if (!f) throw new Error(`fixes.json #${h.id} ${x.id} 가 재료에 없음`); if (s(x.text)) f.text = x.text; if (s(x.append)) f.text += x.append; if (s(x.limit)) f.scope.limit += x.limit; }
  if (list(fix?.claims).length) h.forbidden.claims.push(...fix.claims);
  return h;
}
/** 한 칸의 끝: 첫 검수 r · 되돌린 뒤의 검수 r2(없으면 못 고침) */
export const endOf = (r, r2) => (r.v === 'pass' ? 'pass' : r.v === 'keepOriginal' ? 'keep' : r2?.v === 'pass' ? 'retryPass' : r2?.v === 'keepOriginal' ? 'retryKeep' : 'unfixed');
export function retrySteps({ outcome, stop }) {
  const first = (S) => { const R = outcome(S); stop(R.bad, '검수 2차'); return R.rows; }, group = (rows) => { const m = new Map(); for (const r of rows) (m.get(r.id) ?? m.set(r.id, []).get(r.id)).push(r); return m; };
  const chg = (S) => S.read('final.json').cards.filter((c) => ['question', 'hint'].some((p) => c.parts[p] && c.parts[p].text !== c.before[p])), fin = (c, p) => c.parts[p]?.text ?? c.before[p];
  const after = (S, step) => { const l = chg(S), n = Math.ceil(l.length / BLIND); for (let i = 0; i < BLIND; i++) W(S.f(`after/b-${i + 1}-${step}.json`), { batch: 'a-' + (i + 1), step, cards: l.slice(i * n, (i + 1) * n).map((c) => ({ t: 'c' + c.id, question: fin(c, 'question'), ...(step === 2 ? { hint: fin(c, 'hint') } : {}) })) }); console.log(`after/b-1..${BLIND}-${step}.json · 고친 질문 · 힌트가 있는 장 ${l.length}`); };
  return {
    retry(S) {
      const dir = S.f('retry'); if (tagsOf(dir, /^written-\d+\.json$/).length) throw new Error('retry/written 이 이미 있음 — 되돌림은 한 번뿐');
      const rows = first(S), { H, Wn, tags } = written(S.dir), fx = new Map((fs.existsSync(dir + '/fixes.json') ? read(dir + '/fixes.json').cards : []).map((c) => [c.id, c])), by = group(rows), ids = [...new Set(rows.filter((r) => r.v === 'back').map((r) => r.id))];
      for (const id of fx.keys()) if (!ids.includes(id)) throw new Error(`fixes.json #${id} 는 되돌아온 장이 아님`);
      const cards = ids.map((id) => retryCard(H.get(id), Wn.get(id), by.get(id), fx.get(id))), t0 = (Math.floor(Math.max(...tags.map(Number)) / 10) + 1) * 10 + 1;
      for (let i = 0; i * SIZE < cards.length; i++) { const t = t0 + i, base = `data/pipeline/audit/recheck/${S.name}/retry`; W(`${dir}/handoff-${t}.json`, { done: true, rev: REV4, batch: `handoff-${t}`, cards: cards.slice(i * SIZE, (i + 1) * SIZE) });
        fs.writeFileSync(`${dir}/rw-${t}.md`, `# 재검수 다시 쓰기 ${S.name} ${t} (되돌림 — 검수에서 걸린 칸만 한 번 더)\n\n\`web-desk/tone/지시-재검-쓰기.md\` 를 읽고 그대로 한다. 이번 카드는 네 지난 글이 검수에서 되돌아온 것이다: 각 카드 \`issues\` 의 지적과 지난 글을 읽고 \`rewrite\` 칸만 다시 쓴다. \`locked\` 는 건드리지 않는다. 재료로 못 고치면 need.\n- 입력: \`${base}/handoff-${t}.json\`\n- 출력: \`${base}/written-${t}.json\`\n`); console.log(`retry/handoff-${t}.json`, Math.min(SIZE, cards.length - i * SIZE)); }
      console.log(`되돌림 카드 ${cards.length} · 칸 ${rows.filter((r) => r.v === 'back').length} · 재료를 고친 장 ${fx.size}`);
    },
    'retry-review'(S) {
      const dir = S.f('retry'), { H, tags } = written(dir), key = {}, rnd = rng(1841); if (!tags.length) throw new Error('아직 없음: retry/written-NN.json');
      for (const t of tags) { const rows = []; for (const w of read(`${dir}/written-${t}.json`).cards) { if (w.status !== 'written') continue; const h = H.get(w.id), parts = {}, locked = {}; key[w.id] = {};
        for (const p of h.rewrite) { if (!s(w[p])) throw new Error(`#${w.id} ${p} 새 글 없음`); const flip = rnd() < 0.5; key[w.id][p] = flip ? 'X' : 'Y'; parts[p] = flip ? { X: w[p], Y: h.original[p] } : { X: h.original[p], Y: w[p] }; } for (const p of PARTS) if (!parts[p]) locked[p] = h.original[p]; rows.push({ id: w.id, answer: h.answerScope.finalAnswers[0], locked, parts }); }
        W(`${dir}/in/review-${t}-1.json`, { rev: REV4, batch: `review-${t}-1`, cards: rows }); console.log(`retry/in/review-${t}-1.json`, rows.length); }
      W(`${dir}/review-key.json`, { note: '검수자에게 1차가 끝나기 전에는 주지 않는다', key });
    },
    'retry-review2'(S) {
      const dir = S.f('retry'), K = read(`${dir}/review-key.json`).key, { H, Wn, tags } = written(dir);
      for (const t of tags) { need(`${dir}/out/review-${t}-1.json`); const src = read(`${dir}/in/review-${t}-1.json`).cards; W(`${dir}/in/review-${t}-2.json`, { rev: REV4, batch: `review-${t}-2`, cards: src.map((c) => ({ id: c.id, newIs: K[c.id], handoff: H.get(c.id), written: Wn.get(c.id), oneSided: list(H.get(c.id).oneSided), mustChange: list(H.get(c.id).mustChange) })) }); console.log(`retry/in/review-${t}-2.json`, src.length); }
    },
    final(S) {
      const rows = first(S), back = rows.filter((r) => r.v === 'back').length, again = fs.existsSync(S.f('retry/review-key.json')); if (back && !again) throw new Error(`되돌릴 칸 ${back} — retry 를 먼저 돌린다`);
      const R2 = again ? outcome(S, 'retry/') : { rows: [], bad: [] }; stop(R2.bad, '되돌림 검수 2차'); const k = (r) => r.id + ':' + r.part, m1 = new Map(rows.map((r) => [k(r), r])), m2 = new Map(R2.rows.map((r) => [k(r), r])), { H, Wn } = written(S.dir), W2 = written(S.f('retry')).Wn, cards = [], n = {}, left = [];
      for (const [id, h] of H) { const w = Wn.get(id), o = { id, grade: h.grade, path: h.path, answer: h.answerScope.finalAnswers[0], before: { question: h.original.question, hint: h.original.hint, explain: h.original.explain }, parts: {} };
        for (const p of h.rewrite) { const r = m1.get(id + ':' + p), r2 = m2.get(id + ':' + p);
          if (!r) { const x = list(w.need).find((y) => y.field === p) ?? list(w.need)[0]; o.parts[p] = { result: 'need', why: `${x?.kind} · ${x?.why}`, mustChange: list(h.mustChange).includes(p), text: h.original[p] }; }
          else { const e = endOf(r, r2); o.parts[p] = { result: e, text: e === 'pass' ? w[p] : e === 'retryPass' ? W2.get(id)[p] : h.original[p], mustChange: r.mustChange, oneSided: r.oneSided, firstNew: w[p], retryNew: W2.get(id)?.[p], problems: r.problems, retryProblems: r2?.problems }; }
          const x = o.parts[p]; n[x.result] = (n[x.result] ?? 0) + 1; if (x.mustChange && !passed(x.result)) left.push(`#${id} ${p}(${x.result})`); }
        // 질문이 바뀐 장은 새 질문을 본 검수자의 등급으로(찬종: 문장이 바뀌면 등급도 그 자리에서)
        const q = o.parts.question; if (q && passed(q.result)) { const g = (q.result === 'retryPass' ? m2 : m1).get(id + ':question').grade; if (g) o.newGrade = g; else left.push(`#${id} 질문이 바뀌었는데 검수의 새 등급이 없음`); }
        cards.push(o); }
      W(S.f('final.json'), { done: true, cards }); console.log(cards.length, n, `\n꼭 바꿔야 했는데 남은 것 ${left.length} ${left.join(' · ')}`);
    },
    after1: (S) => after(S, 1), after2: (S) => after(S, 2),
    'after-score'(S) {
      const cl = new Map(S.read('closed.json').cards.map((c) => [c.id, c])), jd = new Map(Object.keys(S.B.judge).flatMap((t) => S.read(`out/${t}-A.json`).cards).map((r) => [r.id, [r.blind1, r.blind2]])), got = new Map(), l = chg(S), n = { '질문만 전': 0, '질문만 뒤': 0, '힌트까지 전': 0, '힌트까지 뒤': 0, '힌트로 맞힘 전': 0, '힌트로 맞힘 뒤': 0, '힌트 보고 틀림 전': 0, '힌트 보고 틀림 뒤': 0 }, lost = [];
      for (const st of [1, 2]) for (let i = 1; i <= BLIND; i++) for (const x of need(S.f(`after/out/b-${i}-${st}.json`)).items) (got.get(x.t) ?? got.set(x.t, []).get(x.t))[st - 1] = x.a;
      for (const c of l) { const a = cl.get(c.id).finalAnswers, ok = (t) => !!t && accepts(t, { a: a[0], also: a.slice(1) }), [x1, x2] = jd.get(c.id).map(ok), g = got.get('c' + c.id) ?? [], [y1, y2] = [ok(g[0]), ok(g[1])]; n['질문만 전'] += x1; n['질문만 뒤'] += y1; n['힌트까지 전'] += x2; n['힌트까지 뒤'] += y2; n['힌트로 맞힘 전'] += !x1 && x2; n['힌트로 맞힘 뒤'] += !y1 && y2; n['힌트 보고 틀림 전'] += x1 && !x2; n['힌트 보고 틀림 뒤'] += y1 && !y2; if (x2 && !y2) lost.push(`#${c.id} ${a[0]} → ${g[1]}`); }
      console.log(l.length, n, `\n고친 뒤 놓친 장 ${lost.length} ${lost.join(' | ')}`);
    },
  };
}
