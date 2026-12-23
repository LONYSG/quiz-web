#!/usr/bin/env node
// =============================================================================
// G181 ① — 힌트 40 · 질문 14 시범(찬종 OK 12-23) 싣기 · 글 = audit/g169-hint-pilot.json 그대로
//   실:  node scripts/g125-db.mjs 5435 quizweb -- node scripts/g181-apply.mjs [--apply|--undo]   (실을 먼저)
//   dev: node scripts/g125-db.mjs 5434 quizweb_dev -- node scripts/g181-apply.mjs [--apply|--undo]
//   짝 = 실 id + 정답 · dev 는 source_ref + 정답. dev 는 옛 글인 장이 있어 질문 · 힌트 · 해설 · 등급 · 알가치를 실의 고친 뒤 값에 맞춘다(켜짐/꺼짐은 그대로)
//   ★ general_hint_version = 'hint-v8' = "힌트만 봐도 답이 떠오르게" 새 꼴로 고친 힌트(재검수 판이 이 값으로 센다)
//   열린 판이 0 일 때만 쓴다 · 되돌리기 audit/g181-undo-<db>.json · 다시 돌리면 고칠 것 0
// =============================================================================
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import pg from 'pg';
import { normalizeAnswer } from '../shared/dist/index.js';
import { guardNoOpenGames } from './g023-common.mjs';
import { checkAnswerSet } from '../pipeline/lib/answer-rules.mjs';
import { blankCheck, lengthCheck } from '../pipeline/lib/question-checks.mjs';
import { checkHint } from './hint-check.mjs';
import { formHit } from './form-scan.mjs';
import { ledgerPut, ledgerRead } from './grade-ledger.mjs';

export const VER = 'hint-v8';
// 질문이 바뀐 14장 — 새 질문으로 등급을 다시 봄(GEN · 블라인드는 돌리지 않음)
const GRADE = {
  1603: [1, '주식 · 주주가 질문에 있어 바로 떠오르는 일상 용어'], 1457: [1, '농구 걸음 수 반칙 · 단서 직결'],
  2005: [2, '지구가 태양을 돈다고 주장한 천문학자 · 교과 상식 · 갈릴레이와 한 번 가름'], 1567: [2, '자판 맨 윗줄 여섯 글자 · 눈앞에서 읽어 낼 수 있음'],
  9156: [2, '우주선 · 낯선 생명체 · 리들리 스콧으로 떠오르는 널리 알려진 영화'], 1718: [3, '국사 교과 · 고려의 국제 항구 이름을 떠올려야 함'],
  6545: [3, '빙판 고르는 차는 본 적 있으나 이름은 한 번 떠올려야 함'], 2825: [4, '디자인 공모전 이름 · 관심 있는 사람의 영역'],
  1764: [4, '국악 형식 이름 · 가야금 단서가 있어도 일반인에게 낯섦'], 5552: [4, '고양이 기생충은 알아도 이름은 낯섦'],
  277: [3, '프라하 출신 · 이름에서 나온 영어 낱말로 떠올릴 수 있는 이름난 작가(전 질문은 작품집 둘뿐)'], 2620: [5, '이름을 처음 듣는 사람이 대부분'],
  9322: [5, '수학 전공 용어 · i j k 단서가 있어도 이름을 모름'], 9645: [5, '이름을 처음 듣는 사람이 대부분'],
};
// 싣지 않음 — 찬종이 본 뒤(G170) 더해진 인정 답이 힌트에 그대로 있음 · 글을 바꾸지 말라는 지시라 설계가 정할 때까지 둔다
const HOLD = { 5513: '쿠마딘', 9733: '생존 고리' };
const mode = process.argv.includes('--undo') ? 'undo' : process.argv.includes('--apply') ? 'apply' : 'dry';
const url = new URL(process.env.DATABASE_URL), db = url.pathname.slice(1), REAL = db === 'quizweb';
if (REAL ? url.port !== '5435' : db !== 'quizweb_dev') throw new Error('DB 길이 다름');
const AUD = 'data/pipeline/audit/', OUT = `${AUD}g181-undo-${db}.json`;
const RJ = (f) => JSON.parse(readFileSync(f, 'utf8'));
const F = ['question_text', 'general_hint', 'general_hint_version', 'explanation', 'difficulty_score', 'difficulty', 'difficulty_why', 'worth', 'worth_why'];
const band = (g) => (g <= 2 ? 'easy' : g === 3 ? 'medium' : 'hard');
const c = new pg.Client({ connectionString: url.toString() }); await c.connect();
console.log(`[G181] ${db} · ${mode}`);
const put = async (list, from, to) => {
  await guardNoOpenGames(c, 'G181');
  await c.query('begin');
  try {
    for (const x of list) {
      const r = await c.query(`update questions set ${F.map((f, i) => `${f}=$${i + 2}`).join(', ')}, updated_at=now() where id=$1 and ${F.map((f, i) => `${f} is not distinct from $${i + 2 + F.length}`).join(' and ')}`, [x.id, ...F.map((f) => x[to][f]), ...F.map((f) => x[from][f])]);
      if (r.rowCount !== 1) throw new Error(`#${x.id} ${r.rowCount}줄 — 걷음`);
    }
    await c.query('commit');
  } catch (e) { await c.query('rollback'); throw e; }
};
if (mode === 'undo') {
  const u = RJ(OUT); await put(u.items, 'after', 'before');
  if (REAL) ledgerPut(u.items.filter((x) => x.ledger).map((x) => ({ id: x.id, question: x.before.question_text, ...x.ledger })));
  console.log('되돌림', u.items.length); await c.end(); process.exit(0);
}
const P = RJ(`${AUD}g169-hint-pilot.json`).cards, live = REAL ? null : new Map(RJ(`${AUD}g181-undo-quizweb.json`).items.map((x) => [x.realId, x]));
const items = []; let bad = 0, same = 0, miss = [];
for (const p of P) {
  if (HOLD[p.id]) { console.log(`  미룸 #${p.id} ${p.answer} — 인정 답 '${HOLD[p.id]}'이 힌트에 있음`); continue; }
  const L = live?.get(p.id);
  const rs = (await c.query(`select id::int, source_ref, is_active, ${F.join(', ')} from questions where display_answer=$2 and ${REAL ? 'id=$1' : 'source_ref=$1'}`, [REAL ? p.id : L.source_ref, p.answer])).rows;
  if (rs.length !== 1) { miss.push(`${p.id} ${p.answer}`); continue; }
  const r = rs[0], before = Object.fromEntries(F.map((f) => [f, r[f]]));
  let after;
  if (REAL) {
    after = { ...before, general_hint: p.hint.after, general_hint_version: VER };
    if (p.question) { const [g, w] = GRADE[p.id]; Object.assign(after, { question_text: p.question.after, difficulty_score: g, difficulty: band(g), difficulty_why: `${g} — ${w} — G181(질문 고침)` }); }
  } else after = { ...L.after };
  if (F.every((f) => before[f] === after[f])) { same++; continue; }
  if (REAL && (!r.is_active || before.general_hint !== p.hint.before || (p.question && before.question_text !== p.question.before) || before.difficulty_score !== p.grade)) { bad++; console.log('★ 찬종이 본 뒤 카드가 달라짐', p.id, p.answer); }
  const vs = (await c.query('select answer_text t from question_answers where question_id=$1 and not is_primary', [r.id])).rows.map((x) => x.t);
  const q = after.question_text, g = checkAnswerSet(q, p.answer, vs, normalizeAnswer, {}), h = checkHint({ hint: after.general_hint, answer: p.answer, variants: vs, question: q, explanation: after.explanation });
  const f = [...h.block.map((b) => `힌트 막힘 ${b.frag} (${b.of ?? ''})`), ...(p.question ? [...g.blocked.map((b) => `정답 드러남 ${b.answer}`), !blankCheck(q, p.answer).ok && '빈칸', !lengthCheck(q).ok && '길이', formHit(q)] : []), [...after.general_hint].length > 120 && '힌트 길이'].filter(Boolean);
  if (f.length) { bad++; console.log(`★ #${r.id} ${p.answer}: ${f.join(' / ')} · 인정 ${vs.join(' · ')}`); }
  items.push({ id: r.id, realId: p.id, source_ref: r.source_ref, answer: p.answer, active: r.is_active, before, after });
}
console.log(`고칠 장 ${items.length} · 이미 같음 ${same} · 짝 없음 ${miss.length} ${miss.join(', ')} · 걸림 ${bad} · 질문 바뀜 ${items.filter((x) => x.before.question_text !== x.after.question_text).length} · 등급 바뀜 ${items.filter((x) => x.before.difficulty_score !== x.after.difficulty_score).map((x) => `${x.answer} ${x.before.difficulty_score}→${x.after.difficulty_score}`).join(', ') || 0}`);
if (mode === 'apply' && items.length) {
  if (bad) throw new Error('걸림이 있어 멈춤');
  if (existsSync(OUT)) throw new Error('되돌리기 파일이 이미 있다');
  const Lg = REAL ? ledgerRead().items : {};
  for (const x of items) if (Lg[x.id] && x.before.question_text !== x.after.question_text) x.ledger = { grade: Lg[x.id].grade, worth: Lg[x.id].worth, at: Lg[x.id].at };
  await put(items, 'before', 'after');
  writeFileSync(OUT, JSON.stringify({ round: 'G181', db, version: VER, at: new Date().toISOString(), items }, null, 1) + '\n');
  if (REAL) ledgerPut(items.filter((x) => x.before.question_text !== x.after.question_text).map((x) => ({ id: x.id, question: x.after.question_text, grade: x.after.difficulty_score, worth: x.after.worth, at: 'G181' })));
  console.log('씀');
}
await c.end();
