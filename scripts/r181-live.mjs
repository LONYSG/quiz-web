// =============================================================================
// ★★★ R181 — 진짜 AI 로 솔로 그림왕 한 판(돈이 든다 · 한 장 약 0.2센트 · 월 한도 = CAP 달러로 묶음) — 검사 DB 사본. 먼저 npm run build
//   node scripts/r181-live.mjs     그림 = 시험 화면 기록(tmp/ai-draw/solo-play/결과.jsonl · 읽기만)의 획을 그대로 다시 긋는다
//   열쇠는 서버가 .env 에서 읽는다 — 여기서는 만지지 않는다.
// =============================================================================
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import pg from 'pg';
import { io } from 'socket.io-client';
import { DEFAULT_BOT_SETTINGS, DEFAULT_DRAW_SOLO } from '../shared/dist/index.js';
import { TEST_DATABASE_URL } from './test-db.mjs';
import { claimParallel } from './ui-check-parallel.mjs';

const CAP = Number(process.env.CAP ?? 0.5);
const DRAWN = new Map();
for (const l of readFileSync('tmp/ai-draw/solo-play/결과.jsonl', 'utf8').split('\n').filter(Boolean)) {
  const r = JSON.parse(l);
  if (r.kind === '그림' && !r.시험 && r.ops?.length) DRAWN.set(r.word, { ops: r.ops, was: r.pass ? '통과' : r.why });
}
// SKIP=도넛,버스 — 이 낱말의 그림은 안 쓴다(글자가 든 그림을 빼고 뒤 단계까지 갈 때)
for (const w of (process.env.SKIP ?? '').split(',')) DRAWN.delete(w);
const WORDS = JSON.parse(readFileSync('data/minigame/drawsolo/words.json', 'utf8')).words;
const slot = await claimParallel({ ROOT: path.resolve('.'), candidates: [3101, 3301, 4101, 5101, 6101], templateUrl: TEST_DATABASE_URL, tag: 'r181live' });
const BASE = `http://localhost:${slot.port}`;
const db = new pg.Client({ connectionString: slot.dbUrl });
await db.connect();
const put = (k, v) => db.query(`INSERT INTO game_settings (key, value) VALUES ($1, $2::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [k, JSON.stringify(v)]);
await put('drawsolo', { ...DEFAULT_DRAW_SOLO, open: 'friends' });
await put('bot', { ...DEFAULT_BOT_SETTINGS, monthlyUsd: CAP });
const srv = spawn(process.execPath, ['server/dist/index.js'], { env: { ...process.env, DATABASE_URL: slot.dbUrl, QUIZ_TEST_SERVER: '1', PORT: String(slot.port), GONGBANG: '1', SOLO: '1', SESSION_SECRET: 'r181-live-0123456789abcdef', BOT_BRAIN: 'claude' } });
let log = '';
for (const s of [srv.stdout, srv.stderr]) s.on('data', (d) => (log += d));
const until = async (f, ms, what) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f()) return; await sleep(20); } throw new Error(`기다리다 끝남: ${what}`); };
const rows = [];
try {
  await until(() => fetch(`${BASE}/healthz`).then((r) => r.ok).catch(() => false), 20_000, '서버');
  const s = await fetch(`${BASE}/api/auth/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId: 'r181live', password: 'uic1234', nickname: '화가' }) });
  const cookie = /qw_session=([^;]*)/.exec(s.headers.get('set-cookie') ?? '')?.[1];
  const me = (await db.query(`UPDATE accounts SET is_friend = true WHERE login_id = 'r181live' RETURNING id::text`)).rows[0].id;
  // 그림이 있는 낱말이 먼저 나오게 — 나머지는 이미 그려 본 것으로
  const old = (await db.query(`INSERT INTO drawsolo_runs (account_id, rules, ended_at, end_reason) VALUES ($1, '{}', now(), 'quit') RETURNING id`, [me])).rows[0].id;
  let k = 0;
  for (const w of WORDS) if (!DRAWN.has(w.word)) await db.query(`INSERT INTO drawsolo_pics (run_id, n, word_id, word, stage, limit_ms, draw_ms, how, strokes, pass, why) VALUES ($1, $2, $3, $4, $5, 1, 1, 'button', 0, false, 'blank')`, [old, (k += 1), w.id, w.word, w.stage]);
  const c = io(BASE, { transports: ['websocket'], extraHeaders: { cookie: `qw_session=${cookie}` } });
  let v = null;
  c.on('drawsolo.state', (x) => (v = x));
  c.on('error', (e) => console.log('!!', e.message));
  await new Promise((r) => c.on('connect', r));
  c.emit('drawsolo.start');
  await until(() => v, 8000, '시작');
  while (v.phase !== 'end' && rows.length < 30) {
    const d = DRAWN.get(v.word), n = v.n, stage = v.stage;
    // 그림이 없는 낱말은 뜻 없는 선 하나 → 탈락해서 판이 끝난다
    (d?.ops ?? [{ color: '#111111', width: 4, pts: [300, 500, 700, 520] }]).forEach((o, i) => {
      const id = `${n}-${i}`, cl = (x, m = 1000) => Math.max(0, Math.min(m, Math.round(x)));
      if (o.kind === 'fill') return c.emit('drawsolo.fill', { run: v.run, n, rr: v.rerolls, id, x: cl(o.x, 999), y: cl(o.y, 999), color: o.color });
      const pts = o.pts.map((x) => cl(x));
      for (let j = 0; j < pts.length; j += 400) c.emit('drawsolo.stroke', { id, color: o.color, width: Math.min(60, o.width), pts: pts.slice(j, j + 400), run: v.run, n, rr: v.rerolls });
    });
    const t = Date.now();
    c.emit('drawsolo.submit', { run: v.run, n, rr: v.rerolls });
    await until(() => v.phase === 'result' || v.phase === 'end', 40_000, `${n}번 판정`);
    if (v.phase === 'end') break;
    rows.push({ stage, word: v.word, was: d?.was ?? '(그림 없음)', now: v.result.pass ? '통과' : v.result.why, guesses: v.result.guesses.map((g) => g.text).join(', '), read: v.result.read, ms: Date.now() - t });
    console.log(`${stage}단계 ${v.word} — 시험 화면 ${rows.at(-1).was} → ${rows.at(-1).now} · ${rows.at(-1).guesses}${v.result.read ? ` · 글자 "${v.result.read}"` : ''} · ${(rows.at(-1).ms / 1000).toFixed(1)}초`);
    c.emit('drawsolo.next', { run: v.run, n });
    await until(() => v.n > n || v.phase === 'end', 8000, '다음');
  }
  await sleep(800);
  const e = v.end;
  const use = (await db.query(`SELECT kind, model, count(*)::int AS calls, sum(usd)::float AS usd, sum(input)::int AS input, sum(output)::int AS output FROM bot_usage GROUP BY 1, 2`)).rows;
  const pic = (await db.query(`SELECT count(*)::int AS n, avg(usd)::float AS avg, max(usd)::float AS max, avg(judge_ms)::int AS ms, percentile_cont(0.9) WITHIN GROUP (ORDER BY judge_ms)::int AS slow FROM drawsolo_pics WHERE run_id <> $1 AND tokens IS NOT NULL`, [old])).rows[0];
  const letters = (await db.query(`SELECT word, letters FROM drawsolo_pics WHERE run_id <> $1 AND letters IS NOT NULL`, [old])).rows;
  console.log('끝', { reason: e?.reason, score: e?.score, passed: e?.passed, stage: e?.stage, best: e?.best }, '\n장부', use, '\n한 장', pic, '\n글자', JSON.stringify(letters));
  writeFileSync('tmp/r181/live.json', JSON.stringify({ rows, end: { ...e, pics: undefined }, use, pic, letters }, null, 1));
} catch (err) {
  console.log(err.stack, log.slice(-1500));
  process.exitCode = 1;
} finally {
  srv.kill();
  await sleep(300);
  await db.end();
  await slot.release();
  process.exit();
}
