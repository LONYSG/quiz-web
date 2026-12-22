#!/usr/bin/env node
// =============================================================================
// G171 — ① 쉼 123장(V158 두 번 cut 122 + #2189 진로) ② 의의 붙이기 11장(고침-36 · 알가치 1 → 2)
//   실:  node scripts/g125-db.mjs 5435 quizweb -- node scripts/g171-apply.mjs --part rest|fix [--apply|--undo]
//   dev: node scripts/g125-db.mjs 5434 quizweb_dev -- node scripts/g171-apply.mjs --part … · 짝 = source_ref + 정답(실의 되돌리기 파일에서 · 실을 먼저)
//   되돌리기 파일 audit/g171-<part>-<db>.json · 게이트 걸린 장 · 지금 글이 고치기 전 글과 다른 장은 뺀다 · 멱등
// =============================================================================
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { normalizeAnswer } from '../shared/dist/index.js';
import { ROOT, guardNoOpenGames } from './g023-common.mjs';
import { checkAnswerSet } from '../pipeline/lib/answer-rules.mjs';
import { blankCheck, lengthCheck } from '../pipeline/lib/question-checks.mjs';
import { checkHint } from './hint-check.mjs';
import { formHit } from './form-scan.mjs';
import { ledgerPut, ledgerRead } from './grade-ledger.mjs';

const RJ = (f) => JSON.parse(readFileSync(path.join(ROOT, f), 'utf8'));
const part = process.argv[process.argv.indexOf('--part') + 1];
if (!['rest', 'fix'].includes(part)) throw new Error('--part rest|fix');
const mode = process.argv.includes('--undo') ? 'undo' : process.argv.includes('--apply') ? 'apply' : 'dry';
const url = new URL(process.env.DATABASE_URL), db = url.pathname.slice(1), REAL = db === 'quizweb';
if (REAL && url.port !== '5435') throw new Error('실 DB 는 굴 5435 로만');
if (!REAL && db !== 'quizweb_dev') throw new Error('모르는 DB ' + db);
const F = (d) => path.join(ROOT, `data/pipeline/audit/g171-${part}-${d}.json`), OUT = F(db);
const V = RJ('data/pipeline/audit/v158-recut.json').items;
// 질문이 바뀐 장을 새 질문으로 다시 본 등급(docs/19 · GEN)
const REGRADE = { 10575: [4, '연대를 1234~1241년 사이로 바로잡아도 금속활자 · 고려 의례책에서 긴 책 이름을 떠올려야 해 초성까지 봐야 함'] };
const COL = { question: 'question_text', hint: 'general_hint', explanation: 'explanation' };
const c = new pg.Client({ connectionString: url.toString() }); await c.connect();
console.log(`[G171 ${part}] ${db} · ${mode}`);
const upd = async (id, set, where) => {
  const p = [id], s = Object.entries(set).map(([k, v]) => `${k}=$${p.push(v)}`).join(','), w = Object.entries(where).map(([k, v]) => `${k} is not distinct from $${p.push(v)}`).join(' and ');
  const r = await c.query(`update questions set ${s}, updated_at=now() where id=$1 and ${w}`, p);
  if (r.rowCount !== 1) throw new Error(`#${id} ${r.rowCount}줄 — 걷음`);
};
const dist = async () => { const r = (await c.query('select difficulty_score g,count(*)::int n from questions where is_active group by 1 order by 1')).rows; console.log(`활성 ${r.reduce((s, x) => s + x.n, 0)} · 등급 ${r.map((x) => `${x.g}: ${x.n}`).join(' · ')}`); };
if (mode === 'undo') {
  await guardNoOpenGames(c, 'G171 undo');
  const U = JSON.parse(readFileSync(OUT, 'utf8'));
  await c.query('begin');
  try { for (const x of U.items) await upd(x.id, x.before, x.after); await c.query('commit'); } catch (e) { await c.query('rollback'); throw e; }
  if (REAL) ledgerPut(U.items.filter((x) => x.ledger).map((x) => ({ id: x.id, question: x.before.question_text ?? x.question, ...x.ledger })));
  console.log('되돌림', U.items.length); await dist(); await c.end(); process.exit(0);
}
const rows = (await c.query('select id::int, source_ref, question_text, display_answer, general_hint, explanation, difficulty_score, difficulty_why, worth, worth_why, is_active, inactive_reason from questions')).rows;
const ans = (await c.query('select question_id::int qid, answer_text t from question_answers order by id')).rows;
const byId = new Map(rows.map((r) => [r.id, r]));
const src = REAL ? null : new Map(JSON.parse(readFileSync(F('quizweb'), 'utf8')).items.map((x) => [x.id, x.source_ref]));
const skip = [], plan = [];
const find = (id, a) => {
  const m = REAL ? [byId.get(id)].filter(Boolean) : rows.filter((r) => src.has(id) && r.source_ref === src.get(id) && r.display_answer === a);
  if (m.length !== 1) { skip.push(`#${id} ${a} — 짝 ${m.length}`); return null; }
  if (m[0].display_answer !== a) { skip.push(`#${id} 정답 다름 ${a} / ${m[0].display_answer}`); return null; }
  return m[0];
};
const put = (r, realId, set) => { const s = Object.fromEntries(Object.entries(set).filter(([k, v]) => r[k] !== v)); if (Object.keys(s).length) plan.push({ r, realId, set: s }); };
if (part === 'rest') {
  const L = [...V.filter((x) => x.rest).map((x) => [x.id, x.answer, x.why]), [2189, '진로', '일반 낱말이라 이름이 서지 않고 답이 모호함(G170)']];
  if (L.length !== 123) throw new Error('쉴 것 ' + L.length);
  for (const [id, a, w] of L) {
    const r = find(id, a), why = `g171-rest — ${w}`; if (!r) continue;
    if (!r.is_active && r.inactive_reason !== why) { skip.push(`#${id} ${a} — 이미 꺼짐(${r.inactive_reason})`); continue; }
    put(r, id, { is_active: false, inactive_reason: why });
  }
} else {
  const IN = RJ('web-desk/tone/보낼것/새카드-고침-36.json').items, G = RJ('web-desk/tone/받은것/새카드-고침-36.json');
  if (G.done !== true || G.cards.length !== IN.length) throw new Error('고침-36 결과');
  for (const f of G.cards) {
    const inp = IN.find((x) => x.key === f.key), r = find(inp.id, f.answer); if (!r) continue;
    if (f.status !== 'ready') { skip.push(`#${inp.id} ${f.answer} — ${f.status} ${f.note}`); continue; }
    if (!r.is_active) { skip.push(`#${inp.id} 꺼짐`); continue; }
    const allowed = inp.fixes.map((x) => x.field), odd = f.changed.filter((k) => !allowed.includes(k)), off = Object.keys(COL).filter((k) => !f.changed.includes(k) && f[k] !== inp.card[k]);
    if (odd.length || off.length) { skip.push(`#${inp.id} 짚지 않은 칸이 바뀜 ${[...odd, ...off]}`); continue; }
    if (!f.changed.every((k) => r[COL[k]] === f[k]) && f.changed.some((k) => r[COL[k]] !== inp.card[k])) { skip.push(`#${inp.id} ${f.answer} — 지금 글이 고치기 전 글과 다름`); continue; }
    const vs = ans.filter((x) => x.qid === r.id && x.t !== f.answer).map((x) => x.t);
    const g = checkAnswerSet(f.question, f.answer, vs, normalizeAnswer, {}), hb = checkHint({ hint: f.hint, answer: f.answer, variants: vs, question: f.question, explanation: f.explanation }).block;
    const bad = [...g.blocked.map((b) => `정답 ${b.answer} ${b.why}`), ...hb.map((b) => `힌트 막힘 ${b.frag}`), !blankCheck(f.question, f.answer).ok && '빈칸', !lengthCheck(f.question).ok && '길이', formHit(f.question)].filter(Boolean);
    if (bad.length) { skip.push(`#${inp.id} ${f.answer} — 게이트 ${bad.join(' / ')}`); continue; }
    const set = Object.fromEntries(f.changed.map((k) => [COL[k], f[k]]));
    if (f.changed.includes('question')) { const [gr, w] = REGRADE[inp.id]; if (gr !== r.difficulty_score) throw new Error('등급이 바뀌면 difficulty 도 같이'); set.difficulty_why = `${gr} — ${w} — G171`; }
    const ww = `개념 — ${inp.significance} — V158 · G171`;
    if (r.worth === 1 || r.worth_why === ww) { set.worth = 2; set.worth_why = ww; }
    put(r, inp.id, set);
  }
}
if (part === 'fix') for (const x of plan) console.log(` #${x.r.id} ${x.r.display_answer} ${Object.keys(x.set).join(',')}`);
console.log(`쓸 것 ${plan.length} · 뺌 ${skip.length}`); for (const s of skip) console.log('  뺌', s);
if (mode === 'apply' && plan.length) {
  if (existsSync(OUT)) throw new Error('되돌리기 파일이 이미 있다 — 덮어쓰지 않음');
  await guardNoOpenGames(c, 'G171');
  const Lg = REAL ? ledgerRead().items : {}, touch = (x) => x.set.question_text || x.set.worth;
  const items = plan.map((x) => ({ id: x.r.id, ...(REAL ? {} : { realId: x.realId }), source_ref: x.r.source_ref, answer: x.r.display_answer, question: x.r.question_text,
    before: Object.fromEntries(Object.keys(x.set).map((k) => [k, x.r[k]])), after: x.set, ...(touch(x) && Lg[x.r.id] ? { ledger: { grade: Lg[x.r.id].grade, worth: Lg[x.r.id].worth, at: Lg[x.r.id].at } } : {}) }));
  await c.query('begin');
  try {
    for (const x of items) await upd(x.id, x.after, x.before);
    writeFileSync(OUT, JSON.stringify({ round: 'G171', part, db, at: new Date().toISOString(), items, skip }, null, 1) + '\n');
    await c.query('commit');
  } catch (e) { await c.query('rollback'); throw e; }
  if (REAL && part === 'fix') ledgerPut(plan.filter(touch).map((x) => ({ id: x.r.id, question: x.set.question_text ?? x.r.question_text, grade: x.r.difficulty_score, worth: x.set.worth ?? x.r.worth, at: 'G171' })));
  console.log('씀', plan.length);
}
await dist(); await c.end();
