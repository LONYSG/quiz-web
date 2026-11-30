#!/usr/bin/env bash
# 서버 노트북 — 올리기 명령 설치. 쓰는 법(한 번): ssh quizdojang 'sudo bash -s' < ops/server/07-deploy-install.sh
#   그 뒤 실 반영: ssh quizdojang 'sudo quizdojang-deploy <커밋·태그> [--force]'   · 되돌리기: ssh quizdojang 'sudo quizdojang-rollback'
set -euo pipefail
install -m 755 /tmp/04-release.sh /usr/local/lib/quizdojang-release.sh
cat > /usr/local/bin/quizdojang-deploy <<'C'
#!/usr/bin/env bash
# 새 코드 올리기: 조립(서버는 켜진 채) → 마이그레이션 있으면 백업 뒤 적용 → 바꿔 끼우고 다시 켬 → 확인 → 실패면 되돌림
set -euo pipefail
REF=${1:?쓰는 법: quizdojang-deploy <커밋·태그> [--force]}; FORCE=${2:-}
BASE=/srv/quizdojang; LOG=$BASE/deploy.log
say() { echo "[deploy $(date +%H:%M:%S)] $*"; }
ROOMS=$(curl -fsS -m 5 http://127.0.0.1:3000/healthz 2>/dev/null | grep -o '"rooms":[0-9]*' | cut -d: -f2 || echo 0)
RUNS=$(sudo -u postgres psql -p 5434 -d quizweb -Atc "select count(*) from solo_runs where ended_at is null and paused_at is null and started_at > now() - interval '30 minutes'" 2>/dev/null || echo 0)
if [ "${ROOMS:-0}" != 0 ] || [ "${RUNS:-0}" != 0 ]; then
  say "지금 열린 방 ${ROOMS} · 진행 중인 혼자 하기 ${RUNS}"; [ "$FORCE" = --force ] || { say "멈춤 — 그래도 올리려면 --force"; exit 2; }
fi
PREV=$(readlink $BASE/current || true)
REF="$REF" bash /usr/local/lib/quizdojang-release.sh
NEW=$(cat $BASE/.last-built)
Q="sudo -u quiz env HOME=$BASE"
if ( cd $NEW && $Q node scripts/migrate.mjs --dry 2>&1 | grep -q "적용 대상" ); then
  say "마이그레이션 있음 → 먼저 백업"; /usr/local/bin/quizdojang-backup premigrate >/dev/null
  ( cd $NEW && $Q node scripts/migrate.mjs ) || { say "★ 마이그레이션 실패 — 서버는 앞 코드 그대로. 멈춤"; exit 1; }
  MIG=1
fi
ln -sfn "$NEW" $BASE/current; systemctl restart quizdojang
for i in $(seq 1 40); do curl -fsS -m 2 http://127.0.0.1:3000/healthz >/dev/null 2>&1 && OK=1 && break; sleep 1; done
if [ "${OK:-0}" != 1 ]; then
  say "★ 새 코드가 답하지 않음"; journalctl -u quizdojang -n 15 --no-pager | cut -c40-220
  if [ "${MIG:-0}" = 1 ]; then say "마이그레이션이 적용된 뒤라 저절로 되돌리지 않는다 — 설계가 본다"; exit 1; fi
  ln -sfn "$PREV" $BASE/current; systemctl restart quizdojang; say "앞 코드로 되돌림: $(basename "$PREV")"; exit 1
fi
OUT=$(curl -fsS -m 15 https://quizdojang.com/healthz >/dev/null 2>&1 && echo 열림 || echo "★ 안 열림")
echo "$(date '+%F %T') $(cat $NEW/.release) $(basename $NEW) mig=${MIG:-0} out=$OUT" >> $LOG
ls -dt $BASE/releases/*/ | tail -n +4 | xargs -r rm -rf
say "끝 — $(cat $NEW/.release) · 밖 주소 $OUT · 릴리스 $(ls $BASE/releases | wc -l)개 남김"
C
cat > /usr/local/bin/quizdojang-rollback <<'C'
#!/usr/bin/env bash
# 바로 앞 릴리스로 되돌린다(DB 는 건드리지 않는다)
set -euo pipefail
BASE=/srv/quizdojang; CUR=$(readlink $BASE/current)
PREV=$(ls -dt $BASE/releases/*/ | sed 's#/$##' | grep -v "^$CUR$" | head -1)
[ -n "$PREV" ] || { echo "되돌릴 앞 릴리스가 없다"; exit 1; }
ln -sfn "$PREV" $BASE/current; systemctl restart quizdojang; sleep 5
echo "$(date '+%F %T') rollback → $(basename $PREV)" >> $BASE/deploy.log
curl -fsS -m 5 http://127.0.0.1:3000/healthz >/dev/null && echo "되돌림: $(basename $PREV) · 서버 응답 OK"
C
chmod 755 /usr/local/bin/quizdojang-deploy /usr/local/bin/quizdojang-rollback
echo "설치 끝: quizdojang-deploy · quizdojang-rollback"
