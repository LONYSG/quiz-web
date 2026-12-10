#!/usr/bin/env bash
# =============================================================================
# 11-admin — 관리 페이지(admin.quizdojang.com · R147 2부 · docs/32) 깔기. 다시 돌려도 같은 결과.
# 쓰는 법(설계 창 · 작업 PC): ssh quizdojang 'sudo bash -s' < ops/server/11-admin.sh
#   되돌리기:                  ssh quizdojang 'sudo REMOVE=1 bash -s' < ops/server/11-admin.sh
#   데스크탑 깨우기 주소를 넣을 때: … 'sudo DESKTOP_MAC=74:56:3c:ca:6c:7e bash -s' < ops/server/11-admin.sh
#
# 하는 일: ① 리눅스 사용자 quizadmin · 자료 폴더 ② DB 역할 quiz_admin(admin-role.sql) ③ 비밀값 셋(DB 비밀번호 · 안쪽 API · 세션 HMAC —
#   서버에서 만들어 환경 파일에만 · 화면에 찍지 않음 · 안쪽 API 비밀값은 게임 서버 .env 에도) ④ 도우미 · systemd 유닛 · sudoers(인자까지 고정)
#   ⑤ 터널 규칙은 화면에 찍기만(config.yml 은 안 고친다 — 설계가 넣고 다시 건다) ⑥ 마지막에 설정 주소 만드는 법
#   ★ R148: ⑦ 웹 푸시 VAPID 열쇠(서버에서 만들어 환경 파일에만 · 있으면 그대로) ⑧ sshd AllowUsers 에 quizadmin(데스크탑 일꾼 · 멱등 · sshd -t 뒤 reload)
#   ★ 다시 돌려도(덧깔기) 비밀값 · 관리 암호 · 세션 · VAPID 열쇠 · 푸시 구독은 그대로다(값이 있으면 두고 · 암호 · 세션 · 구독은 DB 에 있다) — 관리 프로그램만 다시 켠다
# ★ 게임 서버 .env 에 ADMIN_INTERNAL_SECRET 이 새로 들어가면 게임 서버를 다시 켜야 안쪽 API 가 열린다(접속자 0 일 때 — 이 스크립트는 켜지 않는다)
# =============================================================================
set -euo pipefail
log() { echo "[admin $(date +%H:%M:%S)] $*"; }
BASE=/srv/quizdojang; CUR=$BASE/current; GENV=$BASE/shared/.env
AENV=/etc/quizdojang/admin.env; DATA=/var/lib/quizdojang-admin; HOSTNAME_ADMIN=admin.quizdojang.com
SSHD_DROP=/etc/ssh/sshd_config.d/00-quizdojang.conf

# ⑧ sshd AllowUsers — 데스크탑 일꾼(quizadmin · 강제 명령 열쇠)이 들어오게(R148 · 12-10 설계가 실 서버에서 손으로 더했던 것)
#   AllowUsers 줄이 있을 때만 다룬다(없으면 모든 사용자가 되므로 건드리지 않음) · 바꾼 뒤 sshd -t 가 실패하면 되돌린다
sshd_allow() { # $1 = add | del
  [ -f $SSHD_DROP ] && grep -qE '^\s*AllowUsers\b' $SSHD_DROP || { log "sshd: $SSHD_DROP 에 AllowUsers 없음 — 그대로"; return 0; }
  local has=0; grep -qE '^\s*AllowUsers\b.*\bquizadmin\b' $SSHD_DROP && has=1
  if [ "$1" = add ] && [ $has = 1 ]; then log "sshd: AllowUsers 에 quizadmin 이미 있음 — 그대로"; return 0; fi
  if [ "$1" = del ] && [ $has = 0 ]; then return 0; fi
  cp -a $SSHD_DROP $SSHD_DROP.bak-admin
  if [ "$1" = add ]; then sed -i -E 's/^(\s*AllowUsers\b.*)$/\1 quizadmin/' $SSHD_DROP; else sed -i -E '/^\s*AllowUsers\b/ s/[[:space:]]+quizadmin\b//' $SSHD_DROP; fi
  if sshd -t; then
    systemctl reload ssh 2>/dev/null || systemctl reload sshd
    rm -f $SSHD_DROP.bak-admin
    log "sshd: AllowUsers $([ "$1" = add ] && echo '+ quizadmin' || echo '- quizadmin') · sshd -t OK · reload"
  else
    mv $SSHD_DROP.bak-admin $SSHD_DROP
    log "sshd: sshd -t 실패 — 되돌림(바꾸지 않음)"; return 1
  fi
}

if [ "${REMOVE:-}" = 1 ]; then
  systemctl disable --now quizdojang-admin.service 2>/dev/null || true
  rm -f /etc/systemd/system/quizdojang-admin.service /etc/systemd/system/quizdojang-backup-admin.service /etc/sudoers.d/quizdojang-admin /usr/local/bin/quizdojang-admin-helper
  systemctl daemon-reload
  sudo -u postgres psql -p 5434 -q -c "REVOKE ALL ON ALL TABLES IN SCHEMA public FROM quiz_admin; REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM quiz_admin; ALTER ROLE quiz_admin NOLOGIN;" quizweb || true
  sshd_allow del || true
  log "되돌림: 서비스 · sudoers · 도우미 지움 · DB 역할 로그인 막음(표 admin_* 와 자료 폴더 $DATA · $AENV 는 남김 — 지우려면 손으로)"
  log "터널 config.yml 에서 $HOSTNAME_ADMIN 줄을 빼고 cloudflared 를 다시 켜 주세요"
  exit 0
fi

[ -d $CUR/admin/dist ] || { echo "관리 프로그램 빌드가 없다($CUR/admin/dist) — 먼저 배포(quizdojang-deploy)"; exit 1; }

# ① 사용자 · 폴더
id quizadmin >/dev/null 2>&1 || useradd --system --create-home --home-dir /home/quizadmin --shell /bin/bash quizadmin
passwd -l quizadmin >/dev/null 2>&1 || true
install -d -o quizadmin -g quizadmin -m 750 $DATA
install -d -m 755 /etc/quizdojang
log "사용자 quizadmin · 자료 폴더 $DATA"

# ③ 비밀값(있으면 그대로)
gen() { head -c 32 /dev/urandom | base64 | tr -d '/+=\n' | head -c 43; }
touch $AENV; chown root:quizadmin $AENV; chmod 640 $AENV
getv() { grep -E "^$1=" $AENV | head -1 | cut -d= -f2- || true; }
setv() { if grep -qE "^$1=" $AENV; then sed -i "s|^$1=.*|$1=$2|" $AENV; else echo "$1=$2" >> $AENV; fi; }
DBPW=$(getv ADMIN_DB_PASSWORD); [ -n "$DBPW" ] || DBPW=$(gen)
ISEC=$(getv ADMIN_INTERNAL_SECRET); [ -n "$ISEC" ] || ISEC=$(gen)
SSEC=$(getv ADMIN_SESSION_SECRET); [ -n "$SSEC" ] || SSEC=$(gen)
setv ADMIN_DB_PASSWORD "$DBPW"
setv ADMIN_DATABASE_URL "postgresql://quiz_admin:$DBPW@127.0.0.1:5434/quizweb"
setv ADMIN_INTERNAL_SECRET "$ISEC"
setv ADMIN_SESSION_SECRET "$SSEC"
setv ADMIN_HOSTS "$HOSTNAME_ADMIN"
setv ADMIN_PORT 4040
setv ADMIN_HOST 127.0.0.1
setv ADMIN_GAME_URL http://127.0.0.1:3000
setv ADMIN_DATA_DIR $DATA
[ -n "${DESKTOP_MAC:-}" ] && setv ADMIN_DESKTOP_MAC "$DESKTOP_MAC"
# ⑦ 웹 푸시 VAPID 열쇠(R148) — 있으면 그대로(바꾸면 기기 구독이 모두 죽는다) · 비밀 열쇠는 화면에 찍지 않는다
if [ -z "$(getv ADMIN_VAPID_PRIVATE)" ] || [ -z "$(getv ADMIN_VAPID_PUBLIC)" ]; then
  read -r VPUB VPRV <<<"$(node -e "import('$CUR/admin/dist/push.js').then((m)=>{const k=m.makeVapidKeys();console.log(k.publicKey+' '+k.privateKey)})")"
  [ -n "$VPUB" ] && [ -n "$VPRV" ] || { echo "VAPID 열쇠를 못 만듦"; exit 1; }
  setv ADMIN_VAPID_PUBLIC "$VPUB"; setv ADMIN_VAPID_PRIVATE "$VPRV"; unset VPUB VPRV
  log "웹 푸시 VAPID 열쇠 새로 만듦(환경 파일에만)"
else log "웹 푸시 VAPID 열쇠 그대로(있음)"; fi
[ -n "$(getv ADMIN_VAPID_SUBJECT)" ] || setv ADMIN_VAPID_SUBJECT "mailto:quizdojang@gmail.com"
# 게임 서버 쪽(안쪽 API 비밀값 · 관리 주소 이름) — 바뀌었는지만 알린다
CHG=0
if ! grep -q "^ADMIN_INTERNAL_SECRET=$ISEC\$" $GENV; then
  sed -i '/^ADMIN_INTERNAL_SECRET=/d' $GENV; echo "ADMIN_INTERNAL_SECRET=$ISEC" >> $GENV; CHG=1
fi
grep -q '^ADMIN_HOSTNAME=' $GENV || { echo "ADMIN_HOSTNAME=$HOSTNAME_ADMIN" >> $GENV; CHG=1; }
unset ISEC SSEC
log "비밀값 셋 — $AENV(640 root:quizadmin)$([ $CHG = 1 ] && echo ' · ★ 게임 서버 .env 바뀜 → 접속자 0 일 때 systemctl restart quizdojang')"

# ② DB 역할
sudo -u postgres psql -p 5434 -q -v ON_ERROR_STOP=1 -v pw="$DBPW" -v db=quizweb -v owner=quiz -d quizweb -f $CUR/ops/server/admin-role.sql >/dev/null
unset DBPW
log "DB 역할 quiz_admin(읽기 전부 · 쓰기는 정한 표 · 열 · admin_audit 은 INSERT · SELECT 만)"

# ④ 도우미(root · 고정 하위 명령만)
cat > /usr/local/bin/quizdojang-admin-helper <<'C'
#!/usr/bin/env bash
# 관리 프로그램이 sudo 로 부르는 도우미 — 하위 명령은 셋뿐(sudoers 가 인자까지 고정)
set -euo pipefail
case "${1:-}" in
  status-json)
    S=""; for u in postgresql quizdojang cloudflared quizdojang-admin; do S="$S\"$u\":\"$(systemctl is-active $u || true)\","; done
    O=/var/lib/quizdojang-offsite; OFF='null'
    if [ -f $O/fail ]; then OFF="{\"ok\":false,\"text\":$(cut -d' ' -f2- $O/fail | head -c 200 | python3 -c 'import json,sys;print(json.dumps(sys.stdin.read().strip()))')}";
    elif [ -f $O/ok ]; then OFF="{\"ok\":true,\"at\":\"$(date -d @$(cut -d' ' -f1 $O/ok) -Is)\"}"; fi
    REL=$(cat /srv/quizdojang/current/.release 2>/dev/null | head -c 80 || true)
    RAT=$(stat -c %y "$(readlink -f /srv/quizdojang/current)" 2>/dev/null | cut -d. -f1 || true)
    read -r MT MU <<<"$(free -b | awk 'NR==2{print $2" "$3}')"
    read -r DT DU <<<"$(df -B1 / | awk 'NR==2{print $2" "$3}')"
    R=$(grep -c . /var/log/quizdojang-health.log 2>/dev/null || echo 0)
    printf '{"uptimeSec":%s,"release":"%s","releaseAt":"%s","memTotal":%s,"memUsed":%s,"diskTotal":%s,"diskUsed":%s,"autoRestarts":%s,"rebootRequired":%s,"services":{%s},"offsite":%s}\n' \
      "$(cut -d. -f1 /proc/uptime)" "$REL" "$RAT" "$MT" "$MU" "$DT" "$DU" "$R" "$([ -f /var/run/reboot-required ] && echo true || echo false)" "${S%,}" "$OFF" ;;
  backups-json)
    echo -n '['; F=1
    for f in $(ls -t /var/backups/quizdojang/quizweb-*.dump 2>/dev/null | head -60); do
      b=$(basename "$f"); k=daily; case "$b" in *-predeploy*|*-deploy*) k=deploy;; *-admin*) k=admin;; *-*-*-*) k=other;; esac
      [ $F = 1 ] || echo -n ','; F=0
      printf '{"file":"%s","at":"%s","bytes":%s,"kind":"%s"}' "$b" "$(date -r "$f" -Is)" "$(stat -c %s "$f")" "$k"
    done; echo ']' ;;
  wake-desktop)
    M=$(grep -E '^ADMIN_DESKTOP_MAC=' /etc/quizdojang/admin.env | cut -d= -f2-)
    [ -n "$M" ] || { echo "깨우기 주소 없음" >&2; exit 2; }
    /usr/local/bin/quiz-wake "$M" ;;
  *) echo "모르는 하위 명령" >&2; exit 64 ;;
esac
C
chmod 755 /usr/local/bin/quizdojang-admin-helper

cat > /etc/systemd/system/quizdojang-backup-admin.service <<'C'
[Unit]
Description=quizdojang DB backup (관리 페이지에서 손으로)
After=postgresql.service
OnSuccess=quizdojang-offsite.service
[Service]
Type=oneshot
ExecStart=/usr/local/bin/quizdojang-backup admin
C

cat > /etc/systemd/system/quizdojang-admin.service <<'C'
[Unit]
Description=quizdojang admin page (admin.quizdojang.com · 127.0.0.1:4040)
After=network-online.target postgresql.service
Wants=network-online.target

[Service]
User=quizadmin
Group=quizadmin
WorkingDirectory=/srv/quizdojang/current
EnvironmentFile=/etc/quizdojang/admin.env
Environment=NODE_ENV=production
Environment=NODE_OPTIONS=--max-old-space-size=256
ExecStart=/usr/bin/node admin/dist/index.js
Restart=always
RestartSec=3
MemoryMax=400M
ProtectSystem=strict
ReadWritePaths=/var/lib/quizdojang-admin
ProtectHome=yes
PrivateTmp=yes
PrivateDevices=yes
ProtectKernelTunables=yes
ProtectKernelModules=yes
ProtectControlGroups=yes
RestrictSUIDSGID=no
LockPersonality=yes
SyslogIdentifier=quizdojang-admin

[Install]
WantedBy=multi-user.target
C

# sudoers — 관리 프로그램이 부르는 명령은 admin/src/commands.ts 표 하나뿐(인자까지 같은 글자 · 단위 시험이 이 파일과 견준다)
cat > /tmp/quizdojang-admin.sudoers <<'C'
quizadmin ALL=(root) NOPASSWD: /usr/local/bin/quizdojang-admin-helper status-json
quizadmin ALL=(root) NOPASSWD: /usr/local/bin/quizdojang-admin-helper backups-json
quizadmin ALL=(root) NOPASSWD: /usr/bin/systemctl start --no-block quizdojang-backup-admin.service
quizadmin ALL=(root) NOPASSWD: /usr/bin/systemctl is-active quizdojang-backup-admin.service
quizadmin ALL=(root) NOPASSWD: /usr/bin/systemctl restart quizdojang
quizadmin ALL=(root) NOPASSWD: /usr/bin/journalctl -u quizdojang -n 200 --no-pager -o short-iso
quizadmin ALL=(root) NOPASSWD: /usr/bin/journalctl -u cloudflared -n 200 --no-pager -o short-iso
quizadmin ALL=(root) NOPASSWD: /usr/bin/journalctl -u quizdojang-admin -n 200 --no-pager -o short-iso
quizadmin ALL=(root) NOPASSWD: /usr/local/bin/quizdojang-admin-helper wake-desktop
C
visudo -cf /tmp/quizdojang-admin.sudoers >/dev/null
install -o root -g root -m 440 /tmp/quizdojang-admin.sudoers /etc/sudoers.d/quizdojang-admin
rm -f /tmp/quizdojang-admin.sudoers
visudo -c >/dev/null && log "sudoers(인자까지 고정 9줄) · visudo -c OK"

systemctl daemon-reload
# 덧깔기 — 새 환경 값(VAPID 등)을 읽게 늘 다시 켠다(관리 암호 · 세션 · 구독은 DB 에 있어 그대로 · 게임은 안 건드림)
systemctl enable quizdojang-admin.service >/dev/null
systemctl restart quizdojang-admin.service
sleep 2
systemctl is-active --quiet quizdojang-admin && log "quizdojang-admin 켜짐(127.0.0.1:4040)" || { journalctl -u quizdojang-admin -n 20 --no-pager; exit 1; }

# 데스크탑 일꾼이 붙을 자리(열쇠는 설계가 따로 넣는다 — docs/32 7절)
install -d -o quizadmin -g quizadmin -m 700 /home/quizadmin/.ssh
touch /home/quizadmin/.ssh/authorized_keys; chown quizadmin:quizadmin /home/quizadmin/.ssh/authorized_keys; chmod 600 /home/quizadmin/.ssh/authorized_keys
sshd_allow add

cat <<T

== 터널 규칙(설계가 /etc/cloudflared/config.yml 의 ingress 맨 앞 쪽 · http_status:404 줄 위에 넣고, 접속자 0 일 때 systemctl restart cloudflared):
  - hostname: $HOSTNAME_ADMIN
    service: http://127.0.0.1:4040
    originRequest:
      httpHostHeader: $HOSTNAME_ADMIN
== Cloudflare DNS: admin CNAME → 터널(찬종이 대시보드에서 · 또는 cloudflared tunnel route dns <터널> $HOSTNAME_ADMIN)
== 데스크탑 일꾼 열쇠 줄(/home/quizadmin/.ssh/authorized_keys · 공개 열쇠만):
  command="/usr/bin/node /srv/quizdojang/current/admin/dist/agentRecv.js",no-port-forwarding,no-pty,no-agent-forwarding,no-X11-forwarding,restrict ssh-ed25519 AAAA… quiz-agent
== 설정 주소(30분 · 한 번):
  sudo -u quizadmin bash -c 'set -a; . /etc/quizdojang/admin.env; set +a; node /srv/quizdojang/current/admin/dist/setupLink.js'
T
