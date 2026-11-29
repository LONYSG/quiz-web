// =============================================================================
// ★★ R127 D — R126 뒤늦은 확인(dev 3001 · quizweb_dev · 실제 문제 · 실제 시간) — 소켓으로 한 판
//   node scripts/r127-dev-r126.mjs [--url http://localhost:3001]
//   ① 문제 시간 20.0~24.0초(질문 · 정답 글자 수와 함께) ② 맞힘 뒤 solo.next skip → 곧바로 다음 문제(해설 · 점 카운트 건너뜀)
//   ③ 점 카운트 중(solo.next 탭 → 카운트) 에 skip → 곧바로 ④ 두 번 보내도 한 문제만 ⑤ 넘기기 · 시간 끝 뒤에도 skip 이 먹는다
//   ★ dev 서버만(3001) — 실 서버(3000)에는 붙지 않는다
// =============================================================================

import pg from 'pg';
import { io } from 'socket.io-client';
import { DEV_DATABASE_URL } from './test-db.mjs';

const args = process.argv.slice(2);
const BASE = args.includes('--url') ? args[args.indexOf('--url') + 1] : 'http://localhost:3001';
if (/:3000\b/.test(BASE)) throw new Error('실 서버(3000)에는 붙지 않는다');
const db = new pg.Client({ connectionString: DEV_DATABASE_URL });
await db.connect();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0;
let fail = 0;
const ok = (name, cond, detail = '') => {
  if (cond) pass += 1;
  else fail += 1;
  console.log(`  ${cond ? 'OK  ' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`);
};

const loginId = 'r127dev';
const body = JSON.stringify({ loginId, password: 'dev12345', nickname: '뒤늦은확인' });
let res = await fetch(`${BASE}/api/auth/signup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body });
if (res.status !== 200) res = await fetch(`${BASE}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loginId, password: 'dev12345' }) });
const cookie = (res.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).find((c) => c.startsWith('qw_session')) ?? '';
if (!cookie) throw new Error(`로그인 실패 ${res.status}`);
const s = io(BASE, { transports: ['websocket'], extraHeaders: { cookie }, reconnection: false });
const ev = [];
for (const k of ['solo.started', 'solo.question', 'solo.result', 'solo.count', 'solo.end', 'error', 'solo.state']) s.on(k, (p) => ev.push({ k, p, at: Date.now() }));
await new Promise((r) => s.once('connect', r));
const since = (i, k) => ev.slice(i).filter((e) => e.k === k);
const wait = async (cond, ms, label) => {
  const t = Date.now();
  while (!cond()) {
    if (Date.now() - t > ms) throw new Error(`기다림 넘침: ${label}`);
    await sleep(40);
  }
};
const answerOf = async (text) => (await db.query(`SELECT qa.answer_text FROM question_answers qa JOIN questions q ON q.id = qa.question_id WHERE q.question_text = $1 ORDER BY qa.is_primary DESC, qa.id LIMIT 1`, [text])).rows[0]?.answer_text ?? null;
const lenNoSpace = (t) => [...t.replace(/\s/g, '')].length;

const rows = [];
let from = ev.length;
s.emit('solo.start', { items: { hint: 0, initial: 0, skip: 1 } });
await wait(() => since(from, 'solo.question').length > 0 || since(from, 'error').length > 0, 15000, '첫 문제');
const err = since(from, 'error')[0];
if (err) throw new Error(`시작 실패: ${JSON.stringify(err.p)}`);

// 문제 다섯(①) — 맞힘 둘(②④) · 점 카운트 중 skip(③) · 넘기기(⑤) · 시간 끝(⑤ — 실제 20초 넘게 기다림)
const plan = ['ok-skip', 'ok-count-skip', 'ok-double', 'skipitem', 'timeout'];
for (let i = 0; i < plan.length; i += 1) {
  const q = since(from, 'solo.question')[i];
  const ans = await answerOf(q.p.text);
  rows.push({ n: q.p.n, limitMs: q.p.limitMs, qLen: [...q.p.text].length, aLen: ans ? lenNoSpace(ans) : null, text: q.p.text.slice(0, 30) });
  const step = plan[i];
  if (step.startsWith('ok')) s.emit('solo.answer', { n: q.p.n, text: ans ?? '???' });
  else if (step === 'skipitem') s.emit('solo.item', { n: q.p.n, kind: 'skip' });
  await wait(() => since(from, 'solo.result').some((r) => r.p.n === q.p.n) || since(from, 'solo.end').length > 0, step === 'timeout' ? q.p.limitMs + 3000 : 4000, `${q.p.n}번 결과`);
  const r = since(from, 'solo.result').find((x) => x.p.n === q.p.n);
  if (!r || r.p.nextAt === null) break;
  const qBefore = since(from, 'solo.question').length;
  if (step === 'ok-count-skip') {
    s.emit('solo.next', { n: q.p.n });
    await wait(() => since(from, 'solo.count').some((x) => x.p.n === q.p.n), 2000, '카운트');
    await sleep(500);
  }
  const t0 = Date.now();
  s.emit('solo.next', { n: q.p.n, skip: true });
  if (step === 'ok-double') s.emit('solo.next', { n: q.p.n, skip: true });
  await wait(() => since(from, 'solo.question').length > qBefore, 3000, `${q.p.n}번 다음`);
  const dt = Date.now() - t0;
  const nq = since(from, 'solo.question')[qBefore];
  rows[rows.length - 1].ok = r.p.ok;
  rows[rows.length - 1].end = r.p.end;
  rows[rows.length - 1].nextMs = dt;
  if (step === 'ok-double') {
    await sleep(800);
    const extra = since(from, 'solo.question').length - (qBefore + 1);
    ok('④ 두 번 보내도 한 문제만 넘어간다', extra === 0, `더 나간 문제 ${extra}`);
  }
  ok(`${step === 'ok-count-skip' ? '③ 점 카운트 중' : step === 'skipitem' ? '⑤ 넘기기 뒤' : step === 'timeout' ? '⑤ 시간 끝 뒤' : '② 맞힘 뒤'} skip → 곧바로 다음 문제(${dt}ms · 새 문제 시간은 나간 때부터)`, dt < 800 && nq.p.n === q.p.n + 1 && Math.abs(nq.p.endsAt - nq.at - nq.p.limitMs) < 1500, JSON.stringify({ dt, n: nq.p.n }));
}
console.log('\n  ① 문제 시간(질문 글자 · 정답 글자 띄어쓰기 빼고 · 시간):');
for (const r of rows) console.log(`     ${r.n}번  질문 ${r.qLen}자 · 정답 ${r.aLen}자 → ${(r.limitMs / 1000).toFixed(1)}초  (${r.text}…)`);
ok('① 문제 시간이 모두 20.0~24.0초', rows.length >= 5 && rows.every((r) => r.limitMs >= 20000 && r.limitMs <= 24000), JSON.stringify(rows.map((r) => r.limitMs)));
s.emit('solo.quit', {});
await wait(() => since(from, 'solo.end').length > 0, 6000, '끝').catch(() => undefined);
s.close();
await db.end();
console.log(`\n[결과] ${pass}/${pass + fail} 통과`);
process.exit(fail ? 1 : 0);
