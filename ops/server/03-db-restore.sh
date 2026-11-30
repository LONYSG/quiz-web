#!/usr/bin/env bash
# 서버 노트북 3단계 — DB 만들고 백업 복원. 쓰는 법: scp <백업>.dump quizdojang:/tmp/quizweb-move.dump → ssh quizdojang 'sudo bash -s' < ops/server/03-db-restore.sh
#   ★ 이미 quizweb 이 있으면 멈춘다(덮어쓰지 않는다). 다시 하려면 FORCE=1 (그 DB 를 지우고 복원).
set -euo pipefail
log() { echo "[db $(date +%H:%M:%S)] $*"; }
DUMP=${DUMP:-/tmp/quizweb-move.dump}
P="sudo -u postgres psql -p 5434 -v ON_ERROR_STOP=1 -At"
[ -f "$DUMP" ] || { echo "백업 파일 없음: $DUMP"; exit 1; }
id quiz >/dev/null 2>&1 || useradd --system --home-dir /srv/quizdojang --shell /usr/sbin/nologin quiz
$P -c "select 1 from pg_roles where rolname='quiz'" | grep -q 1 || $P -c "create role quiz login"
if $P -c "select 1 from pg_database where datname='quizweb'" | grep -q 1; then
  [ "${FORCE:-0}" = 1 ] || { echo "quizweb 이 이미 있다 — 멈춤(FORCE=1 로 다시)"; exit 1; }
  $P -c "drop database quizweb"
fi
# 정렬 = C · 글자 종류 = C.UTF-8 — 작업 PC 의 Docker(alpine · musl)가 ko_KR.utf8 이라 적혀 있어도 실제로는 바이트 순서로 정렬한다. 같은 동작으로 맞춘다.
$P -c "create database quizweb owner quiz template template0 encoding 'UTF8' lc_collate 'C' lc_ctype 'C.UTF-8'"
log "복원 시작 ($(du -h "$DUMP" | cut -f1))"
chmod 644 "$DUMP"
sudo -u postgres pg_restore -p 5434 -d quizweb --no-owner --role=quiz -j 2 "$DUMP" 2>&1 | tail -5 || true
$P -d quizweb -c "analyze"
log "복원 끝 — 크기 $($P -c "select pg_size_pretty(pg_database_size('quizweb'))")"
$P -d quizweb -F ' ' -c "select 'questions',count(*) from questions union all select 'active',count(*) from questions where is_active union all select 'accounts',count(*) from accounts union all select 'answer_events',count(*) from answer_events union all select 'solo_runs',count(*) from solo_runs union all select 'videos',count(*) from videos union all select 'video_questions',count(*) from video_questions union all select 'point_grants',count(*) from point_grants"
echo "tables $($P -d quizweb -c "select count(*) from information_schema.tables where table_schema='public'")"
echo "owner-not-quiz $($P -d quizweb -c "select count(*) from pg_tables where schemaname='public' and tableowner<>'quiz'")"
