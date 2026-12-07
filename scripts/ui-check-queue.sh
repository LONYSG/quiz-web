#!/bin/bash
# =============================================================================
# ★★★ R145 병렬 검사 대기열(데스크탑) — ui-check(--parallel)를 최대 N 개(기본 4) 같이 돌린다
#   scripts/ui-check-queue.sh <일 파일> [N]
#   일 파일 한 줄 = 이름|ENV=값 ENV=값 …|ui-check 인자   (# 로 시작하면 건너뜀)
#     예) cat1|CLIENT_DIST=tmp/r145/dist-after9 R143_TAG=cat1|--catalog --env every --engine chromium
#   로그 tmp/uic-queue/<이름>.log · 걸린 시간 tmp/uic-queue/times.log · 시작 tmp/uic-queue/queue.log
#   R145 증명: 넷까지 혼자와 결과 같음(docs/30 §8). 노트북에서는 쓰지 않는다(하나씩).
# =============================================================================
cd "$(dirname "$0")/.." || exit 1
JOBS="$1"; MAX="${2:-4}"
[ -f "$JOBS" ] || { echo "쓰는 법: scripts/ui-check-queue.sh <일 파일> [N]"; exit 64; }
LOG=tmp/uic-queue; mkdir -p "$LOG"
count() { powershell -NoProfile -Command "(@(Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | Where-Object { \$_.CommandLine -like '*ui-check.mjs*--parallel*' })).Count" | tr -d '\r'; }
run1() {
  local name=$1 envs=$2 args=$3 start; start=$(date +%s)
  eval "env $envs node scripts/ui-check.mjs $args --parallel" > "$LOG/$name.log" 2>&1
  echo "$name exit $? $(( $(date +%s) - start ))초" >> "$LOG/times.log"
}
while IFS='|' read -r name envs args; do
  [ -z "$name" ] && continue
  case "$name" in \#*) continue;; esac
  while [ "$(count)" -ge "$MAX" ]; do sleep 20; done
  echo "$(date +%T) 시작 $name" >> "$LOG/queue.log"
  run1 "$name" "$envs" "$args" &
  sleep 25
done < "$JOBS"
wait
echo "$(date +%T) 대기열 끝 $JOBS" >> "$LOG/queue.log"
