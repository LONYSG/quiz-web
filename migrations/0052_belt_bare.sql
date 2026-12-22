-- =============================================================================
-- 0052. ★★★ R169 — 아이템 없이 딴 띠(맨손 띠 · 찬종 12-22) — 더하기만
--
-- accounts.belt_bare_step = 아이템을 하나도 쓰지 않은 혼자 하기 판으로 넘긴 가장 높은 띠 칸(0~24 · null = 그런 판이 없음)
--   지금 띠 칸(belt_step) <= 이 값이면 그 띠는 "맨손" 띠 → 화면이 띠에 금실 표시를 붙인다
--   아이템을 썼다 = 힌트 · 초성 · 넘기기를 한 번이라도 씀(solo_runs.items.used 합 > 0 · 산 것만으로는 아님) 또는 "왕도는 있다"로 건너뛰고 시작함
--     (왕도를 맨손으로 치면 블루 이상은 5P 를 내고 한 문제도 안 풀어도 자기 띠 색 첫 칸이 맨손이 된다)
--   아이템이 생기기 전 판(items 가 빈 칸)은 모두 맨손
-- 채우기 = 지난 판의 맞힌 수를 칸 기준(shared BELT_STARTS)에 대 본 것 — 서버가 판 끝에 쓰는 식과 같다. 손님 줄도 채운다(가입하면 그대로 이어짐)
--
-- ★ 되돌리기: ALTER TABLE accounts DROP COLUMN belt_bare_step; DELETE FROM schema_migrations WHERE name = '0052_belt_bare.sql';
-- =============================================================================

ALTER TABLE accounts
  ADD COLUMN IF NOT EXISTS belt_bare_step smallint CHECK (belt_bare_step IS NULL OR belt_bare_step BETWEEN 0 AND 24);

WITH bare AS (
  SELECT r.account_id, max(r.correct) AS best
    FROM solo_runs r
   WHERE r.ended_at IS NOT NULL
     AND coalesce((SELECT sum(u.value::int) FROM jsonb_each_text(coalesce(r.items -> 'used', '{}'::jsonb)) u), 0) = 0
     AND NOT EXISTS (SELECT 1 FROM solo_answers a WHERE a.run_id = r.id AND cardinality(a.items) > 0)
     AND coalesce(r.items -> 'royal', 'null'::jsonb) = 'null'::jsonb
   GROUP BY r.account_id
), steps AS (
  SELECT b.account_id,
         (SELECT max(s.i - 1) FROM unnest(ARRAY[0, 3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 32, 34, 36, 38, 40, 42, 44, 46, 48, 50, 55, 60, 70, 80]) WITH ORDINALITY AS s(need, i) WHERE s.need <= b.best) AS step
    FROM bare b
)
UPDATE accounts a SET belt_bare_step = s.step FROM steps s WHERE a.id = s.account_id AND a.guest_swept_at IS NULL;
