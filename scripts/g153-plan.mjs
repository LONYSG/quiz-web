#!/usr/bin/env node
// =============================================================================
// G153 ② — 제이팝 후보(web-desk/song/받은것/결과-20.json · 22곡) · 팝 후보(결과-21.json — 비어 있으면 건너뜀) → data/pipeline/audit/g153-plan.json
//   g147-plan 꼴(key · src · title · titleAlt · artist · artistAlt · lead · artistEn · genre · firstYear · yearHint · chart · sources · famous)
//   + g153 칸: set('jp' · 'pop') · titleKo · genreJ(J-pop · 애니 OST — 기존 제이팝 곡의 갈래 꼴) · weakKo(결과의 famous 에 "한국 쪽 근거가 약함")
//   뺌: 이미 있는 곡(items.json 전부 · 정규화 제목 + 가수) · web-desk/song/삭제필요.md
//   artistEn = 검색 · 대응용 라틴 이름(결과의 "원어 표기" 가 한자 · 가나면 iTunes 가 쓰는 라틴 표기) — 실을 때 artistVariants 는 결과의 원어 표기 + iTunes artistName 에서만
// 사용: node scripts/g153-plan.mjs
// =============================================================================
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const AUD = path.join(ROOT, 'data/pipeline/audit');
const NA = (s) => String(s ?? '').normalize('NFKD').replace(/\p{M}/gu, '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const items = JSON.parse(readFileSync(path.join(ROOT, 'data/minigame/song/items.json'), 'utf8')).items;
const del = readFileSync(path.join(ROOT, 'web-desk/song/삭제필요.md'), 'utf8');
const have = new Set(items.map((i) => `${NA(i.title)}|${NA(i.artist)}`));
const haveT = new Map(); for (const i of items) for (const t of [i.title, ...i.titleVariants]) haveT.set(NA(t), i);

// 제목 → [titleKo, 갈래, 라틴 가수 이름(검색 · 대응)] — titleKo 는 결과의 alt 가운데 한국에서 부르는 꼴(없으면 한글 음차)
const HAND = {
  '新時代': ['신시대', '애니 OST', 'Ado'],
  '怪物': ['괴물', '애니 OST', 'YOASOBI'],
  '群青': ['군청', 'J-pop', 'YOASOBI'],
  '死ぬのがいいわ': ['시누노가 이이와', 'J-pop', 'Fujii Kaze'],
  'きらり': ['키라리', 'J-pop', 'Fujii Kaze'],
  '打上花火': ['우치아게 하나비', '애니 OST', 'DAOKO'],
  '白日': ['하쿠지츠', 'J-pop', 'King Gnu'],
  '東京フラッシュ': ['도쿄 플래시', 'J-pop', 'Vaundy'],
  '紅蓮の弓矢': ['구렌노 유미야', '애니 OST', 'Linked Horizon'],
  '第ゼロ感': ['제로감', '애니 OST', '10-FEET'],
  'LOVE ROCKETS': ['러브 로켓츠', '애니 OST', 'The Birthday'],
  '絶対に誰も': ['젯타이니 다레모', '애니 OST', 'ZYYG'],
  '愛にできることはまだあるかい': ['사랑이 할 수 있는 건 아직 있을까', '애니 OST', 'RADWIMPS'],
  '青春コンプレックス': ['청춘 콤플렉스', '애니 OST', 'Kessoku Band'],
  'Again': ['어게인', '애니 OST', 'YUI'],
  'Crossing Field': ['크로싱 필드', '애니 OST', 'LiSA'],
  '雪の華': ['유키노 하나', 'J-pop', 'Mika Nakashima'],
  'Butter-Fly': ['버터플라이', '애니 OST', 'Koji Wada'],
  '花': ['하나', 'J-pop', 'ORANGE RANGE'],
  'いつも何度でも': ['언제나 몇 번이라도', '애니 OST', 'Yumi Kimura'],
  '好きだから。': ['스키다카라', 'J-pop', 'Yuika'],
  'STAY TUNE': ['스테이 튠', 'J-pop', 'Suchmos'],
};

// 팝 갈래(기존 팝 곡의 5갈래 — 팝 · 댄스 · R&B · 힙합 · 록) · titleKo = 결과 alt 의 한글 음차
const POPG = { 'Bohemian Rhapsody': '록', "Don't Stop Me Now": '록', 'We Will Rock You': '록', 'We Are the Champions': '록', 'Sunflower': '힙합', 'Calm Down': '댄스', 'Shut Up and Dance': '록',
  "Can't Stop the Feeling!": '댄스', 'Viva la Vida': '록', 'Yellow': '록', 'Fix You': '록', 'Pompeii': '록', 'Radioactive': '록', 'Wake Me Up': '댄스', 'Titanium': '댄스', 'Faded': '댄스', 'Lean On': '댄스',
  'Mr. Brightside': '록', 'Numb': '록', 'In the End': '록', 'Single Ladies (Put a Ring on It)': 'R&B', 'Halo': 'R&B', "Don't Let Me Down": '댄스', "That's What I Like": 'R&B' };
// 가수 칸이 설명글인 곡(… 출연진) — 검색 이름만 · 실을 때 가수 = iTunes artistName
const POPA = { 'Another Day of Sun': 'La La Land Cast', "We Don't Talk About Bruno": 'Encanto Cast' };
const plan = { round: 'G153', at: new Date().toISOString(), items: [], skipped: [] };
let n = 0;
const files = [['20', 'jp'], ['21', 'pop']];
for (const [piece, set] of files) {
  const f = path.join(ROOT, `web-desk/song/받은것/결과-${piece}.json`);
  const raw = existsSync(f) ? readFileSync(f, 'utf8').trim() : '';
  if (!raw) { plan.skipped.push({ piece, why: '파일 비어 있음' }); continue; }
  const j = JSON.parse(raw);
  j.songs.forEach((s, k) => {
    const src = `web-${piece}-${k + 1}`;
    const orig = (String(s.famous ?? '').match(/원어 표기 ([^·]+)/) ?? [])[1]?.trim();
    const h = HAND[s.title] ?? [];
    const first = String(s.artist).split(/\s*(?:,|&| 외 )\s*/)[0].trim();
    const latin = h[2] ?? POPA[s.title] ?? (orig && /[A-Za-z]/.test(orig) ? orig : set === 'pop' && !/[가-힣]/.test(first) ? first : null);
    const base = { src, title: s.title, artist: s.artist };
    if (have.has(`${NA(s.title)}|${NA(s.artist)}`)) { plan.skipped.push({ ...base, why: '이미 있음(제목 + 가수)' }); return; }
    const same = haveT.get(NA(s.title)); if (same && NA(same.artist) === NA(s.artist)) { plan.skipped.push({ ...base, why: `이미 있음 ${same.id}` }); return; }
    if (del.includes(s.title)) { plan.skipped.push({ ...base, why: '삭제필요.md' }); return; }
    if (set === 'jp' && !h[0]) throw new Error(`titleKo 손 칸 없음 ${s.title}`);
    // ★ 찬종 12-16 2번 "1980년대 이전은 새로 넣지 않는다" — 1980년 앞 곡은 싣지 않고 보고(설계 · 찬종이 정함)
    if (Number(s.year) < 1980) { plan.skipped.push({ ...base, year: s.year, why: '1980년 앞 곡(찬종 12-16 2번) — 보류' }); return; }
    const genre = set === 'jp' ? 'JPOP' : /[가-힣]/.test(s.artist) && s.lang === 'ko' ? 'KPOP' : 'POP';
    plan.items.push({
      key: `g153-${String(++n).padStart(4, '0')}`, set, src, title: s.title, rawTitle: s.title, titleAlt: s.alt ?? [],
      artist: s.artist, artistAlt: [orig].filter(Boolean), lead: latin ?? s.artist, leadAlt: [s.artist, orig].filter(Boolean), artistEn: latin, artistKo: s.artist,
      genre, firstYear: s.year, yearHint: s.year, lang: s.lang ?? null, melonId: null,
      chart: s.chart ? { source: s.chart.source, year: s.chart.year ?? s.year, rank: s.chart.rank ?? null } : null,
      sources: (j.opened ?? []).filter((o) => String(s.famous ?? '').includes(o.site) || String(s.chart?.source ?? '').includes(o.site.replace(/ \(.*\)$/, ''))).slice(0, 3).map((o) => ({ url: o.url, note: `${o.site} — ${o.title}` })),
      famous: s.famous ?? null, weakKo: /근거[는가]? ?(약|못 찾)/.test(String(s.famous ?? '')),
      titleKo: h[0] ?? (s.alt ?? []).find((t) => /[가-힣]/.test(t)) ?? null, genreJ: h[1] ?? (set === 'pop' ? POPG[s.title] ?? '팝' : null),
      artistFromItunes: /[가-힣]/.test(s.artist) && set === 'pop',
    });
  });
}
writeFileSync(path.join(AUD, 'g153-plan.json'), JSON.stringify(plan, null, 1) + '\n');
console.log(`[g153-plan] 실을 후보 ${plan.items.length}(${Object.entries(plan.items.reduce((m, x) => { m[x.set] = (m[x.set] ?? 0) + 1; return m; }, {})).map(([k, v]) => `${k} ${v}`).join(' · ')}) · 뺌 ${plan.skipped.length} ${JSON.stringify(plan.skipped)}`);
console.log('한국 근거 약함:', plan.items.filter((x) => x.weakKo).map((x) => x.title).join(' · '));
