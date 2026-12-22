// G170 ① — 한 번 읽기(뺄 줄 목록) + 위키 증거 붙이기 → tmp/g170/pick.json · 증거 갈래: redirect(그 말이 그 문서로 넘어감) · lead(머리글에 굵게/이름으로) · body(본문에만) · none(그 문서에 없음) · other(위키 아님)
import { readFileSync, writeFileSync } from 'node:fs';
import { latinKeep } from '../tmp/g170/latin.mjs';
const RJ = (f) => JSON.parse(readFileSync(f, 'utf8')), W = RJ('tmp/g170/wiki.json');
const D = ['k3drop', 'k2drop'].map((f) => readFileSync(`tmp/g170/${f}.txt`, 'utf8').trim().split('\n').filter((l) => !l.endsWith(':-')).map((l) => { const i = l.indexOf(':'); return [+l.slice(0, i), l.slice(i + 1)]; }));
const hit = (x) => D[x.kind === 3 ? 0 : 1].some(([i, v]) => i === x.id && (v === '*' || v === x.v));
const nm = (s) => (s ?? '').normalize('NFC').toLowerCase().replace(/[\s·・,.\-–—'’"“”()《》〈〉「」『』!?:/]/g, '');
const plain = (t) => t.replace(/<ref[^>]*\/>/g, '').replace(/<ref[\s\S]*?<\/ref>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/\[\[(?:[^\]|]*\|)?([^\]|]*)\]\]/g, '$1');
const out = [], cut = [], no = [];
for (const x of RJ('tmp/g170/cand.json')) {
  if (hit(x)) { cut.push({ ...x, why: '한 번 읽기' }); continue; }
  if (!/[가-힣]/.test(x.v) && /[A-Za-zÀ-ž\u3040-\u30ff\u4e00-\u9fffㆍ]/.test(x.v) && !latinKeep(x)) { cut.push({ ...x, why: '원어 글자' }); continue; }
  if (x.kind === 3) { out.push(x); continue; }
  let ev = 'other', snip = '';
  const u = (() => { try { const u = new URL(x.src); return /wikipedia\.org$/.test(u.host) ? u : null; } catch { return null; } })();
  if (u) {
    const T = decodeURIComponent(u.pathname.slice(6)).replace(/_/g, ' '), p = W.page[u.host + '|' + T], r = W.redir[x.v];
    const t = p?.text ? plain(p.text) : '', n = nm(x.v);
    if (r && (r === T || r === p?.to || nm(T) === n || (!p?.text && nm(r) !== n))) ev = 'redirect';
    else if (!t) ev = 'nopage';
    else {
      const bolds = [...t.matchAll(/'''+(.+?)'''+/g)].map((m) => nm(m[1]));
      const i = t.search(/\n==/), lead = i > 0 ? t.slice(0, i) : t.slice(0, 3000);
      ev = bolds.some((b) => b === n) || nm(lead).includes(n) ? 'lead' : nm(t).includes(n) ? 'body' : 'none';
      if (ev !== 'none') { let k = t.toLowerCase().indexOf(x.v.toLowerCase()); if (k < 0) k = t.replace(/\s/g, ' ').indexOf(x.v.slice(0, 2)); snip = t.slice(Math.max(0, k - 45), k + x.v.length + 35).replace(/\s+/g, ' '); }
    }
    if (r && ev !== 'redirect') snip = `[→${r}] ` + snip;
  }
  (ev === 'none' || ev === 'nopage' ? no : out).push({ ...x, ev, snip });
}
writeFileSync('tmp/g170/pick.json', JSON.stringify({ out, cut, no }));
const cnt = (a, f) => Object.entries(a.reduce((s, x) => (s[f(x)] = (s[f(x)] ?? 0) + 1, s), {})).map((e) => e.join(' ')).join(' · ');
console.log('남음', out.length, cnt(out, (x) => `k${x.kind}`), '|', cnt(out.filter((x) => x.kind !== 3), (x) => x.ev)); console.log('뺌', cut.length, cnt(cut, (x) => x.why), '| 문서에 없음', cnt(no, (x) => x.ev));
