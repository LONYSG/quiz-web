// =============================================================================
// ★★ 포인트 지급 (R059 · D-254) — point_grants(0023)
//
//   claimUnseenGrants — 아직 알리지 않은 지급을 한 번에 읽고 seen_at 을 적는다(로그인 뒤 토스트 한 번).
//   ★ 운영자 메모(note)는 돌려주지 않는다(내부 기록).
//   채택 · 운영자 지급은 사람이 한다(npm run reports:handle --adopt · points:grant · 관리 페이지) — 서버는 쓰지 않는다.
// =============================================================================

import { query } from './pool.js';

export interface GrantNotice {
  id: string;
  amount: number;
  reason: 'feedback_adopted' | 'feedback_monthly_top' | 'admin' | 'signup' | 'rate' | 'team_win' | 'guest' | 'belt';
  /** 채택된 설문 · 문항 제보(📝)의 문제 질문 앞 30자 — 전반 제보(🐞)는 null */
  question: string | null;
  /** ★★★ R162 — 'guest'(손님 때 모은 포인트 nP) 줄만 글을 돌려준다(운영자 메모는 여전히 안 돌려줌) */
  note?: string | null;
}

export async function claimUnseenGrants(accountId: string): Promise<GrantNotice[]> {
  const r = await query<{ id: string; amount: number; reason: GrantNotice['reason']; question: string | null; note: string | null }>(
    `WITH g AS (
       UPDATE point_grants SET seen_at = now()
        WHERE account_id = $1 AND seen_at IS NULL
        RETURNING id, amount, reason, ref_type, ref_id, created_at, note
     )
     SELECT g.id::text, g.amount, g.reason, left(q.question_text, 30) AS question, CASE WHEN g.reason = 'guest' THEN g.note END AS note
       FROM g LEFT JOIN question_feedback f ON g.ref_type = 'question_feedback' AND f.id = g.ref_id
              LEFT JOIN app_reports r ON g.ref_type = 'app_report' AND r.id = g.ref_id AND r.kind = 'question'
              LEFT JOIN questions q ON q.id = coalesce(f.question_id, r.question_id)
      ORDER BY g.created_at, g.id`,
    [accountId],
  );
  return r.rows;
}
