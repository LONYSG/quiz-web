import pg from 'pg';
import { readFileSync } from 'node:fs';
const db = new URL(process.env.DATABASE_URL).pathname.slice(1);
const P = JSON.parse(readFileSync(`data/pipeline/audit/g174-plan-${db}.json`, 'utf8'));
const J = (p) => JSON.parse(readFileSync(p, 'utf8').replace(/^﻿/, ''));
const cards = new Map();
for (const n of [...new Set(['v161', 'v162'].flatMap((v) => J(`data/pipeline/audit/${v}-newcards.json`).cards).map((x) => x.chunk))]) {
  let F; try { F = J(`web-desk/tone/받은것/새카드-${n}.json`); } catch { continue; }
  for (const x of F.cards) cards.set(x.key, x);
}
for (const n of [37, 38]) for (const x of J(`web-desk/tone/받은것/새카드-고침-${n}.json`).cards) cards.set(x.key, x); // 38 에 다시 온 장은 37 에서 안 실린 장
const c = new pg.Client({ connectionString: process.env.DATABASE_URL }); await c.connect();
let ok = 0, bad = [];
for (const L of P.load) {
  const id = P.ids[L.key]; const cd = L.text ?? cards.get(L.key); // L.text = 낱말 맞바꾼 장(계획에 적힌 글)
  const q = (await c.query('select * from questions where id=$1', [id])).rows[0];
  const va = (await c.query('select answer_text, is_primary from question_answers where question_id=$1', [id])).rows;
  const e = [];
  if (!q || !cd) { bad.push(L.key + ' 없음'); continue; }
  if (q.question_text !== cd.question) e.push('질문'); if (q.general_hint !== cd.hint) e.push('힌트'); if (q.explanation !== cd.explanation) e.push('해설');
  if (q.display_answer !== L.answer) e.push('정답'); if (q.difficulty_score !== L.grade) e.push('등급'); if (q.worth !== L.worth) e.push('알가치'); if (!q.is_active) e.push('활성');
  const vs = va.filter((r) => !r.is_primary).map((r) => r.answer_text).sort().join('|');
  if (vs !== [...L.variants].sort().join('|')) e.push('인정 답');
  if (e.length) bad.push(`${L.key} ${e.join(',')}`); else ok++;
}
console.log(`[verify ${db}] 실은 ${P.load.length} · 맞음 ${ok} · 틀림 ${bad.length}`, bad.join(' / '));
await c.end();
