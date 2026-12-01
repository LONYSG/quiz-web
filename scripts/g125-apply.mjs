#!/usr/bin/env node
// =============================================================================
// G125 — 새 카드 10차(V123 ok 51 중 47 · 인명 넷 뺌) + 영상카드-02 여섯 장 싣기
//   ★ 실 DB 는 서버 노트북(굴 5435) — node scripts/g125-db.mjs 5435 quizweb -- node scripts/g125-apply.mjs [--apply|--undo]
//     dev                                 node scripts/g125-db.mjs 5434 quizweb_dev -- node scripts/g125-apply.mjs [--apply|--undo]
//     (quizweb 인데 포트가 5435 가 아니면 멈춘다 — 작업 PC 의 quizweb 는 11-30 에 멈춘 옛 사본)
//   A 새 카드 = 판정 audit/v123-newcards.json(done) verdict ok · 카드 받은것/새카드-NNN.json(ready) · 재료 보낼것/새재료-NNN.json
//       정답 = 카드 그대로(V123 answer.main 이 다르면 보고만) · 인정 답 = 카드 also ∪ V123 answer.also ∪ V123 add
//       등급 · 알가치 = V123 grade · worth(score_version v123) · 분류 = 재료 major > mid > sub(소분류 이름이 표에 그대로 있음 — '?' 없음)
//       게이트 = G118 그대로(같은 정답 · 질문에 정답 · 힌트 막힘 · 빈칸 · 길이 · ~까요? · 질문 형태 · 영상 정답 겹침)
//       인정 답이 다른 활성 카드의 정답 · 인정 답과 같으면 그 줄만 뺀다(보고)
//   B 영상카드-02 = 받은것/영상카드-02.json(done · gpt 고친 글) · 보낸 것 보낼것/영상카드-02.json · 판정 v123-videocards.json(전부 ok)
//       있는 카드 1-4 #4990 · 5-5 #2828: 질문 · 힌트 · 해설을 gpt 글로(gpt keep/skip 칸은 그대로) · 등급 · 알가치 = V122
//         실 DB 는 지금 글이 보낸 card 와 같을 때만 · dev 는 G124 를 안 실어 글이 달라도 덮는다
//       새 카드 7-1 · 7-4 · 9-3 · 12-2: 정답 · 인정 답 · 분류 = V122(answer · leaf) · 등급 · 알가치 = V122(9-3 만 V123)
//   사용 [--apply | --undo]  (기본 = 확인만 · 계획 audit/g125-plan-<db>.json · 꼬리표 '#g125-')
//   ★ 멱등 · --undo = 새 카드(#g125-) 지움(판에 쓰였으면 끔) + 있는 카드 옛 글 · 등급 + 인정 답(note G125) 걷기 + 등급 장부 옛 줄
// =============================================================================
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { normalizeAnswer } from '../shared/dist/index.js';
import { ROOT, guardNoOpenGames } from './g023-common.mjs';
import { checkAnswerSet } from '../pipeline/lib/answer-rules.mjs';
import { checkHint } from './hint-check.mjs';
import { blankCheck, lengthCheck, assertiveWords } from '../pipeline/lib/question-checks.mjs';
import { formHit } from './form-scan.mjs';
import { ledgerPut, ledgerRead, LEDGER } from './grade-ledger.mjs';

try { process.loadEnvFile?.(path.join(ROOT, '.env')); } catch { /* 기본값 */ }
const a = process.argv.slice(2);
const mode = a.includes('--undo') ? 'undo' : a.includes('--apply') ? 'apply' : 'dry';
const url = new URL(process.env.DATABASE_URL);
const db = url.pathname.slice(1);
const REAL = db === 'quizweb';
if (REAL && url.port !== '5435') throw new Error('실 DB(quizweb)는 굴 5435 로만 — 작업 PC 의 quizweb 는 옛 사본');
const TAG = 'G125';
const MARK = '#g125-';
const NOTE_ALIAS = 'G125 인정어(영상 정답) #g125';
const AUD = (f) => path.join(ROOT, 'data/pipeline/audit', f);
const J = (p) => JSON.parse(readFileSync(path.join(ROOT, p), 'utf8').replace(/^﻿/, ''));
const key = (s) => normalizeAnswer(s).replace(/[^\p{L}\p{N}]/gu, '');
const L = (s) => [...(s ?? '')].length;
const band = (g) => (g <= 2 ? 'easy' : g === 3 ? 'medium' : 'hard');
const isNum = (s) => /^[\d\s.,-]+$/.test(s);
// 찬종 12-01 "이름은 진짜 goat 급 아니면 웬만하면 싣지 말자" — 설계가 뺀 넷
const SKIP = new Map([['n7048', '필리포 브루넬레스키'], ['n7049', 'I. M. 페이'], ['n7050', '오스카르 니에메예르'], ['n7128', '슬립폼']]);
// B10(G108 · G118 과 같은 선) — 영어가 공식 상표 · 회사 이름인 것의 영문 표기는 인정어로 둔다 · GEN 판단(되돌리기 쉽다)
const B10 = new Map([['n6902', ['Heineken']], ['n6961', ['Hanna-Barbera']], ['n6963', ['Blue Sky Studios']]]);
// 질문 되풀이 — 질문 글을 거의 그대로 베낀 인정 답(질문을 옮겨 치면 정답이 된다) · GEN 판단(되돌리기 쉽다)
const ECHO = new Map([['n7007', ['호주 긴급전화']], ['n7142', ['세계에서 가장 오래된 현존 사진']], ['n7150', ['질주하는 말']], ['n7224', ['화성 헬리콥터']]]);
const TCOLS = ['question_text', 'general_hint', 'explanation', 'difficulty_score', 'difficulty', 'difficulty_why', 'score_version', 'scored_at', 'worth', 'worth_why'];
const FIELD = { q: 'question_text', hint: 'general_hint', exp: 'explanation' };
const UNDO = AUD(`g125-undo-${db}.json`);

const c = new pg.Client({ connectionString: url.toString() });
await c.connect();
console.log(`[${TAG}] DB ${db} · ${mode}`);

// ── 되돌리기 ──────────────────────────────────────────────────────────────────
if (mode === 'undo') {
  await guardNoOpenGames(c, `${TAG} undo`);
  const u = existsSync(UNDO) ? JSON.parse(readFileSync(UNDO, 'utf8')) : { items: {}, ledger: {} };
  await c.query('begin');
  let n = 0;
  for (const [id, o] of Object.entries(u.items)) n += (await c.query(`update questions set ${TCOLS.map((k, i) => `${k}=$${i + 2}`).join(', ')}, updated_at=now() where id=$1`, [id, ...TCOLS.map((k) => o[k])])).rowCount;
  const delA = (await c.query('delete from question_answers where note=$1', [NOTE_ALIAS])).rowCount;
  const rows = (await c.query(`select q.id::int,
      exists(select 1 from game_questions g where g.question_id=q.id) or exists(select 1 from answer_events e where e.question_id=q.id)
      or exists(select 1 from question_feedback f where f.question_id=q.id) or exists(select 1 from near_misses n where n.question_id=q.id)
      or exists(select 1 from play_events p where p.question_id=q.id) used
    from questions q where q.source_id='seed-gen' and q.source_ref like $1`, [`%${MARK}%`])).rows;
  let del = 0, off = 0;
  for (const r of rows) {
    if (r.used) { off += (await c.query(`update questions set is_active=false, inactive_reason='g125_undo', updated_at=now() where id=$1`, [r.id])).rowCount; continue; }
    del += (await c.query('delete from questions where id=$1', [r.id])).rowCount;
  }
  await c.query('commit');
  if (REAL && u.ledger) {
    const Lg = ledgerRead();
    for (const [id, e] of Object.entries(u.ledger)) { if (e) Lg.items[id] = e; else delete Lg.items[id]; }
    Lg.updatedAt = new Date().toISOString();
    writeFileSync(LEDGER, JSON.stringify(Lg, null, 0).replace(/\},"/g, '},\n"') + '\n');
  }
  console.log(`[${TAG} undo] 있는 카드 옛 값 ${n} · 인정 답 걷음 ${delA} · 새 카드 지움 ${del} · 끔 ${off} · 장부 ${REAL ? Object.keys(u.ledger ?? {}).length : 0}`);
  await c.end(); process.exit(0);
}

// ── 입력 ──────────────────────────────────────────────────────────────────────
const V123 = J('data/pipeline/audit/v123-newcards.json'); if (V123.done !== true) throw new Error('v123-newcards done 아님');
const VV = J('data/pipeline/audit/v123-videocards.json'); if (VV.done !== true) throw new Error('v123-videocards done 아님');
const V122 = J('data/pipeline/audit/v122-videocards.json'); if (V122.done !== true) throw new Error('v122 done 아님');
const GOTF = J('web-desk/tone/받은것/영상카드-02.json'); if (GOTF.done !== true) throw new Error('영상카드-02 done 아님');
const GOT = new Map(GOTF.items.map((x) => [x.key, x]));
const SEND = new Map(J('web-desk/tone/보낼것/영상카드-02.json').items.map((x) => [x.key, x]));
const MAT142 = new Map(J('web-desk/tone/보낼것/새재료-142.json').items.map((x) => [x.key, x]));
const LEDV = new Map(J('web-desk/vscript/영상후보.json').items.map((x) => [x.key, x]));
const VIDEO = new Set([...JSON.stringify(J('web-desk/vscript/회차.json')).matchAll(/"answer":"([^"]+)"/g)].map((x) => x[1]).map(key));

const chunkCache = new Map();
const chunk = (n) => {
  if (!chunkCache.has(n)) {
    const m = J(`web-desk/tone/보낼것/새재료-${n}.json`); if (m.done !== true) throw new Error(`새재료-${n} done 아님`);
    const cd = J(`web-desk/tone/받은것/새카드-${n}.json`); if (cd.done !== true) throw new Error(`새카드-${n} done 아님`);
    chunkCache.set(n, { mat: new Map(m.items.map((x) => [x.key, x])), card: new Map(cd.cards.map((x) => [x.key, x])) });
  }
  return chunkCache.get(n);
};
const A = [], skipped = [];
for (const r of V123.cards) {
  if (r.verdict !== 'ok') continue;
  if (SKIP.has(r.key)) { skipped.push({ key: r.key, answer: SKIP.get(r.key) }); continue; }
  const ch = chunk(r.chunk);
  const card = ch.card.get(r.key), mat = ch.mat.get(r.key);
  if (!card || !mat) throw new Error(`카드 · 재료 없음 ${r.key}`);
  if (card.status !== 'ready') throw new Error(`ready 아님 ${r.key}`);
  A.push({ key: r.key, chunk: r.chunk, card, mat, ver: r });
}
if (A.length !== 47) throw new Error(`새 카드 ${A.length} ≠ 47`);

// ── DB ────────────────────────────────────────────────────────────────────────
const Q = (await c.query(`select id::int, is_active, inactive_reason, display_answer, source_ref, ${TCOLS.join(', ')} from questions`)).rows;
const QA = (await c.query('select question_id::int qid, answer_text, note from question_answers')).rows;
const qById = new Map(Q.map((q) => [q.id, q]));
const OWN = new Map(), OWN_ACT = new Map(); // 열쇠 → Set(id) · OWN = 활성 + 꺼진(정답 게이트 · G118 그대로) · OWN_ACT = 활성만(인정 답)
const own = (s, id) => {
  const kk = key(s); if (!kk) return;
  if (!OWN.has(kk)) OWN.set(kk, new Set()); OWN.get(kk).add(id);
  if (qById.get(id)?.is_active) { if (!OWN_ACT.has(kk)) OWN_ACT.set(kk, new Set()); OWN_ACT.get(kk).add(id); }
};
const loadedRef = new Map();
for (const q of Q) { if (q.source_ref?.includes(MARK)) { loadedRef.set(q.source_ref.split(MARK)[1], q.id); continue; } own(q.display_answer, q.id); }
for (const r of QA) if (!qById.get(r.qid)?.source_ref?.includes(MARK) && r.note !== NOTE_ALIAS) own(r.answer_text, r.qid);
const VAR = new Map(); for (const x of QA) { if (!VAR.has(x.qid)) VAR.set(x.qid, []); VAR.get(x.qid).push(x.answer_text); }
const who = (ids) => [...ids].map((id) => { const q = qById.get(id); return `#${id} ${q.display_answer}${q.is_active ? '' : `(꺼짐 ${q.inactive_reason ?? ''})`}`; }).join(' · ');
const tree = (await c.query('select id::int, key, name_ko, parent_id::int, level from categories')).rows;
const byId = new Map(tree.map((r) => [r.id, r]));
const pathOf = (r) => { const p = []; for (let x = r; x; x = byId.get(x.parent_id)) p.unshift(x.name_ko); return p.join(' > '); };
const leafByPath = new Map(tree.filter((r) => r.level === 3).map((r) => [pathOf(r), r]));
const sp = (s) => String(s ?? '').replace(/\s*>\s*/g, ' > ').trim();

const out = { round: TAG, db, at: new Date().toISOString(), counts: {}, skipped, load: [], notLoaded: [], mainDiff: [], variantCut: [], warn: { assert: [], hintWarn: [], substring: [], form: [] }, video: { old: [], neu: [], alias: [], aliasSkipped: [] } };

// 이번 묶음 안 겹침(A 정답 · 인정 답 + B 새 카드 정답 · 인정 답)
const BATCH = new Map();
const addB = (s, k) => { const kk = key(s); if (!kk) return; if (!BATCH.has(kk)) BATCH.set(kk, new Set()); BATCH.get(kk).add(k); };
const vAdd = (r) => (Array.isArray(r.add) ? r.add : r.add ? [r.add] : []);
for (const t of A) for (const s of [t.card.answer, ...(t.card.also ?? []), ...(t.ver.answer?.also ?? []), ...vAdd(t.ver)]) addB(s, t.key);
for (const k of ['7-1', '7-4', '9-3', '12-2']) { const v = V122.cards[k]; for (const s of [v.answer.main, ...(v.answer.also ?? [])]) addB(s, k); }

// ── 공통 게이트 ───────────────────────────────────────────────────────────────
function gateCard({ k, ans, variants, q, h, e, grade, notVideo }) {
  const fail = [], cut = [];
  if (!isNum(ans)) {
    const hit = OWN.get(key(ans)); if (hit) fail.push(`① 정답 겹침 — ${who(hit)}`);
    const inb = [...(BATCH.get(key(ans)) ?? [])].filter((x) => x !== k); if (inb.length) fail.push(`① 묶음 안 겹침 — ${inb.join(',')}`);
  }
  variants = [...new Set(variants)].filter((v) => v && v.trim() && v !== ans);
  variants = variants.filter((v) => {
    if (key(v) === key(ans)) { cut.push({ v, why: '정답과 같은 열쇠' }); return false; }
    if ((ECHO.get(k) ?? []).includes(v)) { cut.push({ v, why: '질문 되풀이(GEN 판단)' }); return false; }
    const hit = OWN_ACT.get(key(v)); if (hit && !isNum(v)) { cut.push({ v, why: `다른 활성 카드와 겹침 ${who(hit)}` }); return false; }
    const inb = [...(BATCH.get(key(v)) ?? [])].filter((x) => x !== k); if (inb.length) { cut.push({ v, why: `묶음 안 겹침 ${inb.join(',')}` }); return false; }
    return true;
  });
  const g = checkAnswerSet(q, ans, variants, normalizeAnswer, { originalTitles: B10.get(k) ?? [] });
  if (g.blocked.some((b) => b.answer === ans)) fail.push(`② 질문에 정답이 낱말로 "${ans}"`);
  for (const b of g.blocked.filter((b) => b.answer !== ans)) cut.push({ v: b.answer, why: '질문에 낱말로 드러남' });
  for (const d of g.dropped) cut.push({ v: d.answer, why: `${d.kind} — ${d.why}` });
  for (const w of g.warned) out.warn.substring.push({ key: k, answer: w.answer });
  const cs = new Set(cut.map((x) => x.v)); variants = variants.filter((v) => !cs.has(v));
  if (!h.trim() || !e.trim()) fail.push('⑤ 힌트 · 해설 빔');
  if (h.trim()) {
    if (L(h) > 120) fail.push(`③ 힌트 ${L(h)}자 > 120`);
    let hc = checkHint({ hint: h, answer: ans, variants, question: q, explanation: e });
    const byVar = hc.block.filter((b) => b.of && b.of !== ans && variants.includes(b.of));
    if (byVar.length) {
      const d = new Set(byVar.map((b) => b.of));
      for (const v of d) cut.push({ v, why: `힌트 막힘 — 인정어 조각 "${byVar.find((b) => b.of === v).frag}"` });
      variants = variants.filter((v) => !d.has(v));
      hc = checkHint({ hint: h, answer: ans, variants, question: q, explanation: e });
    }
    if (hc.block.length) fail.push(`③ 힌트 막힘(정답 조각) ${[...new Set(hc.block.map((b) => b.frag))].join('·')}`);
    for (const w of hc.warn) out.warn.hintWarn.push({ key: k, kind: w.kind, detail: w.frag ?? w.share ?? (w.shared ?? []).join('/') });
  }
  const bc = blankCheck(q, ans); if (!bc.ok) fail.push(`④ 빈칸 ${bc.blanks} ≠ ${bc.answerLength}`);
  const lc = lengthCheck(q); if (!lc.ok) fail.push(`④ 질문 ${lc.length}자 (적재 게이트)`);
  if (L(q) > 200) fail.push(`④ 질문 ${L(q)}자 > 200`);
  if (!/까요\?\s*$/.test(q)) fail.push('④ 질문 끝이 ~까요? 아님');
  const fh = formHit(q); if (fh) fail.push(`④ 질문 형태 '${fh}'`);
  if (!(grade >= 1 && grade <= 5)) fail.push(`등급 ${grade}`);
  for (const tx of [q, e]) for (const aw of assertiveWords(tx)) out.warn.assert.push({ key: k, words: aw.words.join('·'), sentence: aw.sentence.slice(0, 70) });
  if (notVideo) { const vh = [ans, ...variants].filter((s) => VIDEO.has(key(s))); if (vh.length) fail.push(`⑥ 영상 정답과 겹침 ${vh.join('·')}`); }
  return { fail, cut, variants };
}

// ── A 새 카드 47 ──────────────────────────────────────────────────────────────
const planA = [];
for (const t of A) {
  const { card: cd, mat: m, ver: r } = t;
  const ans = cd.answer;
  const mid = tree.find((x) => x.level === 2 && x.name_ko === m.mid && byId.get(x.parent_id)?.name_ko === m.major);
  const leaf = tree.find((x) => x.level === 3 && x.parent_id === mid?.id && x.name_ko === m.sub);
  const g = gateCard({ k: t.key, ans, variants: [...(cd.also ?? []), ...(r.answer?.also ?? []), ...vAdd(r)], q: cd.question, h: cd.hint ?? '', e: cd.explanation ?? '', grade: r.grade, notVideo: true });
  if (!leaf) g.fail.push(`분류 없음 ${m.major} > ${m.mid} > ${m.sub}`);
  if (r.answer?.main && r.answer.main !== ans) out.mainDiff.push({ key: t.key, card: ans, v123: r.answer.main, material: m.answer });
  if (g.cut.length) out.variantCut.push({ key: t.key, answer: ans, cut: g.cut });
  if (g.fail.length) { out.notLoaded.push({ key: t.key, answer: ans, why: g.fail.join(' / ') }); continue; }
  const already = loadedRef.get(t.key) ?? null;
  planA.push({ key: t.key, already, chunk: t.chunk, ref: `${leaf.key.slice(3).replace('#', '/')}${MARK}${t.key}`, answer: ans, variants: g.variants, grade: r.grade, worth: r.worth, leafId: leaf.id, cat: pathOf(leaf), question: cd.question, hint: cd.hint, explanation: cd.explanation, ver: r, mat: m });
}
out.load = planA.map((p) => ({ key: p.key, id: p.already ?? undefined, answer: p.answer, grade: p.grade, worth: p.worth, cat: p.cat, variants: p.variants }));

// ── B 영상카드-02 ─────────────────────────────────────────────────────────────
const oldTodo = [], aliasTodo = [], planB = [];
for (const [k, vv] of Object.entries(VV.cards)) {
  const s = SEND.get(k), g = GOT.get(k), v2 = V122.cards[k];
  if (!s || !g || !v2) throw new Error(`영상카드-02 입력 없음 ${k}`);
  if (vv.verdict !== 'ok') { out.notLoaded.push({ key: k, why: `V123 ${vv.verdict}` }); continue; }
  const gv = k === '9-3' ? { grade: vv.grade, gradeWhy: vv.gradeWhy, worth: vv.worth, worthKind: vv.worthKind, worthWhy: vv.worthWhy, sv: 'v123', by: 'V123' } : { grade: v2.grade, gradeWhy: v2.gradeWhy, worth: v2.worth, worthKind: v2.worthKind, worthWhy: v2.worthWhy, sv: 'v122', by: 'V122' };
  const neu = { q: g.question, hint: g.hint ?? '', exp: g.exp ?? g.explanation ?? '' };
  if (s.cardId != null) {
    // 있는 카드 — 실 id 그대로(dev 도 같은 id · 정답으로 확인)
    const r = qById.get(s.cardId);
    if (!r?.is_active || r.display_answer !== s.answer) { out.notLoaded.push({ key: k, id: s.cardId, why: `활성 아님 · 정답 다름(${r?.display_answer})` }); continue; }
    const cur = { q: r.question_text, hint: r.general_hint ?? '', exp: r.explanation ?? '' };
    const sent = { q: s.card.question, hint: s.card.hint ?? '', exp: s.card.explanation ?? '' };
    const keep = new Set((g.keep ?? []).map((x) => (x === 'explanation' ? 'exp' : x === 'question' ? 'q' : x)));
    if (g.skip) for (const f of ['q', 'hint', 'exp']) keep.add(f);
    const fixed = { ...sent }; for (const f of ['q', 'hint', 'exp']) if (!keep.has(f)) fixed[f] = neu[f];
    const ch = ['q', 'hint', 'exp'].filter((f) => fixed[f] !== cur[f]);
    const drift = ['q', 'hint', 'exp'].filter((f) => cur[f] !== sent[f] && cur[f] !== fixed[f]);
    if (drift.length && REAL) { out.notLoaded.push({ key: k, id: r.id, why: `지금 DB 글이 보낸 card 와 다름(${drift.join('·')})` }); continue; }
    const vars = (VAR.get(r.id) ?? []).filter((x) => x !== r.display_answer);
    const fail = [];
    if (fixed.hint.trim()) {
      const hc = checkHint({ hint: fixed.hint, answer: r.display_answer, variants: vars, question: fixed.q, explanation: fixed.exp });
      if (hc.block.length) fail.push(`③ 힌트 막힘 ${[...new Set(hc.block.map((b) => b.frag))].join('·')}`);
      for (const w of hc.warn) out.warn.hintWarn.push({ key: k, kind: w.kind, detail: w.frag ?? w.share ?? (w.shared ?? []).join('/') });
    }
    if (ch.includes('q')) {
      const ga = checkAnswerSet(fixed.q, r.display_answer, vars, normalizeAnswer, {}); if (ga.blocked.length) fail.push('② 질문에 정답');
      const bc = blankCheck(fixed.q, r.display_answer); if (!bc.ok) fail.push('④ 빈칸');
      if (!/까요\?\s*$/.test(fixed.q)) fail.push('④ ~까요? 아님');
    }
    if (!(gv.grade >= 1 && gv.grade <= 5)) fail.push('등급 없음');
    if (fail.length) { out.notLoaded.push({ key: k, id: r.id, why: fail.join(' / ') }); continue; }
    const after = {}; for (const f of ['q', 'hint', 'exp']) if (fixed[f] !== cur[f]) after[FIELD[f]] = fixed[f];
    Object.assign(after, { difficulty_score: gv.grade, difficulty: band(gv.grade), difficulty_why: `${gv.gradeWhy} — ${gv.by} · ${TAG}`, score_version: gv.sv, worth: gv.worth, worth_why: `${gv.worthKind} — ${gv.worthWhy}` });
    const same = Object.entries(after).every(([x, val]) => r[x] === val);
    oldTodo.push({ id: r.id, key: k, same, after, before: Object.fromEntries(TCOLS.map((x) => [x, r[x]])), led: { id: r.id, question: fixed.q, grade: gv.grade, worth: gv.worth, at: `${TAG}(${gv.by})` } });
    out.video.old.push({ key: k, id: r.id, answer: r.display_answer, changed: ['q', 'hint', 'exp'].filter((f) => fixed[f] !== sent[f]), devDrift: drift.length ? drift : undefined, grade: `${r.difficulty_score} → ${gv.grade}`, worth: `${r.worth} → ${gv.worth}`, same: same || undefined });
    // 영상 정답 → 인정 답(없을 때만)
    const va = LEDV.get(k)?.answer ?? s.answer;
    if (key(va) !== key(r.display_answer) && !vars.some((y) => key(y) === key(va))) {
      const hit = [...(OWN_ACT.get(key(va)) ?? [])].filter((id) => id !== r.id);
      if (hit.length) out.video.aliasSkipped.push({ key: k, v: va, why: `다른 카드 ${who(hit)}` });
      else { aliasTodo.push({ id: r.id, v: va }); out.video.alias.push({ key: k, id: r.id, v: va }); }
    }
    continue;
  }
  // 새 카드
  const mk = String(s.material ?? '').split('#')[1]; const m = MAT142.get(mk);
  if (!m) throw new Error(`재료 없음 ${k} ${s.material}`);
  const ans = v2.answer?.main?.trim() || s.answer;
  let leaf = leafByPath.get(sp(v2.leaf)); let leafFrom = 'V122 leaf';
  if (!leaf && m.sub) { leaf = leafByPath.get(`${m.major} > ${m.mid} > ${m.sub}`); leafFrom = '재료 sub'; }
  const gg = gateCard({ k, ans, variants: [...(v2.answer?.also ?? []), ...(ans !== s.answer ? [s.answer] : [])], q: neu.q, h: neu.hint, e: neu.exp, grade: gv.grade, notVideo: false });
  if (!leaf) gg.fail.push(`분류 없음 ${v2.leaf}`);
  if (gg.cut.length) out.variantCut.push({ key: k, answer: ans, cut: gg.cut });
  if (gg.fail.length) { out.notLoaded.push({ key: k, answer: ans, why: gg.fail.join(' / ') }); continue; }
  if (k === '9-3' && !gg.variants.some((x) => key(x) === key('물곰'))) gg.variants.push('물곰');
  planB.push({ key: k, mk, already: loadedRef.get(mk) ?? null, ref: `${leaf.key.slice(3).replace('#', '/')}${MARK}${mk}`, answer: ans, variants: gg.variants, leafId: leaf.id, cat: pathOf(leaf), leafFrom, question: neu.q, hint: neu.hint, explanation: neu.exp, gv, m, s, vv, v2 });
  out.video.neu.push({ key: k, mk, id: loadedRef.get(mk) ?? undefined, answer: ans, grade: gv.grade, worth: gv.worth, by: gv.by, cat: pathOf(leaf), variants: gg.variants });
}

const WA = planA.filter((p) => !p.already), WB = planB.filter((p) => !p.already), WO = oldTodo.filter((t) => !t.same);
out.counts = { v123ok: V123.cards.filter((x) => x.verdict === 'ok').length, skipped: skipped.length, newPlanned: planA.length, newToWrite: WA.length, notLoaded: out.notLoaded.length, variantRows: planA.reduce((s, p) => s + p.variants.length, 0), variantCut: out.variantCut.reduce((s, x) => s + x.cut.length, 0), mainDiff: out.mainDiff.length, videoOld: oldTodo.length, videoOldToWrite: WO.length, videoNew: planB.length, videoNewToWrite: WB.length, videoAlias: aliasTodo.length };
const PLAN = AUD(`g125-plan-${db}.json`);
const prevIds = existsSync(PLAN) ? (JSON.parse(readFileSync(PLAN, 'utf8')).ids ?? {}) : {};
out.ids = prevIds;
writeFileSync(PLAN, JSON.stringify(out, null, 1) + '\n');
console.log(`[${TAG}] ${JSON.stringify(out.counts)} → audit/g125-plan-${db}.json`);
for (const x of out.notLoaded) console.log(`  ✗ ${x.key} ${x.answer ?? ''}: ${x.why}`);
for (const x of out.mainDiff) console.log(`  정답 표기 다름 ${x.key} 카드 "${x.card}" · V123 "${x.v123}"`);
for (const x of out.variantCut) for (const y of x.cut) console.log(`  인정 답 뺌 ${x.key} ${x.answer} ← ${y.v}: ${y.why}`);
for (const x of out.video.old) console.log(`  영상 있는 ${x.key} #${x.id} ${x.answer} 바뀜 ${x.changed.join('·')} 등급 ${x.grade} 알가치 ${x.worth}${x.devDrift ? ' (dev 글 달랐음 ' + x.devDrift.join('·') + ')' : ''}${x.same ? ' (이미 실림)' : ''}`);
for (const x of out.video.neu) console.log(`  영상 새 ${x.key} ${x.mk} ${x.answer} g${x.grade} w${x.worth}(${x.by}) ${x.cat} [${x.variants.join(',')}]`);
for (const x of out.video.alias) console.log(`  영상 인정 답 + ${x.key} #${x.id} ← ${x.v}`);
if (mode !== 'apply' || (!WA.length && !WB.length && !WO.length && !aliasTodo.length)) { console.log(mode === 'apply' ? `[${TAG}] 실을 것 없음` : `[${TAG}] 확인만 — 쓰려면 --apply`); await c.end(); process.exit(0); }

// ── 쓰기(한 트랜잭션) ─────────────────────────────────────────────────────────
const at = await guardNoOpenGames(c, TAG);
const undo = existsSync(UNDO) ? JSON.parse(readFileSync(UNDO, 'utf8')) : { round: TAG, db, note: 'g125-apply.mjs --undo', items: {}, ledger: {} };
for (const t of WO) if (!undo.items[t.id]) undo.items[t.id] = t.before;
writeFileSync(UNDO, JSON.stringify(undo, null, 1) + '\n');
const ids = {};
const insQ = async (p, sv, gradeWhy, worthWhy, ver) => {
  const id = (await c.query(
    `insert into questions (question_type, question_text, display_answer, hint_answer, answer_lang, category_id, difficulty, explanation,
       source_id, source_ref, license, status, is_active, approved_at, difficulty_score, difficulty_why, score_version, scored_at, general_hint, general_hint_version, worth, worth_why)
     values ('short_answer',$1,$2,$2,'ko',$3,$4,$5,'seed-gen',$6,null,'approved',true,now(),$7,$8,$9,now(),$10,'card-v1',$11,$12) returning id::int`,
    [p.question, p.answer, p.leafId, band(ver.grade), p.explanation, p.ref, ver.grade, gradeWhy, sv, p.hint, ver.worth, worthWhy])).rows[0].id;
  await c.query(`insert into question_answers (question_id, answer_text, answer_norm, is_primary, note) values ($1,$2,$3,true,$4)`, [id, p.answer, normalizeAnswer(p.answer), `${TAG} 정답`]);
  for (const v of p.variants) await c.query(`insert into question_answers (question_id, answer_text, answer_norm, is_primary, note) values ($1,$2,$3,false,$4) on conflict do nothing`, [id, v, normalizeAnswer(v), (B10.get(p.key) ?? []).includes(v) ? `B10 원제·상표 영문 표기 (${TAG})` : `${TAG} 인정어`]);
  return id;
};
await c.query('begin');
try {
  for (const p of WA) {
    const r = p.ver;
    const id = await insQ(p, 'v123', `${r.gradeWhy} — V123 · ${TAG}`, `${r.worthKind} — ${r.worthWhy}`, r);
    ids[p.key] = id;
    await c.query(`insert into review_queue (question_id, ai_model, ai_confidence, ai_flags, backcheck_answer, backcheck_result, rule_flags, reviewer_note, reviewed_at)
       values ($1,$2,null,$3,$4,$5,$6,$7, now()) on conflict (question_id) do nothing`,
      [id, 'gpt(Codex) 카드 · Claude V123 사실 확인',
        JSON.stringify({ v123: { verdict: r.verdict, blind: r.blind, blindAnswer: r.blindAnswer, add: r.add, claims: (r.claims ?? []).length, wikiOnlyBone: r.wikiOnlyBone ?? null }, material: `새재료-${p.chunk}`, key: p.key }),
        r.blindAnswer ?? null, r.blindClass === 'match' ? 'pass' : r.add ? 'ambiguous' : 'mismatch',
        JSON.stringify({ round: 'g125' }), `${TAG} 새 카드 ${p.key} · 재료 새재료-${p.chunk} · 카드 새카드-${p.chunk} · 사실 확인 V123 ok`]);
  }
  for (const p of WB) {
    const id = await insQ(p, p.gv.sv, `${p.gv.gradeWhy} — ${p.gv.by} · ${TAG}`, `${p.gv.worthKind} — ${p.gv.worthWhy}`, p.gv);
    ids[p.key] = id;
    await c.query(`insert into review_queue (question_id, ai_model, ai_confidence, ai_flags, backcheck_answer, backcheck_result, rule_flags, reviewer_note, reviewed_at)
       values ($1,$2,null,$3,$4,$5,$6,$7, now()) on conflict (question_id) do nothing`,
      [id, 'gpt(Codex) 영상카드-02 · Claude V122 · V123',
        JSON.stringify({ v123: { verdict: p.vv.verdict }, v122: { blind: p.v2.blind, blindAnswer: p.v2.blindAnswer }, key: p.key, material: `새재료-142#${p.mk}` }),
        p.v2.blindAnswer ?? null, p.v2.blind === 'match' ? 'pass' : 'ambiguous', JSON.stringify({ round: 'g125', leafFrom: p.leafFrom }),
        `${TAG} 새 카드 ${p.mk}(영상 ${p.key}) · 재료 새재료-142 · gpt 영상카드-02 → V123 ok`]);
  }
  let n = 0;
  for (const t of WO) {
    const ks = Object.keys(t.after);
    n += (await c.query(`update questions set ${ks.map((x, i) => `${x}=$${i + 2}`).join(', ')}, scored_at=now(), updated_at=now() where id=$1 and is_active`, [t.id, ...ks.map((x) => t.after[x])])).rowCount;
  }
  if (n !== WO.length) throw new Error(`있는 카드 쓴 수 ${n}/${WO.length}`);
  for (const x of aliasTodo) await c.query(`insert into question_answers (question_id, answer_text, answer_norm, is_primary, note) values ($1,$2,$3,false,$4) on conflict do nothing`, [x.id, x.v, normalizeAnswer(x.v), NOTE_ALIAS]);
  await c.query('commit');
} catch (err) { await c.query('rollback'); console.error(`★ 되돌렸다 — ${err.message}`); await c.end(); process.exit(1); }
console.log(`[${TAG}] 썼다 — 새 카드 ${WA.length} · 영상 새 카드 ${WB.length} · 영상 있는 카드 ${WO.length} · 영상 인정 답 ${aliasTodo.length} · ${at}`);

// 출처 파일(두 DB id 함께)
const SRC = AUD('g125-sources.json');
const src = existsSync(SRC) ? JSON.parse(readFileSync(SRC, 'utf8')) : { round: TAG, note: '새 카드 출처 — 재료(새재료-NNN · 142)의 core · story · hintIdea (+ 영상카드-02 webFacts) · ids = DB 별 문항 id', items: {} };
for (const p of [...WA, ...WB]) {
  const m = p.mat ?? p.m, sk = p.mk ?? p.key;
  const web = p.s?.webFacts ?? null;
  const it = (src.items[sk] ??= { answer: p.answer, video: p.mk ? p.key : undefined, ids: {}, core: m.core, story: m.story, hintIdea: m.hintIdea ?? null, web });
  it.ids[db] = ids[p.key];
  it.urls = [...new Set([m.core?.url, ...(m.story ?? []).map((s) => s.url), m.hintIdea?.url, ...(Array.isArray(web) ? web.map((w) => w.url) : [])].filter(Boolean))];
}
writeFileSync(SRC, JSON.stringify(src, null, 1) + '\n');
// 등급 장부(실 DB 만)
if (REAL) {
  const Lg0 = ledgerRead().items;
  const rows = [...WA.map((p) => ({ id: ids[p.key], question: p.question, grade: p.grade, worth: p.worth, at: TAG })),
    ...WB.map((p) => ({ id: ids[p.key], question: p.question, grade: p.gv.grade, worth: p.gv.worth, at: `${TAG}(${p.gv.by})` })),
    ...WO.map((t) => t.led)];
  for (const l of rows) if (!(String(l.id) in undo.ledger)) undo.ledger[String(l.id)] = Lg0[String(l.id)] ?? null;
  console.log(`[${TAG}] 등급 장부 ${ledgerPut(rows, 'quizweb')}줄`);
}
undo.writtenAt = at;
writeFileSync(UNDO, JSON.stringify(undo, null, 1) + '\n');
const plan = JSON.parse(readFileSync(PLAN, 'utf8'));
plan.ids = { ...prevIds, ...ids }; plan.writtenAt = at;
writeFileSync(PLAN, JSON.stringify(plan, null, 1) + '\n');
await c.end();
