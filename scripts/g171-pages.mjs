// G171 — 의의 11장 근거 문서 열기(동시) · sigQuote 대조 · 앞뒤 글 · 원래 재료(새재료-NNN) 찾기 → tmp/g171/ctx.json
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const J = (f) => JSON.parse(readFileSync(f, 'utf8').replace(/^\uFEFF/, ''));
const X = J('data/pipeline/audit/v158-recut.json').items.filter((x) => x.significance), R = J('tmp/g171-pull.json');
const mats = new Map(); for (const f of readdirSync('web-desk/tone/보낼것').filter((f) => /^새재료-\d+\.json$/.test(f))) { try { for (const m of J('web-desk/tone/보낼것/' + f).items) if (!mats.has(m.key)) mats.set(m.key, [f.match(/\d+/)[0], m]); } catch {} }
const txt = (h) => h.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)).replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\[\s*\d+\s*\]/g, '').replace(/\s+/g, ' ');
const nz = (s) => s.replace(/[\s.,"'“”‘’]/g, '');
const out = await Promise.all(X.map(async (x) => {
  const r = R.find((y) => y.id === x.id), key = r.source_ref.match(/n\d+$/)[0], [chunk, mat] = mats.get(key) ?? [];
  let t = '', st; try { const q = await fetch(x.sigUrl, { signal: AbortSignal.timeout(25000), headers: { 'user-agent': 'Mozilla/5.0 (compatible; fact-check)' } }); st = q.status; t = txt(await q.text()); } catch (e) { st = String(e); }
  writeFileSync(`tmp/g171/${x.id}.txt`, t);
  const found = nz(t).includes(nz(x.sigQuote)), i = t.indexOf(x.sigQuote.slice(0, 14));
  console.log(`\n#${x.id} ${x.answer} ${key} 묶음 ${chunk} 재료 ${mat?.answer} · 상태 ${st} · 글 ${t.length} · 인용 ${found ? '있음' : '없음'}\n  ${i >= 0 ? t.slice(Math.max(0, i - 350), i + 450) : ''}`);
  return { ...x, key, chunk, mat, row: r };
}));
writeFileSync('tmp/g171/ctx.json', JSON.stringify(out, null, 1));
