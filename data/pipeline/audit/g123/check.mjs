import fs from 'node:fs';
const log = JSON.parse(fs.readFileSync('data/pipeline/audit/g123/fetch-log.json', 'utf8'));
const ent = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: "'", lsquo: "'", ldquo: '"', rdquo: '"', mdash: '—', ndash: '–', hellip: '…' };
const text = (u) => { const L = log[u]; if (!L?.ok) return null; let s = L.file.endsWith('.pdf') ? fs.readFileSync('tmp/g123/pages/' + L.file.replace('.pdf', '.pdftxt'), 'utf8') : fs.readFileSync('tmp/g123/pages/' + L.file, 'utf8');
  s = s.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, x) => String.fromCodePoint(parseInt(x, 16))).replace(/&#(\d+);/g, (_, x) => String.fromCodePoint(+x)).replace(/&([a-z]+);/gi, (m, x) => ent[x.toLowerCase()] ?? m);
  return s; };
export const norm = (s) => s.normalize('NFC').replace(/[­​]/g, '').replace(/[’‘ʼ`´]/g, "'").replace(/[“”«»„]/g, '"').replace(/[–—−]/g, '-').replace(/\s+/g, ' ').replace(/ ([,.;:!?)])/g, '$1').replace(/\( /g, '(').toLowerCase().trim();
const cache = new Map();
export function check(u, quote) {
  if (!cache.has(u)) { const t = text(u); cache.set(u, t == null ? null : norm(t)); }
  const T = cache.get(u); if (T == null) return { r: 'unopened' };
  const q = norm(quote || ''); if (!q) return { r: 'noquote' };
  const parts = q.split(/\s*(?:\.\.\.|…|\[\.\.\.\]|\(…\)|\(\.\.\.\))\s*/).map((x) => x.replace(/^["']|["']$/g, '').trim()).filter((x) => x.length > 3);
  const miss = parts.filter((p) => !T.includes(p));
  if (!miss.length) return { r: 'found' };
  // shingles
  let tot = 0, hit = 0;
  for (const p of miss) { const w = p.split(' '); for (let i = 0; i + 4 <= w.length; i++) { tot++; if (T.includes(w.slice(i, i + 4).join(' '))) hit++; } if (w.length < 4) { tot++; if (T.includes(p)) hit++; } }
  const ratio = tot ? hit / tot : 0;
  return { r: ratio >= 0.8 ? 'near' : ratio >= 0.4 ? 'partial' : 'missing', ratio: +ratio.toFixed(2) };
}
if (process.argv[2] === 'run') {
  const o = JSON.parse(fs.readFileSync('data/pipeline/audit/g123/vstory-facts.json', 'utf8')); const res = {}; const tally = {};
  for (const w in o) for (const s of o[w]) for (const f of s.facts) { const c = check(f.url, f.quote); (res[w] ??= []).push({ file: s.file, id: f.id, ...c }); tally[c.r] = (tally[c.r] || 0) + 1; if (c.r !== 'found') console.log(w, s.file, f.id, c.r, c.ratio ?? '', f.url.slice(0, 70), '|', (f.quote || '').slice(0, 90)); }
  fs.writeFileSync('data/pipeline/audit/g123/check.json', JSON.stringify(res, null, 1)); console.log(tally);
}
