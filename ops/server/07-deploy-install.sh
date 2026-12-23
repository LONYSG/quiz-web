#!/usr/bin/env bash
# 서버 노트북 — 올리기 · 예약 명령 설치. 쓰는 법(고칠 때마다 한 번 · 게임 서버는 안 건드림):
#   scp ops/server/04-release.sh ops/server/deploy-plan.mjs quizdojang:/tmp/ && ssh quizdojang 'sudo bash -s' < ops/server/07-deploy-install.sh
#   그 뒤 실 반영: ssh quizdojang 'sudo quizdojang-deploy <커밋·태그> [--force]'   · 되돌리기: ssh quizdojang 'sudo quizdojang-rollback'
#   방이 있으면(★★★ R175): sudo quizdojang-plan set <커밋> · sudo quizdojang-plan show · sudo quizdojang-plan cancel
set -euo pipefail
install -m 755 /tmp/04-release.sh /usr/local/lib/quizdojang-release.sh
install -m 755 /tmp/deploy-plan.mjs /usr/local/lib/quizdojang-plan.mjs
cat > /usr/local/bin/quizdojang-deploy <<'C'
#!/usr/bin/env bash
# 새 코드 올리기: 조립(서버는 켜진 채) → 마이그레이션 있으면 백업 뒤 적용 → 바꿔 끼우고 다시 켬 → 확인 → 실패면 되돌림
#   ★★★ R175 — 예약(quizdojang-plan)이 부르는 두 꼴: --prepare <커밋>(조립 · 마이그레이션 확인까지 · 서버 그대로) · --planned <커밋> <조립한 폴더>(바꿔 끼우기부터 · 예고했으므로 방이 있어도)
set -euo pipefail
MODE=now
case "${1:-}" in --prepare) MODE=prepare; shift;; --planned) MODE=planned; shift;; esac
REF=${1:?쓰는 법: quizdojang-deploy <커밋·태그> [--force]}; FORCE=${2:-}
BASE=/srv/quizdojang; LOG=$BASE/deploy.log; PLAN=/var/lib/quizdojang-plan/plan.json
# 마지막 줄은 늘 RESULT — 예약이 읽는다(same = 서버 그대로 · ok · rolled = 앞 코드로 되돌림 · down = 안 뜸)
RS=same; CUT=; NEW=; MIG=0
trap 'echo "RESULT state=$RS cut=$CUT mig=$MIG dir=$NEW"' EXIT
exec 9>/run/lock/quizdojang-deploy.lock; flock -n 9 || { echo "멈춤 — 다른 올리기가 도는 중"; exit 3; }
# 다시 켠 뒤 답할 때까지(최대 40초) · 끊긴 시간(초)을 CUT 에
restart_wait() {
  local t0; t0=$(date +%s%N); systemctl restart quizdojang
  for _ in $(seq 1 80); do
    if curl -fsS -m 2 http://127.0.0.1:3000/healthz >/dev/null 2>&1; then CUT=$(( ${CUT:-0} + ($(date +%s%N) - t0 + 999999999) / 1000000000 )); return 0; fi
    sleep 0.5
  done
  CUT=$(( ${CUT:-0} + ($(date +%s%N) - t0) / 1000000000 )); return 1
}
say() { echo "[deploy $(date +%H:%M:%S)] $*"; }
# ★★★ R168 — 두 번 본다: 시작할 때 · 조립(2~5분)이 끝나 서버를 끄기 바로 전(#114 는 10:42 에 시작한 배포가 10:46 에 껐다 — 그 사이 시작한 판은 아무도 안 봤다)
#   방 · 도는 혼자 하기 수는 서버가 직접 센다(healthz rooms · solo — 멈춘 판은 안 셈). 서버가 안 뜬 상태면 0(고치러 올리는 배포는 막지 않는다)
#   solo 칸이 없는 옛 서버면 DB 로 센다 · DB 를 못 읽으면 "?" = 멈춤(옛 코드는 0 으로 쳐서 그냥 지나갔다)
busy() {
  local h; h=$(curl -fsS -m 5 http://127.0.0.1:3000/healthz 2>/dev/null || true)
  ROOMS=$(grep -o '"rooms":[0-9]*' <<<"$h" | cut -d: -f2 || true); ROOMS=${ROOMS:-0}
  RUNS=$(grep -o '"solo":[0-9]*' <<<"$h" | cut -d: -f2 || true)
  if [ -z "$RUNS" ]; then if [ -z "$h" ]; then RUNS=0; else RUNS=$(solo_db); fi; fi
  [ "$ROOMS" != 0 ] || [ "$RUNS" != 0 ]
}
# ★ 12-22 사고: 옛 조건은 "시작한 지 30분 안"만 세어, 36분째 190문제를 풀던 판(#114)을 못 보고 배포가 서버를 다시 켰다 → 이제 "마지막 문제가 15분 안"인 판은 시작 시각과 상관없이 센다
solo_db() { sudo -u postgres psql -p 5434 -d quizweb -Atc "select count(*) from solo_runs r where r.ended_at is null and r.paused_at is null and (r.started_at > now() - interval '15 minutes' or exists (select 1 from solo_answers a where a.run_id = r.id and greatest(a.created_at, a.shown_at) > now() - interval '15 minutes'))" 2>/dev/null || echo '?'; }
if [ $MODE = now ] && [ "$FORCE" != --force ] && [ -e $PLAN ]; then
  say "멈춤 — 걸린 예약이 있다(공지한 시각을 지킨다): sudo quizdojang-plan show · 취소하고 올리려면 sudo quizdojang-plan cancel"; exit 2
fi
if [ $MODE = now ] && busy; then
  say "지금 열린 방 ${ROOMS} · 진행 중인 혼자 하기 ${RUNS}"
  [ "$FORCE" = --force ] || { say "멈춤 — 새벽에 저절로 올리려면: sudo quizdojang-plan set $REF"; exit 2; }
fi
# ★★★ R169 — 게임 서버 안쪽 길(/internal/admin/restarting · 루프백 + 비밀값)로 방 사람들에게 알림. 비밀값은 명령줄에 안 보이게 표준 입력으로 준다
warn_rooms() {
  local s r
  curl -fsS -m 5 http://127.0.0.1:3000/healthz 2>/dev/null | grep -q '"rooms":[1-9]' || return 0
  s=$(grep '^ADMIN_INTERNAL_SECRET=' $BASE/shared/.env | cut -d= -f2- || true); [ -n "$s" ] || return 0
  if r=$(printf 'header = "x-admin-internal: %s"\n' "$s" | curl -fsS -m 5 -K - -X POST http://127.0.0.1:3000/internal/admin/restarting 2>/dev/null); then say "방 사람들에게 알림: $r"; sleep 8; fi
}
PREV=$(readlink $BASE/current || true)
if [ $MODE = planned ]; then
  NEW=${2:?조립한 폴더}; [ -f "$NEW/server/dist/index.js" ] && [ "$(cat "$NEW/.release")" = "$REF" ] || { say "★ 미리 조립한 폴더가 없거나 다른 커밋이다 — 멈춤"; exit 1; }
else
  REF="$REF" bash /usr/local/lib/quizdojang-release.sh
  NEW=$(cat $BASE/.last-built)
fi
# ★★★ R168 — 끄기 바로 전에 한 번 더: 조립하는 사이 누가 시작했으면 아무것도 바꾸지 않고 멈춘다
#   기다리며 다시 보는 고리는 두지 않는다(docs/27 — 틈을 찾아 들어가는 고리가 12-22 사고를 냈다). 다 끝난 것을 사람이 보고 다시 부른다
if [ $MODE = now ] && [ "$FORCE" != --force ] && busy; then
  say "멈춤 — 조립하는 사이 시작했다(방 ${ROOMS} · 혼자 하기 ${RUNS}). 서버는 앞 코드 그대로 · 마이그레이션도 안 함. 새벽에 저절로 올리려면: sudo quizdojang-plan set $REF"; exit 2
fi
Q="sudo -u quiz env HOME=$BASE"
# ★ R131 D-1 — migrate.mjs 는 .env 를 읽지 않는다 → --env-file 로 넘긴다(전에는 기본 주소로 붙어, 비밀번호가 다르면 "확인 실패"를 "마이그레이션 없음"으로 봤다)
DRY=$( cd $NEW && $Q node --env-file=.env scripts/migrate.mjs --dry 2>&1 ) || { say "★ 마이그레이션 확인 실패(DB 접속?) — 멈춤: $(echo "$DRY" | tail -1)"; exit 1; }
echo "$DRY" | grep -q "적용할 마이그레이션이 없습니다\|적용 대상" || { say "★ 마이그레이션 확인 결과를 못 읽음 — 멈춤: $(echo "$DRY" | tail -1)"; exit 1; }
if [ $MODE = prepare ]; then say "준비 끝(서버 그대로) — $(basename "$NEW") · 마이그레이션 $(echo "$DRY" | grep -o '적용 대상 [0-9]*개' || echo 없음)"; exit 0; fi
if echo "$DRY" | grep -q "적용 대상"; then
  say "마이그레이션 있음($(echo "$DRY" | grep -o '적용 대상 [0-9]*개')) → 먼저 백업"; /usr/local/bin/quizdojang-backup premigrate >/dev/null
  ( cd $NEW && $Q node --env-file=.env scripts/migrate.mjs ) || { say "★ 마이그레이션 실패 — 서버는 앞 코드 그대로. 멈춤"; exit 1; }
  MIG=1
fi
# ★ R131 D-1 — 씨앗 싣기(주제 세트 · 노래 · OX · 객관식 — 옛 play.mjs 메뉴 1 이 켤 때마다 하던 것 · 멱등). 실패해도 올리기는 계속(그 미니게임만 빠진다)
( cd $NEW && $Q node scripts/live-seed.mjs ) | sed 's/^/  /' || say "★ 씨앗 싣기 일부 실패 — 위 줄을 본다(서버는 올린다)"
# ★★★ R169 — 끄기 바로 전: 방에 있는 사람에게 "곧 다시 켜져요" 한 줄(방이 있을 때만 = --force 로 올릴 때) · 읽을 시간 8초 · 옛 서버(길 없음)나 실패면 그냥 간다
warn_rooms
ln -sfn "$NEW" $BASE/current; RS=down
if ! restart_wait; then
  say "★ 새 코드가 답하지 않음"; journalctl -u quizdojang -n 15 --no-pager | cut -c40-220
  if [ $MIG = 1 ]; then say "마이그레이션이 적용된 뒤라 저절로 되돌리지 않는다 — 설계가 본다"; exit 1; fi
  ln -sfn "$PREV" $BASE/current
  if restart_wait; then RS=rolled; say "앞 코드로 되돌림: $(basename "$PREV")"; else say "★★ 앞 코드로 되돌렸는데도 답하지 않음: $(basename "$PREV")"; fi
  exit 1
fi
RS=ok
# ★★★ R147 2부 — 관리 프로그램도 같은 코드로 다시 켠다(깔려 있을 때만 · 안 떠도 게임 배포는 성공 — 경고만)
if systemctl is-enabled --quiet quizdojang-admin 2>/dev/null; then
  systemctl restart quizdojang-admin || true; sleep 2
  systemctl is-active --quiet quizdojang-admin && say "관리 프로그램 다시 켬" || say "★ 관리 프로그램이 안 뜸 — 게임은 올렸다(journalctl -u quizdojang-admin)"
fi
OUT=$(curl -fsS -m 15 https://quizdojang.com/healthz >/dev/null 2>&1 && echo 열림 || echo "★ 안 열림")
echo "$(date '+%F %T') $(cat $NEW/.release) $(basename $NEW) mig=$MIG cut=${CUT}s out=$OUT" >> $LOG
ls -dt $BASE/releases/*/ | sed 's#/$##' | tail -n +4 | { grep -vxF -e "$PREV" -e "$NEW" || true; } | xargs -r rm -rf
say "끝 — $(cat $NEW/.release) · 끊긴 시간 ${CUT}초 · 밖 주소 $OUT · 릴리스 $(ls $BASE/releases | wc -l)개 남김"
C
cat > /usr/local/bin/quizdojang-rollback <<'C'
#!/usr/bin/env bash
# 바로 앞 릴리스로 되돌린다(DB 는 건드리지 않는다)
set -euo pipefail
BASE=/srv/quizdojang; CUR=$(readlink $BASE/current)
# ★ R175 — "가장 새 폴더"가 아니라 **실제로 올렸던** 바로 앞 것(deploy.log): 조립만 하고 멈춘 폴더(방이 있어 멈춤 · 예약 취소)가 더 새것이면 되돌리기가 앞으로 가 버렸다
PREV=
for n in $(grep -oE '[0-9]{8}-[0-9]{4}-[0-9a-f]{8}' $BASE/deploy.log | tac); do
  if [ "$BASE/releases/$n" != "$CUR" ] && [ -d "$BASE/releases/$n" ]; then PREV=$BASE/releases/$n; break; fi
done
[ -n "$PREV" ] || { echo "되돌릴 앞 릴리스가 없다"; exit 1; }
# ★★★ R169 — 되돌리기도 방 사람들에게 먼저 한 줄(되돌릴 서버가 살아 있을 때만)
S=$(grep '^ADMIN_INTERNAL_SECRET=' $BASE/shared/.env | cut -d= -f2- || true)
if [ -n "$S" ] && curl -fsS -m 5 http://127.0.0.1:3000/healthz 2>/dev/null | grep -q '"rooms":[1-9]'; then
  printf 'header = "x-admin-internal: %s"\n' "$S" | curl -fsS -m 5 -K - -X POST http://127.0.0.1:3000/internal/admin/restarting >/dev/null 2>&1 && sleep 8 || true
fi
ln -sfn "$PREV" $BASE/current; systemctl restart quizdojang; sleep 5
echo "$(date '+%F %T') rollback → $(basename $PREV)" >> $BASE/deploy.log
curl -fsS -m 5 http://127.0.0.1:3000/healthz >/dev/null && echo "되돌림: $(basename $PREV) · 서버 응답 OK"
C
# ── ★★★ R175 — 새벽 예약(찬종 12-23): 시각은 /etc/quizdojang/plan.env 한 곳 · 예약은 /var/lib/quizdojang-plan/plan.json(다시 부팅해도 남음 · 비밀 없음 — 관리 화면이 읽는다)
cat > /usr/local/bin/quizdojang-plan <<'C'
#!/usr/bin/env bash
exec /usr/bin/node /usr/local/lib/quizdojang-plan.mjs "$@"
C
install -d -m 755 /etc/quizdojang /var/lib/quizdojang-plan
[ -f /etc/quizdojang/plan.env ] || cat > /etc/quizdojang/plan.env <<'C'
# 새벽 자동 배포 시각(HH:MM). 매일 백업(04:30)이 끝난 뒤 10분 넘게 남고 60분 안이어야 한다 = 04:45 ~ 05:30
DEPLOY_TIME=05:00
C
cat > /etc/systemd/system/quizdojang-plan.service <<'C'
[Unit]
Description=quizdojang planned deploy tick
After=network-online.target postgresql.service quizdojang.service
[Service]
Type=oneshot
ExecStart=/usr/local/bin/quizdojang-plan tick
TimeoutStartSec=40min
C
# 예약이 있는 동안만 켜져 있다(set 이 켜고 · 끝나거나 취소하면 끈다). 놓친 때를 나중에 몰아서 하지 않는다(Persistent=false)
cat > /etc/systemd/system/quizdojang-plan.timer <<'C'
[Unit]
Description=quizdojang planned deploy (every minute while a plan exists)
[Timer]
OnCalendar=*-*-* *:*:00
AccuracySec=1s
Persistent=false
[Install]
WantedBy=timers.target
C
chmod 755 /usr/local/bin/quizdojang-deploy /usr/local/bin/quizdojang-rollback /usr/local/bin/quizdojang-plan
systemctl daemon-reload
echo "설치 끝: quizdojang-deploy · quizdojang-rollback · quizdojang-plan"
if systemctl is-active --quiet quizdojang-autodeploy.timer; then echo "※ 손으로 건 옛 예약(quizdojang-autodeploy)이 아직 살아 있다 — 'quizdojang-plan set <커밋>' 을 하면 그것을 내린다"; fi
/usr/local/bin/quizdojang-plan show
