// =============================================================================
// ★★★ R178 — 채팅 기록의 하루 일: ① 끝난 날의 이름 없는 통계(chat_daily) ② 90일 지난 원문 지우기
//   · 통계는 하루가 끝나면 곧 센다(지우기 직전이 아니라) — 그 사이 계정이 지워져도 그날의 수는 남는다.
//   · 통계가 없는 날의 원문은 지우지 않는다(한 트랜잭션 — 통계가 실패하면 지우기도 없다).
//   · 켤 때 한 번 + 24시간마다(auth_events 지우기와 같은 꼴). 날짜는 한국 시각.
// =============================================================================

import { getPool } from '../db/pool.js';
import { logError, logLine } from '../log.js';

export const CHAT_KEEP_DAYS = 90;
const EVERY_MS = 24 * 60 * 60_000;

/** 아직 통계가 없는, 1시간 전에 끝난 날들(늦게 쓰인 줄을 기다린다) — kind '*' = 그 방식 전체(말한 사람 수는 갈래끼리 더할 수 없다) */
const DAILY_SQL = `
  INSERT INTO chat_daily (day, mode, who, kind, messages, speakers)
  SELECT day, mode, who, coalesce(kind, '*'), count(*)::int, count(DISTINCT coalesce(account_id, 0))::int
    FROM (SELECT (l.at AT TIME ZONE 'Asia/Seoul')::date AS day, l.mode, l.kind, l.account_id,
                 CASE WHEN l.speaker = 'bot' THEN 'bot' WHEN a.stat_exclude IS NOT NULL THEN 'excluded' ELSE 'people' END AS who
            FROM chat_logs l LEFT JOIN accounts a ON a.id = l.account_id
           WHERE l.at < (date_trunc('day', (now() - interval '1 hour') AT TIME ZONE 'Asia/Seoul') AT TIME ZONE 'Asia/Seoul')) t
   WHERE NOT EXISTS (SELECT 1 FROM chat_daily d WHERE d.day = t.day)
   GROUP BY GROUPING SETS ((day, mode, who, kind), (day, mode, who))`;
const PRUNE_SQL = `
  DELETE FROM chat_logs l WHERE l.at < now() - make_interval(days => $1)
     AND EXISTS (SELECT 1 FROM chat_daily d WHERE d.day = (l.at AT TIME ZONE 'Asia/Seoul')::date)`;

/** ★ R179 — 도담 판의 그림도 같은 날수 뒤에 비운다(진행했나 · 답한 횟수는 남긴다) */
const PRUNE_PIC_SQL = `UPDATE bot_draw_rounds SET ops = NULL WHERE ops IS NOT NULL AND at < now() - make_interval(days => $1)`;

/** ★ R181 — 솔로 그림왕의 그림도(낱말 · AI 답 · 점수는 남긴다) */
const PRUNE_SOLO_PIC_SQL = `UPDATE drawsolo_pics SET ops = NULL WHERE ops IS NOT NULL AND at < now() - make_interval(days => $1)`;

/** ★ R180 — 특별 주문 글도(값 · 정산은 남긴다) */
const PRUNE_ORDER_SQL = `UPDATE bot_games SET order_text = NULL WHERE order_text IS NOT NULL AND at < now() - make_interval(days => $1)`;

/** ★ R183 — 라이어 도담의 기억 재료도(그 문제에 보인 설명 · 채팅 원문) */
const PRUNE_LIAR_SQL = `UPDATE bot_liar_rounds SET memory = NULL WHERE memory IS NOT NULL AND at < now() - make_interval(days => $1)`;

export async function runChatDaily(keepDays = CHAT_KEEP_DAYS): Promise<{ rows: number; pruned: number }> {
  const c = await getPool().connect();
  try {
    await c.query('BEGIN');
    const d = await c.query(DAILY_SQL);
    const p = await c.query(PRUNE_SQL, [keepDays]);
    await c.query(PRUNE_PIC_SQL, [keepDays]);
    await c.query(PRUNE_ORDER_SQL, [keepDays]);
    await c.query(PRUNE_LIAR_SQL, [keepDays]);
    await c.query(PRUNE_SOLO_PIC_SQL, [keepDays]);
    await c.query('COMMIT');
    return { rows: d.rowCount ?? 0, pruned: p.rowCount ?? 0 };
  } catch (err) {
    await c.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    c.release();
  }
}

let timer: NodeJS.Timeout | null = null;
export function startChatDaily(): void {
  if (timer) return;
  const run = () =>
    runChatDaily()
      .then((r) => {
        if (r.rows + r.pruned > 0) logLine('chatlog', '하루 일', { statRows: r.rows, pruned: r.pruned, keepDays: CHAT_KEEP_DAYS });
      })
      .catch((err) => logError('chatlog', '하루 일 실패(다음 날 다시)', err));
  void run();
  timer = setInterval(run, EVERY_MS);
  timer.unref();
}
