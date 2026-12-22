// G173 ② — dev 활성 전체의 힌트 막힘을 세고 실과 짝지어 견준다(읽기만) · 짝 = source_ref(같은 것이 하나뿐일 때) 또는 같은 id + 같은 출처
import pg from 'pg';
import { checkHint } from './hint-check.mjs';
process.loadEnvFile('.env');
export const open = async (port, db) => { const u = new URL(process.env.DATABASE_URL); u.port = port; u.pathname = '/' + db; const c = new pg.Client({ connectionString: u.toString() }); await c.connect(); return c; };
export const pull = async (c) => {
  const Q = new Map((await c.query('select id::int, source_id, source_ref, question_type, question_text, display_answer, hint_answer, general_hint, general_hint_version, explanation, difficulty_score, is_active from questions')).rows.map((r) => [r.id, { ...r, ans: [] }]));
  for (const a of (await c.query('select question_id::int q, answer_text, answer_norm, is_primary, note from question_answers order by id')).rows) Q.get(a.q)?.ans.push(a);
  return Q;
};
export const blocked = (r) => !!r.general_hint && checkHint({ hint: r.general_hint, answer: r.display_answer, variants: r.ans.filter((a) => !a.is_primary).map((a) => a.answer_text), question: r.question_text, explanation: r.explanation }).block.length > 0;
export const pair = (R, D) => { // dev id → 실 줄
  const by = (M) => { const m = new Map(); for (const r of M.values()) if (r.source_ref) { const k = r.source_id + '|' + r.source_ref; (m.get(k) ?? m.set(k, []).get(k)).push(r); } return m; };
  const br = by(R), bd = by(D);
  return (d) => { const k = d.source_id + '|' + d.source_ref; if (d.source_ref && bd.get(k)?.length === 1 && br.get(k)?.length === 1) return br.get(k)[0]; const r = R.get(d.id); return r && r.source_id === d.source_id && r.source_ref === d.source_ref ? r : null; };
};
export const SEVEN = [7216, 4102, 7024, 6966, 6878, 2268, 7028];
export const FIELDS = ['question_text', 'general_hint', 'explanation', 'display_answer', 'hint_answer', 'general_hint_version'];
if (process.argv[1]?.endsWith('g173-diff.mjs')) {
  const [cr, cd] = await Promise.all([open('5435', 'quizweb'), open('5434', 'quizweb_dev')]);
  const [R, D] = await Promise.all([pull(cr), pull(cd)]); await Promise.all([cr.end(), cd.end()]);
  const P = pair(R, D), B = [...D.values()].filter((d) => d.is_active && blocked(d));
  console.log('실 활성', [...R.values()].filter((r) => r.is_active).length, '실 막힘', [...R.values()].filter((r) => r.is_active && blocked(r)).length, 'dev 활성', [...D.values()].filter((r) => r.is_active).length, 'dev 막힘', B.length);
  for (const d of [...B, ...SEVEN.map((i) => D.get(i))]) {
    const r = P(d); if (!r) { console.log('짝 없음', d.id, d.display_answer, d.source_ref); continue; }
    const da = d.ans.map((a) => a.answer_text), ra = r.ans.map((a) => a.answer_text);
    console.log(`#${d.id}${r.id === d.id ? '' : '→실#' + r.id} ${d.display_answer}${r.display_answer === d.display_answer ? '' : '→' + r.display_answer} 실활성 ${r.is_active} 다름 ${FIELDS.filter((f) => r[f] !== d[f]).join(',')} 등급 ${d.difficulty_score}/${r.difficulty_score} dev만[${da.filter((x) => !ra.includes(x)).join('|')}] 실만[${ra.filter((x) => !da.includes(x)).join('|')}] 실막힘 ${blocked(r)}`);
  }
}
