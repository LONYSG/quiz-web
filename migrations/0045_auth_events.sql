-- =============================================================================
-- 0045. ★★ 로그인 기록 (R131 C-1 · 찬종 2026-11-30 저녁: "내가 모르는 사이에도 다른 사람이 플레이 할 수도 있으니까") — 더하기만
--
-- auth_events — 계정 쪽 일 하나에 한 줄.
--   kind       = signup(가입) · login(로그인) · login_fail(로그인 실패) · logout(로그아웃) · locked(잠김) · password_change(비밀번호 바꿈)
--   account_id = 누구(없는 아이디로 실패했으면 NULL · 계정을 지우면 NULL 로 남는다)
--   login_id   = 실패 · 잠김 때 시도한 아이디(앞 40자 · 성공 줄에는 넣지 않는다)
--   ip         = 진짜 IP(터널 뒤 CF-Connecting-IP · security/limits.ts clientIpFrom) · user_agent 앞 300자
--   ★ IP 를 남긴다 · 180일 지난 줄은 서버가 하루 한 번 지운다(찬종 11-30 저녁 결정 · server/src/db/authEvents.ts)
--   ★ 쓰기 실패가 로그인 자체를 막지 않는다(기록은 곁가지 — 서버가 실패를 로그에만 남긴다)
--   읽는 곳 = scripts/activity-report.mjs(npm run activity)
--
-- ★ 되돌리기(기록을 버려도 될 때만):
--   DROP TABLE IF EXISTS auth_events; DELETE FROM schema_migrations WHERE name = '0045_auth_events.sql';
-- =============================================================================

CREATE TABLE IF NOT EXISTS auth_events (
  id          bigserial   PRIMARY KEY,
  at          timestamptz NOT NULL DEFAULT now(),
  kind        text        NOT NULL CHECK (kind IN ('signup', 'login', 'login_fail', 'logout', 'locked', 'password_change')),
  account_id  bigint      REFERENCES accounts(id) ON DELETE SET NULL,
  login_id    text        CHECK (login_id IS NULL OR length(login_id) <= 40),
  ip          text        CHECK (ip IS NULL OR length(ip) <= 64),
  user_agent  text        CHECK (user_agent IS NULL OR length(user_agent) <= 300)
);

CREATE INDEX IF NOT EXISTS auth_events_at_idx ON auth_events (at);
CREATE INDEX IF NOT EXISTS auth_events_account_idx ON auth_events (account_id, at) WHERE account_id IS NOT NULL;
