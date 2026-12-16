#!/usr/bin/env node
// G156c — n15161(G155 대표 정답 항해 조례) 해설 첫머리 낱말 겹침 다듬기 한 줄
//   "항해 조례의 1651년 조례는" → "1651년의 항해 조례는" (그 구절만 · 나머지 글자 그대로 · 질문 · 힌트 · 정답 그대로)
//   key 로 찾아 지금 해설이 그 구절을 정확히 가질 때만 바꾼다(아니면 건너뜀) · 바꾼 뒤 힌트 게이트(checkHint)를 다시 본다
//   실 node scripts/g125-db.mjs 5435 quizweb -- node scripts/g156c-apply.mjs [--apply|--undo]
//   dev node scripts/g125-db.mjs 5434 quizweb_dev -- node scripts/g156c-apply.mjs [--apply|--undo]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { ROOT, guardNoOpenGames } from './g023-common.mjs';
import { checkHint } from './hint-check.mjs';

const a = process.argv.slice(2);
const mode = a.includes('--undo') ? 'undo' : a.includes('--apply') ? 'apply' : 'dry';
const url = new URL(process.env.DATABASE_URL);
const db = url.pathname.slice(1);
if (db === 'quizweb' && url.port !== '5435') throw new Error('실 DB(quizweb)는 굴 5435 로만');
const KEY = 'n15161', FROM = '항해 조례의 1651년 조례는', TO = '1651년의 항해 조례는';
const UNDO = path.join(ROOT, 'data/pipeline/audit', `g156c-undo-${db}.json`);
const c = new pg.Client({ connectionString: url.toString() }); await c.connect();
const rows = (await c.query(`select id::int, question_text, general_hint, explanation, display_answer, is_active from questions where source_ref like $1`, [`%#g155-${KEY}`])).rows;
if (rows.length !== 1) throw new Error(`${KEY} 문항 ${rows.length}장`);
const q = rows[0];
const vars = (await c.query('select answer_text from question_answers where question_id=$1 and not is_primary', [q.id])).rows.map((r) => r.answer_text);
console.log(`[G156c] ${db} #${q.id} ${q.display_answer} · ${mode}`);
if (mode === 'undo') {
  if (!existsSync(UNDO)) throw new Error('undo 파일 없음');
  const u = JSON.parse(readFileSync(UNDO, 'utf8'));
  await guardNoOpenGames(c, 'G156c undo');
  const n = (await c.query('update questions set explanation=$2, updated_at=now() where id=$1 and explanation=$3', [q.id, u.before, u.after])).rowCount;
  console.log(`[G156c undo] 되돌림 ${n}`); await c.end(); process.exit(0);
}
const cnt = q.explanation.split(FROM).length - 1;
if (cnt !== 1) { console.log(`[G156c] 건너뜀 — 해설에 "${FROM}" ${cnt}번 (지금 해설: ${q.explanation.slice(0, 60)}…)`); await c.end(); process.exit(0); }
const after = q.explanation.replace(FROM, TO);
const hc = checkHint({ hint: q.general_hint ?? '', answer: q.display_answer, variants: vars, question: q.question_text, explanation: after });
console.log(`  전 ${q.explanation}\n  후 ${after}\n  힌트 게이트 막힘 ${hc.block.length} · 경고 ${hc.warn.length}`);
if (hc.block.length) { console.log('[G156c] 힌트 막힘 — 바꾸지 않음'); await c.end(); process.exit(0); }
if (mode !== 'apply') { console.log('[G156c] 확인만 — 쓰려면 --apply'); await c.end(); process.exit(0); }
const at = await guardNoOpenGames(c, 'G156c');
const n = (await c.query('update questions set explanation=$2, updated_at=now() where id=$1 and explanation=$3', [q.id, after, q.explanation])).rowCount;
writeFileSync(UNDO, JSON.stringify({ round: 'G156c', db, id: q.id, key: KEY, before: q.explanation, after, at }, null, 1) + '\n');
console.log(`[G156c] 썼다 ${n}줄 · ${at}`);
await c.end();
