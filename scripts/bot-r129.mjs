// =============================================================================
// ★★ R129 봇 시나리오 — bot.mjs 가 부른다(SCENARIOS.r129 · r129off).
//   r129    서버 = SOLO=1 BELT=1 · 혼자 하기 문제 3초 · 해설은 진짜 시간(멈춤을 해설 중에 보낸다) — 넘길 때는 solo.next skip
//   r129off 서버 = SOLO=1 · BELT 없음 — 왕도는 있다가 팔리지 않는다(값 줄 없음 · 판 안 열림)
//
//   아이템 "왕도는 있다"(찬종 2026-11-30):
//   ① 띠마다(띠 없음 · 화이트 · 블루 · 퍼플 · 브라운 · 블랙) 살 수 있나 · 값 · 출발 개수 · 첫 문제 등급 = shared 표 · 못 사는 띠가 소켓으로 억지로 보내도 거절 · 화면 값이 다르면 거절
//   ② 포인트: 블루가 사서 15 → 15 + a 로 끝 → 잔액 −5 + a(+ 기출 덤) · 0개 맞히고 끝 → −5 · 지급 줄 하나(금액 = a · 내역 글 "혼자 하기 맞힘 a") · /api/me/points = /api/shop = DB
//   ③ 띠 · 기록: 블루 I(최고 15)가 사서 바로 끝 → 최고 15 그대로 · newBest 아님 · 띠 포인트 없음 / 사서 31 까지 → 퍼플 I · 띠 포인트는 차이만큼
//   ④ 멈춘 판: 건너뛴 판을 해설에서 멈춤 → 서버 다시 켬 → 이어 하기 → 끝 → 포인트 = 실제로 푼 것만(건너뛴 15 가 새지 않음)
//   ⑤ 같이 사기(힌트 1 + 왕도) · 잔액 모자람
//   ⑥ solo_answers 에 건너뛴 문제 줄 없음 · asked = 실제로 낸 수
//   ★ 부팅 정리 길(server_restart · 두 번 돌려도 같음)은 scripts/r129-check.mjs(서버 함수를 직접 부른다)
// =============================================================================

import { BELT_POINTS, SOLO_ITEMS, SOLO_RAMP, beltStepForBest, soloRoyalFor } from '../shared/dist/index.js';

const PRICE = Object.fromEntries(SOLO_ITEMS.map((i) => [i.kind, i.price]));
/** 그 맞힌 개수에서 나올 수 있는 등급 */
const gradesAt = (correct) => {
  let row = SOLO_RAMP[0];
  for (const r of SOLO_RAMP) if (correct >= r.from) row = r;
  return row.grades.map(([g]) => g);
};

export function makeR129({ makeBots, withDb, sleep, expect, expectTrue, checkSummary, answersForText, postJson, log, restartServer }) {
  const idOf = async (bot) => withDb(async (c) => (await c.query(`SELECT id::text AS id FROM accounts WHERE login_id = $1`, [bot.loginId])).rows[0]?.id ?? null);
  /** POINTS_SQL 과 같은 식(서버 식이 바뀌면 함께 · R128 같이 하기 기출 덤 항) */
  const balance = async (accountId) =>
    withDb(async (c) =>
      Number(
        (
          await c.query(
            `SELECT (SELECT count(*) FROM answer_events WHERE account_id = $1 AND accepted)::int +
                    (SELECT count(*) FROM answer_events WHERE account_id = $1 AND accepted AND video_id IS NOT NULL)::int +
                    (SELECT coalesce(sum(amount), 0) FROM minigame_rewards WHERE account_id = $1)::int +
                    (SELECT coalesce(sum(amount), 0) FROM point_grants WHERE account_id = $1)::int -
                    (SELECT coalesce(sum(amount), 0) FROM point_spends WHERE account_id = $1)::int AS bal`,
            [accountId],
          )
        ).rows[0].bal,
      ),
    );
  const setPoints = async (accountId, want) => {
    const diff = want - (await balance(accountId));
    await withDb(async (c) => {
      if (diff > 0) await c.query(`INSERT INTO point_grants (account_id, amount, reason, note, seen_at) VALUES ($1, $2, 'admin', 'bot r129', now())`, [accountId, diff]);
      if (diff < 0) await c.query(`INSERT INTO point_spends (account_id, amount, reason, ref) VALUES ($1, $2, 'bot-adjust', 'bot r129')`, [accountId, -diff]);
    });
  };
  /** 계정을 그 띠 · 최고 기록으로(띠 포인트는 그 칸까지 받은 것으로 — 차이만큼만 나가는지 보려고) · 판 기록 · 아이템 값 줄은 지운다 */
  const setBeltOf = async (accountId, step, best) =>
    withDb(async (c) => {
      await c.query(`DELETE FROM solo_runs WHERE account_id = $1`, [accountId]);
      await c.query(`DELETE FROM point_grants WHERE account_id = $1 AND reason IN ('belt', 'solo')`, [accountId]);
      await c.query(`DELETE FROM point_spends WHERE account_id = $1 AND reason = 'solo-item'`, [accountId]);
      await c.query(`UPDATE accounts SET solo_best = $2, belt_step = $3, belt_at = CASE WHEN $3::smallint IS NULL THEN NULL ELSE now() END WHERE id = $1`, [accountId, best, step]);
      if (step !== null) await c.query(`INSERT INTO point_grants (account_id, amount, reason, ref_type, note, seen_at) VALUES ($1, $2, 'belt', NULL, 'bot r129 띠', now())`, [accountId, BELT_POINTS[step]]);
    });
  const lastRun = async (accountId) =>
    withDb(
      async (c) =>
        (
          await c.query(
            `SELECT id::text AS id, correct, asked, end_reason, flags, items, ended_at IS NULL AS open, paused_at IS NOT NULL AS paused,
                    (SELECT count(*)::int FROM solo_answers a WHERE a.run_id = s.id) AS rows,
                    (SELECT count(*)::int FROM solo_answers a WHERE a.run_id = s.id AND a.correct) AS ok_rows,
                    (SELECT min(n)::int FROM solo_answers a WHERE a.run_id = s.id) AS min_n
               FROM solo_runs s WHERE account_id = $1 ORDER BY id DESC LIMIT 1`,
            [accountId],
          )
        ).rows[0] ?? null,
    );
  const soloGrants = async (accountId) => withDb(async (c) => (await c.query(`SELECT ref_id::text AS ref, amount, note FROM point_grants WHERE account_id = $1 AND reason = 'solo' ORDER BY id`, [accountId])).rows);
  const beltGrantSum = async (accountId) => withDb(async (c) => Number((await c.query(`SELECT coalesce(sum(amount), 0)::int AS s FROM point_grants WHERE account_id = $1 AND reason = 'belt'`, [accountId])).rows[0].s));
  const spendRows = async (accountId) => withDb(async (c) => (await c.query(`SELECT amount FROM point_spends WHERE account_id = $1 AND reason = 'solo-item' ORDER BY id`, [accountId])).rows.map((r) => r.amount));

  /** 판을 연다 — 거절이면 { error } · 열리면 { started, q }(첫 문제) */
  async function open(bot, payload) {
    const from = bot.mark();
    bot.socket.emit('solo.start', payload);
    await bot.waitFor(() => bot.since(from, 'solo.question').length > 0 || bot.since(from, 'error').length > 0, 15000, 'r129 첫 문제');
    const error = bot.since(from, 'error')[0] ?? null;
    return { from, error, started: bot.since(from, 'solo.started')[0] ?? null, q: bot.since(from, 'solo.question')[0] ?? null };
  }
  async function quit(bot, from) {
    bot.socket.emit('solo.quit', {});
    await bot.waitFor(() => bot.since(from, 'solo.end').length > 0, 8000, 'r129 끝');
    return bot.since(from, 'solo.end')[0];
  }
  /** 문제를 맞힌다(정답을 모르면 틀린 답 · 시간 끝) → 결과 · 다음 문제로 넘길 수 있으면 넘긴다(skip) */
  async function play(bot, from, q, { skipNext = true } = {}) {
    const ans = (await answersForText(q.text))[0];
    bot.socket.emit('solo.answer', { n: q.n, text: ans ?? '???' });
    await bot.waitFor(() => bot.since(from, 'solo.result').some((r) => r.n === q.n) || bot.since(from, 'solo.end').length > 0, 8000, `r129 ${q.n}번 결과`);
    const r = bot.since(from, 'solo.result').find((x) => x.n === q.n);
    if (skipNext && r?.nextAt) bot.socket.emit('solo.next', { n: q.n, skip: true });
    return r;
  }
  async function nextQ(bot, from, n) {
    await bot.waitFor(() => bot.since(from, 'solo.question').some((x) => x.n === n) || bot.since(from, 'solo.end').length > 0, 15000, `r129 ${n}번 문제`);
    return bot.since(from, 'solo.question').find((x) => x.n === n) ?? null;
  }

  async function r129() {
    log('시나리오 r129 — ★★ 혼자 하기 아이템 "왕도는 있다"(띠마다 값 · 출발점 · 포인트 0 · 기록 · 띠 · 멈춘 판)');
    const [a] = await makeBots(1);
    const aId = await idOf(a);
    await a.connect();
    a.leave();
    await sleep(300);

    // ── ① 띠마다
    const cases = [
      { name: '띠 없음', step: null, best: 0 },
      { name: '화이트 I', step: 0, best: 0 },
      { name: '화이트 V', step: 4, best: 12 },
      { name: '블루 I', step: 5, best: 15 },
      { name: '블루 V', step: 9, best: 27 },
      { name: '퍼플 I', step: 10, best: 30 },
      { name: '브라운 III', step: 17, best: 44 },
      { name: '블랙 I', step: 20, best: 50 },
    ];
    for (const k of cases) {
      await setBeltOf(aId, k.step, k.best);
      await setPoints(aId, 100);
      const want = soloRoyalFor(k.step);
      const me = (await postJson('/api/solo/me', undefined, a.cookie, 'GET')).json;
      if (!want) {
        // 못 사는 띠 — 소켓으로 억지로(true · 값) 보내도 거절 · 판 줄 · 값 줄 없음
        for (const royal of [true, 5]) {
          const o = await open(a, { royal });
          const run = await lastRun(aId);
          expectTrue(
            `★★ R129 ① ${k.name} — 왕도(${JSON.stringify(royal)}) 거절 · 판 안 열림 · 값 안 나감`,
            o.error !== null && /블루벨트부터/.test(o.error.message ?? '') && !o.started && run === null && (await spendRows(aId)).length === 0 && (await balance(aId)) === 100,
            JSON.stringify({ err: o.error, started: o.started, run, me: me?.belt }),
          );
        }
        continue;
      }
      // 화면 값이 다르면(띠가 바뀌었는데 화면이 옛 값) 거절
      {
        const o = await open(a, { royal: want.price + 1 });
        expectTrue(`★★ R129 ① ${k.name} — 화면 값이 다르면(${want.price + 1}P) 거절 · 값 안 나감`, o.error !== null && !o.started && (await balance(aId)) === 100, JSON.stringify(o.error));
      }
      const o = await open(a, { royal: want.price });
      const run0 = await lastRun(aId);
      const okGrade = gradesAt(want.from).includes(o.q?.grade) || (run0?.flags?.gradeFallback ?? 0) > 0;
      expectTrue(
        `★★ R129 ① ${k.name} — 값 ${want.price}P · 출발 ${want.from} · 시작 알림(started.correct · royal.from) · 첫 문제 n=1 · 맞힌 개수 ${want.from} · 등급 ${gradesAt(want.from).join('·')}(나온 ${o.q?.grade})`,
        !o.error && o.started?.correct === want.from && o.started?.royal?.from === want.from && o.started?.royal?.price === want.price && o.q?.n === 1 && o.q?.correct === want.from && okGrade,
        JSON.stringify({ err: o.error, started: o.started, q: o.q && { n: o.q.n, correct: o.q.correct, grade: o.q.grade } }),
      );
      expectTrue(`★★ R129 ① ${k.name} — 판 줄 flags.skipped = ${want.from}`, Number(run0?.flags?.skipped) === want.from, JSON.stringify(run0?.flags));
      const end = await quit(a, o.from);
      await sleep(300);
      const run = await lastRun(aId);
      const bal = await balance(aId);
      expectTrue(
        `★★ R129 ① ${k.name} — 바로 그만 → 기록 ${want.from} · 최고 ${Math.max(k.best, want.from)} · newBest 아님 · 끝 화면 royal { 건너뜀 ${want.from} } · 맞힘 포인트 0 · 잔액 100 − ${want.price}`,
        end?.correct === want.from && end?.best === Math.max(k.best, want.from) && end?.newBest === false && end?.royal?.skipped === want.from && end?.royal?.price === want.price && (end?.earned?.solo ?? 0) === 0 && bal === 100 - want.price,
        JSON.stringify({ end: end && { correct: end.correct, best: end.best, newBest: end.newBest, royal: end.royal, earned: end.earned, items: end.items }, bal }),
      );
      expectTrue(
        `★★ R129 ⑥ ${k.name} — solo_answers 는 실제로 낸 문제만(건너뛴 줄 없음 · n 1 부터) · asked = 낸 수 · 판 기록 correct = ${want.from} · items.royal 기록`,
        run && run.correct === want.from && run.asked === 1 && run.rows === 1 && run.min_n === 1 && run.items?.royal?.from === want.from && run.items?.royal?.price === want.price && (await soloGrants(aId)).length === 0,
        JSON.stringify(run),
      );
      expect(`★★ R129 ① ${k.name} — 띠 그대로(${k.step}) · 띠 포인트 안 나감`, JSON.stringify({ belt: end?.belt?.step, change: end?.belt?.change ?? null, sum: await beltGrantSum(aId) }), JSON.stringify({ belt: k.step, change: null, sum: BELT_POINTS[k.step] }));
    }

    // ── ② 포인트 — 블루가 사서 15 → 15 + a
    {
      await setBeltOf(aId, 5, 15);
      await setPoints(aId, 100);
      const o = await open(a, { royal: 5 });
      let q = o.q;
      let ok = 0;
      let vid = 0;
      for (let i = 0; i < 3 && q; i += 1) {
        const r = await play(a, o.from, q);
        if (r?.ok) {
          ok += 1;
          if (r.video) vid += 1;
        }
        if (!r?.nextAt) break;
        q = await nextQ(a, o.from, q.n + 1);
      }
      const end = await quit(a, o.from);
      await sleep(300);
      const bal = await balance(aId);
      const grants = await soloGrants(aId);
      const run = await lastRun(aId);
      const beltDue = Math.max(0, BELT_POINTS[beltStepForBest(Math.max(15, end?.correct ?? 0))] - BELT_POINTS[5]);
      expectTrue(
        `★★ R129 ② 블루 — 15 → ${15 + ok}(실제 맞힘 ${ok} · 기출 ${vid}) · 끝 화면 맞힘 포인트 = ${ok + vid} · 잔액 = 100 − 5 + ${ok + vid} + 띠 ${beltDue}(블루 I → ${beltStepForBest(15 + ok)} 차이만큼)`,
        end?.correct === 15 + ok && end?.earned?.solo === ok + vid && bal === 100 - 5 + ok + vid + beltDue && (end?.earned?.belt ?? 0) === beltDue,
        JSON.stringify({ ok, vid, end: end && { correct: end.correct, earned: end.earned }, bal }),
      );
      expectTrue(
        `★★ R129 ② 지급 줄 하나 — 금액 ${ok + vid} · 내역 글 "혼자 하기 맞힘 ${ok}"(건너뛴 수를 섞지 않음)`,
        ok === 0 ? grants.length === 0 : grants.length === 1 && grants[0].amount === ok + vid && grants[0].note.startsWith(`혼자 하기 맞힘 ${ok}`) && grants[0].ref === run.id,
        JSON.stringify(grants),
      );
      expectTrue(`★★ R129 ⑥ 판 기록 correct ${15 + ok} · asked = 낸 수(${run?.asked}) = solo_answers 줄 수 · 맞힘 줄 = ${ok}`, run?.correct === 15 + ok && run.asked === run.rows && run.ok_rows === ok, JSON.stringify(run));
      const mp = (await postJson('/api/me/points', undefined, a.cookie, 'GET')).json;
      const shop = (await postJson('/api/shop', undefined, a.cookie, 'GET')).json;
      expectTrue(`★★ R129 ② 잔액 같은 식 — /api/me/points ${mp?.balance} · /api/shop ${shop?.balance} · DB ${bal} · 혼자 하기 갈래 ${ok + vid}`, mp?.balance === bal && shop?.balance === bal && mp?.solo === ok + vid, JSON.stringify({ mp, shop: shop?.balance }));
      // 판 끝은 한 번 — 같은 판 지급 줄을 두 번째로 넣으면 DB 가 막는다(R127 그대로)
      if (ok > 0) {
        const dup = await withDb(async (c) => {
          try {
            await c.query(`INSERT INTO point_grants (account_id, amount, reason, ref_type, ref_id, seen_at) VALUES ($1, 15, 'solo', 'solo_run', $2, now())`, [aId, run.id]);
            return 'inserted';
          } catch (e) {
            return e.code;
          }
        });
        expect('★★ R129 ② 같은 판 두 번째 지급 줄은 거절(23505 — 건너뛴 15 가 뒤에 새지 않음)', dup, '23505');
      }
    }

    // ── ③ 띠 · 기록 — 블루 I(최고 15)가 사서 31 까지 → 퍼플 I · 띠 포인트는 차이만큼
    {
      await setBeltOf(aId, 5, 15);
      await setPoints(aId, 100);
      const o = await open(a, { royal: 5 });
      let q = o.q;
      let correct = 15;
      let ok = 0;
      let vid = 0;
      while (q && correct < 31) {
        const r = await play(a, o.from, q);
        if (r?.ok) {
          ok += 1;
          if (r.video) vid += 1;
        }
        correct = r?.correct ?? correct;
        if (!r?.nextAt) break;
        q = await nextQ(a, o.from, q.n + 1);
      }
      const end = correct >= 31 ? await quit(a, o.from) : (await a.waitFor(() => a.since(o.from, 'solo.end').length > 0, 8000, 'r129 ③ 끝').catch(() => false), a.since(o.from, 'solo.end')[0]);
      await sleep(300);
      const want = beltStepForBest(end?.correct ?? 0);
      const due = Math.max(0, BELT_POINTS[want] - BELT_POINTS[5]);
      expectTrue(
        `★★ R129 ③ 블루 I 사서 ${end?.correct} 까지(실제 맞힘 ${ok}) — 띠 칸 ${want}(${end?.correct >= 31 ? '퍼플 I' : '목숨이 먼저 다함'}) · 띠 포인트 ${due}(차이만큼) · 최고 ${end?.correct} · newBest`,
        end?.correct === 15 + ok && end?.belt?.step === want && (end?.earned?.belt ?? 0) === due && (await beltGrantSum(aId)) === BELT_POINTS[want] && end.best === end.correct && end.newBest === end.correct > 15,
        JSON.stringify({ end: end && { correct: end.correct, best: end.best, newBest: end.newBest, belt: end.belt, earned: end.earned }, want, due }),
      );
      expectTrue(`★★ R129 ③ 맞힘 포인트 = 실제 맞힘 ${ok} (+ 기출 ${vid})`, end?.earned?.solo === ok + vid, JSON.stringify(end?.earned));
      expectTrue(`★★ R129 ③ 31 까지 갔다(퍼플 I 오름을 실제로 봄)`, (end?.correct ?? 0) >= 31 && want === 10, JSON.stringify({ correct: end?.correct }));
    }

    // ── ④ 멈춘 판 — 건너뛴 판을 해설에서 멈춤 → 서버 다시 켬 → 이어 하기 → 끝
    {
      await setBeltOf(aId, 5, 15);
      await setPoints(aId, 100);
      let o = await open(a, { royal: 5 });
      // 첫 문제 — 맞힐 수 있는 문제가 나올 때까지(못 맞히면 그만두고 다시 · 값은 그때마다 나간다 → 잔액은 판마다 다시 맞춘다)
      let r = await play(a, o.from, o.q, { skipNext: false });
      for (let tries = 0; !r?.ok && tries < 5; tries += 1) {
        await quit(a, o.from);
        await setBeltOf(aId, 5, 15);
        await setPoints(aId, 100);
        o = await open(a, { royal: 5 });
        r = await play(a, o.from, o.q, { skipNext: false });
      }
      const v1 = r?.video ? 1 : 0;
      a.socket.emit('solo.pause', { n: o.q.n, why: 'button' });
      await a.waitFor(() => a.since(o.from, 'solo.paused').length > 0, 3000, 'r129 멈춤');
      await sleep(400);
      const st0 = await withDb(async (c) => (await c.query(`SELECT pause_state FROM solo_runs WHERE account_id = $1 AND ended_at IS NULL ORDER BY id DESC LIMIT 1`, [aId])).rows[0]?.pause_state);
      expectTrue('★★ R129 ④ 멈춘 판 상태에 왕도 기록(items.royal · 맞힌 개수 16)', st0?.items?.royal?.from === 15 && st0?.correct === 16, JSON.stringify({ royal: st0?.items?.royal, correct: st0?.correct }));
      a.disconnect();
      log('  서버를 다시 켠다(건너뛴 판이 멈춘 채 남는지)');
      await restartServer();
      await a.connect();
      const m = a.mark();
      a.socket.emit('solo.sync', {});
      await a.waitFor(() => a.since(m, 'solo.state').length > 0, 6000, 'r129 되살림');
      const st = a.since(m, 'solo.state').at(-1);
      expectTrue('★★ R129 ④ 서버 다시 켠 뒤 되살림 — 맞힌 개수 16(건너뛴 15 + 1) · 멈춘 판', st?.pausedAt > 0 && st?.correct === 16, JSON.stringify({ pausedAt: st?.pausedAt, correct: st?.correct }));
      a.socket.emit('solo.next', { n: o.q.n, skip: true });
      await a.waitFor(() => a.since(m, 'solo.resumed').length > 0, 3000, 'r129 이어 하기');
      const q2 = await nextQ(a, m, o.q.n + 1);
      expectTrue('★★ R129 ④ 이어 한 문제 — 맞힌 개수 16 · 등급은 16 구간(2·3)', q2?.correct === 16 && gradesAt(16).includes(q2.grade), JSON.stringify(q2 && { n: q2.n, correct: q2.correct, grade: q2.grade }));
      const r2 = await play(a, m, q2, { skipNext: false });
      const ok2 = r2?.ok ? 1 : 0;
      const v2 = r2?.ok && r2.video ? 1 : 0;
      const end = r2?.nextAt ? await quit(a, m) : (await a.waitFor(() => a.since(m, 'solo.end').length > 0, 8000, 'r129 ④ 끝'), a.since(m, 'solo.end')[0]);
      await sleep(300);
      const bal = await balance(aId);
      const grants = await soloGrants(aId);
      const played = 1 + ok2;
      expectTrue(
        `★★ R129 ④ 멈춘 판 끝 — 기록 ${15 + played} · 맞힘 포인트 ${played + v1 + v2}(실제로 푼 것만) · 잔액 100 − 5 + ${played + v1 + v2}`,
        end?.correct === 15 + played && end?.earned?.solo === played + v1 + v2 && end?.royal?.skipped === 15 && bal === 100 - 5 + played + v1 + v2 + (end?.earned?.belt ?? 0) && grants.length === 1 && grants[0].amount === played + v1 + v2,
        JSON.stringify({ end: end && { correct: end.correct, earned: end.earned, royal: end.royal }, bal, grants }),
      );
    }

    // ── ⑤ 같이 사기 · 잔액 모자람
    {
      await setBeltOf(aId, 10, 30);
      await setPoints(aId, 100);
      const o = await open(a, { items: { hint: 1, initial: 0, skip: 0 }, royal: 10 });
      const spentNow = await spendRows(aId);
      expectTrue(`★★ R129 ⑤ 힌트 1 + 왕도(퍼플 10P) — 값 줄 하나 ${PRICE.hint + 10}P · 출발 30`, !o.error && spentNow.length === 1 && spentNow[0] === PRICE.hint + 10 && o.q?.correct === 30, JSON.stringify({ err: o.error, spentNow, c: o.q?.correct }));
      const end = await quit(a, o.from);
      await sleep(300);
      expectTrue(
        `★★ R129 ⑤ 바로 그만 → 안 쓴 힌트 ${PRICE.hint}P 만 돌려받음 · 왕도 값은 안 돌려줌(값 줄 10) · 잔액 90`,
        end?.items?.refunded === PRICE.hint && (await spendRows(aId))[0] === 10 && (await balance(aId)) === 90 && end?.royal?.skipped === 30,
        JSON.stringify({ items: end?.items, royal: end?.royal, spend: await spendRows(aId), bal: await balance(aId) }),
      );
      // 잔액 모자람 — 블랙 20P · 잔액 19
      await setBeltOf(aId, 20, 50);
      await setPoints(aId, 19);
      const o2 = await open(a, { royal: 20 });
      expectTrue('★★ R129 ⑤ 잔액 19 · 블랙 왕도 20P — 포인트가 모자라요(판 안 열림 · 값 안 나감)', o2.error !== null && /모자라/.test(o2.error.message ?? '') && !o2.started && (await lastRun(aId)) === null && (await balance(aId)) === 19, JSON.stringify(o2.error));
      // 잔액 딱 20 — 열린다
      await setPoints(aId, 20);
      const o3 = await open(a, { royal: 20 });
      expectTrue('★★ R129 ⑤ 잔액 20 · 블랙 왕도 20P — 열림 · 출발 50 · 등급 4·5', !o3.error && o3.q?.correct === 50 && (await balance(aId)) === 0, JSON.stringify({ err: o3.error, q: o3.q && { correct: o3.q.correct, grade: o3.q.grade } }));
      if (!o3.error) await quit(a, o3.from);
    }
    await setBeltOf(aId, null, 0);
    return checkSummary();
  }

  /** BELT 를 끈 서버 — 왕도는 있다가 팔리지 않는다 */
  async function r129off() {
    log('시나리오 r129off — ★★ BELT 를 끈 서버: 왕도는 있다 안 팔림(블루 계정이 보내도)');
    const [a] = await makeBots(1);
    const aId = await idOf(a);
    await a.connect();
    a.leave();
    await sleep(300);
    await setBeltOf(aId, 10, 30);
    await setPoints(aId, 100);
    const site = (await postJson('/api/site', undefined, a.cookie, 'GET')).json;
    expectTrue('★★ R129 off — /api/site belt 없음 · solo 켜짐', site?.solo === true && !site?.belt, JSON.stringify(site));
    for (const royal of [true, 10]) {
      const o = await open(a, { royal });
      expectTrue(`★★ R129 off — 왕도(${JSON.stringify(royal)}) 거절 · 판 안 열림 · 값 안 나감`, o.error !== null && !o.started && (await lastRun(aId)) === null && (await balance(aId)) === 100, JSON.stringify(o.error));
    }
    // 왕도 없이는 그대로 열린다(출발 0)
    const o = await open(a, {});
    expectTrue('★★ R129 off — 왕도 없이 판은 그대로(맞힌 개수 0 에서)', !o.error && o.q?.correct === 0, JSON.stringify({ err: o.error, c: o.q?.correct }));
    if (!o.error) await quit(a, o.from);
    await setBeltOf(aId, null, 0);
    return checkSummary();
  }
  return { r129, r129off };
}
