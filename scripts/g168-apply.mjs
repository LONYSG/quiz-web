#!/usr/bin/env node
// =============================================================================
// G168 — 이름 정답 시범 적용(찬종 12-22 "적용 + 전수"): ① 30장 쉼 ② 7장 글 고침(고침-34) ③ 8장 알가치 1 → 2 ④ #9592 일렉기타 인정 답 ⑤ #1947 VIN 쉼 · #5314 인정 답
//   실:  node scripts/g125-db.mjs 5435 quizweb -- node scripts/g168-apply.mjs [--apply|--undo] · 되돌리기 audit/g168-rest.json
//   dev: node scripts/g125-db.mjs 5434 quizweb_dev -- node scripts/g168-apply.mjs [--apply|--undo] · 짝 = source_ref + 정답(실의 g168-rest.json 에서 · 실을 먼저) · audit/g168-undo-quizweb_dev.json
//   게이트: 힌트 막힘 · 질문에 정답 드러남 · 빈칸 · 길이 · 질문 꼴 → 걸린 장만 뺀다 · 지금 글이 고치기 전 글과 다르면 뺀다 · 멱등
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
const V = RJ('data/pipeline/audit/v156-names.json').items;
const IN = RJ('web-desk/tone/보낼것/새카드-고침-34.json').items, FIX = RJ('web-desk/tone/받은것/새카드-고침-34.json').cards;
const ADD = [{ id: 9592, a: '일렉트릭 기타', add: ['일렉기타', '일렉 기타', '일렉'] }, { id: 5314, a: '차대번호', add: ['VIN', '차량식별번호', '차량 식별 번호'] }];
// 질문이 바뀐 장을 새 질문으로 다시 본 등급(docs/19 · GEN 이 읽은 눈 한 번)
const REGRADE = {
  13014: [5, "'식민 통치 5년 기념'이 붙어도 '조선물산공진회'라는 긴 고유 명칭을 떠올리기 매우 어려움"],
  13051: [4, '홍대용이 질문에 나와 한결 잡히지만 책 제목을 떠올려야 해 초성까지 봐야 함'],
  13052: [5, '허균 · 팔도 음식까지 알려 줘도 이 글의 제목을 아는 사람이 드묾'],
};
const COL = { question: 'question_text', hint: 'general_hint', explanation: 'explanation' };
const mode = process.argv.includes('--undo') ? 'undo' : process.argv.includes('--apply') ? 'apply' : 'dry';
const url = new URL(process.env.DATABASE_URL), db = url.pathname.slice(1), REAL = db === 'quizweb';
if (REAL && url.port !== '5435') throw new Error('실 DB 는 굴 5435 로만');
if (!REAL && db !== 'quizweb_dev') throw new Error('모르는 DB ' + db);
const REALF = path.join(ROOT, 'data/pipeline/audit/g168-rest.json'), OUT = REAL ? REALF : path.join(ROOT, 'data/pipeline/audit/g168-undo-quizweb_dev.json');
const c = new pg.Client({ connectionString: url.toString() }); await c.connect();
console.log(`[G168] ${db} · ${mode}`);
const upd = async (id, set, where) => {
  const p = [id], s = Object.entries(set).map(([k, v]) => `${k}=$${p.push(v)}`).join(','), w = Object.entries(where).map(([k, v]) => `${k} is not distinct from $${p.push(v)}`).join(' and ');
  const r = await c.query(`update questions set ${s}, updated_at=now() where id=$1 and ${w}`, p);
  if (r.rowCount !== 1) throw new Error(`#${id} ${r.rowCount}줄 — 걷음`);
};
const dist = async () => { const r = (await c.query('select difficulty_score g,count(*)::int n from questions where is_active group by 1 order by 1')).rows; console.log(`활성 ${r.reduce((s, x) => s + x.n, 0)} · 등급 ${r.map((x) => `${x.g}: ${x.n}`).join(' · ')}`); };

if (mode === 'undo') {
  await guardNoOpenGames(c, 'G168 undo');
  const J = JSON.parse(readFileSync(OUT, 'utf8'));
  await c.query('begin');
  try {
    for (const x of J.items) {
      if (Object.keys(x.after).length) await upd(x.id, x.before, x.after);
      for (const t of x.added) if ((await c.query('delete from question_answers where question_id=$1 and answer_text=$2 and not is_primary', [x.id, t])).rowCount !== 1) throw new Error(`지움 ${x.id} ${t}`);
    }
    await c.query('commit');
  } catch (e) { await c.query('rollback'); throw e; }
  if (REAL) ledgerPut(J.items.filter((x) => x.ledger).map((x) => ({ id: x.id, question: x.before.question_text ?? x.question, ...x.ledger })));
  console.log('되돌림', J.items.length); await dist(); await c.end(); process.exit(0);
}

const rows = (await c.query('select id::int, source_ref, question_text, display_answer, general_hint, explanation, difficulty_score, difficulty_why, worth, worth_why, is_active, inactive_reason from questions')).rows;
const ans = (await c.query('select question_id::int qid, answer_text t, answer_norm n from question_answers order by id')).rows;
const byId = new Map(rows.map((r) => [r.id, r]));
const src = REAL ? null : new Map(JSON.parse(readFileSync(REALF, 'utf8')).items.map((x) => [x.id, x.source_ref]));
const skip = [], plan = new Map();
const find = (id, a) => {
  const m = REAL ? [byId.get(id)] : rows.filter((r) => src.has(id) && r.source_ref === src.get(id) && r.display_answer === a);
  if (m.length !== 1 || !m[0]) { skip.push(`#${id} ${a} — 짝 ${m.length === 1 ? 0 : m.length}`); return null; }
  if (m[0].display_answer !== a) { skip.push(`#${id} 정답 다름 ${a} / ${m[0].display_answer}`); return null; }
  return m[0];
};
const put = (r, realId, kind, set, extra = {}) => {
  const s = Object.fromEntries(Object.entries(set).filter(([k, v]) => r[k] !== v));
  if (!Object.keys(s).length && !extra.add?.length) return;
  if (plan.has(r.id)) throw new Error('두 번 ' + r.id);
  plan.set(r.id, { r, realId, kind, set: s, add: extra.add ?? [] });
};
// ① 쉼 30 · ⑤ VIN
for (const [id, a, why] of [...V.filter((x) => x.verdict === 'cut').map((x) => [x.id, x.answer, `V156 이름 정답 — ${x.why}`]), [1947, 'VIN', 'same_answer:#5314 — #5314 와 같은 대상(차대번호)']]) {
  const r = find(id, a); if (!r) continue;
  if (!r.is_active && r.inactive_reason !== why) { skip.push(`#${id} ${a} — 이미 꺼짐(${r.inactive_reason})`); continue; }
  put(r, id, 'rest', { is_active: false, inactive_reason: why });
}
// ② 고침 7
for (const f of FIX) {
  const inp = IN.find((x) => x.key === f.key); const r = find(inp.id, f.answer); if (!r) continue;
  const set = Object.fromEntries(f.changed.map((k) => [COL[k], f[k]]));
  const done = f.changed.every((k) => r[COL[k]] === f[k]);
  if (!done && f.changed.some((k) => r[COL[k]] !== inp.card[k])) { skip.push(`#${inp.id} ${f.answer} — 지금 글이 고치기 전 글과 다름`); continue; }
  const q = f.changed.includes('question') ? f.question : r.question_text, h = f.changed.includes('hint') ? f.hint : r.general_hint, e = f.changed.includes('explanation') ? f.explanation : r.explanation;
  const vs = ans.filter((x) => x.qid === r.id && x.t !== f.answer).map((x) => x.t);
  const g = checkAnswerSet(q, f.answer, vs, normalizeAnswer, {}), hb = checkHint({ hint: h, answer: f.answer, variants: vs, question: q, explanation: e }).block;
  const bad = [...[...g.blocked, ...g.dropped].map((b) => `정답 ${b.answer} ${b.why}`), ...hb.map((b) => `힌트 막힘 ${b.frag}`), !blankCheck(q, f.answer).ok && '빈칸', !lengthCheck(q).ok && '길이', formHit(q)].filter(Boolean);
  if (bad.length) { skip.push(`#${inp.id} ${f.answer} — 게이트 ${bad.join(' / ')}`); continue; }
  if (f.changed.includes('question')) { const [gr, w] = REGRADE[inp.id]; if (gr !== r.difficulty_score) throw new Error('등급이 바뀌면 difficulty 도 같이 — ' + inp.id); set.difficulty_why = `${gr} — ${w} — G168`; }
  put(r, inp.id, 'fix', set);
}
// ③ 알가치
for (const x of V.filter((x) => x.verdict === 'keep' && x.worthNew === 2)) {
  const r = find(x.id, x.answer); if (!r) continue;
  if (![1, 2].includes(r.worth)) { skip.push(`#${x.id} 알가치 ${r.worth}`); continue; }
  put(r, x.id, 'worth', { worth: 2, worth_why: `개념 — ${x.why} — V156 · G168` });
}
// ④⑤ 인정 답
for (const it of ADD) {
  const r = find(it.id, it.a); if (!r) continue;
  const own = ans.filter((x) => x.qid === r.id), seen = new Set(own.map((x) => x.n)), old = own.map((x) => x.t).filter((t) => t !== it.a); let add = []; const cut = [];
  for (const v of it.add) { const n = normalizeAnswer(v); if (seen.has(n)) cut.push(`${v}(이미 있음)`); else { seen.add(n); add.push(v); } }
  const g = checkAnswerSet(r.question_text, it.a, [...old, ...add], normalizeAnswer, {});
  for (const b of [...g.blocked, ...g.dropped]) if (add.includes(b.answer)) { cut.push(`${b.answer}(${b.why})`); add = add.filter((v) => v !== b.answer); }
  add = add.filter((v) => { const b = checkHint({ hint: r.general_hint, answer: it.a, variants: [v], question: r.question_text, explanation: r.explanation }).block; if (b.length) cut.push(`${v}(힌트 막힘 ${b[0].frag})`); return !b.length; });
  const ns = new Set(add.map(normalizeAnswer)), ov = ans.filter((x) => x.qid !== r.id && ns.has(x.n) && byId.get(x.qid)?.is_active).map((x) => `${x.t}=#${x.qid}`);
  console.log(`인정 답 #${r.id} ${it.a}: 더함 [${add}] · 안 넣음 [${cut}] · 겹침 [${ov}]`);
  put(r, it.id, 'answers', {}, { add });
}
const P = [...plan.values()], n = (k) => P.filter((x) => x.kind === k).length;
for (const x of P) console.log(` ${x.kind} #${x.r.id} ${x.r.display_answer} ${x.kind === 'rest' ? '' : Object.keys(x.set).join(',') + (x.add.join('|'))}`);
console.log(`쓸 것 ${P.length} · 쉼 ${n('rest')} · 고침 ${n('fix')} · 알가치 ${n('worth')} · 인정 답 카드 ${n('answers')} · 뺌 ${skip.length}`); for (const s of skip) console.log('  뺌', s);
if (mode === 'apply' && P.length) {
  if (existsSync(OUT)) throw new Error('되돌리기 파일이 이미 있다 — 덮어쓰지 않음');
  await guardNoOpenGames(c, 'G168');
  const Lg = REAL ? ledgerRead().items : {}, touch = (x) => x.set.question_text || x.set.worth;
  const items = P.map((x) => ({ id: x.r.id, ...(REAL ? {} : { realId: x.realId }), source_ref: x.r.source_ref, answer: x.r.display_answer, kind: x.kind, question: x.r.question_text,
    before: Object.fromEntries(Object.keys(x.set).map((k) => [k, x.r[k]])), after: x.set, added: x.add, ...(touch(x) && Lg[x.r.id] ? { ledger: { grade: Lg[x.r.id].grade, worth: Lg[x.r.id].worth, at: Lg[x.r.id].at } } : {}) }));
  await c.query('begin');
  try {
    for (const x of P) {
      if (Object.keys(x.set).length) await upd(x.r.id, x.set, Object.fromEntries(Object.keys(x.set).map((k) => [k, x.r[k]])));
      for (const t of x.add) await c.query('insert into question_answers (question_id, answer_text, answer_norm, is_primary, note) values ($1,$2,$3,false,$4)', [x.r.id, t, normalizeAnswer(t), 'G168 인정어']);
    }
    writeFileSync(OUT, JSON.stringify({ round: 'G168', db, at: new Date().toISOString(), items, skip }, null, 1) + '\n');
    await c.query('commit');
  } catch (e) { await c.query('rollback'); throw e; }
  if (REAL) ledgerPut(P.filter(touch).map((x) => ({ id: x.r.id, question: x.set.question_text ?? x.r.question_text, grade: x.r.difficulty_score, worth: x.set.worth ?? x.r.worth, at: 'G168' })));
  console.log('씀', P.length);
}
await dist(); await c.end();
