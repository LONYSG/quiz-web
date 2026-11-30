#!/usr/bin/env bash
# 서버 노트북 1단계 — 운영체제 기본(시간 · 로캘 · 패키지 · 전원 · 방화벽 · 자동 업데이트). 여러 번 돌려도 같은 결과.
# 쓰는 법(작업 PC 에서): ssh quizdojang 'sudo bash -s' < ops/server/01-base.sh      정본 설명 = docs/25-SERVER-OPS.md
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive
log() { echo "[base $(date +%H:%M:%S)] $*"; }

log "시간대 · 로캘"
timedatectl set-timezone Asia/Seoul
apt-get update -qq
apt-get install -y -qq locales >/dev/null
sed -i 's/^# *\(ko_KR.UTF-8 UTF-8\)/\1/; s/^# *\(en_US.UTF-8 UTF-8\)/\1/' /etc/locale.gen
locale-gen >/dev/null
update-locale LANG=en_US.UTF-8

log "패키지 올리기(처음에는 오래 걸린다)"
apt-get -y -qq -o Dpkg::Options::=--force-confold upgrade >/dev/null
log "도구 설치"
apt-get install -y -qq ufw fail2ban unattended-upgrades avahi-daemon smartmontools lm-sensors thermald \
  curl ca-certificates gnupg git rsync jq >/dev/null

log "전원 — 덮개 닫아도 안 꺼짐 · 잠자기 끔 · 콘솔 화면 1분 뒤 꺼짐"
mkdir -p /etc/systemd/logind.conf.d
cat > /etc/systemd/logind.conf.d/quizdojang.conf <<'C'
[Login]
HandleLidSwitch=ignore
HandleLidSwitchExternalPower=ignore
HandleLidSwitchDocked=ignore
HandleSuspendKey=ignore
C
systemctl mask sleep.target suspend.target hibernate.target hybrid-sleep.target >/dev/null 2>&1
if ! grep -q 'consoleblank=60' /etc/default/grub; then
  sed -i 's/^GRUB_CMDLINE_LINUX_DEFAULT="\(.*\)"/GRUB_CMDLINE_LINUX_DEFAULT="\1 consoleblank=60"/' /etc/default/grub
  update-grub >/dev/null 2>&1
fi

log "메모리 · 디스크 · 기록"
cat > /etc/sysctl.d/90-quizdojang.conf <<'C'
vm.swappiness=10
C
sysctl -q --system
mkdir -p /etc/systemd/journald.conf.d
cat > /etc/systemd/journald.conf.d/quizdojang.conf <<'C'
[Journal]
SystemMaxUse=1G
MaxRetentionSec=180day
C
systemctl restart systemd-journald
# / 를 noatime 으로(읽을 때마다 쓰는 일을 없앤다 — 하드디스크)
if ! awk '$2=="/"{print $4}' /etc/fstab | grep -q noatime; then
  awk 'BEGIN{OFS="\t"} $1!~/^#/ && $2=="/" {$4=$4",noatime"} {print}' /etc/fstab > /etc/fstab.new && cp /etc/fstab /etc/fstab.bak-quizdojang && mv /etc/fstab.new /etc/fstab
  mount -o remount,noatime / || true
fi

log "쓰지 않는 것 끔"
touch /etc/cloud/cloud-init.disabled 2>/dev/null || true
systemctl disable --now ModemManager >/dev/null 2>&1 || true
systemctl disable --now bluetooth >/dev/null 2>&1 || true

log "방화벽 — 들어오는 것 차단 · SSH 는 집 안에서만"
ufw --force reset >/dev/null
ufw default deny incoming >/dev/null
ufw default allow outgoing >/dev/null
ufw allow from 192.168.0.0/16 to any port 22 proto tcp comment 'ssh 집 안에서만' >/dev/null
ufw allow from 192.168.0.0/16 to any port 5353 proto udp comment 'mdns quizdojang.local' >/dev/null
ufw --force enable >/dev/null

log "자동 보안 업데이트 — 재부팅이 필요하면 05:00"
cat > /etc/apt/apt.conf.d/20auto-upgrades <<'C'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
APT::Periodic::AutocleanInterval "7";
C
cat > /etc/apt/apt.conf.d/52quizdojang-unattended <<'C'
Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-Time "05:00";
Unattended-Upgrade::Remove-Unused-Kernel-Packages "true";
Unattended-Upgrade::Remove-Unused-Dependencies "true";
C
systemctl enable --now unattended-upgrades >/dev/null 2>&1

systemctl enable --now fail2ban avahi-daemon thermald >/dev/null 2>&1 || true
log "끝 — $(. /etc/os-release; echo $PRETTY_NAME) · $(date)"

# ── (11-30 저녁 더함) 유선 랜: 꽂으면 바로 주소를 받고 · 안 꽂혀 있어도 부팅이 2분 기다리지 않게
NP=/etc/netplan/00-installer-config.yaml
if [ -f $NP ] && ! grep -q 'optional: true' $NP && grep -q '^      set-name: en' $NP; then
  cp -p $NP /root/netplan-backup-$(date +%Y%m%d).yaml
  sed -i '/^      set-name: en/a\      dhcp4: true\n      optional: true' $NP
  netplan generate && netplan apply || cp -p /root/netplan-backup-$(date +%Y%m%d).yaml $NP
fi
