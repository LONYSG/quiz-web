import fs from 'node:fs'; import crypto from 'node:crypto';
const D = 'tmp/g123/pages/'; fs.mkdirSync(D, { recursive: true });
const urls = JSON.parse(fs.readFileSync('data/pipeline/audit/g123/urls.json', 'utf8'));
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const h = (u) => crypto.createHash('md5').update(u).digest('hex').slice(0, 12);
const log = fs.existsSync('data/pipeline/audit/g123/fetch-log.json') ? JSON.parse(fs.readFileSync('data/pipeline/audit/g123/fetch-log.json', 'utf8')) : {};
async function get(u) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 25000);
  try { const r = await fetch(u, { headers: { 'user-agent': UA, 'accept-language': 'en,ko;q=0.8' }, redirect: 'follow', signal: ctl.signal });
    const b = Buffer.from(await r.arrayBuffer()); return { status: r.status, type: r.headers.get('content-type') || '', body: b };
  } catch (e) { return { status: 0, err: String(e.message || e) }; } finally { clearTimeout(t); }
}
await Promise.all(urls.map(async (u) => {
  if (log[u]?.ok) return;
  let r = await get(u), via = 'direct';
  if (r.status !== 200 || r.body.length < 2000) { const a = await get('https://web.archive.org/web/2025id_/' + u); if (a.status === 200 && a.body.length > 2000) { r = a; via = 'archive'; } else via = 'direct(' + r.status + (r.err ? ' ' + r.err : '') + ') archive(' + a.status + ')'; }
  const ok = r.status === 200 && r.body?.length > 2000;
  if (ok) fs.writeFileSync(D + h(u) + (r.type.includes('pdf') ? '.pdf' : '.html'), r.body);
  log[u] = { ok, via, file: ok ? h(u) + (r.type.includes('pdf') ? '.pdf' : '.html') : null, at: new Date().toISOString() };
  console.log(ok ? 'OK ' : 'NO ', via, u);
}));
fs.writeFileSync('data/pipeline/audit/g123/fetch-log.json', JSON.stringify(log, null, 1));
