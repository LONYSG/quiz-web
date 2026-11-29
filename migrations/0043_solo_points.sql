-- =============================================================================
-- 0043. ★★ 혼자 하기 맞힌 문제 1P (R127 · 찬종 2026-11-29 "혼자하기로도 포인트 벌 수있게 · 모든 문제 균일하게 1포인트씩") — 더하기만
--
-- ① point_grants.reason 에 'solo' — 판이 끝날 때 그 판의 맞힌 수만큼 한 줄(ref_type 'solo_run' · ref_id = 판 id · seen_at = now())
--    (판 끝 트랜잭션 · 서버가 다시 켜져 닫힌 판은 부팅 정리 한 문장 안에서)
-- ② 한 판에 한 줄만 — 부분 유일 인덱스(팀전 승리 point_grants_team_win_uq 와 같은 꼴 · ON CONFLICT DO NOTHING)
-- ★ 지난 판은 소급하지 않는다(이 마이그레이션은 줄을 만들지 않는다 — 새 코드가 끝낸 판부터).
--
-- ★ 되돌리기(데이터를 버려도 될 때만):
--   DROP INDEX IF EXISTS point_grants_solo_uq; DELETE FROM point_grants WHERE reason = 'solo';
--   (그 뒤 reason CHECK 를 0041 의 것으로)
-- =============================================================================

ALTER TABLE point_grants DROP CONSTRAINT IF EXISTS point_grants_reason_check;
ALTER TABLE point_grants ADD CONSTRAINT point_grants_reason_check
  CHECK (reason IN ('feedback_adopted', 'feedback_monthly_top', 'admin', 'signup', 'rate', 'team_win', 'belt', 'solo'));

CREATE UNIQUE INDEX IF NOT EXISTS point_grants_solo_uq
  ON point_grants (ref_type, ref_id) WHERE reason = 'solo';
