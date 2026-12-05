#!/usr/bin/env node
// =============================================================================
// G128 1부 A — iTunes 미리듣기 찾기(g040 방식 그대로 · pick() 는 g040 것을 그대로 부른다 · 키 없는 공개 API)
//   입력 data/pipeline/audit/g128-plan.json · 캐시 data/pipeline/audit/g128-raw/itunes/<key>.json(재개 가능)
//   검색어: "<가수 한글> <제목>" → "<가수 영문> <제목>" → "<가수 영문> <alt>"(alt 마다) — strong 이 나오면 멈춤 · weak 는 첫 것만 기억
//   3초 간격 · 403/429 면 60초 쉼(g040 search) · 그다음 strong 의 previewUrl HEAD(200 · audio) · KR · JP lookup(trackName — 변형 재료 · g049 ①)
//   출력 data/pipeline/audit/g128-itunes-picked.json
// 사용: node scripts/g128-itunes.mjs [--max 1500]
// =============================================================================
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pick } from './g040-itunes.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const AUD = path.join(ROOT, 'data/pipeline/audit');
const CACHE = path.join(AUD, 'g128-raw/itunes'); mkdirSync(CACHE, { recursive: true });
const a = process.argv.slice(2); const MAX = a.includes('--max') ? Number(a[a.indexOf('--max') + 1]) : 1500;
const UA = 'quiz-web-g128/1.0';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let calls = 0;

async function get(url) {
  for (let tryN = 0; tryN < 3; tryN++) {
    if (calls >= MAX) throw new Error('호출 상한');
    calls++; await sleep(3000);
    let r;
    try { r = await fetch(url, { headers: { 'User-Agent': UA } }); } catch (e) { console.log('  네트워크', e.message, '— 20초 쉼'); await sleep(20000); continue; }
    if (r.status === 403 || r.status === 429) { console.log('  ', r.status, '— 60초 쉼'); await sleep(60000); continue; }
    if (!r.ok) return { error: r.status, results: [] };
    return await r.json();
  }
  return { error: 'retry', results: [] };
}
const slim = (x) => ({ kind: x.kind, trackId: x.trackId, trackName: x.trackName, artistName: x.artistName, collectionName: x.collectionName, previewUrl: x.previewUrl, artworkUrl100: x.artworkUrl100, releaseDate: x.releaseDate, primaryGenreName: x.primaryGenreName, trackTimeMillis: x.trackTimeMillis });

const MANUAL = { 'g128-087': 854855933, 'g128-095': 913346311 }; // Mr. Chu(판본 거름 오인) · 위아래(가장 이른 판 = 2013 돈의 화신 OST 의 다른 곡 → 원곡 싱글 2014-08-27)
const P = JSON.parse(readFileSync(path.join(AUD, 'g128-plan.json'), 'utf8'));
const out = []; const miss = [];
for (const it of P.items) {
  const f = path.join(CACHE, `${it.key}.json`);
  const cache = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : { key: it.key, tries: [] };
  const save = () => writeFileSync(f, JSON.stringify(cache, null, 1));
  const terms = [...new Set([`${it.artist} ${it.title}`, `${it.artistEn} ${it.title}`, ...it.titleAlt.filter((t) => /[A-Za-z]/.test(t)).map((t) => `${it.artistEn} ${t}`)])];
  const p = { ...it, artistAlt: it.artistAlt, titleAlt: it.titleAlt };
  let strong = null; let weak = null; let stop = false;
  for (const term of terms) {
    let tr = cache.tries.find((t) => t.term === term);
    if (!tr) {
      try { const j = await get(`https://itunes.apple.com/search?term=${encodeURIComponent(term)}&country=US&media=music&entity=song&limit=10`); tr = { term, at: new Date().toISOString(), error: j.error, results: (j.results ?? []).map(slim) }; cache.tries.push(tr); save(); }
      catch (e) { console.log('멈춤', e.message); stop = true; break; }
    }
    let g = pick(p, tr.results);
    // GEN 직접 고름 — 판본 거름(mr)이 제목의 "Mr"를 반주판으로 오인한 곡: 정한 trackId 를 그 검색 결과에서(가수 · 제목 · 연도 · 미리듣기 눈 대조)
    if (MANUAL[it.key]) { g = null; const x = tr.results.find((r) => r.trackId === MANUAL[it.key] && r.previewUrl); if (x) g = { match: 'strong', x, manual: true }; }
    if (g?.match === 'strong') { strong = { ...g, term }; break; }
    if (g && !weak) weak = { ...g, term };
  }
  if (stop) break;
  if (strong) {
    const x = strong.x;
    if (!cache.head || cache.head.url !== x.previewUrl) {
      try { const r = await fetch(x.previewUrl, { method: 'HEAD' }); cache.head = { url: x.previewUrl, status: r.status, type: r.headers.get('content-type') }; } catch (e) { cache.head = { url: x.previewUrl, status: 0, type: String(e.message) }; }
      save();
    }
    cache.lookup ??= {};
    for (const c of ['KR', 'JP']) {
      if (cache.lookup[c]?.trackId === x.trackId) continue;
      try { const j = await get(`https://itunes.apple.com/lookup?id=${x.trackId}&country=${c}`); const y = j.results?.[0]; cache.lookup[c] = y ? { trackId: x.trackId, ok: true, trackName: y.trackName, artistName: y.artistName } : { trackId: x.trackId, ok: false, why: `resultCount ${j.resultCount}` }; }
      catch (e) { cache.lookup[c] = { trackId: x.trackId, ok: false, why: String(e.message) }; }
      save();
    }
    out.push({ key: it.key, match: 'strong', via: strong.manual ? 'GEN 직접' : undefined, term: strong.term, itunes: x, head: cache.head, lookup: cache.lookup });
  } else {
    // 가장 가까운 후보: weak 가 있으면 그것 · 없으면 첫 검색의 첫 결과
    const first = cache.tries.flatMap((t) => t.results).find((r) => r.kind === 'song');
    miss.push({ key: it.key, title: it.title, artist: it.artist, year: it.year, match: weak ? 'weak' : 'none', term: weak?.term, near: weak ? weak.x : first ?? null, alts: weak?.alts, tried: terms.length });
  }
  process.stdout.write(`\r${out.length + miss.length}/${P.items.length} · strong ${out.length} · 호출 ${calls}   `);
}
writeFileSync(path.join(AUD, 'g128-itunes-picked.json'), JSON.stringify({ at: new Date().toISOString(), calls, picked: out, miss }, null, 1) + '\n');
console.log(`\n[g128-itunes] strong ${out.length} · weak ${miss.filter((m) => m.match === 'weak').length} · 없음 ${miss.filter((m) => m.match === 'none').length} · 호출 ${calls}`);
