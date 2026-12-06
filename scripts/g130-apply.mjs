#!/usr/bin/env node
// =============================================================================
// G130 — 찬종이 고른 오답 인정 답 넷(G129 판단 거리 · 12-06 · 카드 글은 안 고침 · 인정 답만)
//   실  node scripts/g125-db.mjs 5435 quizweb -- node scripts/g130-apply.mjs [--apply|--undo]
//   dev node scripts/g125-db.mjs 5434 quizweb_dev -- node scripts/g130-apply.mjs [--apply|--undo]
//   (quizweb 인데 포트가 5435 가 아니면 멈춘다 — 작업 PC 의 quizweb 는 11-30 에 멈춘 옛 사본)
//   입력 = 아래 CARDS 넷(ai-out/G129.txt 판단 거리 9 중 찬종이 고른 것 · 문항은 id · 대표 정답 answer 로 맞춰 봄)
//          안 고른 다섯(상대성이론 · 인플레이션 · 버라이어티 · 아티스틱 · 타이레놀)은 넣지 않는다
//   게이트: 대표 정답이 파일과 다르면 그 장 통째로 안 함 · 이미 같은 열쇠 → 이미 · 다른 활성 문항의 정답 · 인정 답과 같은 열쇠 → 안 넣고 보고
//           · checkAnswerSet(질문에 낱말로 드러남 · 영문 원어 · 한자 등은 늘 빼는 꼴) · 힌트에 그 글(조각) → 안 넣고 보고
//   note '#g130 오답 인정' · 멱등 · --undo = note 가 '#g130 오답 인정' 인 행 지움 · 결과 audit/g130-apply-<db>.json
// =============================================================================
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { normalizeAnswer } from '../shared/dist/index.js';
import { ROOT, guardNoOpenGames } from './g023-common.mjs';
import { checkAnswerSet } from '../pipeline/lib/answer-rules.mjs';
import { checkHint } from './hint-check.mjs';

try { process.loadEnvFile?.(path.join(ROOT, '.env')); } catch { /* 기본값 */ }
const a = process.argv.slice(2);
const mode = a.includes('--undo') ? 'undo' : a.includes('--apply') ? 'apply' : 'dry';
const url = new URL(process.env.DATABASE_URL);
const db = url.pathname.slice(1);
const REAL = db === 'quizweb';
if (REAL && url.port !== '5435') throw new Error('실 DB(quizweb)는 굴 5435 로만 — 작업 PC 의 quizweb 는 옛 사본');
const TAG = 'G130';
const NOTE = '#g130 오답 인정';
const AUD = (f) => path.join(ROOT, 'data/pipeline/audit', f);
const key = (s) => normalizeAnswer(s).replace(/[^\p{L}\p{N}]/gu, '');
const isNum = (s) => /^[\d\s.,-]+$/.test(s);

const c = new pg.Client({ connectionString: url.toString() });
await c.connect();
console.log(`[${TAG}] DB ${db} · ${mode}`);

if (mode === 'undo') {
  await guardNoOpenGames(c, `${TAG} undo`);
  const n = (await c.query('delete from question_answers where note=$1', [NOTE])).rowCount;
  console.log(`[${TAG} undo] 인정 답 지움 ${n}`);
  await c.end(); process.exit(0);
}

const cards = [
  { id: 1207, answer: '엘비스 프레슬리', add: [{ v: '엘비스' }] },
  { id: 1954, answer: '크리스마스 휴전', add: [{ v: '크리스마스의 휴전' }] },
  { id: 6755, answer: '크리스마스트리', add: [{ v: '트리' }] },
  { id: 1425, answer: '사그라다 파밀리아', add: [{ v: '사그라다' }] },
];

const Q = (await c.query('select id::int, is_active, display_answer, question_text, general_hint hint, explanation from questions')).rows;
const QA = (await c.query('select question_id::int qid, answer_text, note from question_answers')).rows;
const qById = new Map(Q.map((q) => [q.id, q]));
const OWN = new Map(); // 열쇠 → Set(활성 id)
const own = (s, id) => { const k = key(s); if (!k) return; if (!OWN.has(k)) OWN.set(k, new Set()); OWN.get(k).add(id); };
for (const q of Q) if (q.is_active) own(q.display_answer, q.id);
for (const r of QA) if (qById.get(r.qid)?.is_active) own(r.answer_text, r.qid);
const have = new Map();
for (const r of QA) { if (!have.has(r.qid)) have.set(r.qid, []); have.get(r.qid).push(r.answer_text); }
const who = (ids) => [...ids].map((id) => `#${id} ${qById.get(id).display_answer}`).join(' · ');

const out = { round: TAG, db, at: new Date().toISOString(), mode, write: [], already: [], cut: [], skipCard: [] };
for (let cd of cards) {
  let q = qById.get(cd.id);
  // id 는 실 DB 값 — dev 는 뒤에 실은 카드의 id 가 다르다 → 같은 대표 정답의 활성 문항이 하나뿐이면 그것
  if (!q || q.display_answer !== cd.answer || !q.is_active) {
    const same = Q.filter((x) => x.is_active && x.display_answer === cd.answer);
    if (same.length === 1) { q = same[0]; out.idMap = [...(out.idMap ?? []), { id: cd.id, here: q.id }]; }
  }
  if (!q) { out.skipCard.push({ id: cd.id, why: 'DB 에 없음' }); continue; }
  if (!q.is_active) { out.skipCard.push({ id: cd.id, why: '꺼짐' }); continue; }
  if (q.display_answer !== cd.answer) { out.skipCard.push({ id: cd.id, why: `대표 정답 다름: DB "${q.display_answer}" · 파일 "${cd.answer}"` }); continue; }
  cd = { ...cd, id: q.id };
  const cur = have.get(cd.id) ?? [];
  const curK = new Set([key(q.display_answer), ...cur.map(key)]);
  const cand = [];
  for (const { v } of cd.add) {
    if (!v || !v.trim()) continue;
    if (curK.has(key(v))) { out.already.push({ id: cd.id, v }); continue; }
    const hit = [...(OWN.get(key(v)) ?? [])].filter((x) => x !== cd.id);
    if (hit.length && !isNum(v)) { out.cut.push({ id: cd.id, v, why: `다른 활성 문항과 겹침 ${who(hit)}` }); continue; }
    if (cand.some((x) => key(x) === key(v))) continue;
    cand.push(v);
  }
  if (!cand.length) continue;
  // 정답 게이트(질문에 드러남 · 늘 빼는 꼴) — 지금 인정 답 + 후보 전부로 돌리고 후보만 본다
  const g = checkAnswerSet(q.question_text, q.display_answer, [...cur.filter((x) => key(x) !== key(q.display_answer)), ...cand], normalizeAnswer);
  const drop = new Map();
  for (const b of g.blocked) if (cand.includes(b.answer)) drop.set(b.answer, '질문에 낱말로 드러남');
  for (const d of g.dropped) if (cand.includes(d.answer)) drop.set(d.answer, `${d.kind} — ${d.why}`);
  // 힌트 — 후보 하나씩
  for (const v of cand) {
    if (drop.has(v) || !q.hint) continue;
    const arg = { hint: q.hint, answer: q.display_answer, question: q.question_text, explanation: q.explanation ?? '' };
    const base = new Set(checkHint({ ...arg, variants: [] }).block.map((x) => JSON.stringify(x)));
    const b = checkHint({ ...arg, variants: [v] }).block.filter((x) => !base.has(JSON.stringify(x)));
    if (b.length) drop.set(v, `힌트 막힘 — "${b.map((x) => x.frag).join('·')}"`);
  }
  for (const v of cand) {
    if (drop.has(v)) { out.cut.push({ id: cd.id, v, why: drop.get(v) }); continue; }
    out.write.push({ id: cd.id, answer: q.display_answer, v });
    own(v, cd.id);
  }
}
console.log(`[${TAG}] 장 ${cards.length} · 쓸 것 ${out.write.length} · 이미 ${out.already.length} · 안 넣음 ${out.cut.length} · 장 건너뜀 ${out.skipCard.length}`);
for (const x of out.cut) console.log(`  안 넣음 #${x.id} ${x.v} — ${x.why}`);
for (const x of out.skipCard) console.log(`  장 건너뜀 #${x.id} — ${x.why}`);
if (mode === 'apply' && out.write.length) {
  await guardNoOpenGames(c, `${TAG} apply`);
  await c.query('begin');
  let n = 0;
  for (const w of out.write) n += (await c.query(`insert into question_answers (question_id, answer_text, answer_norm, is_primary, note) values ($1,$2,$3,false,$4) on conflict do nothing`, [w.id, w.v, normalizeAnswer(w.v), NOTE])).rowCount;
  await c.query('commit');
  console.log(`[${TAG}] 썼다 ${n}`);
  out.written = n;
} else if (mode === 'apply') console.log(`[${TAG}] 실을 것 없음`);
writeFileSync(AUD(`g130-apply-${db}.json`), JSON.stringify(out, null, 1));
await c.end();
