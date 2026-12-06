#!/usr/bin/env node
// =============================================================================
// G129 1부 4 · 5 — 노래 items.json 손보기(멱등)
//   4 = G128 weak 셋(사랑이 술을 가르쳐 · 24시간이 모자라 · 그 중에 그대를 만나) — 가수 대응 · 연도 ±2 · 영문 제목이 원제 번역 · 미리듣기 HEAD 200 audio
//       넷이 다 맞음(G129 확인) → strong 으로 싣는다. 영어 이름은 소리를 찾는 데만 · 인정 답에 넣지 않는다(5 와 같은 규칙)
//   5 = 한글 제목 kr 곡의 영어 인정 답 — [소리 · 원제 일부 · 공식 병기 · 번역] 으로 가르고 번역만 titleVariants 에서 뺀다
//       (찬종 12-06 "번역은 빼고 소리나는 대로는 둠" · 애매하면 둠) · 표 data/pipeline/audit/g129-song-en.json
// 사용: node scripts/g129-song.mjs [--apply]
// =============================================================================
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { genreOf } from './g128-song-hand.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const AUD = path.join(ROOT, 'data/pipeline/audit');
const FILE = path.join(ROOT, 'data/minigame/song/items.json');
const APPLY = process.argv.includes('--apply');
const TODAY = '2026-12-06';
const doc = JSON.parse(readFileSync(FILE, 'utf8'));
const rep = { round: 'G129', at: new Date().toISOString(), added: [], en: [], counts: {} };

// ── 4. weak 셋 ──────────────────────────────────────────────────────────────
const P = JSON.parse(readFileSync(path.join(AUD, 'g128-plan.json'), 'utf8'));
const K = JSON.parse(readFileSync(path.join(AUD, 'g128-itunes-picked.json'), 'utf8'));
const HEAD = { 'g128-003': 'previewUrl HEAD 200 audio/x-m4p (G129 12-06)', 'g128-083': 'previewUrl HEAD 200 audio/x-m4p (G129 12-06)', 'g128-090': 'previewUrl HEAD 200 audio/x-m4p (G129 12-06)' };
const WHY = {
  'g128-003': 'Love Taught Me to Drink = "사랑이 술을 가르쳐" 직역 · Lee Seung Gi ↔ 이승기 · 2010-01-19 ↔ 2010',
  'g128-083': '24 Hours = "24시간이 모자라" 의 영문 제목(앞 반 직역) · SUNMI ↔ 선미 · 2013-08-26 ↔ 2013 · 싱글 24 Hours',
  'g128-090': 'Meet Him among Them = "그 중에 그대를 만나" 직역 · Lee Sun Hee ↔ 이선희 · 2014-03-25 ↔ 2014 · 30주년 앨범 Serendipity',
};
let maxN = Math.max(...doc.items.map((x) => Number(x.id.slice(5))));
for (const k of Object.keys(WHY)) {
  const it = P.items.find((x) => x.key === k);
  const m = K.miss.find((x) => x.key === k).near;
  if (doc.items.some((y) => y.itunes?.trackId === m.trackId)) { rep.added.push({ key: k, title: it.title, already: doc.items.find((y) => y.itunes?.trackId === m.trackId).id }); continue; }
  const n = Number(k.slice(5));
  const g = genreOf(n);
  const id = `song-${String(++maxN).padStart(4, '0')}`;
  const tv = (it.titleAlt ?? []).filter((v) => v && v !== it.title); // 한글 꼴만(영어 번역 제목은 넣지 않음)
  const row = {
    id, status: 'verified', createdRound: 'G129', title: it.title, titleVariants: tv, artist: it.artist, artistVariants: [m.artistName], year: it.year,
    itunes: { trackId: m.trackId, country: 'US', trackName: m.trackName, artistName: m.artistName, collectionName: m.collectionName, previewUrl: m.previewUrl, previewSec: 30, artworkUrl100: m.artworkUrl100, releaseDate: m.releaseDate, fetchedAt: TODAY },
    pool: 'kpop-year', category: 'kr', genre: g.genre, genreWhy: g.genreWhy, titleKo: it.title,
    chart: it.chart ? { source: it.chart.source, year: it.chart.year, rank: it.chart.rank ?? null } : null,
    qid: null,
    sources: it.sources.map((s) => ({ url: s.url, note: s.note, fetchedAt: '2026-12-03' })),
    tags: ['kpop-year', `${Math.floor(it.year / 10) * 10}년대`, m.primaryGenreName ?? 'K-Pop'],
    verify: { round: 'G129', checkedAt: new Date().toISOString(), verdict: 'ok', reason: 'G129 — G128 weak 였던 곡을 넷(가수 · 연도 ±2 · 원제 번역 · 미리듣기) 다 맞아 strong 으로 봄 · lookup country=KR 결과 없음(한글 제목 대조는 못 함)', proposal: null,
      checked: [HEAD[k], WHY[k], `검색어 "${K.miss.find((x) => x.key === k).term}"`] },
  };
  doc.items.push(row);
  rep.added.push({ key: k, id, title: it.title, artist: it.artist, year: it.year, genre: g.genre, track: `${m.trackName} — ${m.artistName} (${String(m.releaseDate).slice(0, 10)})` });
}

// ── 5. 영어 인정 답 가르기 ─────────────────────────────────────────────────────
// S 소리(한국어를 로마자로) · P 원제 일부(제목이 영어 낱말을 한글로 적은 것 · 제목 안의 영어) · O 공식 병기(발매 표기에 한글 (영어)) · T 번역(뺀다) · A 애매(둠)
const C = {
  'song-0003': 'T', 'song-0009': 'T', 'song-0010': 'T', 'song-0011': 'T', 'song-0015': 'T', 'song-0026': 'S', 'song-0030': 'T', 'song-0038': 'T', 'song-0040': 'P', 'song-0042': 'T',
  'song-0051': 'A', 'song-0054': 'T', 'song-0057': 'P', 'song-0058': 'O', 'song-0059': 'T', 'song-0063': 'T', 'song-0065': 'S', 'song-0066': 'T', 'song-0069': 'T', 'song-0071': 'O',
  'song-0072': 'P', 'song-0073': 'T', 'song-0075': 'O', 'song-0077': 'T', 'song-0078': 'T', 'song-0081': 'P', 'song-0082': 'T', 'song-0083': 'O', 'song-0084': 'T', 'song-0085': 'S',
  'song-0088': 'A', 'song-0090': 'O', 'song-0091': 'T', 'song-0092': 'T', 'song-0095': 'O', 'song-0097': 'T', 'song-0098': 'O', 'song-0099': 'T', 'song-0100': 'T', 'song-0101': 'O',
  'song-0102': 'P', 'song-0105': 'O', 'song-0107': 'T', 'song-0108': 'S', 'song-0109': 'T', 'song-0111': 'T', 'song-0112': 'T', 'song-0114': 'O', 'song-0116': 'T', 'song-0117': 'O',
  'song-0118': 'T', 'song-0121': 'O', 'song-0123': 'T', 'song-0124': 'O', 'song-0125': 'T', 'song-0128': 'O', 'song-0129': 'P', 'song-0131': 'T', 'song-0132': 'T', 'song-0135': 'T',
  'song-0136': 'O', 'song-0140': 'T', 'song-0143': 'T', 'song-0148': 'A', 'song-0150': 'P', 'song-0153': 'O', 'song-0155': 'O', 'song-0158': 'A', 'song-0167': 'T', 'song-0184': 'T',
  'song-0188': 'T', 'song-0200': 'O', 'song-0294': 'P', 'song-0295': 'T', 'song-0296': 'O', 'song-0297': 'T', 'song-0301': 'A', 'song-0305': 'O', 'song-0309': 'T', 'song-0312': 'O',
  'song-0313': 'T', 'song-0318': 'T', 'song-0320': 'P', 'song-0324': 'T', 'song-0327': 'O', 'song-0329': 'O', 'song-0333': 'O', 'song-0334': 'T', 'song-0339': 'T', 'song-0341': 'T',
  'song-0342': 'P', 'song-0343': 'S', 'song-0346': 'O', 'song-0347': 'S', 'song-0348': 'T', 'song-0349': 'T', 'song-0351': 'O', 'song-0352': 'T', 'song-0353': 'O', 'song-0354': 'T',
  'song-0357': 'O', 'song-0361': 'O', 'song-0363': 'O', 'song-0367': 'P', 'song-0369': 'T', 'song-0370': 'T', 'song-0372': 'O', 'song-0375': 'O', 'song-0376': 'O', 'song-0377': 'O',
  'song-0378': 'O', 'song-0380': 'O', 'song-0382': 'O', 'song-0383': 'O', 'song-0384': 'T', 'song-0385': 'O', 'song-0386': 'P', 'song-0390': 'O', 'song-0393': 'O', 'song-0395': 'S',
  'song-0396': 'O', 'song-0399': 'S', 'song-0400': 'O', 'song-0401': 'P', 'song-0402': 'O', 'song-0403': 'T', 'song-0404': 'T', 'song-0405': 'P', 'song-0407': 'O', 'song-0409': 'O',
  'song-0410': 'O', 'song-0411': 'O', 'song-0413': 'T', 'song-0414': 'T', 'song-0415': 'O', 'song-0416': 'T', 'song-0417': 'T', 'song-0418': 'S', 'song-0419': 'O', 'song-0420': 'T',
  'song-0421': 'S', 'song-0424': 'P', 'song-0430': 'P', 'song-0431': 'O', 'song-0434': 'O', 'song-0438': 'T', 'song-0439': 'S', 'song-0443': 'T', 'song-0444': 'T', 'song-0445': 'T',
  'song-0448': 'T', 'song-0449': 'T', 'song-0460': 'P', 'song-0462': 'O', 'song-0464': 'P', 'song-0465': 'S', 'song-0478': 'O', 'song-0479': 'T', 'song-0486': 'S', 'song-0487': 'T',
  'song-0488': 'P', 'song-0489': 'T', 'song-0493': 'S', 'song-0495': 'O', 'song-0500': 'O', 'song-0504': 'O', 'song-0505': 'T', 'song-0516': 'T', 'song-0522': 'T', 'song-0523': 'T',
};
const NOTE = {
  'song-0051': '비스트 앨범 표기에 On Rainy Days 가 같이 실렸는지 확실치 않음 — 둠',
  'song-0088': '그냥(Just) — 싱글 표지 영어 병기인지 확실치 않음 — 둠',
  'song-0148': '사건의 지평선(Event Horizon) — 음원 사이트 병기인지 확실치 않음 — 둠',
  'song-0158': '고민중독(T.B.H) — 뜻 번역이 아닌 다른 영어 이름 · 공식 여부 확실치 않음 — 둠',
  'song-0301': '결혼까지 생각했어(Cry Cry Cry) — 번역 아님 · 어디서 온 이름인지 확실치 않음 — 둠',
  'song-0100': 'RED PLANET 은 앨범 이름(곡 이름의 번역 · 병기 아님) — 뺌',
  'song-0352': '분홍신(The Red Shoes) — 지시서가 뺄 것으로 적음(Pink Shoes · The Red Shoes)',
  'song-0416': '180도 → 180 Degree — "도"를 옮긴 번역 — 뺌',
  'song-0448': '나의 X에게 → Dear my X — 번역 — 뺌',
};
const LABEL = { S: '소리', P: '원제 일부', O: '공식 병기', T: '번역', A: '애매' };
const hasHan = (s) => /[가-힣]/.test(s);
const isEn = (v) => /[A-Za-z]/.test(v) && !hasHan(v);
for (const x of doc.items) {
  if (x.category !== 'kr' || x.status === 'inactive' || x.status === 'rejected' || !hasHan(x.title)) continue;
  const en = (x.titleVariants ?? []).filter(isEn);
  const done = rep0(x.id);
  if (!en.length && !done) continue;
  const cls = C[x.id];
  if (!cls && en.length) throw new Error(`가름 없음 ${x.id} ${x.title} ${en.join(' | ')}`);
  const cut = cls === 'T' ? en : [];
  if (cut.length) x.titleVariants = x.titleVariants.filter((v) => !cut.includes(v));
  rep.en.push({ id: x.id, title: x.title, artist: x.artist, en: done ? done.en : en, class: LABEL[cls], cut: done ? done.cut : cut, note: NOTE[x.id] ?? null });
}
function rep0(id) { // 이미 뺀 판(다시 돌려도 표가 같게)
  try { const old = JSON.parse(readFileSync(path.join(AUD, 'g129-song-en.json'), 'utf8')); return old.en.find((y) => y.id === id && y.cut.length) ?? null; } catch { return null; }
}
const byC = rep.en.reduce((m, r) => { m[r.class] = (m[r.class] ?? 0) + 1; return m; }, {});
rep.counts = { added: rep.added.filter((x) => x.id).length, songs: rep.en.length, cutSongs: rep.en.filter((r) => r.cut.length).length, cutAnswers: rep.en.reduce((s, r) => s + r.cut.length, 0), byClass: byC };
console.log('[g129-song]', JSON.stringify(rep.counts));
for (const a of rep.added) console.log('  더함', a.id ?? `(이미 ${a.already})`, a.title, a.track ?? '');
if (APPLY) {
  writeFileSync(FILE, JSON.stringify(doc, null, 1) + '\n');
  writeFileSync(path.join(AUD, 'g129-song-en.json'), JSON.stringify(rep, null, 1) + '\n');
  console.log('썼다 — items.json · audit/g129-song-en.json');
} else console.log('확인만 — --apply 로 씀');
