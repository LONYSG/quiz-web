-- =============================================================================
-- 0061. ★★★ R184 — 라이어의 도담이 어느 글(A · B)로 놀았나 — 더하기만
--   bot_games.voice  그 게임 내내 쓴 글(라이어만 · 그림은 NULL)
-- ★ 되돌리기: ALTER TABLE bot_games DROP COLUMN voice; DELETE FROM schema_migrations WHERE name = '0061_bot_liar_voice.sql';
-- =============================================================================
ALTER TABLE bot_games ADD COLUMN IF NOT EXISTS voice text;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'quiz_admin') THEN
    GRANT SELECT (voice) ON bot_games TO quiz_admin;
  END IF;
END $$;
