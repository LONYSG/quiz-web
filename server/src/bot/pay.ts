// =============================================================================
// ★★★ R180 — 도담을 부르는 포인트: 시작할 때 한꺼번에 받고 · 실제로 진행된 문제만 남기고 · 나머지는 낸 사람에게
//   ★ 값은 게임을 시작한 방장만 낸다(카운트다운을 누른 그 사람 — 게임 중에 방장이 바뀌어도).
//   ★ 두 번 빼거나 두 번 돌려주지 않는다: 빼기 = point_spends 줄과 bot_games 줄을 한 트랜잭션에(game_id 가 열쇠) ·
//     돌려주기 = 그 줄을 잠그고 settled_at 이 빈 것만 → point_spends 를 "쓴 만큼"으로 고친다(0 이면 줄을 지운다 — 혼자 하기 아이템과 같은 꼴).
//   ★ 서버가 꺼졌다 켜지면 settleLeft 가 bot_draw_rounds · bot_liar_rounds(★ R183) 의 진행된 줄 수로 정산한다.
// =============================================================================

import { botCost, type BotMode, type BotPointsView, type BotPrice, type BotVoice } from '@quiz/shared';
import { getPool, query } from '../db/pool.js';
import { getPoints, spendPoints } from '../db/points.js';
import { trackPersist, withDbRetry } from '../db/retry.js';
import { logErr, logError, logLine } from '../log.js';
import { learnPrice } from './money.js';

export interface BotDue {
  payer: string;
  questions: number;
  price: BotPrice;
  order: string | null;
  /** ★ R183 */
  mode: BotMode;
  /** ★ R184 — 라이어: 이 게임 내내 쓸 글(카운트다운에서 정한다) */
  voice: BotVoice | null;
}
export const dueCost = (d: BotDue): number => botCost(d.price, { questions: d.questions, order: d.order !== null });

/** 모자라면 얼마가 모자란지(넉넉하면 null) */
export async function shortOf(d: BotDue): Promise<string | null> {
  const cost = dueCost(d);
  if (cost === 0) return null;
  const { balance } = await getPoints(d.payer);
  return balance >= cost ? null : shortText(cost, balance);
}
const shortText = (cost: number, have: number): string => `포인트가 ${cost - have}P 모자라요 (필요 ${cost}P, 지금 ${have}P)`;

const INSERT = `INSERT INTO bot_games (game_id, account_id, spend_id, questions, price, price_unit, order_price, ordered, order_text, paid, mode, voice) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`;
const rowOf = (gameId: string, d: BotDue, spendId: string | null, paid: number): unknown[] => [gameId, d.payer, spendId, d.questions, d.price.price, d.price.priceUnit, d.price.orderPrice, d.order !== null, d.order, paid, d.mode, d.voice];

/** 값을 받는다(게임 줄을 만든 뒤 · 게임이 시작되기 직전) — 실패하면 까닭 글 */
export async function charge(gameId: string, d: BotDue, stillOk: () => boolean): Promise<{ ok: true; balance: number | null } | { ok: false; message: string }> {
  const cost = dueCost(d);
  if (cost === 0) {
    try {
      await query(INSERT, rowOf(gameId, d, null, 0));
      return { ok: true, balance: null };
    } catch (err) {
      logErr('[bot] ★ 게임 줄을 못 만듦:', err);
      return { ok: false, message: '지금은 시작할 수 없어요. 잠시 뒤에 다시 해 주세요.' };
    }
  }
  const r = await spendPoints(d.payer, cost, d.mode === 'liar' ? 'liar-bot' : 'draw-bot', `game:${gameId}`, stillOk, async (c, spendId) => void (await c.query(INSERT, rowOf(gameId, d, spendId, cost))));
  if (r.ok) return { ok: true, balance: r.balance };
  return { ok: false, message: r.reason === 'insufficient' ? shortText(cost, r.balance) : '지금은 시작할 수 없어요. 잠시 뒤에 다시 해 주세요.' };
}

/**
 * 정산 — played = 값을 받을 문제 수(null = 기록에서 센다). 이미 했으면 null.
 */
export async function settle(gameId: string, played: number | null): Promise<(BotPointsView & { payer: string | null }) | null> {
  const c = await getPool().connect();
  try {
    await c.query('BEGIN');
    const g = (
      await c.query<{ account_id: string | null; spend_id: string | null; questions: number; price: number; price_unit: BotPrice['priceUnit']; order_price: number; ordered: boolean; paid: number }>(
        `SELECT account_id::text, spend_id::text, questions, price, price_unit, order_price, ordered, paid FROM bot_games WHERE game_id = $1 AND settled_at IS NULL FOR UPDATE`,
        [gameId],
      )
    ).rows[0];
    if (!g) {
      await c.query('ROLLBACK');
      return null;
    }
    const n = Math.min(g.questions, played ?? (await c.query<{ n: number }>(`SELECT (SELECT count(*) FROM bot_draw_rounds WHERE game_id = $1 AND played)::int + (SELECT count(*) FROM bot_liar_rounds WHERE game_id = $1 AND played)::int AS n`, [gameId])).rows[0]!.n);
    const charged = Math.min(g.paid, botCost({ price: g.price, priceUnit: g.price_unit, orderPrice: g.order_price }, { questions: n, order: g.ordered }));
    if (g.spend_id && charged < g.paid) {
      if (charged === 0) await c.query(`DELETE FROM point_spends WHERE id = $1`, [g.spend_id]);
      else await c.query(`UPDATE point_spends SET amount = $2 WHERE id = $1`, [g.spend_id, charged]);
    }
    await c.query(`UPDATE bot_games SET settled_at = now(), played = $2, charged = $3 WHERE game_id = $1`, [gameId, n, charged]);
    await c.query('COMMIT');
    logLine('bot', '값 정산', { game: gameId, played: n, paid: g.paid, charged });
    return { payer: g.account_id, charged, refunded: g.paid - charged };
  } catch (err) {
    await c.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    c.release();
  }
}
/** 뒤에서 정산(서버가 꺼질 때 기다린다 · DB 가 끊겼으면 다시) */
export function settleLater(gameId: string, played: number, done?: (r: BotPointsView & { payer: string | null }) => void): void {
  void trackPersist(
    withDbRetry(() => settle(gameId, played))
      .then((r) => {
        if (r) done?.(r);
        void learnPrice().catch(() => undefined);
      })
      .catch((err) => logError('bot', '★ 값 정산 실패(다시 켤 때 정리)', err, { game: gameId })),
  );
}
/** 켤 때 — 지난번에 정산하지 못한 게임(방이 하나도 없을 때만 부른다) */
export async function settleLeft(): Promise<number> {
  const rows = (await query<{ id: string }>(`SELECT game_id::text AS id FROM bot_games WHERE settled_at IS NULL ORDER BY game_id`)).rows;
  let n = 0;
  for (const r of rows) if (await settle(r.id, null).catch((err) => (logErr('[bot] ★ 남은 정산 실패:', err), null))) n += 1;
  return n;
}
