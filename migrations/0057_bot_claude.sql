-- =============================================================================
-- 0057. ★★★ R180 — 도담(진짜 AI): 쓴 돈 장부 · 게임마다 포인트 정산 — 더하기만
--
-- ① bot_usage   AI 를 부를 때마다 한 줄(끊긴 요청도) — 갈래 · 모델 · 토큰 넷 · 달러. 월 한도는 이 표의 합으로 본다
--               game_id 는 외래키를 걸지 않는다(0055 와 같은 까닭) · 게임 밖에서 부른 것(주문 풀기)은 NULL
--               est = 끊겨서 쓴 양을 어림한 줄 · why = 정상이 아닌 끝(refusal · max_tokens · abort · 429 …)
-- ② bot_games   도담이 낀 게임 하나 — 누가(게임을 시작한 방장) 몇 문제 값을 냈고 얼마를 돌려받았나
--               spend_id = point_spends 줄(값 0 이면 NULL). ★ 포인트를 빼는 것과 이 줄을 넣는 것은 한 트랜잭션 → 서버가 꺼져도 이 줄로 정산한다
--               settled_at 이 비어 있으면 아직 정산 안 함(켤 때 정리) · order_text = 특별 주문(게임 개선용 · 90일 뒤 서버가 비운다)
-- ③ bot_draw_rounds.first_ms  도담 차례에 첫 획까지 걸린 시간
-- ④ admin_alerts.kind 에 'bot'(한도 · 크레딧 · 열쇠)
-- ⑤ quiz_admin 권한 — 장부 읽기 / bot_games 는 주문 글을 뺀 칸만 읽기
--
-- ★ 되돌리기: DROP TABLE bot_usage, bot_games; ALTER TABLE bot_draw_rounds DROP COLUMN first_ms; DELETE FROM admin_alerts WHERE kind = 'bot';
--   ALTER TABLE admin_alerts DROP CONSTRAINT admin_alerts_kind_check, ADD CONSTRAINT admin_alerts_kind_check CHECK (kind IN ('end','gone','limit','unlimit','silent','server','serverup','test'));
--   DELETE FROM schema_migrations WHERE name = '0057_bot_claude.sql';
-- =============================================================================
CREATE TABLE IF NOT EXISTS bot_usage (
  id          bigserial   PRIMARY KEY,
  at          timestamptz NOT NULL DEFAULT now(),
  game_id     bigint,
  kind        text        NOT NULL,
  model       text        NOT NULL,
  input       int         NOT NULL,
  output      int         NOT NULL,
  cache_write int         NOT NULL,
  cache_read  int         NOT NULL,
  usd         numeric(12, 6) NOT NULL CHECK (usd >= 0),
  ms          int         NOT NULL,
  first_ms    int,
  est         boolean     NOT NULL DEFAULT false,
  why         text
);
CREATE INDEX IF NOT EXISTS bot_usage_at_idx ON bot_usage (at);
CREATE INDEX IF NOT EXISTS bot_usage_game_idx ON bot_usage (game_id);

CREATE TABLE IF NOT EXISTS bot_games (
  game_id     bigint      PRIMARY KEY,
  at          timestamptz NOT NULL DEFAULT now(),
  account_id  bigint      REFERENCES accounts(id) ON DELETE SET NULL,
  spend_id    bigint,
  questions   int         NOT NULL,
  price       int         NOT NULL,
  price_unit  text        NOT NULL,
  order_price int         NOT NULL,
  ordered     boolean     NOT NULL,
  order_text  text,
  paid        int         NOT NULL CHECK (paid >= 0),
  played      int,
  charged     int,
  settled_at  timestamptz
);
CREATE INDEX IF NOT EXISTS bot_games_open_idx ON bot_games (at) WHERE settled_at IS NULL;
CREATE INDEX IF NOT EXISTS bot_games_order_idx ON bot_games (at) WHERE order_text IS NOT NULL;

ALTER TABLE bot_draw_rounds ADD COLUMN IF NOT EXISTS first_ms int;

ALTER TABLE admin_alerts DROP CONSTRAINT IF EXISTS admin_alerts_kind_check;
ALTER TABLE admin_alerts ADD CONSTRAINT admin_alerts_kind_check CHECK (kind IN ('end', 'gone', 'limit', 'unlimit', 'silent', 'server', 'serverup', 'bot', 'test'));

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'quiz_admin') THEN
    GRANT SELECT ON bot_usage TO quiz_admin;
    REVOKE ALL ON bot_games FROM quiz_admin;
    GRANT SELECT (game_id, at, account_id, questions, price, price_unit, order_price, ordered, paid, played, charged, settled_at) ON bot_games TO quiz_admin;
  END IF;
END $$;
