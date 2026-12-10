-- =============================================================================
-- 0049. ★★★ R147 2부 — 관리 페이지(admin.quizdojang.com · docs/32) — 더하기만
--
-- ① admin_auth      관리자 암호 한 줄(관리자 한 명 · 암호 하나) + 처음 설정 주소(한 번 · 30분 · 해시만) + 잠금 상태(IP 와 상관없이)
-- ② admin_sessions  관리 세션(토큰의 HMAC 만 · 쓰지 않으면 12시간 · 길어도 14일) + 세션에 묶인 CSRF 값
-- ③ admin_audit     운영 기록 — 바꾸는 일은 빠짐없이. 관리 DB 역할(quiz_admin)은 INSERT · SELECT 만(11-admin.sh 가 권한을 준다)
-- ④ site_notice     점검 공지 — 한 번에 하나만 켠다(부분 고유 색인)
-- ⑤ accounts 정지 칸 — suspended_until(비면 정지 아님) · suspended_forever(끝없이) · 까닭(사용자에게 안 보임) · 언제 · 누가(관리자)
-- ⑥ games.end_reason 에 'admin_closed'(운영자가 방을 닫음 — 통계에서 가른다)
--
-- ★ 되돌리기:
--   DROP TABLE admin_auth, admin_sessions, admin_audit, site_notice;
--   ALTER TABLE accounts DROP COLUMN suspended_until, DROP COLUMN suspended_forever, DROP COLUMN suspended_note, DROP COLUMN suspended_at;
--   ALTER TABLE games DROP CONSTRAINT games_end_reason_check, ADD CONSTRAINT games_end_reason_check CHECK (end_reason IN ('completed','force_ended','no_questions','abandoned','server_restart'));
--   DELETE FROM schema_migrations WHERE name = '0049_admin.sql';
-- =============================================================================

CREATE TABLE IF NOT EXISTS admin_auth (
  id               smallint    PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  password_hash    text,
  password_at      timestamptz,
  setup_hash       text,
  setup_expires_at timestamptz,
  fail_count       int         NOT NULL DEFAULT 0,
  lock_level       int         NOT NULL DEFAULT 0,
  locked_until     timestamptz
);
INSERT INTO admin_auth (id) VALUES (1) ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS admin_sessions (
  id           bigserial   PRIMARY KEY,
  token_hmac   text        NOT NULL UNIQUE,
  csrf         text        NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  ip           text,
  user_agent   text
);

CREATE TABLE IF NOT EXISTS admin_audit (
  id         bigserial   PRIMARY KEY,
  at         timestamptz NOT NULL DEFAULT now(),
  action     text        NOT NULL,
  target     text,
  summary    text        CHECK (summary IS NULL OR length(summary) <= 2000),
  ip         text,
  user_agent text,
  ok         boolean     NOT NULL
);
CREATE INDEX IF NOT EXISTS admin_audit_at_idx ON admin_audit (at DESC);
CREATE INDEX IF NOT EXISTS admin_audit_action_idx ON admin_audit (action, at DESC);
CREATE INDEX IF NOT EXISTS admin_audit_target_idx ON admin_audit (target, at DESC);

CREATE TABLE IF NOT EXISTS site_notice (
  id         bigserial   PRIMARY KEY,
  text       text        NOT NULL CHECK (length(text) BETWEEN 1 AND 80),
  starts_at  timestamptz NOT NULL DEFAULT now(),
  ends_at    timestamptz NOT NULL,
  active     boolean     NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at)
);
CREATE UNIQUE INDEX IF NOT EXISTS site_notice_one_active ON site_notice ((true)) WHERE active;

ALTER TABLE accounts
  ADD COLUMN IF NOT EXISTS suspended_until   timestamptz,
  ADD COLUMN IF NOT EXISTS suspended_forever boolean     NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS suspended_note    text        CHECK (suspended_note IS NULL OR length(suspended_note) <= 200),
  ADD COLUMN IF NOT EXISTS suspended_at      timestamptz;
CREATE INDEX IF NOT EXISTS accounts_suspended_idx ON accounts (suspended_until) WHERE suspended_until IS NOT NULL OR suspended_forever;

ALTER TABLE games DROP CONSTRAINT IF EXISTS games_end_reason_check;
ALTER TABLE games ADD CONSTRAINT games_end_reason_check
  CHECK (end_reason IN ('completed', 'force_ended', 'no_questions', 'abandoned', 'server_restart', 'admin_closed'));
