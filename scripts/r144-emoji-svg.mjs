// =============================================================================
// ★★★ R144 A 단위 검사 — DB 이모지 문항 전부(+ 해설): pictureParts 의 그림 조각마다 Twemoji SVG 가 있나 · 묶음 수 = 그림 수
//   node scripts/r144-emoji-svg.mjs  (DATABASE_URL 없으면 작업 PC 사본 5434)
//   출력: 문항 수 · 묶음 수(깃발 · ZWJ · 피부색 · 키캡 · FE0F) · SVG 없는 그림 · Emoji 판별 수 · 2019(12.0)/2020(13.0) 뒤 글자 쓰는 카드
// =============================================================================
import pg from 'pg';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { isEmojiQuestion, pictureParts } from '../shared/dist/index.js';

const require = createRequire(import.meta.url);
const data = require('emojibase-data/en/data.json');
const ver = new Map();
const strip = (s) => s.replace(/️/g, '');
for (const e of data) { ver.set(strip(e.emoji), e.version); for (const s of e.skins ?? []) ver.set(strip(s.emoji), s.version); }
const DIR = new URL('../node_modules/@twemoji/svg/', import.meta.url);
const seg = new Intl.Segmenter('und', { granularity: 'grapheme' });
const GROUP_RE = /\p{Emoji_Presentation}|️|\p{Regional_Indicator}|⃣/u;

const db = new pg.Client({ connectionString: process.env.DATABASE_URL ?? 'postgresql://quiz:quizlocal@localhost:5434/quizweb' });
await db.connect();
const { rows } = await db.query('select id, question_text, explanation, is_active from questions');
await db.end();
let qn = 0, groups = 0, pics = 0, missing = [], kinds = { 깃발: 0, ZWJ: 0, 피부색: 0, 키캡: 0, FE0F: 0 };
const c12 = new Set(), c13 = new Set(), chars = {};
let exN = 0, exPics = 0;
for (const q of rows) {
  if (q.explanation) {
    const ps = pictureParts(q.explanation).filter((p) => p.kind === 'pic');
    if (ps.length) { exN += 1; exPics += ps.length; for (const p of ps) if (!existsSync(new URL(`${p.code}.svg`, DIR))) missing.push({ id: q.id, where: '해설', g: p.text, code: p.code }); }
  }
  if (!isEmojiQuestion(q.question_text)) continue;
  qn += 1;
  const want = [...seg.segment(q.question_text)].map((s) => s.segment).filter((g) => GROUP_RE.test(g));
  const ps = pictureParts(q.question_text).filter((p) => p.kind === 'pic');
  groups += want.length; pics += ps.length;
  for (const g of want) {
    if (/\p{Regional_Indicator}/u.test(g)) kinds.깃발 += 1;
    if (g.includes('‍')) kinds.ZWJ += 1;
    if (/[\u{1F3FB}-\u{1F3FF}]/u.test(g)) kinds.피부색 += 1;
    if (g.includes('⃣')) kinds.키캡 += 1;
    if (g.includes('️')) kinds.FE0F += 1;
  }
  for (const p of ps) {
    if (!existsSync(new URL(`${p.code}.svg`, DIR))) missing.push({ id: q.id, where: '지문', g: p.text, code: p.code });
    const v = ver.get(strip(p.text));
    if (v >= 12) { c12.add(q.id); chars[p.text] = (chars[p.text] ?? new Set()).add(q.id); }
    if (v >= 13) c13.add(q.id);
  }
}
console.log(`이모지 문항 ${qn} · 묶음 ${groups} · 그림 조각 ${pics} (같아야 함: ${groups === pics ? '○' : '✗'}) · ${JSON.stringify(kinds)}`);
console.log(`해설에 그림 이모지 ${exN}문항 · 그림 ${exPics}`);
console.log(`SVG 없는 그림 ${missing.length}${missing.length ? ' ' + JSON.stringify(missing.slice(0, 20)) : ''}`);
console.log(`2019년(Emoji 12.0) 뒤 글자 쓰는 카드 ${c12.size} · 2020년(13.0) 뒤 ${c13.size}`);
console.log(Object.entries(chars).map(([g, s]) => [g, s.size]).sort((a, b) => b[1] - a[1]).map(([g, n]) => `${g}${n}`).join(' '));
process.exit(missing.length || groups !== pics ? 1 : 0);
