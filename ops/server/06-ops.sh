#!/usr/bin/env bash
# 서버 노트북 — 운영 도구: SSH 잠그기 · 매일 백업 · 1분 건강 점검 · 상태 한 화면 · 디스크 건강. 여러 번 돌려도 같은 결과.
# 쓰는 법: ssh quizdojang 'sudo bash -s' < ops/server/06-ops.sh
set -euo pipefail
log() { echo "[ops $(date +%H:%M:%S)] $*"; }

# ── SSH: 열쇠만 · root 금지 (열쇠가 등록돼 있을 때만 잠근다)
if [ -s /home/quizdojang/.ssh/authorized_keys ]; then
  cat > /etc/ssh/sshd_config.d/00-quizdojang.conf <<'C'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
AllowUsers quizdojang
C
  sshd -t && systemctl reload ssh && log "SSH 열쇠만(비밀번호 접속 끔)"
else
  log "★ 열쇠가 없어 SSH 를 잠그지 않음"
fi

# ── 백업
mkdir -p /var/backups/quizdojang; chown postgres:quizdojang /var/backups/quizdojang; chmod 2750 /var/backups/quizdojang  # 관리 계정이 읽어 작업 PC 로 가져갈 수 있게
cat > /usr/local/bin/quizdojang-backup <<'C'
#!/usr/bin/env bash
# DB 백업 한 벌(-Fc). 14일치 + 일요일 것 8주치를 남긴다.  sudo quizdojang-backup [꼬리표]
set -euo pipefail
D=/var/backups/quizdojang; TAG=${1:+-$1}; F=$D/quizweb-$(date +%Y%m%d-%H%M)$TAG.dump
sudo -u postgres pg_dump -p 5434 -Fc -Z 6 -f "$F.part" quizweb && mv "$F.part" "$F"
find $D -name 'quizweb-*.dump' -mtime +14 ! -newermt "$(date -d '56 days ago' +%F)" -delete
for f in $(find $D -name 'quizweb-*.dump' -mtime +14); do
  d=$(basename "$f" | sed -E 's/quizweb-([0-9]{8}).*/\1/'); [ "$(date -d "$d" +%u)" = 7 ] || rm -f "$f"
done
echo "$(date '+%F %T') $F $(du -h "$F" | cut -f1)" >> $D/backup.log
echo "$F"
C
chmod 755 /usr/local/bin/quizdojang-backup
cat > /etc/systemd/system/quizdojang-backup.service <<'C'
[Unit]
Description=quizdojang DB backup
After=postgresql.service
[Service]
Type=oneshot
ExecStart=/usr/local/bin/quizdojang-backup
C
cat > /etc/systemd/system/quizdojang-backup.timer <<'C'
[Unit]
Description=quizdojang DB backup daily 04:30
[Timer]
OnCalendar=*-*-* 04:30:00
Persistent=true
[Install]
WantedBy=timers.target
C

# ── 건강 점검(1분) — 세 번 잇달아 답이 없으면 게임 서버를 다시 켠다
cat > /usr/local/bin/quizdojang-health <<'C'
#!/usr/bin/env bash
S=/run/quizdojang-health; n=$(cat $S 2>/dev/null || echo 0)
if curl -fsS -m 5 http://127.0.0.1:3000/healthz >/dev/null 2>&1; then echo 0 > $S; exit 0; fi
n=$((n+1)); echo $n > $S
if [ $n -ge 3 ]; then
  echo "$(date '+%F %T') healthz 3회 실패 → 다시 켬" >> /var/log/quizdojang-health.log
  systemctl restart quizdojang; echo 0 > $S
fi
C
chmod 755 /usr/local/bin/quizdojang-health
cat > /etc/systemd/system/quizdojang-health.service <<'C'
[Unit]
Description=quizdojang health check
[Service]
Type=oneshot
ExecStart=/usr/local/bin/quizdojang-health
C
cat > /etc/systemd/system/quizdojang-health.timer <<'C'
[Unit]
Description=quizdojang health check every minute
[Timer]
OnBootSec=3min
OnUnitActiveSec=1min
[Install]
WantedBy=timers.target
C

# ── 상태 한 화면
cat > /usr/local/bin/quizdojang-status <<'C'
#!/usr/bin/env bash
ok() { printf '  \033[32mOK\033[0m   %s\n' "$*"; }; bad() { printf '  \033[31m문제\033[0m %s\n' "$*"; }
echo "== 퀴즈도장 서버 상태 · $(date '+%F %T') · 켜진 지 $(uptime -p | sed 's/up //')"
for u in postgresql quizdojang cloudflared; do s=$(systemctl is-active $u); [ "$s" = active ] && ok "$u" || bad "$u ($s)"; done
H=$(curl -fsS -m 5 http://127.0.0.1:3000/healthz 2>/dev/null) && ok "게임 서버 응답 · 열린 방 $(echo "$H" | grep -o '"rooms":[0-9]*' | cut -d: -f2)" || bad "게임 서버가 답하지 않음"
curl -fsS -m 10 https://quizdojang.com/healthz >/dev/null 2>&1 && ok "밖 주소 quizdojang.com 열림" || bad "밖 주소 quizdojang.com 안 열림"
echo "  코드   $(cat /srv/quizdojang/current/.release 2>/dev/null) ← $(readlink /srv/quizdojang/current | xargs basename)"
echo "  메모리 $(free -h | awk 'NR==2{print $3" / "$2" 씀"}') · 스왑 $(free -h | awk 'NR==3{print $3}')"
echo "  디스크 $(df -h / | awk 'NR==2{print $3" / "$2" ("$5")"}')"
T=$(sensors 2>/dev/null | awk '/^Package id 0:/{print $4; exit}' | tr -d '+'); [ -n "$T" ] && echo "  온도   $T"
B=$(ls -t /var/backups/quizdojang/quizweb-*.dump 2>/dev/null | head -1); [ -n "$B" ] && echo "  백업   $(basename $B) · $(du -h $B | cut -f1) · $(ls /var/backups/quizdojang/quizweb-*.dump | wc -l)개" || bad "백업 없음"
R=$(grep -c . /var/log/quizdojang-health.log 2>/dev/null || echo 0); echo "  저절로 다시 켠 횟수(누적) $R"
DK=/dev/$(lsblk -ndo PKNAME "$(findmnt -no SOURCE /)")  # 켤 때마다 sda/sdb 가 바뀔 수 있다(카드 리더) — / 가 있는 디스크를 찾는다
SM=$(smartctl -H $DK 2>/dev/null | awk -F: '/overall-health/{gsub(/ /,"",$2); print $2}'); RS=$(smartctl -A $DK 2>/dev/null | awk '$2=="Reallocated_Sector_Ct"{print $10}'); PS=$(smartctl -A $DK 2>/dev/null | awk '$2=="Current_Pending_Sector"{print $10}')
[ "$SM" = PASSED ] && [ "${RS:-0}" = 0 ] && [ "${PS:-0}" = 0 ] && ok "디스크 건강(SMART $SM · 재할당 ${RS:-?} · 대기 ${PS:-?})" || bad "디스크 건강 확인 필요(SMART ${SM:-?} · 재할당 ${RS:-?} · 대기 ${PS:-?})"
O=/var/lib/quizdojang-offsite; if [ -f $O/fail ]; then bad "클라우드 백업 실패 · $(cut -d" " -f2- $O/fail)"; elif [ -f $O/ok ] && [ $(( $(date +%s) - $(cut -d" " -f1 $O/ok) )) -lt 129600 ]; then ok "클라우드 백업 · $(cut -d" " -f2- $O/ok)"; else bad "클라우드 백업 36시간 넘게 안 됨(quizdojang-offsite)"; fi  # quizdojang-offsite (10 이 깖)
[ -f /var/run/reboot-required ] && echo "  ※ 보안 업데이트로 재부팅 대기 중(새벽 5시에 저절로)"
ip -br a | awk '$2=="UP"{print "  네트워크 "$1" "$3}'
C
chmod 755 /usr/local/bin/quizdojang-status

# ── 와이파이 절전 끔(끊김 줄이기) — 무선으로 붙어 있을 때만
if ip -br a | grep -q '^wl.* UP'; then
  apt-get install -y -qq iw >/dev/null 2>&1 || true
  cat > /etc/systemd/system/wifi-powersave-off.service <<'C'
[Unit]
Description=turn off wifi power saving
After=network-online.target
[Service]
Type=oneshot
ExecStart=/bin/sh -c 'for i in $(ls /sys/class/net | grep ^wl); do /usr/sbin/iw dev $i set power_save off; done'
[Install]
WantedBy=multi-user.target
C
  systemctl enable --now wifi-powersave-off.service >/dev/null 2>&1 || true
fi

# (12-01 더함) 디스크 자가 검사: 짧은 것 매일 03시 · 긴 것 일요일 02시 · 온도 50/55도 알림
echo 'DEVICESCAN -a -o on -S on -n standby,q -s (S/../.././03|L/../../7/02) -W 4,50,55' > /etc/smartd.conf
systemctl daemon-reload
systemctl enable --now quizdojang-backup.timer quizdojang-health.timer >/dev/null 2>&1
systemctl enable --now smartmontools >/dev/null 2>&1 || systemctl enable --now smartd >/dev/null 2>&1 || true
/usr/local/bin/quizdojang-backup first >/dev/null && log "첫 백업 OK"
log "끝"
