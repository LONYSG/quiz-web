-- =============================================================================
-- 0047. ★★★ R139 2-C — 캐치마인드 그림왕 투표(판 끝 · 결과 직전 · 점수 없음) — 더하기만
--
-- draw_rounds.king_votes — 그 그림이 받은 그림왕 표(투표가 없던 판 · 옛 행 = 0)
-- draw_rounds.king       — 그 판의 그림왕 그림(판마다 많아야 한 행 · 3부 업적 "그림왕 N번"이 drawer_account_id 로 센다)
-- ★ 그림(선)은 여전히 저장하지 않는다(0033 그대로 — 투표는 서버 메모리의 그림으로)
-- ★ 되돌리기:
--   ALTER TABLE draw_rounds DROP COLUMN IF EXISTS king_votes, DROP COLUMN IF EXISTS king;
-- =============================================================================

ALTER TABLE draw_rounds ADD COLUMN IF NOT EXISTS king_votes integer NOT NULL DEFAULT 0;
ALTER TABLE draw_rounds ADD COLUMN IF NOT EXISTS king boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS draw_rounds_king_idx ON draw_rounds (drawer_account_id) WHERE king;
