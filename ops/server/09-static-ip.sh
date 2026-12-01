#!/usr/bin/env bash
# 09-static-ip — 와이파이 주소를 고정으로(랜선이 올 때까지의 임시 조치 · 설계 2026-12-01)
# 까닭: 12-01 15:49 공유기에서 빌린 주소(DHCP · 2시간짜리)의 갱신에 실패해 주소를 잃고 5시간 내려갔다.
#       주소를 고정하면 "갱신"이라는 일 자체가 없어진다. 와이파이 신호를 놓쳐도 다시 붙으면 바로 통한다.
# 쓰는 법(작업 PC 에서): ssh quizdojang 'sudo bash -s' < ops/server/09-static-ip.sh
#   → 3분 안에 다시 접속해 `sudo systemctl stop qd-netplan-rollback.timer` 를 치지 않으면 저절로 되돌린다(잘못돼도 갇히지 않게).
# 되돌리기: sudo rm /etc/netplan/60-static-wifi.yaml && sudo netplan apply
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "root 로"; exit 1; }
IF=wlp1s0; ADDR=192.168.0.28/24; GW=192.168.0.1
F=/etc/netplan/60-static-wifi.yaml

# 판이 돌고 있으면 하지 않는다(와이파이가 몇 초 끊긴다)
R=$(curl -fsS -m 5 http://127.0.0.1:3000/healthz | grep -o '"rooms":[0-9]*' | cut -d: -f2 || echo "?")
[ "$R" = 0 ] || { echo "열린 방 $R — 지금은 안 함"; exit 2; }

cat > $F <<C
# 설계 2026-12-01 — 와이파이 주소 고정(00-installer-config.yaml 의 dhcp4 를 덮는다)
network:
  version: 2
  wifis:
    $IF:
      dhcp4: false
      addresses: [$ADDR]
      routes:
        - to: default
          via: $GW
          metric: 600
      nameservers:
        addresses: [$GW, 1.1.1.1, 8.8.8.8]
C
chmod 600 $F
netplan generate   # 꼴이 틀리면 여기서 멈춘다(적용 전)

# 3분 뒤 저절로 되돌리는 안전줄
systemctl stop qd-netplan-rollback.timer 2>/dev/null || true
systemd-run --quiet --unit=qd-netplan-rollback --on-active=180 /bin/sh -c "rm -f $F; netplan apply; echo \"\$(date '+%F %T') 고정 주소 되돌림(확인 없음)\" >> /var/log/quizdojang-health.log"
echo "$(date '+%F %T') 고정 주소 적용 시작($ADDR)" >> /var/log/quizdojang-health.log
nohup sh -c 'sleep 2; netplan apply' >/dev/null 2>&1 &
echo "적용 예약됨 — 2초 뒤 와이파이가 잠깐 끊긴다. 3분 안에 다시 들어와 qd-netplan-rollback.timer 를 멈출 것."
