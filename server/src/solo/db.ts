// =============================================================================
// ★★★ R118 (docs/24 4-6 · 5-3 · 5-5 · 12-2) — 솔로 기록 · 띠 · 띠 포인트(0041)
//
//   ★ 판정 블록에서 부르지 않는다. 판 시작(판 줄 하나 · 최근 200) · 판 끝(최고 기록 · 띠 · 포인트 한 트랜잭션)은 기다리고,
//     문제마다 답 줄은 기다리지 않는다(서버가 꺼져도 그때까지가 남는다).
//   ★ question_experiences 를 읽지도 쓰지도 않는다 — 솔로에서 본 문제는 공방의 "본 문제"가 아니다(찬종).
//   ★ 솔로 판은 answer_events 를 안 쓴다 · 띠 · 단계가 오를 때 차액을 point_grants('belt')로.
//   ★★ R127 — 맞힌 문제 하나에 1P: 판이 끝날 때 그 판의 맞힌 수만큼 point_grants('solo') 한 줄(판 끝 트랜잭션 · 부팅 정리 한 문장).
//     한 판에 한 줄(point_grants_solo_uq · 0043) · 새 코드가 연 판만(flags.pays — 지난 판은 소급하지 않는다).
// =============================================================================

import { BELT_VERSION, SOLO, SOLO_POINTS_PER_CORRECT, VIDEO_POINTS, SOLO_RAMP_VERSION, beltPointsDue, nextBeltStep, soloRunPoints, type SoloEndReason, type SoloQuestionEnd } from '@quiz/shared';
import { getPool, query } from '../db/pool.js';

/**
 * ★★ R129 — skipped = "왕도는 있다"로 건너뛴 문제 수(flags.skipped · 판 줄을 만드는 그 문장에 — 부팅 정리 · 판 끝 포인트 식이 여기서 읽는다)
 */
export async function insertSoloRun(a: { accountId: string; device: string | null; site: string | null; skipLogin: string; belt: boolean; skipped?: number }): Promise<string> {
  const flags = a.skipped && a.skipped > 0 ? { pays: 1, skipped: a.skipped } : { pays: 1 };
  const r = await query<{ id: string }>(
    `INSERT INTO solo_runs (account_id, device, site, ramp_version, belt_version, is_bot, flags)
     SELECT a.id, $2, $3, $4, $5, a.login_id ~* $6, $7::jsonb FROM accounts a WHERE a.id = $1
     RETURNING id::text`,
    [a.accountId, a.device, a.site, SOLO_RAMP_VERSION, a.belt ? BELT_VERSION : null, a.skipLogin, JSON.stringify(flags)],
  );
  const id = r.rows[0]?.id;
  if (!id) throw new Error('solo_runs INSERT — 계정 없음');
  return id;
}

/** 내가 최근 솔로에서 본 문항(새것부터 SOLO.RECENT_SKIP 개) */
export async function recentSoloQuestionIds(accountId: string): Promise<Set<string>> {
  const r = await query<{ question_id: string }>(
    `SELECT sa.question_id::text AS question_id
       FROM solo_answers sa JOIN solo_runs sr ON sr.id = sa.run_id
      WHERE sr.account_id = $1
      ORDER BY sa.shown_at DESC
      LIMIT $2`,
    [accountId, SOLO.RECENT_SKIP],
  );
  return new Set(r.rows.map((x) => x.question_id));
}

export interface SoloAnswerRow {
  runId: string;
  n: number;
  questionId: string;
  grade: number;
  textHash: string;
  shownAt: number;
  limitMs: number;
  correct: boolean;
  end: SoloQuestionEnd | 'quit' | 'disconnect';
  /** ★ R123 — 이 문제에 쓴 아이템 */
  items: string[];
  ms: number | null;
  firstMs: number | null;
  wrongCount: number;
  wrongTexts: string[];
  away: boolean;
  /** ★★★ R128 — 맞힌 그때 기출이었던 영상(맞힌 문제만 · 아니면 null) — 판 끝 포인트 덤이 이 값으로 정해진다 */
  videoId: number | null;
}

export async function insertSoloAnswer(a: SoloAnswerRow): Promise<void> {
  await query(
    `INSERT INTO solo_answers (run_id, n, question_id, grade, text_hash, shown_at, limit_ms, correct, "end", ms, first_ms, wrong_count, wrong_texts, away, items, video_id)
     VALUES ($1, $2, $3, $4, $5, to_timestamp($6 / 1000.0), $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
     ON CONFLICT (run_id, n) DO NOTHING`,
    [a.runId, a.n, a.questionId, a.grade, a.textHash, a.shownAt, a.limitMs, a.correct, a.end, a.ms, a.firstMs, Math.min(a.wrongCount, 32767), a.wrongTexts.length ? a.wrongTexts : null, a.away, a.items.length ? a.items : null, a.correct ? a.videoId : null],
  );
}

export interface SoloFinish {
  best: number;
  bestBefore: number;
  beltBefore: number | null;
  beltAfter: number | null;
  points: number;
  /** ★★ R127 — 이 판의 맞힌 문제 포인트(이미 준 판이면 0) · ★★★ R128 유튜브 기출 덤까지 담은 한 줄 */
  soloPoints: number;
  /** ★★★ R128 — soloPoints 가운데 유튜브 기출 덤(보여 주기만) */
  videoPoints: number;
}

/** ★★ R127 — 판 하나의 맞힘 포인트 한 줄(이미 있으면 넘어감 · 0 이면 줄 없음) — 판 끝 트랜잭션 안에서 */
const SOLO_GRANT_SQL = `INSERT INTO point_grants (account_id, amount, reason, ref_type, ref_id, note, seen_at)
  SELECT $1, $2, 'solo', 'solo_run', $3, $4, now() WHERE $2 > 0
  ON CONFLICT (ref_type, ref_id) WHERE reason = 'solo' DO NOTHING
  RETURNING amount`;

/**
 * 판 끝 — 판 줄 닫기 · 최고 기록 · (BELT) 띠 칸 · 띠 포인트 차액을 한 트랜잭션으로.
 *   ★ 띠는 내려가지 않는다(nextBeltStep) · 포인트는 칸이 오를 때만 · "받은 것" = point_grants 'belt' 합(따로 열 없음 · 5-5).
 *   ★ 화면이 끝 화면에서 "+40P" 를 보여 주므로 지급 줄은 seen_at = now()(로그인 토스트가 한 번 더 띄우지 않게).
 */
export async function finishSoloRun(a: {
  runId: string;
  accountId: string;
  correct: number;
  asked: number;
  reason: SoloEndReason;
  flags: Record<string, unknown>;
  belt: boolean;
  /** ★ R123 — 아이템 기록(산 것 · 쓴 것 · 값 · 돌려준 것) */
  items?: Record<string, unknown> | null;
  /** ★★★ R128 — 맞힌 그때 기출이었던 문제 수(덤 +1P씩 · R127 의 같은 한 줄에 담는다) */
  videoCorrect?: number;
  /** ★★ R129 — "왕도는 있다"로 건너뛴 문제 수(correct 안에 들어 있다 — 기록 · 띠에는 넣고 맞힘 포인트에서는 뺀다) */
  skipped?: number;
}): Promise<SoloFinish> {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const acc = await client.query<{ solo_best: number; belt_step: number | null }>(`SELECT solo_best, belt_step FROM accounts WHERE id = $1 FOR UPDATE`, [a.accountId]);
    const bestBefore = Number(acc.rows[0]?.solo_best ?? 0);
    const beltBefore = acc.rows[0]?.belt_step ?? null;
    const best = Math.max(bestBefore, a.correct);
    let beltAfter: number | null = beltBefore;
    let points = 0;
    if (a.belt) {
      beltAfter = nextBeltStep(beltBefore, best);
      if (beltBefore === null || beltAfter > beltBefore) {
        const g = await client.query<{ s: string }>(`SELECT coalesce(sum(amount), 0)::text AS s FROM point_grants WHERE account_id = $1 AND reason = 'belt'`, [a.accountId]);
        points = beltPointsDue(beltAfter, Number(g.rows[0]?.s ?? 0));
        if (points > 0) {
          await client.query(
            `INSERT INTO point_grants (account_id, amount, reason, ref_type, ref_id, note, seen_at) VALUES ($1, $2, 'belt', 'solo_run', $3, $4, now())`,
            [a.accountId, points, a.runId, `띠 칸 ${beltBefore ?? '-'} → ${beltAfter}`],
          );
        }
      }
    }
    // ★★ R127 — 맞힌 문제 1P씩(띠 포인트와 따로 · 한 판에 한 번)
    // ★★★ R128 — 유튜브 기출 덤(맞힌 그때 기출이었던 문제마다 +1P · 같은 한 줄 · 내역 글에 갈래)
    // ★★ R129 — 식은 shared soloRunPoints 한 곳(건너뛴 문제는 0P · 내역 글의 맞힘 수 = 실제로 푼 것)
    const pay = soloRunPoints({ correct: a.correct, skipped: a.skipped, videoCorrect: a.videoCorrect });
    const vc = pay.videoCorrect;
    const vBonus = pay.video;
    const sg = await client.query<{ amount: number }>(SOLO_GRANT_SQL, [a.accountId, pay.total, a.runId, `혼자 하기 맞힘 ${pay.played}${vc > 0 ? ` (유튜브 기출 ${vc} · +${vBonus})` : ''}`]);
    const soloPoints = Number(sg.rows[0]?.amount ?? 0);
    const videoPoints = soloPoints > 0 ? vBonus : 0;
    await client.query(
      `UPDATE accounts SET solo_best = $2, belt_step = $3, belt_at = CASE WHEN $3::smallint IS DISTINCT FROM belt_step THEN now() ELSE belt_at END WHERE id = $1`,
      [a.accountId, best, beltAfter],
    );
    await client.query(
      `UPDATE solo_runs SET ended_at = now(), correct = $2, asked = $3, end_reason = $4, flags = flags || $5::jsonb, best_before = $6, belt_before = $7, belt_after = $8, items = coalesce($9::jsonb, items),
              paused_at = NULL, pause_state = NULL WHERE id = $1`,
      [a.runId, a.correct, a.asked, a.reason, JSON.stringify(a.flags), bestBefore, beltBefore, a.belt ? beltAfter : null, a.items ? JSON.stringify(a.items) : null],
    );
    await client.query('COMMIT');
    return { best, bestBefore, beltBefore, beltAfter, points, soloPoints, videoPoints };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

export interface SoloMeRow {
  best: number;
  runs: number;
  belt: number | null;
}

export async function readSoloMe(accountId: string): Promise<SoloMeRow> {
  const r = await query<{ solo_best: number; belt_step: number | null; runs: string }>(
    `SELECT a.solo_best, a.belt_step, (SELECT count(*) FROM solo_runs WHERE account_id = a.id AND ended_at IS NOT NULL)::text AS runs FROM accounts a WHERE a.id = $1`,
    [accountId],
  );
  const row = r.rows[0];
  return { best: Number(row?.solo_best ?? 0), runs: Number(row?.runs ?? 0), belt: row?.belt_step ?? null };
}

/** 띠 칸(세션 · 사람 카드) — 열이 없으면(0041 전) null */
export async function readBeltSteps(accountIds: readonly string[]): Promise<Map<string, number | null>> {
  const out = new Map<string, number | null>();
  if (accountIds.length === 0) return out;
  try {
    const r = await query<{ id: string; belt_step: number | null }>(`SELECT id::text, belt_step FROM accounts WHERE id = ANY($1::bigint[])`, [accountIds]);
    for (const x of r.rows) out.set(x.id, x.belt_step ?? null);
  } catch {
    /* 0041 전 — 띠 없음 */
  }
  return out;
}

/** 사람 카드 — 띠 · 최고 기록 · 받은 때 */
export async function readBeltCard(accountId: string): Promise<{ belt: number | null; best: number; at: string | null } | null> {
  try {
    const r = await query<{ belt_step: number | null; solo_best: number; belt_at: Date | null }>(`SELECT belt_step, solo_best, belt_at FROM accounts WHERE id = $1`, [accountId]);
    const x = r.rows[0];
    if (!x) return null;
    return { belt: x.belt_step ?? null, best: Number(x.solo_best ?? 0), at: x.belt_at ? x.belt_at.toISOString() : null };
  } catch {
    return null;
  }
}

/** ★ R123 — 판 시작 때 산 아이템 기록(서버가 다시 켜져도 안 쓴 것을 돌려줄 수 있게) */
export async function setSoloRunItems(runId: string, items: Record<string, unknown>): Promise<void> {
  await query(`UPDATE solo_runs SET items = $2::jsonb WHERE id = $1`, [runId, JSON.stringify(items)]);
}

/**
 * ★ R123 — 서버가 다시 켜져 닫힌 판(server_restart)의 아이템 값: 쓴 것(solo_answers.items)만 남기고 돌려준다.
 *   items.open = true 인 판만(판이 정상으로 끝나면 엔진이 open 을 지운다).
 */
async function refundRestartedItems(): Promise<void> {
  const r = await query<{ id: string; items: { spendId?: string; price?: Record<string, number>; open?: boolean; royal?: { from?: number; price?: number } | null } }>(
    `SELECT id::text, items FROM solo_runs WHERE end_reason = 'server_restart' AND items ->> 'open' = 'true'`,
  );
  for (const run of r.rows) {
    const used = await query<{ item: string; n: string }>(`SELECT item, count(*)::text AS n FROM (SELECT unnest(items) AS item FROM solo_answers WHERE run_id = $1 AND items IS NOT NULL) s GROUP BY item`, [run.id]);
    // ★★ R129 — "왕도는 있다" 값은 시작하자마자 쓴 것(돌려주지 않는다)
    const cost = used.rows.reduce((s, x) => s + (run.items.price?.[x.item] ?? 0) * Number(x.n), 0) + Math.max(0, Number(run.items.royal?.price ?? 0));
    if (run.items.spendId) {
      if (cost <= 0) await query(`DELETE FROM point_spends WHERE id = $1`, [run.items.spendId]);
      else await query(`UPDATE point_spends SET amount = $2 WHERE id = $1`, [run.items.spendId, cost]);
    }
    await query(`UPDATE solo_runs SET items = items - 'open' || jsonb_build_object('refundedAtRestart', true) WHERE id = $1`, [run.id]);
  }
}

/**
 * 부팅 정리 — 열린 솔로 판 닫기(그 판의 기록은 최고 기록 · 띠에 넣지 않는다 — server_restart) · 틀린 답 글 90일
 *   ★★ R127 — 맞힌 문제 포인트는 이 길에서도 준다(닫기와 같은 한 문장 · 새 코드가 연 판만(flags.pays) · 한 판에 한 줄).
 *   ★★★ R128 — 유튜브 기출 덤도 같은 줄에(solo_answers.video_id) · 해설 때 멈춘 판(paused_at)은 닫지 않는다(서버를 다시 켜도 이어 한다).
 *   ★★ R129 — "왕도는 있다"(flags.skipped): 판 기록 correct = 건너뛴 수 + 실제 맞힘 · 포인트는 실제 맞힘(solo_answers)만 —
 *     shared soloRunPoints 와 같은 셈(played = solo_answers 의 맞힘 · 기출 덤 = 그 가운데 기출).
 */
export async function closeOpenSoloRuns(): Promise<number> {
  try {
    const r = await query(
      `WITH closed AS (
         UPDATE solo_runs s SET ended_at = now(), end_reason = 'server_restart',
                correct = coalesce((s.flags ->> 'skipped')::int, 0) + coalesce((SELECT count(*) FROM solo_answers a WHERE a.run_id = s.id AND a.correct), 0),
                asked = coalesce((SELECT count(*) FROM solo_answers a WHERE a.run_id = s.id), 0)
          WHERE ended_at IS NULL AND paused_at IS NULL
          RETURNING s.id, s.account_id, s.flags,
                    coalesce((SELECT count(*) FROM solo_answers a WHERE a.run_id = s.id AND a.correct), 0) AS played,
                    coalesce((SELECT count(*) FROM solo_answers a WHERE a.run_id = s.id AND a.correct AND a.video_id IS NOT NULL), 0) AS vc
       ), granted AS (
         INSERT INTO point_grants (account_id, amount, reason, ref_type, ref_id, note, seen_at)
         SELECT account_id, played * $1 + vc * ($2 - $1), 'solo', 'solo_run', id,
                '혼자 하기 맞힘 ' || played || CASE WHEN vc > 0 THEN ' (유튜브 기출 ' || vc || ' · +' || (vc * ($2 - $1)) || ')' ELSE '' END || ' (서버 다시 켬)', now()
           FROM closed WHERE played > 0 AND flags ->> 'pays' = '1'
         ON CONFLICT (ref_type, ref_id) WHERE reason = 'solo' DO NOTHING
         RETURNING id
       )
       SELECT id FROM closed`,
      [SOLO_POINTS_PER_CORRECT, VIDEO_POINTS],
    );
    await query(`UPDATE solo_answers SET wrong_texts = NULL WHERE wrong_texts IS NOT NULL AND created_at < now() - interval '90 days'`);
    await refundRestartedItems();
    return r.rowCount ?? 0;
  } catch {
    return 0;
  }
}

// =============================================================================
// ★★★ R128 D — 해설 때 멈춘 판(찬종 "언제든지 이어할 수 있다") — 멈춘 판만 DB 에 둔다(서버를 다시 켜도 이어 하게)
//   pause_state = 엔진이 판을 되살릴 때 쓰는 것(목숨 · 맞힌 수 · 문제 차례 · 남은 아이템 · 본 문제 · 해설 중인 문제의 결과 화면)
// =============================================================================
/** ★ 멈춘 때 = 서버(노드) 시계(at · ms) — DB 시계(now())는 쓰지 않는다(도커 · WSL 시계가 몇 초 어긋난 것을 봇 r128 에서 봄 → 멈춘 시간이 틀어졌다) */
export async function savePausedRun(runId: string, state: Record<string, unknown>, at: number): Promise<void> {
  await query(`UPDATE solo_runs SET paused_at = to_timestamp($3 / 1000.0), pause_state = $2::jsonb WHERE id = $1 AND ended_at IS NULL`, [runId, JSON.stringify(state), at]);
}
export async function clearPausedRun(runId: string): Promise<void> {
  await query(`UPDATE solo_runs SET paused_at = NULL, pause_state = NULL WHERE id = $1`, [runId]);
}
/** 이 계정의 멈춘 판(열린 판 가운데 가장 새것) — 없으면 null · 0044 전이면 null */
export async function readPausedRun(accountId: string): Promise<{ runId: string; pausedAt: number; state: Record<string, unknown> } | null> {
  try {
    const r = await query<{ id: string; paused_at: Date; pause_state: Record<string, unknown> | null }>(
      `SELECT id::text, paused_at, pause_state FROM solo_runs WHERE account_id = $1 AND ended_at IS NULL AND paused_at IS NOT NULL ORDER BY id DESC LIMIT 1`,
      [accountId],
    );
    const x = r.rows[0];
    if (!x || !x.pause_state) return null;
    return { runId: x.id, pausedAt: x.paused_at.getTime(), state: x.pause_state };
  } catch {
    return null;
  }
}
