#!/usr/bin/env node
// XOX(2026-12-24) — 찬종이 고른 크리스마스 OX 문장을 게임 OX 미니게임 파일(data/minigame/ox/items-2.json)로 옮긴다.
//   미리 보기(아무것도 안 씀)  node scripts/xox-apply.mjs --pick 1,4,7
//   ★ 추천으로                 node scripts/xox-apply.mjs --star      전부  --all
//   파일 쓰기                  … --write        (items-2.json 만 · items.json 은 읽기만 · 다시 돌리면 같은 문장은 같은 id 로 갱신)
//   그 다음 DB 미리 보기       node scripts/g125-db.mjs 5435 quizweb -- node scripts/minigame-load.mjs --game ox
//   DB 싣기(설계가 · 백업 뒤)  위 줄 끝에 --apply
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { oxProblems } from './minigame-ox.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = path.join(ROOT, 'data/minigame/ox/items.json');
const OUT = path.join(ROOT, 'data/minigame/ox/items-2.json');
const args = process.argv.slice(2);
// --final = 찬종이 첨삭한 최종 20(영상에 쓴 글) · 없으면 처음 후보 40
const SRC = path.join(ROOT, args.includes('--final') ? 'data/pipeline/audit/xmas-ox-final.json' : 'data/pipeline/audit/xmas-ox.json');
const src = JSON.parse(readFileSync(SRC, 'utf8'));
let chosen;
if (args.includes('--all')) chosen = src;
else if (args.includes('--star')) chosen = src.filter((x) => x.star);
else if (args.includes('--pick')) {
  const raw = String(args[args.indexOf('--pick') + 1] ?? '').split(',').map((s) => s.trim());
  const missing = raw.filter((s) => !src.some((x) => String(x.n) === s));
  if (missing.length) {
    console.error(`[xox] 없는 번호: ${missing.join(', ') || '(번호를 안 적음)'}`);
    process.exit(2);
  }
  chosen = src.filter((x) => raw.includes(String(x.n)));
} else {
  console.error('사용: node scripts/xox-apply.mjs --pick 1,4,7 | --star | --all [--write]');
  process.exit(2);
}

const base = JSON.parse(readFileSync(BASE, 'utf8')).items;
const doc = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : { game: 'ox', version: 1, asOf: '2026-12-24', items: [] };
const norm = (s) => s.replace(/[^가-힣A-Za-z0-9]/g, '');
const baseNorm = new Map(base.map((x) => [norm(x.statement), x.id]));
let next = Math.max(...[...base, ...doc.items].map((x) => Number(x.id.slice(3)))) + 1;
const GRADE = { 쉬움: 1, 보통: 2, 어려움: 3 };
let bad = 0;
for (const c of chosen) {
  const tag = `xox-${c.key}`;
  const old = doc.items.find((x) => x.tags.includes(tag));
  const it = {
    id: old?.id ?? `ox-${String(next).padStart(4, '0')}`,
    status: 'verified',
    createdRound: 'XOX',
    statement: c.statement,
    answer: c.answer,
    explanation: c.explanation,
    category: c.category,
    grade: GRADE[c.level],
    trap: c.trap,
    pairId: null,
    sources: c.sources.map((s) => ({ url: s.url, note: s.title, basis: 'web', fetchedAt: '2026-12-24' })),
    tags: ['크리스마스', tag],
    verify: { round: 'XOX', checkedAt: '2026-12-24', verdict: 'ok', reason: '다른 눈이 문서를 열어 문장 · 해설 확인', proposal: null, checked: c.sources.map((s) => `web ${s.url}`) },
  };
  const p = oxProblems(it);
  const dup = baseNorm.get(norm(c.statement));
  if (dup) p.push(`있는 문장과 같음 ${dup}`);
  if (p.length) bad += 1;
  console.log(`${old ? '갱신' : '새  '} ${it.id} ← ${c.n}번 [${c.answer ? 'O' : 'X'} · 등급 ${it.grade} · ${it.category.l1}/${it.category.l2}] ${it.statement}${p.length ? `  ★ ${p.join(' · ')}` : ''}`);
  if (old) doc.items[doc.items.indexOf(old)] = it;
  else {
    doc.items.push(it);
    next += 1;
  }
}
console.log(`고른 ${chosen.length} (O ${chosen.filter((x) => x.answer).length} · X ${chosen.filter((x) => !x.answer).length}) · 형식 문제 ${bad} · items-2.json 에 모두 ${doc.items.length}`);
if (bad) process.exit(1);
if (args.includes('--write')) {
  writeFileSync(OUT, JSON.stringify(doc, null, 1) + '\n');
  console.log(`씀: ${path.relative(ROOT, OUT)}`);
} else console.log('미리 보기 — 파일을 쓰지 않음(--write 로 씀)');
