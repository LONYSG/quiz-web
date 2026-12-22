#!/usr/bin/env node
// G180 ② 침대차(실 #13933 · 꼬리표 '#g179-n19205') 질문 한 낱말: 칸 → 객차 · 등급은 새 질문으로 다시 봐도 2(그대로)
//   실: node scripts/g125-db.mjs 5435 quizweb -- node scripts/g180-fix.mjs [--apply|--undo] · dev: 5434 quizweb_dev
//   열린 판이 0 일 때만 쓴다 · 되돌리기 파일 audit/g180-fix-<db>.json
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import pg from 'pg';
import { normalizeAnswer } from '../shared/dist/index.js';
import { guardNoOpenGames } from './g023-common.mjs';
import { checkAnswerSet } from '../pipeline/lib/answer-rules.mjs';
import { blankCheck, lengthCheck } from '../pipeline/lib/question-checks.mjs';
import { checkHint } from './hint-check.mjs';
import { formHit } from './form-scan.mjs';
import { ledgerPut, ledgerRead } from './grade-ledger.mjs';
const mode = process.argv.includes('--undo') ? 'undo' : process.argv.includes('--apply') ? 'apply' : 'dry';
const url = new URL(process.env.DATABASE_URL), db = url.pathname.slice(1), REAL = db === 'quizweb';
if (REAL ? url.port !== '5435' : db !== 'quizweb_dev') throw new Error('DB 길이 다름');
const OUT = `data/pipeline/audit/g180-fix-${db}.json`;
const FROM = '꾸민 칸을 무엇이라', TO = '꾸민 객차를 무엇이라';
const WHY = '2 — 누워 자는 기차 객차는 침대차로 쉽게 떠올리나 침대칸과 표기를 한 번 골라야 함 — G180(질문 칸 → 객차)';
const c = new pg.Client({ connectionString: url.toString() }); await c.connect();
const rows = (await c.query(`select id::int, question_text q, display_answer a, general_hint h, explanation e, difficulty_score g, difficulty_why w, worth, is_active from questions where source_ref like '%#g179-n19205'`)).rows;
if (rows.length !== 1 || rows[0].a !== '침대차' || !rows[0].is_active || (REAL && rows[0].id !== 13933)) throw new Error('카드 짝이 다름');
const r = rows[0];
const write = async (q0, w0, q1, w1) => {
  await guardNoOpenGames(c, 'G180');
  await c.query('begin');
  const n = (await c.query('update questions set question_text=$2, difficulty_why=$3, updated_at=now() where id=$1 and question_text=$4 and difficulty_why is not distinct from $5', [r.id, q1, w1, q0, w0])).rowCount;
  if (n !== 1) { await c.query('rollback'); throw new Error(`${n}줄 — 걷음`); }
  await c.query('commit');
};
if (mode === 'undo') {
  const u = JSON.parse(readFileSync(OUT, 'utf8'));
  await write(u.after.question_text, u.after.difficulty_why, u.before.question_text, u.before.difficulty_why);
  if (REAL) ledgerPut([{ id: r.id, question: u.before.question_text, grade: u.ledger.grade, worth: u.ledger.worth, at: u.ledger.at }]);
  console.log('되돌림', r.id); await c.end(); process.exit(0);
}
if (r.q.includes(TO)) { console.log(`#${r.id} 이미 고침`); await c.end(); process.exit(0); }
if (r.q.split(FROM).length !== 2) throw new Error('바꿀 자리 다름');
const q = r.q.replace(FROM, TO);
const vs = (await c.query('select answer_text t from question_answers where question_id=$1 and not is_primary', [r.id])).rows.map((x) => x.t);
const g = checkAnswerSet(q, r.a, vs, normalizeAnswer, {});
const bad = [...g.blocked.map((b) => `정답 ${b.answer}`), ...checkHint({ hint: r.h, answer: r.a, variants: vs, question: q, explanation: r.e }).block.map((b) => `힌트 ${b.frag}`), !blankCheck(q, r.a).ok && '빈칸', !lengthCheck(q).ok && '길이', formHit(q)].filter(Boolean);
console.log(`#${r.id} 등급 ${r.g} 알가치 ${r.worth} 인정 ${vs.join(' · ')}\n전 ${r.q}\n후 ${q}\n게이트 ${bad.join(' / ') || '걸림 없음'}`);
if (bad.length || r.g !== 2) throw new Error('멈춤');
if (mode === 'apply') {
  if (existsSync(OUT)) throw new Error('되돌리기 파일이 이미 있다');
  const L = REAL ? ledgerRead().items[String(r.id)] : undefined;
  await write(r.q, r.w, q, WHY);
  writeFileSync(OUT, JSON.stringify({ round: 'G180', db, id: r.id, at: new Date().toISOString(), before: { question_text: r.q, difficulty_why: r.w }, after: { question_text: q, difficulty_why: WHY }, ledger: L }, null, 1) + '\n');
  if (REAL) ledgerPut([{ id: r.id, question: q, grade: 2, worth: r.worth, at: 'G180' }]);
  console.log('씀');
}
await c.end();
