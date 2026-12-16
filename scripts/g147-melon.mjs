#!/usr/bin/env node
// =============================================================================
// G147 1 — 멜론 연간 차트 받기 · 풀기 → data/pipeline/audit/g147-melon.json
//   주소 https://www.melon.com/chart/age/list.htm?idx=1&chartType=YE&chartGenre=<KPOP|POP>&chartDate=<연도>&moved=Y
//   받는 해: 국내 1990~2025 · 해외 2000~2025 (+ 2026 연간이 없으면 월간 MO 가장 최근 하나 — 안 열리면 건너뜀)
//   요청 사이 3초 이상 · 한 주소 한 번만(캐시 data/pipeline/audit/g147-raw/melon/<갈래>-<연도>.html) · 403/429 면 60초 쉼 · 세 번까지 · 그래도 막히면 건너뜀
//   줄 = tr.lst50 · tr.lst100 → 순위 · 제목 · 가수(여럿이면 , ) · 앨범 · 곡 id
// 사용: node scripts/g147-melon.mjs [--parse-only]
// =============================================================================
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const AUD = path.join(ROOT, 'data/pipeline/audit');
const RAW = path.join(AUD, 'g147-raw/melon'); mkdirSync(RAW, { recursive: true });
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';
const PARSE_ONLY = process.argv.includes('--parse-only');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const url = (g, y, type = 'YE') => `https://www.melon.com/chart/age/list.htm?idx=1&chartType=${type}&chartGenre=${g}&chartDate=${y}&moved=Y`;

const jobs = [];
for (let y = 1990; y <= 2025; y++) jobs.push({ g: 'KPOP', y });
for (let y = 2000; y <= 2025; y++) jobs.push({ g: 'POP', y });

const ent = (s) => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
export function parse(html) {
  const rows = [];
  const parts = html.split(/<tr class="lst(?:50|100)"/).slice(1);
  for (const p of parts) {
    const body = p.split('</tr>')[0];
    const rank = Number((body.match(/<span class="rank[^"]*">(\d+)<\/span>/) ?? [])[1]);
    const songId = (body.match(/songId=(\d+)/) ?? [])[1] ?? null;
    const t = body.match(/<div class="ellipsis rank01">[\s\S]*?<a [^>]*>([\s\S]*?)<\/a>/);
    const r2 = body.match(/<div class="ellipsis rank02">([\s\S]*?)<span class="checkEllipsis"/);
    const artists = r2 ? [...r2[1].matchAll(/<a [^>]*>([\s\S]*?)<\/a>/g)].map((m) => ent(m[1]).trim()) : [];
    const al = body.match(/<div class="ellipsis rank03">[\s\S]*?<a [^>]*>([\s\S]*?)<\/a>/);
    if (!rank || !t) continue;
    rows.push({ rank, title: ent(t[1]).trim(), artists, artist: artists.join(', '), album: al ? ent(al[1]).trim() : '', songId });
  }
  return rows;
}

let last = 0;
async function fetchOnce(u) {
  for (let i = 0; i < 3; i++) {
    const wait = 3200 - (Date.now() - last); if (wait > 0) await sleep(wait);
    last = Date.now();
    let r; try { r = await fetch(u, { headers: { 'User-Agent': UA, 'Accept-Language': 'ko-KR,ko;q=0.9' } }); } catch (e) { console.log('  네트워크', e.message); await sleep(20000); continue; }
    if (r.status === 403 || r.status === 429) { console.log('  ', r.status, '— 60초 쉼'); await sleep(60000); continue; }
    if (!r.ok) return { status: r.status };
    return { status: 200, html: await r.text() };
  }
  return { status: 'blocked' };
}

const out = { at: new Date().toISOString(), charts: [], skipped: [], rows: [] };
for (const j of jobs) {
  const f = path.join(RAW, `${j.g}-${j.y}.html`);
  if (!existsSync(f)) {
    if (PARSE_ONLY) { out.skipped.push({ ...j, why: '캐시 없음' }); continue; }
    const r = await fetchOnce(url(j.g, j.y));
    if (r.status !== 200) { out.skipped.push({ ...j, why: `HTTP ${r.status}` }); console.log('건너뜀', j.g, j.y, r.status); continue; }
    writeFileSync(f, r.html);
  }
  const rows = parse(readFileSync(f, 'utf8'));
  out.charts.push({ genre: j.g, year: j.y, rows: rows.length, url: url(j.g, j.y) });
  for (const r of rows) out.rows.push({ genre: j.g, year: j.y, ...r });
  process.stdout.write(`\r${j.g} ${j.y} · ${rows.length}줄   `);
}
// 2026: 연간 시도 → 없으면 월간 최근 하나(이 판은 12월 — 202611 → 202610 순)
{
  const f = path.join(RAW, 'KPOP-2026.html');
  let got = existsSync(f) ? readFileSync(f, 'utf8') : null;
  if (!got && !PARSE_ONLY) { const r = await fetchOnce(url('KPOP', 2026)); if (r.status === 200 && parse(r.html).length) { got = r.html; writeFileSync(f, got); } }
  if (got && parse(got).length) { const rows = parse(got); out.charts.push({ genre: 'KPOP', year: 2026, rows: rows.length, type: 'YE' }); for (const r of rows) out.rows.push({ genre: 'KPOP', year: 2026, ...r }); }
  else {
    out.skipped.push({ g: 'KPOP', y: 2026, why: '연간 없음(12월)' });
    for (const m of ['202611', '202610']) {
      const fm = path.join(RAW, `KPOP-${m}-MO.html`);
      let h = existsSync(fm) ? readFileSync(fm, 'utf8') : null;
      if (!h && !PARSE_ONLY) { const r = await fetchOnce(url('KPOP', m, 'MO')); if (r.status === 200) { h = r.html; writeFileSync(fm, h); } }
      const rows = h ? parse(h) : [];
      if (rows.length) { out.charts.push({ genre: 'KPOP', year: 2026, month: m, rows: rows.length, type: 'MO' }); for (const r of rows) out.rows.push({ genre: 'KPOP', year: 2026, month: m, ...r }); break; }
      out.skipped.push({ g: 'KPOP', y: m, why: `월간 ${h ? '줄 없음' : '못 받음'}` });
    }
  }
}
writeFileSync(path.join(AUD, 'g147-melon.json'), JSON.stringify(out, null, 1) + '\n');
console.log(`\n[g147-melon] 차트 ${out.charts.length} · 줄 ${out.rows.length} · 건너뜀 ${out.skipped.length}`);
for (const s of out.skipped) console.log('  건너뜀', JSON.stringify(s));
for (const c of out.charts.filter((c) => c.rows !== 100)) console.log('  100줄 아님', JSON.stringify(c));
