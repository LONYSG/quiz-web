#!/usr/bin/env bash
# 08-netwatch — 네트워크가 끊긴 채 멈춰 있으면 스스로 다시 붙는다 (설계 2026-12-01)
# 까닭: 12-01 15:49 와이파이 끊김 뒤 주소(DHCP)를 잃고 5시간 13분 동안 다시 받지 못했다(사이트 530).
#       게임 서버는 살아 있어서 quizdojang-health(127.0.0.1 만 봄)는 아무것도 하지 않았다.
# 쓰는 법(작업 PC 에서): ssh quizdojang 'sudo bash -s' < ops/server/08-netwatch.sh
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "root 로"; exit 1; }

cat > /usr/local/bin/quizdojang-netwatch <<'C'
#!/usr/bin/env bash
# 1분마다: 공유기(기본 길)가 답하는가. 안 되면 단계별로 — 2분: 주소 다시 받기 · 4분: 와이파이 다시 붙기 · 10분: 다시 켜기(1시간에 한 번까지)
S=/run/quizdojang-netwatch; L=/var/log/quizdojang-health.log; B=/var/lib/quizdojang-netwatch.lastboot
n=$(cat $S 2>/dev/null || echo 0)
GW=$(ip -4 route show default 2>/dev/null | awk '/default/{print $3; exit}')
if [ -n "$GW" ] && ping -c1 -W3 "$GW" >/dev/null 2>&1; then
  [ "$n" -ge 2 ] && echo "$(date '+%F %T') 네트워크 돌아옴(${n}분 끊김)" >> $L
  echo 0 > $S; exit 0
fi
n=$((n+1)); echo $n > $S
IF=$(ls /sys/class/net | grep -E '^wl' | head -1)
case $n in
  2) echo "$(date '+%F %T') 네트워크 2분 끊김(기본 길: ${GW:-없음}) → 주소 다시 받기" >> $L
     for i in $(ls /sys/class/net | grep -E '^(wl|en)'); do networkctl reconfigure "$i" >/dev/null 2>&1 || true; done ;;
  4) echo "$(date '+%F %T') 네트워크 4분 끊김 → 와이파이 다시 붙기" >> $L
     [ -n "$IF" ] && systemctl restart "netplan-wpa-$IF.service" >/dev/null 2>&1 || true
     systemctl restart systemd-networkd >/dev/null 2>&1 || true ;;
  10) last=$(cat $B 2>/dev/null || echo 0); now=$(date +%s)
     if [ $((now-last)) -gt 3600 ]; then
       echo "$(date '+%F %T') 네트워크 10분 끊김 → 다시 켬" >> $L; echo $now > $B; systemctl reboot
     else echo "$(date '+%F %T') 네트워크 10분 끊김 — 한 시간 안에 이미 다시 켰음 · 기다림" >> $L; fi ;;
esac
[ $n -ge 70 ] && echo 0 > $S
exit 0
C
chmod 755 /usr/local/bin/quizdojang-netwatch

cat > /etc/systemd/system/quizdojang-netwatch.service <<'C'
[Unit]
Description=quizdojang network watch
[Service]
Type=oneshot
ExecStart=/usr/local/bin/quizdojang-netwatch
C
cat > /etc/systemd/system/quizdojang-netwatch.timer <<'C'
[Unit]
Description=quizdojang network watch every minute
[Timer]
OnBootSec=4min
OnUnitActiveSec=1min
AccuracySec=5s
[Install]
WantedBy=timers.target
C
systemctl daemon-reload
systemctl enable --now quizdojang-netwatch.timer >/dev/null 2>&1
/usr/local/bin/quizdojang-netwatch; echo "netwatch 설치됨 · 지금 상태 n=$(cat /run/quizdojang-netwatch)"
systemctl list-timers quizdojang-netwatch.timer --no-pager | sed -n 1,2p
