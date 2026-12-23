#!/usr/bin/env bash
# ★★★ R175 — 올리기 · 되돌리기 스크립트(ops/server/07-deploy-install.sh 안)를 가짜 서버에서 갈래마다. 서버 PC 를 건드리지 않는다.
#   리눅스에서: wsl -e bash scripts/deploy-sh-check.sh   (경로 · systemctl · curl · sudo · node 는 임시 폴더의 가짜로 바꾼다)
set -uo pipefail
HERE=$(cd "$(dirname "$0")/.." && pwd); W=$(mktemp -d); trap 'rm -rf "$W"' EXIT
FAIL=0; N=0
ok() { N=$((N+1)); if [ "$2" = 1 ]; then echo "  OK    $1"; else FAIL=$((FAIL+1)); echo "  FAIL  $1"; sed 's/^/        /' "$W/out"; fi; }
mkdir -p "$W/bin" "$W/lib" "$W/lock"
part() { tr -d '\r' < "$HERE/ops/server/07-deploy-install.sh" | awk -v s="cat > /usr/local/bin/$1 <<'C'" '$0==s{on=1;next} on&&$0=="C"{exit} on' \
  | sed -e "s#/srv/quizdojang#$W/srv#g" -e "s#/var/lib/quizdojang-plan#$W/plan#g" -e "s#/run/lock#$W/lock#g" -e "s#/usr/local/bin/#$W/bin/#g" -e "s#/usr/local/lib/#$W/lib/#g" -e 's/sleep 8/sleep 0/' > "$W/bin/$1"; chmod +x "$W/bin/$1"; }
part quizdojang-deploy; part quizdojang-rollback
# 가짜들 — 상태는 $W/st 파일로
cat > "$W/bin/systemctl" <<C
#!/usr/bin/env bash
case "\$1" in restart) [ "\$2" = quizdojang ] && { echo "restart \$(basename \$(readlink $W/srv/current))" >> $W/calls; };; is-enabled) exit 1;; esac
C
cat > "$W/bin/curl" <<C
#!/usr/bin/env bash
case "\$*" in
  *restarting*) echo warn >> $W/calls; echo '{"ok":true}';;
  *healthz*) grep -qx "\$(basename \$(readlink $W/srv/current))" $W/st/dead 2>/dev/null && exit 7
     n=\$(cat $W/st/rooms); [ -e $W/st/late ] && [ -e $W/st/built ] && n=1; echo "{\"rooms\":\$n,\"solo\":0}";;
esac
C
cat > "$W/bin/sudo" <<'C'
#!/usr/bin/env bash
while [ $# -gt 0 ]; do case "$1" in -u) shift 2;; env) shift;; *=*) shift;; *) break;; esac; done
exec "$@"
C
cat > "$W/bin/node" <<C
#!/usr/bin/env bash
case "\$*" in
  *--dry*) [ -e $W/st/drybad ] && { echo "connect ECONNREFUSED"; exit 1; }; [ -e $W/st/mig ] && echo "적용 대상 1개" || echo "적용할 마이그레이션이 없습니다";;
  *migrate.mjs*) echo migrate >> $W/calls; [ ! -e $W/st/migbad ];;
  *live-seed*) echo seed;;
esac
C
printf '#!/bin/sh\necho backup >> %s/calls\n' "$W" > "$W/bin/quizdojang-backup"
printf '#!/bin/sh\n:\n' > "$W/bin/journalctl"
cp "$W/bin/journalctl" "$W/bin/flock.off"
printf '#!/bin/sh\n[ "$1" = 0.5 ] && exec /bin/sleep 0.01; exec /bin/sleep "$1"\n' > "$W/bin/sleep"
cat > "$W/lib/quizdojang-release.sh" <<C
[ -e $W/st/buildbad ] && { echo "빌드 결과 없음"; exit 1; }
D=$W/srv/releases/20261224-0450-bbbbbbb2; mkdir -p \$D/server/dist; touch \$D/server/dist/index.js; echo bbbbbbb2 > \$D/.release; echo \$D > $W/srv/.last-built; touch $W/st/built
C
chmod +x "$W"/bin/*
OLD=20261223-1724-aaaaaaa1; OLDER=20261223-0244-99999990; NEW=20261224-0450-bbbbbbb2
fresh() { rm -rf "$W/srv" "$W/st" "$W/plan" "$W/calls"; mkdir -p "$W/st" "$W/plan" "$W/srv/shared"; echo "${1:-0}" > "$W/st/rooms"; touch "$W/calls"; echo ADMIN_INTERNAL_SECRET=x > "$W/srv/shared/.env"
  for r in $OLDER $OLD; do mkdir -p "$W/srv/releases/$r/server/dist"; echo "2026-12-23 17:29:11 ${r: -8} $r mig=0 out=열림" >> "$W/srv/deploy.log"; done; ln -sfn "$W/srv/releases/$OLD" "$W/srv/current"; }
run() { PATH="$W/bin:$PATH" "$W/bin/quizdojang-$1" "${@:2}" > "$W/out" 2>&1; RC=$?; }
cur() { basename "$(readlink "$W/srv/current")"; }
has() { grep -qE "$1" "$W/out"; }
t() { if eval "$2"; then ok "$1" 1; else ok "$1" 0; fi; }

fresh 0; run deploy bbbbbbb2;               t "방 없음 → 바로 올림" '[ $RC = 0 ] && [ $(cur) = $NEW ] && has "^RESULT state=ok cut=1 mig=0" && grep -q "mig=0 cut=1s" $W/srv/deploy.log'
fresh 1; run deploy bbbbbbb2;               t "방 있음 → 멈춤 · 예약 명령을 알려 줌 · 조립도 안 함" '[ $RC = 2 ] && [ $(cur) = $OLD ] && has "quizdojang-plan set bbbbbbb2" && [ ! -e $W/st/built ]'
fresh 0; touch $W/st/late; run deploy bbbbbbb2; t "조립하는 사이 방이 생김 → 멈춤 · 예약 명령" '[ $RC = 2 ] && [ $(cur) = $OLD ] && has "quizdojang-plan set bbbbbbb2" && has "state=same"'
run rollback;                                t "  그 뒤 되돌리기 = 실제로 올렸던 앞 것(조립만 한 새 폴더가 아님)" '[ $(cur) = $OLDER ]'
fresh 0; echo '{}' > $W/plan/plan.json; run deploy bbbbbbb2; t "예약이 걸려 있으면 바로 올리기는 멈춤" '[ $RC = 2 ] && [ $(cur) = $OLD ] && has "plan cancel"'
fresh 1; echo '{}' > $W/plan/plan.json; run deploy --prepare bbbbbbb2; t "예약 조립 — 방이 있어도 · 서버 그대로 · 마이그레이션 적용 안 함" '[ $RC = 0 ] && [ $(cur) = $OLD ] && has "state=same cut= mig=0 dir=.*$NEW" && [ ! -s $W/calls ]'
run deploy --planned bbbbbbb2 $W/srv/releases/$NEW; t "예약 올리기 — 방이 있어도 올림 · 끄기 전 알림" '[ $RC = 0 ] && [ $(cur) = $NEW ] && has "state=ok" && [ "$(tr "\n" " " < $W/calls)" = "warn restart $NEW " ]'
fresh 1; run deploy --planned bbbbbbb2 $W/srv/releases/$NEW; t "미리 조립한 폴더가 없으면 멈춤" '[ $RC = 1 ] && [ $(cur) = $OLD ] && has "state=same"'
fresh 0; touch $W/st/buildbad; run deploy --prepare bbbbbbb2; t "조립 실패" '[ $RC != 0 ] && has "state=same"'
fresh 0; touch $W/st/drybad; run deploy --prepare bbbbbbb2; t "마이그레이션 확인 실패" '[ $RC = 1 ] && has "마이그레이션 확인 실패" && has "state=same"'
fresh 1; touch $W/st/mig; run deploy --prepare bbbbbbb2; run deploy --planned bbbbbbb2 $W/srv/releases/$NEW; t "마이그레이션 있음 → 백업 뒤 적용 뒤 올림" '[ $RC = 0 ] && has "state=ok cut=1 mig=1" && [ "$(tr "\n" " " < $W/calls)" = "backup migrate warn restart $NEW " ]'
fresh 0; touch $W/st/mig $W/st/migbad; run deploy bbbbbbb2; t "마이그레이션 실패 → 멈춤 · 서버 그대로" '[ $RC = 1 ] && [ $(cur) = $OLD ] && has "state=same"'
fresh 0; echo $NEW > $W/st/dead; run deploy bbbbbbb2; t "새 코드가 안 뜸 → 앞 코드로 되돌림" '[ $RC = 1 ] && [ $(cur) = $OLD ] && has "^RESULT state=rolled cut=[0-9]"'
fresh 0; echo $NEW > $W/st/dead; touch $W/st/mig; run deploy bbbbbbb2; t "마이그레이션 뒤 안 뜸 → 되돌리지 않고 적음" '[ $RC = 1 ] && [ $(cur) = $NEW ] && has "state=down .*mig=1"'
fresh 0; ( exec 9>"$W/lock/quizdojang-deploy.lock"; flock -n 9; run deploy bbbbbbb2; exit $RC ); RC=$?; t "올리기 둘이 겹치지 않음" '[ $RC = 3 ] && [ $(cur) = $OLD ]'
echo; echo "[결과] $((N-FAIL))/$N · 실패 $FAIL"; [ $FAIL = 0 ]
