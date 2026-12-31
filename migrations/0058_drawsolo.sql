-- =============================================================================
-- 0058. ★★★ R181 — 솔로 그림왕: 판 · 그림 · 제보 갈래 — 더하기만
--
-- ① drawsolo_runs  판 하나 — 점수(기록) · 통과 장수 · 도달 단계 · 시작할 때의 규칙 숫자
--                  state = 이어 하는 데 필요한 것 전부(그리던 그림까지 · 하는 중에만 있고 끝나면 비운다). 한 사람에 열린 판은 하나
-- ② drawsolo_pics  그림 하나 — 낱말 · 단계 · 그린 시간 · 어떻게 냈나 · AI 답 · 글자 판단 · 쓴 아이템 · 토큰과 값
--                  ops(그림)는 90일 뒤 서버가 비운다(도담 방 그림과 같은 날수). 나머지는 남는다(최고 점수 · 통과한 낱말 수)
--                  why: blank 빈 그림 · letters 글자 · miss 셋 다 틀림 · void AI 가 답하지 못해 없던 그림(NULL = 통과)
-- ③ app_reports    kind 'draw_judge'(그림왕 판정) · drawsolo_pic_id — 그림 하나에 제보 하나(다시 보내면 글만 바뀐다)
-- ④ quiz_admin 권한 — 읽기
--
-- ★ 되돌리기: DELETE FROM app_reports WHERE kind = 'draw_judge'; ALTER TABLE app_reports DROP COLUMN drawsolo_pic_id;
--   ALTER TABLE app_reports DROP CONSTRAINT app_reports_kind_check, ADD CONSTRAINT app_reports_kind_check CHECK (kind IN ('bug', 'awkward', 'idea', 'question', 'other', 'user'));
--   DROP TABLE drawsolo_pics, drawsolo_runs; DELETE FROM game_settings WHERE key = 'drawsolo'; DELETE FROM schema_migrations WHERE name = '0058_drawsolo.sql';
-- =============================================================================
CREATE TABLE IF NOT EXISTS drawsolo_runs (
  id          bigserial   PRIMARY KEY,
  account_id  bigint      NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  started_at  timestamptz NOT NULL DEFAULT now(),
  ended_at    timestamptz,
  end_reason  text        CHECK (end_reason IN ('lives', 'quit', 'closed')),
  score       int         NOT NULL DEFAULT 0,
  passed      int         NOT NULL DEFAULT 0,
  stage       int         NOT NULL DEFAULT 1,
  rules       jsonb       NOT NULL,
  device      text,
  site        text,
  state       jsonb
);
CREATE UNIQUE INDEX IF NOT EXISTS drawsolo_runs_open_uq ON drawsolo_runs (account_id) WHERE ended_at IS NULL;
CREATE INDEX IF NOT EXISTS drawsolo_runs_account_idx ON drawsolo_runs (account_id, score DESC);

CREATE TABLE IF NOT EXISTS drawsolo_pics (
  id        bigserial   PRIMARY KEY,
  run_id    bigint      NOT NULL REFERENCES drawsolo_runs(id) ON DELETE CASCADE,
  n         int         NOT NULL,
  at        timestamptz NOT NULL DEFAULT now(),
  word_id   text        NOT NULL,
  word      text        NOT NULL,
  stage     int         NOT NULL,
  limit_ms  int         NOT NULL,
  draw_ms   int         NOT NULL,
  how       text        NOT NULL CHECK (how IN ('button', 'time')),
  strokes   int         NOT NULL,
  ops       jsonb,
  pass      boolean     NOT NULL,
  why       text        CHECK (why IN ('blank', 'letters', 'miss', 'void')),
  guesses   jsonb       NOT NULL DEFAULT '[]',
  letters   jsonb,
  bonus     boolean     NOT NULL DEFAULT false,
  points    int         NOT NULL DEFAULT 0,
  items     jsonb       NOT NULL DEFAULT '[]',
  tokens    jsonb,
  usd       numeric(12, 6) NOT NULL DEFAULT 0,
  judge_ms  int,
  UNIQUE (run_id, n)
);
CREATE INDEX IF NOT EXISTS drawsolo_pics_ops_idx ON drawsolo_pics (at) WHERE ops IS NOT NULL;

ALTER TABLE app_reports DROP CONSTRAINT IF EXISTS app_reports_kind_check;
ALTER TABLE app_reports ADD CONSTRAINT app_reports_kind_check CHECK (kind IN ('bug', 'awkward', 'idea', 'question', 'other', 'user', 'draw_judge'));
ALTER TABLE app_reports ADD COLUMN IF NOT EXISTS drawsolo_pic_id bigint REFERENCES drawsolo_pics(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS app_reports_drawsolo_uq ON app_reports (drawsolo_pic_id) WHERE drawsolo_pic_id IS NOT NULL;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'quiz_admin') THEN
    GRANT SELECT ON drawsolo_runs, drawsolo_pics TO quiz_admin;
  END IF;
END $$;
