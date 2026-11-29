// =============================================================================
// ★★★ R127 봇 시나리오 — bot.mjs 가 부른다(SCENARIOS.r127). 서버 = SOLO=1 BELT=1 · 문제 1.5초 · 다음 문제 0.15초
//
//   r127 — 혼자 하기 맞힌 문제 1P(찬종 2026-11-29 "혼자하기로도 포인트 벌 수있게 · 모든 문제 균일하게 1포인트씩"):
//     한 판 = 힌트 쓰고 맞힘 d · 맞힘 a · 넘기기 c · 시간 끝 b(목숨 셋) → 잔액이 정확히 +a +d + 띠 − 쓴 아이템 값만큼
//     · 끝 화면 값(end.earned = 맞힌 문제 + 띠) · 지급 줄은 판마다 하나(seen_at 있음 — 알림 안 뜸) · 같은 판에 두 번째 줄은 DB 가 막는다
//     · 지난 판(새 코드 전에 끝난 판)은 그대로(소급 없음) · 잔액을 읽는 곳(/api/me/points · /api/shop)이 같은 값
//   ★ 서버가 다시 켜진 길(server_restart)은 scripts/r127-points-check.mjs(서버 함수를 직접 부른다)
// =============================================================================

import { SOLO_ITEMS, SOLO_POINTS_PER_CORRECT } from '../shared/dist/index.js';

const PRICE = Object.fromEntries(SOLO_ITEMS.map((i) => [i.kind, i.price]));

export function makeR127({ makeBots, withDb, sleep, expect, expectTrue, checkSummary, answersForText, postJson, log }) {
  const idOf = async (bot) => withDb(async (c) => (await c.query(`SELECT id::text AS id FROM accounts WHERE login_id = $1`, [bot.loginId])).rows[0]?.id ?? null);
  /** POINTS_SQL 과 같은 식(서버 식이 바뀌면 함께 · ★ R128 같이 하기 기출 덤 항) */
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
      if (diff > 0) await c.query(`INSERT INTO point_grants (account_id, amount, reason, note, seen_at) VALUES ($1, $2, 'admin', 'bot r127', now())`, [accountId, diff]);
      if (diff < 0) await c.query(`INSERT INTO point_spends (account_id, amount, reason, ref) VALUES ($1, $2, 'bot-adjust', 'bot r127')`, [accountId, -diff]);
    });
  };

  async function r127() {
    log('시나리오 r127 — ★★★ 혼자 하기 맞힌 문제 1P · 한 판에 한 번 · 소급 없음 · 잔액 같은 식');
    const [a] = await makeBots(1);
    const aId = await idOf(a);
    await a.connect();
    a.leave();
    await sleep(300);
    await withDb(async (c) => {
      await c.query(`DELETE FROM solo_runs WHERE account_id = $1`, [aId]);
      await c.query(`DELETE FROM point_grants WHERE account_id = $1 AND reason IN ('belt', 'solo')`, [aId]);
      await c.query(`DELETE FROM point_spends WHERE account_id = $1 AND reason = 'solo-item'`, [aId]);
      await c.query(`UPDATE accounts SET solo_best = 0, belt_step = NULL, belt_at = NULL WHERE id = $1`, [aId]);
    });
    // 지난 판(새 코드 전에 끝난 판 — 맞힘 5 · flags 에 pays 없음): 포인트가 생기면 안 된다
    const oldRun = await withDb(async (c) =>
      (
        await c.query(
          `INSERT INTO solo_runs (account_id, ended_at, correct, asked, end_reason, ramp_version, is_bot, flags) VALUES ($1, now() - interval '1 day', 5, 8, 'lives', 1, true, '{}'::jsonb) RETURNING id::text AS id`,
          [aId],
        )
      ).rows[0].id,
    );
    await setPoints(aId, 100);
    const before = await balance(aId);

    // ── 한 판: 1번 = 힌트(카드에 있으면) + 맞힘 · 2번 = 맞힘 · 3번 = 넘기기 · 그 뒤 = 시간 끝(목숨 셋)
    const from = a.mark();
    a.socket.emit('solo.start', { items: { hint: 1, initial: 1, skip: 1 } });
    let handled = 0;
    let a1 = 0; // 그냥 맞힘
    let d1 = 0; // 힌트 쓰고 맞힘
    let c1 = 0; // 넘기기
    let b1 = 0; // 시간 끝
    const used = { hint: 0, initial: 0, skip: 0 };
    for (;;) {
      await a.waitFor(() => a.since(from, 'solo.question').length > handled || a.since(from, 'solo.end').length > 0 || a.since(from, 'error').length > 0, 20000, 'r127 다음 문제');
      if (a.since(from, 'error').length > 0 || a.since(from, 'solo.end').length > 0) break;
      const q = a.since(from, 'solo.question')[handled];
      handled += 1;
      if (q.n === 1 || q.n === 2) {
        // 1번 = 초성(거의 늘 된다) · 2번 = 힌트(카드에 있으면) — 아이템을 쓰고 맞혀도 1P
        let usedHint = false;
        const kind = q.n === 1 ? 'initial' : q.hasHint ? 'hint' : null;
        if (kind) {
          a.socket.emit('solo.item', { n: q.n, kind });
          await a.waitFor(() => a.since(from, 'solo.item').some((x) => x.n === q.n && x.kind === kind), 2000, kind).catch(() => false);
          usedHint = a.since(from, 'solo.item').some((x) => x.n === q.n && x.kind === kind);
          if (usedHint) used[kind] += 1;
        }
        const ans = (await answersForText(q.text))[0];
        a.socket.emit('solo.answer', { n: q.n, text: ans ?? '???' });
        await a.waitFor(() => a.since(from, 'solo.result').some((r) => r.n === q.n), 4000, `r127 ${q.n}번 결과`);
        const r = a.since(from, 'solo.result').find((x) => x.n === q.n);
        if (r.ok) usedHint ? (d1 += 1) : (a1 += 1);
        else b1 += 1;
      } else if (q.n === 3) {
        a.socket.emit('solo.item', { n: q.n, kind: 'skip' });
        await a.waitFor(() => a.since(from, 'solo.result').some((r) => r.n === q.n), 4000, 'r127 넘기기');
        c1 += 1;
        used.skip += 1;
      } else {
        await a.waitFor(() => a.since(from, 'solo.result').some((r) => r.n === q.n) || a.since(from, 'solo.end').length > 0, 8000, `r127 ${q.n}번 시간 끝`);
        b1 += 1;
      }
      const last = a.since(from, 'solo.result').find((x) => x.n === q.n);
      if (last?.nextAt) a.socket.emit('solo.next', { n: q.n, skip: true });
    }
    await a.waitFor(() => a.since(from, 'solo.end').length > 0, 8000, 'r127 끝');
    const end = a.since(from, 'solo.end')[0];
    const correct = a1 + d1;
    const usedCost = PRICE.hint * used.hint + PRICE.initial * used.initial + PRICE.skip * used.skip;
    const beltPts = end?.belt?.change?.points ?? 0;
    expectTrue(
      `★★★ R127 판 — 맞힘 ${a1} · 힌트 쓰고 맞힘 ${d1} · 넘기기 ${c1} · 시간 끝 ${b1} → end.correct = ${correct}`,
      end && end.correct === correct && c1 === 1 && b1 >= 3 && d1 >= 1,
      JSON.stringify({ correct: end?.correct, a1, d1, c1, b1 }),
    );
    expectTrue(
      `★★★ R127 끝 화면 값 — 맞힌 문제 ${correct * SOLO_POINTS_PER_CORRECT}P(힌트 써도 1P · 넘기기 0P) + 띠 ${beltPts}P`,
      end?.earned?.solo === correct * SOLO_POINTS_PER_CORRECT && end.earned.belt === beltPts,
      JSON.stringify(end?.earned),
    );
    await sleep(400);
    const after = await balance(aId);
    expect(`★★★ R127 잔액 = 앞 ${before} + 맞힘 ${correct} + 띠 ${beltPts} − 쓴 아이템 ${usedCost}`, after, before + correct * SOLO_POINTS_PER_CORRECT + beltPts - usedCost);
    const rows = await withDb(async (c) => (await c.query(`SELECT ref_id::text AS ref, amount, seen_at IS NOT NULL AS seen FROM point_grants WHERE account_id = $1 AND reason = 'solo' ORDER BY id`, [aId])).rows);
    const runId = await withDb(async (c) => (await c.query(`SELECT id::text AS id FROM solo_runs WHERE account_id = $1 AND id <> $2 ORDER BY id DESC LIMIT 1`, [aId, oldRun])).rows[0]?.id);
    expectTrue('★★ R127 지급 줄 — 이 판 하나 · 금액 = 맞힌 수 · seen_at 있음(알림 따로 안 뜸)', rows.length === 1 && rows[0].ref === runId && rows[0].amount === correct && rows[0].seen, JSON.stringify(rows));
    expectTrue('★★ R127 소급 없음 — 지난 판(맞힘 5)에는 지급 줄이 없다', !rows.some((r) => r.ref === oldRun), JSON.stringify({ oldRun }));
    // 같은 판에 두 번째 줄 — DB 가 막는다(부분 유일 인덱스)
    const dup = await withDb(async (c) => {
      try {
        await c.query(`INSERT INTO point_grants (account_id, amount, reason, ref_type, ref_id, seen_at) VALUES ($1, 1, 'solo', 'solo_run', $2, now())`, [aId, runId]);
        return 'inserted';
      } catch (e) {
        return e.code;
      }
    });
    expect('★★ R127 한 판에 한 번 — 같은 판 두 번째 지급 줄은 거절(23505)', dup, '23505');
    // 잔액을 읽는 곳이 같은 값
    const mp = await postJson('/api/me/points', undefined, a.cookie, 'GET');
    const shop = await postJson('/api/shop', undefined, a.cookie, 'GET');
    expectTrue(
      `★★ R127 잔액 같은 식 — /api/me/points ${mp.json?.balance} · /api/shop ${shop.json?.balance} · DB ${after} · 혼자 하기 갈래 ${correct}`,
      mp.json?.balance === after && shop.json?.balance === after && mp.json?.solo === correct,
      JSON.stringify({ me: mp.json, shop: shop.json?.balance }),
    );
    // 아이템 값(새 값) — 쓴 줄 = 쓴 것만(남은 초성 0 · 안 쓴 것 돌려받음)
    const spent = await withDb(async (c) => (await c.query(`SELECT coalesce(sum(amount), 0)::int AS s FROM point_spends WHERE account_id = $1 AND reason = 'solo-item'`, [aId])).rows[0].s);
    expect(`★★ R127 아이템 값 ${PRICE.hint} · ${PRICE.initial} · ${PRICE.skip}P — 쓴 줄 = 쓴 것만`, spent, usedCost);
    return checkSummary();
  }
  return { r127 };
}
