// =============================================================================
// ★★★ R168 봇 시나리오 — bot.mjs 가 부른다(SCENARIOS.r168). 서버 = SOLO=1 BELT=1 · 문제 20초 · 해설은 진짜 시간
//   ① 신호로 끔(배포): 문제 푸는 중 → 켠 뒤 그 문제부터 · 맞힌 수 · 목숨 · 연 힌트 · 남은 아이템 그대로 · 끝까지 가면 최고 기록 · 띠 · 포인트 한 번
//   ② 갑자기 죽음(kill -9): 답 줄로 되살림 → 다음 차례 문제부터 · 끝나면 기록 · 포인트 한 번
//   ③ 갑자기 죽었는데 이을 수 없는 판(더 새 판이 있음): 최고 기록 · 포인트를 넣고 닫음
//   ④ 너그러운 판정: 같이 하기 방에서 인정 답에 없는 "같은 이름의 다른 표기"이 맞음 · healthz solo 수
// =============================================================================
import { SOLO_ITEMS, normalizeAnswer, flexAnswerSet, looseAnswerSet } from '../shared/dist/index.js';

export function makeR168({ makeBots, withDb, sleep, expect, expectTrue, checkSummary, answersForText, postJson, log, restartServer, startGame, BASE }) {
  const idOf = (bot) => withDb(async (c) => (await c.query(`SELECT id::text AS id FROM accounts WHERE login_id = $1`, [bot.loginId])).rows[0].id);
  const db1 = (sql, p) => withDb(async (c) => (await c.query(sql, p)).rows[0]);
  const runRow = (acc) => db1(`SELECT id::text, ended_at IS NULL AS open, paused_at IS NOT NULL AS paused, end_reason, correct, best_before, belt_after, flags FROM solo_runs WHERE account_id = $1 ORDER BY id DESC LIMIT 1`, [acc]);
  const acct = (acc) => db1(`SELECT solo_best AS best, belt_step AS belt FROM accounts WHERE id = $1`, [acc]);
  const soloGrants = (run) => withDb(async (c) => (await c.query(`SELECT amount FROM point_grants WHERE reason = 'solo' AND ref_id = $1`, [run])).rows.map((r) => r.amount));
  const healthSolo = async () => (await (await fetch(`${BASE}/healthz`)).json()).solo;

  const reset = (acc) =>
    withDb(async (c) => {
      await c.query(`DELETE FROM solo_runs WHERE account_id = $1`, [acc]);
      await c.query(`DELETE FROM point_grants WHERE account_id = $1 AND reason IN ('solo', 'belt')`, [acc]);
      await c.query(`UPDATE accounts SET solo_best = 0, belt_step = NULL, belt_at = NULL WHERE id = $1`, [acc]);
      await c.query(`INSERT INTO point_grants (account_id, amount, reason, note, seen_at) VALUES ($1, 200, 'admin', 'bot r168', now())`, [acc]);
    });
  const qs = (bot, m) => bot.since(m, 'solo.question');
  /** k 문제를 맞히고 다음 문제가 나온 때까지 */
  async function solve(bot, m, k) {
    for (let i = 0; i < k; i += 1) {
      const q = qs(bot, m).at(-1);
      bot.socket.emit('solo.answer', { n: q.n, text: (await answersForText(q.text))[0] });
      await bot.waitFor(() => bot.since(m, 'solo.result').some((r) => r.n === q.n), 5000, `${q.n}번 결과`);
      bot.socket.emit('solo.next', { n: q.n, skip: true });
      await bot.waitFor(() => qs(bot, m).at(-1).n === q.n + 1, 5000, `${q.n + 1}번 문제`);
    }
    return qs(bot, m).at(-1);
  }
  async function start(bot, items) {
    const m = bot.mark();
    bot.socket.emit('solo.start', items ? { items } : {});
    await bot.waitFor(() => qs(bot, m).length > 0, 15000, '첫 문제');
    return m;
  }
  /** 다시 켠 뒤 — 새로 붙어 판 상태를 받고 이어 한다 */
  async function resume(bot) {
    const m = bot.mark();
    await bot.connect();
    // 되살리는 중에 화면이 같이 묻는다(solo.none 이 오면 안 된다)
    bot.socket.emit('solo.sync', {});
    await bot.waitFor(() => bot.since(m, 'solo.state').length > 0, 6000, '되살림');
    await sleep(300);
    const st = bot.since(m, 'solo.state').at(-1);
    const none = bot.since(m, 'solo.none').length;
    bot.socket.emit('solo.resume', {});
    await bot.waitFor(() => qs(bot, m).length > 0, 8000, '이어 한 문제');
    return { m, st, none, q: qs(bot, m)[0] };
  }
  async function quit(bot, m) {
    bot.socket.emit('solo.quit', {});
    await bot.waitFor(() => bot.since(m, 'solo.end').length > 0, 6000, '끝');
    await sleep(200);
    return bot.since(m, 'solo.end')[0];
  }

  async function r168() {
    log('시나리오 r168 — ★★★ 서버 다시 켜기와 혼자 하기 판 · 너그러운 판정');
    const [a, b] = await makeBots(2);
    const aId = await idOf(a);
    const bId = await idOf(b);
    await reset(aId);
    await reset(bId);
    await a.connect();
    await b.connect();

    // ── ① 신호로 끔 — a 는 문제 푸는 중(3 맞힘 · 초성 씀) · b 는 해설 보는 중
    const price = Object.fromEntries(SOLO_ITEMS.map((i) => [i.kind, i.price]));
    const am = await start(a, { hint: 0, initial: 1, skip: 1 });
    const q4 = await solve(a, am, 3);
    a.socket.emit('solo.item', { n: q4.n, kind: 'initial' });
    await a.waitFor(() => a.since(am, 'solo.item').length > 0, 3000, '초성');
    const bm = await start(b);
    const bq = qs(b, bm)[0];
    b.socket.emit('solo.giveup', { n: bq.n });
    await b.waitFor(() => b.since(bm, 'solo.result').length > 0, 3000, 'b 포기');
    expect('★ /healthz solo — 도는 판 둘', await healthSolo(), 2);
    await restartServer({ graceful: true });
    let ra = await runRow(aId);
    let rb = await runRow(bId);
    expectTrue('★★★ ① 신호로 끄고 켬 — 두 판 모두 열린 채 멈춤(server_restart 로 닫히지 않음)', ra.open && ra.paused && rb.open && rb.paused, JSON.stringify({ ra, rb }));
    expect('★ ① 멈춘 판은 /healthz solo 에 안 셈(배포를 막지 않는다)', await healthSolo(), 0);
    expect('★ ① 아직 끝나지 않은 판의 포인트는 안 들어감', (await soloGrants(ra.id)).length, 0);
    const x = await resume(a);
    expectTrue('★★★ ① 돌아온 화면 — 까닭 restart · 4번째 문제 앞 · 맞힌 수 3 · 목숨 3 · 판 없음 신호 0', x.st.pausedWhy === 'restart' && x.st.heldN === 4 && x.st.correct === 3 && x.st.lives === 3 && x.none === 0, JSON.stringify({ ...x.st, none: x.none }));
    expectTrue('★★★ ① 이어 하기 — 풀던 그 문제(같은 번호 · 같은 글) · 초성 그대로 · 남은 아이템 그대로 · 온전한 시간', x.q.n === 4 && x.q.text === q4.text && Boolean(x.q.initial) && x.q.items.initial === 0 && x.q.items.skip === 1 && x.q.endsAt - Date.now() > 15000, JSON.stringify({ n: x.q.n, same: x.q.text === q4.text, ini: x.q.initial, items: x.q.items }));
    await solve(a, x.m, 1);
    const ea = await quit(a, x.m);
    ra = await runRow(aId);
    const acA = await acct(aId);
    expectTrue('★★★ ① 끝 — 맞힘 4 · 최고 4 · 띠 받음 · 넘기기 값 돌려받음', ea.correct === 4 && ea.best === 4 && acA.best === 4 && acA.belt !== null && ra.end_reason === 'quit' && ra.correct === 4 && ea.items.refunded === price.skip, JSON.stringify({ ea: { ...ea, wrongs: 0 }, acA, ra }));
    expectTrue('★★★ ① 포인트 한 줄(기출 덤 빼고 4P)', (await soloGrants(ra.id)).length === 1 && ea.earned.solo - ea.earned.video === 4, JSON.stringify({ g: await soloGrants(ra.id), e: ea.earned }));
    const y = await resume(b);
    expectTrue('★★★ ① 해설 중이던 판 — 그 해설 화면 그대로(정답 · 목숨 2) · 이어 하면 2번 문제', y.st.pausedWhy === 'restart' && y.st.heldN === null && y.st.last?.n === 1 && y.st.lives === 2 && y.q.n === 2, JSON.stringify({ why: y.st.pausedWhy, last: y.st.last?.n, lives: y.st.lives, n: y.q.n }));
    await quit(b, y.m);

    // ── ② 갑자기 죽음 — 2 맞힘 · 1 포기 뒤 4번 문제에서
    const cm = await start(a);
    await solve(a, cm, 2);
    a.socket.emit('solo.giveup', { n: 3 });
    await a.waitFor(() => a.since(cm, 'solo.result').some((r) => r.n === 3), 3000, '3번 포기');
    a.socket.emit('solo.next', { n: 3, skip: true });
    await a.waitFor(() => qs(a, cm).at(-1).n === 4, 4000, '4번');
    // ③ 용 — b 의 열린 판 둘(옛 판: 맞힘 5 · 새 판)
    const bRun = await withDb(async (c) => {
      const ins = async () => (await c.query(`INSERT INTO solo_runs (account_id, ramp_version, belt_version, flags) VALUES ($1, 1, 1, '{"pays":1}') RETURNING id::text AS id`, [bId])).rows[0].id;
      const old = await ins();
      await c.query(`INSERT INTO solo_answers (run_id, n, question_id, grade, shown_at, limit_ms, correct, "end", ms) SELECT $1, row_number() OVER (), id, 1, now(), 20000, true, 'correct', 3000 FROM (SELECT id FROM questions WHERE is_active LIMIT 5) q`, [old]);
      return { old, fresh: await ins() };
    });
    await sleep(300);
    await restartServer();
    const rc = await runRow(aId);
    expectTrue('★★★ ② 갑자기 죽고 켬 — 멈춘 판으로 되살아남', rc.open && rc.paused, JSON.stringify(rc));
    const z = await resume(a);
    expectTrue('★★★ ② 이어 하기 — 맞힌 수 2 · 목숨 2 · 4번째 문제부터', z.st.correct === 2 && z.st.lives === 2 && z.st.heldN === 4 && z.q.n === 4 && z.none === 0, JSON.stringify({ c: z.st.correct, l: z.st.lives, h: z.st.heldN, n: z.q.n, none: z.none }));
    await solve(a, z.m, 1);
    const ec = await quit(a, z.m);
    expectTrue('★★★ ② 끝 — 맞힘 3 · 최고는 4 그대로 · 포인트 한 줄', ec.correct === 3 && ec.best === 4 && (await soloGrants(rc.id)).length === 1 && ec.earned.solo - ec.earned.video === 3, JSON.stringify({ ...ec, wrongs: 0 }));

    // ── ③ 이을 수 없는 판
    const o = await db1(`SELECT end_reason, correct, best_before, belt_after FROM solo_runs WHERE id = $1`, [bRun.old]);
    const f = await db1(`SELECT ended_at IS NULL AS open, paused_at IS NOT NULL AS paused FROM solo_runs WHERE id = $1`, [bRun.fresh]);
    const acB = await acct(bId);
    expectTrue('★★★ ③ 더 새 판이 있어 못 잇는 판 — server_restart 로 닫되 최고 5 · 띠 · 포인트 5P 가 들어감 · 새 판은 이어 할 수 있음', o.end_reason === 'server_restart' && o.correct === 5 && acB.best === 5 && o.belt_after !== null && acB.belt === o.belt_after && JSON.stringify(await soloGrants(bRun.old)) === '[5]' && f.open && f.paused, JSON.stringify({ o, f, acB }));
    await restartServer();
    expect('★★★ ③ 또 켜도 포인트는 한 번', JSON.stringify(await soloGrants(bRun.old)), '[5]');

    // ── ④ 너그러운 판정 — 혼자 하기에서 다른 꼴이 나오는 문제를 골라 낸다
    await b.connect();
    const m0 = b.mark();
    b.socket.emit('solo.quit', {}); // 되살아난 빈 판
    await b.waitFor(() => b.since(m0, 'solo.end').length > 0, 5000, '빈 판 끝');
    const pick = await withDb(async (c) => (await c.query(`SELECT q.id::text AS id, q.question_text AS text, q.display_answer AS d, array_agg(a.answer_text) AS a FROM questions q JOIN question_answers a ON a.question_id = q.id WHERE q.is_active AND q.status = 'approved' AND q.display_answer LIKE '%의 %' AND length(replace(q.display_answer, ' ', '')) <= 6 GROUP BY q.id ORDER BY q.id`)).rows);
    let tried = null;
    for (const p of pick) {
      const norms = new Set(p.a.map(normalizeAnswer));
      const loose = [...looseAnswerSet(p.a, norms, flexAnswerSet(p.a, norms))].find((s) => s === normalizeAnswer(p.d.replace('의 ', ' ')));
      if (loose) {
        tried = { ...p, loose };
        break;
      }
    }
    expectTrue('④ "○○의 ○○" 문제를 찾음', tried !== null);
    await fetch(`${BASE}/debug/solo-next`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ accountId: bId, ids: [tried.id] }) });
    const lm = await start(b);
    const lq = qs(b, lm)[0];
    b.socket.emit('solo.answer', { n: lq.n, text: tried.loose });
    await b.waitFor(() => b.since(lm, 'solo.result').length > 0, 4000, '너그러운 답');
    expectTrue(`★★★ ④ 혼자 하기 — "${tried.loose}"(인정 답에 없음)이 맞음`, lq.text === tried.text && b.since(lm, 'solo.result')[0].ok === true && b.since(lm, 'solo.wrong').length === 0, JSON.stringify(b.since(lm, 'solo.result')[0]));
    await quit(b, lm);

    // 같이 하기 — 같은 문제를 방에서
    a.disconnect();
    await a.connect();
    a.createRoom('R168');
    await a.waitFor(() => a.snapshot !== null, 6000, '방');
    b.join(a.snapshot.room.id);
    await b.waitFor(() => b.snapshot !== null, 6000, '입장');
    await fetch(`${BASE}/debug/next-questions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ roomId: a.snapshot.room.id, ids: [tried.id] }) });
    const gm = a.mark();
    await startGame(a, [b], 5);
    const gq = await a.waitQuestion(1, 20000);
    b.chat(tried.loose, gq.epoch);
    await a.waitFor(() => a.since(gm, 'question.resolved').length > 0, 6000, '방 정답');
    const rs = a.since(gm, 'question.resolved')[0].payload;
    expectTrue('★★★ ④ 같이 하기 — 같은 답이 맞음', gq.text === tried.text && rs.reason === 'correct' && rs.winnerAccountId === bId, JSON.stringify({ same: gq.text === tried.text, reason: rs.reason }));
    return checkSummary();
  }
  return { r168 };
}
