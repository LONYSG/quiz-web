#!/usr/bin/env node
// =============================================================================
// G128 1부 A — 계획(g128-plan) + iTunes 고른 것(g128-itunes-picked) + GEN 손 칸(g128-song-hand) → data/minigame/song/items.json 에 곡 더하기
//   ★ strong 대응 · 미리듣기 HEAD 200 · 오디오인 곡만 싣는다(weak · 없음은 보고 표만)
//   칸 꼴 = 기존 곡(본보기 Gee) · id 이어짐 · status verified · createdRound G128 · qid null · tags [pool · 연대 · iTunes 장르]
//   category ko → kr · en → pop · ja → jpop(단 Golden · Soda Pop = kr) · pool kr → kpop-year · pop → pop · jpop → jpop
//   titleVariants = web alt 전부 · titleKo · iTunes US · KR · JP trackName(덧붙임 뗌) · 손 ADD — 정본과 같음 · 특수문자 · 다른 제목 곡과 겹침은 넣지 않음
//   세글자(song-0006 rejected)는 원곡 strong 이면 그 행을 살린다(새 id 없음)
//   보고 data/pipeline/audit/g128-song-build.json
// 사용: node scripts/g128-song-build.mjs [--apply]
// =============================================================================
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { flexCanon } from '../shared/dist/index.js';
import { titleKoOk } from './minigame-song.mjs';
import { genreOf, TITLE_KO, ADD, ADD_ARTIST, LEGEND } from './g128-song-hand.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const AUD = path.join(ROOT, 'data/pipeline/audit');
const FILE = path.join(ROOT, 'data/minigame/song/items.json');
const APPLY = process.argv.includes('--apply');
const C = (s) => flexCanon(String(s ?? ''));
const SPECIAL = /[^\p{L}\p{N} .·'\-&:!?,/~]/u; // song-check 와 같음
const clean = (s) => String(s ?? '').replace(/[・･]/g, '·').replace(/[‘’]/g, "'").replace(/\s*[([（【][^)\]）】]*[)\]）】]/g, '').replace(/\s+-\s+(Single|EP|Clean Ver\.?|Clean)$/i, '').replace(/\s+/g, ' ').trim();
const TODAY = '2026-12-06';
// strong 으로 골랐지만 눈 대조로 다른 곡 · 다른 판인 것(제목 부분 일치 · 믹스 판)
const REJECT = {
  'g128-059': '긱스 단독 2011년 원곡(소유와 부른 2013년 Too 판이 아님)',
  'g128-121': '다른 곡 "먹구름"(제목 부분 일치)',
  'g128-250': '다른 곡 "후에..."(신혜성 2005 · 제목 부분 일치)',
  'g128-244': '세글자 — 이번에도 원곡 없음 · 믹스 판(Ivy Mix)뿐(V041 과 같음 · 지시서 1절)',
};

const doc = JSON.parse(readFileSync(FILE, 'utf8'));
const P = JSON.parse(readFileSync(path.join(AUD, 'g128-plan.json'), 'utf8'));
const K = JSON.parse(readFileSync(path.join(AUD, 'g128-itunes-picked.json'), 'utf8'));
const picked = new Map(K.picked.map((x) => [x.key, x]));
const miss = new Map(K.miss.map((x) => [x.key, x]));

// 제목 주인(다른 곡과 겹침 검사 · 같은 제목 다른 가수 곡은 서로 겹쳐도 된다 — 지시서 1절)
const owner = new Map();
const own = (v, id, title) => { const c = C(v); if (!c) return; if (!owner.has(c)) owner.set(c, new Set()); owner.get(c).add(`${id}\u0000${C(title)}`); };
for (const it of doc.items) for (const v of [it.title, ...it.titleVariants]) own(v, it.id, it.title);
let maxN = Math.max(...doc.items.map((x) => Number(x.id.slice(5))));

const rep = { round: 'G128', at: new Date().toISOString(), input: P.input, cutPlan: P.cut, loaded: [], revived: [], notLoaded: [], titleFix: [], titleKoMade: [], variantSkip: [], counts: {} };
const out = [];
for (const it of P.items) {
  const n = Number(it.key.slice(5));
  let pk = picked.get(it.key);
  if (pk && REJECT[it.key]) { rep.notLoaded.push({ key: it.key, title: it.title, artist: it.artist, year: it.year, why: `GEN 눈 대조로 뺌 — ${REJECT[it.key]}`, near: `${pk.itunes.trackName} — ${pk.itunes.artistName} (${String(pk.itunes.releaseDate).slice(0, 10)} · ${pk.itunes.collectionName})` }); continue; }
  if (!pk) { const m = miss.get(it.key); rep.notLoaded.push({ key: it.key, title: it.title, artist: it.artist, year: it.year, why: m?.match === 'weak' ? 'weak(제목 대응 못 함)' : '없음(가수 · 제목 · 연도 맞는 판 없음)', near: m?.near ? `${m.near.trackName} — ${m.near.artistName} (${String(m.near.releaseDate).slice(0, 4)})` : null, term: m?.term ?? null }); continue; }
  { const dup = doc.items.find((y) => y.itunes?.trackId === pk.itunes.trackId) ?? out.find((y) => y.itunes.trackId === pk.itunes.trackId);
    if (dup) { rep.notLoaded.push({ key: it.key, title: it.title, artist: it.artist, year: it.year, why: `이미 있음 — ${dup.id} '${dup.title}' 과 같은 iTunes 곡(trackId ${pk.itunes.trackId})` }); continue; } }
  if (pk.head?.status !== 200 || !/audio/.test(pk.head?.type ?? '')) { rep.notLoaded.push({ key: it.key, title: it.title, artist: it.artist, year: it.year, why: `미리듣기 HEAD ${pk.head?.status} ${pk.head?.type}` }); continue; }
  const x = pk.itunes;
  const category = it.lang === 'ko' || n === 223 || n === 224 ? 'kr' : it.lang === 'en' ? 'pop' : 'jpop';
  const pool = category === 'kr' ? 'kpop-year' : category;
  const g0 = genreOf(n);
  // 영어 제목 K-팝(lang en)은 지시서대로 pop 분류 — 장르는 팝 쪽 이름(아이돌 → 팝 · 댄스 · 힙합 그대로)
  const g = category === 'pop' && n <= 257 ? { genre: g0.genre === '아이돌' ? '팝' : g0.genre, genreWhy: `영어 가사 K-팝(lang en → pop 분류 · 지시서 4절) · ${g0.genreWhy}` } : g0;
  // titleKo
  let titleKo = TITLE_KO[n] ?? (titleKoOk(it.title) ? it.title : it.titleAlt.map(clean).find(titleKoOk));
  if (!titleKoOk(titleKo)) throw new Error(`titleKo 못 지음 ${it.key} ${it.title}`);
  if (!titleKoOk(it.title)) rep.titleKoMade.push({ key: it.key, title: it.title, titleKo });
  if (it.rawTitle !== it.title) rep.titleFix.push({ key: it.key, from: it.rawTitle, to: it.title });
  if (it.rawArtist !== it.artist) rep.titleFix.push({ key: it.key, from: `가수 ${it.rawArtist}`, to: it.artist });
  // 변형
  const id = it.revive ?? `song-${String(++maxN).padStart(4, '0')}`;
  const tv = []; const av = [];
  const addT = (raw, src) => {
    const v = clean(raw); const c = C(v);
    if (!v || !c || c === C(it.title) || tv.some((y) => C(y) === c)) return;
    if (SPECIAL.test(v)) { rep.variantSkip.push({ key: it.key, title: it.title, v, src, why: '특수문자' }); return; }
    const others = [...(owner.get(c) ?? [])].map((s) => s.split('\u0000')).filter(([oid, ot]) => oid !== id && ot !== C(it.title));
    if (others.length && src === 'titleKo') { rep.variantSkip.push({ key: it.key, title: it.title, v, src, why: `넣음(경고) — 다른 곡 ${others.map(([o]) => o).join(',')} 과 겹치지만 초성 재료 · 같은 소리 제목(지시서 1절 같은 제목 다른 곡)` }); tv.push(v); return; }
    if (others.length) { rep.variantSkip.push({ key: it.key, title: it.title, v, src, why: `다른 곡 ${others.map(([o]) => o).join(',')} 과 겹침` }); return; }
    tv.push(v);
  };
  const addA = (raw) => { const v = clean(raw); if (!v || C(v) === C(it.artist) || av.some((y) => C(y) === C(v)) || SPECIAL.test(v)) return; av.push(v); };
  for (const s of it.titleAlt) addT(s, 'web alt');
  addT(titleKo, 'titleKo');
  // ★ G129(찬종 12-06 "번역은 빼고 소리나는 대로는 둠") — 한글 제목 곡이면 iTunes 의 영어 제목(번역일 수 있음)을 인정 답에 넣지 않는다 · 외국 곡 · J-pop 은 그대로 넓게
  const hanTitle = /[가-힣]/.test(it.title);
  if (!hanTitle || /[가-힣]/.test(x.trackName)) addT(x.trackName, 'iTunes US');
  for (const c of ['KR', 'JP']) if (pk.lookup?.[c]?.ok && (!hanTitle || /[가-힣]/.test(pk.lookup[c].trackName))) addT(pk.lookup[c].trackName, `iTunes ${c}`);
  for (const s of ADD[n] ?? []) addT(s, 'GEN');
  for (const s of it.artistAlt) addA(s);
  addA(x.artistName);
  for (const c of ['KR', 'JP']) if (pk.lookup?.[c]?.ok) addA(pk.lookup[c].artistName);
  for (const s of ADD_ARTIST[n] ?? []) addA(s);
  for (const v of [it.title, ...tv]) own(v, id, it.title);
  const decade = `${Math.floor(it.year / 10) * 10}년대`;
  const row = {
    id, status: 'verified', createdRound: 'G128', title: it.title, titleVariants: tv, artist: it.artist, artistVariants: av, year: it.year,
    itunes: { trackId: x.trackId, country: 'US', trackName: x.trackName, artistName: x.artistName, collectionName: x.collectionName, previewUrl: x.previewUrl, previewSec: 30, artworkUrl100: x.artworkUrl100, releaseDate: x.releaseDate, fetchedAt: TODAY },
    pool, category, genre: g.genre, ...(g.genreWhy ? { genreWhy: g.genreWhy } : {}), titleKo,
    ...(LEGEND[n] ? { legend: true, legendWhy: LEGEND[n] } : {}),
    chart: it.chart ? { source: it.chart.source, year: it.chart.year, rank: it.chart.rank ?? null } : null,
    qid: null,
    sources: it.sources.map((s) => ({ url: s.url, note: s.note, fetchedAt: '2026-12-03' })),
    tags: [pool, decade, x.primaryGenreName ?? (category === 'kr' ? 'K-Pop' : category === 'pop' ? 'Pop' : 'J-Pop')],
    verify: { round: 'G128', checkedAt: new Date().toISOString(), verdict: 'ok', reason: 'GEN 자체 확인 — iTunes strong 대응 · 미리듣기 HEAD 200 · 차트 = web song 결과(연 차트 페이지)', proposal: null,
      checked: [`previewUrl HEAD ${pk.head.status} ${pk.head.type}`, `대응 strong(${x.trackName} ↔ ${it.title} · ${x.artistName} ↔ ${it.artist})`, `releaseDate ${String(x.releaseDate).slice(0, 4)} ↔ year ${it.year}`, `검색어 "${pk.term}"`] },
  };
  if (it.revive) { rep.revived.push({ id, title: it.title }); } else out.push(row);
  if (it.revive) { const i = doc.items.findIndex((y) => y.id === it.revive); doc.items[i] = { ...row, createdRound: doc.items[i].createdRound, verify: { ...row.verify, reason: `G128 되살림(옛 V041 rejected — 믹스 판뿐) · ${row.verify.reason}` } }; }
  rep.loaded.push({ key: it.key, id, title: it.title, artist: it.artist, year: it.year, category, genre: g.genre, titleKo, tv: tv.length, av: av.length, track: `${x.trackName} — ${x.artistName} (${String(x.releaseDate).slice(0, 4)})` });
}
doc.items.push(...out);
const cnt = (f) => rep.loaded.reduce((m, r) => { const k = f(r); m[k] = (m[k] ?? 0) + 1; return m; }, {});
rep.counts = { plan: P.items.length, loaded: rep.loaded.length, newRows: out.length, revived: rep.revived.length, notLoaded: rep.notLoaded.length,
  weak: rep.notLoaded.filter((r) => r.why.startsWith('weak')).length, none: rep.notLoaded.filter((r) => r.why.startsWith('없음')).length,
  byCategory: cnt((r) => r.category), byDecade: cnt((r) => `${Math.floor(r.year / 10) * 10}`), byGenre: cnt((r) => `${r.category} ${r.genre}`), variantSkip: rep.variantSkip.length };
console.log('[g128-song-build]', JSON.stringify(rep.counts));
for (const r of rep.notLoaded) console.log('  ✗', r.key, r.title, '—', r.artist, r.year, ':', r.why, r.near ? `· 가까운 ${r.near}` : '');
for (const r of rep.variantSkip) console.log('  변형 뺌', r.key, r.title, '←', r.v, `(${r.src})`, r.why);
if (APPLY) {
  doc.asOf = TODAY;
  writeFileSync(FILE, JSON.stringify(doc, null, 1) + '\n');
  writeFileSync(path.join(AUD, 'g128-song-build.json'), JSON.stringify(rep, null, 1) + '\n');
  console.log('썼다 — items.json · audit/g128-song-build.json');
} else console.log('확인만 — --apply 로 씀');
