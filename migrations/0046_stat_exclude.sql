-- =============================================================================
-- 0046. ★★ 통계에서 빼는 사람 딱지 (R137 · 찬종 2026-12-02) — 더하기만
--
-- accounts.stat_exclude — 칸 하나 · 값 둘(NULL = 보통 사람)
--   'bot'       = 봇 · 검사 계정 — 통계에서 뺌 · 포인트 주기 · 평가 채택 거절 · 보고에서 기본 숨김
--   'exception' = 예외 사람(예: OCR + AI 로 답을 자동 입력한 계정) — 통계에서만 뺌. 포인트 · 띠 · 판 진행 · 제보 · 채택은 보통 사람과 같다
--   stat_exclude_note = 메모 한 줄(왜) · stat_exclude_at = 붙인 때
-- ★ 규칙 하나(shared/src/statExclude.ts): 통계에서 빼는 사람 = stat_exclude IS NOT NULL. 실 서버는 아이디 모양을 보지 않는다.
--   통계 스크립트는 기록에 찍힌 is_bot 대신 늘 accounts 를 이어 붙여 이 칸으로 거른다 → 딱지를 떼면 지난 기록도 다시 들어간다.
-- ★ 붙이기 · 떼기 = scripts/stat-exclude.mjs(ops.bat 메뉴) · 검사 · 개발 서버는 가입 때 옛 아이디 규칙에 맞으면 'bot' 을 저절로 붙인다(실 서버는 안 함).
-- ★ 이 파일이 한 번: 옛 아이디 규칙(shared 옛 NEAR_MISS_SKIP_LOGIN)에 맞는 계정에 'bot' — 붙인 아이디를 NOTICE 로 찍는다.
--
-- ★ 되돌리기:
--   ALTER TABLE accounts DROP COLUMN stat_exclude, DROP COLUMN stat_exclude_note, DROP COLUMN stat_exclude_at;
--   DELETE FROM schema_migrations WHERE name = '0046_stat_exclude.sql';
-- =============================================================================

ALTER TABLE accounts
  ADD COLUMN IF NOT EXISTS stat_exclude      text        CHECK (stat_exclude IS NULL OR stat_exclude IN ('bot', 'exception')),
  ADD COLUMN IF NOT EXISTS stat_exclude_note text        CHECK (stat_exclude_note IS NULL OR length(stat_exclude_note) <= 200),
  ADD COLUMN IF NOT EXISTS stat_exclude_at   timestamptz;

CREATE INDEX IF NOT EXISTS accounts_stat_exclude_idx ON accounts (stat_exclude) WHERE stat_exclude IS NOT NULL;

DO $$
DECLARE
  ids text;
  n   int;
BEGIN
  WITH t AS (
    UPDATE accounts
       SET stat_exclude = 'bot', stat_exclude_note = '옛 아이디 규칙으로 옮김(0046)', stat_exclude_at = now()
     WHERE stat_exclude IS NULL
       AND login_id ~* '^(bot|uic|r10_)|^(test|test2|timer136|timer1346)$'
    RETURNING login_id
  )
  SELECT count(*), string_agg(login_id, ', ' ORDER BY login_id) INTO n, ids FROM t;
  RAISE NOTICE '0046: bot 딱지 % 개 — %', n, coalesce(ids, '(없음)');
END $$;
