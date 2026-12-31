// =============================================================================
// ★★★ R181 — 솔로 그림왕 기록(0058): 판 · 그림 · 최고 점수 · 제보. 퀴즈 혼자 하기의 표(solo_runs)와 띠는 건드리지 않는다.
// =============================================================================

import type { DrawSoloEnd, DrawSoloRules, DrawSoloWhy } from '@quiz/shared';
import type { PoolClient } from 'pg';
import { query } from '../db/pool.js';

/** 지금의 딱지(지인 · 손님) — 새 판을 열 때마다 새로 읽는다 */
export async function whoIs(accountId: string): Promise<{ accountId: string; isFriend: boolean; isGuest: boolean } | null> {
  const r = (await query<{ is_friend: boolean; is_guest: boolean }>(`SELECT is_friend, is_guest FROM accounts WHERE id = $1`, [accountId])).rows[0];
  return r ? { accountId, isFriend: r.is_friend, isGuest: r.is_guest } : null;
}

export interface PicRow {
  runId: string;
  n: number;
  wordId: string;
  word: string;
  stage: number;
  limitMs: number;
  drawMs: number;
  how: 'button' | 'time';
  strokes: number;
  /** { grid, ops } — 작은 그림(shared drawThumb) */
  ops: string | null;
  pass: boolean;
  why: DrawSoloWhy | null;
  guesses: { text: string; ok: boolean }[];
  /** { read, kind, by, out, why? } */
  letters: Record<string, unknown> | null;
  bonus: boolean;
  points: number;
  items: { kind: string; at: number; from?: string }[];
  tokens: Record<string, number> | null;
  usd: number;
  judgeMs: number | null;
}

/** 새 판 — 이미 열린 판이 있으면 null(한 사람에 하나 · drawsolo_runs_open_uq) */
export async function insertRun(a: { accountId: string; rules: DrawSoloRules; device: string | null; site: string | null }): Promise<string | null> {
  const r = await query<{ id: string }>(
    `INSERT INTO drawsolo_runs (account_id, rules, device, site) VALUES ($1, $2::jsonb, $3, $4) ON CONFLICT (account_id) WHERE ended_at IS NULL DO NOTHING RETURNING id::text`,
    [a.accountId, JSON.stringify(a.rules), a.device, a.site],
  );
  return r.rows[0]?.id ?? null;
}
/** 저장할 판 — state.seq 는 저장마다 커진다: 늦게 닿은 옛 저장이 새 것을 덮지 못한다 */
export interface RunSave {
  state: { seq: number; used: string[] };
  score: number;
  passed: number;
  stage: number;
}
const SAVE_SQL = `UPDATE drawsolo_runs SET state = $2::jsonb, score = $3, passed = $4, stage = $5, shown = $6::text[] WHERE id = $1 AND ended_at IS NULL AND coalesce((state ->> 'seq')::bigint, -1) < $7`;
const saveArgs = (runId: string, s: RunSave): unknown[] => [runId, JSON.stringify(s.state), s.score, s.passed, s.stage, s.state.used, s.state.seq];
export async function saveState(runId: string, s: RunSave): Promise<void> {
  await query(SAVE_SQL, saveArgs(runId, s));
}
/** ★ R182 — 아이템 값을 치르는 그 거래 안에서 아이템이 든 판을 적는다. 못 적으면 던진다(값도 안 나간다) */
export async function saveStateIn(client: PoolClient, runId: string, s: RunSave): Promise<void> {
  if ((await client.query(SAVE_SQL, saveArgs(runId, s))).rowCount !== 1) throw new Error('판을 못 적음');
}
/** 판 끝 — 최고 점수를 돌려준다. 두 번 불러도 한 번과 같다 */
export async function finishRun(runId: string, accountId: string, reason: DrawSoloEnd['reason'], sum: { score: number; passed: number; stage: number }): Promise<{ best: number; before: number }> {
  await query(`UPDATE drawsolo_runs SET ended_at = coalesce(ended_at, now()), end_reason = $2, score = $3, passed = $4, stage = $5, state = NULL WHERE id = $1`, [runId, reason, sum.score, sum.passed, sum.stage]);
  const before = (await query<{ n: number }>(`SELECT coalesce(max(score), 0)::int AS n FROM drawsolo_runs WHERE account_id = $1 AND ended_at IS NOT NULL AND id <> $2`, [accountId, runId])).rows[0]!.n;
  return { best: Math.max(before, sum.score), before };
}
export async function readOpenRun(accountId: string): Promise<{ id: string; state: unknown } | null> {
  return (await query<{ id: string; state: unknown }>(`SELECT id::text, state FROM drawsolo_runs WHERE account_id = $1 AND ended_at IS NULL`, [accountId])).rows[0] ?? null;
}

/**
 * 판정 하나를 적는다 — 그림 줄 · 판의 점수와 목숨 · 돌려줄 아이템 값(쓴 줄 지우기)이 한 문장이다(★ R182).
 *   어디서 죽어도 "그림은 적혔는데 점수는 판정 전"인 틈이 없다 → 켜진 뒤 같은 장을 다시 묻거나 두 번 세지 않는다. 다시 해도 한 번과 같다.
 */
export async function insertPic(p: PicRow, s: RunSave, refund: readonly string[]): Promise<void> {
  await query(
    `WITH back AS (DELETE FROM point_spends WHERE id = ANY($27::bigint[])),
          run AS (UPDATE drawsolo_runs SET state = $21::jsonb, score = $22, passed = $23, stage = $24, shown = $25::text[] WHERE id = $1 AND ended_at IS NULL AND coalesce((state ->> 'seq')::bigint, -1) < $26)
     INSERT INTO drawsolo_pics (run_id, n, word_id, word, stage, limit_ms, draw_ms, how, strokes, ops, pass, why, guesses, letters, bonus, points, items, tokens, usd, judge_ms)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11, $12, $13::jsonb, $14::jsonb, $15, $16, $17::jsonb, $18::jsonb, $19, $20) ON CONFLICT (run_id, n) DO NOTHING`,
    [p.runId, p.n, p.wordId, p.word, p.stage, p.limitMs, p.drawMs, p.how, p.strokes, p.ops, p.pass, p.why, JSON.stringify(p.guesses), p.letters ? JSON.stringify(p.letters) : null, p.bonus, p.points, JSON.stringify(p.items), p.tokens ? JSON.stringify(p.tokens) : null, p.usd.toFixed(6), p.judgeMs, ...saveArgs(p.runId, s).slice(1), refund],
  );
}
/** 이어 할 때 — 끝 화면에 보일 앞 그림들 */
export async function readPics(runId: string): Promise<(Pick<PicRow, 'n' | 'word' | 'pass' | 'why' | 'guesses' | 'bonus' | 'points'> & { ops: { ops: unknown[] } | null; read: string | null; reported: string | null })[]> {
  return (
    await query<Awaited<ReturnType<typeof readPics>>[number]>(
      `SELECT p.n, p.word, p.pass, p.why, p.guesses, p.bonus, p.points, p.ops, CASE WHEN p.why = 'letters' THEN p.letters ->> 'read' END AS read, r.text AS reported
         FROM drawsolo_pics p LEFT JOIN app_reports r ON r.drawsolo_pic_id = p.id WHERE p.run_id = $1 ORDER BY p.n`,
      [runId],
    )
  ).rows;
}
/** 이 사람이 낱말마다 몇 번 봤나 — 바꿔 버린 것 · 그리다 그만둔 것도(★ R182 shown · 옛 판은 그림 기록으로) */
export async function seenWords(accountId: string): Promise<Map<string, number>> {
  const r = await query<{ word_id: string; n: number }>(`SELECT word_id, count(*)::int AS n FROM (
       SELECT unnest(shown) AS word_id FROM drawsolo_runs WHERE account_id = $1
       UNION ALL SELECT p.word_id FROM drawsolo_pics p JOIN drawsolo_runs r ON r.id = p.run_id WHERE r.account_id = $1 AND r.shown IS NULL) x GROUP BY 1`, [accountId]);
  return new Map(r.rows.map((x) => [x.word_id, x.n]));
}
export async function readDrawSoloMe(accountId: string): Promise<{ best: number; runs: number; words: number }> {
  return (
    await query<{ best: number; runs: number; words: number }>(
      `SELECT coalesce(max(score), 0)::int AS best, count(*)::int AS runs,
              (SELECT count(DISTINCT p.word_id)::int FROM drawsolo_pics p JOIN drawsolo_runs r ON r.id = p.run_id WHERE r.account_id = $1 AND p.pass) AS words
         FROM drawsolo_runs WHERE account_id = $1 AND ended_at IS NOT NULL`,
      [accountId],
    )
  ).rows[0]!;
}

/** 제보 — 내가 그린 탈락 그림만. 다시 보내면 글만 바뀐다. 그런 그림이 없으면 false */
export async function reportPic(a: { accountId: string; runId: string; n: number; text: string; device: unknown }): Promise<boolean> {
  const r = await query(
    `INSERT INTO app_reports (account_id, kind, text, screen, minigame_key, minigame_item, device, drawsolo_pic_id)
     SELECT r.account_id, 'draw_judge', $4, 'drawsolo', 'drawsolo', p.word_id, $5::jsonb, p.id
       FROM drawsolo_pics p JOIN drawsolo_runs r ON r.id = p.run_id WHERE r.account_id = $1 AND p.run_id = $2 AND p.n = $3 AND NOT p.pass AND p.why <> 'void'
     ON CONFLICT (drawsolo_pic_id) WHERE drawsolo_pic_id IS NOT NULL DO UPDATE SET text = EXCLUDED.text`,
    [a.accountId, a.runId, a.n, a.text, JSON.stringify(a.device)],
  );
  return (r.rowCount ?? 0) > 0;
}
