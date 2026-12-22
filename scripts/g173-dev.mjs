// G173 ② — 실의 지금 글(질문 · 힌트 · 해설 · 인정 답)을 dev 42장에 맞춘다 · 실은 읽기만 · 쓰는 곳은 dev 뿐
//   사용 node scripts/g173-dev.mjs [--apply | --undo]   되돌리기 audit/g173-devsync-undo.json(덮기 전 dev 줄 전부)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { open, pull, blocked, pair, SEVEN, FIELDS } from './g173-diff.mjs';
import { guardNoOpenGames } from './g023-common.mjs';
const U = 'data/pipeline/audit/g173-devsync-undo.json', apply = process.argv.includes('--apply'), undo = process.argv.includes('--undo');
const cd = await open('5434', 'quizweb_dev');
const put = async (id, t, ans) => { // 글 + 인정 답 줄(대표 정답 줄 포함)을 그 값으로
  await cd.query(`update questions set ${FIELDS.map((f, i) => `${f}=$${i + 2}`).join(', ')}, updated_at=now() where id=$1`, [id, ...FIELDS.map((f) => t[f])]);
  if (!ans) return;
  await cd.query('delete from question_answers where question_id=$1', [id]);
  for (const a of ans) await cd.query('insert into question_answers (question_id, answer_text, answer_norm, is_primary, note) values ($1,$2,$3,$4,$5)', [id, a.answer_text, a.answer_norm, a.is_primary, a.note]);
};
const tx = async (f) => { await cd.query('begin'); try { await f(); await cd.query('commit'); } catch (e) { await cd.query('rollback'); throw e; } };
if (undo) {
  const J = JSON.parse(readFileSync(U, 'utf8')); await guardNoOpenGames(cd, 'G173 dev undo');
  await tx(async () => { for (const x of J.items) await put(x.id, x.before, x.ansChanged ? x.before.ans : null); });
  console.log('되돌림', J.items.length); await cd.end(); process.exit(0);
}
const cr = await open('5435', 'quizweb'); const [R, D] = await Promise.all([pull(cr), pull(cd)]); await cr.end();
const P = pair(R, D), T = [...new Set([...[...D.values()].filter((d) => d.is_active && blocked(d)).map((d) => d.id), ...SEVEN])];
const akey = (r) => JSON.stringify(r.ans.map((a) => [a.answer_text, a.answer_norm, a.is_primary]).sort());
const items = [];
for (const id of T) {
  const d = D.get(id), r = P(d); if (!r?.is_active || blocked(r)) throw new Error(`짝 문제 #${id}`);
  const f = FIELDS.filter((k) => d[k] !== r[k]), ansChanged = akey(d) !== akey(r); if (f.length || ansChanged) items.push({ id, realId: r.id, fields: f, ansChanged, before: d, after: r });
}
console.log(`맞출 장 ${items.length} · 질문 ${items.filter((x) => x.fields.includes('question_text')).length} · 힌트 ${items.filter((x) => x.fields.includes('general_hint')).length} · 해설 ${items.filter((x) => x.fields.includes('explanation')).length} · 인정 답 ${items.filter((x) => x.ansChanged).length}`);
if (apply && items.length) {
  if (existsSync(U)) throw new Error('되돌리기 파일이 이미 있다 — 덮지 않는다');
  await guardNoOpenGames(cd, 'G173 dev');
  writeFileSync(U, JSON.stringify({ round: 'G173', db: 'quizweb_dev', at: new Date().toISOString(), items }, null, 1) + '\n');
  await tx(async () => { for (const x of items) await put(x.id, x.after, x.ansChanged ? x.after.ans : null); });
  const N = await pull(cd); let bad = 0;
  for (const x of items) { const n = N.get(x.id); if (FIELDS.some((k) => n[k] !== x.after[k]) || akey(n) !== akey(x.after)) { bad++; console.log('다름', x.id); } }
  console.log('썼다 · 다름', bad, '· dev 활성', [...N.values()].filter((r) => r.is_active).length, '· 힌트 막힘', [...N.values()].filter((r) => r.is_active && blocked(r)).length);
}
await cd.end();
