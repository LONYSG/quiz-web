-- =============================================================================
-- 0053. ★★★ R172 — ① 힌트 판을 문제마다 남기기(약한 힌트 잡기) ② 제보에 낸 답(찬종 12-23) — 더하기만
--
-- ① solo_answers · play_events 에 그 문제가 나간 때의 힌트 판(hint_version = questions.general_hint_version)과
--    힌트 글 지문(hint_hash = md5(힌트 글) 앞 12자리). 힌트를 고치면 지문이 달라져 새로 센다(판 이름을 안 바꾸고 글만 고친 것도).
--    힌트가 없는 문제면 둘 다 빈 칸. 무엇을 어떤 순서로 썼나는 전부터 solo_answers.items 에 쓴 차례대로 있다.
--    채우기 = 지난 줄 가운데 그때 문항 글 지문(text_hash)이 지금 글과 같은 것만(힌트도 같다). 다른 것은 빈 칸(= 어느 판인지 모름)
-- ② app_reports.submitted_answers = 제보한 사람이 고른 "내가 낸 답" [{ "t": 글, "sent": 서버가 본 것이면 true · 직접 적은 것이면 false }]
--    제보한 사람 자신의 답만 · 고르지 않은 것 · 다른 사람의 글은 담지 않는다
--
-- ★ 되돌리기: ALTER TABLE solo_answers DROP COLUMN hint_version, DROP COLUMN hint_hash; ALTER TABLE play_events DROP COLUMN hint_version, DROP COLUMN hint_hash;
--            ALTER TABLE app_reports DROP COLUMN submitted_answers; DELETE FROM schema_migrations WHERE name = '0053_hint_track.sql';
-- =============================================================================

ALTER TABLE solo_answers ADD COLUMN IF NOT EXISTS hint_version text;
ALTER TABLE solo_answers ADD COLUMN IF NOT EXISTS hint_hash text;
ALTER TABLE play_events ADD COLUMN IF NOT EXISTS hint_version text;
ALTER TABLE play_events ADD COLUMN IF NOT EXISTS hint_hash text;

ALTER TABLE app_reports ADD COLUMN IF NOT EXISTS submitted_answers jsonb
  CHECK (submitted_answers IS NULL OR jsonb_typeof(submitted_answers) = 'array');

UPDATE solo_answers x SET hint_version = q.general_hint_version, hint_hash = left(md5(btrim(q.general_hint)), 12)
  FROM questions q
 WHERE q.id = x.question_id AND btrim(coalesce(q.general_hint, '')) <> ''
   AND x.text_hash = left(md5(q.question_text || '|' || q.display_answer || '|' || btrim(q.general_hint) || '|' || coalesce(q.explanation, '')), 12);

UPDATE play_events x SET hint_version = q.general_hint_version, hint_hash = left(md5(btrim(q.general_hint)), 12)
  FROM questions q
 WHERE q.id = x.question_id AND btrim(coalesce(q.general_hint, '')) <> ''
   AND x.text_hash = left(md5(q.question_text || '|' || q.display_answer || '|' || btrim(q.general_hint) || '|' || coalesce(q.explanation, '')), 12);
