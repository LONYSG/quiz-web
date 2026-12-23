// =============================================================================
// ★★★ R168 — 켤 때: 끝나지 않은 혼자 하기 판을 살린다(12-22 #114 — 190문제 판이 배포로 닫히며 최고 기록 · 띠가 빠졌다)
//
//   정상으로 꺼졌으면(SIGTERM) 판은 이미 멈춘 판으로 저장돼 있다(engine drainSolo) → 여기서 건드리지 않는다.
//   갑자기 죽었으면(정전 · kill -9) 열린 줄만 남는다 → 답 줄(solo_answers)로 목숨 · 맞힌 수 · 남은 아이템 · 본 문제를 다시 세어 **멈춘 판으로** 바꾼다.
//     풀던 문제가 무엇이었는지는 DB 에 없다 → 이어 하면 같은 차례의 새 문제가 나온다.
//   이어 할 수 없는 판(목숨을 다 씀 · 그만둔 줄이 있음 · 같은 계정에 더 새 판이 열려 있음 · 혼자 하기가 꺼짐)은 끝내되,
//     판 끝과 같은 길(finishSoloRun)로 — 최고 기록 · 띠 · 포인트가 다 들어간다. 두 번 불러도 한 번과 같다.
// =============================================================================

import { NO_SOLO_ITEMS, SOLO, isSoloItemKind, soloRunBare, type SoloEndReason, type SoloItemCounts, type SoloQuestionEnd, type SoloWrongView } from '@quiz/shared';
import { query } from '../db/pool.js';
import { logErr } from '../log.js';
import { finishSoloRun, refundRestartedItems, savePausedRun } from './db.js';
import type { PauseState } from './engine.js';

export interface OpenRun {
  id: string;
  accountId: string;
  flags: Record<string, unknown>;
  items: { bought?: Partial<SoloItemCounts>; spendId?: string | null; spent?: number; royal?: { from: number; price: number } | null } | null;
}
export interface OpenAnswer {
  n: number;
  questionId: string;
  end: string;
  ms: number | null;
  items: string[] | null;
  videoId: number | null;
  text: string;
  answer: string;
  explanation: string | null;
}

export type Rebuilt = { kind: 'resume'; state: PauseState } | { kind: 'finish'; reason: SoloEndReason; correct: number; asked: number; skipped: number; videoCorrect: number; bare: boolean };

/** 답 줄로 판을 다시 센다(DB 를 읽지 않는다 — 시험은 recover.test.ts) */
export function rebuildSoloRun(run: OpenRun, answers: readonly OpenAnswer[], canResume: boolean): Rebuilt {
  const skipped = Math.max(0, Number(run.flags.skipped ?? 0) || 0);
  const rows = [...answers].sort((a, b) => a.n - b.n);
  const ok = rows.filter((a) => a.end === 'correct');
  const miss = rows.filter((a) => a.end === 'timeout' || a.end === 'away');
  const stop = rows.find((a) => a.end === 'quit' || a.end === 'disconnect');
  const correct = skipped + ok.length;
  const videoCorrect = ok.filter((a) => a.videoId !== null).length;
  const lives = SOLO.LIVES - miss.length;
  const reason: SoloEndReason | null = lives <= 0 ? 'lives' : stop ? (stop.end as 'quit' | 'disconnect') : canResume ? null : 'server_restart';
  const bought: SoloItemCounts = { ...NO_SOLO_ITEMS, ...(run.items?.bought ?? {}) };
  const used: SoloItemCounts = { ...NO_SOLO_ITEMS };
  for (const a of rows) for (const k of a.items ?? []) if (isSoloItemKind(k)) used[k] += 1;
  if (reason) return { kind: 'finish', reason, correct, asked: rows.length, skipped, videoCorrect, bare: soloRunBare(used, skipped) };
  const left: SoloItemCounts = { hint: Math.max(0, bought.hint - used.hint), initial: Math.max(0, bought.initial - used.initial), skip: Math.max(0, bought.skip - used.skip) };
  const wrongs: SoloWrongView[] = miss.map((a) => ({ n: a.n, questionId: a.questionId, text: a.text, answer: a.answer, explanation: a.explanation, end: a.end as SoloQuestionEnd, video: null }));
  return {
    kind: 'resume',
    state: {
      v: 1,
      why: 'restart',
      lives,
      correct,
      n: rows.at(-1)?.n ?? 0,
      videoCorrect,
      items: { bought, left, used, spendId: run.items?.spendId ?? null, spent: Number(run.items?.spent ?? 0), royal: run.items?.royal ?? null },
      flags: {
        fast: ok.filter((a) => a.ms !== null && a.ms < SOLO.FAST_MS).length,
        away: miss.filter((a) => a.end === 'away').length,
        awayBetween: 0,
        repeats: 0,
        gradeFallback: 0,
        reconnects: 0,
        pauses: 1,
        pausedMs: 0,
        restored: 0,
        crashed: 1,
      },
      wrongs,
      usedIds: [...new Set(rows.map((a) => a.questionId))],
      last: null,
      cur: null,
      held: null,
    },
  };
}

export async function recoverOpenSoloRuns(opt: { resume: boolean; belt: boolean }): Promise<{ resumed: number; finished: number; failed: number }> {
  const out = { resumed: 0, finished: 0, failed: 0 };
  // 새 판부터 — 한 계정에 이어 할 판은 하나(가장 새것 · 멈춘 판이 더 새것이면 그것)
  const open = await query<{ id: string; account_id: string; flags: Record<string, unknown>; items: OpenRun['items']; paused: boolean }>(
    `SELECT id::text, account_id::text, flags, items, paused_at IS NOT NULL AS paused FROM solo_runs WHERE ended_at IS NULL ORDER BY solo_runs.id DESC`,
  );
  const taken = new Set<string>();
  for (const r of open.rows) {
    if (r.paused) {
      taken.add(r.account_id);
      continue;
    }
    try {
      const a = await query<{ n: number; question_id: string; end: string; ms: number | null; items: string[] | null; video_id: number | null; question_text: string; display_answer: string; explanation: string | null }>(
        `SELECT a.n, a.question_id::text, a."end", a.ms, a.items, a.video_id, q.question_text, q.display_answer, q.explanation
           FROM solo_answers a JOIN questions q ON q.id = a.question_id WHERE a.run_id = $1 ORDER BY a.n`,
        [r.id],
      );
      const b = rebuildSoloRun(
        { id: r.id, accountId: r.account_id, flags: r.flags ?? {}, items: r.items },
        a.rows.map((x) => ({ n: x.n, questionId: x.question_id, end: x.end, ms: x.ms, items: x.items, videoId: x.video_id, text: x.question_text, answer: x.display_answer, explanation: x.explanation })),
        opt.resume && !taken.has(r.account_id),
      );
      if (b.kind === 'resume') {
        await savePausedRun(r.id, b.state as unknown as Record<string, unknown>, Date.now());
        taken.add(r.account_id);
        out.resumed += 1;
      } else {
        await finishSoloRun({ runId: r.id, accountId: r.account_id, correct: b.correct, asked: b.asked, reason: b.reason, flags: { recovered: 1 }, belt: opt.belt, videoCorrect: b.videoCorrect, skipped: b.skipped, bare: b.bare });
        out.finished += 1;
      }
    } catch (err) {
      // 줄은 열린 채 남는다 — 다음에 켤 때 다시
      out.failed += 1;
      logErr(`[solo] ★ 열린 판 되살리기 실패 run=${r.id}:`, err);
    }
  }
  await refundRestartedItems();
  await query(`UPDATE solo_answers SET wrong_texts = NULL WHERE wrong_texts IS NOT NULL AND created_at < now() - interval '90 days'`);
  return out;
}
