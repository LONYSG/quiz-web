#!/usr/bin/env node
// =============================================================================
// G140 — 인정 답 "셜록 홈즈" 옮기기: 이모지 드라마 카드(정답 셜록 · 🕵️‍♂️🎻🔍🏙️)에서 빼고 셜록 홈스 카드(주홍색 연구)에 넣는다
//   찬종 12-12 "셜록 홈스, 셜록 홈즈 둘다 복수정답 처리해" · 카드 글 · 등급은 건드리지 않는다
//   카드는 id 가 아니라 글로 찾는다(dev 는 id 가 다르다) · 멱등 · --undo · 꼬리표 '#g140-'(question_answers.note)
//   실  node scripts/g125-db.mjs 5435 quizweb -- node scripts/g140-apply.mjs [--apply|--undo]
//   dev node scripts/g125-db.mjs 5434 quizweb_dev -- node scripts/g140-apply.mjs [--apply|--undo]
//   (quizweb 인데 포트가 5435 가 아니면 멈춘다 · 기본 = 확인만)
// =============================================================================
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { normalizeAnswer } from '../shared/dist/index.js';
import { ROOT, guardNoOpenGames } from './g023-common.mjs';
import { checkHint } from './hint-check.mjs';
import { checkAnswerSet } from '../pipeline/lib/answer-rules.mjs';

try { process.loadEnvFile?.(path.join(ROOT, '.env')); } catch { /* 기본값 */ }
const a = process.argv.slice(2);
const mode = a.includes('--undo') ? 'undo' : a.includes('--apply') ? 'apply' : 'dry';
const url = new URL(process.env.DATABASE_URL);
const db = url.pathname.slice(1);
if (db === 'quizweb' && url.port !== '5435') throw new Error('실 DB(quizweb)는 굴 5435 로만 — 작업 PC 의 quizweb 는 옛 사본');
const TAG = 'G140';
const NOTE = `#g140- ${TAG} 인정어 — 셜록 홈즈(이모지 드라마 카드에서 옮김 · 찬종 12-12)`;
const MOVE = '셜록 홈즈';
const key = (s) => normalizeAnswer(s).replace(/[^\p{L}\p{N}]/gu, '');
const UNDO = path.join(ROOT, 'data/pipeline/audit', `g140-undo-${db}.json`);

const c = new pg.Client({ connectionString: url.toString() });
await c.connect();
const active = async () => (await c.query('select count(*)::int n, max(id)::int m from questions where is_active')).rows[0];
const s0 = await active();
console.log(`[${TAG}] DB ${db} · ${mode} · 활성 ${s0.n} · 활성 맨 큰 id #${s0.m} · 전체 맨 큰 id #${(await c.query('select max(id)::int m from questions')).rows[0].m}`);

const answersOf = async (id) => (await c.query('select id::int, answer_text, answer_norm, is_primary, note from question_answers where question_id=$1 order by is_primary desc, id', [id])).rows;

// ── 되돌리기 ──
if (mode === 'undo') {
  if (!existsSync(UNDO)) { console.log(`[${TAG} undo] 되돌리기 파일 없음 — 할 것 없음`); await c.end(); process.exit(0); }
  const u = JSON.parse(readFileSync(UNDO, 'utf8'));
  await guardNoOpenGames(c, `${TAG} undo`);
  await c.query('begin');
  const del = (await c.query(`delete from question_answers where question_id=$1 and note like '#g140-%'`, [u.holmes.id])).rowCount;
  let back = 0;
  for (const r of u.removed) {
    const has = (await c.query('select 1 from question_answers where question_id=$1 and answer_norm=$2', [r.question_id, r.answer_norm])).rowCount;
    if (has) continue;
    const cols = Object.keys(r).filter((k) => k !== 'id');
    back += (await c.query(`insert into question_answers (${cols.join(',')}) values (${cols.map((_, i) => `$${i + 1}`).join(',')})`, cols.map((k) => r[k]))).rowCount;
  }
  await c.query('commit');
  console.log(`[${TAG} undo] 홈스 카드에서 지움 ${del} · 이모지 카드에 되살림 ${back}`);
  await c.end(); process.exit(0);
}

// ── 카드 찾기(글로) ──
const A = (await c.query(`select id::int, question_text, display_answer, hint_answer, general_hint, explanation from questions
  where is_active and display_answer='셜록 홈스' and question_text like '%주홍색 연구%'`)).rows;
const B = (await c.query(`select id::int, question_text, display_answer from questions
  where is_active and display_answer='셜록' and question_text like '🕵️‍♂️🎻🔍🏙️%'`)).rows;
if (A.length !== 1 || B.length !== 1) { console.error(`[${TAG}] ★ 카드가 하나가 아님 — ㉮ ${A.length} · ㉯ ${B.length} — 멈춤`); await c.end(); process.exit(2); }
const [ga, gb] = [A[0], B[0]];
const aBefore = await answersOf(ga.id), bBefore = await answersOf(gb.id);
const fmt = (rows) => rows.filter((r) => !r.is_primary).map((r) => r.answer_text).join(' · ') || '(없음)';
console.log(`  ㉮ #${ga.id} ${ga.display_answer} — 인정 답 ${fmt(aBefore)}`);
console.log(`  ㉯ #${gb.id} ${gb.display_answer} — 인정 답 ${fmt(bBefore)}`);
const sameName = (await c.query(`select id::int, left(question_text,40) q from questions where is_active and display_answer='셜록' order by id`)).rows;
console.log(`  같은 정답 '셜록' 활성 카드 ${sameName.length}: ${sameName.map((r) => `#${r.id}`).join(' · ')}`);

const bRows = bBefore.filter((r) => key(r.answer_text) === key(MOVE) && !r.is_primary);
const aHas = aBefore.some((r) => key(r.answer_text) === key(MOVE));
if (!bRows.length && aHas) { console.log(`[${TAG}] 할 것 없음(이미 옮김)`); await c.end(); process.exit(0); }

// ── 게이트(㉯ 줄을 뺀 셈으로) ──
const fail = [];
const others = (await c.query(`select q.id::int, q.display_answer, x.answer_text from questions q
  left join question_answers x on x.question_id=q.id where q.is_active and q.id <> $1`, [ga.id])).rows;
const seen = new Set();
for (const r of others) {
  for (const s of [r.display_answer, r.answer_text]) {
    if (!s || key(s) !== key(MOVE)) continue;
    if (r.id === gb.id && s === r.answer_text && bRows.some((b) => b.answer_text === s)) continue; // 지울 줄
    const t = `#${r.id} ${r.display_answer} ← "${s}"`;
    if (!seen.has(t)) { seen.add(t); fail.push(`다른 활성 카드에 있음 ${t}`); }
  }
}
const aVars = aBefore.filter((r) => !r.is_primary).map((r) => r.answer_text);
const newVars = aHas ? aVars : [...aVars, MOVE];
const g = checkAnswerSet(ga.question_text, ga.display_answer, newVars, normalizeAnswer, {});
for (const b of g.blocked) if (key(b.answer) === key(MOVE)) fail.push(`질문에 낱말로 드러남 "${b.answer}"`);
for (const d of g.dropped) if (key(d.answer) === key(MOVE)) fail.push(`정답 규칙에서 빠짐 ${d.kind} — ${d.why}`);
const hc = checkHint({ hint: ga.general_hint ?? '', answer: ga.display_answer, variants: newVars, question: ga.question_text, explanation: ga.explanation ?? '' });
if (hc.block.length) fail.push(`힌트 막힘 ${JSON.stringify(hc.block)}`);
const init = (s) => [...s].map((ch) => { const cd = ch.charCodeAt(0) - 0xac00; return cd >= 0 && cd < 11172 ? 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'[Math.floor(cd / 588)] : ch; }).join('');
console.log(`  게이트: 다른 활성 카드 · 질문 · 힌트 ${fail.length ? '걸림' : '통과'} · hint_answer "${ga.hint_answer}"(초성 ${init(ga.hint_answer ?? '')}) · 힌트 경고 ${hc.warn.length}`);
for (const f of fail) console.log(`  ✗ ${f}`);
if (fail.length) { console.error(`[${TAG}] ★ 게이트 걸림 — 쓰지 않음`); await c.end(); process.exit(4); }
if (mode !== 'apply') { console.log(`[${TAG}] 확인만 — ㉯ 에서 ${bRows.length}줄 지우고 ㉮ 에 ${aHas ? 0 : 1}줄 넣을 것 · 쓰려면 --apply`); await c.end(); process.exit(0); }

// ── 쓰기(한 트랜잭션) ──
const at = await guardNoOpenGames(c, TAG);
const full = bRows.length ? (await c.query('select * from question_answers where id = any($1::bigint[])', [bRows.map((r) => r.id)])).rows : [];
const u = existsSync(UNDO) ? JSON.parse(readFileSync(UNDO, 'utf8')) : { round: TAG, db, note: 'g140-apply.mjs --undo', holmes: { id: ga.id }, drama: { id: gb.id }, removed: [] };
await c.query('begin');
try {
  let del = 0, add = 0;
  if (full.length) del = (await c.query('delete from question_answers where id = any($1::bigint[])', [full.map((r) => r.id)])).rowCount;
  if (!aHas) add = (await c.query(`insert into question_answers (question_id, answer_text, answer_norm, is_primary, note) values ($1,$2,$3,false,$4)`, [ga.id, MOVE, normalizeAnswer(MOVE), NOTE])).rowCount;
  await c.query('commit');
  u.removed.push(...full); u.writtenAt = at;
  writeFileSync(UNDO, JSON.stringify(u, null, 1) + '\n');
  console.log(`[${TAG}] 썼다 — ㉯ #${gb.id} 지움 ${del} · ㉮ #${ga.id} 넣음 ${add} · ${at}`);
} catch (err) { await c.query('rollback'); console.error(`★ 되돌렸다 — ${err.message}`); await c.end(); process.exit(1); }
console.log(`  ㉮ 뒤 인정 답 ${fmt(await answersOf(ga.id))}`);
console.log(`  ㉯ 뒤 인정 답 ${fmt(await answersOf(gb.id))}`);
const s1 = await active();
console.log(`[${TAG}] 활성 ${s0.n} → ${s1.n}`);
await c.end();
