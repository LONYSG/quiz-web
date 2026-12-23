#!/usr/bin/env node
// =============================================================================
// ★★★ 약한 힌트 표 (R172) — 읽기만. 식 = shared/src/hintStats.ts(관리 페이지 통계의 "약한 힌트"와 같다)
//
//   npm run hint:weak                                  ← 혼자 하기 · 최근 365일 · 본 횟수 1번 이상
//   npm run hint:weak -- --room --min 3                ← 같이 하기(힌트가 뜰 때까지 아무도 못 맞힌 문제)
//   npm run hint:weak -- --since 2026-12-01 [--until 2026-12-31] [--limit 500]   ← 한국 날짜 · until 은 그날 끝까지
//   npm run hint:weak -- --old                         ← 고치기 전 힌트의 줄도(고친 힌트는 새로 센다)
//   실 DB: node scripts/g125-db.mjs 5435 quizweb -- node scripts/hint-weak-report.mjs …
//
// 본 = 힌트를 본 횟수 · 바로 = 힌트 뒤 초성 없이 맞힘 · 초성 = 힌트 뒤 초성까지 감 · 못 = 힌트 뒤 못 맞힘(초성까지 가고도 못 맞힌 것도 든다)
// 출력: 콘솔 + tmp/hint-weak-<solo|room>.md · .json(git 밖)
// =============================================================================
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { hintCardsSql, hintVersionsSql, pct } from '../shared/dist/index.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (n, d = null) => (args.includes(n) && args[args.indexOf(n) + 1] !== undefined ? args[args.indexOf(n) + 1] : d);
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const [since, until, min, limit] = [opt('--since'), opt('--until'), Number(opt('--min', 1)), Number(opt('--limit', 100))];
if ((since && !DAY.test(since)) || (until && !DAY.test(until)) || ![min, limit].every((x) => Number.isInteger(x) && x > 0)) {
  console.error('쓰는 법: --since · --until 은 YYYY-MM-DD(한국 날짜) · --min · --limit 은 1 이상');
  process.exit(1);
}
const src = args.includes('--room') ? 'room' : 'solo';
const from = since ? new Date(`${since}T00:00:00+09:00`) : new Date(Date.now() - 365 * 86400_000);
const to = until ? new Date(Date.parse(`${until}T00:00:00+09:00`) + 86400_000) : new Date();

const db = new pg.Client({ connectionString: process.env.DATABASE_URL ?? 'postgresql://quiz:quizlocal@localhost:5434/quizweb' });
await db.connect();
await db.query('SET default_transaction_read_only = on');
const cards = (await db.query(hintCardsSql(src), [from, to, min, limit, args.includes('--old')])).rows;
const versions = (await db.query(hintVersionsSql(src), [from, to])).rows;
await db.end();

const cell = (x) => String(x ?? '').replace(/\|/g, '\\|').replace(/\s+/g, ' ');
const table = (head, rows) => [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.map(cell).join(' | ')} |`)];
const out = [
  `# 약한 힌트 — ${src === 'solo' ? '혼자 하기' : '같이 하기'} · 본 횟수 ${min}번 이상 · 예외 · 봇 · 손님 뺌`,
  '',
  ...table(['힌트 판', '본', '바로', '초성', '못', '초성까지 간 비율'], versions.map((v) => [v.version ?? '모름(판을 남기기 전)', v.seen, v.direct, v.initial, v.miss, pct(v.initial, v.seen)])),
  '',
  `카드 ${cards.length}${cards.length >= limit ? `(${limit}장까지만 — --limit)` : ''}`,
  '',
  ...table(['카드', '등급', '판', '본', '바로', '초성', '못', '초성까지', '정답', '힌트'], cards.map((c) => [`#${c.id}`, c.grade, `${c.version ?? '-'}${c.current ? '' : ' (옛 힌트)'}`, c.seen, c.direct, c.initial, c.miss, pct(c.initial, c.seen), c.answer, c.current ? c.hint : '(고치기 전 힌트)'])),
  '',
].join('\n');
console.log(out);
mkdirSync(path.join(ROOT, 'tmp'), { recursive: true });
writeFileSync(path.join(ROOT, 'tmp', `hint-weak-${src}.md`), out);
writeFileSync(path.join(ROOT, 'tmp', `hint-weak-${src}.json`), JSON.stringify({ src, from, to, min, versions, cards }, null, 1));
console.log(`→ tmp/hint-weak-${src}.md · .json`);
