// 있는 카드 28 + 새 카드 → all.json (최종 글 · 판정 점수 붙임)
import fs from 'node:fs';
const rd = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const out = [];
const ex = new Map();
for (const n of [1, 2, 3]) for (const c of rd(`existing-${n}.json`).cards || rd(`existing-${n}.json`)) ex.set(c.id, { orig: c });
for (const n of [1, 2, 3]) for (const r of rd(`existing-${n}.review.json`).cards) Object.assign(ex.get(r.id), { rev: r });
for (const f of ['existing-1.recheck.json', 'existing-23.recheck.json']) for (const r of rd(f).cards) Object.assign(ex.get(+String(r.id_or_key).replace('#', '')), { re: r });
for (const [id, { orig, rev, re }] of ex) {
  const fx = rev.fixed || {};
  const fin = re || fx;
  const rm = new Set(re?.alsoRemove || []);
  out.push({ key: '#' + id, kind: '있는', answer: orig.answer, also: [...new Set([...(orig.answers || []).filter((a) => a !== orig.answer && !rm.has(a)), ...(re?.alsoAdd || [])])], grade: rev.grade, question: fin.question || orig.question, hint: fin.hint || orig.hint, explanation: fin.explanation || orig.explanation, before: { question: orig.question, hint: orig.hint, explanation: orig.explanation }, taste: rev.taste, fit: rev.fit, active: orig.active, sources: rev.sources, drop: !!re?.drop });
}
const fun = {}, gr = {};
for (const h of ['11', '12', '21', '22']) for (const e of ['A', 'B']) for (const c of rd(`judge-${h}-${e}.json`).cards) { (fun[c.key] ||= []).push(c.fun); (gr[c.key] ||= []).push(c.grade); }
for (const [name, batches] of [['1', 'ABCD'], ['2', 'EF']]) {
  const mat = {}; for (const b of batches) for (const i of rd(`in-${b}.json`).items) mat[i.key] = i;
  const fixed = {};
  for (let i = 1; i <= 5; i++) if (fs.existsSync(`fixed-${name}${i}.json`)) for (const c of rd(`fixed-${name}${i}.json`).cards) fixed[c.key] = c;
  for (const c of rd(`merged-${name}.json`).cards) {
    const f = fixed[c.key] || {};
    const m = mat[c.key];
    const src = [...new Set([m.core?.url, ...(m.story || []).map((s) => s.url)].filter(Boolean))];
    out.push({ key: c.key, kind: '새', story: name === '2', answer: c.answer, also: f.also || c.also, grade: c.grade, judgeGrade: gr[c.key], fun: (fun[c.key] || []).reduce((a, b) => a + b, 0), question: f.question || c.question, hint: f.hint || c.hint, explanation: f.explanation || c.explanation, taste: f.taste || c.taste, legend: m.legend, sameAs: m.sameAs || m.altOf, major: m.major, mid: m.mid, why: m.why, sources: src, drop: f.status === 'drop', dropWhy: f.note });
  }
}
fs.writeFileSync('all.json', JSON.stringify(out, null, 1));
console.log(out.length, out.filter((c) => c.drop).map((c) => c.key));
const L = out.filter((c) => !c.drop).map((c) => `${c.key}\t${c.kind}${c.story ? '·이야기' : ''}\tfun${c.fun ?? c.fit}\tg${c.grade}\t${c.answer}\t${c.sameAs || ''}\t${c.question}`);
fs.writeFileSync('all.tsv', L.join('\n') + '\n');
