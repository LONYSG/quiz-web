// ① 대상 고정 — tmp/recheck/base-raw.json(실 DB 읽기) → base.json · 보호 문장 표시 · 수 맞대기
//   뜨기: node scripts/g125-db.mjs 5435 quizweb -- node tmp/v167/q.mjs data/pipeline/audit/recheck/base.sql tmp/recheck/base-raw.json
//   바뀐 장 가려내기: 다시 뜬 뒤 node base.mjs --diff (번호마다 해시 견줌 · base.json 은 안 건드림)
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, REV, J, WL, hashOf, canon } from './lib.mjs';
import { DIR, tagged } from './lib.mjs'; // RECHECK_BASE=1224 → tmp/recheck/base-raw-1224.json → base-1224.json(뒤에 시험지 장 r4/sheet-1224.json 을 붙임)
const raw = J(path.join(ROOT, 'tmp/recheck', tagged('base-raw.json')));
const text = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const sents = (s) => String(s ?? '').split(/(?<=[.?!])\s+|\n+/).map((x) => x.replace(/^[\s>*\-`#]+|[`*]+$/g, '').replace(/^(질문|힌트|해설)[^:]{0,12}:\s*/, '')).map((x) => ({ t: x, k: canon(x) })).filter((x) => x.k.length >= 14);
// 확실 = 찬종이 직접 쓰거나 다듬었다고 문서가 밝힌 글 · 후보 = 찬종이 읽고 OK 한 확정본(직접 고친 문장이 섞여 있으나 어느 문장인지 기록이 없음)
const card = text('web-desk/tone/지시서-카드.md').split('\n').filter((l) => /기획자가 직접 쓴/.test(l)).flatMap((l) => [...l.matchAll(/`([^`]{20,})`/g)].map((m) => m[1])).join('\n');
const SRC = [['sure', '본보기-해설.md(찬종이 직접 다듬은 해설)', text('web-desk/vscript/본보기-해설.md')], ['sure', '지시서-카드.md(기획자가 직접 쓴 문장)', card], ['maybe', '확정본-해설.md(찬종 OK)', text('web-desk/vscript/확정본-해설.md')], ['maybe', '찬종-대본.md(대본 검수 문서)', text('찬종-대본.md')]];
const idx = new Map();
for (const [lv, name, t] of SRC) for (const s of sents(t)) if (!idx.has(s.k)) idx.set(s.k, { lv, name });
const o1225 = (c) => process.env.RECHECK_BASE === '1225' && c.id === 51 && c.path === '스포츠';
const rows = raw.rows.map((r) => {
  const { primaryRow, updated, src, srcId, ...c } = r;
  if (o1225(c)) c.path = '스포츠·게임 > 축구 > 규칙'; // #51 은 분류가 한 단계뿐이라 묶음에 안 뽑힌다 — 실 DB 의 분류는 g191-raw/fix.json 이 고친다
  const o = { ...c, src, srcId, updated, hash: '' }; o.hash = hashOf(o);
  const pr = [];
  for (const f of ['q', 'hint', 'exp']) for (const s of sents(o[f])) { const h = idx.get(s.k); if (h) pr.push({ field: f, text: s.t, level: f !== 'exp' && /본보기/.test(h.name) ? 'maybe' : h.lv, from: h.name }); } // 본보기의 질문 · 힌트는 카드에서 옮긴 글이라 후보로만
  if (pr.length) o.protected = pr;
  return o;
});
if (process.argv.includes('--diff')) {
  const old = new Map(J('base.json').cards.map((c) => [c.id, c])), now = new Map(rows.map((c) => [c.id, c]));
  const meta = (c) => JSON.stringify([c.path, c.grade, c.worth]);
  const out = { added: [...now.keys()].filter((i) => !old.has(i)), gone: [...old.keys()].filter((i) => !now.has(i)), text: [...now.values()].filter((c) => old.has(c.id) && old.get(c.id).hash !== c.hash).map((c) => c.id), meta: [...now.values()].filter((c) => old.has(c.id) && meta(old.get(c.id)) !== meta(c)).map((c) => c.id) };
  console.log(JSON.stringify(out)); process.exit(0);
}
const count = (f) => rows.reduce((m, r) => ((m[f(r)] = (m[f(r)] ?? 0) + 1), m), {});
const sum = (m) => Object.values(m).reduce((a, b) => a + b, 0);
const byGrade = count((r) => r.grade), byCat = count((r) => r.path.split(' > ')[0]);
const check = { rows: rows.length, uniqueIds: new Set(rows.map((r) => r.id)).size, dbCount: raw.active, gradeSum: sum(byGrade), catSum: sum(byCat) };
check.same = new Set(Object.values(check)).size === 1;
const sheetF = path.join(DIR, 'r4', tagged('sheet.json')), sheet = process.env.RECHECK_BASE && fs.existsSync(sheetF) ? J(sheetF).cards : [], sid = new Set(sheet.map((c) => c.id)), all = [...rows.filter((r) => !sid.has(r.id)), ...sheet].sort((a, b) => a.id - b.id); // 시험지 장 = 옛 글 그대로(정답 꼴 금) · 싣지 않는다
WL(tagged('base.json'), { ...(sheet.length ? { sheet: [...sid] } : {}), done: true, rev: REV, db: 'quizweb', at: raw.at, maxId: raw.maxId, check, byGrade, byCat }, 'cards', all);
const pr = rows.filter((r) => r.protected), lv = (l) => pr.filter((r) => r.protected.some((p) => p.level === l)).length;
console.log(check, byGrade, byCat, '보호 확실', lv('sure'), '후보만', pr.length - lv('sure'), '영상', rows.filter((r) => r.video).length, '방', rows.filter((r) => r.room).length, '혼자', rows.filter((r) => r.solo).length);
for (const r of pr.filter((r) => r.protected.some((p) => p.level === 'sure'))) console.log(r.id, r.a, r.protected.map((p) => p.field + ':' + p.text.slice(0, 40)).join(' | '));
