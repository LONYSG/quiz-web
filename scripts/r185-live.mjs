// =============================================================================
// ★★★ R185 — 진짜 서버 · 진짜 AI(돈이 든다)로 재기 — 검사 DB 사본 · 사람 자리는 정해 둔 말을 치는 시험 봇 셋
//   node scripts/r185-live.mjs draw  [옛 저장소 폴더]   캐치마인드 네 문제: 정답 공개 5초 · 그림왕 투표 · 결과 화면에서 부르기(약 3분)
//   node scripts/r185-live.mjs lobby [draw|liar]       불린 직후 인사 · 로비에서 부르기(약 1분 반) — LONG=1 이면 5분 수다
//   서버는 그때의 소스를 따로 묶어 띄운다(server/dist 를 쓰지 않는다 → 다른 검사와 나란히 돌아도 된다). DRY=1 가짜 API · CAP 이 실행의 한도(달러)
//   남기는 것: tmp/r185/live-<이름>.json(줄 · 부르기 · 장부) · .md
// =============================================================================
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import pg from 'pg';
import { io } from 'socket.io-client';
import { BOT_ID, DEFAULT_BOT_SETTINGS } from '../shared/dist/index.js';
import { fakeClaude } from './fake-claude.mjs';
import { readKey } from './liar-real.mjs';
import { TEST_DATABASE_URL } from './test-db.mjs';
import { claimParallel } from './ui-check-parallel.mjs';

const [, , WHAT, ARG] = process.argv, DRY = process.env.DRY === '1', LONG = process.env.LONG === '1', CAP = Number(process.env.CAP ?? 0.6);
const OLD = WHAT === 'draw' && ARG ? path.resolve(ARG) : null, MODE = WHAT === 'lobby' ? (ARG ?? 'draw') : 'draw';
const NAME = `${WHAT}-${WHAT === 'lobby' ? MODE : OLD ? 'old' : 'new'}${LONG ? '-long' : ''}${DRY ? '-dry' : ''}`, ROOT = path.resolve('.'), OUT = path.resolve(process.env.OUTDIR ?? 'tmp/r185');
mkdirSync(OUT, { recursive: true });
const TRACE = path.join(OUT, `live-${NAME}.trace.jsonl`), SERVER = path.join(OUT, `server-${NAME}/index.mjs`), SRC = OLD ?? ROOT;
rmSync(TRACE, { force: true });
for (const [from, to] of [['index.ts', SERVER], ['draw/rasterWorker.ts', path.join(path.dirname(SERVER), 'rasterWorker.js')]]) await createRequire(path.join(ROOT, 'package.json'))('esbuild').build({ entryPoints: [path.join(SRC, 'server/src', from)], bundle: true, platform: 'node', format: 'esm', packages: 'external', outfile: to, logLevel: 'error', alias: { '@quiz/shared': path.join(SRC, 'shared/src/index.ts') } });

const until = async (f, ms, w) => { const t = Date.now() + ms; while (Date.now() < t) { const v = await f(); if (v) return v; await sleep(40); } throw new Error(`기다리다 끝남: ${w}`); };
const slot = await claimParallel({ ROOT, candidates: [3101, 3301, 4101, 6101, 3401, 4301], templateUrl: TEST_DATABASE_URL, tag: 'r185' });
const BASE = `http://localhost:${slot.port}`, db = new pg.Client({ connectionString: slot.dbUrl }), NAMES = ['준호', '서연', '태민'];
await db.connect();
const fake = DRY ? await fakeClaude((b) => {
  const c = b.messages.at(-1).content, last = typeof c === 'string' ? c : c.map((x) => x.text ?? '').join(''), sys = b.system[0].text;
  const L = /속마음이다/.test(sys) ? [{ me: [...last.matchAll(/(\d+)\) [^\n]*도담/g)].map((m) => +m[1]), all: [] }, { heart: '', itch: 0 }] : /첫 줄: \{"t":"word"/.test(last) ? [{ t: 'word', use: 1, clue: [] }, { t: 'draw', n: '몸', k: 'oval', o: [500, 500, 260, 240] }] : /그림왕을 하나/.test(sys) ? [{ t: 'vote', no: 1 }] : [{ t: 'say', x: '어 나 불렀어?' }];
  return { lines: L, firstMs: 900, usage: { input_tokens: 500, output_tokens: 60 } };
}) : null;
await db.query(`INSERT INTO game_settings (key, value) VALUES ('bot', $1::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [JSON.stringify({ ...DEFAULT_BOT_SETTINGS, open: 'friends', price: 0, monthlyUsd: CAP, liar: { ...DEFAULT_BOT_SETTINGS.liar, open: 'friends', price: 0, voice: 'B' } })]);
const srv = spawn(process.execPath, [SERVER], { env: { ...process.env, DATABASE_URL: slot.dbUrl, QUIZ_TEST_SERVER: '1', PORT: String(slot.port), GONGBANG: '1', SESSION_SECRET: 'r185-live-session-0123456789abcdef', BOT_BRAIN: 'claude', ...(DRY ? {} : { QUIZ_ANTHROPIC_API_KEY: readKey() }), BOT_TRACE: TRACE, MINIGAME_TEST_STEP: '1', DRAW_TURN_ORDER: 'join', ...(fake ? { BOT_API_URL: fake.url } : {}) } });
let log = '';
for (const s of [srv.stdout, srv.stderr]) s.on('data', (d) => (log += d));

const rec = [], T0 = Date.now(), P = [];
let bad = null, invited = 0;
const trace = () => (existsSync(TRACE) ? readFileSync(TRACE, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);
const say = (i, x, ask = false) => { rec.push({ at: Date.now(), who: NAMES[i], x, ask, phase: P[0].result ? 'result' : P[0].view?.phase ?? 'lobby' }); P[i].s.emit('chat.send', { text: x, epoch: null }); };
try {
  await until(() => fetch(`${BASE}/healthz`).then((r) => r.ok).catch(() => false), 20_000, '서버');
  for (let i = 0; i < 3; i += 1) {
    const r = await fetch(`${BASE}/api/auth/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId: `r185l${i}`, password: 'uic1234', nickname: NAMES[i] }) });
    const cookie = /qw_session=([^;]*)/.exec(r.headers.get('set-cookie') ?? '')?.[1];
    const id = (await db.query(`UPDATE accounts SET is_friend = true WHERE login_id = $1 RETURNING id::text`, [`r185l${i}`])).rows[0].id;
    const p = { id, s: io(BASE, { transports: ['websocket'], extraHeaders: { cookie: `qw_session=${cookie}` } }) };
    p.s.on('room.state', (x) => { p.room = x.room; p.bot = x.bot; if (x.draw) p.view = x.draw; });
    p.s.on('room.bot', (x) => (p.bot = x));
    p.s.on('draw.state', (x) => (p.view = x.draw));
    p.s.on('draw.king', (x) => (p.king = x));
    p.s.on('game.result', (x) => (p.result = x));
    p.s.on('error', (e) => console.log('!!', NAMES[i], e.message));
    await new Promise((ok) => p.s.on('connect', ok));
    P.push(p);
  }
  const H = P[0];
  H.s.on('chat.message', (m) => m.accountId === BOT_ID && rec.push({ at: Date.now(), who: '도담', x: m.text, phase: H.result ? 'result' : H.view?.phase ?? 'lobby' }));
  H.s.emit('room.create', { title: 'R185', kind: MODE, maxPlayers: 8 });
  const roomId = (await until(() => H.room, 5_000, '방')).id;
  H.s.emit('lobby.updateSettings', { questionCount: 5, mode: MODE, minigameRounds: 4 });
  for (const p of P.slice(1)) { p.s.emit('room.join', { roomId }); await until(() => p.room?.id === roomId, 5_000, '입장'); }
  if (WHAT === 'lobby') { say(1, '오늘 몇 판 할거임'); await sleep(900); say(2, '난 두판만 하고 잘래'); await sleep(1200); }
  invited = Date.now();
  H.s.emit('room.botAdd', {});
  await until(() => H.bot?.seat, 5_000, '도담');
  // ★ R186 — HI=1: 인사가 뜨기 전에 친구가 먼저 반긴다(인사와 첫 답이 겹치나)
  if (WHAT === 'lobby' && process.env.HI) { await sleep(900); say(1, '오 도담 왔네ㅋㅋ', true); }
  if (WHAT === 'lobby') await lobby();
  else await draw(H);
} catch (e) { bad = e.stack; console.log('★ 멈춤', e.message); }

/** [앞 말 뒤 몇 초, 누구, 말, 도담에게 한 말인가] */
async function lobby() {
  const A = [[6, 1, '도담아 안녕ㅋㅋ', true], [6, 2, '도담 너 이거 잘해?', true], [5, 0, '태민아 너 저번에 꼴찌했잖아', false], [2.2, 2, '그건 손이 미끄러진거고', false], [5, 1, '근데', true], [1.1, 1, '도담 넌', true], [1.4, 1, '밥 먹었어?', true], [6, 0, '도담아 오늘 누가 이길거 같아', true], [0.6, 2, '도담 나라고 해라', true], [8, 1, '아 배고프다', false], [8, 0, '내기할까 꼴찌가 치킨', false], [3, 2, '콜', false], [4, 1, '도담 너도 콜?', true], [7, 0, '시작한다', false]];
  const B = [[6, 2, '아까 준호 문자 봤어?', false], [3, 0, '뭔 문자', false], [3, 2, '아 아니다ㅋㅋ', false], [7, 1, '도담아 심심한데 아무말이나 해봐', true], [8, 0, 'ㅋㅋㅋㅋ', false], [7, 2, '나 물 좀', false], [9, 1, '근데 이 방 이름 누가 지음', false], [6, 0, '내가', false], [7, 1, '도담 방 이름 어때', true], [8, 2, '왔다', false], [5, 0, '늦었잖아', false], [6, 2, '도담이 나 기다렸지?', true], [9, 1, '첫판은 살살하자', false], [6, 0, '도담한테 지면 웃기겠다', false], [8, 2, '도담 자신있음?', true]];
  for (const [sec, i, x, ask] of LONG ? [...A.slice(0, -1), ...B, ...A.slice(4, 12), ...B.slice(3), A.at(-1)] : A) { await sleep(sec * 1000); say(i, x, ask); }
  await sleep(6_000);
}
async function draw(H) {
  await sleep(300);
  H.s.emit('game.start', {});
  const idx = (id) => P.findIndex((p) => p.id === id);
  for (let no = 1; no <= 4; no += 1) {
    await until(() => H.result || (H.view?.round === no && H.view.phase === 'draw'), 40_000, `${no}번째`);
    const t0 = Date.now(), d = idx(H.view.drawer), at = async (sec) => { while (Date.now() - t0 < sec * 1000 && H.view.round === no && H.view.phase === 'draw') await sleep(40); };
    if (d >= 0) for (let k = 0; k < 5; k += 1) setTimeout(() => P[d].s.emit('draw.stroke', { id: `h${no}-${k}`, color: '#111111', width: 6, pts: [200 + k * 90, 300, 260 + k * 90, 640, 420 + k * 60, 500] }), 1500 + k * 1800);
    const a = d === 1 ? 2 : 1, b = d === 2 ? 0 : 2;
    await at(9);
    say(a, d < 0 ? '도담아 그거 뭐 그리는거야' : '도담아 넌 뭐 같아?', true);
    await at(d < 0 ? 17 : 15);
    // 끝내기 — 사람이 그리면 포기 · 도담이 그리면 답을 친다
    const word = trace().filter((t) => t.what === (d < 0 ? 'word' : 'round')).at(-1)?.word;
    if (d >= 0) P[d].s.emit('draw.giveUp', {});
    else for (const p of P) p.s.emit('chat.send', { text: word, epoch: null });
    await until(() => H.view.phase !== 'draw' || H.view.round !== no, 130_000, `${no} 끝`);
    await sleep(700);
    say(b, no % 2 ? '도담아 넌 뭔지 알았어?' : '도담 솔직히 못 맞출 뻔했지', true);
    await sleep(1_500);
    say(a, no % 2 ? '도담 방금 거 몇점임?' : '도담아 다음엔 나랑 편먹자', true);
  }
  await until(() => H.result || H.king || H.view?.phase === 'king', 20_000, '그림왕').catch(() => null);
  if (!H.result) {
    await sleep(2_000);
    say(1, '도담아 누구 그림이 제일 웃겼어', true);
    await sleep(8_000);
    for (const p of P) p.s.emit('draw.kingVote', { no: null });
  }
  await until(() => H.result, 40_000, '결과');
  await sleep(1_500);
  say(2, '도담 오늘 재밌었어?', true);
  await sleep(9_000);
}
await sleep(500);
const T = trace(), usage = (await db.query(`SELECT kind, usd::float, ms, est FROM bot_usage ORDER BY id`)).rows, usd = usage.reduce((n, u) => n + u.usd, 0);
for (const p of P) p.s.disconnect();
rec.sort((a, b) => a.at - b.at);
writeFileSync(path.join(OUT, `live-${NAME}.json`), JSON.stringify({ name: NAME, usd, rec, usage, trace: T }, null, 1));
const t = (x) => ((x - T0) / 1000).toFixed(1).padStart(6), rows = [...rec.map((r) => [r.at, `${r.who}${r.ask ? '*' : ''}: ${r.x}   (${r.phase})`]), ...T.filter((x) => ['call', 'drop', 'heard'].includes(x.what)).map(({ at, room, what, ...d }) => [at, `    · ${what} ${JSON.stringify(d)}`])].sort((a, b) => a[0] - b[0]);
writeFileSync(path.join(OUT, `live-${NAME}.md`), `${rows.map(([a, x]) => `${t(a)}  ${x}`).join('\n')}\n`);
const bots = rec.filter((r) => r.who === '도담'), burst = bots.filter((r, i) => i && r.at - bots[i - 1].at < 2000).length;
const first = bots.find((r) => r.at > invited);
console.log(`${NAME} · $${usd.toFixed(4)} · 도담의 말 ${bots.length}(공개 ${bots.filter((r) => r.phase === 'reveal').length} · 결과 ${bots.filter((r) => r.phase === 'result').length} · 로비 ${bots.filter((r) => r.phase === 'lobby').length}) · 2초 안 잇달아 ${burst} · 초대→첫 말 ${first ? ((first.at - invited) / 1000).toFixed(1) : '없음'}초 · 갈래 ${JSON.stringify(Object.entries(usage.reduce((o, u) => ({ ...o, [u.kind]: +(((o[u.kind] ?? 0) + u.usd).toFixed(5)) }), {})))}`);
for (const r of rec.filter((x) => x.ask)) { const got = bots.find((x) => x.at > r.at); console.log(`   [${r.phase}] ${r.who}: ${r.x} → ${got ? `${((got.at - r.at) / 1000).toFixed(1)}초 "${got.x}"` : '답 없음'}`); }
if (/오류|못함|실패/.test(log)) console.log(log.split('\n').filter((l) => /오류|못함|실패/.test(l)).slice(0, 8).join('\n'));
srv.kill();
await sleep(300);
await db.end();
await slot.release();
await fake?.close();
process.exit(bad ? 1 : 0);
