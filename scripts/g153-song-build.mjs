#!/usr/bin/env node
// =============================================================================
// G153 — g147-song-build.mjs 를 본뜸(규칙 그대로) · 바뀐 것만:
//   --set redo : G147 이 못 실은 292곡(weak 64 · 없음 228) — 계획 g147-plan · 칸 g147-genre.json(갈래 · titleKo · 다시 만들지 않음)
//   --set jp | pop : 조사 후보(결과-20 제이팝 · 결과-21 팝) — 계획 g153-plan · 칸은 계획의 titleKo · genreJ
//   iTunes = g153-itunes-picked.json(g153-itunes.mjs) · 손 = g153-hand.json · 실은 줄 createdRound 'G153'
//   보고 data/pipeline/audit/g153-song-build-<set>.json · 못 실은 표 g153-weak.json
//   ★ strong · 미리듣기 HEAD 200 audio 인 곡만 · 한글 제목 kr 곡은 영어 번역 꼴을 넣지 않음(G129 5번) · 20세기 곡 legend
//   멱등: 이미 items.json 에 같은 trackId 가 있으면 건너뜀
// 사용: node scripts/g153-song-build.mjs --set redo [--apply]
// =============================================================================
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { flexCanon } from '../shared/dist/index.js';
import { titleKoOk, SONG_KR_GENRES } from './minigame-song.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const AUD = path.join(ROOT, 'data/pipeline/audit');
const FILE = path.join(ROOT, 'data/minigame/song/items.json');
const a = process.argv.slice(2);
const APPLY = a.includes('--apply');
const SET = a.includes('--set') ? a[a.indexOf('--set') + 1] : null;
if (!['redo', 'jp', 'pop'].includes(SET)) throw new Error('--set redo|jp|pop');
const C = (s) => flexCanon(String(s ?? ''));
const SPECIAL = /[^\p{L}\p{N} .·'\-&:!?,/~]/u; // song-check 와 같음
const clean = (s) => String(s ?? '').replace(/[・･]/g, '·').replace(/[‘’′]/g, "'").replace(/\s*[([（【][^)\]）】]*[)\]）】]/g, '').replace(/\s+-\s+(Single|EP|Clean Ver\.?|Clean)$/i, '').replace(/\s+/g, ' ').trim();
const TODAY = '2026-12-16';
const HAN = /[가-힣]/;
const LATIN_ONLY = (s) => /[A-Za-z]/.test(s) && !HAN.test(s);
const RI = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'];
const RV = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'];
const RF = ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'l', 'l', 'l', 'p', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't'];
const romanize = (s) => [...s].map((ch) => { const c = ch.charCodeAt(0) - 0xac00; if (c < 0 || c >= 11172) return /[a-z0-9]/i.test(ch) ? ch : ''; return RI[Math.floor(c / 588)] + RV[Math.floor((c % 588) / 28)] + RF[c % 28]; }).join('');
const sound = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '').replace(/l/g, 'r').replace(/eo|eu/g, 'o').replace(/oo/g, 'u').replace(/ee/g, 'i').replace(/ch/g, 'j').replace(/sh/g, 's').replace(/[kq]/g, 'g').replace(/p|f/g, 'b').replace(/t/g, 'd').replace(/v/g, 'b').replace(/(.)\1+/g, '$1');
const lev = (a, b) => { const d = Array.from({ length: b.length + 1 }, (_, j) => j); for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } } return d[b.length]; };
const romanLike = (han, lat) => { const x = sound(romanize(han)), y = sound(lat); if (!x || !y) return false; return 1 - lev(x, y) / Math.max(x.length, y.length) >= 0.6; };

// GEN 눈 대조로 뺀 것(key → 까닭) · 손 고침(key → 칸)
const HAND = existsSync(path.join(AUD, 'g153-hand.json')) ? JSON.parse(readFileSync(path.join(AUD, 'g153-hand.json'), 'utf8')) : { reject: {}, fix: {} };

const doc = JSON.parse(readFileSync(FILE, 'utf8'));
const K = JSON.parse(readFileSync(path.join(AUD, 'g153-itunes-picked.json'), 'utf8'));
const keysOf = new Set([...K.picked, ...K.miss].filter((x) => x.set === SET).map((x) => x.key));
const P = SET === 'redo'
  ? JSON.parse(readFileSync(path.join(AUD, 'g147-plan.json'), 'utf8')).items.filter((x) => keysOf.has(x.key))
  : JSON.parse(readFileSync(path.join(AUD, 'g153-plan.json'), 'utf8')).items.filter((x) => x.set === SET);
const G = SET === 'redo' ? JSON.parse(readFileSync(path.join(AUD, 'g147-genre.json'), 'utf8')) : Object.fromEntries(P.map((x) => [x.key, { genre: x.genreJ, titleKo: x.titleKo }]));
const picked = new Map(K.picked.map((x) => [x.key, x]));
const miss = new Map(K.miss.map((x) => [x.key, x]));

const owner = new Map();
const own = (v, id, title) => { const c = C(v); if (!c) return; if (!owner.has(c)) owner.set(c, new Set()); owner.get(c).add(`${id}\u0000${C(title)}`); };
for (const it of doc.items) for (const v of [it.title, ...it.titleVariants]) own(v, it.id, it.title);
let maxN = Math.max(...doc.items.map((x) => Number(x.id.slice(5))));
const haveTrack = new Map(doc.items.filter((y) => y.itunes?.trackId).map((y) => [y.itunes.trackId, y.id]));
const haveTA = new Set(doc.items.map((y) => `${C(y.title)}|${C(y.artist)}`));

const rep = { round: 'G153', set: SET, at: new Date().toISOString(), loaded: [], notLoaded: [], variantSkip: [], already: 0, counts: {} };
const out = [];
for (const it of P) {
  const pk = picked.get(it.key);
  const base = { key: it.key, title: it.title, artist: it.artist, year: it.yearHint, src: it.src };
  if (pk && HAND.reject[it.key]) { rep.notLoaded.push({ ...base, why: `GEN 눈 대조로 뺌 — ${HAND.reject[it.key]}`, near: `${pk.itunes.trackName} — ${pk.itunes.artistName} (${String(pk.itunes.releaseDate).slice(0, 10)}) · ${pk.itunes.collectionName}` }); continue; }
  if (!pk) { const m = miss.get(it.key); rep.notLoaded.push({ ...base, why: !m ? '조회 안 됨' : m.match === 'weak' ? 'weak(가수 · 연도는 맞고 제목 대응 못 함)' : '없음(가수 · 제목 맞는 판 없음)', near: m?.near ? `${m.near.trackName} — ${m.near.artistName} (${String(m.near.releaseDate).slice(0, 4)})` : null, alts: m?.alts }); continue; }
  const x = pk.itunes;
  if (haveTrack.has(x.trackId)) { const id0 = haveTrack.get(x.trackId); if (doc.items.find((y) => y.id === id0)?.createdRound === 'G153') { rep.already++; continue; } rep.notLoaded.push({ ...base, why: `이미 있음 — ${id0} 과 같은 iTunes 곡(trackId ${x.trackId})` }); continue; }
  if (pk.head?.status !== 200 || !/audio/.test(pk.head?.type ?? '')) { rep.notLoaded.push({ ...base, why: `미리듣기 HEAD ${pk.head?.status} ${pk.head?.type}` }); continue; }
  const fix = HAND.fix[it.key] ?? {};
  const title = fix.title ?? it.title;
  const artist = fix.artist ?? (it.artistFromItunes ? x.artistName : it.artist);
  const category = it.genre === 'KPOP' ? 'kr' : it.genre === 'JPOP' ? 'jpop' : 'pop';
  if (haveTA.has(`${C(title)}|${C(artist)}`)) { rep.notLoaded.push({ ...base, why: '이미 있음(제목 + 가수 같음 — 다른 판)' }); continue; }
  const iy = Number(String(x.releaseDate).slice(0, 4));
  const year = fix.year ?? Math.min(iy, it.firstYear);
  const pool = category === 'kr' ? (year < 2000 ? 'kpop-classic' : 'kpop-year') : category;
  const g = G[it.key];
  if (!g?.genre) { rep.notLoaded.push({ ...base, why: '장르 칸 없음' }); continue; }
  const genre = fix.genre ?? g.genre;
  if (category === 'kr' && !SONG_KR_GENRES.includes(genre)) throw new Error(`장르 9종 아님 ${it.key} ${genre}`);
  const titleKo = fix.titleKo ?? (titleKoOk(title) ? title : g.titleKo);
  if (!titleKoOk(titleKo)) throw new Error(`titleKo 못 씀 ${it.key} ${title} → ${titleKo}`);
  const id = `song-${String(++maxN).padStart(4, '0')}`;
  const tv = []; const av = [];
  const hanTitle = HAN.test(title) && category === 'kr';
  const addT = (raw, src) => {
    const v = clean(raw); const c = C(v);
    if (!v || !c || c === C(title) || tv.some((y) => C(y) === c)) return;
    if (SPECIAL.test(v)) { rep.variantSkip.push({ key: it.key, title, v, src, why: '특수문자' }); return; }
    const others = [...(owner.get(c) ?? [])].map((s) => s.split('\u0000')).filter(([oid, ot]) => oid !== id && ot !== C(title));
    if (others.length && src !== 'titleKo') { rep.variantSkip.push({ key: it.key, title, v, src, why: `다른 곡 ${others.map(([o]) => o).slice(0, 3).join(',')} 과 겹침` }); return; }
    tv.push(v);
  };
  const addA = (raw) => { const v = clean(raw); if (!v || /^(feat\.?|ft\.?|with|prod\.?)\s/i.test(v) || C(v) === C(artist) || av.some((y) => C(y) === C(v)) || SPECIAL.test(v)) return; av.push(v); };
  addT(titleKo, 'titleKo');
  for (const s of it.titleAlt ?? []) {
    const fromMelon = String(it.src).startsWith('melon') && C(it.rawTitle ?? '').includes(C(s));
    if (hanTitle && LATIN_ONLY(s) && !fromMelon && !romanLike(title, s)) { rep.variantSkip.push({ key: it.key, title, v: s, src: 'web alt', why: '한글 제목 곡의 영어 꼴(번역일 수 있음 · G129 5번)' }); continue; }
    addT(s, fromMelon ? '멜론 병기' : 'web alt');
  }
  if (title !== it.title) addT(it.title, '원래 제목');
  const krName = /^KR/.test(pk.store) || /KR(이름|제목)/.test(pk.store) ? (x.krName ?? x.trackName) : null;
  const names = [[x.usName ?? (krName ? null : x.trackName), 'iTunes US'], [krName, 'iTunes KR'], [pk.lookup?.KR?.ok ? pk.lookup.KR.trackName : null, 'iTunes KR'], [pk.lookup?.JP?.ok ? pk.lookup.JP.trackName : null, 'iTunes JP']];
  for (const [n, src] of names) { if (!n) continue; if (hanTitle && !HAN.test(n)) continue; addT(n, src); }
  for (const s of fix.addTitle ?? []) addT(s, 'GEN');
  for (const s of fix.dropTitle ?? []) { const i = tv.indexOf(s); if (i >= 0) tv.splice(i, 1); }
  for (const s of it.artistAlt ?? []) addA(s);
  if (artist !== it.artist && !HAN.test(it.artist)) addA(it.artist);
  addA(x.artistName);
  if (x.usArtist) addA(x.usArtist);
  if (x.krArtist) addA(x.krArtist);
  if (pk.lookup?.KR?.ok) addA(pk.lookup.KR.artistName);
  if (pk.lookup?.JP?.ok) addA(pk.lookup.JP.artistName);
  for (const v of [title, ...tv]) own(v, id, title);
  haveTrack.set(x.trackId, id); haveTA.add(`${C(title)}|${C(artist)}`);
  const decade = `${Math.floor(year / 10) * 10}년대`;
  const legend = year < 2000;
  const ch = it.chart;
  const legendWhy = fix.legendWhy ?? (SET !== 'redo'
    ? `${String(it.famous ?? '').split(' · ')[0]} — ${year}년 발매`
    : `${ch?.source ?? '차트'} ${ch?.year ?? ''} ${ch?.rank ? ch.rank + '위' : ''} — ${ch?.year && ch.year >= 2000 ? `${year}년 발매 · 그다음 해 연간 차트 상위` : '1990년대 대표곡(멜론 연간 10위권)'}`.replace(/\s+/g, ' ').trim());
  const usTrack = x.usName ?? (krName ? null : x.trackName);
  const row = {
    id, status: 'verified', createdRound: 'G153', title, titleVariants: tv, artist, artistVariants: av, year,
    itunes: { trackId: x.trackId, country: usTrack ? 'US' : 'KR', trackName: usTrack ?? x.trackName, artistName: x.usArtist ?? x.artistName, collectionName: x.collectionName, previewUrl: x.previewUrl, previewSec: 30, artworkUrl100: x.artworkUrl100, releaseDate: x.releaseDate, fetchedAt: TODAY },
    pool, category, genre, ...(g.genreWhy ? { genreWhy: fix.genreWhy ?? g.genreWhy } : {}), titleKo,
    ...(legend ? { legend: true, legendWhy } : {}),
    chart: ch ? { source: ch.source, year: ch.year, rank: ch.rank ?? null } : null,
    qid: null,
    sources: (it.sources ?? []).map((s) => ({ url: s.url, note: s.note, fetchedAt: TODAY })),
    tags: [pool, decade, x.primaryGenreName ?? (category === 'kr' ? 'K-Pop' : category === 'pop' ? 'Pop' : 'J-Pop')],
    verify: { round: 'G153', checkedAt: new Date().toISOString(), verdict: 'ok', reason: `GEN 자체 확인(G153 · 살린 곡 전부 눈 대조) — iTunes strong 대응(${pk.store}) · 미리듣기 HEAD 200 · 차트 = ${String(it.src).startsWith('melon') ? '멜론 연간 페이지' : '조사 후보(web song 결과)'}`, proposal: null,
      checked: [`previewUrl HEAD ${pk.head.status} ${pk.head.type}`, `대응 strong(${x.trackName}${x.usName ? ` / US ${x.usName}` : ''} ↔ ${title} · ${x.artistName} ↔ ${artist})`, `releaseDate ${iy} ↔ 차트 ${it.firstYear}${pk.when !== 'in' ? ` (${pk.when === 'late' ? '다시 낸 판 — 해는 차트 해' : '역주행 — 해는 발매 해'})` : ''}`, `검색 "${pk.term}"`, ...(it.weakKo ? ['조사 결과의 한국 쪽 근거가 약함(설계 지시로 실음 — 지우는 것은 찬종)'] : [])] },
  };
  out.push(row);
  rep.loaded.push({ key: it.key, id, title, artist, year, category, genre, titleKo, when: pk.when, store: pk.store, g147why: pk.g147why, tv: tv.length, track: `${x.usName ? `US ${x.usName} / KR ` : ''}${x.trackName} — ${x.artistName} (${String(x.releaseDate).slice(0, 10)}) · ${x.collectionName}` });
}
doc.items.push(...out);
const cnt = (f) => rep.loaded.reduce((m, r) => { const k = f(r); m[k] = (m[k] ?? 0) + 1; return m; }, {});
rep.counts = { plan: P.length, loaded: rep.loaded.length, already: rep.already, notLoaded: rep.notLoaded.length,
  why: rep.notLoaded.reduce((m, r) => { const k = r.why.split(/[(—]/)[0].trim(); m[k] = (m[k] ?? 0) + 1; return m; }, {}),
  byCategory: cnt((r) => r.category), byDecade: cnt((r) => `${Math.floor(r.year / 10) * 10}`), byGenre: cnt((r) => `${r.category} ${r.genre}`), byStore: cnt((r) => r.store), byWhen: cnt((r) => r.when), variantSkip: rep.variantSkip.length };
console.log('[g153-song-build]', JSON.stringify(rep.counts));
if (APPLY) {
  doc.asOf = TODAY;
  writeFileSync(FILE, JSON.stringify(doc, null, 1) + '\n');
  writeFileSync(path.join(AUD, `g153-song-build-${SET}.json`), JSON.stringify(rep, null, 1) + '\n');
  const WF = path.join(AUD, 'g153-weak.json');
  const W = existsSync(WF) ? JSON.parse(readFileSync(WF, 'utf8')) : { sets: {} };
  W.sets[SET] = rep.notLoaded; writeFileSync(WF, JSON.stringify(W, null, 1) + '\n');
  console.log('썼다 — items.json · audit/g153-song-build-' + SET + '.json · audit/g153-weak.json');
} else {
  writeFileSync(path.join(ROOT, `tmp/g153/build-${SET}-preview.json`), JSON.stringify(rep, null, 1) + '\n');
  console.log('확인만 — --apply 로 씀 · 미리 보기 tmp/g153/build-' + SET + '-preview.json');
}
