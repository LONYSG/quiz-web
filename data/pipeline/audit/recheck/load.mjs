// 재검수 싣기(G185 · docs/33 §8) — batch-NNN/closed.json + final.json + (있으면) closure.json → 질문 · 힌트 · 해설 · 인정 답 · 대표 정답 · 등급 · 분류 · 쉼
//   실:  node scripts/g125-db.mjs 5435 quizweb -- node data/pipeline/audit/recheck/load.mjs batch-001 [--apply --real | --verify | --undo --real]
//   dev: node scripts/g125-db.mjs 5434 quizweb_dev -- node data/pipeline/audit/recheck/load.mjs batch-001 [--sync-dev | --apply | --verify | --undo | --unsync-dev]
//   아무 말도 안 붙이면 셈만 한다(읽기 전용 트랜잭션 · 아무것도 안 씀)
//   ★ 실 DB 에 쓰는 것은 closure.json(done: true)이 있고 --real 을 붙였을 때만
//   ★ 열린 방이 있어도 된다: 도는 판은 시작할 때 받은 문항을 끝까지 쓰고, 다음 판이 시작할 때 서버가 바뀐 것을 스스로 다시 읽는다(server/src/db/questionPool.ts) — 서버를 다시 켤 필요 없음
//   ★ 두 번 돌리면 두 번째는 싣는 장 0(이미 실린 장은 "이미 실림") · 되돌리기 = load/<묶음>-undo-<db>.json(장마다 싣기 전 값 전부)
//   ★ 싣지 않는 것: 숨긴 금 · 일부러 사실을 바꾼 장(다음 묶음에서 여느 장으로 다시 본다) · 미결
//   ★ 검사에 걸리면 걸린 것만 빼고 나머지를 싣는다(G186 · trim): 새 인정 답 → 힌트 → 질문 → 해설 → 뺄 답 → 분류 → 대표 정답 차례로 하나씩 빼 보고, 빠진 것은 "빠진 칸" 표로. 하나씩 빼도 안 풀리면 그 장은 통째로 "걸림"
//   closure.json = { done:true, cards:[{ id, parts:{ hint:{ result, text, … } }, values:{ addAlso, removeAlso, answer, grade, cat, restOther }, dropAlso:[넣지 않기로 뒤집은 말], state:"ready|values|complete|rest|pending", why }] }
//     parts 는 칸마다 final 을 덮는다(실을 글이면 result 가 pass · retryPass · closed 가운데 하나 · 원문을 두면 keep) · values 의 answer · grade · cat · restOther 는 closed 를 덮는다
//     ★ G190: values 의 addAlso · removeAlso 는 closed 의 것과 **합친다**(전에는 말없이 덮어 잃었다). closed 가 더하려던 답을 거두려면 dropAlso(또는 removeAlso)에, closed 가 빼려던 답을 살리려면 addAlso 에 적는다
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { ROOT, DIR, J, W, canon, norm, judge } from './lib.mjs';
import { s, list } from './check.mjs';
import { checkHint } from '../../../../scripts/hint-check.mjs';
import { checkAnswerSet } from '../../../../pipeline/lib/answer-rules.mjs';
import { blankCheck, lengthCheck } from '../../../../pipeline/lib/question-checks.mjs';
import { formHit } from '../../../../scripts/form-scan.mjs';
import { ledgerPut, ledgerRead } from '../../../../scripts/grade-ledger.mjs';
export const HINT_VER = 'hint-v8'; // 지금 쓰는 새 힌트의 판 이름(G181 — "재검수 판이 이 값으로 센다")
const PARTS = ['question', 'hint', 'explain'], COL = { question: 'q', hint: 'h', explain: 'e' }, OK = ['pass', 'retryPass', 'closed'], KEEP = ['keep', 'retryKeep', 'unfixed', 'need'], VK = ['addAlso', 'removeAlso', 'answer', 'grade', 'cat', 'restOther'], CK = ['id', 'parts', 'values', 'dropAlso', 'state', 'why', 'note', 'grade', 'newGrade', 'path', 'answer', 'before', 'fact', 'open', 'finalAnswers'];
const band = (g) => (g <= 2 ? 'easy' : g === 3 ? 'medium' : 'hard'), uniq = (l) => { const m = new Map(); for (const t of l) if (!m.has(canon(t))) m.set(canon(t), t); return [...m.values()]; }, uniqN = (l) => { const m = new Map(); for (const t of l) if (!m.has(norm(t))) m.set(norm(t), t); return [...m.values()]; }; // 답 줄은 norm 으로만 겹침을 본다 — 표준형이 같아도 이미 있던 줄을 말없이 지우지 않게

/** closed 의 값 + closure 의 값 — 답 목록 둘은 합치고(같은 말을 두고 맞서면 closure 가 이긴다) 나머지는 closure 가 덮는다 */
export function mergeValues(k = {}, z = {}) {
  const v = { ...k, ...z }; for (const [key, other] of [['addAlso', 'removeAlso'], ['removeAlso', 'addAlso']]) if (k?.[key] || z?.[key]) { const no = new Set(list(z?.[other]).map(canon)); v[key] = uniqN([...list(z?.[key]), ...list(k?.[key]).filter((t) => !no.has(canon(t)))]); }
  return v;
}
/** 한 장에 무엇을 실을지 — b = base 장 · k = closed · f = final · z = closure · regrade = 새 질문을 본 검수의 등급 → { act, set:{q,h,e,a,also,g,path}, … } */
export function planCard(b, k, f, z, regrade, skip = {}) { // skip = 검사에 걸려 뺄 것 { adds:[표준형], parts:[칸], removes, answer, cat }
  const bad = []; if (z) for (const x of Object.keys(z)) if (!CK.includes(x)) bad.push(`closure 에 모르는 열쇠 ${x}`); if (z?.values) for (const x of Object.keys(z.values)) if (!VK.includes(x)) bad.push(`closure values 에 모르는 열쇠 ${x}`);
  const v = mergeValues(k.values, z?.values), parts = { ...(f?.parts ?? {}), ...(z?.parts ?? {}) }, state = z?.state ?? (z && k.state === 'pending' && (z.parts || z.fact || z.open) ? 'closed' : k.state), o = { id: b.id, state, bad, left: [], restOther: v.restOther };
  for (const [p, x] of Object.entries(parts)) { if (!PARTS.includes(p)) bad.push(`모르는 칸 ${p}`); else if (![...OK, ...KEEP].includes(x.result)) bad.push(`${p} 모르는 result ${x.result}`); else if (OK.includes(x.result) && !s(x.text)) bad.push(`${p} 새 글이 빔`); else if (KEEP.includes(x.result)) o.left.push({ part: p, result: x.result, must: !!x.mustChange }); }
  if (state === 'rest') return { ...o, act: 'rest', why: z?.why ?? k.why ?? k.by ?? '두 판정' }; if (state === 'pending') return { ...o, act: 'hold', why: list(k.pending).join(' · ') || z?.why };
  const no = (p) => list(skip.parts).includes(p); if (skip.answer) delete v.answer; if (skip.cat) delete v.cat; if (no('question') && z?.values?.grade !== undefined) { delete v.grade; if (k.values?.grade !== undefined) v.grade = k.values.grade; } // 새 질문에 붙은 등급은 질문과 함께 빠진다
  const text = (p, now) => (parts[p] && OK.includes(parts[p].result) && !no(p) ? parts[p].text : now), drop = new Set(list(z?.dropAlso).map((x) => canon(x?.t ?? x))), out = new Set(skip.removes ? [] : list(v.removeAlso).map(canon)), a = v.answer ?? b.a, adds = uniq(list(v.addAlso)).filter((t) => !drop.has(canon(t)) && canon(t) !== canon(a) && !list(skip.adds).includes(canon(t)));
  if (v.answer && drop.has(canon(v.answer))) bad.push('새 대표 정답을 dropAlso 가 뺌');
  const now = new Set(b.also.map(canon)), S = { q: text('question', b.q), h: text('hint', b.hint), e: text('explain', b.exp), a, also: [...b.also.filter((t) => !out.has(canon(t)) && canon(t) !== canon(a)), ...adds.filter((t) => !now.has(canon(t)))], g: v.grade ?? b.grade, path: v.cat ?? b.path };
  const qNew = S.q !== b.q; if (qNew && z?.values?.grade === undefined) S.g = z?.newGrade ?? k.values?.grade ?? f?.newGrade ?? regrade ?? f?.grade ?? b.grade; // 찬종: 문장이 바뀌면 등급도 그 자리에서
  const ch = [qNew && '질문', S.h !== b.hint && '힌트', S.e !== b.exp && '해설', S.a !== b.a && '대표 정답', S.g !== b.grade && '등급', S.path !== b.path && '분류'].filter(Boolean), before = new Set([b.a, ...b.also].map(canon)), after = new Set([S.a, ...S.also].map(canon));
  o.added = [S.a, ...S.also].filter((t) => !before.has(canon(t))); o.removed = [b.a, ...b.also].filter((t) => !after.has(canon(t))); if (o.added.length) ch.push('답 더함'); if (o.removed.length) ch.push('답 뺌');
  return { ...o, act: ch.length ? 'load' : 'same', set: S, ch };
}
/** 글 안에서 실제 판정 코드가 맞다고 할 낱말 묶음(이어진 다섯 어절까지 · 조사는 떼어 본다) */
const JOSA = /(?:이라고도|라고도|으로|에서|에게|이라|부터|까지|처럼|보다|마다|이라고|라고|은|는|이|가|을|를|의|에|와|과|로|도|만|라)$/;
export function seenAnswers(text, answers) {
  const ok = judge(answers), w = String(text ?? '').split(/[\s"'“”‘’《》〈〉「」『』()（）[\]·,.!?…~]+/).filter(Boolean), out = new Set();
  for (let i = 0; i < w.length; i++) for (let n = 1; n <= 5 && i + n <= w.length; n++) { const t = w.slice(i, i + n).join(' '); for (const x of [t, t.replace(JOSA, '')]) if (norm(x).length >= 2 && ok(x)) out.add(x); }
  return [...out];
}
/** 싣기 전 검사 — 하나라도 있으면 그 장은 싣지 않는다. ctx.owner = 표준형 → 켜진 카드들 · ctx.answersOf(id) */
export function gate(b, p, ctx) {
  const e = [...p.bad], S = p.set, ans = [S.a, ...S.also], old = [b.a, ...b.also], was = judge(old), now = judge(ans), newKeys = new Set(p.added.map(canon));
  for (const t of p.added) { if (was(t) && t !== S.a) e.push(`더할 "${t}" 는 이미 받아짐(쓸데없는 줄)`); if (!now(t)) e.push(`더한 "${t}" 를 판정 코드가 안 받음`); }
  for (const t of p.removed) if (now(t)) e.push(`뺀 "${t}" 가 아직 받아짐`);
  const mine = new Set(old.map(canon)); for (const t of p.added) { const c = [...(ctx.owner.get(canon(t)) ?? [])].filter((id) => id !== ctx.id && !ctx.answersOf(id).some((x) => mine.has(canon(x)))); if (c.length) e.push(`"${t}" 가 켜진 다른 카드의 답 ${c.slice(0, 4).map((i) => `#${i}`).join(' ')}`); }
  // 글에 답이 보이나 — 글이 새것이거나, 새로 더한 답이 보일 때(원래부터 있던 것은 이 판이 만든 흠이 아니다)
  for (const [k, name, prev] of [['q', '질문', b.q], ['h', '힌트', b.hint]]) { const fresh = S[k] !== prev, hit = seenAnswers(S[k], ans), had = new Set(seenAnswers(prev, old).map(canon)); for (const t of hit) if ((fresh || newKeys.size) && !had.has(canon(t))) e.push(`${name}에 답 "${t}"`); }
  if (S.h !== b.hint || newKeys.size) { const f = (h, a, also, q) => checkHint({ hint: h, answer: a, variants: also, question: q, explanation: S.e }).block, had = new Set(f(b.hint, b.a, b.also, b.q).map((x) => x.frag)); for (const x of f(S.h, S.a, S.also, S.q)) if (!had.has(x.frag)) e.push(`힌트 막힘 "${x.frag}"${x.of ? `(${x.of} 의 조각)` : ''}`); if ([...S.h].length > 120) e.push('힌트 120자 넘음'); }
  if (S.q !== b.q) { for (const x of checkAnswerSet(S.q, S.a, S.also, norm, {}).blocked) e.push(`질문에 정답 드러남 "${x.answer ?? ''}"`); if (!blankCheck(S.q, S.a).ok) e.push('질문의 빈칸 꼴'); if (!lengthCheck(S.q).ok) e.push('질문 길이'); if (formHit(S.q)) e.push(`질문 꼴 "${formHit(S.q)}"`); }
  for (const x of list(b.protected).filter((x) => x.level === 'sure')) if (!({ q: S.q, hint: S.h, exp: S.e }[x.field] ?? '').includes(x.text)) e.push(`찬종이 직접 쓴 문장이 사라짐 "${x.text.slice(0, 24)}"`);
  if (![1, 2, 3, 4, 5].includes(S.g)) e.push(`등급 ${S.g}`); if (S.path !== b.path && !ctx.catOf(S.path)) e.push(`없는 분류 ${S.path}`);
  return [...new Set(e)];
}
/** 걸린 것만 빼기 — make(skip) → 그 skip 으로 다시 세운 계획. 하나를 뺐을 때 걸림이 줄고 새 걸림이 없으면 그것을 뺀다 → { p, cut:[{ what, must, why }], left:[못 푼 걸림] } */
export function trim(b, make, ctx) {
  const skip = { adds: [], parts: [], removes: false, answer: false, cat: false }, cut = []; let p = make(skip), e = gate(b, p, ctx);
  const with_ = (u) => ({ ...skip, ...(u.add ? { adds: [...skip.adds, ...u.add.map(canon)] } : u.part ? { parts: [...skip.parts, u.part] } : { [u.key]: true }) }), S0 = { hint: ['h', b.hint], question: ['q', b.q], explain: ['e', b.exp] };
  while (e.length && !p.bad.length) {
    const S = p.set, own = p.added.filter((t) => t !== S.a), units = [...own.map((t) => ({ add: [t], what: `답 "${t}"` })), ...(own.length > 1 ? [{ add: own, what: `답 ${own.map((t) => `"${t}"`).join(' ')}` }] : []), ...[['hint', '힌트'], ['question', '질문'], ['explain', '해설']].filter(([k]) => S[S0[k][0]] !== S0[k][1]).map(([part, what]) => ({ part, what })), ...(p.removed.length ? [{ key: 'removes', what: `뺄 답 ${p.removed.map((t) => `"${t}"`).join(' ')}` }] : []), ...(S.path !== b.path ? [{ key: 'cat', what: '분류' }] : []), ...(S.a !== b.a ? [{ key: 'answer', what: `대표 정답 "${S.a}"` }] : [])];
    const hit = units.map((u) => { const s1 = with_(u), p1 = make(s1), e1 = gate(b, p1, ctx); return { u, s1, p1, e1 }; }).find((x) => x.e1.length < e.length && x.e1.every((m) => e.includes(m))); if (!hit) break;
    cut.push({ what: hit.u.what, ...(hit.u.part ? { part: hit.u.part } : {}), why: e.filter((m) => !hit.e1.includes(m)).join(' / ') }); Object.assign(skip, hit.s1); p = hit.p1; e = hit.e1;
  }
  return { p, cut, left: e };
}
const setKey = (l) => [...new Set(l.map(norm))].sort().join('|');
/** 지금 DB 의 장이 어느 쪽인가: before(고치기 전 그대로) · after(이미 실림) · drift(그 사이 바뀜) */
export function whereIs(r, b, p) {
  const eq = (S) => r.q === S.q && r.h === S.h && r.e === S.e && r.a === S.a && setKey(r.ans.filter((x) => !x.p).map((x) => x.t)) === setKey(S.also.filter((t) => norm(t) !== norm(S.a)));
  const B = { q: b.q, h: b.hint, e: b.exp, a: b.a, also: b.also };
  if (p.act === 'rest') return !r.act ? (r.ir === p.reason ? 'after' : 'drift') : eq(B) ? 'before' : 'drift';
  if (!r.act) return 'drift'; const S = p.set, gc = S.g !== b.grade, pc = S.path !== b.path;
  if (eq(S) && (!gc || r.g === S.g) && (!pc || r.path === S.path)) return 'after'; return eq(B) && (!gc || r.g === b.grade) && (!pc || r.path === b.path) ? 'before' : 'drift';
}

async function main() {
  const args = process.argv.slice(2), set = args.find((x) => /^batch-(\d+|k\d+)$/.test(x)), has = (x) => args.includes('--' + x), MODES = ['apply', 'undo', 'verify', 'sync-dev', 'unsync-dev'], modes = MODES.filter(has), mode = modes[0] ?? 'dry';
  if (!set || modes.length > 1 || args.some((x) => x.startsWith('--') && ![...MODES, 'real'].includes(x.slice(2)))) throw new Error('load.mjs batch-NNN [--' + MODES.join(' | --') + '] [--real]');
  const url = new URL(process.env.DATABASE_URL), db = url.pathname.slice(1), REAL = db === 'quizweb'; if (REAL ? url.port !== '5435' : db !== 'quizweb_dev') throw new Error('DB 길이 다름 — 실은 굴 5435 quizweb · dev 는 5434 quizweb_dev');
  const write = !['dry', 'verify'].includes(mode); if (REAL && /dev/.test(mode)) throw new Error('dev 에서만'); if (REAL && write && !has('real')) throw new Error('실 DB 에 쓰려면 --real 을 함께');
  const bdir = path.join(process.env.RECHECK_ROOT ?? DIR, set), rd = (f) => JSON.parse(fs.readFileSync(path.join(bdir, f), 'utf8')), zf = path.join(bdir, 'closure.json'), Z = fs.existsSync(zf) ? rd('closure.json') : null; if (Z && Z.done !== true) throw new Error('closure.json 이 아직 쓰는 중(done 없음)'); if (REAL && mode === 'apply' && !Z) throw new Error('실 DB 는 closure.json 이 있어야 싣는다');
  const F0 = rd('final.json'); if (F0.done !== true) throw new Error('final.json done 없음');
  const base = new Map(J('base.json').cards.map((c) => [c.id, c])), C = rd('closed.json').cards, F = new Map(F0.cards.map((c) => [c.id, c])), Zm = new Map(list(Z?.cards).map((c) => [c.id, c])), K = J(`r4/${set}-key.json`), exam = new Map([...K.gold.map((i) => [i, '숨긴 금']), ...K.seeded.map((i) => [i, '일부러 바꾼 장'])]), no = set.slice(6), TAG = `r4-${no}`, NOTE = `#${TAG} 재검수`;
  for (const id of Zm.keys()) if (!C.some((c) => c.id === id)) throw new Error(`closure #${id} 는 이 묶음의 장이 아님`);
  const reg = new Map(); for (const d of ['out', 'retry/out']) if (fs.existsSync(path.join(bdir, d))) for (const f of fs.readdirSync(path.join(bdir, d)).filter((x) => /^review-\d+-2\.json$/.test(x))) for (const c of rd(`${d}/${f}`).cards) if ([1, 2, 3, 4, 5].includes(c.grade)) reg.set(c.id, c.grade);
  const LD = path.join(DIR, 'load'), UNDO = path.join(LD, `${set}-undo-${db}.json`), SYNC = path.join(LD, `${set}-sync-${db}.json`), fread = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null);
  const pg = createRequire(new URL('../../../../server/package.json', import.meta.url))('pg'), c = new pg.Client({ connectionString: url.toString() }); await c.connect();
  console.log(`[${TAG}] ${db} · ${mode} · closure ${Z ? '있음 ' + Zm.size + '장' : '없음(final 만으로)'}`);
  const open = (await c.query('select count(*)::int n from games where ended_at is null')).rows[0].n; console.log(`열린 판 ${open}${open ? ' — 도는 판은 옛 글로 끝까지 가고 다음 판부터 새 글' : ''}`);
  await c.query(write ? 'begin' : 'begin transaction read only');
  try {
    const catRows = (await c.query(`select c1.id::int id, concat_ws(' > ',c3.name_ko,c2.name_ko,c1.name_ko) path from categories c1 left join categories c2 on c2.id=c1.parent_id left join categories c3 on c3.id=c2.parent_id`)).rows, catId = new Map(catRows.map((x) => [x.path, x.id])), catPath = new Map(catRows.map((x) => [x.id, x.path]));
    const SEL = `select q.id::int id, q.source_id sid, q.source_ref ref, q.question_text q, q.general_hint h, q.general_hint_version hv, q.explanation e, q.display_answer a, q.hint_answer ha, q.difficulty_score::int g, q.difficulty d, q.difficulty_why dw, q.score_version sv, q.worth::int w, q.category_id::int cat, q.is_active act, q.inactive_reason ir,
      (select coalesce(json_agg(json_build_object('id',x.id,'t',x.answer_text,'n',x.answer_norm,'p',x.is_primary,'note',x.note) order by x.id),'[]') from question_answers x where x.question_id=q.id) ans from questions q`;
    const row = (r) => ({ ...r, path: catPath.get(r.cat) }), all = (await c.query(SEL)).rows.map(row), M = new Map(all.map((r) => [r.id, r])), byRef = new Map(all.map((r) => [r.sid + '|' + r.ref, r]));
    const live = (id) => (REAL ? M.get(id) : byRef.get(base.get(id).srcId + '|' + base.get(id).src)); // dev 는 번호가 다를 수 있어 출처로 짝짓는다
    const DBF = { q: 'question_text', h: 'general_hint', hv: 'general_hint_version', e: 'explanation', a: 'display_answer', ha: 'hint_answer', g: 'difficulty_score', d: 'difficulty', dw: 'difficulty_why', sv: 'score_version', w: 'worth', cat: 'category_id', act: 'is_active', ir: 'inactive_reason' };
    const snap = (r) => ({ ...Object.fromEntries(Object.keys(DBF).map((k) => [k, r[k]])), ans: r.ans });
    /** from → to(글 · 값 · 답 줄). from 과 다르면 멈춘다 */
    const put = async (id, from, to) => {
      const ks = Object.keys(DBF), r = await c.query(`update questions set ${ks.map((k, i) => `${DBF[k]}=$${i + 2}`).join(', ')}, updated_at=now() where id=$1 and ${ks.map((k, i) => `${DBF[k]} is not distinct from $${i + 2 + ks.length}`).join(' and ')}`, [id, ...ks.map((k) => to[k]), ...ks.map((k) => from[k])]); if (r.rowCount !== 1) throw new Error(`#${id} 글이 그 사이 바뀜 — 전부 걷음`);
      const keep = new Map(to.ans.filter((x) => x.id).map((x) => [x.id, x])), had = new Map(from.ans.map((x) => [x.id, x])), del = [...had.keys()].filter((i) => !keep.has(i)); if (del.length) { const d = await c.query('delete from question_answers where question_id=$1 and id = any($2::bigint[])', [id, del]); if (d.rowCount !== del.length) throw new Error(`#${id} 답 줄이 그 사이 바뀜`); }
      const out = []; for (const x of to.ans) { if (x.id && had.has(x.id)) { const w = had.get(x.id); if (w.t !== x.t || w.n !== x.n) await c.query('update question_answers set answer_text=$2, answer_norm=$3 where id=$1', [x.id, x.t, x.n]); if (w.p !== x.p) await c.query('update question_answers set is_primary=$2 where id=$1', [x.id, x.p]); out.push(x); } else { const n = x.id ? await c.query('insert into question_answers (id, question_id, answer_text, answer_norm, is_primary, note) values ($1,$2,$3,$4,$5,$6) returning id::int', [x.id, id, x.t, x.n, x.p, x.note]) : await c.query('insert into question_answers (question_id, answer_text, answer_norm, is_primary, note) values ($1,$2,$3,$4,$5) returning id::int', [id, x.t, x.n, x.p, x.note]); out.push({ ...x, id: n.rows[0].id }); } }
      return { ...to, ans: out };
    };
    const flat = (x) => JSON.stringify([Object.keys(DBF).map((k) => x[k] ?? null), [...x.ans].sort((p, q) => p.id - q.id).map((y) => [y.id, y.t, y.n, y.p, y.note ?? null])]), same = (x, y) => flat(x) === flat(y), back = async (file, tag) => { const u = fread(file); if (!u) throw new Error('되돌릴 파일이 없음 ' + path.basename(file)); const off = []; for (const x of u.items) { const r = M.get(x.dbId); if (r && same(snap(r), x.after)) await put(x.dbId, x.after, x.before); else off.push(`#${x.id} ${x.answer}`); } if (off.length) throw new Error(`${tag}: 실은 뒤 다시 바뀐 장 ${off.length} — 아무것도 안 되돌림: ${off.join(' ')}`); return u; };
    // ── 되돌리기 · dev 맞추기
    if (mode === 'undo' || mode === 'unsync-dev') { const file = mode === 'undo' ? UNDO : SYNC, u = await back(file, mode); await c.query('commit'); if (REAL) { const L = u.items.filter((x) => x.ledger !== undefined); ledgerPut(L.filter((x) => x.ledger).map((x) => ({ id: x.id, question: x.before.q, ...x.ledger }))); } fs.renameSync(file, file.replace('.json', `-undone-${new Date().toISOString().replace(/\D/g, '').slice(0, 14)}.json`)); console.log('되돌림', u.items.length); await c.end(); return; }
    if (mode === 'sync-dev') { // dev 의 이 묶음 장을 실의 "고치기 전"(base.json) 글 · 값 · 답으로 — 싣기를 미리 돌려 보려고
      if (fs.existsSync(SYNC)) throw new Error('이미 맞춰 둠 — 먼저 --unsync-dev'); const items = [], none = [];
      for (const k of C) { const b = base.get(k.id), r = live(k.id); if (!r) { none.push(`#${k.id} ${b.a}`); continue; } const have = new Map(r.ans.map((x) => [x.n, x])), ans = uniqN([b.a, ...b.also]).map((t) => { const x = have.get(norm(t)); return x && x.t === t ? { ...x, p: t === b.a } : { t, n: norm(t), p: t === b.a, note: null }; }), before = snap(r), to = { ...before, q: b.q, h: b.hint, hv: b.hintVer, e: b.exp, a: b.a, ha: null, g: b.grade, d: band(b.grade), w: b.worth, cat: catId.get(b.path), act: true, ir: null, ans }; if (!to.cat) throw new Error('dev 에 없는 분류 ' + b.path); if (!same(before, to)) items.push({ id: k.id, dbId: r.id, answer: b.a, before, after: await put(r.id, before, to) }); }
      fs.mkdirSync(LD, { recursive: true }); W(SYNC, { set, db, at: new Date().toISOString(), items }); await c.query('commit'); console.log(`실의 고치기 전 글로 맞춤 ${items.length} · dev 에 없음 ${none.length} ${none.join(', ')}`); await c.end(); return; }
    // ── 셈
    const owner = new Map(), put1 = (id, l) => { for (const t of l) { const k = canon(t); if (!k) continue; if (!owner.has(k)) owner.set(k, new Set()); owner.get(k).add(id); } }, ansNow = new Map(all.filter((r) => r.act).map((r) => [r.id, r.ans.map((x) => x.t)])); for (const [id, l] of ansNow) put1(id, l);
    const Um = new Map(list(fread(UNDO)?.items).map((x) => [x.id, x])), T = { load: [], already: [], same: [], hold: [], exam: [], drift: [], gated: [], missing: [], cut: [] }, ask = [], expAns = [], left = [];
    for (const k of C) { const b = base.get(k.id), z = Zm.get(k.id), make = (skip) => planCard(b, k, F.get(k.id), z, reg.get(k.id), skip), r = live(k.id); let p = make({}); const t = { id: k.id, dbId: r?.id, answer: b.a, act: p.act, ch: p.ch ?? [] };
      if (exam.has(k.id)) { T.exam.push({ ...t, why: exam.get(k.id) }); continue; } if (p.restOther) ask.push(`#${k.id} ${b.a} → 다른 장 ${p.restOther.map((i) => '#' + i).join(' ')} 을 쉬게`); for (const x of p.left) if (x.must) left.push(`#${k.id} ${b.a} ${x.part}(${x.result})`);
      if (p.act === 'hold') { T.hold.push({ ...t, why: p.why }); continue; } if (p.act === 'same') { T.same.push(t); continue; } if (!r) { T.missing.push({ ...t, why: '이 DB 에 없음' }); continue; }
      p.reason = p.act === 'rest' ? `${TAG}-rest — ${String(p.why).slice(0, 80)}` : null; const u0 = Um.get(k.id); let tr = null; if (p.act !== 'rest') { tr = trim(b, make, { id: r.id, owner, answersOf: (id) => ansNow.get(id) ?? [], catOf: (x) => catId.get(x) }); if (!tr.left.length && tr.p.act === 'load') p = tr.p; } const at = u0 && same(snap(r), u0.after) ? 'after' : whereIs(r, b, p); if (tr?.cut.length && !tr.left.length && p === tr.p && ['before', 'after'].includes(at)) { t.ch = p.ch; const cutText = tr.cut.map((x) => `${x.what} ← ${x.why}`).join(' / '), fp = { ...(F.get(k.id)?.parts ?? {}), ...(z?.parts ?? {}) }, must = tr.cut.filter((x) => x.part && (fp[x.part]?.mustChange || list(k.rewrite).some((y) => y.part === x.part && y.mustChange))).map((x) => x.what); T.cut.push({ ...t, cut: tr.cut, must, why: `${cutText}${must.length ? ` ★ 꼭 고쳐야 하던 ${must.join(' · ')} — 옛 글이 남음` : ''}` }); }
      if (at === 'after') { T.already.push(t); continue; } if (at === 'drift') { T.drift.push({ ...t, why: r.act ? `지금 글 · 답이 고치기 전과 다름(${[r.q !== b.q && '질문', r.h !== b.hint && '힌트', r.e !== b.exp && '해설', r.a !== b.a && '대표 정답', setKey(r.ans.filter((x) => !x.p).map((x) => x.t)) !== setKey(b.also) && '인정 답', r.g !== b.grade && '등급', r.path !== b.path && '분류'].filter(Boolean).join(' · ')})` : `이미 꺼짐(${r.ir ?? ''})` }); continue; }
      const before = snap(r); if (p.act === 'rest') { T.load.push({ ...t, ch: ['쉼'], before, after: { ...before, act: false, ir: p.reason }, p }); for (const x of ansNow.get(r.id) ?? []) owner.get(canon(x))?.delete(r.id); ansNow.delete(r.id); continue; }
      const cutText = tr.cut.map((x) => `${x.what} ← ${x.why}`).join(' / '); if (tr.left.length || p !== tr.p) { T.gated.push({ ...t, why: tr.left.join(' / ') || `걸린 것을 빼니 실을 것이 없음: ${cutText}` }); continue; }
      const S = p.set, have = new Map(r.ans.map((x) => [x.n, x])), ans = uniqN([S.a, ...S.also]).map((x) => { const o = have.get(norm(x)); return o ? { ...o, ...(norm(x) === norm(S.a) ? { t: S.a, p: true } : { p: false }) } : { t: x, n: norm(x), p: x === S.a, note: /[가-힣]/.test(x) || !/[가-힣]/.test(S.a) ? NOTE : `B10 ${NOTE}` }; }), seenN = new Set(), ans1 = ans.filter((x) => !seenN.has(x.n) && seenN.add(x.n)); if (ans1.filter((x) => x.p).length !== 1) { T.gated.push({ ...t, why: '대표 정답 줄이 하나가 아님' }); continue; }
      const after = { ...before, q: S.q, h: S.h, hv: S.h !== b.hint ? HINT_VER : before.hv, e: S.e, a: S.a, ha: S.a !== b.a && before.ha != null ? S.a : before.ha, ans: ans1, cat: S.path !== b.path ? catId.get(S.path) : before.cat };
      if (S.g !== b.grade || S.q !== b.q) Object.assign(after, { g: S.g, d: band(S.g), dw: `${S.g} — ${S.q !== b.q ? '재검수에서 새 질문으로 다시 매김' : '재검수 두 판정'} — ${TAG}`, sv: TAG });
      if (S.e !== b.exp && seenAnswers(S.e, [S.a, ...S.also]).length) expAns.push('#' + k.id); T.load.push({ ...t, before, after, p, video: !!b.video }); put1(r.id, p.added); ansNow.set(r.id, [S.a, ...S.also]); }
    const n = {}, na = T.load.reduce((a, x) => a + list(x.p.added).length, 0), nr = T.load.reduce((a, x) => a + list(x.p.removed).length, 0); for (const x of T.load) for (const h of x.ch) n[h] = (n[h] ?? 0) + 1;
    console.log(`묶음 ${C.length} = 실을 장 ${T.load.length} · 이미 실림 ${T.already.length} · 고칠 것 없음 ${T.same.length} · 미결 ${T.hold.length} · 시험지(금 · 바꾼 장) ${T.exam.length} · 그 사이 바뀜 ${T.drift.length} · 그 가운데 걸린 칸만 뺀 장 ${T.cut.length} · 통째로 걸림 ${T.gated.length} · 이 DB 에 없음 ${T.missing.length}`); console.log('칸', n, `· 더할 답 ${na} · 뺄 답 ${nr} · 영상에 나온 장 ${T.load.filter((x) => x.video).length}`);
    for (const k of ['cut', 'drift', 'gated', 'hold', 'missing']) for (const x of T[k]) console.log(`  ${{ cut: '빠진 칸', drift: '바뀜', gated: '걸림', hold: '미결', missing: '없음' }[k]} #${x.id} ${x.answer} [${x.ch.join(' · ')}] ${x.why}`);
    if (ask.length) console.log('설계가 정할 것(싣지 않음):', ask.join(' / ')); if (left.length) console.log(`꼭 고쳐야 하는데 원문이 남는 칸 ${left.length}: ${left.join(' · ')}`); console.log(`새 해설에 정답 낱말이 나오는 장 ${expAns.length}(답이 나온 뒤에 보이는 글이라 막지 않음 — 켜진 카드의 해설 다섯에 둘이 그렇다)`);
    const lite = (l) => l.map(({ before, after, p, ...x }) => ({ ...x, ...(p ? { added: p.added, removed: p.removed, left: p.left } : {}) }));
    if (mode === 'verify') { // 실린 것이 정말 그대로인가 — DB 를 다시 읽어 답까지 넣어 본다
      const u = fread(UNDO); let bad = 0, tried = 0; if (!u) throw new Error('싣기 기록이 없음'); for (const x of u.items) { const r = M.get(x.dbId), f = (m) => { bad++; console.log('  틀림', '#' + x.id, x.answer, m); }; if (!r || !same(snap(r), x.after)) { f('실은 값과 다름'); continue; } if (r.ans.some((y) => y.n !== norm(y.t))) f('answer_norm'); if (r.ans.filter((y) => y.p).map((y) => y.t).join() !== r.a) f('대표 정답 줄'); const ok = judge([r.a, ...r.ans.filter((y) => !y.p).map((y) => y.t)]); for (const t of list(x.added)) { tried++; if (!ok(t)) f(`"${t}" 를 안 받음`); } for (const t of list(x.removed)) { tried++; if (ok(t)) f(`"${t}" 를 아직 받음`); } if (REAL && x.ledger !== undefined && ledgerRead().items[x.id]?.grade !== r.g) f('등급 장부'); }
      console.log(`점검 ${u.items.length}장 · 답 ${tried}개 넣어 봄 · 틀림 ${bad}`); await c.query('rollback'); await c.end(); process.exitCode = bad ? 1 : 0; return; }
    if (mode === 'apply' && T.load.length) {
      const L = REAL ? ledgerRead().items : {}, old = fread(UNDO), items = []; for (const x of T.load) { const after = await put(x.dbId, x.before, x.after), regr = x.act !== 'rest' && (x.before.q !== after.q || x.before.g !== after.g); items.push({ id: x.id, dbId: x.dbId, answer: x.answer, ch: x.ch, added: x.p.added, removed: x.p.removed, before: x.before, after, ...(regr ? { ledger: L[x.id] ? { grade: L[x.id].grade, worth: L[x.id].worth, at: L[x.id].at } : null } : {}) }); }
      const tmp = UNDO + '.tmp'; fs.mkdirSync(LD, { recursive: true }); W(tmp, { set, db, tag: TAG, hintVersion: HINT_VER, at: new Date().toISOString(), items: [...list(old?.items), ...items] }); // 되돌리기 파일부터 쓰고 커밋
      try { await c.query('commit'); } catch (e) { fs.rmSync(tmp); throw e; } fs.renameSync(tmp, UNDO); if (REAL) ledgerPut(items.filter((x) => x.ledger !== undefined).map((x) => ({ id: x.id, question: x.after.q, grade: x.after.g, worth: x.after.w, at: TAG }))); console.log(`실음 ${items.length} · 되돌리기 load/${path.basename(UNDO)}`);
    } else await c.query('rollback');
    W(path.join(process.env.RECHECK_ROOT ?? LD, `${set}-plan-${db}.json`), { set, db, mode, closure: !!Z, at: new Date().toISOString(), count: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, v.length])), ...Object.fromEntries(Object.entries(T).map(([k, v]) => [k, lite(v)])), ask, left });
  } catch (e) { try { await c.query('rollback'); } catch { /* 이미 끝남 */ } await c.end(); throw e; }
  await c.end();
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch((e) => { console.error('★', e.message); process.exit(1); });
