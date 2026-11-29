-- =============================================================================
-- 0044. ★★ 영상을 DB 로 · 유튜브 기출 · 혼자 하기 해설 때 일시정지 (R128 · 찬종 2026-11-29 밤) — 더하기만
--
-- ① videos — 영상 하나에 한 줄. id = 영상 고유 번호(장부 web-desk/vscript/회차.json 의 no · 한번 붙으면 안 바뀐다 · serial 이 아니다)
--    series = 갈래(글자 값 · 'daily' = 오늘의 상식 · 'collection' = 모음집 · 새 갈래도 마이그레이션 없이) · series_no = 갈래 안 회차
--    youtube_url · youtube_id 는 올리기 전에는 비어 있다 · state = 'draft'(자료) / 'done'(완성) / 'uploaded'(올림)
-- ② video_questions — 영상 안 문제 하나에 한 줄. 열쇠 = (video_id, position) — 한 문제가 여러 영상에(모음집) 들어갈 수 있다
--    question_id 는 카드가 없으면 비어 있을 수 있고, 문제가 지워져도 줄은 남는다(ON DELETE SET NULL) · answer_text = 그때 영상의 표기
--    시각 넷(초 · 소수 한 자리): t_question(꼭) · t_hint · t_answer · t_explain(자리만 — 지금은 비어 있다)
--    "오늘의 상식에서는 다시 안 나온다"는 DB 가 막지 않는다(설계의 장부 검사 · scripts/video-sync.mjs 가 경고)
-- ③ answer_events.video_id · solo_answers.video_id — 맞힌 그때 기출이었던 영상(대표 하나 · 아니면 NULL)
--    포인트 덤(+1P)과 같이 하기 판 점수 2배는 이 값으로 정해진다 → 뒤에 영상이 올라가거나 내려가도 지난 기록이 안 바뀐다.
--    외래 키를 걸지 않는다(영상 줄을 지워도 지난 덤이 사라지지 않게).
-- ④ solo_runs.paused_at · pause_state — 해설 때 멈춘 혼자 하기 판(서버를 다시 켜도 이어 하게 · 멈춘 판만 저장)
--    부팅 정리(closeOpenSoloRuns)는 paused_at 이 있는 열린 판을 닫지 않는다.
--
-- ★ 게임은 DB 만 읽는다 · 정본은 장부(회차.json) + 영상 설명글 — 사람이 표를 손으로 고치지 않는다(video-sync --apply 가 다시 맞춘다).
--
-- ★ 되돌리기(데이터를 버려도 될 때만 · 기출 덤 기록도 사라진다):
--   ALTER TABLE solo_runs DROP COLUMN IF EXISTS pause_state; ALTER TABLE solo_runs DROP COLUMN IF EXISTS paused_at;
--   ALTER TABLE solo_answers DROP COLUMN IF EXISTS video_id; ALTER TABLE answer_events DROP COLUMN IF EXISTS video_id;
--   DROP TABLE IF EXISTS video_questions; DROP TABLE IF EXISTS videos;
--   DELETE FROM schema_migrations WHERE name = '0044_videos.sql';
-- =============================================================================

CREATE TABLE IF NOT EXISTS videos (
  id           integer     PRIMARY KEY CHECK (id > 0),
  series       text        NOT NULL DEFAULT 'daily' CHECK (series ~ '^[a-z][a-z0-9_]{0,31}$'),
  series_no    integer     CHECK (series_no IS NULL OR series_no > 0),
  video_date   date,
  title        text        NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
  file_name    text,
  youtube_url  text,
  youtube_id   text        CHECK (youtube_id IS NULL OR youtube_id ~ '^[A-Za-z0-9_-]{6,20}$'),
  publish_at   timestamptz,
  uploaded_at  timestamptz,
  length_sec   integer     CHECK (length_sec IS NULL OR length_sec > 0),
  state        text        NOT NULL DEFAULT 'draft' CHECK (state IN ('draft', 'done', 'uploaded')),
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS videos_series_no_uq ON videos (series, series_no) WHERE series_no IS NOT NULL;

CREATE TABLE IF NOT EXISTS video_questions (
  video_id     integer     NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
  position     smallint    NOT NULL CHECK (position > 0),
  question_id  bigint      REFERENCES questions(id) ON DELETE SET NULL,
  answer_text  text        NOT NULL,
  t_question   numeric(7,1) NOT NULL CHECK (t_question >= 0),
  t_hint       numeric(7,1) CHECK (t_hint IS NULL OR t_hint >= 0),
  t_answer     numeric(7,1) CHECK (t_answer IS NULL OR t_answer >= 0),
  t_explain    numeric(7,1) CHECK (t_explain IS NULL OR t_explain >= 0),
  shown_grade  smallint    CHECK (shown_grade IS NULL OR shown_grade BETWEEN 1 AND 5),
  topic        text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (video_id, position)
);
CREATE INDEX IF NOT EXISTS video_questions_question_idx ON video_questions (question_id) WHERE question_id IS NOT NULL;

ALTER TABLE answer_events ADD COLUMN IF NOT EXISTS video_id integer;
ALTER TABLE solo_answers ADD COLUMN IF NOT EXISTS video_id integer;
CREATE INDEX IF NOT EXISTS answer_events_video_idx ON answer_events (account_id) WHERE accepted AND video_id IS NOT NULL;

ALTER TABLE solo_runs ADD COLUMN IF NOT EXISTS paused_at timestamptz;
ALTER TABLE solo_runs ADD COLUMN IF NOT EXISTS pause_state jsonb;
CREATE INDEX IF NOT EXISTS solo_runs_paused_idx ON solo_runs (account_id) WHERE ended_at IS NULL AND paused_at IS NOT NULL;
