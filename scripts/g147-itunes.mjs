#!/usr/bin/env node
// =============================================================================
// G147 3 — iTunes 미리듣기 찾기(키 없는 공개 API · 3초 간격 · 403/429 면 60초 쉼 · 캐시 data/pipeline/audit/g147-raw/itunes/<key>.json · 재개 가능)
//   입력 g147-plan.json 의 --part N 곡 → 출력 g147-itunes-picked.json(부마다 덧씀 · 다른 부 것은 둔다)
//   ★ 한국 곡은 KR 스토어 검색이 먼저(한글 제목이 그대로 대응 · G128 의 "US 가 영문 제목으로 올림" 문제를 처음부터 피함 · KR trackName = 제목 바로잡기 재료)
//     검색어: KR "<가수> <제목>" → KR "<가수 다른 표기> <제목>" → US "<가수 영문> <제목>" → US 영문 alt
//     팝 · 제이팝: US "<가수> <제목>" → US alt → (제이팝) JP "<가수> <제목>"
//   고르기(G128 pick 을 좁힘 — 제목은 정규화해 **같아야** strong · G128 의 부분 일치 오대응(먹구름 · 후에…)을 막는다):
//     가수 대응 · 제목 같음 · Inst./Remix/Live/Karaoke/Sped Up/Acoustic/MR 판 제외 · previewUrl 있음 · 여러 판이면 차트 해 ±2 안의 가장 이른 판
//     ±2 밖뿐이면: 더 늦은 판 = 'late'(다시 낸 판 · 모음집 — 원곡 발매 해는 차트 해로) · 더 이른 판 = 'early'(역주행 — 발매 해 그대로) 로 표시하고 strong
//   strong 이면 previewUrl HEAD(200 · audio) · 팝/제이팝은 lookup KR(· 제이팝 JP) trackName(변형 재료)
// 사용: node scripts/g147-itunes.mjs --part 1 [--max 6000] [--limit N]
// =============================================================================
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const AUD = path.join(ROOT, 'data/pipeline/audit');
const CACHE = path.join(AUD, 'g147-raw/itunes'); mkdirSync(CACHE, { recursive: true });
const a = process.argv.slice(2);
const arg = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
const PART = Number(arg('--part', 0)); const MAX = Number(arg('--max', 6000)); const LIMIT = Number(arg('--limit', 1e9));
const UA = 'quiz-web-g147/1.0';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const norm = (s) => String(s ?? '').normalize('NFKC').toLowerCase().replace(/\(.*?\)|\[.*?\]/g, '').replace(/[^\p{L}\p{N}]/gu, '');
const NA = (s) => String(s ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const BAD0 = /\b(instrumental|inst\.?|remix|live|karaoke|sped up|slowed|acoustic|backing track|cover|piano ver|orchestra|8bit|music box|lullaby)\b|라이브|피아노 버전|오르골|노래방|반주|여자 키|남자 키/i;
// 한국 곡의 다른 말 · 다른 편곡 판(12-16 GEN — 1부에서 Japanese/JP/JPN/Chinese/Ballad Version 이 골라졌다) · 일본 판 앨범
const FOREIGN_VER = /[([][^)\]]*\b(japanese|japan|jpn|jp|chinese|chn|mandarin|english|eng|ballad)\b[^)\]]*[)\]]/i;
const FOREIGN_ALBUM = /\bjapan(ese)?\b/i;
// 다른 편곡 · 다시 부른 판(12-16 GEN — 3부에서 Club Mix · Techno Version · Slow Ver. · 2016 Version · Dialog Version 이 골라졌다):
//   괄호 안에 Version/Ver/Mix/Edit 가 있으면 원곡 · 한국어 · 풀 · 앨범 · 라디오 · 리마스터 · 솔로 · EXO-K 꼴만 통과 · 대사 · 내레이션 판은 늘 뺀다
const VER_WORD = /\b(ver\.?|version|mix|edit)\b/i;
const VER_OK = /\b(original|orig|korean|kor|full|album|radio|remaster(ed)?|single|main|extended|clean|solo|exo-k)\b/i;
const VER_NEVER = /\b(dialog(ue)?|narration|narr\.?)\b|대사|내레이션/i;
const OTHER_VER = (t) => (String(t).match(/[([][^)\]]*[)\]]/g) ?? []).some((b) => VER_NEVER.test(b) || (VER_WORD.test(b) && !VER_OK.test(b)));
const BAD = { test: (s) => BAD0.test(s) || /\bMR\b(?!\.)/.test(s) }; // MR 반주판(대문자 · 마침표 없음) — Mr. Chu · Mr. Simple 은 통과
let calls = 0; let last = 0;

async function get(u) {
  for (let t = 0; t < 3; t++) {
    if (calls >= MAX) throw new Error('호출 상한');
    const w = 3000 - (Date.now() - last); if (w > 0) await sleep(w);
    last = Date.now(); calls++;
    let r; try { r = await fetch(u, { headers: { 'User-Agent': UA } }); } catch (e) { console.log('\n  네트워크', e.message, '— 20초 쉼'); await sleep(20000); continue; }
    if (r.status === 403 || r.status === 429) { console.log('\n  ', r.status, '— 60초 쉼'); await sleep(60000); continue; }
    if (!r.ok) return { error: r.status, results: [] };
    try { return await r.json(); } catch { return { error: 'json', results: [] }; }
  }
  return { error: 'retry', results: [] };
}
const slim = (x) => ({ kind: x.kind, trackId: x.trackId, artistId: x.artistId, trackName: x.trackName, artistName: x.artistName, collectionName: x.collectionName, previewUrl: x.previewUrl, artworkUrl100: x.artworkUrl100, releaseDate: x.releaseDate, primaryGenreName: x.primaryGenreName, trackTimeMillis: x.trackTimeMillis });
const stripFeat = (s) => String(s ?? '').replace(/\s*[([]\s*(feat\.?|ft\.?|prod\.?|with|from)\b[^)\]]*[)\]]/gi, '').replace(/\s+-\s+(single|ep|clean.*|explicit)$/i, '');

export function pick(it, results) {
  const an = [it.artist, it.lead, ...(it.artistAlt ?? []), ...(it.leadAlt ?? [])].filter(Boolean).map(NA).filter((s) => s.length >= 2 || /[가-힣]/.test(s));
  const tn = [it.title, ...(it.titleAlt ?? [])].filter(Boolean).map(norm).filter(Boolean);
  const ok = results.filter((x) => x.kind === 'song' && x.previewUrl && !BAD.test(x.trackName) && !BAD.test(String(x.collectionName ?? '').replace(/\bLive\b(?= ?(in|at))/i, ''))
    && !OTHER_VER(x.trackName)
    && !(it.genre === 'KPOP' && (FOREIGN_VER.test(x.trackName) || FOREIGN_ALBUM.test(String(x.collectionName ?? '')))));
  const artistOk = (x) => { const n = NA(x.artistName); return an.some((s) => n.includes(s) || (s.includes(n) && n.length >= 2)); };
  const titleOk = (x) => { const n = norm(stripFeat(x.trackName)); return n && tn.includes(n); };
  const Y = it.yearHint ?? it.firstYear; const yr = (x) => Number(String(x.releaseDate).slice(0, 4));
  const strong = ok.filter((x) => artistOk(x) && titleOk(x));
  const byDate = (p, q) => String(p.releaseDate).localeCompare(String(q.releaseDate));
  const inWin = strong.filter((x) => Math.abs(yr(x) - Y) <= 2).sort(byDate);
  if (inWin.length) return { match: 'strong', x: inWin[0], when: 'in' };
  const early = strong.filter((x) => yr(x) < Y - 2).sort(byDate);
  const late = strong.filter((x) => yr(x) > Y + 2).sort(byDate);
  if (late.length && !early.length) return { match: 'strong', x: late[0], when: 'late' };
  if (early.length) return { match: 'strong', x: early[early.length - 1], when: 'early' }; // 역주행: 차트 해에 가장 가까운 이른 판
  const weak = ok.filter((x) => artistOk(x) && Math.abs(yr(x) - Y) <= 2 && !titleOk(x));
  if (weak.length) return { match: 'weak', x: weak[0], alts: weak.slice(0, 4).map((y) => `${y.trackName} (${yr(y)})`) };
  return null;
}

export function artistOkFor(it) {
  const an = [it.artist, it.lead, ...(it.artistAlt ?? []), ...(it.leadAlt ?? [])].filter(Boolean).map(NA).filter((s) => s.length >= 2 || /[가-힣]/.test(s));
  return (x) => { const n = NA(x.artistName); return !!n && an.some((s) => n.includes(s) || (s.includes(n) && n.length >= 2)); };
}
// KR 스토어 lookup 캐시: trackId → KR 이름(한 번에 50개씩) · 가수 id → KR 곡 목록
const KRF = path.join(CACHE, '_kr-tracks.json');
const KRT = existsSync(KRF) ? JSON.parse(readFileSync(KRF, 'utf8')) : {};
async function krNames(ids) {
  const need = [...new Set(ids)].filter((id) => id && !(id in KRT));
  for (let k = 0; k < need.length; k += 50) {
    const part = need.slice(k, k + 50);
    const j = await get(`https://itunes.apple.com/lookup?id=${part.join(',')}&country=KR`);
    if (j.error) continue;
    const got = new Map((j.results ?? []).filter((y) => y.kind === 'song').map((y) => [y.trackId, y]));
    for (const id of part) { const y = got.get(id); KRT[id] = y ? { trackName: y.trackName, artistName: y.artistName } : null; }
    writeFileSync(KRF, JSON.stringify(KRT));
  }
}
async function krArtist(aid) {
  const f = path.join(CACHE, `_kr-artist-${aid}.json`);
  if (existsSync(f)) return JSON.parse(readFileSync(f, 'utf8'));
  const j = await get(`https://itunes.apple.com/lookup?id=${aid}&entity=song&country=KR&limit=200`);
  if (j.error) return [];
  const list = (j.results ?? []).filter((y) => y.kind === 'song').map(slim);
  writeFileSync(f, JSON.stringify(list));
  return list;
}
const P = JSON.parse(readFileSync(path.join(AUD, 'g147-plan.json'), 'utf8'));
const PF = path.join(AUD, 'g147-itunes-picked.json');
const OUT = existsSync(PF) ? JSON.parse(readFileSync(PF, 'utf8')) : { picked: [], miss: [], runs: [] };
const todo = P.items.filter((x) => !PART || x.part === PART).slice(0, LIMIT);
const done = new Set(todo.map((x) => x.key));
OUT.picked = OUT.picked.filter((x) => !done.has(x.key)); OUT.miss = OUT.miss.filter((x) => !done.has(x.key));
const search = (c, term) => `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&country=${c}&media=music&entity=song&limit=15`;
const t0 = Date.now(); let i = 0;
const flush = () => { OUT.picked.sort((p, q) => p.key.localeCompare(q.key)); OUT.miss.sort((p, q) => p.key.localeCompare(q.key)); writeFileSync(PF, JSON.stringify(OUT, null, 1) + '\n'); };
for (const it of todo) {
  i++;
  const f = path.join(CACHE, `${it.key}.json`);
  const cache = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : { key: it.key, tries: [] };
  const save = () => writeFileSync(f, JSON.stringify(cache, null, 1));
  const kr = it.genre === 'KPOP';
  const latinAlts = it.titleAlt.filter((t) => /[A-Za-z]/.test(t) && !/[가-힣]/.test(t));
  const other = [it.artistKo, it.artistEn].find((x) => x && NA(x) !== NA(it.lead));
  // ★ KR 스토어 search 는 결과가 늘 0(12-16 확인) — US search → (못 맞추면) 가수 맞는 결과의 trackId 를 KR lookup 으로 한 번에(한글 제목) → (그래도) 그 가수의 KR 곡 목록(lookup artistId · 200곡)
  const terms = kr
    ? [['US', `${it.lead} ${it.title}`], other && ['US', `${other} ${it.title}`], ...latinAlts.slice(0, 1).map((t) => ['US', `${it.artistEn ?? it.lead} ${t}`])]
    : [['US', `${it.lead} ${it.title}`], ...latinAlts.slice(0, 1).map((t) => ['US', `${it.lead} ${t}`]), other && ['US', `${other} ${it.title}`], it.genre === 'JPOP' && ['JP', `${it.lead} ${it.title}`]];
  let strong = null; let weak = null; let stop = false;
  const aOk = artistOkFor(it);
  const triedArtist = new Set();
  try {
    for (const tt of terms.filter(Boolean)) {
      const [c, term] = tt;
      let tr = cache.tries.find((t) => t.term === term && t.c === c);
      if (!tr) { const j = await get(search(c, term)); tr = { c, term, at: new Date().toISOString(), error: j.error, results: (j.results ?? []).map(slim) }; cache.tries.push(tr); save(); }
      const g = pick(it, tr.results);
      if (g?.match === 'strong') { strong = { ...g, term, c }; break; }
      if (g && !weak) weak = { ...g, term, c };
      if (!kr) continue;
      // ★ 12-16 GEN — 가수 영문 이름을 우리 표가 모르는 곡(포지션 ↔ Position · 테이 ↔ Tei): 차트 해 ±2 안의 결과를 KR 스토어 이름(가수 · 제목)으로 다시 맞춘다
      const Y0 = it.yearHint ?? it.firstYear;
      const unk = tr.results.filter((x) => x.kind === 'song' && x.previewUrl && !aOk(x) && Math.abs(Number(String(x.releaseDate).slice(0, 4)) - Y0) <= 2);
      if (unk.length) {
        await krNames(unk.map((x) => x.trackId));
        const mappedA = unk.filter((x) => KRT[x.trackId]).map((x) => ({ ...x, usName: x.trackName, usArtist: x.artistName, trackName: KRT[x.trackId].trackName, artistName: KRT[x.trackId].artistName }));
        const gA = pick(it, mappedA);
        if (gA?.match === 'strong') { strong = { ...gA, term, c: 'US+KR가수' }; break; }
      }
      const arts = tr.results.filter((x) => x.kind === 'song' && aOk(x));
      if (!arts.length) continue;
      await krNames(arts.map((x) => x.trackId));
      const mapped = arts.filter((x) => KRT[x.trackId]).map((x) => ({ ...x, usName: x.trackName, trackName: KRT[x.trackId].trackName }));
      const g2 = pick(it, mapped);
      if (g2?.match === 'strong') { strong = { ...g2, term, c: 'US+KR제목' }; break; }
      for (const aid of [...new Set(arts.map((x) => x.artistId).filter(Boolean))].slice(0, 2)) {
        if (triedArtist.has(aid)) continue; triedArtist.add(aid);
        const list = await krArtist(aid);
        const g3 = pick(it, list);
        if (g3?.match === 'strong') { strong = { ...g3, term: `artist ${aid}`, c: 'KR가수목록' }; break; }
      }
      if (strong) break;
    }
  } catch (e) { console.log('\n멈춤', e.message); stop = true; }
  if (stop) break;
  if (strong) {
    const x = strong.x;
    if (!cache.head || cache.head.url !== x.previewUrl) {
      try { const r = await fetch(x.previewUrl, { method: 'HEAD' }); cache.head = { url: x.previewUrl, status: r.status, type: r.headers.get('content-type') }; } catch (e) { cache.head = { url: x.previewUrl, status: 0, type: String(e.message) }; }
      save();
    }
    cache.lookup ??= {};
    const looks = kr ? [] : it.genre === 'JPOP' ? ['KR', 'JP'] : ['KR'];
    for (const c of looks) {
      if (c === strong.c || cache.lookup[c]?.trackId === x.trackId) continue;
      try { const j = await get(`https://itunes.apple.com/lookup?id=${x.trackId}&country=${c}`); const y = j.results?.[0]; cache.lookup[c] = y ? { trackId: x.trackId, ok: true, trackName: y.trackName, artistName: y.artistName } : { trackId: x.trackId, ok: false, why: `resultCount ${j.resultCount}` }; }
      catch (e) { cache.lookup[c] = { trackId: x.trackId, ok: false, why: String(e.message) }; }
      save();
    }
    OUT.picked.push({ key: it.key, part: it.part, match: 'strong', when: strong.when, store: strong.c, term: strong.term, itunes: x, head: cache.head, lookup: cache.lookup });
  } else {
    const first = cache.tries.flatMap((t) => t.results).find((r) => r.kind === 'song');
    OUT.miss.push({ key: it.key, part: it.part, title: it.title, artist: it.artist, year: it.yearHint, src: it.src, match: weak ? 'weak' : 'none', term: weak?.term, near: weak ? weak.x : first ?? null, alts: weak?.alts });
  }
  if (i % 25 === 0) flush();
  const el = (Date.now() - t0) / 1000; const eta = Math.round((el / i) * (todo.length - i) / 60);
  process.stdout.write(`\r${i}/${todo.length} · strong ${OUT.picked.filter((x) => x.part === PART || !PART).length} · 호출 ${calls} · 남은 어림 ${eta}분   `);
}
OUT.runs.push({ part: PART, at: new Date().toISOString(), n: todo.length, calls });
flush();
const mine = (arr) => arr.filter((x) => done.has(x.key));
console.log(`\n[g147-itunes] 부 ${PART} · strong ${mine(OUT.picked).length}(늦은 판 ${mine(OUT.picked).filter((x) => x.when === 'late').length} · 이른 판 ${mine(OUT.picked).filter((x) => x.when === 'early').length}) · weak ${mine(OUT.miss).filter((m) => m.match === 'weak').length} · 없음 ${mine(OUT.miss).filter((m) => m.match === 'none').length} · 호출 ${calls}`);
