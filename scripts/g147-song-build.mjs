#!/usr/bin/env node
// =============================================================================
// G147 — 계획(g147-plan) + iTunes(g147-itunes-picked) + 장르 · titleKo(g147-genre.json · 하위 에이전트가 쓰고 GEN 이 표본 확인) → items.json 에 --part N 곡 더하기
//   G128 song-build 를 본뜸 · ★ strong · 미리듣기 HEAD 200 audio 인 곡만(weak · 없음은 g147-weak.json 표)
//   year = min(iTunes 발매 해, 처음 오른 차트 해) — 다시 낸 판(late)이면 차트 해 · 역주행(early)이면 iTunes 해
//   category KPOP → kr · POP → pop · JPOP → jpop · pool kr 2000~ kpop-year · kr 1990년대 kpop-classic(legend) · pop · jpop
//   titleVariants: 멜론 괄호 병기 · 조사 후보 alt · titleKo · iTunes 제목(덧붙임 뗌) — ★ 한글 제목 kr 곡은 영어 번역 꼴(라틴 글자뿐인 조사 alt · US 영어 제목)을 넣지 않는다(G129 5번 · 멜론 공식 병기는 둔다)
//   멱등: 이미 items.json 에 같은 trackId 가 있으면 건너뜀
// 사용: node scripts/g147-song-build.mjs --part 1 [--apply]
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
const PART = Number(a[a.indexOf('--part') + 1]);
if (!PART) throw new Error('--part N');
const C = (s) => flexCanon(String(s ?? ''));
const SPECIAL = /[^\p{L}\p{N} .·'\-&:!?,/~]/u; // song-check 와 같음
const clean = (s) => String(s ?? '').replace(/[・･]/g, '·').replace(/[‘’]/g, "'").replace(/\s*[([（【][^)\]）】]*[)\]）】]/g, '').replace(/\s+-\s+(Single|EP|Clean Ver\.?|Clean)$/i, '').replace(/\s+/g, ' ').trim();
const TODAY = '2026-12-16';
const HAN = /[가-힣]/;
const LATIN_ONLY = (s) => /[A-Za-z]/.test(s) && !HAN.test(s);
// 한글 → 로마자(국어의 로마자 표기 기본꼴 · 음절 단위) — 라틴 alt 가 "소리 나는 대로 적은 꼴"인지 가늠(번역 제목은 거른다)
const RI = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'];
const RV = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'];
const RF = ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'l', 'l', 'l', 'p', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't'];
const romanize = (s) => [...s].map((ch) => { const c = ch.charCodeAt(0) - 0xac00; if (c < 0 || c >= 11172) return /[a-z0-9]/i.test(ch) ? ch : ''; return RI[Math.floor(c / 588)] + RV[Math.floor((c % 588) / 28)] + RF[c % 28]; }).join('');
const sound = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '').replace(/l/g, 'r').replace(/eo|eu/g, 'o').replace(/oo/g, 'u').replace(/ee/g, 'i').replace(/ch/g, 'j').replace(/sh/g, 's').replace(/[kq]/g, 'g').replace(/p|f/g, 'b').replace(/t/g, 'd').replace(/v/g, 'b').replace(/(.)\1+/g, '$1');
const lev = (a, b) => { const d = Array.from({ length: b.length + 1 }, (_, j) => j); for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } } return d[b.length]; };
const romanLike = (han, lat) => { const x = sound(romanize(han)), y = sound(lat); if (!x || !y) return false; return 1 - lev(x, y) / Math.max(x.length, y.length) >= 0.6; };

// GEN 눈 대조로 뺀 것(key → 까닭) · 손 고침(key → 칸)
const HAND = existsSync(path.join(AUD, 'g147-hand.json')) ? JSON.parse(readFileSync(path.join(AUD, 'g147-hand.json'), 'utf8')) : { reject: {}, fix: {} };

const doc = JSON.parse(readFileSync(FILE, 'utf8'));
const P = JSON.parse(readFileSync(path.join(AUD, 'g147-plan.json'), 'utf8'));
const K = JSON.parse(readFileSync(path.join(AUD, 'g147-itunes-picked.json'), 'utf8'));
const G = JSON.parse(readFileSync(path.join(AUD, 'g147-genre.json'), 'utf8'));
const picked = new Map(K.picked.map((x) => [x.key, x]));
const miss = new Map(K.miss.map((x) => [x.key, x]));

const owner = new Map();
const own = (v, id, title) => { const c = C(v); if (!c) return; if (!owner.has(c)) owner.set(c, new Set()); owner.get(c).add(`${id}\u0000${C(title)}`); };
for (const it of doc.items) for (const v of [it.title, ...it.titleVariants]) own(v, it.id, it.title);
let maxN = Math.max(...doc.items.map((x) => Number(x.id.slice(5))));
const haveTrack = new Map(doc.items.filter((y) => y.itunes?.trackId).map((y) => [y.itunes.trackId, y.id]));
const haveTA = new Set(doc.items.map((y) => `${C(y.title)}|${C(y.artist)}`));

const rep = { round: 'G147', part: PART, at: new Date().toISOString(), loaded: [], notLoaded: [], variantSkip: [], already: 0, counts: {} };
const out = [];
for (const it of P.items.filter((x) => x.part === PART)) {
  let pk = picked.get(it.key);
  const base = { key: it.key, title: it.title, artist: it.artist, year: it.yearHint, src: it.src };
  if (pk && HAND.reject[it.key]) { rep.notLoaded.push({ ...base, why: `GEN 눈 대조로 뺌 — ${HAND.reject[it.key]}`, near: `${pk.itunes.trackName} — ${pk.itunes.artistName} (${String(pk.itunes.releaseDate).slice(0, 10)})` }); continue; }
  if (!pk) { const m = miss.get(it.key); rep.notLoaded.push({ ...base, why: !m ? '조회 안 됨' : m.match === 'weak' ? 'weak(가수 · 연도는 맞고 제목 대응 못 함)' : '없음(가수 · 제목 맞는 판 없음)', near: m?.near ? `${m.near.trackName} — ${m.near.artistName} (${String(m.near.releaseDate).slice(0, 4)})` : null, alts: m?.alts }); continue; }
  const x = pk.itunes;
  if (haveTrack.has(x.trackId)) { const id0 = haveTrack.get(x.trackId); if (doc.items.find((y) => y.id === id0)?.createdRound === 'G147') { rep.already++; continue; } rep.notLoaded.push({ ...base, why: `이미 있음 — ${id0} 과 같은 iTunes 곡(trackId ${x.trackId})` }); continue; }
  if (pk.head?.status !== 200 || !/audio/.test(pk.head?.type ?? '')) { rep.notLoaded.push({ ...base, why: `미리듣기 HEAD ${pk.head?.status} ${pk.head?.type}` }); continue; }
  const fix = HAND.fix[it.key] ?? {};
  const title = fix.title ?? it.title;
  const category = it.genre === 'KPOP' ? 'kr' : it.genre === 'JPOP' ? 'jpop' : 'pop';
  if (haveTA.has(`${C(title)}|${C(it.artist)}`)) { rep.notLoaded.push({ ...base, why: '이미 있음(제목 + 가수 같음 — 다른 판)' }); continue; }
  const iy = Number(String(x.releaseDate).slice(0, 4));
  const year = fix.year ?? Math.min(iy, it.firstYear);
  const pool = category === 'kr' ? (year < 2000 ? 'kpop-classic' : 'kpop-year') : category;
  const g = G[it.key];
  if (!g) { rep.notLoaded.push({ ...base, why: '장르 칸 없음(하위 에이전트 결과 빠짐)' }); continue; }
  let genre = fix.genre ?? g.genre;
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
  const addA = (raw) => { const v = clean(raw); if (!v || /^(feat\.?|ft\.?|with|prod\.?)\s/i.test(v) || C(v) === C(it.artist) || av.some((y) => C(y) === C(v)) || SPECIAL.test(v)) return; av.push(v); };
  // 멜론 괄호 병기(공식) = 멜론 원제목(rawTitle)에 그 글자가 실제로 있을 때만 · ★ 12-16 GEN: 계획의 titleAlt 에는 조사 후보(web)의 영어 번역이 섞여 있다
  //   (잔소리 ↔ Nagging) — 한글 제목 곡의 라틴 글자 alt 는 멜론 원제목에 있거나 한글 제목을 소리 나는 대로 적은 꼴(링가 링가 ↔ Ringa Linga)일 때만 둔다
  addT(titleKo, 'titleKo'); // ★ 먼저 — g061 은 titleKo 글자 그대로가 변형에 있어야 한다(굿 럭 ↔ 굿럭 같은 열쇠면 먼저 든 꼴이 남는다)
  for (const s of it.titleAlt) {
    const fromMelon = it.src.startsWith('melon') && C(it.rawTitle ?? '').includes(C(s));
    if (hanTitle && LATIN_ONLY(s) && !fromMelon && !romanLike(title, s)) { rep.variantSkip.push({ key: it.key, title, v: s, src: 'web alt', why: '한글 제목 곡의 영어 꼴(번역일 수 있음 · G129 5번)' }); continue; }
    addT(s, fromMelon ? '멜론 병기' : 'web alt');
  }
  if (title !== it.title) addT(it.title, '원래 제목');
  const names = [[x.usName ?? x.trackName, 'iTunes US'], [pk.store === 'US+KR제목' || pk.store === 'US+KR가수' ? x.trackName : null, 'iTunes KR'], [pk.lookup?.KR?.ok ? pk.lookup.KR.trackName : null, 'iTunes KR'], [pk.lookup?.JP?.ok ? pk.lookup.JP.trackName : null, 'iTunes JP']];
  for (const [n, src] of names) { if (!n) continue; if (hanTitle && !HAN.test(n)) continue; addT(n, src); }
  for (const s of fix.addTitle ?? []) addT(s, 'GEN');
  for (const s of fix.dropTitle ?? []) { const i = tv.indexOf(s); if (i >= 0) tv.splice(i, 1); } // GEN 손 고침 — 판 이름 같은 잘못 든 변형
  for (const s of it.artistAlt) addA(s);
  addA(x.artistName);
  if (x.usArtist) addA(x.usArtist); // US+KR가수 대응: artistName = KR 이름 · usArtist = US 영문 이름
  if (pk.lookup?.KR?.ok) addA(pk.lookup.KR.artistName);
  for (const v of [title, ...tv]) own(v, id, title);
  haveTrack.set(x.trackId, id); haveTA.add(`${C(title)}|${C(it.artist)}`);
  const decade = `${Math.floor(year / 10) * 10}년대`;
  const legend = year < 2000; // g061: 20세기 곡은 legend 판정 필수(팝도 — 12-16 GEN · 2000년 차트의 1999년 발매 팝)
  const ch = it.chart;
  const row = {
    id, status: 'verified', createdRound: 'G147', title, titleVariants: tv, artist: it.artist, artistVariants: av, year,
    itunes: { trackId: x.trackId, country: pk.store === 'KR가수목록' ? 'KR' : 'US', trackName: x.usName ?? x.trackName, artistName: x.artistName, collectionName: x.collectionName, previewUrl: x.previewUrl, previewSec: 30, artworkUrl100: x.artworkUrl100, releaseDate: x.releaseDate, fetchedAt: TODAY },
    pool, category, genre, ...(g.genreWhy ? { genreWhy: fix.genreWhy ?? g.genreWhy } : {}), titleKo,
    ...(legend ? { legend: true, legendWhy: `${ch?.source ?? '차트'} ${ch?.year ?? ''} ${ch?.rank ? ch.rank + '위' : ''} — ${ch?.year && ch.year >= 2000 ? `${year}년 발매 · 그다음 해 연간 차트 상위` : '1990년대 대표곡(멜론 연간 10위권)'}`.replace(/\s+/g, ' ').trim() } : {}),
    chart: ch ? { source: ch.source, year: ch.year, rank: ch.rank ?? null } : null,
    qid: null,
    sources: (it.sources ?? []).map((s) => ({ url: s.url, note: s.note, fetchedAt: TODAY })),
    tags: [pool, decade, x.primaryGenreName ?? (category === 'kr' ? 'K-Pop' : category === 'pop' ? 'Pop' : 'J-Pop')],
    verify: { round: 'G147', checkedAt: new Date().toISOString(), verdict: 'ok', reason: `GEN 자체 확인 — iTunes strong 대응(${pk.store}) · 미리듣기 HEAD 200 · 차트 = ${it.src.startsWith('melon') ? '멜론 연간 페이지' : '조사 후보(web song 결과)'}`, proposal: null,
      checked: [`previewUrl HEAD ${pk.head.status} ${pk.head.type}`, `대응 strong(${x.trackName} ↔ ${title} · ${x.artistName} ↔ ${it.artist})`, `releaseDate ${iy} ↔ 차트 ${it.firstYear}${pk.when !== 'in' ? ` (${pk.when === 'late' ? '다시 낸 판 — 해는 차트 해' : '역주행 — 해는 발매 해'})` : ''}`, `검색 "${pk.term}"`] },
  };
  out.push(row);
  rep.loaded.push({ key: it.key, id, title, artist: it.artist, year, category, genre, titleKo, when: pk.when, store: pk.store, tv: tv.length, track: `${x.usName ?? x.trackName}${x.usName ? ` / KR ${x.trackName}` : ''} — ${x.artistName} (${String(x.releaseDate).slice(0, 10)})` });
}
doc.items.push(...out);
const cnt = (f) => rep.loaded.reduce((m, r) => { const k = f(r); m[k] = (m[k] ?? 0) + 1; return m; }, {});
rep.counts = { plan: P.items.filter((x) => x.part === PART).length, loaded: rep.loaded.length, already: rep.already, notLoaded: rep.notLoaded.length,
  why: rep.notLoaded.reduce((m, r) => { const k = r.why.split(/[(—]/)[0].trim(); m[k] = (m[k] ?? 0) + 1; return m; }, {}),
  byCategory: cnt((r) => r.category), byDecade: cnt((r) => `${Math.floor(r.year / 10) * 10}`), byGenre: cnt((r) => `${r.category} ${r.genre}`), byStore: cnt((r) => r.store), byWhen: cnt((r) => r.when), variantSkip: rep.variantSkip.length };
console.log('[g147-song-build]', JSON.stringify(rep.counts));
if (APPLY) {
  doc.asOf = TODAY;
  writeFileSync(FILE, JSON.stringify(doc, null, 1) + '\n');
  writeFileSync(path.join(AUD, `g147-song-build-p${PART}.json`), JSON.stringify(rep, null, 1) + '\n');
  // weak · 없음 표(부마다 덧씀)
  const WF = path.join(AUD, 'g147-weak.json');
  const W = existsSync(WF) ? JSON.parse(readFileSync(WF, 'utf8')) : { parts: {} };
  W.parts[PART] = rep.notLoaded; writeFileSync(WF, JSON.stringify(W, null, 1) + '\n');
  console.log('썼다 — items.json · audit/g147-song-build-p' + PART + '.json · audit/g147-weak.json');
} else console.log('확인만 — --apply 로 씀');
