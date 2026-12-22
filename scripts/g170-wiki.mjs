// G170 ① — 후보 줄(kind 1 · 2 · 4)의 위키 원문과 넘겨주기 받기 → tmp/g170/wiki.json(요청마다 저장 · 다시 부르면 이어받음 · 한 번에 한 요청)
import { readFileSync, writeFileSync, existsSync, renameSync } from 'node:fs';
const RJ = (f) => JSON.parse(readFileSync(f, 'utf8'));
const cand = RJ('tmp/g170/cand.json').filter((x) => x.kind !== 3), P = 'tmp/g170/wiki.json', C = existsSync(P) ? RJ(P) : { page: {}, redir: {} };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), save = () => { writeFileSync(P + '.t', JSON.stringify(C)); renameSync(P + '.t', P); };
let gap = 2500, n = 0;
async function api(host, p) {
  for (let i = 0; i < 40; i++) {
    const r = await fetch(`https://${host}/w/api.php`, { method: 'POST', headers: { 'user-agent': 'answer-alias-check/1.1 (serial batch)', 'content-type': 'application/x-www-form-urlencoded', 'accept-encoding': 'gzip' }, body: new URLSearchParams({ format: 'json', formatversion: '2', action: 'query', ...p }) }).catch(() => null);
    if (r?.ok) { const j = await r.json(); if (!j.error) { n++; await sleep(gap); return j; } console.log('오류', j.error.code); }
    const w = Math.max(20, Number(r?.headers.get('retry-after')) || 0); gap = Math.min(6000, gap + 500);
    console.log(new Date().toTimeString().slice(0, 8), r?.status ?? '끊김', `${w}초 쉼 · 사이 ${gap}`); await sleep(w * 1000);
  }
  throw new Error('막힘 ' + host);
}
const chunk = (a, k) => Array.from({ length: Math.ceil(a.length / k) }, (_, i) => a.slice(i * k, i * k + k));
const src = (x) => { try { const u = new URL(x.src); return /wikipedia\.org$/.test(u.host) && u.pathname.startsWith('/wiki/') ? { host: u.host, t: decodeURIComponent(u.pathname.slice(6)).replace(/_/g, ' ') } : null; } catch { return null; } };
const follow = (q, t) => { let y = t; for (const k of ['normalized', 'redirects']) for (let i = 0; i < 3; i++) { const m = (q[k] ?? []).find((z) => z.from === y); if (!m) break; y = m.to; } return y; };
const vs = [...new Set(cand.map((x) => x.v))].filter((v) => !(v in C.redir) && !/[|#<>[\]{}]/.test(v));
const want = {}; const NEED = existsSync('tmp/g170/needpages.json') ? new Set(RJ('tmp/g170/needpages.json')) : null; // 넘겨주기로 확인된 줄의 문서는 받지 않는다
for (const x of cand) { const s = src(x); if (s && (!NEED || NEED.has(s.host + '|' + s.t)) && !(s.host + '|' + s.t in C.page)) (want[s.host] ??= new Set()).add(s.t); }
console.log('넘겨주기', vs.length, '문서', Object.entries(want).map(([h, s]) => h + ' ' + s.size).join(' · '));
for (const g of chunk(vs, 50)) {
  const j = await api('ko.wikipedia.org', { redirects: '1', titles: g.join('|') });
  const miss = new Set((j.query.pages ?? []).filter((p) => p.missing || p.invalid).map((p) => p.title));
  for (const v of g) { const y = follow(j.query, v); C.redir[v] = miss.has(y) ? null : y; }
  save();
}
console.log('넘겨주기 끝', n);
for (const [host, set] of Object.entries(want)) for (const g of chunk([...set], 50)) {
  const q = { normalized: [], redirects: [] }, m = new Map(); let cont = {};
  do {
    const j = await api(host, { prop: 'revisions', rvprop: 'content', rvslots: 'main', redirects: '1', titles: g.join('|'), ...cont });
    for (const k of ['normalized', 'redirects']) if (j.query[k]) q[k] = j.query[k];
    for (const p of j.query.pages ?? []) { const s = p.revisions?.[0]?.slots?.main?.content; if (s) m.set(p.title, s); }
    cont = j.continue ?? null;
  } while (cont);
  for (const t of g) { const y = follow(q, t); C.page[host + '|' + t] = { to: y, text: m.get(y) ?? null }; }
  save();
}
console.log('끝 · 요청', n, '· 본문 없음', Object.values(C.page).filter((p) => !p.text).length);
