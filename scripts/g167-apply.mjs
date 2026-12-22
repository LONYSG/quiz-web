#!/usr/bin/env node
// =============================================================================
// G167 — 제보(app_reports 137~147) 문항 고침 : 인정 답 더하기 11장 · 질문 고침 1장(초유체) · VIN 대표 정답은 그대로(차대번호는 활성 #5314 의 정답 — 바꾸면 한 정답 두 카드)
//   실:  node scripts/g125-db.mjs 5435 quizweb -- node scripts/g167-apply.mjs [--apply|--undo] · 되돌리기 audit/g167-reports.json
//   dev: node scripts/g125-db.mjs 5434 quizweb_dev -- node scripts/g167-apply.mjs [--apply|--undo] · 짝 = source_ref + 정답 · 되돌리기 audit/g167-undo-quizweb_dev.json
//   게이트: 싣기와 같음(질문에 드러남 · 영문/한자 표기 · 힌트 막힘 → 그 인정 답만 뺌) · 다른 활성 카드와 겹침은 빼지 않고 적는다(지시) · 멱등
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

const cross = (names, tails) => names.flatMap((n) => tails.map((t) => `${n} ${t}`));
const ITEMS = [
  { id: 10123, a: '에어 조던', add: ['조던', '에어 조던 1', '에어 조던 시리즈', '조던 시리즈', '나이키 조던', '나이키 에어 조던'] },
  { id: 1457, a: '트래블링', add: ['트래블', '트레블링', '트레블', '트래블 바이얼레이션'] },
  { id: 9217, a: '초유체', add: ['초유동체'],
    q: ['물리학에서 점성이 전혀 없는 유체를 무엇이라고 할까요?', '절대 영도 가까이 식힌 액체 헬륨처럼, 극저온에서 점성이 완전히 사라진 유체를 무엇이라고 할까요?'] },
  { id: 11628, a: '제4의 아웃', add: ['제4아웃', '4번째 아웃', '4아웃'] },
  { id: 1947, a: 'VIN', add: ['차대번호', '차량 식별 번호', '자동차 식별 번호'] },
  { id: 12548, a: '용원성 생활사', add: ['용원성', '용원', '용원성 생활환', '용원 생활사'] },
  { id: 9436, a: '푸르키네 효과', add: [...cross(['푸르키네', '푸르키녜', '푸르킨예', '퍼킨제'], ['효과', '현상']), '푸르키네', '푸르키녜', '푸르킨예', '퍼킨제'] },
  { id: 11572, a: '타순 착오', add: ['부정위타자', '부정위 타격', '부정위타순', '타격순서 착오'] },
  { id: 12195, a: 'R.O.B.', add: ['롭', '로브', '알오비', '패미컴 로봇'] },
  { id: 9908, a: '여덟 퀸 문제', add: ['8퀸', '여덟 퀸', '에잇 퀸', '에이트 퀸', '에잇 퀸즈', ...cross(['8퀸', '여덟 퀸', '에잇 퀸'], ['문제', '퍼즐']), 'N 퀸'] },
  { id: 10277, a: '평민 철수', add: ['세케시오', '평민 이탈', '평민의 이탈', '평민의 분리', '성산 사건', '철수 투쟁', '평민 철수 투쟁', '평민의 철수 투쟁'] },
];
const args = process.argv.slice(2), mode = args.includes('--undo') ? 'undo' : args.includes('--apply') ? 'apply' : 'dry';
const url = new URL(process.env.DATABASE_URL), db = url.pathname.slice(1), REAL = db === 'quizweb';
if (REAL && url.port !== '5435') throw new Error('실 DB 는 굴 5435 로만');
if (!REAL && db !== 'quizweb_dev') throw new Error('모르는 DB ' + db);
const OUT = path.join(ROOT, 'data/pipeline/audit', REAL ? 'g167-reports.json' : 'g167-undo-quizweb_dev.json');
const c = new pg.Client({ connectionString: url.toString() }); await c.connect();
console.log(`[G167] ${db} · ${mode}`);
const one = async (sql, p, what) => { const r = await c.query(sql, p); if (r.rowCount !== 1) throw new Error(`${what} ${r.rowCount}줄`); };

if (mode === 'undo') {
  await guardNoOpenGames(c, 'G167 undo');
  const J = JSON.parse(readFileSync(OUT, 'utf8'));
  await c.query('begin');
  try {
    for (const x of J.items) {
      for (const v of x.added) await one('delete from question_answers where question_id=$1 and answer_text=$2 and not is_primary', [x.id, v], `지움 ${x.id} ${v}`);
      if (x.main) {
        await one('update question_answers set is_primary=false where question_id=$1 and answer_text=$2', [x.id, x.main.after], 'main');
        await one('update question_answers set is_primary=true where question_id=$1 and answer_text=$2', [x.id, x.main.before], 'main');
        await one('update questions set display_answer=$2 where id=$1', [x.id, x.main.before], 'main');
        await one('delete from question_answers where question_id=$1 and answer_text=$2', [x.id, x.main.after], 'main');
      }
      if (x.question) await one('update questions set question_text=$2, updated_at=now() where id=$1 and question_text=$3', [x.id, x.question.before, x.question.after], 'q');
    }
    await c.query('commit');
  } catch (e) { await c.query('rollback'); throw e; }
  if (REAL) ledgerPut(J.items.filter((x) => x.ledger).map((x) => ({ id: x.id, question: x.question.before, ...x.ledger })));
  console.log('되돌림', J.items.length); await c.end(); process.exit(0);
}

const refs = JSON.parse(readFileSync(path.join(ROOT, 'data/pipeline/audit/g167-sources.json'), 'utf8')).items; // id → source_ref · 출처
const rows = (await c.query('select id::int, source_ref, question_text q, display_answer a, general_hint h, explanation e, difficulty_score g, worth w, is_active from questions')).rows;
const ans = (await c.query('select question_id::int qid, answer_text t, answer_norm n, is_primary p from question_answers order by id')).rows;
const byId = new Map(rows.map((r) => [r.id, r]));
const plan = [];
for (const it of ITEMS) {
  const ref = refs[it.id].source_ref;
  const m = rows.filter((r) => (REAL ? r.id === it.id : r.source_ref === ref) && [it.a, it.to].includes(r.a));
  if (m.length !== 1 || m[0].source_ref !== ref) { console.log(`  짝 없음 ${it.id} ${it.a}`); continue; }
  const r = m[0], own = ans.filter((x) => x.qid === r.id);
  if (!r.is_active) console.log(`  ★ 꺼짐 #${r.id}`);
  if (it.q && !it.q.includes(r.q)) { console.log(`  ★ 질문 글 다름 #${r.id} — 건너뜀: ${r.q}`); continue; }
  const q = it.q ? it.q[1] : r.q, main = it.to ?? it.a, have = new Set(own.map((x) => x.n));
  const old = own.map((x) => x.t).filter((t) => t !== main);
  let add = [], cut = []; const seen = new Set([...have, normalizeAnswer(main)]);
  for (const v of it.add) { const n = normalizeAnswer(v); if (seen.has(n)) cut.push([v, '이미 있음']); else { seen.add(n); add.push(v); } }
  const g = checkAnswerSet(q, main, [...old, ...add], normalizeAnswer, { originalTitles: it.to ? [it.a] : [] });
  for (const b of [...g.blocked, ...g.dropped]) { if (b.answer === main) throw new Error(`정답 걸림 ${main}`); if (add.includes(b.answer)) { cut.push([b.answer, b.why]); add = add.filter((v) => v !== b.answer); } }
  const base = checkHint({ hint: r.h, answer: main, variants: old, question: q, explanation: r.e }).block;
  if (base.length) throw new Error(`힌트가 이미 막힘 #${r.id} ${JSON.stringify(base)}`);
  add = add.filter((v) => { const b = checkHint({ hint: r.h, answer: main, variants: [v], question: q, explanation: r.e }).block; if (b.length) cut.push([v, `힌트 막힘 "${b[0].frag}"`]); return !b.length; });
  const all = checkHint({ hint: r.h, answer: main, variants: [...old, ...add], question: q, explanation: r.e });
  if (all.block.length) throw new Error(`힌트 막힘 #${r.id}`);
  if (it.q) { const f = [!blankCheck(q, main).ok && '빈칸', !lengthCheck(q).ok && '길이', formHit(q)].filter(Boolean); if (f.length) throw new Error(`질문 게이트 ${f}`); }
  const ns = new Set([main, ...add].map(normalizeAnswer));
  const overlap = ans.filter((x) => x.qid !== r.id && ns.has(x.n) && byId.get(x.qid)?.is_active).map((x) => `${x.t} = #${x.qid} ${byId.get(x.qid).a}`);
  const swap = it.to && r.a !== it.to, qch = q !== r.q;
  plan.push({ r, it, q, main, add, cut, overlap, swap, qch });
  console.log(`#${r.id} ${r.a}${swap ? ` → ${main}` : ''} · 더함 ${add.length}: ${add.join(' | ')}${qch ? `\n    질문 ${r.q}\n      →  ${q}` : ''}${cut.length ? `\n    안 넣음 ${cut.map((x) => x.join(' — ')).join(' | ')}` : ''}${overlap.length ? `\n    겹침 ${overlap.join(' | ')}` : ''}${g.warned.length ? `\n    경고(질문 속 글자) ${g.warned.map((x) => x.answer).join(' | ')}` : ''}`);
}
const todo = plan.filter((p) => p.add.length || p.swap || p.qch);
console.log(`문항 ${ITEMS.length} · 짝 ${plan.length} · 고칠 것 ${todo.length} · 더할 인정 답 ${todo.reduce((s, p) => s + p.add.length, 0)}`);
if (mode === 'apply' && todo.length) {
  if (existsSync(OUT)) throw new Error('되돌리기 파일이 이미 있다 — 덮어쓰지 않음');
  await guardNoOpenGames(c, 'G167');
  const Lg = REAL ? ledgerRead().items : {};
  const items = todo.map((p) => ({ id: p.r.id, ...(REAL ? {} : { realId: p.it.id }), source_ref: p.r.source_ref, answer: p.main, added: p.add, notAdded: p.cut, overlap: p.overlap,
    ...(p.swap ? { main: { before: p.r.a, after: p.main } } : {}), ...(p.qch ? { question: { before: p.r.q, after: p.q }, grade: p.r.g, worth: p.r.w, ...(Lg[p.r.id] ? { ledger: { grade: Lg[p.r.id].grade, worth: Lg[p.r.id].worth, at: Lg[p.r.id].at } } : {}) } : {}) }));
  await c.query('begin');
  try {
    const ins = (id, t, prim) => one('insert into question_answers (question_id, answer_text, answer_norm, is_primary, note) values ($1,$2,$3,$4,$5)', [id, t, normalizeAnswer(t), prim, `G167 ${prim ? '정답' : '제보 인정어'}`], t);
    for (const p of todo) {
      if (p.swap) {
        await one('update question_answers set is_primary=false where question_id=$1 and is_primary and answer_text=$2', [p.r.id, p.r.a], 'swap');
        await ins(p.r.id, p.main, true);
        await one('update questions set display_answer=$2 where id=$1 and display_answer=$3', [p.r.id, p.main, p.r.a], 'swap');
      }
      for (const v of p.add) await ins(p.r.id, v, false);
      await one('update questions set question_text=$2, updated_at=now() where id=$1 and question_text=$3', [p.r.id, p.q, p.r.q], 'q');
    }
    writeFileSync(OUT, JSON.stringify({ round: 'G167', db, at: new Date().toISOString(), items }, null, 1) + '\n');
    await c.query('commit');
  } catch (e) { await c.query('rollback'); throw e; }
  if (REAL) ledgerPut(todo.filter((p) => p.qch).map((p) => ({ id: p.r.id, question: p.q, grade: p.r.g, worth: p.r.w, at: 'G167' })));
  console.log('씀', todo.length);
}
await c.end();
