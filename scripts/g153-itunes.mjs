#!/usr/bin/env node
// =============================================================================
// G153 ① — G147 이 못 실은 곡(weak 64 · 없음 228 = 292곡) 다시 찾기 · ② 제이팝 후보(g153-plan.json 의 jp 줄)도 같은 길
//   (g147-itunes.mjs 를 본뜸 · 3초 간격 · 403/429 면 60초 쉼 · 새 캐시 data/pipeline/audit/g153-raw/itunes/ · G147 캐시는 읽기만)
//   G147 고르기가 놓친 꼴(설계 G153 지시):
//    ⓐ 한글 제목 곡이 US 에 영어 제목으로만 → 결과 trackId 를 **전부** KR 스토어 lookup(한글 trackName)으로 다시 맞춤(G147 은 가수 맞는 것 · 차트 해 ±2 만)
//       + 가수 KR 곡 목록(lookup artistId · KR) · 멜론 앨범 이름과 같은 KR 앨범의 곡 목록
//       ※ KR 스토어 search 는 결과 0(12-16 G147 · G153 다시 확인) — 그래서 KR 은 lookup 으로만
//    ⓑ 피처링 · 표기 차이 → 가수 · 제목의 악센트를 떼고(Beyoncé ↔ Beyonce · JAŸ-Z) · 괄호 속 feat · " feat. …" 를 떼고 견줌
//       + 트랙 이름이 "한글 English" 두 말 병기면 한쪽만 남긴 꼴도 견줌(그리워 그리워 I Miss You · Man In Love 남자가 사랑할때) · 괄호 안 꼴(%% (Eung Eung))
//    ⓒ 라이브 · 노래방 · 리믹스 판뿐 → 싣지 않음(G147 BAD 그대로)
//    ⓓ 다른 가수(커버) → 싣지 않음 · 원곡 가수 이름으로 limit 50 검색 한 번 더
//   가수 영문 이름: 계획의 artistEn · artistAlt + items.json 의 같은 가수 artistVariants(이미 실린 곡 — 지어내지 않음)
//   문턱(strong)은 G147 과 같음: 가수 대응 + 제목 같음(정규화) + 원곡 판 + previewUrl(KR 판에 없으면 같은 trackId 의 US lookup) + 차트 해 ±2(밖이면 late/early 표시)
// 사용: node scripts/g153-itunes.mjs [--set redo|jp] [--max 3000] [--limit N] [--offline]
// =============================================================================
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const AUD = path.join(ROOT, 'data/pipeline/audit');
const OLD = path.join(AUD, 'g147-raw/itunes');
const CACHE = path.join(AUD, 'g153-raw/itunes'); mkdirSync(CACHE, { recursive: true });
const a = process.argv.slice(2);
const arg = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
const SET = arg('--set', 'redo'); const MAX = Number(arg('--max', 3000)); const LIMIT = Number(arg('--limit', 1e9)); const OFFLINE = a.includes('--offline');
const UA = 'quiz-web-g153/1.0';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const deacc = (s) => String(s ?? '').normalize('NFKD').replace(/\p{M}/gu, '').normalize('NFC');
const norm = (s) => deacc(s).normalize('NFKC').toLowerCase().replace(/\(.*?\)|\[.*?\]/g, '').replace(/[^\p{L}\p{N}]/gu, '');
const NA = (s) => deacc(s).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const HAN = /[가-힣]/;
const BAD0 = /\b(instrumental|inst\.?|remix|live|karaoke|sped up|slowed|acoustic|backing track|cover|piano ver|orchestra|8bit|music box|lullaby)\b|라이브|피아노 버전|오르골|노래방|반주|여자 키|남자 키|originally performed/i;
const FOREIGN_VER = /[([][^)\]]*\b(japanese|japan|jpn|jp|chinese|chn|mandarin|english|eng|ballad)\b[^)\]]*[)\]]/i;
const FOREIGN_ALBUM = /\bjapan(ese)?\b/i;
const VER_WORD = /\b(ver\.?|version|mix|edit)\b/i;
const VER_OK = /\b(original|orig|korean|kor|full|album|radio|remaster(ed)?|single|main|extended|clean|solo|exo-k)\b/i;
const VER_NEVER = /\b(dialog(ue)?|narration|narr\.?)\b|대사|내레이션/i;
const OTHER_VER = (t) => (String(t).match(/[([][^)\]]*[)\]]/g) ?? []).some((b) => VER_NEVER.test(b) || (VER_WORD.test(b) && !VER_OK.test(b)));
const BAD = { test: (s) => BAD0.test(s) || /\bMR\b(?!\.)/.test(s) };
const stripFeat = (s) => deacc(s).replace(/\s*[([]\s*(feat\.?|ft\.?|prod\.?|with|from)\b[^)\]]*[)\]]/gi, '').replace(/\s+(feat\.?|ft\.?)\s.*$/i, '').replace(/\s+-\s+(single|ep|clean.*|explicit)$/i, '');
let calls = 0; let last = 0;

async function get(u) {
  if (OFFLINE) return { error: 'offline', results: [] };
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
const slim = (x) => ({ kind: x.kind, wrapperType: x.wrapperType, trackId: x.trackId, artistId: x.artistId, collectionId: x.collectionId, trackName: x.trackName, artistName: x.artistName, collectionName: x.collectionName, previewUrl: x.previewUrl, artworkUrl100: x.artworkUrl100, releaseDate: x.releaseDate, primaryGenreName: x.primaryGenreName, trackTimeMillis: x.trackTimeMillis });

// ── 가수 다른 이름(이미 실린 곡의 artistVariants)
const ITEMS = JSON.parse(readFileSync(path.join(ROOT, 'data/minigame/song/items.json'), 'utf8')).items;
const ALIAS = new Map();
for (const it of ITEMS) { const k = NA(it.artist); if (!ALIAS.has(k)) ALIAS.set(k, new Set()); for (const v of it.artistVariants ?? []) ALIAS.get(k).add(v); if (it.itunes?.artistName) ALIAS.get(k).add(it.itunes.artistName); }
const splitA = (s) => String(s ?? '').split(/\s*(?:,|&| X | x |\band\b|with)\s*/i).map((x) => x.replace(/\(.*?\)/g, '').trim()).filter(Boolean);
function artistNames(it) {
  const base = [it.artist, it.lead, it.artistEn, it.artistKo, ...(it.artistAlt ?? []), ...(it.leadAlt ?? []), ...splitA(it.artist)].filter(Boolean);
  const out = new Set(base);
  for (const b of base) for (const v of ALIAS.get(NA(b)) ?? []) out.add(v);
  for (const b of base) { const m = String(b).match(/\(([^)]+)\)/); if (m) out.add(m[1]); }
  return [...out].map(NA).filter((s) => s.length >= 2 || HAN.test(s));
}
const artistOkFor = (it) => { const an = artistNames(it); return (x) => { const n = NA(x.artistName); return !!n && an.some((s) => n.includes(s) || (s.includes(n) && n.length >= 2)); }; };

// 트랙 이름 → 견줄 꼴들
function nameForms(t) {
  const s = stripFeat(t); const f = new Set([norm(s)]);
  for (const m of s.matchAll(/[([]([^)\]]+)[)\]]/g)) f.add(norm(m[1]));
  if (HAN.test(s) && /[A-Za-z]/.test(s)) { const noP = s.replace(/[([][^)\]]*[)\]]/g, ''); f.add(norm(noP.replace(/[A-Za-z]/g, ''))); f.add(norm(noP.replace(/[가-힣]/g, ''))); }
  f.delete(''); return [...f];
}
function pick(it, results, opt = {}) {
  // ★ 한글 제목 한국 곡: 다른 꼴은 멜론 원제목에 실제로 있는 병기만(조사 후보의 영어 번역으로 US 영어 제목에 맞추지 않는다 — 그런 곡은 KR 이름으로만)
  const melonAlt = (t) => it.genre !== 'KPOP' || !HAN.test(it.title) || (it.src?.startsWith('melon') && norm(it.rawTitle ?? '').includes(norm(t)));
  const tn = [it.title, ...(it.titleAlt ?? []).filter(melonAlt)].filter(Boolean).map(norm).filter(Boolean);
  const ok = results.filter((x) => (x.kind === 'song' || x.wrapperType === 'track') && (x.previewUrl || opt.noPreviewOk) && !BAD.test(x.trackName) && !BAD.test(String(x.collectionName ?? '').replace(/\bLive\b(?= ?(in|at))/i, ''))
    && !OTHER_VER(x.trackName) && !(it.genre === 'KPOP' && (FOREIGN_VER.test(x.trackName) || FOREIGN_ALBUM.test(String(x.collectionName ?? '')))));
  const artistOk = artistOkFor(it);
  const titleOk = (x) => nameForms(x.trackName).some((n) => tn.includes(n));
  const Y = it.yearHint ?? it.firstYear; const yr = (x) => Number(String(x.releaseDate).slice(0, 4));
  const strong = ok.filter((x) => artistOk(x) && titleOk(x));
  const byDate = (p, q) => String(p.releaseDate).localeCompare(String(q.releaseDate));
  const inWin = strong.filter((x) => Math.abs(yr(x) - Y) <= 2).sort(byDate);
  if (inWin.length) return { match: 'strong', x: inWin[0], when: 'in' };
  const early = strong.filter((x) => yr(x) < Y - 2).sort(byDate);
  const late = strong.filter((x) => yr(x) > Y + 2).sort(byDate);
  if (late.length && !early.length) return { match: 'strong', x: late[0], when: 'late' };
  if (early.length) return { match: 'strong', x: early[early.length - 1], when: 'early' };
  const weak = ok.filter((x) => artistOk(x) && Math.abs(yr(x) - Y) <= 2 && !titleOk(x));
  if (weak.length) return { match: 'weak', x: weak[0], alts: weak.slice(0, 4).map((y) => `${y.trackName} (${yr(y)})`) };
  return null;
}

// ── KR lookup 캐시(G147 것은 읽기만 · 새 것은 g153 에)
const KRT = {};
for (const f of [path.join(OLD, '_kr-tracks.json'), path.join(CACHE, '_kr-tracks.json')]) if (existsSync(f)) Object.assign(KRT, JSON.parse(readFileSync(f, 'utf8')));
const KRF = path.join(CACHE, '_kr-tracks.json');
const krOwn = existsSync(KRF) ? JSON.parse(readFileSync(KRF, 'utf8')) : {};
async function krNames(ids) {
  const need = [...new Set(ids)].filter((id) => id && !(id in KRT));
  for (let k = 0; k < need.length; k += 50) {
    const part = need.slice(k, k + 50);
    const j = await get(`https://itunes.apple.com/lookup?id=${part.join(',')}&country=KR`);
    if (j.error) continue;
    const got = new Map((j.results ?? []).filter((y) => y.kind === 'song').map((y) => [y.trackId, y]));
    for (const id of part) { const y = got.get(id); KRT[id] = krOwn[id] = y ? { trackName: y.trackName, artistName: y.artistName, previewUrl: y.previewUrl ?? null } : null; }
    writeFileSync(KRF, JSON.stringify(krOwn));
  }
}
const cached = (name) => { for (const d of [CACHE, OLD]) { const f = path.join(d, name); if (existsSync(f)) return JSON.parse(readFileSync(f, 'utf8')); } return null; };
async function lookupList(name, url, filter) {
  const c = cached(name); if (c) return c;
  const j = await get(url); if (j.error) return [];
  const list = (j.results ?? []).filter(filter).map(slim);
  writeFileSync(path.join(CACHE, name), JSON.stringify(list));
  return list;
}
const krArtistSongs = (aid) => lookupList(`_kr-artist-${aid}.json`, `https://itunes.apple.com/lookup?id=${aid}&entity=song&country=KR&limit=200`, (y) => y.kind === 'song');
const krArtistAlbums = (aid) => lookupList(`_kr-albums-${aid}.json`, `https://itunes.apple.com/lookup?id=${aid}&entity=album&country=KR&limit=200`, (y) => y.wrapperType === 'collection');
const krAlbumSongs = (cid) => lookupList(`_kr-album-${cid}.json`, `https://itunes.apple.com/lookup?id=${cid}&entity=song&country=KR`, (y) => y.kind === 'song');
const usArtistFind = (term) => lookupList(`_us-artist-${NA(term)}.json`, `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&country=US&media=music&entity=musicArtist&limit=10`, (y) => y.wrapperType === 'artist').then((l) => l);

// ── 대상
const PLAN = JSON.parse(readFileSync(path.join(AUD, 'g147-plan.json'), 'utf8'));
const PMAP = new Map(PLAN.items.map((x) => [x.key, x]));
const MELON = JSON.parse(readFileSync(path.join(AUD, 'g147-melon.json'), 'utf8')).rows;
const ALBUM = new Map(MELON.filter((r) => r.songId).map((r) => [String(r.songId), r.album]));
let todo;
if (SET === 'redo') {
  const W = JSON.parse(readFileSync(path.join(AUD, 'g147-weak.json'), 'utf8'));
  todo = Object.values(W.parts).flat().filter((r) => /^(없음|weak)/.test(r.why)).map((r) => ({ ...PMAP.get(r.key), g147why: r.why.split(/[(—]/)[0].trim() }));
} else {
  todo = JSON.parse(readFileSync(path.join(AUD, 'g153-plan.json'), 'utf8')).items.filter((x) => x.set === SET);
}
todo = todo.slice(0, LIMIT);
const PF = path.join(AUD, 'g153-itunes-picked.json');
const OUT = existsSync(PF) ? JSON.parse(readFileSync(PF, 'utf8')) : { picked: [], miss: [], runs: [] };
const done = new Set(todo.map((x) => x.key));
OUT.picked = OUT.picked.filter((x) => !done.has(x.key)); OUT.miss = OUT.miss.filter((x) => !done.has(x.key));
const search = (c, term, lim = 50) => `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&country=${c}&media=music&entity=song&limit=${lim}`;
const flush = () => { OUT.picked.sort((p, q) => p.key.localeCompare(q.key)); OUT.miss.sort((p, q) => p.key.localeCompare(q.key)); writeFileSync(PF, JSON.stringify(OUT, null, 1) + '\n'); };
const t0 = Date.now(); let i = 0;

for (const it of todo) {
  i++;
  const kr = it.genre === 'KPOP';
  const f = path.join(CACHE, `${it.key}.json`);
  const cache = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : { key: it.key, tries: [] };
  const save = () => writeFileSync(f, JSON.stringify(cache, null, 1));
  const old = (existsSync(path.join(OLD, `${it.key}.json`)) ? JSON.parse(readFileSync(path.join(OLD, `${it.key}.json`), 'utf8')).tries : []);
  const aOk = artistOkFor(it);
  let strong = null; let weak = null; let stop = false;
  const pool = []; // [results, store, term]
  const tryPick = (results, store, term, opt) => { const g = pick(it, results, opt); if (g?.match === 'strong' && !strong) strong = { ...g, c: store, term }; else if (g && !weak) weak = { ...g, c: store, term }; return strong; };
  // KR 이름으로 바꾼 꼴(한글 제목 · 한글 가수)
  const krMap = (rs) => rs.filter((x) => x.kind === 'song' && KRT[x.trackId]).map((x) => ({ ...x, usName: x.trackName, usArtist: x.artistName, trackName: KRT[x.trackId].trackName, artistName: KRT[x.trackId].artistName, krPreview: KRT[x.trackId].previewUrl }));
  // 한 결과 묶음을 여러 길로 맞춰 봄
  const judge = async (rs, store, term) => {
    if (tryPick(rs, store, term)) return true;
    if (!kr) return false;
    await krNames(rs.filter((x) => x.kind === 'song').map((x) => x.trackId));
    // KR 이름 · 가수는 US 이름 또는 KR 이름 어느 쪽이 맞아도(트랙 이름은 KR 한글)
    const m = krMap(rs);
    if (tryPick(m, `${store}+KR이름`, term)) return true;
    if (tryPick(m.map((x) => ({ ...x, artistName: x.usArtist, krArtist: x.artistName })), `${store}+KR제목`, term)) return true;
    return false;
  };
  try {
    // 1) G147 캐시를 새 맞추기로
    for (const tr of old) { pool.push(tr.results); if (await judge(tr.results, `old:${tr.c}`, tr.term)) break; }
    // 2) 새 검색(limit 50) — 가수 영문 · 다른 표기 · 라틴 병기
    if (!strong) {
      const an = [...new Set([it.lead, it.artistEn, it.artistKo, ...[...(ALIAS.get(NA(it.artist)) ?? []), ...(ALIAS.get(NA(it.lead)) ?? [])].filter((v) => /[A-Za-z]/.test(v)).slice(0, 2)].filter(Boolean).map((s) => deacc(s)))];
      const latin = (it.titleAlt ?? []).filter((t) => /[A-Za-z]/.test(t) && !HAN.test(t));
      const T = stripFeat(it.title);
      const terms = [];
      for (const n of an.slice(0, 3)) terms.push(['US', `${n} ${T}`]);
      for (const t of latin.slice(0, 2)) for (const n of an.filter((x) => /[A-Za-z]/.test(x)).slice(0, 1)) terms.push(['US', `${n} ${t}`]);
      if (it.genre === 'JPOP') { terms.push(['JP', `${it.lead} ${it.title}`]); for (const t of latin.slice(0, 1)) terms.push(['JP', t]); }
      if (!kr && !an.length) terms.push(['US', T]);
      for (const [c, term] of terms) {
        let tr = cache.tries.find((t) => t.term === term && t.c === c);
        if (!tr) { const j = await get(search(c, term)); tr = { c, term, at: new Date().toISOString(), error: j.error, results: (j.results ?? []).map(slim) }; cache.tries.push(tr); save(); }
        pool.push(tr.results);
        if (await judge(tr.results, c, term)) break;
      }
    }
    // 3) 가수 KR 곡 목록 · 멜론 앨범과 같은 KR 앨범(한국 곡만)
    if (!strong && kr) {
      const all = pool.flat().filter((x) => x.kind === 'song');
      const krm = krMap(all);
      let aids = [...new Set([...all.filter(aOk), ...krm.filter(aOk)].map((x) => x.artistId).filter(Boolean))];
      if (!aids.length) {
        // 가수 id 를 못 찾음 → US musicArtist 검색(영문 이름이 있을 때) · 이름이 같아야
        for (const n of [it.artistEn, ...[...(ALIAS.get(NA(it.lead)) ?? [])].filter((v) => /[A-Za-z]/.test(v))].filter(Boolean).slice(0, 2)) {
          const l = await usArtistFind(deacc(n));
          aids.push(...l.filter((y) => NA(y.artistName) === NA(n)).map((y) => y.artistId));
        }
        aids = [...new Set(aids)];
      }
      const album = ALBUM.get(String(it.melonId ?? ''));
      for (const aid of aids.slice(0, 3)) {
        const songs = await krArtistSongs(aid);
        if (tryPick(songs, 'KR가수목록', `artist ${aid}`, { noPreviewOk: true })) break;
        if (album) {
          const albums = await krArtistAlbums(aid);
          const na = norm(stripFeat(album));
          for (const al of albums.filter((y) => { const n = norm(stripFeat(y.collectionName)); return n && na && (n === na || (n.includes(na) && na.length >= 2) || (na.includes(n) && n.length >= 2)); }).slice(0, 3)) {
            const s = await krAlbumSongs(al.collectionId);
            if (tryPick(s, 'KR앨범', `album ${al.collectionId} ${al.collectionName}`, { noPreviewOk: true })) break;
          }
          if (strong) break;
        }
      }
    }
  } catch (e) { console.log('\n멈춤', e.message); stop = true; }
  if (stop) break;
  if (strong) {
    let x = strong.x;
    // 미리듣기: KR 판에 없으면(또는 US+KR 대응이면 그 trackId 의 US 판) — US lookup
    if (!x.previewUrl) {
      const j = await get(`https://itunes.apple.com/lookup?id=${x.trackId}&country=US`); const y = j.results?.[0];
      if (y?.previewUrl) x = { ...x, previewUrl: y.previewUrl, usName: y.trackName, usArtist: y.artistName, krName: x.trackName };
      else if (x.krPreview) x = { ...x, previewUrl: x.krPreview };
    }
    if (x.previewUrl && (!cache.head || cache.head.url !== x.previewUrl)) {
      try { const r = await fetch(x.previewUrl, { method: 'HEAD' }); cache.head = { url: x.previewUrl, status: r.status, type: r.headers.get('content-type') }; } catch (e) { cache.head = { url: x.previewUrl, status: 0, type: String(e.message) }; }
      save();
    }
    cache.lookup ??= {};
    const looks = kr ? [] : it.genre === 'JPOP' ? ['KR', 'JP'] : ['KR'];
    for (const c of looks) {
      if (cache.lookup[c]?.trackId === x.trackId) continue;
      try { const j = await get(`https://itunes.apple.com/lookup?id=${x.trackId}&country=${c}`); const y = j.results?.[0]; cache.lookup[c] = y ? { trackId: x.trackId, ok: true, trackName: y.trackName, artistName: y.artistName } : { trackId: x.trackId, ok: false, why: `resultCount ${j.resultCount}` }; }
      catch (e) { cache.lookup[c] = { trackId: x.trackId, ok: false, why: String(e.message) }; }
      save();
    }
    OUT.picked.push({ key: it.key, set: SET, g147why: it.g147why, match: 'strong', when: strong.when, store: strong.c, term: strong.term, itunes: x, head: x.previewUrl ? cache.head : null, lookup: cache.lookup });
  } else {
    const first = pool.flat().find((r) => r.kind === 'song');
    OUT.miss.push({ key: it.key, set: SET, g147why: it.g147why, title: it.title, artist: it.artist, year: it.yearHint, src: it.src, match: weak ? 'weak' : 'none', term: weak?.term, near: weak ? weak.x : first ?? null, alts: weak?.alts });
  }
  if (i % 20 === 0) flush();
  const el = (Date.now() - t0) / 1000; const eta = Math.round((el / i) * (todo.length - i) / 60);
  if (i % 20 === 0 || i === todo.length) console.log(`${i}/${todo.length} · strong ${OUT.picked.filter((x) => done.has(x.key)).length} · 호출 ${calls} · 남은 어림 ${eta}분`);
}
OUT.runs.push({ set: SET, at: new Date().toISOString(), n: todo.length, calls, offline: OFFLINE });
flush();
const mine = (arr) => arr.filter((x) => done.has(x.key));
const byStore = mine(OUT.picked).reduce((m, x) => { m[x.store] = (m[x.store] ?? 0) + 1; return m; }, {});
console.log(`\n[g153-itunes] ${SET} · strong ${mine(OUT.picked).length} ${JSON.stringify(byStore)} · weak ${mine(OUT.miss).filter((m) => m.match === 'weak').length} · 없음 ${mine(OUT.miss).filter((m) => m.match === 'none').length} · 호출 ${calls}`);
