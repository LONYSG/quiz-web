-- =============================================================================
-- 0060. ★★★ R183 — 도담(봇)이 라이어 게임에 앉는다 — 더하기만
--
-- ① liar_rounds.bot · bot_liar  그 문제에 도담이 있었나 · 도담이 라이어였나
--     도담이 라이어면 liar_account_id 는 NULL(계정이 없다). participants · turn_order · says · votes 의 도담은 'bot'
-- ② bot_liar_rounds  도담이 낀 문제의 시도마다 한 줄(무효로 다시 한 것도)
--     attempt  이 게임에서 몇 번째 시도(문제 번호 round 는 무효면 다음 시도와 같다)
--     played   유효하게 끝난 문제 — 값을 받는다. 거짓 = 무효 · 중간에 끝남(why)
--     memory   그 문제에서 방에 보인 것 + 도담 자신의 행동(R184 의 기억 재료). 남의 비공개 표 · 거절된 글 · 공개 안 된 답은 없다. 90일 뒤 서버가 비운다
--     game_id 는 외래키를 걸지 않는다(0055 · 0056 과 같은 까닭)
-- ③ bot_games.mode  어느 게임의 값인가(문제당 어림값을 방식마다 따로 센다)
--
-- ★ 되돌리기: DROP TABLE bot_liar_rounds; ALTER TABLE liar_rounds DROP COLUMN bot, DROP COLUMN bot_liar; ALTER TABLE bot_games DROP COLUMN mode;
--   DELETE FROM schema_migrations WHERE name = '0060_bot_liar.sql';
-- =============================================================================
ALTER TABLE liar_rounds ADD COLUMN IF NOT EXISTS bot boolean NOT NULL DEFAULT false;
ALTER TABLE liar_rounds ADD COLUMN IF NOT EXISTS bot_liar boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS bot_liar_rounds (
  game_id  bigint      NOT NULL,
  attempt  int         NOT NULL,
  round    int         NOT NULL,
  at       timestamptz NOT NULL DEFAULT now(),
  mode     text        NOT NULL,
  liar     boolean     NOT NULL,
  played   boolean     NOT NULL,
  why      text,
  answers  int         NOT NULL DEFAULT 0,
  memory   jsonb,
  PRIMARY KEY (game_id, attempt)
);
CREATE INDEX IF NOT EXISTS bot_liar_rounds_memory_idx ON bot_liar_rounds (at) WHERE memory IS NOT NULL;

ALTER TABLE bot_games ADD COLUMN IF NOT EXISTS mode text NOT NULL DEFAULT 'draw';

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'quiz_admin') THEN
    REVOKE ALL ON bot_liar_rounds FROM quiz_admin;
    GRANT SELECT (game_id, attempt, round, at, mode, liar, played, why, answers) ON bot_liar_rounds TO quiz_admin;
    GRANT SELECT (mode) ON bot_games TO quiz_admin;
  END IF;
END $$;
