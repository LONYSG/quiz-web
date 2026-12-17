#!/usr/bin/env node
// =============================================================================
// G157 — 고침-30(V149 ok 12장 전부 · fix 1 n15210 안 실음) 싣기 · g156b-apply 꼴
//   ★ 입력은 git 에 있는 판정 · 카드 · 재료 파일뿐 · 실 먼저 --apply → 끝 점검 통과 뒤 이 PC dev 에 같은 스크립트로
//   ★ 실 DB 는 서버 노트북(굴 5435) — node scripts/g125-db.mjs 5435 quizweb -- node scripts/g157-apply.mjs [--apply|--undo]
//     dev                                 node scripts/g125-db.mjs 5434 quizweb_dev -- node scripts/g157-apply.mjs [--apply|--undo]
//     (quizweb 인데 포트가 5435 가 아니면 멈춘다)
//   A 없음(이번 판 새 카드 묶음 없음)
//   B 고침-30 = 판정 audit/v149-fix30.json verdict ok 12(32차 11 · 31차 1 n15164 · 재료는 고침-30 입력 material · chunk) · 카드 받은것/새카드-고침-30.json(ready) · 재료 보낼것/새카드-고침-30.json 의 material
//       정답 = 카드 그대로 · 인정 답 = 카드 also(★ 고친 카드가 기준 · V149 answer.also 는 쓰지 않음) ∪ answer.main ∪ add · 등급 · 알가치 = V149 값(score_version v149)
//   C 없음 · FORM_OK 빈 채(G157)
//   사용 [--apply | --undo]  (기본 = 확인만 · 계획 audit/g157-plan-<db>.json · 꼬리표 '#g157-')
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
const TAG = 'G157';
const MARK = '#g157-';
const AUD = (f) => path.join(ROOT, 'data/pipeline/audit', f);
const J = (p) => JSON.parse(readFileSync(path.join(ROOT, p), 'utf8').replace(/^﻿/, ''));
const key = (s) => normalizeAnswer(s).replace(/[^\p{L}\p{N}]/gu, '');
const L = (s) => [...(s ?? '')].length;
const band = (g) => (g <= 2 ? 'easy' : g === 3 ? 'medium' : 'hard');
const isNum = (s) => /^[\d\s.,-]+$/.test(s);
// 설계 12-16 — 이번 판 설계 뺌 없음 · 다시 세어 나오면 싣지 않음
const WHY_SKIP = '설계 뺌 — 열린 출처에 카드가 기댄 문장 없음(고침-30)';
const SKIP_LIST = [];
const SKIP = new Map(SKIP_LIST.map((k) => [k, WHY_SKIP]));
const FORM_OK = new Set([]);
// G150 과 같은 글자 깨짐 꼴 — 고친 장에 남았으면 싣지 않는다(V149 garbleLeft 0)
const GARBLE = ['몇 로 동안', '로로', '조조선', '조출', '자조는', '조지한', '조도하는', '로말', '외로 제작', '보여 로는'];
const WHY_GARBLE = '글자 깨짐 꼴 — 싣지 않음(다음 고침)';
const C2 = [];
// 대표 정답 바꾸기 — 이번 판 없음
const MAIN = new Map([]);
// 설계가 더하는 인정 답(V149 제안)
const EXTRA = new Map([]); // 설계 12-16 — 제퍼슨 방식은 카드 also 에 이미 있음
// 넣지 않는 인정 답 — 앞 판 막는 줄만(설계 12-17 G157: n15345 '루핑'은 V149 가 그대로 두라 함 → 막지 않음)
const NOVAR = new Map([['n15229', ['군사혁명', '군사 혁명']], ['n15241', ['검지']], ['n15249', ['쇄신']]]); // 설계 12-17 — 31차(G155)에서 뺀 것(이 13장엔 해당 key 없음 · 막는 줄만) · n15170 유로달러 대표 그대로(유러달러는 카드 also) · n15202 유화액 대표 그대로(G155 맞바꿈 없음 · 에멀션 · 유탁액은 카드 also)
// B10(G108 · G118 · G125 와 같은 선) — 영어가 공식 상표 · 회사 이름인 것의 영문 표기는 인정어로 둔다 · GEN 판단
const B10 = new Map([]);
// 질문 되풀이 — 질문 글을 거의 그대로 베낀 인정 답 · GEN 판단(되돌리기 쉽다)
const ECHO = new Map([]);
// 소분류 '?' — 재료 sub 이 표에 없을 때 GEN 이 고른 소분류(전체 경로)
const LEAFFIX = new Map([]);
const UNDO = AUD(`g157-undo-${db}.json`);

const c = new pg.Client({ connectionString: url.toString() });
await c.connect();
console.log(`[${TAG}] DB ${db} · ${mode}`);

// ── 되돌리기 ──────────────────────────────────────────────────────────────────
if (mode === 'undo') {
  await guardNoOpenGames(c, `${TAG} undo`);
  const u = existsSync(UNDO) ? JSON.parse(readFileSync(UNDO, 'utf8')) : { ledger: {} };
  await c.query('begin');
  const rows = (await c.query(`select q.id::int,
      exists(select 1 from game_questions g where g.question_id=q.id) or exists(select 1 from answer_events e where e.question_id=q.id)
      or exists(select 1 from question_feedback f where f.question_id=q.id) or exists(select 1 from near_misses n where n.question_id=q.id)
      or exists(select 1 from play_events p where p.question_id=q.id) used
    from questions q where q.source_id='seed-gen' and q.source_ref like $1`, [`%${MARK}%`])).rows;
  let del = 0, off = 0;
  for (const r of rows) {
    if (r.used) { off += (await c.query(`update questions set is_active=false, inactive_reason='g157_undo', updated_at=now() where id=$1`, [r.id])).rowCount; continue; }
    del += (await c.query('delete from questions where id=$1', [r.id])).rowCount;
  }
  await c.query('commit');
  if (REAL && u.ledger) {
    const Lg = ledgerRead();
    for (const [id, e] of Object.entries(u.ledger)) { if (e) Lg.items[id] = e; else delete Lg.items[id]; }
    Lg.updatedAt = new Date().toISOString();
    writeFileSync(LEDGER, JSON.stringify(Lg, null, 0).replace(/\},"/g, '},\n"') + '\n');
  }
  console.log(`[${TAG} undo] 새 카드 지움 ${del} · 끔 ${off} · 장부 ${REAL ? Object.keys(u.ledger ?? {}).length : 0}`);
  await c.end(); process.exit(0);
}

// ── 입력 ──────────────────────────────────────────────────────────────────────
const VA = { cards: [] };
// 이번 판 C 없음(G157)
const VB = J('data/pipeline/audit/v149-fix30.json'); if (VB.done !== true) throw new Error('v149-fix30 done 아님');
const VC = { cards: [] };
// 다시 세기 — ok 이고 unopenedUsed 가운데 '문장 없음'이 하나라도 있는 장 = 설계 뺌과 같아야 한다(더 나온 장도 싣지 않는다)
const NOSENT = [...VA.cards, ...VC.cards].filter((x) => x.verdict === 'ok' && (x.unopenedUsed ?? []).some((u) => x.unopenedKind?.[u] === '문장 없음')).map((x) => x.key);
const NOSENT_EXTRA = NOSENT.filter((k) => !SKIP.has(k)), SKIP_NOT_NOSENT = SKIP_LIST.filter((k) => !NOSENT.includes(k));
for (const k of NOSENT_EXTRA) SKIP.set(k, '문장 없음(다시 셈에서 더 나옴 · 설계 목록 밖) — 싣지 않음');
const F9C = new Map(), F9S = new Map(), F9N = new Map(); // 카드 · 입력 · 어느 고침 묶음
for (const n of ['30']) {
  const F = J(`web-desk/tone/받은것/새카드-고침-${n}.json`); if (F.done !== true) throw new Error(`새카드-고침-${n} done 아님`);
  for (const x of F.cards) { F9C.set(x.key, x); F9N.set(x.key, `고침-${n}`); }
  for (const x of J(`web-desk/tone/보낼것/새카드-고침-${n}.json`).items) F9S.set(x.key, x);
}
const V124CH = new Map();
const VIDEO = new Set([...JSON.stringify(J('web-desk/vscript/회차.json')).matchAll(/"answer":"([^"]+)"/g)].map((x) => x[1]).map(key));

const chunkCache = new Map();
const chunk = (n, needCard = true) => {
  if (!chunkCache.has(n)) {
    const m = J(`web-desk/tone/보낼것/새재료-${n}.json`); if (m.done !== true) throw new Error(`새재료-${n} done 아님`);
    let card = new Map();
    if (needCard) { const cd = J(`web-desk/tone/받은것/새카드-${n}.json`); if (cd.done !== true) throw new Error(`새카드-${n} done 아님`); card = new Map(cd.cards.map((x) => [x.key, x])); }
    chunkCache.set(n, { mat: new Map(m.items.map((x) => [x.key, x])), card });
  }
  return chunkCache.get(n);
};
const T = [], skipped = [];
for (const r of VA.cards) {
  if (r.verdict !== 'ok') continue;
  if (SKIP.has(r.key)) { skipped.push({ key: r.key, set: '21차', why: SKIP.get(r.key) }); continue; }
  const ch = chunk(r.chunk);
  const card = ch.card.get(r.key), mat = ch.mat.get(r.key);
  if (!card || !mat) throw new Error(`카드 · 재료 없음 ${r.key}`);
  if (card.status !== 'ready') throw new Error(`ready 아님 ${r.key}`);
  T.push({ set: 'A', key: r.key, chunk: r.chunk, card, mat, ver: r });
}
const nA = T.length;
for (const r of VB.cards) {
  if (r.verdict !== 'ok') continue;
  if (SKIP.has(r.key)) { skipped.push({ key: r.key, set: F9N.get(r.key), why: SKIP.get(r.key) }); continue; }
  const card = F9C.get(r.key);
  const ch = F9S.get(r.key)?.chunk ?? V124CH.get(r.key) ?? '?';
  const mat = F9S.get(r.key)?.material ?? chunk(ch, false).mat.get(r.key);
  if (!card || !mat) throw new Error(`고침 카드 · 재료 없음 ${r.key}`);
  if (card.status !== 'ready') throw new Error(`고침 ready 아님 ${r.key}`);
  const gb = GARBLE.filter((w) => [card.question, card.hint, card.explanation].some((t) => (t ?? '').replaceAll('가로로', '').includes(w)));
  if (gb.length) { skipped.push({ key: r.key, set: F9N.get(r.key), why: `${WHY_GARBLE}: ${gb.join(' · ')}` }); continue; }
  T.push({ set: 'B', fixSet: F9N.get(r.key), key: r.key, chunk: ch, card, mat, ver: r });
}
const nB = T.length - nA;
for (const r of VC.cards) {
  if (r.verdict !== 'ok') continue;
  if (SKIP.has(r.key)) { skipped.push({ key: r.key, set: 'G137 질문 꼴', why: SKIP.get(r.key) }); continue; }
  const ch = chunk(r.chunk);
  const card = ch.card.get(r.key), mat = ch.mat.get(r.key);
  if (!card || !mat) throw new Error(`카드 · 재료 없음 ${r.key}`);
  if (card.status !== 'ready') throw new Error(`ready 아님 ${r.key}`);
  T.push({ set: 'C', key: r.key, chunk: r.chunk, card, mat, ver: r });
}
const nC = T.length - nA - nB;
console.log(`[${TAG}] 문장 없음 다시 셈 ${NOSENT.length} · 설계 목록 밖 ${NOSENT_EXTRA.join(',') || '0'} · 목록인데 문장 없음 아님 ${SKIP_NOT_NOSENT.join(',') || '0'}`);
const nGarble = skipped.filter((x) => x.why.startsWith(WHY_GARBLE)).length;
for (const x of skipped) console.log(`  뺌 ${x.key}: ${x.why}`);
if (!NOSENT_EXTRA.length && (nA !== 0 || nB + nGarble !== 12 || nC !== 0)) throw new Error(`A ${nA} ≠ 0 · 고침 ${nB} + 깨짐 ${nGarble} ≠ 12 · C ${nC} ≠ 0`);

// ── DB ────────────────────────────────────────────────────────────────────────
const Q = (await c.query('select id::int, is_active, inactive_reason, display_answer, source_ref from questions')).rows;
const QA = (await c.query('select question_id::int qid, answer_text from question_answers')).rows;
const qById = new Map(Q.map((q) => [q.id, q]));
const OWN = new Map(), OWN_ACT = new Map(); // 열쇠 → Set(id) · OWN = 활성 + 꺼진(정답 게이트) · OWN_ACT = 활성만(인정 답)
const own = (s, id) => {
  const kk = key(s); if (!kk) return;
  if (!OWN.has(kk)) OWN.set(kk, new Set()); OWN.get(kk).add(id);
  if (qById.get(id)?.is_active) { if (!OWN_ACT.has(kk)) OWN_ACT.set(kk, new Set()); OWN_ACT.get(kk).add(id); }
};
const loadedRef = new Map();
for (const q of Q) { if (q.source_ref?.includes(MARK)) { loadedRef.set(q.source_ref.split(MARK)[1], q.id); continue; } own(q.display_answer, q.id); }
for (const r of QA) if (!qById.get(r.qid)?.source_ref?.includes(MARK)) own(r.answer_text, r.qid);
// 앞 판 꼬리표로 이미 실린 key(#gNNN-nNNNN · 이번 꼬리표 말고)
const PRIOR = new Map();
for (const q of Q) { const m = q.source_ref?.match(/#(g\d+)-(n\d+)$/); if (m && `#${m[1]}-` !== MARK) PRIOR.set(m[2], { id: q.id, tag: m[1], active: q.is_active }); }
const who = (ids) => [...ids].map((id) => { const q = qById.get(id); return `#${id} ${q.display_answer}${q.is_active ? '' : `(꺼짐 ${q.inactive_reason ?? ''})`}`; }).join(' · ');
const tree = (await c.query('select id::int, key, name_ko, parent_id::int, level from categories')).rows;
const byId = new Map(tree.map((r) => [r.id, r]));
const pathOf = (r) => { const p = []; for (let x = r; x; x = byId.get(x.parent_id)) p.unshift(x.name_ko); return p.join(' > '); };

const out = { round: TAG, db, at: new Date().toISOString(), counts: {}, recount: { noSentence: NOSENT, extra: NOSENT_EXTRA, listNotNoSentence: SKIP_NOT_NOSENT }, skipped, load: [], notLoaded: [], mainSwap: [], mainDiff: [], variantCut: [], noLeaf: [], warn: { assert: [], hintWarn: [], substring: [] } };

// 이번 묶음 안 겹침
const BATCH = new Map();
const addB = (s, k) => { const kk = key(s); if (!kk) return; if (!BATCH.has(kk)) BATCH.set(kk, new Set()); BATCH.get(kk).add(k); };
const vAdd = (r) => (Array.isArray(r.add) ? r.add : r.add ? [r.add] : []);
const allNames = (t) => [t.card.answer, MAIN.get(t.key), t.ver.answer?.main, ...(t.card.also ?? []), ...vAdd(t.ver), ...(EXTRA.get(t.key) ?? [])].filter(Boolean);
for (const t of T) for (const s of allNames(t)) addB(s, t.key);

// ── 게이트(G125 그대로) ───────────────────────────────────────────────────────
function gateCard({ k, ans, variants, q, h, e, grade }) {
  const fail = [], cut = [], warn = { substring: [], hintWarn: [], assert: [] };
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
  for (const w of g.warned) warn.substring.push({ key: k, answer: w.answer });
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
    for (const w of hc.warn) warn.hintWarn.push({ key: k, kind: w.kind, detail: w.frag ?? w.share ?? (w.shared ?? []).join('/') });
  }
  const bc = blankCheck(q, ans); if (!bc.ok) fail.push(`④ 빈칸 ${bc.blanks} ≠ ${bc.answerLength}`);
  const lc = lengthCheck(q); if (!lc.ok) fail.push(`④ 질문 ${lc.length}자 (적재 게이트)`);
  if (L(q) > 200) fail.push(`④ 질문 ${L(q)}자 > 200`);
  if (!/까요\?\s*$/.test(q)) fail.push('④ 질문 끝이 ~까요? 아님');
  const fh = formHit(q); if (fh && !FORM_OK.has(k)) fail.push(`④ 질문 형태 '${fh}'`);
  if (fh && FORM_OK.has(k)) console.log(`  질문 꼴 예외 넘김 ${k}: '${fh}'`);
  if (!fh && FORM_OK.has(k)) console.log(`  질문 꼴 예외인데 안 걸림 ${k}`);
  if (!(grade >= 1 && grade <= 5)) fail.push(`등급 ${grade}`);
  for (const tx of [q, e]) for (const aw of assertiveWords(tx)) warn.assert.push({ key: k, words: aw.words.join('·'), sentence: aw.sentence.slice(0, 70) });
  const vh = [ans, ...variants].filter((s) => VIDEO.has(key(s))); if (vh.length) fail.push(`⑥ 영상 정답과 겹침 ${vh.join('·')}`);
  return { fail, cut, variants, warn };
}

// ── 계획 ──────────────────────────────────────────────────────────────────────
const plan = [];
for (const t of T) {
  const { card: cd, mat: m, ver: r } = t;
  const old = cd.answer;
  if (PRIOR.has(t.key)) { const p = PRIOR.get(t.key); out.notLoaded.push({ key: t.key, set: t.set, answer: old, why: `앞 판에 이미 실림 — #${p.id} 꼬리표 ${p.tag}${p.active ? '' : '(꺼짐)'}` }); continue; }
  const vars = [...(cd.also ?? []), r.answer?.main, ...vAdd(r), ...(EXTRA.get(t.key) ?? [])].filter(Boolean)
    .filter((v) => !(NOVAR.get(t.key) ?? []).includes(v));
  const args = { k: t.key, q: cd.question, h: cd.hint ?? '', e: cd.explanation ?? '', grade: r.grade };
  let ans = old, g;
  if (MAIN.has(t.key)) {
    const neu = MAIN.get(t.key);
    const gn = gateCard({ ...args, ans: neu, variants: [...vars, old] });
    if (!gn.fail.length) { ans = neu; g = gn; out.mainSwap.push({ key: t.key, from: old, to: neu, gate: 'ok' }); }
    else { g = gateCard({ ...args, ans: old, variants: vars }); out.mainSwap.push({ key: t.key, from: old, to: neu, gate: `걸림 — 옛 정답 그대로: ${gn.fail.join(' / ')}` }); }
  } else g = gateCard({ ...args, ans: old, variants: vars });
  const mid = tree.find((x) => x.level === 2 && x.name_ko === m.mid && byId.get(x.parent_id)?.name_ko === m.major);
  let leaf = tree.find((x) => x.level === 3 && x.parent_id === mid?.id && x.name_ko === m.sub);
  if (!leaf && LEAFFIX.has(t.key)) { leaf = tree.find((x) => x.level === 3 && pathOf(x) === LEAFFIX.get(t.key)); out.noLeaf.push({ key: t.key, answer: ans, want: `${m.major} > ${m.mid} > ${m.sub}`, got: leaf ? pathOf(leaf) : null }); }
  if (!leaf) g.fail.push(`분류 없음 ${m.major} > ${m.mid} > ${m.sub}`);
  if (r.answer?.main && r.answer.main !== ans) out.mainDiff.push({ key: t.key, card: ans, verdict: r.answer.main });
  if (g.cut.length) out.variantCut.push({ key: t.key, answer: ans, cut: g.cut });
  for (const x of ['substring', 'hintWarn', 'assert']) out.warn[x].push(...g.warn[x]);
  if (g.fail.length) { out.notLoaded.push({ key: t.key, set: t.set, answer: ans, why: g.fail.join(' / ') }); continue; }
  plan.push({ set: t.set, fixSet: t.fixSet, key: t.key, already: loadedRef.get(t.key) ?? null, chunk: t.chunk, ref: `${leaf.key.slice(3).replace('#', '/')}${MARK}${t.key}`, answer: ans, variants: g.variants, grade: r.grade, worth: r.worth, leafId: leaf.id, cat: pathOf(leaf), question: cd.question, hint: cd.hint, explanation: cd.explanation, ver: r, mat: m });
}
out.load = plan.map((p) => ({ set: p.set, key: p.key, id: p.already ?? undefined, answer: p.answer, grade: p.grade, worth: p.worth, cat: p.cat, variants: p.variants }));
const W = plan.filter((p) => !p.already);
out.counts = { okA: VA.cards.filter((x) => x.verdict === 'ok').length, okB: VB.cards.filter((x) => x.verdict === 'ok').length, okC: VC.cards.filter((x) => x.verdict === 'ok').length, skipped: skipped.length,
  planA: plan.filter((p) => p.set === 'A').length, planB: plan.filter((p) => p.set === 'B').length, planC: plan.filter((p) => p.set === 'C').length, toWrite: W.length, notLoaded: out.notLoaded.length,
  variantRows: plan.reduce((s, p) => s + p.variants.length, 0), variantCut: out.variantCut.reduce((s, x) => s + x.cut.length, 0), mainSwap: out.mainSwap.filter((x) => x.gate === 'ok').length, noLeaf: out.noLeaf.length };
const PLAN = AUD(`g157-plan-${db}.json`);
const prevIds = existsSync(PLAN) ? (JSON.parse(readFileSync(PLAN, 'utf8')).ids ?? {}) : {};
out.ids = prevIds;
writeFileSync(PLAN, JSON.stringify(out, null, 1) + '\n');
console.log(`[${TAG}] ${JSON.stringify(out.counts)} → audit/g157-plan-${db}.json`);
for (const x of out.notLoaded) console.log(`  ✗ ${x.key} ${x.answer ?? ''}: ${x.why}`);
for (const x of out.mainSwap) console.log(`  대표 정답 ${x.key} ${x.from} → ${x.to}: ${x.gate}`);
for (const x of out.mainDiff) console.log(`  정답 표기 다름 ${x.key} 카드 "${x.card}" · 판정 "${x.verdict}"`);
for (const x of out.noLeaf) console.log(`  소분류 ? ${x.key} ${x.answer}: ${x.want} → ${x.got}`);
for (const x of out.variantCut) for (const y of x.cut) console.log(`  인정 답 뺌 ${x.key} ${x.answer} ← ${y.v}: ${y.why}`);
if (mode !== 'apply' || !W.length) { console.log(mode === 'apply' ? `[${TAG}] 실을 것 없음` : `[${TAG}] 확인만 — 쓰려면 --apply`); await c.end(); process.exit(0); }

// ── 쓰기(한 트랜잭션) ─────────────────────────────────────────────────────────
const at = await guardNoOpenGames(c, TAG);
const undo = existsSync(UNDO) ? JSON.parse(readFileSync(UNDO, 'utf8')) : { round: TAG, db, note: 'g157-apply.mjs --undo', ledger: {} };
const ids = {};
await c.query('begin');
try {
  for (const p of W) {
    const r = p.ver;
    const id = (await c.query(
      `insert into questions (question_type, question_text, display_answer, hint_answer, answer_lang, category_id, difficulty, explanation,
         source_id, source_ref, license, status, is_active, approved_at, difficulty_score, difficulty_why, score_version, scored_at, general_hint, general_hint_version, worth, worth_why)
       values ('short_answer',$1,$2,$2,'ko',$3,$4,$5,'seed-gen',$6,null,'approved',true,now(),$7,$8,$12,now(),$9,'card-v1',$10,$11) returning id::int`,
      [p.question, p.answer, p.leafId, band(r.grade), p.explanation, p.ref, r.grade, `${r.gradeWhy} — ${p.set === 'B' ? 'V149' : 'V132'} · ${TAG}`, p.hint, r.worth, `${r.worthKind} — ${r.worthWhy}`, p.set === 'B' ? 'v149' : 'v132'])).rows[0].id;
    await c.query(`insert into question_answers (question_id, answer_text, answer_norm, is_primary, note) values ($1,$2,$3,true,$4)`, [id, p.answer, normalizeAnswer(p.answer), `${TAG} 정답`]);
    for (const v of p.variants) await c.query(`insert into question_answers (question_id, answer_text, answer_norm, is_primary, note) values ($1,$2,$3,false,$4) on conflict do nothing`, [id, v, normalizeAnswer(v), (B10.get(p.key) ?? []).includes(v) ? `B10 원제·상표 영문 표기 (${TAG})` : `${TAG} 인정어`]);
    ids[p.key] = id;
    const src = p.set !== 'B' ? `새재료-${p.chunk} · 카드 새카드-${p.chunk}` : `새재료-${p.chunk} · 카드 새카드-${p.fixSet}`;
    await c.query(`insert into review_queue (question_id, ai_model, ai_confidence, ai_flags, backcheck_answer, backcheck_result, rule_flags, reviewer_note, reviewed_at)
       values ($1,$2,null,$3,$4,$5,$6,$7, now()) on conflict (question_id) do nothing`,
      [id, p.set === 'B' ? 'gpt(Codex) 카드 · Claude V149 사실 확인' : 'gpt(Codex) 카드 · Claude V132 사실 확인',
        JSON.stringify({ [p.set === 'B' ? 'v149' : 'v132']: { verdict: r.verdict, set: p.set === 'C' ? 'newcards' : p.fixSet, blindAnswer: r.blindAnswer, blindClass: r.blindClass, add: r.add, claims: (r.claims ?? []).length, unopened: r.unopenedUsed?.length ? r.unopenedUsed : undefined }, material: `새재료-${p.chunk}`, key: p.key }),
        r.blindAnswer ?? null, r.blindClass === 'match' ? 'pass' : r.add ? 'ambiguous' : 'mismatch',
        JSON.stringify({ round: 'g157' }), `${TAG} 새 카드 ${p.key} · 재료 ${src} · 사실 확인 ${p.set === 'B' ? 'V149' : 'V132'} ok${p.set === 'C' ? ' · 질문 꼴 검사 예외(FORM_OK)' : ''}`]);
  }
  await c.query('commit');
} catch (err) { await c.query('rollback'); console.error(`★ 되돌렸다 — ${err.message}`); await c.end(); process.exit(1); }
console.log(`[${TAG}] 썼다 — 새 카드 ${W.length} · ${at}`);

// 출처 파일(두 DB id 함께)
const SRC = AUD('g157-sources.json');
const srcF = existsSync(SRC) ? JSON.parse(readFileSync(SRC, 'utf8')) : { round: TAG, note: '새 카드 출처 — 재료의 core · story · hintIdea · ids = DB 별 문항 id', items: {} };
for (const p of W) {
  const m = p.mat;
  const it = (srcF.items[p.key] ??= { answer: p.answer, set: p.set, ids: {}, core: m.core, story: m.story, hintIdea: m.hintIdea ?? null });
  it.ids[db] = ids[p.key];
  it.urls = [...new Set([m.core?.url, ...(m.story ?? []).map((s) => s.url), m.hintIdea?.url].filter(Boolean))];
}
writeFileSync(SRC, JSON.stringify(srcF, null, 1) + '\n');
// 등급 장부(실 DB 만)
if (REAL) {
  const Lg0 = ledgerRead().items;
  const rows = W.map((p) => ({ id: ids[p.key], question: p.question, grade: p.grade, worth: p.worth, at: TAG }));
  for (const l of rows) if (!(String(l.id) in undo.ledger)) undo.ledger[String(l.id)] = Lg0[String(l.id)] ?? null;
  console.log(`[${TAG}] 등급 장부 ${ledgerPut(rows, 'quizweb')}줄`);
}
undo.writtenAt = at;
writeFileSync(UNDO, JSON.stringify(undo, null, 1) + '\n');
const pl = JSON.parse(readFileSync(PLAN, 'utf8'));
pl.ids = { ...prevIds, ...ids }; pl.writtenAt = at;
writeFileSync(PLAN, JSON.stringify(pl, null, 1) + '\n');
await c.end();
