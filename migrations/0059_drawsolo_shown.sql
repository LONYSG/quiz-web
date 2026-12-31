-- =============================================================================
-- 0059. ★★★ R182 — 솔로 그림왕: 그 판에서 보여 준 낱말 — 더하기만
--
-- drawsolo_runs.shown  보여 준 차례대로의 낱말 번호(제시어 변경으로 버린 것 · 그리다 그만둔 것도) — 낱말을 고를 때 "본 것"으로 센다.
--                      옛 판(0058 때)은 NULL → 그 판은 그림 기록(drawsolo_pics)으로 센다
-- ★ 되돌리기: ALTER TABLE drawsolo_runs DROP COLUMN shown; DELETE FROM schema_migrations WHERE name = '0059_drawsolo_shown.sql';
-- =============================================================================
ALTER TABLE drawsolo_runs ADD COLUMN IF NOT EXISTS shown text[];
