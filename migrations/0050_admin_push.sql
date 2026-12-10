-- =============================================================================
-- 0050. ★ R148 — 관리 페이지 자체 알림(웹 푸시 · docs/32 "알림") — 더하기만 · 게임은 이 표를 읽지 않는다
--
-- ① admin_alerts      관리 페이지 알림(판 끝 · 창 꺼짐 · 사용량 한도 걸림/풀림 · 데스크탑 소식 없음 · 게임 서버 내려감/살아남)
--                     key = 같은 일을 한 번만 보내기 위한 열쇠(예: "end:R148 1부") — 고유 색인 · read_at = 읽은 때
-- ② admin_push_subs   알림 받을 기기(브라우저 푸시 구독) — 주소는 알려진 푸시 서비스 https 만(관리 프로그램이 거른다) · 기기 이름 · 만든 때 · 마지막 성공 · 실패
-- ③ admin_settings    알림 설정 한 줄(종류별 켜고 끄기 · 조용한 시간) — key/value
--
-- ★ 되돌리기:
--   DROP TABLE admin_alerts, admin_push_subs, admin_settings;
--   DELETE FROM schema_migrations WHERE name = '0050_admin_push.sql';
-- =============================================================================

CREATE TABLE IF NOT EXISTS admin_alerts (
  id         bigserial   PRIMARY KEY,
  at         timestamptz NOT NULL DEFAULT now(),
  kind       text        NOT NULL CHECK (kind IN ('end', 'gone', 'limit', 'unlimit', 'silent', 'server', 'serverup', 'test')),
  key        text        NOT NULL CHECK (length(key) <= 200),
  text       text        NOT NULL CHECK (length(text) BETWEEN 1 AND 200),
  url        text        NOT NULL DEFAULT '/' CHECK (url ~ '^/[A-Za-z0-9/_?=&#.-]*$' AND length(url) <= 200),
  pushed     int         NOT NULL DEFAULT 0,
  read_at    timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS admin_alerts_key_idx ON admin_alerts (key);
CREATE INDEX IF NOT EXISTS admin_alerts_at_idx ON admin_alerts (at DESC);

CREATE TABLE IF NOT EXISTS admin_push_subs (
  id          bigserial   PRIMARY KEY,
  endpoint    text        NOT NULL UNIQUE CHECK (length(endpoint) <= 1000),
  p256dh      text        NOT NULL CHECK (length(p256dh) <= 200),
  auth        text        NOT NULL CHECK (length(auth) <= 100),
  device      text        NOT NULL CHECK (length(device) BETWEEN 1 AND 40),
  created_at  timestamptz NOT NULL DEFAULT now(),
  last_ok_at  timestamptz,
  fail_count  int         NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS admin_settings (
  key        text        PRIMARY KEY CHECK (length(key) <= 60),
  value      jsonb       NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
