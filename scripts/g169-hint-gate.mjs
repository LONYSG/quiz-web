// G169 ② — 힌트 · 질문 시범 40장 게이트(DB 안 봄 · 안 씀): 힌트 막힘/경고 · 질문에 정답 드러남 · 빈칸 · 길이 · 질문 꼴
//   node scripts/g169-hint-gate.mjs <받은 json> [--list]
import { readFileSync } from 'node:fs';
import { normalizeAnswer } from '../shared/dist/index.js';
import { checkAnswerSet } from '../pipeline/lib/answer-rules.mjs';
import { blankCheck, lengthCheck } from '../pipeline/lib/question-checks.mjs';
import { checkHint } from './hint-check.mjs';
import { formHit } from './form-scan.mjs';
const IN = new Map(JSON.parse(readFileSync('web-desk/tone/보낼것/힌트-시범-40.json', 'utf8')).cards.map((c) => [c.id, c]));
const J = JSON.parse(readFileSync(process.argv[2], 'utf8')), list = process.argv.includes('--list');
let bad = 0, qn = 0; const seen = new Set();
for (const x of J.cards) {
  const c = IN.get(x.id); if (!c || c.answer !== x.answer || seen.has(x.id)) { bad++; console.log('★ 짝', x.id, x.answer); continue; } seen.add(x.id);
  const q = x.question ?? c.question, h = checkHint({ hint: x.hint, answer: c.answer, variants: c.also, question: q, explanation: c.explanation }), g = checkAnswerSet(q, c.answer, c.also, normalizeAnswer, {});
  const f = [...h.block.map((b) => `힌트 막힘 ${b.frag}`), ...(x.question ? [...[...g.blocked, ...g.dropped].map((b) => `정답 ${b.answer} ${b.why}`), !blankCheck(q, c.answer).ok && '빈칸', !lengthCheck(q).ok && '길이', formHit(q)] : [])].filter(Boolean);
  if (f.length) bad++; if (x.question) qn++;
  if (list || f.length) console.log(`#${x.id} [${c.grade}] ${c.answer}${f.length ? ' ★★ ' + f.join(' / ') : ''}\n  H ${c.hint}\n  → ${x.hint}${x.question ? `\n  Q ${c.question}\n  → ${x.question}\n  왜 ${x.why}` : ''}\n  근거 ${x.from}${x.need ? `\n  need ${x.need}` : ''}${h.warn.length ? `\n  경고 ${h.warn.map((w) => w.kind + ':' + (w.frag ?? w.word ?? '')).join(' ')}` : ''}`);
}
console.log(`장 ${seen.size}/${IN.size} · 질문 고침 ${qn} · 걸림 ${bad}`);
