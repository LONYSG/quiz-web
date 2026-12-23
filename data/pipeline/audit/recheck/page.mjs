// 문서 열기 — 모두가 같이 쓰는 저장(tmp/recheck/pages) · 사이트마다 2초 간격 · 429 면 쉬고 다시 · 연 주소는 .index.jsonl 에
//  node page.mjs dict "낱말"(표준국어대사전 찾기)
//  node page.mjs wiki "제목" [낱말,낱말]   (영문: enwiki) · node page.mjs search "말" · node page.mjs url "https://…" [낱말,낱말]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ROOT } from './lib.mjs';
const [kind, arg, words] = process.argv.slice(2);
const DIR = path.join(ROOT, 'tmp/recheck/pages'); fs.mkdirSync(DIR, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function turn(host) {
  const lock = path.join(DIR, `.lock-${host}`), stamp = path.join(DIR, `.last-${host}`);
  for (;;) {
    try { fs.mkdirSync(lock); break; } catch { try { if (Date.now() - fs.statSync(lock).mtimeMs > 20000) fs.rmdirSync(lock); } catch {} await sleep(300); }
  }
  try { const last = fs.existsSync(stamp) ? Number(fs.readFileSync(stamp, 'utf8')) : 0; await sleep(Math.max(0, last + 2000 - Date.now())); fs.writeFileSync(stamp, String(Date.now())); }
  finally { try { fs.rmdirSync(lock); } catch {} }
}
async function get(url) {
  const f = path.join(DIR, crypto.createHash('sha1').update(url).digest('hex').slice(0, 16) + '.txt');
  if (fs.existsSync(f)) return fs.readFileSync(f, 'utf8');
  for (let i = 0; i < 4; i++) {
    await turn(new URL(url).host);
    const r = await fetch(url, { headers: { 'user-agent': 'quiz-factcheck/1.0' }, signal: AbortSignal.timeout(20000) });
    if (r.status === 429) { await sleep(10000 * (i + 1)); continue; }
    if (!r.ok) return `(HTTP ${r.status})`;
    let t = await r.text();
    if (/^\s*<(!doctype|html)/i.test(t)) t = t.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<\/(p|div|li|tr|h\d)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n');
    fs.writeFileSync(f, t);
    fs.appendFileSync(path.join(DIR, '.index.jsonl'), JSON.stringify({ url, file: path.basename(f), at: new Date().toISOString(), bytes: t.length }) + '\n');
    return t;
  }
  return '(429)';
}
try {
  let url, text;
  if (kind === 'search') {
    url = 'https://ko.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=6&srsearch=' + encodeURIComponent(arg);
    const j = JSON.parse(await get(url));
    console.log(j.query.search.map((s) => `${s.title} — ${s.snippet.replace(/<[^>]+>/g, '')}`).join('\n') || '(없음)');
  } else {
    const wiki = (t) => `https://${kind === 'enwiki' ? 'en' : 'ko'}.wikipedia.org/w/index.php?title=${encodeURIComponent(t.replace(/ /g, '_'))}&action=raw`;
    url = kind === 'dict' ? 'https://stdict.korean.go.kr/search/searchResult.do?pageSize=10&searchKeyword=' + encodeURIComponent(arg) : kind === 'url' ? arg : wiki(arg);
    text = await get(url);
    const m = kind.endsWith('wiki') && text.match(/^\s*#(?:REDIRECT|넘겨주기)\s*\[\[([^\]#|]+)/i);
    if (m) { url = wiki(m[1]); text = await get(url); }
    console.log('주소:', url);
    const clean = text.replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>/g, '');
    console.log(kind === 'dict' ? clean.slice(Math.max(0, clean.lastIndexOf('선택 0 개'))).slice(0, 1800) : clean.slice(0, 1200));
    if (words) {
      const ws = words.split(',').filter(Boolean);
      const hits = clean.slice(1200).split(/(?<=[.。])\s+|\n/).filter((l) => ws.some((w) => l.includes(w))).slice(0, 14).map((l) => l.slice(0, 300));
      console.log('--- 낱말이 든 줄 ---\n' + (hits.join('\n') || '(없음)'));
    }
  }
} catch (e) { console.log('(열기 실패)', e.message); }
