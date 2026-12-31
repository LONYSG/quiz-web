// =============================================================================
// ★★ 포인트 (R048 / D-229)
//
//   번 것 = answer_events.accepted 수(계정별 · 처음부터) · 쓴 것 = point_spends 합 · 잔액 = 차.
//   ★ R059 (D-254) — 번 것에 point_grants 합(제보 채택 · 월 최다 · 수동 지급)이 더해진다.
//   ★ 잔액 열을 두지 않는다 — 두 표에서 언제든 다시 센다(옛 기록도 그대로 인정 — 찬종 확정).
//   쓰기(spend)는 R049 뽑기가 쓴다. 잔액이 모자라면 실패(한 트랜잭션 안에서 다시 세어 확인).
// =============================================================================

import { getPool, query } from './pool.js';
import { logErr } from '../log.js';

export interface PointBalance {
  /** 번 것 = 맞힌 문제 + 미니게임 보상 */
  earned: number;
  /** ★ R050 — 번 것의 두 갈래 */
  correct: number;
  rewards: number;
  /** ★ R059 — 지급(point_grants — 제보 채택 · 수동 · 띠 …) · ★ R127 혼자 하기 맞힘('solo')은 빼고 아래 solo 로 */
  grants: number;
  /** ★★ R127 — 혼자 하기 맞힌 문제(point_grants reason 'solo' — 판마다 한 줄) · ★★★ R128 그 줄에 유튜브 기출 덤이 들어 있다(soloVideo) */
  solo: number;
  /** ★★★ R128 — 같이 하기 유튜브 기출 덤(맞힌 그때 기출이었던 문제 하나에 +1 — answer_events.video_id) */
  video: number;
  /** ★★★ R128 — 혼자 하기 포인트(solo) 가운데 유튜브 기출 덤(보여 주기만 · 합에는 solo 로 이미 들어 있다) */
  soloVideo: number;
  spent: number;
  balance: number;
}

/**
 * ★★ R050 (D-234) — 포인트 식 한 곳: 번 것 = answer_events.accepted 수 + minigame_rewards 합 · 쓴 것 = point_spends 합.
 *   ★ R127 — + point_grants 를 두 갈래(grants · solo — 혼자 하기 맞힘)로. 잔액은 갈래 합 그대로(나눠 보이기만).
 *   ★★★ R128 — + video(같이 하기 기출 덤 = 맞힌 그때 기출이었던 맞힘 수 · answer_events.video_id) · solo_video 는 solo 안의 기출 덤(보여 주기만 · 합에 안 더함).
 *   `$1` = 계정 id. 열: correct · rewards · grants · solo · spent (text). 샵(잔액 · 뽑기 트랜잭션)과 /api/me/points 가 같은 식을 쓴다.
 */
export const POINTS_SQL = `SELECT
       (SELECT count(*) FROM answer_events WHERE account_id = $1 AND accepted)::text AS correct,
       (SELECT coalesce(sum(amount), 0) FROM minigame_rewards WHERE account_id = $1)::text AS rewards,
       (SELECT coalesce(sum(amount), 0) FROM point_grants WHERE account_id = $1 AND reason <> 'solo')::text AS grants,
       (SELECT coalesce(sum(amount), 0) FROM point_grants WHERE account_id = $1 AND reason = 'solo')::text AS solo,
       (SELECT coalesce(sum(amount), 0) FROM point_spends WHERE account_id = $1)::text AS spent,
       (SELECT count(*) FROM answer_events WHERE account_id = $1 AND accepted AND video_id IS NOT NULL)::text AS video,
       (SELECT count(*) FROM solo_answers a JOIN point_grants g ON g.reason = 'solo' AND g.ref_type = 'solo_run' AND g.ref_id = a.run_id
         WHERE g.account_id = $1 AND a.correct AND a.video_id IS NOT NULL)::text AS solo_video`;

export type PointsRow = { correct?: string; rewards?: string; grants?: string; solo?: string; spent?: string; video?: string; solo_video?: string };

export function pointsFromRow(row: PointsRow | undefined): PointBalance {
  const correct = Number(row?.correct ?? 0);
  const rewards = Number(row?.rewards ?? 0);
  const grants = Number(row?.grants ?? 0);
  const solo = Number(row?.solo ?? 0);
  const spent = Number(row?.spent ?? 0);
  const video = Number(row?.video ?? 0);
  const soloVideo = Number(row?.solo_video ?? 0);
  const earned = correct + video + rewards + grants + solo;
  return { earned, correct, rewards, grants, solo, video, soloVideo, spent, balance: earned - spent };
}

export async function getPoints(accountId: string): Promise<PointBalance> {
  const r = await query<PointsRow>(POINTS_SQL, [accountId]);
  return pointsFromRow(r.rows[0]);
}

/**
 * ★★ R123 — 포인트 쓰기 한 곳(캐치마인드 다른 제시어 · 혼자 하기 아이템) — 뽑기(shopRoutes)와 같은 꼴:
 *   계정 행 잠금 → 잔액 다시 세기 → 모자라면 거절 → point_spends 한 줄 → COMMIT. stillOk 가 false 면(기다리는 사이 판이 바뀜) 되돌린다.
 */
export async function spendPoints(
  accountId: string,
  amount: number,
  reason: string,
  ref: string | null,
  stillOk: () => boolean = () => true,
  /** ★ R180 — 같은 트랜잭션에서 더 할 것(도담 게임 줄) */
  also?: (client: import('pg').PoolClient, spendId: string) => Promise<void>,
): Promise<{ ok: true; balance: number; spendId: string } | { ok: false; reason: 'insufficient' | 'stale' | 'error' | 'guest'; balance: number }> {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const acc = await client.query<{ is_guest: boolean }>(`SELECT is_guest FROM accounts WHERE id = $1 FOR UPDATE`, [accountId]);
    const bal = await client.query<PointsRow>(POINTS_SQL, [accountId]);
    const balance = pointsFromRow(bal.rows[0]).balance;
    // ★★★ R162 — 손님은 한 푼도 못 쓴다(쌓이기만 · 가입하면 풀림) — 쓰는 길이 전부 여기(+ 뽑기 shopRoutes)를 지난다
    if (acc.rows[0]?.is_guest !== false) {
      await client.query('ROLLBACK');
      return { ok: false, reason: 'guest', balance };
    }
    if (balance < amount) {
      await client.query('ROLLBACK');
      return { ok: false, reason: 'insufficient', balance };
    }
    const row = await client.query<{ id: string }>(`INSERT INTO point_spends (account_id, amount, reason, ref) VALUES ($1, $2, $3, $4) RETURNING id::text`, [accountId, amount, reason, ref]);
    if (also) await also(client, row.rows[0]!.id);
    if (!stillOk()) {
      await client.query('ROLLBACK');
      return { ok: false, reason: 'stale', balance };
    }
    await client.query('COMMIT');
    return { ok: true, balance: balance - amount, spendId: row.rows[0]!.id };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    logErr('[points] 쓰기 실패:', err);
    return { ok: false, reason: 'error', balance: 0 };
  } finally {
    client.release();
  }
}

/** ★ R123 — 쓴 줄 고치기(혼자 하기 안 쓴 아이템 돌려주기 · 실패한 다른 제시어) — 0 이면 줄을 지운다 */
export async function setSpendAmount(spendId: string, amount: number): Promise<void> {
  if (amount <= 0) await query(`DELETE FROM point_spends WHERE id = $1`, [spendId]);
  else await query(`UPDATE point_spends SET amount = $2 WHERE id = $1`, [spendId, amount]);
}

/** ★ R123 — 쓴 줄에 무엇에 썼는지 붙이기(혼자 하기 판 id — 판 줄을 만든 뒤에야 안다) */
export async function setSpendRef(spendId: string, ref: string): Promise<void> {
  await query(`UPDATE point_spends SET ref = $2 WHERE id = $1`, [spendId, ref]);
}
