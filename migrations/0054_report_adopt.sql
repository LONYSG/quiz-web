-- =============================================================================
-- 0054. ★★★ R177 — 앱 제보(app_reports) 채택 → 포인트 5P (찬종 12-24 "자동으로 5P 가 가게") — 더하기만
--
-- ① app_reports.adopted_at · adopted_grant_id — 채택한 때 · 그 지급(한 제보 한 번 · 이미 있으면 다시 주지 않는다)
--    ★ 카이지 83건은 손으로 준 지급 #543 하나를 같이 가리킨다(scripts/r177-adopt-backfill.mjs)
-- ② point_grants.ref_type 'app_report'(ref_id = 제보 번호) + 부분 유일 색인 — 같은 제보에 두 번 가는 것을 DB 가 막는다
-- ③ report_adopt_revoke(ids) — 되돌리기: 그 제보의 채택 지급 줄만 지운다. 관리 DB 역할(quiz_admin)에게 point_grants 전체 DELETE 를
--    주지 않으려고 함수 하나로 좁혔다(잔액 확인은 부르는 쪽 shared/src/reportAdopt.ts)
-- ④ quiz_admin 권한(역할이 있을 때만 · 같은 줄이 ops/server/admin-role.sql 에도 있다)
--
-- ★ 되돌리기:
--   DROP FUNCTION report_adopt_revoke(bigint[]); DROP INDEX point_grants_app_report_uq;
--   ALTER TABLE app_reports DROP COLUMN adopted_at, DROP COLUMN adopted_grant_id;
--   (ref_type 'app_report' 줄이 없을 때만) CHECK 를 0041 꼴로 · DELETE FROM schema_migrations WHERE name = '0054_report_adopt.sql';
-- =============================================================================

ALTER TABLE app_reports ADD COLUMN IF NOT EXISTS adopted_at timestamptz;
ALTER TABLE app_reports ADD COLUMN IF NOT EXISTS adopted_grant_id bigint REFERENCES point_grants(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS app_reports_adopted_grant_idx ON app_reports (adopted_grant_id) WHERE adopted_grant_id IS NOT NULL;

ALTER TABLE point_grants DROP CONSTRAINT IF EXISTS point_grants_ref_type_check;
ALTER TABLE point_grants ADD CONSTRAINT point_grants_ref_type_check
  CHECK (ref_type IN ('question_feedback', 'game', 'solo_run', 'app_report'));
CREATE UNIQUE INDEX IF NOT EXISTS point_grants_app_report_uq ON point_grants (ref_id) WHERE ref_type = 'app_report';

CREATE OR REPLACE FUNCTION report_adopt_revoke(ids bigint[]) RETURNS integer
  LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $$
  WITH d AS (
    DELETE FROM public.point_grants WHERE reason = 'feedback_adopted' AND ref_type = 'app_report' AND ref_id = ANY(ids) RETURNING 1
  ) SELECT count(*)::int FROM d
$$;
REVOKE ALL ON FUNCTION report_adopt_revoke(bigint[]) FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'quiz_admin') THEN
    GRANT UPDATE (adopted_at, adopted_grant_id) ON app_reports TO quiz_admin;
    GRANT EXECUTE ON FUNCTION report_adopt_revoke(bigint[]) TO quiz_admin;
  END IF;
END $$;
