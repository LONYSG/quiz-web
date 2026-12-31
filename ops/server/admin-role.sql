-- =============================================================================
-- ★★★ R147 2부 — 관리 프로그램 DB 역할 quiz_admin (docs/32 6절) — 11-admin.sh 와 시험(scripts/admin-check.mjs)이 같이 쓴다 · 다시 돌려도 같은 결과
--   psql -v pw='…' -v db=quizweb -v owner=quiz -f admin-role.sql
--   읽기 = 전부 · 쓰기 = 이 판이 쓰는 표 · 열만 · admin_audit 은 INSERT · SELECT 만(지우거나 고치지 못함)
-- =============================================================================
SELECT format('CREATE ROLE quiz_admin LOGIN PASSWORD %L', :'pw') WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'quiz_admin') \gexec
ALTER ROLE quiz_admin LOGIN PASSWORD :'pw' CONNECTION LIMIT 5;
GRANT CONNECT ON DATABASE :"db" TO quiz_admin;
GRANT USAGE ON SCHEMA public TO quiz_admin;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM quiz_admin;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM quiz_admin;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO quiz_admin;
ALTER DEFAULT PRIVILEGES FOR ROLE :"owner" IN SCHEMA public GRANT SELECT ON TABLES TO quiz_admin;
-- 바꾸는 일(관리 화면의 단추만)
GRANT INSERT ON point_grants TO quiz_admin;
GRANT USAGE ON SEQUENCE point_grants_id_seq TO quiz_admin;
GRANT UPDATE (password_hash, must_change_password, updated_at, is_friend, stat_exclude, stat_exclude_note, stat_exclude_at, suspended_until, suspended_forever, suspended_note, suspended_at) ON accounts TO quiz_admin;
GRANT DELETE ON sessions TO quiz_admin;
GRANT UPDATE (handled_at, note, adopted_at, adopted_grant_id) ON app_reports TO quiz_admin;
-- R177(0054) — 제보 채택 되돌리기: point_grants DELETE 대신 채택 지급 줄만 지우는 함수
GRANT EXECUTE ON FUNCTION report_adopt_revoke(bigint[]) TO quiz_admin;
GRANT SELECT, INSERT, UPDATE ON admin_auth TO quiz_admin;
GRANT SELECT, INSERT, UPDATE, DELETE ON admin_sessions TO quiz_admin;
GRANT USAGE ON SEQUENCE admin_sessions_id_seq TO quiz_admin;
GRANT SELECT, INSERT ON admin_audit TO quiz_admin;
GRANT USAGE ON SEQUENCE admin_audit_id_seq TO quiz_admin;
GRANT SELECT, INSERT, UPDATE ON site_notice TO quiz_admin;
GRANT USAGE ON SEQUENCE site_notice_id_seq TO quiz_admin;
-- R148(0050) — 관리 페이지 자체 알림 · 푸시 구독 · 알림 설정
GRANT SELECT, INSERT, UPDATE ON admin_alerts TO quiz_admin;
GRANT USAGE ON SEQUENCE admin_alerts_id_seq TO quiz_admin;
GRANT SELECT, INSERT, UPDATE, DELETE ON admin_push_subs TO quiz_admin;
GRANT USAGE ON SEQUENCE admin_push_subs_id_seq TO quiz_admin;
GRANT SELECT, INSERT, UPDATE ON admin_settings TO quiz_admin;
-- R178(0055) — 도담 설정 · 채팅 원문은 읽지 못한다(위의 "전부 읽기"에서 뺀다)
GRANT SELECT, INSERT, UPDATE ON game_settings TO quiz_admin;
-- R180(0057) 도담 장부 · 게임 정산(주문 글은 뺀다)
GRANT SELECT ON bot_usage TO quiz_admin;
REVOKE ALL ON bot_games FROM quiz_admin;
GRANT SELECT (game_id, at, account_id, questions, price, price_unit, order_price, ordered, paid, played, charged, settled_at, mode, voice) ON bot_games TO quiz_admin;
-- ★ R183 — 라이어 도담의 문제 줄(기억 글은 뺀다)
REVOKE ALL ON bot_liar_rounds FROM quiz_admin;
GRANT SELECT (game_id, attempt, round, at, mode, liar, played, why, answers) ON bot_liar_rounds TO quiz_admin;
REVOKE ALL ON chat_logs FROM quiz_admin;
