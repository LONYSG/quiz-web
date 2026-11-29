#!/usr/bin/env node
// =============================================================================
// G124 2절 — V122 fix 장 → gpt 고침 묶음 web-desk/tone/보낼것/영상카드-02.json
//   한 장 = 영상카드-01 입력의 그 장 + first(gpt 첫 판 글 · 참고) + problems(V122 fix[] 의 칸 · 구절 · 까닭 · right)
//   ★ 카드 쪽 글만 고친다 — 영상 글(video)은 이미 나갔거나 설계가 따로 본다
//   받은 것(받은것/영상카드-02.json) 꼴 검사: node scripts/g124-pack.mjs --check
// =============================================================================
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { normalizeAnswer } from '../shared/dist/index.js';
import { ROOT } from './g023-common.mjs';
import { checkHint } from './hint-check.mjs';

const J = (f) => JSON.parse(readFileSync(path.join(ROOT, f), 'utf8').replace(/^﻿/, ''));
const key = (s) => normalizeAnswer(s).replace(/[^\p{L}\p{N}]/gu, '');
const OUT = 'web-desk/tone/보낼것/영상카드-02.json';
const GOTP = 'web-desk/tone/받은것/영상카드-02.json';
const V = J('data/pipeline/audit/v122-videocards.json');
if (V.done !== true) throw new Error('V122 done 아님');

if (process.argv.includes('--check')) {
  const s = J(OUT), g = J(GOTP);
  const bad = [];
  if (g.done !== true) bad.push('done 아님');
  const gi = g.items ?? [];
  if (gi.length !== s.items.length) bad.push(`개수 ${gi.length} ≠ ${s.items.length}`);
  s.items.forEach((x, i) => {
    const y = gi[i];
    if (!y || y.key !== x.key) { bad.push(`${i}: 키 ${y?.key} ≠ ${x.key}`); return; }
    for (const f of ['question', 'hint', 'exp']) if (!String(y[f] ?? '').trim() && !y.skip) bad.push(`${x.key}: ${f} 빔`);
    const ans = [x.answer, ...(x.also ?? [])].filter(Boolean);
    for (const f of ['question', 'hint']) for (const a of ans) if (key(a).length >= 2 && key(y[f] ?? '').includes(key(a))) bad.push(`${x.key}: ${f} 에 정답 "${a}"`);
    const hc = checkHint({ hint: y.hint ?? '', answer: x.answer, variants: x.also ?? [], question: y.question ?? '', explanation: y.exp ?? '' });
    if (hc.block.length) bad.push(`${x.key}: 힌트 막힘 ${hc.block.map((b) => b.frag).join('·')}`);
  });
  console.log(`[G124 영상카드-02 꼴] ${gi.length}장 · 걸림 ${bad.length}`); for (const b of bad) console.log('  ' + b);
  process.exit(0);
}

const S = new Map(J('web-desk/tone/보낼것/영상카드-01.json').items.map((x) => [x.key, x]));
const G = new Map(J('web-desk/tone/받은것/영상카드-01.json').items.map((x) => [x.key, x]));
const items = [];
for (const [k, v] of Object.entries(V.cards)) {
  if (v.verdict !== 'fix') continue;
  const s = S.get(k), g = G.get(k);
  items.push({ ...s, first: { question: g.question, hint: g.hint, exp: g.exp }, problems: (v.fix ?? []).map((f) => ({ field: f.field, span: f.span, why: f.why, right: f.right ?? '' })), webFacts: Object.entries(V.web ?? {}).filter(([n]) => n.startsWith(k + ' ')).map(([n, w]) => ({ what: n, quote: w.quote, url: w.url, result: w.result })) });
}
if (!items.length) { console.log('[G124] fix 없음 — 묶음 안 만듦'); process.exit(0); }
writeFileSync(path.join(ROOT, OUT), JSON.stringify({ done: true, note: 'G124 · 2026-11-30 — V122 가 fix 로 본 장. first = gpt 첫 판 글(영상카드-01) · problems = V122 가 찾은 곳(칸 · 구절 · 까닭 · 맞는 값). ★ 카드 쪽 글만 고친다(영상 글 video 는 그대로 둔다).', items }, null, 1) + '\n');
console.log(`[G124] ${OUT} ${items.length}장 · ${items.map((x) => `${x.key}(${x.problems.map((p) => p.field).join('·')})`).join(' ')}`);
