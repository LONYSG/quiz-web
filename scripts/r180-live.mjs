// =============================================================================
// ★★★ R180 — 진짜 AI 로 한 게임(돈이 든다) — 검사 DB 사본 · 사람 자리는 미리 쓴 글을 치는 시험 봇
//   node scripts/r180-live.mjs <이름> <사람 수 1|3> <문제 수> [주문 글]     먼저 npm run build
//   쓴 돈은 tmp/r180/spent.json 에 쌓고 월 한도 = CAP(기본 7달러) − 지금까지 → 서버가 스스로 멈춘다.
//   남기는 것: tmp/r180/<이름>.jsonl(도담이 들은 것 · 불린 까닭 · 낸 말 · 막힌 말 · 채팅) · <이름>.json(장부 · 문제별) · 그림 PNG
//   열쇠는 서버가 .env 에서 읽는다 — 여기서는 만지지 않는다.
// =============================================================================
import { spawn } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import pg from 'pg';
import { io } from 'socket.io-client';
import { BOT_ID, DEFAULT_BOT_SETTINGS } from '../shared/dist/index.js';
import { PEOPLE } from '../server/dist/bot/people.js';
import { drawPng, thumbToOps } from '../server/dist/draw/raster.js';
import { TEST_DATABASE_URL } from './test-db.mjs';
import { claimParallel } from './ui-check-parallel.mjs';
import { talkFor } from './r180-talk.mjs';

const [name, peopleN, roundsN, order = ''] = process.argv.slice(2);
const N = Number(peopleN), ROUNDS = Number(roundsN), CAP = Number(process.env.CAP ?? 7);
const OUT = path.resolve('tmp/r180'), PIC = path.resolve('docs/design/r180/games'), TRACE = path.join(OUT, `${name}.jsonl`), SPENT = path.join(OUT, 'spent.json');
mkdirSync(PIC, { recursive: true });
rmSync(TRACE, { force: true });
const spentAll = existsSync(SPENT) ? JSON.parse(readFileSync(SPENT, 'utf8')) : {};
const before = Object.values(spentAll).reduce((a, b) => a + b, 0);
console.log(`지금까지 $${before.toFixed(3)} / ${CAP}`);
if (before >= CAP) process.exit(1);
const slot = await claimParallel({ ROOT: path.resolve('.'), candidates: [3101, 3301, 4101, 5101, 6101], templateUrl: TEST_DATABASE_URL, tag: 'r180' });
const BASE = `http://localhost:${slot.port}`, NAMES = ['준호', '서연', '태민'];
const db = new pg.Client({ connectionString: slot.dbUrl });
await db.connect();
await db.query(`INSERT INTO game_settings (key, value) VALUES ('bot', $1::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [JSON.stringify({ ...DEFAULT_BOT_SETTINGS, open: 'friends', price: 0, monthlyUsd: Math.max(0, CAP - before) })]);
const srv = spawn(process.execPath, ['server/dist/index.js'], { env: { ...process.env, DATABASE_URL: slot.dbUrl, QUIZ_TEST_SERVER: '1', PORT: String(slot.port), GONGBANG: '1', SESSION_SECRET: 'r180-live-session-0123456789abcdef', BOT_BRAIN: 'claude', BOT_TRACE: TRACE, MINIGAME_TEST_STEP: '1', DRAW_TURN_ORDER: 'join' } });
let log = '';
for (const s of [srv.stdout, srv.stderr]) s.on('data', (d) => (log += d));
const until = async (f, ms, what) => { const t = Date.now() + ms; while (Date.now() < t) { if (await f()) return; await sleep(50); } throw new Error(`기다리다 끝남: ${what}`); };
const note = (what, o = {}) => appendFileSync(TRACE, `${JSON.stringify({ at: Date.now(), what, ...o })}\n`);
let gameId = null;
try {
  await until(() => fetch(`${BASE}/healthz`).then((r) => r.ok).catch(() => false), 20000, '서버');
  const P = [];
  for (let i = 0; i < N; i += 1) {
    const s = await fetch(`${BASE}/api/auth/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId: `r180l${i}`, password: 'uic1234', nickname: NAMES[i] }) });
    const cookie = /qw_session=([^;]*)/.exec(s.headers.get('set-cookie') ?? '')?.[1];
    P.push({ name: NAMES[i], cookie, view: null, snap: null });
  }
  await db.query(`UPDATE accounts SET is_friend = true WHERE login_id LIKE 'r180l%'`);
  for (const p of P) {
    p.s = io(BASE, { transports: ['websocket'], extraHeaders: { cookie: `qw_session=${p.cookie}` } });
    p.s.on('room.state', (x) => { p.snap = x; if (x.draw) p.view = x.draw; p.bot = x.bot; });
    p.s.on('room.bot', (x) => (p.bot = x));
    p.s.on('draw.state', (x) => (p.view = x.draw));
    p.s.on('game.result', (x) => (p.result = x));
    p.s.on('game.botPick', (x) => p.result?.solo && (p.result.solo.pick = x.pick));
    p.s.on('error', (e) => console.log('!!', p.name, e.message));
    await new Promise((r) => p.s.on('connect', r));
  }
  const H = P[0];
  H.s.on('chat.message', (m) => note('chat', { who: m.system ? '' : m.nickname, bot: m.accountId === BOT_ID || undefined, x: m.text }));
  H.s.on('draw.testWord', (x) => (H.wordOk = x.ok));
  H.s.emit('room.create', { title: 'R180', kind: 'draw', maxPlayers: 6 });
  await until(() => H.snap, 5000, '방');
  H.s.emit('lobby.updateSettings', { questionCount: 5, mode: 'draw', minigameRounds: ROUNDS });
  for (const p of P.slice(1)) { p.s.emit('room.join', { roomId: H.snap.room.id }); await until(() => p.snap, 5000, '입장'); }
  await sleep(300);
  H.s.emit('room.botAdd', {});
  await until(() => H.bot?.seat, 5000, '도담');
  if (order) { H.s.emit('room.botOrder', { text: order, on: true }); await until(() => H.bot?.order?.on, 3000, '주문'); }
  H.s.emit('game.start', {});
  await until(() => H.view, 15000, '시작');
  gameId = (await db.query(`SELECT max(id)::text id FROM games`)).rows[0].id;
  const idOf = (p) => p.snap.me.accountId, usedPic = new Set();
  const say = (p, x) => p.s.emit('chat.send', { text: x, epoch: null });
  for (let no = 1; no <= ROUNDS; no += 1) {
    await until(() => H.result || (H.view?.round === no && H.view.phase === 'draw'), 40000, `${no}번째`);
    if (H.result) break;
    const drawer = P.find((p) => idOf(p) === H.view.drawer) ?? null, t0 = Date.now();
    const over = () => H.result || H.view.round !== no || H.view.phase !== 'draw';
    const at = async (sec) => { while (!over() && Date.now() - t0 < sec * 1000) await sleep(50); return !over(); };
    let word;
    if (drawer) {
      // 사람 그림 = Quick, Draw! 한 장(솜씨 5 넘는 것)을 천천히 긋는다
      const pool = PEOPLE.filter((x) => x.q >= 6 && !usedPic.has(x.n));
      let pic = pool[Math.floor(Math.random() * pool.length)];
      for (let k = 0; k < 6; k += 1) { H.wordOk = undefined; H.s.emit('draw.testWord', { word: pic.n }); await until(() => H.wordOk !== undefined, 2000, '낱말'); if (H.wordOk) break; pic = pool[Math.floor(Math.random() * pool.length)]; }
      usedPic.add(pic.n);
      word = pic.n;
      void (async () => {
        await at(3);
        for (const [i, s] of pic.s.entries()) {
          for (let j = 0; j < s.length && !over(); j += 1) { drawer.s.emit('draw.stroke', { id: `h${no}-${i}`, color: '#111111', width: 6, pts: s[j].map(Math.round) }); await sleep(120); }
          await at((Date.now() - t0) / 1000 + 1.6);
        }
      })();
    }
    const T = talkFor({ no, solo: N === 1, mine: !drawer, drawer: drawer?.name });
    for (const [sec, who, x] of T.lines) {
      if (!(await at(sec))) break;
      const p = P.find((q) => q.name === who) ?? P[0];
      say(p, x);
    }
    word ??= JSON.parse(readFileSync(TRACE, 'utf8').trim().split('\n').filter((l) => l.includes('"what":"round"')).at(-1)).word;
    if (await at(T.solve)) {
      if (!drawer) word = (await db.query(`SELECT 1`), readWord());
      const g = P.find((q) => q !== drawer);
      if (g) say(g, word); // 혼자 하기에서 내가 그리면 맞힐 사람은 도담뿐 — 시간 끝까지
    }
    await until(over, 130000, `${no} 끝`);
    note('end', { no, word, solved: H.view.solved?.length ?? 0, botSolved: H.view.botSolved });
    console.log(`${no}/${ROUNDS} ${drawer?.name ?? '도담'} · ${word} · ${Math.round((Date.now() - t0) / 1000)}초`);
  }
  if (N > 1 && !H.result) { await until(() => H.view?.phase === 'king' || H.result, 15000, '그림왕'); await sleep(6000); for (const p of P) p.s.emit('draw.kingVote', { no: null }); }
  await until(() => H.result && H.result.solo?.pick !== 'wait', 30000, '결과');
  note('result', { king: H.result.drawKing && { who: H.result.drawKing.nickname, word: H.result.drawKing.keyword }, pick: H.result.solo?.pick && { word: H.result.solo.pick.keyword, text: H.result.solo.pick.text }, end: H.result.endReason, why: H.result.abortedNote });
  await sleep(3500);
} catch (e) { console.log('★ 멈춤', e.message); }
/** 도담이 둘째 제시어로 바꿨을 수 있다 — 고른 답은 밑그림의 word 줄에 */
function readWord() {
  const L = readFileSync(TRACE, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  const w = L.filter((x) => x.what === 'word').at(-1);
  return w?.word ?? L.filter((x) => x.what === 'round').at(-1).word;
}
await sleep(500);
const usage = (await db.query(`SELECT id::int, extract(epoch FROM at) * 1000 AS at, kind, model, input, output, cache_write, cache_read, usd::float, ms, first_ms, est, why FROM bot_usage ORDER BY id`)).rows;
const rounds = gameId ? (await db.query(`SELECT turn, round, drew, played, why, keyword, noticed_ms, solved_ms, answers, first_ms, ops FROM bot_draw_rounds WHERE game_id = $1 ORDER BY turn`, [gameId])).rows : [];
for (const r of rounds) if (r.ops) writeFileSync(path.join(PIC, `${name}-${String(r.round).padStart(2, '0')}-${r.drew ? '도담' : '사람'}-${r.keyword.replace(/[^0-9A-Za-z가-힣]/g, '')}.png`), drawPng(thumbToOps(r.ops.ops), 420));
const usd = usage.reduce((n, u) => n + u.usd, 0);
writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify({ name, people: N, order, usd, usage, rounds: rounds.map(({ ops, ...r }) => r) }, null, 1));
spentAll[`${name}@${new Date().toISOString().slice(5, 19)}`] = usd;
writeFileSync(SPENT, JSON.stringify(spentAll, null, 1));
writeFileSync(path.join(OUT, `${name}.server.log`), log);
console.log(`쓴 돈 $${usd.toFixed(4)} · 모두 $${(before + usd).toFixed(3)} · 오류 줄 ${(log.match(/오류|못함|실패/g) ?? []).length}`);
srv.kill();
await sleep(500);
await db.end();
await slot.release();
process.exit(0);
