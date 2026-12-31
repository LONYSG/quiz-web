-- =============================================================================
-- 0056. ★★★ R179 — 도담(봇)이 있는 캐치마인드 판의 그림 하나하나 — 더하기만
--
-- bot_draw_rounds  차례마다 한 줄(도담이 없는 판은 줄이 없다)
--   turn       몇 번째 차례(접은 차례도 센다) · round 그때의 문제 번호(접은 차례는 다음 차례와 같은 번호 — draw_rounds 와는 played 인 줄만 잇는다)
--   drew       도담이 그렸나(아니면 사람이 그리고 도담이 맞힘)
--   played     실제로 진행됐나(끝까지 간 그림) — 거짓 = 접음 · 판이 중간에 끝남(why) → 포인트 셈(R180)
--   answers    그 차례에 머리가 제대로 답한 횟수
--   noticed_ms 도담이 알아챈 때 · solved_ms 도담이 맞혀 끝낸 때(맞힐 사람이 없을 때만)
--   ops        마지막 그림({grid, ops} = shared drawThumb 꼴) — 90일 뒤 서버가 비운다(줄은 남는다 · chatlog/daily.ts)
--   game_id 는 외래키를 걸지 않는다(chat_logs 와 같은 까닭)
--
-- ★ 되돌리기: DROP TABLE bot_draw_rounds; DELETE FROM schema_migrations WHERE name = '0056_bot_draw.sql';
-- =============================================================================
CREATE TABLE IF NOT EXISTS bot_draw_rounds (
  game_id    bigint      NOT NULL,
  turn       int         NOT NULL,
  round      int         NOT NULL,
  at         timestamptz NOT NULL DEFAULT now(),
  drew       boolean     NOT NULL,
  played     boolean     NOT NULL,
  why        text,
  keyword    text        NOT NULL,
  noticed_ms int,
  solved_ms  int,
  answers    int         NOT NULL DEFAULT 0,
  ops        jsonb,
  PRIMARY KEY (game_id, turn)
);
CREATE INDEX IF NOT EXISTS bot_draw_rounds_ops_idx ON bot_draw_rounds (at) WHERE ops IS NOT NULL;
