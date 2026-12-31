#!/usr/bin/env node
// =============================================================================
// ★★★ R178 — 채팅 통계(DB 를 읽기만 한다 · 이름 · 아이디 · 계정 번호를 찍지 않는다)
//   npm run chat:stats                                   ← 최근 7일
//   npm run chat:stats -- --days 30
//   npm run chat:stats -- --from 2027-01-01 --to 2027-01-07   ← 한국 날짜 · 끝 날 포함
//   npm run chat:stats -- --with-excluded                ← 봇 · 예외 딱지 계정도 넣는다(기본은 뺀다)
//
//   내는 것: ① 방식별 ② 갈래별(방식마다) ③ 시간대별 ④ 자주 나온 짧은 말(6자까지 · 서로 다른 두 사람 넘게 쓴 말만 ·
//           닉네임이 들어간 말은 뺀다)
//   원문은 90일만 남는다 — 그보다 앞은 ⑤ 하루 통계(chat_daily)에서 방식별 수만 이어서 보인다.
// =============================================================================

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
try {
  process.loadEnvFile?.(path.join(ROOT, '.env'));
} catch {
  /* .env 없음 — 셸의 DATABASE_URL */
}
if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL 이 없습니다(.env 또는 셸).');
  process.exit(1);
}
const args = process.argv.slice(2);
const opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
const kst = (d) => new Date(d.getTime() + 9 * 3_600_000).toISOString().slice(0, 10);
const days = Number(opt('--days') ?? 7);
const from = opt('--from') ?? kst(new Date(Date.now() - (days - 1) * 86_400_000));
const to = opt('--to') ?? kst(new Date());
if (!(days > 0) || ![from, to].every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)) || from > to) {
  console.error('--days 는 1 이상 · --from / --to 는 2027-01-01 꼴(from ≤ to)');
  process.exit(1);
}

const MODE = { quiz: '퀴즈', minigame: '미니게임만', liar: '라이어', draw: '캐치마인드', song: '노래' };
const KIND = { chat: '보통', answer: '정답', late: '늦은 정답', masked: '가려진 글', reject: '거절', say: '설명', defense: '변론', guess: '라이어의 답', emoji: '이모티콘' };
const SHORT = 6;
const width = (s) => [...String(s)].reduce((n, c) => n + (c.charCodeAt(0) > 0x7f ? 2 : 1), 0);
const table = (head, rows) => {
  if (rows.length === 0) return console.log('  (없음)');
  const w = head.map((h, i) => Math.max(width(h), ...rows.map((r) => width(r[i]))));
  for (const r of [head, ...rows]) console.log(`  ${r.map((c, i) => (i === 0 ? String(c) + ' '.repeat(w[i] - width(c)) : ' '.repeat(w[i] - width(c)) + c)).join('  ')}`);
};

const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
await c.connect();
try {
  await c.query('BEGIN READ ONLY');
  const q = async (sql, extra = []) => (await c.query(sql, [from, to, ...extra])).rows;
  const src = `FROM chat_logs l LEFT JOIN accounts a ON a.id = l.account_id
     WHERE l.at >= ($1::date::timestamp AT TIME ZONE 'Asia/Seoul') AND l.at < (($2::date + 1)::timestamp AT TIME ZONE 'Asia/Seoul')
       AND l.speaker = 'person' ${args.includes('--with-excluded') ? '' : 'AND a.stat_exclude IS NULL'}`;
  console.log(`\n채팅 통계  ${from} ~ ${to} (한국 날짜)${args.includes('--with-excluded') ? '  봇 · 예외 계정 포함' : ''}\n`);

  console.log('1. 방식별');
  const modes = await q(`SELECT l.mode, count(*)::int n, count(DISTINCT l.account_id)::int p, count(DISTINCT l.room_id)::int r ${src} GROUP BY 1 ORDER BY 2 DESC`);
  table(['방식', '글', '말한 사람', '방'], modes.map((r) => [MODE[r.mode] ?? r.mode, r.n, r.p, r.r]));

  console.log('\n2. 갈래별');
  const kinds = await q(`SELECT l.mode, l.kind, count(*)::int n ${src} GROUP BY 1, 2 ORDER BY 1, 3 DESC`);
  table(['방식 · 갈래', '글'], kinds.map((r) => [`${MODE[r.mode] ?? r.mode} · ${KIND[r.kind] ?? r.kind}`, r.n]));

  console.log('\n3. 시간대별(한국 시각)');
  const hours = await q(`SELECT extract(hour FROM l.at AT TIME ZONE 'Asia/Seoul')::int h, count(*)::int n ${src} GROUP BY 1 ORDER BY 1`);
  table(['시', '글'], hours.map((r) => [`${String(r.h).padStart(2, '0')}시`, r.n]));

  console.log(`\n4. 자주 나온 짧은 말(${SHORT}자까지 · 두 사람 넘게 · 닉네임이 든 말은 뺌)`);
  const words = await q(
    `SELECT w, count(*)::int n, count(DISTINCT account_id)::int p
       FROM (SELECT lower(regexp_replace(btrim(l.text), '\\s+', ' ', 'g')) w, l.account_id ${src} AND l.kind IN ('chat', 'say', 'defense')) t
      WHERE char_length(w) BETWEEN 1 AND $3
        AND NOT EXISTS (SELECT 1 FROM accounts x WHERE char_length(x.nickname) >= 2 AND position(lower(x.nickname) IN t.w) > 0)
      GROUP BY 1 HAVING count(DISTINCT account_id) >= 2 ORDER BY 2 DESC, 1 LIMIT 30`,
    [SHORT],
  );
  table(['말', '번', '사람'], words.map((r) => [r.w, r.n, r.p]));

  const old = await q(
    `SELECT d.mode, sum(d.messages)::int n FROM chat_daily d
      WHERE d.day BETWEEN $1::date AND $2::date AND d.kind = '*' AND d.who = 'people'
        AND NOT EXISTS (SELECT 1 FROM chat_logs l WHERE l.at >= (d.day::timestamp AT TIME ZONE 'Asia/Seoul') AND l.at < ((d.day + 1)::timestamp AT TIME ZONE 'Asia/Seoul'))
      GROUP BY 1 ORDER BY 2 DESC`,
  );
  if (old.length > 0) {
    console.log('\n5. 원문이 지워진 날(하루 통계 · 봇 · 예외 계정 뺌)');
    table(['방식', '글'], old.map((r) => [MODE[r.mode] ?? r.mode, r.n]));
  }
  console.log('');
} finally {
  await c.end();
}
