-- =============================================================================
-- 0051. ★★★ R162 — 손님(게스트) 계정 · 가입하면 그 줄을 회원으로 바꿈(docs/27 §12) — 더하기 · 제약 바꾸기만(회원 줄의 값은 안 바뀜)
--
-- ① accounts.is_guest      손님 = 아이디 · 비밀번호 없는 진짜 계정 한 줄(접속 쿠키만) · 가입하면 false(같은 accountId — 기록이 그대로 이어짐)
--    login_id · password_hash 의 NOT NULL 을 풀고, "회원이면 둘 다 있다" CHECK 로 대신한다(회원 줄은 그대로 둘 다 있다)
-- ② accounts.guest_color   임시 이름이 다 쓰여 같은 이름을 줄 때 그 이름의 다른 손님과 다른 프로필 색(팔레트 --p0~p9 안 · 새 색 없음)
-- ③ accounts.last_seen_at  마지막으로 온 때(접속 쿠키가 쓰인 때 · 한 시간에 한 번만 씀) — 30일 안 온 손님 지우기의 기준
-- ④ accounts.signed_up_at  가입한 때(회원 = created_at 로 채움 · 손님이 가입하면 그때) — "가입자 수"는 이 칸으로 센다
--    accounts.guest_swept_at 지운 손님(30일 안 옴) — 본인 것은 지우고 문항 통계가 쓰는 줄만 남은 빈 줄(이름 '지운손님')
-- ⑤ 닉네임 유일 = 회원끼리만 DB 가 막는다(부분 고유 색인) · 회원 대 손님은 서버가 가입 · 이름 바꿀 때 본다(이미 쓰는 이름 거절)
-- ⑥ guest_sweeps           지운 손님 수 기록(관리 페이지 한 줄)
-- ⑦ point_grants.reason 'guest' — 가입 때 "손님 때 모은 포인트 nP" 한 줄(금액 0 · 잔액은 원래 판 기록에서 셈 — 두 번 더하지 않는다)
-- ⑧ auth_events.kind 'guest'(손님 만듦) · 'guest_signup'(손님이 가입)
--
-- ★ 되돌리기(손님 줄이 없을 때만 · 있으면 먼저 지운다):
--   DELETE FROM accounts WHERE is_guest;  (FK 가 막으면 손님 기록부터)
--   ALTER TABLE accounts DROP CONSTRAINT accounts_member_login_check, ALTER COLUMN login_id SET NOT NULL, ALTER COLUMN password_hash SET NOT NULL;
--   DROP INDEX accounts_member_nickname_key; ALTER TABLE accounts ADD CONSTRAINT accounts_nickname_key UNIQUE (nickname);
--   ALTER TABLE accounts DROP COLUMN is_guest, DROP COLUMN guest_color, DROP COLUMN last_seen_at, DROP COLUMN signed_up_at, DROP COLUMN guest_swept_at;
--   DROP TABLE guest_sweeps; (point_grants · auth_events CHECK 를 0043 · 0045 꼴로)
--   DELETE FROM schema_migrations WHERE name = '0051_guest.sql';
-- =============================================================================

ALTER TABLE accounts
  ADD COLUMN IF NOT EXISTS is_guest       boolean     NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS guest_color    smallint    CHECK (guest_color IS NULL OR guest_color BETWEEN 0 AND 9),
  ADD COLUMN IF NOT EXISTS last_seen_at   timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS signed_up_at   timestamptz,
  ADD COLUMN IF NOT EXISTS guest_swept_at timestamptz;

-- 회원 = 가입한 때가 곧 만든 때(이 파일이 한 번 — 두 번 돌려도 비어 있는 줄만)
UPDATE accounts SET signed_up_at = created_at WHERE signed_up_at IS NULL AND NOT is_guest;
-- 새 회원 줄(가입 · 검사 스크립트가 바로 넣는 줄)은 지금 시각 · 손님 줄은 서버가 NULL 을 넣는다
ALTER TABLE accounts ALTER COLUMN signed_up_at SET DEFAULT now();

ALTER TABLE accounts ALTER COLUMN login_id DROP NOT NULL;
ALTER TABLE accounts ALTER COLUMN password_hash DROP NOT NULL;
ALTER TABLE accounts DROP CONSTRAINT IF EXISTS accounts_member_login_check;
ALTER TABLE accounts ADD CONSTRAINT accounts_member_login_check
  CHECK (is_guest OR (login_id IS NOT NULL AND password_hash IS NOT NULL AND signed_up_at IS NOT NULL));

-- 닉네임: 회원끼리만 유일(손님은 같은 이름이 여럿일 수 있다 — 다 쓰였을 때 다른 색) · 이름 찾기용 보통 색인
ALTER TABLE accounts DROP CONSTRAINT IF EXISTS accounts_nickname_key;
CREATE UNIQUE INDEX IF NOT EXISTS accounts_member_nickname_key ON accounts (nickname) WHERE NOT is_guest;
CREATE INDEX IF NOT EXISTS accounts_nickname_idx ON accounts (nickname);
CREATE INDEX IF NOT EXISTS accounts_guest_seen_idx ON accounts (last_seen_at) WHERE is_guest AND guest_swept_at IS NULL;
CREATE INDEX IF NOT EXISTS accounts_guest_created_idx ON accounts (created_at) WHERE is_guest OR signed_up_at > created_at;

CREATE TABLE IF NOT EXISTS guest_sweeps (
  id      bigserial   PRIMARY KEY,
  at      timestamptz NOT NULL DEFAULT now(),
  swept   int         NOT NULL,
  removed int         NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS guest_sweeps_at_idx ON guest_sweeps (at DESC);

ALTER TABLE point_grants DROP CONSTRAINT IF EXISTS point_grants_reason_check;
ALTER TABLE point_grants ADD CONSTRAINT point_grants_reason_check
  CHECK (reason IN ('feedback_adopted', 'feedback_monthly_top', 'admin', 'signup', 'rate', 'team_win', 'belt', 'solo', 'guest'));

-- 'guest' 한 줄만 금액 0(내역 글 — 잔액은 판 기록에서 이미 센다) · 그 밖은 옛 규칙(양수)
ALTER TABLE point_grants DROP CONSTRAINT IF EXISTS point_grants_amount_check;
ALTER TABLE point_grants ADD CONSTRAINT point_grants_amount_check CHECK (amount > 0 OR (reason = 'guest' AND amount = 0));

ALTER TABLE auth_events DROP CONSTRAINT IF EXISTS auth_events_kind_check;
ALTER TABLE auth_events ADD CONSTRAINT auth_events_kind_check
  CHECK (kind IN ('signup', 'login', 'login_fail', 'logout', 'locked', 'password_change', 'guest', 'guest_signup'));
