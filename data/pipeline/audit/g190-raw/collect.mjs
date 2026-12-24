// ② 모으기 — 004~009 의 out/namu-*.json 에서 볼 장 + 지금 실 DB 의 글(tmp/g190/live.json) → tmp/g190/namu-all.json
import fs from 'node:fs'; const D = 'data/pipeline/audit/recheck/', r = (f) => JSON.parse(fs.readFileSync(f, 'utf8')), M = new Map(r('tmp/g190/live.json').map((x) => [x.id, x])), out = [];
const seen = new Map(fs.readFileSync(D + 'namu/cache.jsonl', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).map((x) => [x.t, x]));
for (const b of ['004', '005', '006', '007', '008', '009']) { const ex = r(`${D}r4/batch-${b}-key.json`), exam = new Set([...ex.gold, ...ex.seeded]);
  for (const f of fs.readdirSync(`${D}batch-${b}/out`).filter((x) => /^namu/.test(x))) { const j = r(`${D}batch-${b}/out/${f}`), same = f.includes('same');
    for (const x of same ? j.diff : j.cards) { const v = same ? 'other' : x.verdict; if (v === 'ok' || (v === 'noArticle' && x.worth !== 'review')) continue; const c = M.get(x.id), t = x.newA && seen.get(x.newA); out.push({ b, v, id: x.id, exam: exam.has(x.id), act: c.act, a: c.a, also: c.also, newA: x.newA ?? null, why: x.why, check: x.check, q: c.q, h: c.h, e: c.e, g: c.g, path: c.path, desc: (seen.get(c.a)?.desc ?? '').slice(0, 130) }); } } }
fs.writeFileSync('tmp/g190/namu-all.json', JSON.stringify(out, null, 1)); const n = {}; for (const x of out) { const k = x.b + ' ' + x.v; n[k] = (n[k] ?? 0) + 1; } console.log(out.length, n);
