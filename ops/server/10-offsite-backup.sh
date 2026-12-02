#!/usr/bin/env bash
# 10-offsite-backup — DB 백업을 매일 Cloudflare R2 로 암호화해서 올린다 (설계 2026-12-02 · 찬종: R2 · 7일 + 주 4개 · 암호 걸기)
# 까닭: 서버 안 백업(06)은 같은 하드(2012년산)에 있어서 하드가 죽으면 같이 사라진다. 작업 PC 로 손으로 가져오는 것은 빠지는 날이 생긴다.
# 쓰는 법(작업 PC 에서): ssh quizdojang 'sudo bash -s' < ops/server/10-offsite-backup.sh
#   → 그 다음 찬종이 한 번: ssh -t quizdojang sudo quizdojang-offsite-setup   (R2 열쇠 · 암호 문구를 직접 넣는다 — 설계 창은 보지 않는다)
# 여러 번 돌려도 같은 결과. 비밀값은 이 파일에 없다(/etc/quizdojang/rclone.conf · root 만 읽음).
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "root 로"; exit 1; }
log() { echo "[offsite $(date +%H:%M:%S)] $*"; }

command -v rclone >/dev/null || { apt-get install -y -qq rclone >/dev/null; log "rclone 설치 $(rclone version | head -1)"; }
install -d -m 700 /etc/quizdojang
install -d -m 755 /var/lib/quizdojang-offsite

# ── 비밀값 넣기(찬종이 한 번 · 대화형)
cat > /usr/local/bin/quizdojang-offsite-setup <<'C'
#!/usr/bin/env bash
# R2 열쇠와 암호 문구를 묻고 /etc/quizdojang/rclone.conf 를 만든다. 다시 돌리면 덮어쓴다.
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "sudo 로 돌려 주세요"; exit 1; }
CONF=/etc/quizdojang/rclone.conf
echo "== 퀴즈도장 클라우드 백업 설정 (입력한 값은 화면에 안 나옵니다)"
read -rp  "1) 계정 ID (Account ID, 32자): " ACC; ACC=$(echo "$ACC" | tr -d ' ')
read -rp  "2) 버킷 이름 [quizdojang-backup]: " BK; BK=${BK:-quizdojang-backup}
read -rsp "3) 액세스 키 ID (Access Key ID): " AK; echo
read -rsp "4) 비밀 액세스 키 (Secret Access Key): " SK; echo
while :; do
  read -rsp "5) 암호 문구(새로 정하기 · 12자 이상 · 잃으면 클라우드 백업 못 엶): " P1; echo
  read -rsp "   한 번 더: " P2; echo
  [ "$P1" = "$P2" ] && [ ${#P1} -ge 12 ] && break; echo "   ※ 두 번이 다르거나 12자보다 짧습니다. 다시."
done
umask 077
cat > $CONF <<EOF
[r2]
type = s3
provider = Cloudflare
access_key_id = $AK
secret_access_key = $SK
endpoint = https://$ACC.r2.cloudflarestorage.com
acl = private
no_check_bucket = true

[r2c]
type = crypt
remote = r2:$BK/db
filename_encryption = off
directory_name_encryption = false
password = $(rclone obscure "$P1")
EOF
chmod 600 $CONF
echo "== 저장함. 연결 시험..."
if rclone --config $CONF lsf r2:$BK >/dev/null 2>&1; then echo "  OK 버킷에 닿음"; else echo "  ※ 버킷에 못 닿음 — 계정 ID · 버킷 이름 · 열쇠를 확인하고 다시 돌려 주세요"; exit 1; fi
echo "== 끝. 첫 업로드는 설계 창이 이어서 합니다(또는: sudo systemctl start quizdojang-offsite)"
C
chmod 755 /usr/local/bin/quizdojang-offsite-setup

# ── 올리기(매일 백업 뒤 · 다시 돌려도 빠진 것만 올림)
cat > /usr/local/bin/quizdojang-offsite <<'C'
#!/usr/bin/env bash
# 클라우드에 남길 것 = 최근 7일 하루 1개(그날 가장 늦은 것) + 일요일 것 4주. 없는 것만 올리고, 목록 밖은 지운다.
set -uo pipefail
CONF=/etc/quizdojang/rclone.conf; D=/var/backups/quizdojang; ST=/var/lib/quizdojang-offsite; L=/var/log/quizdojang-health.log
R="rclone --config $CONF --bwlimit 6M --retries 3 --low-level-retries 10"
fail() { echo "$(date '+%F %T') 클라우드 백업 실패: $*" >> $L; echo "$(date +%s) $*" > $ST/fail; echo "실패: $*" >&2; exit 1; }
[ -s $CONF ] || fail "설정 없음(quizdojang-offsite-setup 을 아직 안 돌림)"
declare -A pick
for f in $(ls $D/quizweb-*.dump 2>/dev/null | sort); do        # 이름순 = 시간순 → 같은 날은 뒤의 것이 남는다
  d=$(basename "$f" | sed -E 's/quizweb-([0-9]{8}).*/\1/'); pick[$d]=$f
done
want=()
for d in "${!pick[@]}"; do
  age=$(( ( $(date +%s) - $(date -d "$d" +%s) ) / 86400 ))
  if [ $age -lt 7 ] || { [ $age -lt 29 ] && [ "$(date -d "$d" +%u)" = 7 ]; }; then want+=("$(basename "${pick[$d]}")"); fi
done
[ ${#want[@]} -gt 0 ] || fail "올릴 백업이 없음"
have=$($R lsf r2c: 2>&1) || fail "클라우드 목록 못 읽음: $(echo "$have" | tail -1)"
up=0
for n in "${want[@]}"; do
  echo "$have" | grep -qx "$n" && continue
  out=$(nice -n 10 ionice -c3 $R copyto "$D/$n" "r2c:$n" 2>&1) || fail "$n 올리기: $(echo "$out" | tail -1)"
  up=$((up+1))
done
del=0
for n in $(echo "$have" | grep '^quizweb-.*\.dump$'); do
  printf '%s\n' "${want[@]}" | grep -qx "$n" && continue
  $R deletefile "r2c:$n" >/dev/null 2>&1 && del=$((del+1))
done
cnt=$($R lsf r2c: 2>/dev/null | grep -c '\.dump$')
rm -f $ST/fail; echo "$(date +%s) 올림 $up · 지움 $del · 클라우드 $cnt개 · 최신 $(printf '%s\n' "${want[@]}" | sort | tail -1)" > $ST/ok
cat $ST/ok
C
chmod 755 /usr/local/bin/quizdojang-offsite

cat > /etc/systemd/system/quizdojang-offsite.service <<'C'
[Unit]
Description=quizdojang DB backup upload to Cloudflare R2 (encrypted)
After=network-online.target
Wants=network-online.target
[Service]
Type=oneshot
ExecStart=/usr/local/bin/quizdojang-offsite
Nice=10
IOSchedulingClass=idle
TimeoutStartSec=1h
C
# 매일 백업이 잘 끝나면 바로 이어서 올림
install -d /etc/systemd/system/quizdojang-backup.service.d
cat > /etc/systemd/system/quizdojang-backup.service.d/20-offsite.conf <<'C'
[Unit]
OnSuccess=quizdojang-offsite.service
C
# 한 번 더(낮 13:10) — 새벽에 인터넷이 끊겼거나 손으로 뜬 백업이 있을 때 메워 줌
cat > /etc/systemd/system/quizdojang-offsite.timer <<'C'
[Unit]
Description=quizdojang offsite upload catch-up 13:10
[Timer]
OnCalendar=*-*-* 13:10:00
Persistent=true
[Install]
WantedBy=timers.target
C

# ── 상태 한 화면에 한 줄(06 이 다시 깔아도 06 에 같은 줄이 있다)
if ! grep -q quizdojang-offsite /usr/local/bin/quizdojang-status; then
  sed -i '/reboot-required/i O=/var/lib/quizdojang-offsite; if [ -f $O/fail ]; then bad "클라우드 백업 실패 · $(cut -d" " -f2- $O/fail)"; elif [ -f $O/ok ] \&\& [ $(( $(date +%s) - $(cut -d" " -f1 $O/ok) )) -lt 129600 ]; then ok "클라우드 백업 · $(cut -d" " -f2- $O/ok)"; else bad "클라우드 백업 36시간 넘게 안 됨(quizdojang-offsite)"; fi  # quizdojang-offsite' /usr/local/bin/quizdojang-status
fi

systemctl daemon-reload
systemctl enable --now quizdojang-offsite.timer >/dev/null 2>&1
log "설치 끝 · 설정 $( [ -s /etc/quizdojang/rclone.conf ] && echo 있음 || echo '없음 → 찬종: ssh -t quizdojang sudo quizdojang-offsite-setup')"
