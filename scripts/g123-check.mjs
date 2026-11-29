#!/usr/bin/env node
// =============================================================================
// G123 — gpt 가 낸 영상카드-01 을 기계로 본다(고쳐 쓰지 않는다 · DB 읽기만)
//   합치기: 받은것/영상카드-01-p01.json + -p02.json → 받은것/영상카드-01.json(둘 다 done 일 때)
//   본다: 개수 · 키 · 빈 칸 · 정답(인정 답)이 질문/힌트에 · hint-check · form-scan · 해설 길이(활성 카드 분포와 견줌)
//        · fix/keep/skip/need · 영상 글과 질문 · 힌트가 글자까지 같은지(fix 표시 없이 바뀐 것)
//   사용 node scripts/g123-check.mjs  → data/pipeline/audit/g123/check-out.json + 표(화면)
// =============================================================================
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { checkHint } from './hint-check.mjs';
import { formHit } from './form-scan.mjs';
import { normalizeAnswer } from '../shared/dist/normalize.js';

process.chdir(path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..'));
try { process.loadEnvFile?.('.env'); } catch { /* */ }
const read = (p) => { try { return JSON.parse(fs.readFileSync(p, 'utf8').replace(/^﻿/, '')); } catch { return null; } };
const T = 'web-desk/tone/';
const IN = read(T + '보낼것/영상카드-01.json').items;
const parts = ['p01', 'p02'].map((p) => read(`${T}받은것/영상카드-01-${p}.json`));
if (parts.some((p) => !p?.done)) { console.log('아직 — 받은 것:', parts.map((p, i) => `p0${i + 1} ${p?.done ? 'done' : '없음'}`).join(' · ')); process.exit(2); }
const OUT = parts.flatMap((p) => p.items);
fs.writeFileSync(T + '받은것/영상카드-01.json', JSON.stringify({ done: true, note: 'G123 이 p01 + p02 를 합침(글은 gpt 가 낸 그대로)', items: OUT }, null, 1) + '\n');

const c = new pg.Client({ connectionString: process.env.DATABASE_URL }); await c.connect();
const lens = (await c.query(`select length(explanation) n from questions where is_active and explanation is not null`)).rows.map((r) => r.n).sort((a, b) => a - b);
await c.end();
const pct = (p) => lens[Math.floor(lens.length * p)];
const P90 = pct(0.9), P99 = pct(0.99), MED = pct(0.5);

const inKeys = IN.map((x) => x.key), outKeys = OUT.map((x) => x.key);
const res = { count: { in: IN.length, out: OUT.length }, keyMissing: inKeys.filter((k) => !outKeys.includes(k)), keyExtra: outKeys.filter((k) => !inKeys.includes(k)),
  orderSame: JSON.stringify(inKeys) === JSON.stringify(outKeys), expLen: { median: MED, p90: P90, p99: P99 }, rows: [] };
const has = (text, words) => { const t = normalizeAnswer(text ?? ''); return words.filter((w) => { const n = normalizeAnswer(w); return n.length >= 2 && t.includes(n); }); };
for (const o of OUT) {
  const i = IN.find((x) => x.key === o.key); if (!i) continue;
  const words = [i.answer, ...(i.also ?? [])];
  const fixF = (o.fix ?? []).map((f) => f.field);
  const r = { key: o.key, answer: i.answer, new: !i.card, skip: !!o.skip, keep: o.keep ?? [], need: o.need || '', fix: fixF, issues: [] };
  if (!o.skip) {
    for (const f of ['question', 'hint', 'exp']) if (!String(o[f] ?? '').trim()) r.issues.push(`빈 칸 ${f}`);
    const qa = has(o.question, words), ha = has(o.hint, words);
    if (qa.length) r.issues.push(`질문에 정답 "${qa.join(', ')}"`);
    if (ha.length) r.issues.push(`힌트에 정답 "${ha.join(', ')}"`);
    const hc = checkHint({ hint: o.hint, answer: i.answer, variants: i.also ?? [], question: o.question, explanation: o.exp });
    for (const b of hc.block) r.issues.push(`hint-check 막힘 ${b.kind}:${b.frag}`);
    for (const w of hc.warn) r.warn = [...(r.warn ?? []), `${w.kind}${w.frag ? ':' + w.frag : ''}`];
    const fh = formHit(o.question); if (fh) r.issues.push(`form-scan "${fh}"`);
    const L = (o.exp ?? '').length; r.expLen = L;
    if (L > P99) r.issues.push(`해설 길이 ${L}자(활성 카드 99% 선 ${P99}자 넘음)`); else if (L > P90) r.warn = [...(r.warn ?? []), `해설 ${L}자(90% 선 ${P90} 넘음)`];
    if (o.question !== i.video.question && !fixF.includes('q')) r.issues.push('질문이 영상 글과 다름(fix 표시 없음)');
    if (o.hint !== i.video.hint && !fixF.includes('hint')) r.issues.push('힌트가 영상 글과 다름(fix 표시 없음)');
    if (o.question === i.video.question && fixF.includes('q')) r.issues.push('fix q 라면서 질문이 영상 글 그대로');
    if (o.hint === i.video.hint && fixF.includes('hint')) r.issues.push('fix hint 라면서 힌트가 영상 글 그대로');
    if (i.card && o.keep?.includes('exp') && o.exp !== i.card.explanation) r.issues.push('keep exp 인데 해설이 지금 카드와 다름');
  } else if (!i.card) r.issues.push('새 카드인데 skip(지시서: 새 문제는 생략 못 함)');
  r.state = o.skip ? 'skip' : o.need ? 'need' : fixF.length ? 'fix' : (o.keep?.length ? 'keep' : 'ready');
  res.rows.push(r);
}
const by = (s) => res.rows.filter((r) => r.state === s).map((r) => r.key);
res.tally = { ready: by('ready'), fix: by('fix'), keep: by('keep'), skip: by('skip'), need: by('need'), issues: res.rows.filter((r) => r.issues.length).map((r) => r.key) };
fs.writeFileSync('data/pipeline/audit/g123/check-out.json', JSON.stringify(res, null, 1));
console.log(`개수 in ${IN.length} / out ${OUT.length} · 키 빠짐 ${res.keyMissing.length} · 더함 ${res.keyExtra.length} · 순서 ${res.orderSame ? '같음' : '다름'} · 해설 길이 기준 중앙 ${MED} · 90% ${P90} · 99% ${P99}`);
for (const [k, v] of Object.entries(res.tally)) console.log(`${k} ${v.length}: ${v.join(' ')}`);
for (const r of res.rows) if (r.issues.length || r.warn?.length || r.need || r.fix.length || r.skip) console.log(r.key, r.answer, r.state, r.fix.join('/'), '|', r.issues.join(' · '), r.warn ? '| 경고 ' + r.warn.join(' · ') : '', r.need ? '| need ' + r.need : '');
