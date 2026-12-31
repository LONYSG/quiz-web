-- =============================================================================
-- 0055. ★★★ R178 — 게임 설정(도담 켜고 끄기 · 값) + 채팅 기록(모든 방 · 90일) + 이름 없는 하루 통계 — 더하기만
--
-- ① game_settings  관리 페이지가 쓰고 게임 서버가 읽는 설정(key → jsonb) · 지금은 'bot' 한 줄(없으면 코드의 기본값 = 꺼짐)
--                  admin_settings(0050 — 관리 페이지 자기 알림 설정)와 섞지 않는다
-- ② chat_logs      방에서 사람이 보낸 글 한 줄씩(원문 · 90일 뒤 서버가 지움). 봇의 글도 여기(speaker='bot' · account_id NULL)
--                  room_id · game_id 는 외래키를 걸지 않는다(뒤에서 모아 쓰는 표가 방 · 판 줄에 걸려 멈추지 않게)
--                  account_id 는 ON DELETE CASCADE — 계정을 지우면 그 사람 글도 지워진다
-- ③ chat_daily     하루 통계(이름 · 계정 없음) — 하루가 끝난 뒤 한 번 셈 · 계속 남는다
--                  who = people(통계에 드는 사람) · excluded(stat_exclude 딱지) · bot(도담) · kind '*' = 그 묶음 전체
-- ④ quiz_admin 권한 — game_settings 읽기 · 쓰기 / ★ chat_logs 는 읽기도 주지 않는다(관리 페이지에서 채팅을 열어 보지 않는다)
--
-- ★ 되돌리기: DROP TABLE chat_logs, chat_daily, game_settings; DELETE FROM schema_migrations WHERE name = '0055_bot_chat.sql';
--   (옛 코드는 이 표들을 모르므로 코드만 되돌릴 때는 표를 남겨도 된다)
-- =============================================================================

CREATE TABLE IF NOT EXISTS game_settings (
  key        text        PRIMARY KEY CHECK (length(key) <= 60),
  value      jsonb       NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS chat_logs (
  id         bigserial   PRIMARY KEY,
  at         timestamptz NOT NULL,
  room_id    text        NOT NULL,
  game_id    bigint,
  mode       text        NOT NULL,
  phase      text        NOT NULL,
  item_no    int,
  speaker    text        NOT NULL DEFAULT 'person' CHECK (speaker IN ('person', 'bot')),
  account_id bigint      REFERENCES accounts(id) ON DELETE CASCADE,
  kind       text        NOT NULL,
  reason     text,
  text       text        NOT NULL,
  emoji_ids  int[],
  CHECK ((speaker = 'bot') = (account_id IS NULL))
);
CREATE INDEX IF NOT EXISTS chat_logs_at_idx ON chat_logs (at);
CREATE INDEX IF NOT EXISTS chat_logs_account_idx ON chat_logs (account_id);

CREATE TABLE IF NOT EXISTS chat_daily (
  day      date NOT NULL,
  mode     text NOT NULL,
  who      text NOT NULL CHECK (who IN ('people', 'excluded', 'bot')),
  kind     text NOT NULL,
  messages int  NOT NULL,
  speakers int  NOT NULL,
  PRIMARY KEY (day, mode, who, kind)
);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'quiz_admin') THEN
    GRANT SELECT, INSERT, UPDATE ON game_settings TO quiz_admin;
    GRANT SELECT ON chat_daily TO quiz_admin;
    REVOKE ALL ON chat_logs FROM quiz_admin;
  END IF;
END $$;
