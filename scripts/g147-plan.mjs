#!/usr/bin/env node
// =============================================================================
// G147 1 — 멜론 연간(g147-melon.json) + 조사 후보(web-desk/song/받은것/결과-08~19) → data/pipeline/audit/g147-plan.json
//   넣는 범위: 국내 2000~2025 100위 전부 · 국내 1990~1999 해마다 10위까지 · 해외 2000~2025 해마다 위에서 --pop N 위까지 · 2026 월간(있으면) 전부
//   뺌: 삭제필요.md · 이미 있는 곡(items.json 전부 · 정규화 제목 + 가수) · 캐럴 · 동요 · 연주곡 · 리믹스/라이브/Inst. 판 · 같은 곡이 여러 해(가장 높은 순위 하나)
//   곡마다 part(1: 2010~2019 · 2: 2020~2026 · 3: 2000~2009 · 4: 1990년대 · 팝 · 제이팝) — 차트 해(조사 후보는 그 해)로 미리 나누고 iTunes 발매 해는 칸에만
// 사용: node scripts/g147-plan.mjs [--pop 6]
// =============================================================================
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const AUD = path.join(ROOT, 'data/pipeline/audit');
const a = process.argv.slice(2);
const POP_N = a.includes('--pop') ? Number(a[a.indexOf('--pop') + 1]) : 9;
export const N = (s) => String(s ?? '').normalize('NFKC').toLowerCase().replace(/\(.*?\)|\[.*?\]/g, '').replace(/[^\p{L}\p{N}]/gu, '');
const NA = (s) => String(s ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const HAN = /[가-힣]/; const LAT = /[A-Za-z]/;

// ── 제목 다듬기: (Feat. …) · (Prod. …) · (With …) · - Clean Ver. 떼기 · 끝 괄호 = 병기(변형으로)
// 괄호 묶음 지우기(안에 괄호가 또 있어도 · test 가 참인 묶음만)
function dropGroups(s, test) {
  let out = ''; let i = 0;
  while (i < s.length) {
    if (s[i] === '(' || s[i] === '[') {
      let d = 0; let j = i;
      for (; j < s.length; j++) { if (s[j] === '(' || s[j] === '[') d++; else if (s[j] === ')' || s[j] === ']') { d--; if (d === 0) break; } }
      const inner = s.slice(i + 1, j);
      if (j < s.length && test(inner)) { i = j + 1; continue; }
    }
    out += s[i]; i++;
  }
  return out.replace(/\s+/g, ' ').trim();
}
const FEAT = (x) => /^\s*(feat\.?|ft\.?|prod\.?|with|duet with|sung by|from\s)/i.test(x);
const VER = (x) => (/\b(ver\.?|version|edit|original|soundtrack|ost|삽입곡|full)\b|ver\.?\s*\d|\bver$|^CF\b| X /i.test(x)) && !/remix|\bmix\b|live|inst|acoustic|on stage/i.test(x);
export function cleanTitle(raw0) {
  const raw = String(raw0).replace(/\s+/g, ' ').trim();
  let t = raw;
  const alt = [];
  t = dropGroups(t, FEAT);
  t = dropGroups(t, VER);
  t = t.replace(/\s+-\s+(clean|explicit)( ver\.?| version)?$/i, '').trim();
  // 끝 괄호 병기: "뱅뱅뱅 (BANG BANG BANG)" → 뱅뱅뱅 + 변형 · "(여자)아이들"처럼 앞 괄호는 둔다
  const m = t.match(/^(.+?)\s*\(([^()]+)\)$/);
  if (m && !/\b(remix|inst|live|mix|acoustic)\b/i.test(m[2]) && m[1].trim()) { const whole = t; alt.push(m[2].trim()); t = m[1].trim(); alt.push(whole); }
  return { title: t, alt: [...new Set(alt.filter((x) => x && N(x) !== N(t) && x !== t))] };
}
// 가수: "BIGBANG (빅뱅)" → BIGBANG + 빅뱅 · "GG (박명수 & 지드래곤) feat. 박봄" → GG · f(x) 는 그대로(괄호 앞 띄어쓰기 있을 때만 병기)
export function cleanArtist(raw) {
  const s = String(raw).replace(/\s+(feat\.?|ft\.?|with)\s.*$/i, '').trim();
  const m = s.match(/^(.+?)\s+\(([^()]+)\)$/) ?? (() => { const q = s.match(/^(.+?)\(([^()]+)\)$/); return q && q[1].length > 1 && q[2].length > 1 && /[가-힣]/.test(q[1]) !== /[가-힣]/.test(q[2]) ? q : null; })();
  if (m) return { name: m[1].trim(), alt: [m[2].trim()] };
  return { name: s, alt: [] };
}

const items = JSON.parse(readFileSync(path.join(ROOT, 'data/minigame/song/items.json'), 'utf8')).items;
const melon = JSON.parse(readFileSync(path.join(AUD, 'g147-melon.json'), 'utf8'));
const del = readFileSync(path.join(ROOT, 'web-desk/song/삭제필요.md'), 'utf8').split('\n').filter((l) => l.startsWith('- '))
  .map((l) => l.slice(2).match(/^(.*) — (.*) \((\d+)\)/)).filter(Boolean).map((m) => ({ title: m[1], artist: m[2] }));

// 가수 별칭 묶음(기존 곡의 artist + artistVariants) — 같은 가수 찾기 · 영문 표기
const alias = new Map(); // NA(이름) → Set(이름들)
const link = (names) => { const all = new Set(); for (const n of names) for (const x of alias.get(NA(n)) ?? [n]) all.add(x); for (const n of names) all.add(n); for (const n of all) alias.set(NA(n), all); };
for (const it of items) if (!/[,&]| x /i.test(it.artist)) link([it.artist, ...(it.artistVariants ?? [])].filter((v) => v && !/[,&]| x /i.test(v)));
const names = (n) => [...(alias.get(NA(n)) ?? [n])];

// 가수 하나 꼴(멜론 artists 배열 → 정본 · 변형)
function artistOf(list) {
  const parts = list.map(cleanArtist);
  for (const p of parts) link([p.name, ...p.alt]);
  const lead = parts[0];
  // 기존 곡에 같은 가수가 있으면 그 정본 표기
  const known = items.find((it) => [it.artist, ...(it.artistVariants ?? [])].some((x) => NA(x) === NA(lead.name) || lead.alt.some((y) => NA(y) === NA(x))));
  const name = parts.length > 1 ? parts.map((p) => p.name).join(', ') : (known?.artist ?? lead.name);
  const alt = [...new Set(parts.flatMap((p) => [p.name, ...p.alt, ...names(p.name)]).filter((x) => x !== name))];
  return { artist: name, artistAlt: alt, lead: lead.name, leadAlt: [...new Set([...lead.alt, ...names(lead.name)])] };
}
// 한국 가수: 이름 자체에 한글(멜론 · 조사 표기) · 또는 기존 kr 곡의 가수 — 팝 가수의 한글 음차 별칭(마룬 파이브 꼴)으로는 정하지 않는다
const krArtists = new Set(items.filter((it) => it.category === 'kr').flatMap((it) => [it.artist, ...(it.artistVariants ?? [])]).map(NA));
const koArtist = (ar) => /[가-힣]/.test(ar.lead) || krArtists.has(NA(ar.lead));
const latinOf = (arr) => arr.find((x) => LAT.test(x) && !HAN.test(x)) ?? null;
const hangulOf = (arr) => arr.find((x) => HAN.test(x)) ?? null;

const BAD_VER = /\b(inst\.?|instrumental|remix|live|acoustic|karaoke|sped up|on stage)\b|\bmix\b|라이브|리믹스|\bMR\b(?!\.)/i;
const CAROL = /크리스마스|christmas|캐롤|캐럴|x-?mas|징글벨|jingle bell|silent night|메리 ?크리스마스/i;
const KIDS = /핑크퐁|동요|아기상어|상어가족|뽀로로|pinkfong/i;

const cand = new Map(); const cut = { 삭제목록: [], 이미있음: [], 캐럴: [], 동요: [], 판: [], 범위밖: 0, 같은곡여러해: 0 };
const isDeleted = (t, art) => del.find((d) => N(d.title) === N(t) && art.some((x) => NA(x) === NA(d.artist) || NA(d.artist).includes(NA(x)) && NA(x).length >= 3));
const existing = (t, tAlt, art) => items.find((it) => [it.title, ...(it.titleVariants ?? [])].some((x) => N(x) === N(t) || tAlt.some((y) => N(y) === N(x) && N(y).length >= 2)) && [it.artist, ...(it.artistVariants ?? [])].some((x) => art.some((y) => NA(y) === NA(x))) && N(it.title) && true);

function add(src, base) {
  const { title, alt } = cleanTitle(base.rawTitle);
  const ar = base.ar;
  const allArt = [ar.artist, ar.lead, ...ar.artistAlt, ...ar.leadAlt];
  const rec = { src, chartYear: base.chartYear, rank: base.rank, genre: base.genre };
  if (BAD_VER.test(base.rawTitle)) { cut.판.push(`${base.rawTitle} — ${ar.artist} (${src})`); return; }
  if (base.genre === 'KPOP' && CAROL.test(base.rawTitle)) { cut.캐럴.push(`${base.rawTitle} — ${ar.artist} (${src})`); return; }
  if (KIDS.test(base.rawTitle + ' ' + ar.artist)) { cut.동요.push(`${base.rawTitle} — ${ar.artist} (${src})`); return; }
  if (isDeleted(title, allArt)) { cut.삭제목록.push(`${title} — ${ar.artist}`); return; }
  const ex = existing(title, alt, allArt);
  if (ex) { cut.이미있음.push(`${title} — ${ar.artist} = ${ex.id}(${ex.status})`); return; }
  const key = `${N(title)}|${NA(ar.lead)}`;
  const old = cand.get(key) ?? [...cand.values()].find((c) => c.n === N(title) && [c.lead, ...c.leadAlt].some((x) => [ar.lead, ...ar.leadAlt].some((y) => NA(x) === NA(y))));
  if (old) {
    cut.같은곡여러해++;
    old.seen.push(rec);
    old.titleAlt = [...new Set([...old.titleAlt, ...alt, ...(base.alt ?? [])])].filter((x) => N(x) !== old.n || x !== old.title);
    if (base.rank != null && (old.chart.rank == null || base.rank < old.chart.rank) && src.startsWith('melon')) { old.chart = { source: '멜론 연간', year: base.chartYear, rank: base.rank }; old.src = src; }
    if (src.startsWith('melon') && old.src.startsWith('web')) { old.src = src; old.title = title; old.chart = { source: '멜론 연간', year: base.chartYear, rank: base.rank }; }
    old.firstYear = Math.min(old.firstYear, base.chartYear);
    return;
  }
  cand.set(key, {
    src, n: N(title), title, rawTitle: base.rawTitle, titleAlt: [...new Set([...alt, ...(base.alt ?? [])])].filter((x) => x !== title),
    artist: ar.artist, artistAlt: ar.artistAlt, lead: ar.lead, leadAlt: ar.leadAlt,
    artistEn: latinOf([ar.lead, ...ar.leadAlt]), artistKo: hangulOf([ar.lead, ...ar.leadAlt]),
    genre: base.genre, firstYear: base.chartYear, yearHint: base.yearHint ?? base.chartYear, lang: base.lang ?? null, melonId: base.songId ?? null,
    chart: base.chart ?? { source: '멜론 연간', year: base.chartYear, rank: base.rank },
    sources: base.sources, famous: base.famous ?? null, seen: [rec],
  });
}

// 멜론
const melonUrl = (g, y) => `https://www.melon.com/chart/age/list.htm?idx=1&chartType=YE&chartGenre=${g}&chartDate=${y}&moved=Y`;
const rows = melon.rows.slice().sort((p, q) => p.rank - q.rank || p.year - q.year);
for (const r of rows) {
  const inRange = r.genre === 'KPOP' ? (r.year >= 2000 || r.rank <= 10) : r.rank <= POP_N;
  if (!inRange) { cut.범위밖++; continue; }
  const ar = artistOf(r.artists.length ? r.artists : [r.artist]);
  const src = r.month ? `melon-KPOP-${r.month}MO-${r.rank}` : `melon-${r.genre}-${r.year}-${r.rank}`;
  add(src, { rawTitle: r.title, ar, chartYear: r.year, rank: r.rank, genre: r.genre === 'POP' && koArtist(ar) ? 'KPOP' : r.genre, songId: r.songId,
    chart: r.month ? { source: `멜론 월간(${r.month.slice(0, 4)}.${r.month.slice(4)})`, year: 2026, rank: r.rank } : { source: '멜론 연간', year: r.year, rank: r.rank },
    sources: [{ url: r.month ? `https://www.melon.com/chart/age/list.htm?idx=1&chartType=MO&chartGenre=KPOP&chartDate=${r.month}&moved=Y` : melonUrl(r.genre, r.year), note: `멜론 ${r.month ? '월간 ' + r.month : '연간 ' + r.year} ${r.genre === 'KPOP' ? '국내' : '해외'} ${r.rank}위` }] });
}
// 조사 후보(결과-08~19)
const webN = {};
for (let k = 8; k <= 19; k++) {
  const piece = String(k).padStart(2, '0');
  const j = JSON.parse(readFileSync(path.join(ROOT, `web-desk/song/받은것/결과-${piece}.json`), 'utf8'));
  webN[piece] = j.songs.length;
  j.songs.forEach((s, i) => {
    const ar = artistOf(String(s.artist).split(/\s*,\s*(?![^()]*\))/));
    const yr = s.year;
    const src = `web-${piece}-${i + 1}`;
    let chart = s.chart ? { source: s.chart.source, year: s.chart.year ?? yr, rank: s.chart.rank ?? null } : null;
    if (piece === '14' && /ICY/i.test(s.title)) chart = { ...chart, rank: 17 }; // 지시서: ITZY ICY 순위는 17
    // 분류 = 가수 기준(G129 2번): 한국 가수(한글 이름 · 별칭)면 영어 제목이어도 KPOP
    const genre = s.lang === 'ja' ? 'JPOP' : s.lang === 'ko' || koArtist(ar) ? 'KPOP' : 'POP';
    add(src, { rawTitle: s.title, alt: s.alt ?? [], ar, chartYear: yr, rank: null, genre, lang: s.lang, yearHint: yr, chart, famous: s.famous,
      sources: (j.opened ?? []).filter((o) => String(o.title ?? '').includes(String(chart?.year ?? yr))).slice(0, 3).map((o) => ({ url: o.url, note: `${o.site} — ${o.title}` })) });
  });
}

const partOf = (c) => {
  if (c.genre !== 'KPOP') return 4;
  const y = c.firstYear;
  if (y < 2000) return 4;
  if (y < 2010) return 3;
  if (y < 2020) return 1;
  return 2;
};
const plan = [...cand.values()].map((c, i) => ({ key: `g147-${String(i + 1).padStart(4, '0')}`, part: partOf(c), ...c }));
const byPart = plan.reduce((m, p) => { m[p.part] = (m[p.part] ?? 0) + 1; return m; }, {});
const bySrc = plan.reduce((m, p) => { const k = p.src.startsWith('web') ? 'web' : p.genre === 'POP' ? 'melon-POP' : p.firstYear < 2000 ? 'melon-KPOP-1990s' : 'melon-KPOP-2000~'; m[k] = (m[k] ?? 0) + 1; return m; }, {});
const out = { round: 'G147', at: new Date().toISOString(), popN: POP_N, webN, counts: { plan: plan.length, byPart, bySrc,
  cut: Object.fromEntries(Object.entries(cut).map(([k, v]) => [k, Array.isArray(v) ? v.length : v])) }, cut, items: plan };
writeFileSync(path.join(AUD, 'g147-plan.json'), JSON.stringify(out, null, 1) + '\n');
console.log('[g147-plan]', JSON.stringify(out.counts));
