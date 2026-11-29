#!/usr/bin/env node
// =============================================================================
// G124 — 영상 글 카드 싣기(V122 ok 만 · 실 DB quizweb 만)
//   판정 = data/pipeline/audit/v122-videocards.json(done) · gpt 글 = web-desk/tone/받은것/영상카드-01.json
//   보낸 것 = web-desk/tone/보낼것/영상카드-01.json(card = 묶음을 만들 때의 실 DB 글) · 재료 = 보낼것/새재료-142.json
//   · 있는 카드(cardId): 질문 · 힌트 · 해설을 gpt 글로 — gpt keep/skip ∪ V122 keep 칸은 지금 DB 글 그대로
//       지금 DB 글이 보낸 card 와 다르면 싣지 않는다 · 바뀐 칸이 있으면 V122 grade · worth 를 같이(없으면 안 싣는다)
//       정답 · 인정 답은 안 바꾼다 — 영상 정답이 인정 답에 없으면(또는 V122 add) 인정 답에 더한다(note '#g124')
//   · 새 카드(cardId null · n7630~n7640): g121 새 카드 꼴 · 정답 = V122 answer.main(없으면 묶음 정답) · 인정 답 = V122 answer.also
//       분류 = V122 leaf("대 > 중 > 소") — 없거나 안 맞으면 재료 major > mid 의 소분류 이름으로 · 그래도 없으면 안 싣는다
//   · 넓이가 다른 장(#4848 안전띠 · #8714 캣츠아이)은 건드리지 않는다(설계 확인) · 이모지 카드(also)는 건드리지 않는다
//   사용 node scripts/g124-apply.mjs [--apply | --undo]   (기본 = 확인만 · 계획 audit/g124-plan-quizweb.json)
//   ★ 멱등 · 되돌리기 audit/g124-undo-quizweb.json · --undo = 옛 글 · 등급 + 인정 답(#g124) 걷기 + 새 카드(#g124-) 지우기/끄기 + 장부 옛 줄
// =============================================================================
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { normalizeAnswer } from '../shared/dist/index.js';
import { ROOT, guardNoOpenGames } from './g023-common.mjs';
import { checkAnswerSet } from '../pipeline/lib/answer-rules.mjs';
import { checkHint } from './hint-check.mjs';
import { blankCheck, lengthCheck } from '../pipeline/lib/question-checks.mjs';
import { formHit } from './form-scan.mjs';
import { ledgerPut, ledgerRead, LEDGER } from './grade-ledger.mjs';

try { process.loadEnvFile?.(path.join(ROOT, '.env')); } catch { /* 기본값 */ }
const a = process.argv.slice(2);
const mode = a.includes('--undo') ? 'undo' : a.includes('--apply') ? 'apply' : 'dry';
const dbName = 'quizweb';
const TAG = 'G124';
const NOTE = 'G124 인정어(영상 정답) #g124';
const MARK = '#g124-';
const SV = 'v122';
const AUD = (f) => path.join(ROOT, 'data/pipeline/audit', f);
const J = (f) => JSON.parse(readFileSync(path.join(ROOT, f), 'utf8').replace(/^﻿/, ''));
const key = (s) => normalizeAnswer(s).replace(/[^\p{L}\p{N}]/gu, '');
const L = (s) => [...(s ?? '')].length;
const band = (g) => (g <= 2 ? 'easy' : g === 3 ? 'medium' : 'hard');
const FIELD = { q: 'question_text', hint: 'general_hint', exp: 'explanation' };
const DESIGN = new Set([4848, 8714]); // 카드 ↔ 영상 대상 넓이가 다름 — 설계가 찬종과 정한다

const V = J(a.includes('--v') ? a[a.indexOf('--v') + 1] : 'data/pipeline/audit/v122-videocards.json'); // --v = 시험용 판정 파일(확인만)
if (a.includes('--v') && mode !== 'dry') throw new Error('--v 는 확인만');
if (V.done !== true) { console.log('V122 기다림'); process.exit(0); }
const SEND = new Map(J('web-desk/tone/보낼것/영상카드-01.json').items.map((x) => [x.key, x]));
const GOTF = J('web-desk/tone/받은것/영상카드-01.json'); if (GOTF.done !== true) throw new Error('받은것 done 아님');
const GOT = new Map(GOTF.items.map((x) => [x.key, x]));
const MAT = new Map(J('web-desk/tone/보낼것/새재료-142.json').items.map((x) => [x.key, x]));
const WEBOF = (k) => Object.entries(V.web ?? {}).filter(([n]) => n.startsWith(k + ' ')).map(([n, w]) => ({ what: n, ...w }));
const LEDV = new Map(J('web-desk/vscript/영상후보.json').items.map((x) => [x.key, x]));

const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
await c.connect();
if (new URL(process.env.DATABASE_URL).pathname !== '/quizweb') throw new Error('실 DB 가 아님');
console.log(`[${TAG}] DB ${dbName} · ${mode}`);
const UNDO = AUD(`g124-undo-${dbName}.json`);
const TCOLS = ['question_text', 'general_hint', 'explanation', 'difficulty_score', 'difficulty', 'difficulty_why', 'score_version', 'scored_at', 'worth', 'worth_why'];

// ── 되돌리기 ──────────────────────────────────────────────────────────────────
if (mode === 'undo') {
  await guardNoOpenGames(c, `${TAG} undo`);
  const u = J(path.relative(ROOT, UNDO));
  await c.query('begin');
  let n = 0;
  for (const [id, o] of Object.entries(u.items)) n += (await c.query(`update questions set ${TCOLS.map((k, i) => `${k}=$${i + 2}`).join(', ')}, updated_at=now() where id=$1`, [id, ...TCOLS.map((k) => o[k])])).rowCount;
  const del = (await c.query('delete from question_answers where note=$1', [NOTE])).rowCount;
  const rows = (await c.query(`select q.id::int,
      exists(select 1 from game_questions g where g.question_id=q.id) or exists(select 1 from answer_events e where e.question_id=q.id)
      or exists(select 1 from question_feedback f where f.question_id=q.id) or exists(select 1 from near_misses n where n.question_id=q.id)
      or exists(select 1 from play_events p where p.question_id=q.id) used
    from questions q where q.source_id='seed-gen' and q.source_ref like $1`, [`%${MARK}%`])).rows;
  let delQ = 0, off = 0;
  for (const r of rows) {
    if (r.used) { off += (await c.query(`update questions set is_active=false, inactive_reason='g124_undo', updated_at=now() where id=$1`, [r.id])).rowCount; continue; }
    delQ += (await c.query('delete from questions where id=$1', [r.id])).rowCount;
  }
  await c.query('commit');
  if (u.ledger) {
    const Lg = ledgerRead();
    for (const [id, e] of Object.entries(u.ledger)) { if (e) Lg.items[id] = e; else delete Lg.items[id]; }
    Lg.updatedAt = new Date().toISOString();
    writeFileSync(LEDGER, JSON.stringify(Lg, null, 0).replace(/\},"/g, '},\n"') + '\n');
  }
  console.log(`[${TAG} undo] 옛 값 ${n}행 · 인정 답 걷음 ${del} · 새 카드 지움 ${delQ} · 끔 ${off} · 장부 ${Object.keys(u.ledger ?? {}).length}`);
  await c.end(); process.exit(0);
}

// ── DB ────────────────────────────────────────────────────────────────────────
const COLS = `id::int, source_ref, is_active, display_answer, ${TCOLS.join(', ')}`;
const all = new Map((await c.query(`select ${COLS} from questions`)).rows.map((r) => [r.id, r]));
const QA = (await c.query('select question_id::int qid, answer_text, is_primary, note from question_answers')).rows;
const VAR = new Map(); for (const x of QA) { if (!VAR.has(x.qid)) VAR.set(x.qid, []); VAR.get(x.qid).push(x); }
const varsOf = (id, ans) => [...new Set((VAR.get(id) ?? []).map((x) => x.answer_text).filter((s) => s !== ans))];
const OWN = new Map(); const own = (s, id) => { const k = key(s); if (!k) return; if (!OWN.has(k)) OWN.set(k, new Set()); OWN.get(k).add(id); };
const loadedRef = new Map();
for (const q of all.values()) { if (q.source_ref?.includes(MARK)) { loadedRef.set(q.source_ref.split(MARK)[1], q.id); continue; } own(q.display_answer, q.id); }
for (const x of QA) if (x.note !== NOTE && !all.get(x.qid)?.source_ref?.includes(MARK)) own(x.answer_text, x.qid);
const who = (ids) => [...ids].map((id) => { const q = all.get(id); return `#${id} ${q?.display_answer}${q?.is_active ? '' : '(꺼짐)'}`; }).join(' · ');
const tree = (await c.query('select id::int, key, name_ko, parent_id::int, level from categories')).rows;
const byId = new Map(tree.map((r) => [r.id, r]));
const pathOf = (r) => { const p = []; for (let x = r; x; x = byId.get(x.parent_id)) p.unshift(x.name_ko); return p.join(' > '); };
const leafByPath = new Map(tree.filter((r) => r.level === 3).map((r) => [pathOf(r), r]));
const sp = (s) => String(s ?? '').replace(/\s*>\s*/g, ' > ').trim();

const qGate = (q, ans, isVideoQ) => {
  const f = [], w = [];
  const bc = blankCheck(q, ans); if (!bc.ok) f.push(`④ 빈칸 ${bc.blanks} ≠ ${bc.answerLength}`);
  const lc = lengthCheck(q); if (!lc.ok) f.push(`④ 질문 ${lc.length}자`);
  if (L(q) > 200) f.push(`④ 질문 ${L(q)}자 > 200`);
  if (!/까요\?\s*$/.test(q)) f.push('④ 질문 끝이 ~까요? 아님');
  const fh = formHit(q); if (fh) (isVideoQ ? w : f).push(`④ 질문 형태 '${fh}'${isVideoQ ? '(영상 질문 그대로 · V122 ok — 경고만)' : ''}`);
  return { f, w };
};

const out = { round: TAG, db: dbName, at: new Date().toISOString(), counts: {}, rows: [], notLoaded: [], warn: [], alias: { add: [], skipped: [] }, newCards: [], skippedVerdict: {}, design: [] };
const todo = [], aliasTodo = [], newPlan = [];

for (const [k, v] of Object.entries(V.cards)) {
  const s = SEND.get(k), g = GOT.get(k);
  if (!s || !g) throw new Error(`보낸 것 · 받은 것 없음 ${k}`);
  const row = { key: k, answer: s.answer, cardId: s.cardId, verdict: v.verdict, grade: v.grade, worth: v.worth };
  out.rows.push(row);
  if (s.cardId != null && DESIGN.has(s.cardId)) { row.state = '설계 확인'; out.design.push({ key: k, cardId: s.cardId }); continue; }
  if (v.verdict !== 'ok') { row.state = v.verdict; out.skippedVerdict[v.verdict] = (out.skippedVerdict[v.verdict] ?? 0) + 1; continue; }
  const videoAns = LEDV.get(k)?.answer ?? s.answer;
  if (s.cardId != null) {
    // ── 있는 카드 ──
    const r = all.get(s.cardId);
    if (!r?.is_active) { row.state = '못 실음'; out.notLoaded.push({ key: k, id: s.cardId, why: '지금 활성 아님' }); continue; }
    const cd = s.card;
    const cur = { q: r.question_text, hint: r.general_hint ?? '', exp: r.explanation ?? '' };
    const sent = { q: cd.question, hint: cd.hint ?? '', exp: cd.explanation ?? '' };
    const keep = new Set([...(g.keep ?? []), ...(v.keep ?? [])].map((x) => (x === 'explanation' ? 'exp' : x === 'question' ? 'q' : x)));
    if (g.skip) for (const f of ['q', 'hint', 'exp']) keep.add(f);
    const neu = { q: g.question, hint: g.hint ?? '', exp: g.exp ?? g.explanation ?? '' };
    const fixed = { ...sent }; for (const f of ['q', 'hint', 'exp']) if (!keep.has(f)) fixed[f] = neu[f];
    const ch = ['q', 'hint', 'exp'].filter((f) => fixed[f] !== sent[f]);
    const already = ['q', 'hint', 'exp'].every((f) => cur[f] === fixed[f]);
    if (!already && ['q', 'hint', 'exp'].some((f) => cur[f] !== sent[f])) {
      row.state = '못 실음'; out.notLoaded.push({ key: k, id: s.cardId, why: `지금 DB 글이 보낸 card 와 다름(${['q', 'hint', 'exp'].filter((f) => cur[f] !== sent[f]).join('·')})` }); continue;
    }
    const ans = r.display_answer, vars = varsOf(r.id, ans);
    const fail = [];
    for (const f of ch) if (!String(fixed[f] ?? '').trim()) fail.push(`⑤ ${f} 빔`);
    if (fixed.hint.trim() && ch.length) {
      const hc = checkHint({ hint: fixed.hint, answer: ans, variants: vars, question: fixed.q, explanation: fixed.exp });
      if (hc.block.length) fail.push(`③ 힌트 막힘 ${[...new Set(hc.block.map((b) => b.frag))].join('·')}`);
      if (L(fixed.hint) > 120) fail.push(`③ 힌트 ${L(fixed.hint)}자 > 120`);
      for (const w of hc.warn) out.warn.push({ key: k, kind: `hint-${w.kind}`, detail: w.frag ?? w.share ?? (w.shared ?? []).join('/') });
    }
    if (ch.includes('q')) {
      const ga = checkAnswerSet(fixed.q, ans, vars, normalizeAnswer, {});
      if (ga.blocked.length) fail.push(`② 질문에 정답 드러남 ${ga.blocked.map((b) => b.answer).join('·')}`);
      const qg = qGate(fixed.q, ans, fixed.q === s.video?.question);
      fail.push(...qg.f); for (const w of qg.w) out.warn.push({ key: k, kind: 'form', detail: w });
    }
    if (ch.length && !(v.grade >= 1 && v.grade <= 5)) fail.push('글 바뀜 · V122 등급 없음');
    if (fail.length) { row.state = '못 실음'; out.notLoaded.push({ key: k, id: s.cardId, answer: ans, why: fail.join(' / '), gate: true }); continue; }
    const before = Object.fromEntries(TCOLS.map((x) => [x, r[x]]));
    const after = {};
    for (const f of ch) after[FIELD[f]] = fixed[f];
    let led = null;
    if (ch.length) {
      Object.assign(after, { difficulty_score: v.grade, difficulty: band(v.grade), difficulty_why: `${v.gradeWhy} — V122 · ${TAG}`, score_version: SV, worth: v.worth, worth_why: `${v.worthKind} — ${v.worthWhy}` });
      led = { id: r.id, question: fixed.q, grade: v.grade, worth: v.worth, at: 'V122' };
    }
    const same = Object.entries(after).every(([x, val]) => r[x] === val);
    todo.push({ id: r.id, key: k, ch, keep: [...keep], before, after, same, led, wasGrade: r.difficulty_score, wasWorth: r.worth });
    Object.assign(row, { state: ch.length ? '실음' : '실음(글 그대로)', ch, keep: [...keep], wasGrade: r.difficulty_score, wasWorth: r.worth });
    // 영상 정답 → 인정 답
    // 영상 정답만(브리프: 정답 · 인정 답은 바꾸지 않는다 — 영상 정답이 인정 답에 없을 때만 더한다) · 비교는 normalizeAnswer(느낌표 등은 안 지운다 — V122 4-4)
    const nn = (x) => normalizeAnswer(x);
    const want = [videoAns].filter((x) => x && nn(x) !== nn(ans) && !vars.some((y) => nn(y) === nn(x)));
    if (v.add && v.blindAnswer && nn(v.blindAnswer) !== nn(videoAns) && !want.includes(v.blindAnswer) && ![ans, ...vars].some((y) => nn(y) === nn(v.blindAnswer))) out.alias.skipped.push({ key: k, id: r.id, v: v.blindAnswer, why: 'V122 add(블라인드 표기) — 영상 정답이 아니어서 이번엔 안 넣음(설계가 볼 것)' });
    for (const x of want) {
      const hit = [...(OWN.get(key(x)) ?? [])].filter((id) => id !== r.id && !(all.get(id)?.display_answer && LEDV.get(k)?.also?.includes(id))); // 이모지 짝(also)은 겹침으로 안 본다
      let why = null;
      if (hit.length) why = `다른 카드와 겹침 ${who(hit)}`;
      else if (key(fixed.q).includes(key(x))) why = '질문에 드러남';
      else if (fixed.hint.trim()) {
        const h1 = checkHint({ hint: fixed.hint, answer: ans, variants: [...vars, x], question: fixed.q, explanation: fixed.exp });
        const h0 = checkHint({ hint: fixed.hint, answer: ans, variants: vars, question: fixed.q, explanation: fixed.exp });
        if (h1.block.length > h0.block.length) why = `힌트 막힘 ${h1.block.map((b) => b.frag).join('·')}`;
      }
      if (why) out.alias.skipped.push({ key: k, id: r.id, v: x, why });
      else { aliasTodo.push({ id: r.id, key: k, v: x }); out.alias.add.push({ key: k, id: r.id, answer: ans, v: x }); }
    }
    continue;
  }
  // ── 새 카드 ──
  const mk = String(s.material ?? '').split('#')[1]; const m = MAT.get(mk);
  if (!m) throw new Error(`재료 없음 ${k} ${s.material}`);
  const ans = v.answer?.main?.trim() || s.answer;
  const q = g.question, h = g.hint ?? '', e = g.exp ?? g.explanation ?? '';
  const fail = [];
  const hit = OWN.get(key(ans)); if (hit) fail.push(`① 정답 겹침 ${who(hit)}`);
  let leaf = leafByPath.get(sp(v.leaf));
  let leafFrom = 'V122';
  if (!leaf && v.leaf) { const nm = sp(v.leaf).split(' > ').pop(); leaf = leafByPath.get(`${m.major} > ${m.mid} > ${nm}`); leafFrom = 'V122 소분류 이름 + 재료 대 · 중'; }
  if (!leaf && m.sub) { leaf = leafByPath.get(`${m.major} > ${m.mid} > ${m.sub}`); leafFrom = '재료 sub'; }
  if (!leaf) fail.push(`분류 없음 V122 "${v.leaf}" · 재료 ${m.major} > ${m.mid} > ${m.sub ?? ''}`);
  let variants = [...new Set([...(v.answer?.also ?? m.also ?? []), ...(ans !== s.answer ? [s.answer] : [])])].filter((x) => x && x.trim() && x !== ans);
  const cut = [];
  if (k === '10-4' && variants.includes('하디-라마누잔 수')) { variants = variants.filter((x) => x !== '하디-라마누잔 수'); cut.push({ v: '하디-라마누잔 수', why: 'V122 special: 인정 답에서 뺀다(힌트 "하디" 조각 · 사전 · 위키에 없음)' }); }
  variants = variants.filter((x) => {
    if (key(x) === key(ans)) { cut.push({ v: x, why: '정답과 같은 열쇠' }); return false; }
    const hh = OWN.get(key(x)); if (hh) { cut.push({ v: x, why: `다른 문항과 겹침 ${who(hh)}` }); return false; }
    return true;
  });
  const ga = checkAnswerSet(q, ans, variants, normalizeAnswer, {});
  if (ga.blocked.some((b) => b.answer === ans)) fail.push(`② 질문에 정답 "${ans}"`);
  for (const b of ga.blocked.filter((b) => b.answer !== ans)) cut.push({ v: b.answer, why: '질문에 드러남' });
  for (const d of ga.dropped) cut.push({ v: d.answer, why: `${d.kind} — ${d.why}` });
  const cs = new Set(cut.map((x) => x.v)); variants = variants.filter((x) => !cs.has(x));
  if (!h.trim() || !e.trim()) fail.push('⑤ 힌트 · 해설 빔');
  if (h.trim()) {
    let hc = checkHint({ hint: h, answer: ans, variants, question: q, explanation: e });
    const byVar = hc.block.filter((b) => b.of && b.of !== ans && variants.includes(b.of));
    if (byVar.length) { const d = new Set(byVar.map((b) => b.of)); for (const x of d) cut.push({ v: x, why: '힌트 막힘(인정어 조각)' }); variants = variants.filter((x) => !d.has(x)); hc = checkHint({ hint: h, answer: ans, variants, question: q, explanation: e }); }
    if (hc.block.length) fail.push(`③ 힌트 막힘 ${[...new Set(hc.block.map((b) => b.frag))].join('·')}`);
    if (L(h) > 120) fail.push(`③ 힌트 ${L(h)}자`);
    for (const w of hc.warn) out.warn.push({ key: k, kind: `hint-${w.kind}`, detail: w.frag ?? w.share ?? (w.shared ?? []).join('/') });
  }
  const qg = qGate(q, ans, q === s.video?.question); fail.push(...qg.f); for (const w of qg.w) out.warn.push({ key: k, kind: 'form', detail: w });
  if (!(v.grade >= 1 && v.grade <= 5)) fail.push(`등급 ${v.grade}`);
  if (fail.length) { row.state = '못 실음'; out.notLoaded.push({ key: k, answer: ans, why: fail.join(' / '), gate: true }); continue; }
  const already = loadedRef.get(mk) ?? null;
  const ref = `${leaf.key.slice(3).replace('#', '/')}${MARK}${mk}`;
  newPlan.push({ key: k, mk, already, ref, answer: ans, variants, cut, leafId: leaf.id, cat: pathOf(leaf), leafFrom, question: q, hint: h, explanation: e, v, m, s });
  Object.assign(row, { state: '실음', answer: ans, newKey: mk, id: already ?? undefined, cat: pathOf(leaf), variants, cut: cut.length ? cut : undefined });
  out.newCards.push({ key: k, mk, id: already ?? undefined, answer: ans, grade: v.grade, worth: v.worth, cat: pathOf(leaf), leafFrom, variants, cut: cut.length ? cut : undefined });
}

const W = todo.filter((t) => !t.same);
out.counts = {
  v122: Object.keys(V.cards).length, old: todo.length, oldToWrite: W.length, oldTextSame: todo.filter((t) => !t.ch.length).length,
  fields: { q: todo.filter((t) => t.ch.includes('q')).length, hint: todo.filter((t) => t.ch.includes('hint')).length, exp: todo.filter((t) => t.ch.includes('exp')).length },
  newCards: newPlan.length, newToWrite: newPlan.filter((p) => !p.already).length, alias: aliasTodo.length, aliasSkipped: out.alias.skipped.length,
  notLoaded: out.notLoaded.length, design: out.design.length, skippedVerdict: out.skippedVerdict,
};
out.todo = todo.map((t) => ({ id: t.id, key: t.key, ch: t.ch, keep: t.keep, same: t.same || undefined, grade: `${t.wasGrade} → ${t.after.difficulty_score ?? t.wasGrade}`, worth: `${t.wasWorth} → ${t.after.worth ?? t.wasWorth}` }));
writeFileSync(AUD(`g124-plan-${dbName}.json`), JSON.stringify(out, null, 1) + '\n');
console.log(`[${TAG}] ${JSON.stringify(out.counts)}`);
for (const x of out.notLoaded) console.log(`  ✗ ${x.key} ${x.answer ?? ''}: ${x.why}`);
for (const x of out.alias.add) console.log(`  인정 답 + ${x.key} #${x.id} ${x.answer} ← ${x.v}`);
for (const x of out.alias.skipped) console.log(`  인정 답 안 넣음 ${x.key} ${x.v}: ${x.why}`);
for (const x of out.newCards) console.log(`  새 ${x.key} ${x.mk} ${x.answer} [${x.variants.join(',')}] ${x.cat} (${x.leafFrom})${x.cut ? ' cut ' + JSON.stringify(x.cut) : ''}`);
for (const x of out.warn) console.log(`  경고 ${x.key} ${x.kind} ${x.detail}`);

if (mode !== 'apply') { console.log(`[${TAG}] 확인만 — 쓰려면 --apply`); await c.end(); process.exit(0); }

// ── 쓰기(한 트랜잭션) ─────────────────────────────────────────────────────────
const at = await guardNoOpenGames(c, TAG);
const undo = existsSync(UNDO) ? J(path.relative(ROOT, UNDO)) : { round: TAG, db: dbName, note: 'node scripts/g124-apply.mjs --undo', items: {}, ledger: {} };
for (const t of W) if (!undo.items[t.id]) undo.items[t.id] = t.before;
const Lg0 = ledgerRead().items;
const ledRows = todo.filter((t) => t.led).map((t) => t.led);
for (const l of ledRows) if (!(String(l.id) in undo.ledger)) undo.ledger[String(l.id)] = Lg0[String(l.id)] ?? null;
undo.writtenAt = at;
writeFileSync(UNDO, JSON.stringify(undo, null, 0).replace(/\},"/g, '},\n"') + '\n');
const ids = {};
await c.query('begin');
try {
  let n = 0;
  for (const t of W) {
    const ks = Object.keys(t.after);
    n += (await c.query(`update questions set ${ks.map((x, i) => `${x}=$${i + 2}`).join(', ')}${ks.includes('difficulty_score') ? ', scored_at=now()' : ''}, updated_at=now() where id=$1 and is_active`, [t.id, ...ks.map((x) => t.after[x])])).rowCount;
  }
  if (n !== W.length) throw new Error(`쓴 수 ${n}/${W.length}`);
  for (const x of aliasTodo) await c.query(`insert into question_answers (question_id, answer_text, answer_norm, is_primary, note) values ($1,$2,$3,false,$4) on conflict do nothing`, [x.id, x.v, normalizeAnswer(x.v), NOTE]);
  for (const p of newPlan.filter((x) => !x.already)) {
    const v = p.v;
    const id = (await c.query(
      `insert into questions (question_type, question_text, display_answer, hint_answer, answer_lang, category_id, difficulty, explanation,
         source_id, source_ref, license, status, is_active, approved_at, difficulty_score, difficulty_why, score_version, scored_at, general_hint, general_hint_version, worth, worth_why)
       values ('short_answer',$1,$2,$2,'ko',$3,$4,$5,'seed-gen',$6,null,'approved',true,now(),$7,$8,$9,now(),$10,'card-v1',$11,$12) returning id::int`,
      [p.question, p.answer, p.leafId, band(v.grade), p.explanation, p.ref, v.grade, `${v.gradeWhy} — V122 · ${TAG}`, SV, p.hint, v.worth, `${v.worthKind} — ${v.worthWhy}`])).rows[0].id;
    ids[p.key] = id;
    await c.query(`insert into question_answers (question_id, answer_text, answer_norm, is_primary, note) values ($1,$2,$3,true,$4)`, [id, p.answer, normalizeAnswer(p.answer), `${TAG} 정답`]);
    for (const x of p.variants) await c.query(`insert into question_answers (question_id, answer_text, answer_norm, is_primary, note) values ($1,$2,$3,false,$4) on conflict do nothing`, [id, x, normalizeAnswer(x), `${TAG} 인정어`]);
    await c.query(`insert into review_queue (question_id, ai_model, ai_confidence, ai_flags, backcheck_answer, backcheck_result, rule_flags, reviewer_note, reviewed_at)
       values ($1,$2,null,$3,$4,$5,$6,$7, now()) on conflict (question_id) do nothing`,
      [id, 'gpt(Codex) 영상카드-01 · Claude V122',
        JSON.stringify({ v122: { verdict: v.verdict, blind: v.blind, blindAnswer: v.blindAnswer, note: v.note ?? null }, key: p.key, material: `새재료-142#${p.mk}`, video: p.m.video ?? null }),
        v.blindAnswer ?? null, v.blind === 'match' ? 'pass' : v.blind === 'same' ? 'ambiguous' : 'mismatch',
        JSON.stringify({ round: 'g124', leafFrom: p.leafFrom }),
        `${TAG} 새 카드 ${p.mk}(영상 ${p.key}) · 재료 새재료-142 · gpt 영상카드-01 → V122 ok`]);
  }
  await c.query('commit');
} catch (err) { await c.query('rollback'); console.error(`★ 되돌렸다 — ${err.message}`); await c.end(); process.exit(1); }
console.log(`[${TAG}] 썼다 — 있는 카드 ${W.length} · 인정 답 ${aliasTodo.length} · 새 카드 ${Object.keys(ids).length} · ${at}`);
if (Object.keys(ids).length) {
  const SRC = AUD('g124-sources.json');
  const src = existsSync(SRC) ? J(path.relative(ROOT, SRC)) : { round: TAG, note: '새 카드 출처 — 새재료-142 의 core · story · hintIdea · ids = DB 별 문항 id', items: {} };
  for (const p of newPlan.filter((x) => ids[x.key])) {
    const it = (src.items[p.mk] ??= { answer: p.answer, video: p.key, ids: {}, core: p.m.core, story: p.m.story, hintIdea: p.m.hintIdea ?? null, web: WEBOF(p.key) });
    it.ids[dbName] = ids[p.key];
    it.urls = [...new Set([p.m.core?.url, ...(p.m.story ?? []).map((s) => s.url), p.m.hintIdea?.url, ...WEBOF(p.key).map((w) => w.url)].filter(Boolean))];
  }
  writeFileSync(SRC, JSON.stringify(src, null, 1) + '\n');
}
const newLed = newPlan.filter((p) => ids[p.key]).map((p) => ({ id: ids[p.key], question: p.question, grade: p.v.grade, worth: p.v.worth, at: 'V122' }));
for (const l of newLed) if (!(String(l.id) in undo.ledger)) undo.ledger[String(l.id)] = null;
writeFileSync(UNDO, JSON.stringify(undo, null, 0).replace(/\},"/g, '},\n"') + '\n');
console.log(`[${TAG}] 장부 ${ledgerPut([...ledRows, ...newLed], 'quizweb')}줄`);
const plan = J(path.relative(ROOT, AUD(`g124-plan-${dbName}.json`)));
plan.ids = Object.fromEntries(Object.entries(ids)); plan.writtenAt = at;
writeFileSync(AUD(`g124-plan-${dbName}.json`), JSON.stringify(plan, null, 1) + '\n');
await c.end();
