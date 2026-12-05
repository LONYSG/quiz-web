-- =============================================================================
-- 0048. ★★★ R139 3-A — 업적 개편(docs/27 §11 · 찬종 12-04 · 12-05): '처음' 업적 · 낮은 단계를 지우고 절대 수치 기준으로
--
-- ① 굽기 장인 0.05초(cake-50ms)를 딴 사람 가운데 값이 0.02초 이내면 새 업적(cake-20ms)으로 옮긴다(얻은 때 · 값 그대로)
-- ② 지운 업적 행을 지운다(거둔 것에 알림 없음): 21개 키
-- ③ 새 목록을 지나간 기록으로 한 번 다시 계산해 이미 넘은 사람에게 준다(backfilled = true · 알림 없음)
--    판정 글 = server/src/db/achievementsSql.ts ACHIEVEMENTS_SQL 의 R139 사본(계정 = 모든 계정) — 서버가 뜨기 전에 넣어
--    다음 판에서 지나간 기록 업적이 알림으로 한꺼번에 쏟아지지 않게.
-- ★ 되돌리기: 지운 행은 되돌릴 수 없다(npm run db:backup 을 먼저) — 새 키 행: DELETE FROM achievements WHERE backfilled AND key IN (새 키 …)
-- =============================================================================

INSERT INTO achievements (account_id, key, earned_at, value, game_id, run_id, backfilled)
SELECT account_id, 'cake-20ms', earned_at, value, game_id, run_id, backfilled FROM achievements
 WHERE key = 'cake-50ms' AND value IS NOT NULL AND value <= 0.02
ON CONFLICT (account_id, key) DO NOTHING;

DELETE FROM achievements WHERE key IN ('first-correct', 'streak-3', 'streak-5', 'topic-korea-10', 'topic-korea-50', 'topic-history-10', 'topic-history-50', 'topic-science-10', 'topic-science-50', 'topic-arts-10', 'topic-arts-50', 'topic-sports-10', 'topic-sports-50', 'topic-life-10', 'topic-life-50', 'topic-media-10', 'topic-media-50', 'mg-win-1', 'mg-win-10', 'typing-10s', 'cake-50ms');

INSERT INTO achievements (account_id, key, earned_at, value, game_id, run_id, backfilled)
SELECT account_id, key, earned_at, value, game_id, run_id, true FROM (
WITH acc AS (SELECT id AS account_id FROM accounts),
ok AS (
  SELECT e.account_id, e.game_id, e.question_index, e.question_id, e.received_at, e.video_id
    FROM answer_events e JOIN acc USING (account_id) WHERE e.accepted
),
isl AS (
  SELECT account_id, game_id, received_at, question_index - row_number() OVER (PARTITION BY account_id, game_id ORDER BY question_index) AS grp
    FROM (SELECT DISTINCT ON (account_id, game_id, question_index) * FROM ok ORDER BY account_id, game_id, question_index, received_at) d
),
isl2 AS (
  SELECT account_id, game_id, received_at, row_number() OVER (PARTITION BY account_id, game_id, grp ORDER BY received_at) AS n FROM isl
),
streak AS (
  SELECT DISTINCT ON (account_id, key) account_id, key, received_at AS earned_at, n::float8 AS value, game_id, NULL::bigint AS run_id
    FROM (SELECT i.*, 'streak-' || t.n AS key FROM isl2 i JOIN (VALUES (10), (20)) t(n) ON i.n = t.n) x
   ORDER BY account_id, key, received_at
),
topic AS (
  SELECT o.account_id, o.game_id, o.received_at, t.game_topic,
         row_number() OVER (PARTITION BY o.account_id, t.game_topic ORDER BY o.received_at) AS n
    FROM ok o JOIN questions q ON q.id = o.question_id JOIN category_game_topics t ON t.category_id = q.category_id
   WHERE t.game_topic IS NOT NULL
),
topic_ach AS (
  SELECT account_id, 'topic-' || game_topic || '-' || n AS key, received_at AS earned_at, n::float8 AS value, game_id, NULL::bigint AS run_id
    FROM topic WHERE n IN (100, 500)
),
total AS (
  SELECT account_id, game_id, received_at, row_number() OVER (PARTITION BY account_id ORDER BY received_at) AS n FROM ok
),
total_ach AS (
  SELECT account_id, 'total-' || n AS key, received_at AS earned_at, n::float8 AS value, game_id, NULL::bigint AS run_id FROM total WHERE n IN (500, 2000)
),
video AS (
  SELECT account_id, game_id, received_at, row_number() OVER (PARTITION BY account_id ORDER BY received_at) AS n FROM ok WHERE video_id IS NOT NULL
),
video_ach AS (
  SELECT account_id, 'video-50' AS key, received_at AS earned_at, n::float8 AS value, game_id, NULL::bigint AS run_id FROM video WHERE n = 50
),
gwins AS (
  SELECT gp.account_id, g.id AS game_id, coalesce(g.ended_at, g.started_at) AS at,
         row_number() OVER (PARTITION BY gp.account_id ORDER BY coalesce(g.ended_at, g.started_at), g.id) AS n
    FROM game_players gp JOIN acc USING (account_id) JOIN games g ON g.id = gp.game_id
   WHERE gp.final_rank = 1 AND coalesce(gp.final_score, 0) > 0 AND g.mode <> 'minigame'
     AND (SELECT count(*) FROM game_players x WHERE x.game_id = g.id) >= 3
),
gwin_ach AS (
  SELECT account_id, 'game-win-' || n AS key, at AS earned_at, n::float8 AS value, game_id, NULL::bigint AS run_id FROM gwins WHERE n IN (30, 100)
),
wins AS (
  SELECT p.account_id, r.id AS run_id, r.game_id, coalesce(r.ended_at, r.started_at) AS at,
         row_number() OVER (PARTITION BY p.account_id ORDER BY coalesce(r.ended_at, r.started_at), r.id) AS n
    FROM minigame_players p JOIN acc USING (account_id) JOIN minigame_runs r ON r.id = p.run_id
   WHERE p.final_rank = 1 AND NOT r.practice AND (SELECT count(*) FROM minigame_players x WHERE x.run_id = r.id) >= 2
),
win_ach AS (
  SELECT account_id, 'mg-win-' || n AS key, at AS earned_at, n::float8 AS value, game_id, run_id FROM wins WHERE n IN (50, 200)
),
mg AS (
  SELECT res.account_id, r.minigame_key, res.value, r.id AS run_id, r.game_id, coalesce(r.ended_at, r.started_at) AS at
    FROM minigame_results res JOIN acc USING (account_id) JOIN minigame_runs r ON r.id = res.run_id
   WHERE NOT r.practice AND res.value IS NOT NULL AND res.submitted
),
mg_ach AS (
  SELECT DISTINCT ON (account_id, key) account_id, key, at AS earned_at, value, game_id, run_id FROM (
    SELECT *, 'cake-20ms' AS key FROM mg WHERE minigame_key = 'cake' AND value <= 0.02
    UNION ALL SELECT *, 'circle-95' FROM mg WHERE minigame_key = 'circle' AND value >= 95
    UNION ALL SELECT *, 'reaction-200' FROM mg WHERE minigame_key = 'reaction' AND value < 200
  ) x ORDER BY account_id, key, at
),
liar AS (
  SELECT l.liar_account_id AS account_id, l.game_id, l.created_at,
         row_number() OVER (PARTITION BY l.liar_account_id ORDER BY l.created_at, l.id) AS n
    FROM liar_rounds l JOIN acc ON acc.account_id = l.liar_account_id
   WHERE l.outcome IN ('escaped', 'notfound')
),
liar_ach AS (
  SELECT account_id, 'liar-win-5' AS key, created_at AS earned_at, n::float8 AS value, game_id, NULL::bigint AS run_id FROM liar WHERE n = 5
),
king AS (
  SELECT d.drawer_account_id AS account_id, d.game_id, d.created_at,
         row_number() OVER (PARTITION BY d.drawer_account_id ORDER BY d.created_at, d.id) AS n
    FROM draw_rounds d JOIN acc ON acc.account_id = d.drawer_account_id
   WHERE d.king
),
king_ach AS (
  SELECT account_id, 'draw-king-5' AS key, created_at AS earned_at, n::float8 AS value, game_id, NULL::bigint AS run_id FROM king WHERE n = 5
),
theme AS (
  SELECT ae.account_id, 'theme-' || th.key AS key, max(ae.obtained_at) AS earned_at, count(*)::float8 AS value, NULL::bigint AS game_id, NULL::bigint AS run_id
    FROM account_emojis ae JOIN acc USING (account_id) JOIN emojis em ON em.id = ae.emoji_id JOIN emoji_themes th ON th.id = em.theme_id
   WHERE em.active
   GROUP BY ae.account_id, th.key, th.id
  HAVING count(*) >= (SELECT count(*) FROM emojis e2 WHERE e2.theme_id = th.id AND e2.active)
)
SELECT * FROM streak UNION ALL SELECT * FROM topic_ach UNION ALL SELECT * FROM total_ach UNION ALL SELECT * FROM gwin_ach
UNION ALL SELECT * FROM win_ach UNION ALL SELECT * FROM mg_ach UNION ALL SELECT * FROM liar_ach UNION ALL SELECT * FROM king_ach
UNION ALL SELECT * FROM video_ach UNION ALL SELECT * FROM theme
) a
ON CONFLICT (account_id, key) DO NOTHING;
