// =============================================================================
// ★★★ R172 — 약한 힌트를 숫자로: 카드마다 "힌트를 본 뒤 초성까지 갔나" (관리 페이지 · npm run hint:weak 이 같은 식을 쓴다)
//
//   찬종 12-22: "혼자하기에서 힌트는 거의 가치가 없는 수준이야. 초성에 기대게 되고 힌트는 별로 쓸모가 없더라고."
//
//   세는 것(문제 하나에 한 줄):
//     seen    힌트를 본 횟수
//     direct  힌트 뒤 초성 없이 맞힌 수
//     initial 힌트 뒤 초성까지 간 수(그 뒤 맞혔든 못 맞혔든)
//     miss    힌트 뒤 못 맞힌 수(초성까지 가고도 못 맞힌 것도 든다 → direct + initial + miss 는 seen 보다 클 수 있다)
//   혼자 하기(solo) = 힌트 아이템을 쓴 문제. 초성을 먼저 연 문제는 힌트 덕을 가를 수 없어 뺀다 ·
//     화면을 벗어남 · 그만둠 · 끊김으로 끝난 문제도 뺀다(풀다 만 것) · 넘기기는 못 맞힌 것으로 센다
//   같이 하기(room) = 힌트가 저절로 뜰 때까지 아무도 못 맞힌 문제(판 × 문제에 한 번). 초성도 시간이 되면 저절로 뜬다 → "초성까지 감" = 힌트만으로는 아무도 못 맞힘
//   빼는 계정 = 통계 제외 딱지(statExclude) + 손님. 같이 하기는 남은 사람이 하나도 없거나 빼는 계정이 맞힌 문제를 뺀다
//   힌트를 고치면 새로 센다: 그때 힌트 글 지문(hint_hash)이 지금 힌트와 같은 줄만 카드 표에 든다(current)
// =============================================================================

import { statIncludedSql } from './statExclude.js';

export type HintStatSource = 'solo' | 'room';
export const isHintStatSource = (v: unknown): v is HintStatSource => v === 'solo' || v === 'room';

/** 힌트 글 지문(SQL) — 마이그레이션 0053 · 문항 풀이 같은 식을 쓴다 · 힌트가 없으면 NULL */
export const hintHashSql = (alias: string): string => `left(md5(nullif(btrim(${alias}.general_hint), '')), 12)`;

const included = (a: string): string => `${statIncludedSql(a)} AND NOT ${a}.is_guest`;

/** 문제 하나에 한 줄(qid · ver · hash · direct · initial · miss) — $1 = 시작 · $2 = 끝(timestamptz) */
const EVENTS: Record<HintStatSource, string> = {
  solo: `
    SELECT sa.question_id AS qid, sa.hint_version AS ver, sa.hint_hash AS hash,
           (sa."end" = 'correct' AND NOT 'initial' = ANY(sa.items)) AS direct,
           ('initial' = ANY(sa.items)) AS initial,
           (sa."end" <> 'correct') AS miss
      FROM solo_answers sa JOIN solo_runs sr ON sr.id = sa.run_id JOIN accounts a ON a.id = sr.account_id
     WHERE sa.shown_at >= $1 AND sa.shown_at < $2 AND 'hint' = ANY(sa.items)
       AND sa."end" NOT IN ('away', 'quit', 'disconnect')
       AND coalesce(array_position(sa.items, 'initial') > array_position(sa.items, 'hint'), true)
       AND ${included('a')}`,
  room: `
    SELECT max(pe.question_id) AS qid, max(pe.hint_version) AS ver, max(pe.hint_hash) AS hash,
           (max(pe.resolution) = 'correct' AND max(pe.hints_shown) = 1) AS direct,
           (max(pe.hints_shown) = 2) AS initial,
           (max(pe.resolution) <> 'correct') AS miss
      FROM play_events pe JOIN accounts a ON a.id = pe.account_id
     WHERE pe.created_at >= $1 AND pe.created_at < $2 AND pe.kind = 'quiz' AND pe.has_general_hint AND pe.hints_shown >= 1
     GROUP BY pe.game_id, pe.question_index
    HAVING bool_or(${included('a')} AND NOT pe.experienced) AND NOT bool_or(pe.won AND NOT (${included('a')}))`,
};

const SUMS = `count(*)::int AS seen, count(*) FILTER (WHERE e.direct)::int AS direct, count(*) FILTER (WHERE e.initial)::int AS initial, count(*) FILTER (WHERE e.miss)::int AS miss`;

export interface HintCardRow {
  id: string;
  grade: number | null;
  answer: string;
  text: string;
  hint: string | null;
  /** 이 줄이 센 힌트의 판 이름(null = 이름 없음 · 모름) */
  version: string | null;
  /** 지금 힌트를 센 줄인가 */
  current: boolean;
  seen: number;
  direct: number;
  initial: number;
  miss: number;
}
export interface HintVersionRow {
  /** null = 어느 판인지 모름(판을 남기기 전 기록) */
  version: string | null;
  seen: number;
  direct: number;
  initial: number;
  miss: number;
}

/** 카드 표 — $1 시작 · $2 끝 · $3 본 횟수 하한 · $4 줄 수 · $5 옛 힌트 줄도(true) — 초성까지 간 비율 높은 순 */
export const hintCardsSql = (src: HintStatSource): string => `
  WITH e AS (${EVENTS[src]})
  SELECT q.id::text AS id, q.difficulty_score::int AS grade, q.display_answer AS answer, q.question_text AS text, q.general_hint AS hint,
         max(e.ver) AS version, coalesce(e.hash = ${hintHashSql('q')}, false) AS current, ${SUMS}
    FROM e JOIN questions q ON q.id = e.qid
   WHERE $5::boolean OR e.hash = ${hintHashSql('q')}
   GROUP BY q.id, e.hash
  HAVING count(*) >= $3
   ORDER BY (count(*) FILTER (WHERE e.initial))::float / count(*) DESC, count(*) DESC, count(*) FILTER (WHERE e.miss) DESC, q.id
   LIMIT $4`;

/** 힌트 판별 — $1 시작 · $2 끝 · 많이 본 순 */
export const hintVersionsSql = (src: HintStatSource): string => `
  WITH e AS (${EVENTS[src]})
  SELECT CASE WHEN e.hash IS NULL THEN NULL ELSE coalesce(e.ver, '이름 없음') END AS version, ${SUMS} FROM e GROUP BY 1 ORDER BY count(*) DESC, 1`;

export const pct = (a: number, b: number): string => (b > 0 ? `${Math.round((a / b) * 100)}%` : '-');
