// =============================================================================
// ★★ 업적 판정 SQL (R054 · D-243) — 서버(실시간)와 소급 스크립트(scripts/achievements-backfill.mjs)가 같은 글을 쓴다
//
// ★ $1 = 계정 id 배열. 결과 행: account_id · key · earned_at · value · game_id · run_id — 조건을 만족한 **처음** 시각.
// ★ 정의 · 이름은 shared/src/achievements.ts. 여기 키가 바뀌면 거기도.
// ★★★ R139 3-A — 새 목록(docs/27 §11):
//   - 연속 정답 10 · 20: 한 판(game) 안 accepted 문제 번호가 끊기지 않은 구간(gaps and islands)
//   - 분야 100 · 500: accepted × questions.category_id × category_game_topics
//   - 정답 500 · 2000: accepted 수
//   - 1위 30 · 100번: game_players.final_rank = 1 · 점수 > 0 · 참가 3명 이상 · 미니게임만 판 제외(그 1위는 미니게임 1위로 센다)
//   - 미니게임 1위 50 · 200번: minigame_players.final_rank = 1 · 연습 아님 · 참가 2명 이상
//   - 번개 < 200ms · 굽기 ≤ 0.02초 · 원 ≥ 95%: minigame_results.value · 연습 아님 · 제출
//   - 완벽한 거짓말: liar_rounds 라이어 · outcome escaped(엉뚱한 사람 죽음) · notfound(못 찾음) 5번
//   - 그림왕 5번: draw_rounds.king(0047) · 그린 사람
//   - 기출 50: accepted · answer_events.video_id(0044) 있는 정답
//   - 테마 완성: account_emojis 가 그 테마의 활성 이모티콘을 모두
// ★ 이 파일은 DB 연결을 import 하지 않는다(소급 스크립트가 dist 를 그대로 import 한다).
// =============================================================================

export const ACHIEVEMENTS_SQL = `
WITH acc AS (SELECT unnest($1::bigint[]) AS account_id),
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
   WHERE gp.final_rank = 1 AND coalesce(gp.final_score, 0) > 0 AND g.mode <> 'minigame' AND g.end_reason IS DISTINCT FROM 'server_restart'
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
`;

/**
 * ★★★ R139 3-B — 지금 내 값(못 딴 업적 옆 "312 / 500") — 한 계정 · 한 행(jsonb)
 *   streak = 한 판 최고 연속 · topic = 분야별 정답 수 · total · gameWins · mgWins · reaction(최소 ms) · cake(최소 초) · circle(최대 %) ·
 *   liarWins · drawKing · video · theme(치이카와 가진 수) · themeTotal(치이카와 전체)
 */
export const PROGRESS_SQL = `
WITH ok AS (SELECT game_id, question_index, question_id, received_at, video_id FROM answer_events WHERE account_id = $1 AND accepted),
isl AS (
  SELECT game_id, question_index - row_number() OVER (PARTITION BY game_id ORDER BY question_index) AS grp
    FROM (SELECT DISTINCT game_id, question_index FROM ok) d
),
mg AS (
  SELECT r.minigame_key, res.value FROM minigame_results res JOIN minigame_runs r ON r.id = res.run_id
   WHERE res.account_id = $1 AND NOT r.practice AND res.value IS NOT NULL AND res.submitted
)
SELECT jsonb_build_object(
  'streak', coalesce((SELECT max(c) FROM (SELECT count(*) c FROM isl GROUP BY game_id, grp) s), 0),
  'topic', coalesce((SELECT jsonb_object_agg(game_topic, c) FROM (SELECT t.game_topic, count(*) c FROM ok o JOIN questions q ON q.id = o.question_id JOIN category_game_topics t ON t.category_id = q.category_id WHERE t.game_topic IS NOT NULL GROUP BY t.game_topic) x), '{}'::jsonb),
  'total', (SELECT count(*) FROM ok),
  'video', (SELECT count(*) FROM ok WHERE video_id IS NOT NULL),
  'gameWins', (SELECT count(*) FROM game_players gp JOIN games g ON g.id = gp.game_id WHERE gp.account_id = $1 AND gp.final_rank = 1 AND coalesce(gp.final_score, 0) > 0 AND g.mode <> 'minigame' AND g.end_reason IS DISTINCT FROM 'server_restart' AND (SELECT count(*) FROM game_players x WHERE x.game_id = g.id) >= 3),
  'mgWins', (SELECT count(*) FROM minigame_players p JOIN minigame_runs r ON r.id = p.run_id WHERE p.account_id = $1 AND p.final_rank = 1 AND NOT r.practice AND (SELECT count(*) FROM minigame_players x WHERE x.run_id = r.id) >= 2),
  'reaction', (SELECT min(value) FROM mg WHERE minigame_key = 'reaction'),
  'cake', (SELECT min(value) FROM mg WHERE minigame_key = 'cake'),
  'circle', (SELECT max(value) FROM mg WHERE minigame_key = 'circle'),
  'liarWins', (SELECT count(*) FROM liar_rounds WHERE liar_account_id = $1 AND outcome IN ('escaped', 'notfound')),
  'drawKing', (SELECT count(*) FROM draw_rounds WHERE drawer_account_id = $1 AND king),
  'theme', (SELECT count(*) FROM account_emojis ae JOIN emojis em ON em.id = ae.emoji_id JOIN emoji_themes th ON th.id = em.theme_id WHERE ae.account_id = $1 AND em.active AND th.key = 'chiikawa'),
  'themeTotal', (SELECT count(*) FROM emojis em JOIN emoji_themes th ON th.id = em.theme_id WHERE em.active AND th.key = 'chiikawa')
) AS p
`;

/** 판정 + 넣기 — 새로 얻은 것만 돌려준다(이미 있으면 그대로) */
export const AWARD_SQL = `
INSERT INTO achievements (account_id, key, earned_at, value, game_id, run_id, backfilled)
SELECT account_id, key, earned_at, value, game_id, run_id, $2::boolean FROM (${ACHIEVEMENTS_SQL}) a
-- ★★★ R162 — 손님은 업적을 쌓지 않는다(가입 뒤 판부터 — 가입하면 다음 판정 때 그때까지의 기록으로 따진다)
WHERE NOT EXISTS (SELECT 1 FROM accounts g WHERE g.id = a.account_id AND g.is_guest)
ON CONFLICT (account_id, key) DO NOTHING
RETURNING account_id::text, key
`;
