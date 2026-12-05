#!/usr/bin/env node
// =============================================================================
// G128 1부 A — iTunes 둘째 단계: US 스토어가 한국 곡을 영문 제목으로 올려 strong 을 못 맞춘 곡(miss)을 KR 스토어 제목으로 대조
//   후보 = 캐시의 검색 결과 중 가수 대응 · 연도 ±2 · previewUrl 있음 · 판본 제외(g040 pick 과 같은 거름) — 발매일 이른 순 4개까지
//   lookup country=KR 의 trackName 이 정본 제목 · alt 와 대응(g040 titleOk 와 같은 식)하면 strong('KR 제목') — 아니면 그대로 miss
//   strong 이 되면 HEAD(200 · audio) · KR · JP lookup 을 g128-itunes 와 같게 캐시에 · g128-itunes-picked.json 을 고쳐 쓴다
// 사용: node scripts/g128-itunes-kr.mjs
// =============================================================================
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { norm } from './g040-itunes.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const AUD = path.join(ROOT, 'data/pipeline/audit');
const CACHE = path.join(AUD, 'g128-raw/itunes');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const BAD = /\b(instrumental|inst\.?|remix|live|karaoke|sped up|acoustic|mr|backing track|cover|piano ver|orchestra)\b/i;
let calls = 0;
async function lookup(id, c) {
  for (let t = 0; t < 3; t++) {
    calls++; await sleep(3000);
    let r; try { r = await fetch(`https://itunes.apple.com/lookup?id=${id}&country=${c}`, { headers: { 'User-Agent': 'quiz-web-g128/1.0' } }); } catch { await sleep(20000); continue; }
    if (r.status === 403 || r.status === 429) { console.log('  ', r.status, '— 60초 쉼'); await sleep(60000); continue; }
    if (!r.ok) return null;
    const j = await r.json(); return j.results?.[0] ?? null;
  }
  return null;
}
const PF = path.join(AUD, 'g128-itunes-picked.json');
const K = JSON.parse(readFileSync(PF, 'utf8'));
const P = new Map(JSON.parse(readFileSync(path.join(AUD, 'g128-plan.json'), 'utf8')).items.map((x) => [x.key, x]));
const still = []; let won = 0;
for (const m of K.miss) {
  const it = P.get(m.key);
  const f = path.join(CACHE, `${m.key}.json`); const cache = JSON.parse(readFileSync(f, 'utf8'));
  const save = () => writeFileSync(f, JSON.stringify(cache, null, 1));
  const an = [it.artist, it.artistEn, ...(it.artistAlt ?? [])].filter(Boolean).map(norm);
  const tn = [it.title, ...(it.titleAlt ?? [])].filter(Boolean).map(norm);
  const artistOk = (x) => { const n = norm(x.artistName); return an.some((s) => s && (n.includes(s) || s.includes(n))); };
  const titleOk = (name) => { const n = norm(name); return tn.some((s) => s && (n === s || n.includes(s) || (s.includes(n) && n.length >= 2))); };
  const yearOk = (x) => Math.abs(Number(String(x.releaseDate).slice(0, 4)) - it.year) <= 2;
  const seen = new Set();
  const cands = cache.tries.flatMap((t) => t.results).filter((x) => x.kind === 'song' && x.previewUrl && !BAD.test(`${x.trackName} ${x.collectionName ?? ''}`) && artistOk(x) && yearOk(x) && !seen.has(x.trackId) && seen.add(x.trackId))
    .sort((p, q) => String(p.releaseDate).localeCompare(String(q.releaseDate))).slice(0, 4);
  cache.krCheck ??= {};
  let hit = null;
  for (const x of cands) {
    if (!(x.trackId in cache.krCheck)) { const y = await lookup(x.trackId, 'KR'); cache.krCheck[x.trackId] = y ? { trackName: y.trackName, artistName: y.artistName } : null; save(); }
    const k = cache.krCheck[x.trackId];
    if (k && titleOk(k.trackName)) { hit = { x, kr: k }; break; }
  }
  if (!hit) { still.push({ ...m, krTried: cands.map((x) => `${x.trackName} → KR ${cache.krCheck[x.trackId]?.trackName ?? '없음'}`) }); continue; }
  const x = hit.x;
  try { const r = await fetch(x.previewUrl, { method: 'HEAD' }); cache.head = { url: x.previewUrl, status: r.status, type: r.headers.get('content-type') }; } catch (e) { cache.head = { url: x.previewUrl, status: 0, type: String(e.message) }; }
  cache.lookup = { KR: { trackId: x.trackId, ok: true, trackName: hit.kr.trackName, artistName: hit.kr.artistName } };
  const j = await lookup(x.trackId, 'JP'); cache.lookup.JP = j ? { trackId: x.trackId, ok: true, trackName: j.trackName, artistName: j.artistName } : { trackId: x.trackId, ok: false, why: '없음' };
  save();
  K.picked.push({ key: m.key, match: 'strong', via: 'KR 제목', term: null, itunes: x, head: cache.head, lookup: cache.lookup });
  won++;
  process.stdout.write(`\r${m.key} · 살림 ${won} · 호출 ${calls}   `);
}
K.miss = still; K.krPass = { at: new Date().toISOString(), won, calls };
K.picked.sort((p, q) => p.key.localeCompare(q.key));
writeFileSync(PF, JSON.stringify(K, null, 1) + '\n');
console.log(`\n[g128-itunes-kr] KR 제목으로 살림 ${won} · 남은 miss ${still.length}(weak ${still.filter((s) => s.match === 'weak').length} · 없음 ${still.filter((s) => s.match === 'none').length}) · 호출 ${calls}`);
