#!/usr/bin/env bash
# 서버 노트북 — 비밀 파일 제자리에 · DB 비밀번호 맞춤 · systemd 유닛 · 게임 서버 켜기(터널은 START_TUNNEL=1 일 때만).
# 쓰는 법: ssh quizdojang 'sudo bash -s' < ops/server/05-services.sh      ★ 비밀값은 화면에 찍지 않는다.
set -euo pipefail
log() { echo "[svc $(date +%H:%M:%S)] $*"; }
BASE=/srv/quizdojang; IN=/home/quizdojang/incoming; ENVF=$BASE/shared/.env

if [ -f $IN/env ]; then
  install -o quiz -g quiz -m 600 $IN/env $ENVF; shred -u $IN/env; log ".env 제자리에(600 · 주인 quiz)"
fi
[ -f $ENVF ] || { echo ".env 가 아직 없다 — $IN/env 로 올려 주세요"; exit 1; }
# 줄 끝의 윈도우 줄바꿈(CR) 없애기
sed -i 's/\r$//' $ENVF

# DATABASE_URL 의 계정 비밀번호를 DB 에 맞춘다(값은 찍지 않는다)
DBINFO=$(sudo -u quiz env ENVF=$ENVF node -e '
  process.loadEnvFile(process.env.ENVF); const u = new URL(process.env.DATABASE_URL);
  console.log([u.username, u.hostname, u.port || "5432", u.pathname.slice(1), decodeURIComponent(u.password)].join("\t"));')
IFS=$'\t' read -r DBU DBH DBP DBN DBPW <<<"$DBINFO"
log "DATABASE_URL → 계정 $DBU · $DBH:$DBP/$DBN"
[ "$DBU" = quiz ] && [ "$DBP" = 5434 ] && [ "$DBN" = quizweb ] || { echo "DATABASE_URL 이 예상(quiz · 5434 · quizweb)과 다르다 — 멈춤"; exit 1; }
sudo -u postgres psql -p 5434 -q -v ON_ERROR_STOP=1 -v pw="$DBPW" <<'SQL' >/dev/null
alter role quiz password :'pw';
SQL
unset DBPW DBINFO
sudo -u quiz env ENVF=$ENVF node -e '
  process.loadEnvFile(process.env.ENVF); const { Client } = require("/srv/quizdojang/current/node_modules/pg");
  const c = new Client({ connectionString: process.env.DATABASE_URL }); c.connect().then(() => c.query("select count(*) n from questions where is_active")).then(r => { console.log("[svc] 앱 계정으로 DB 접속 OK · 활성 문제", r.rows[0].n); return c.end(); }).catch(e => { console.error("[svc] DB 접속 실패:", e.message); process.exit(1); });' 2>&1 || true

# 터널 열쇠
mkdir -p /etc/cloudflared; chmod 700 /etc/cloudflared
for f in $IN/*.json; do [ -f "$f" ] && { install -o root -g root -m 600 "$f" /etc/cloudflared/; shred -u "$f"; log "터널 열쇠 제자리에"; }; done
TJSON=$(ls /etc/cloudflared/*.json 2>/dev/null | head -1 || true)
if [ -n "$TJSON" ]; then
  TID=$(basename "$TJSON" .json)
  cat > /etc/cloudflared/config.yml <<C
tunnel: $TID
credentials-file: $TJSON
ingress:
  - hostname: quizdojang.com
    service: http://127.0.0.1:3000
    originRequest:
      httpHostHeader: quizdojang.com
  - hostname: www.quizdojang.com
    service: http://127.0.0.1:3000
    originRequest:
      httpHostHeader: www.quizdojang.com
  - hostname: beta.quizdojang.com
    service: http://127.0.0.1:3000
    originRequest:
      httpHostHeader: beta.quizdojang.com
  - service: http_status:404
C
  chmod 600 /etc/cloudflared/config.yml
fi

cat > /etc/systemd/system/quizdojang.service <<'C'
[Unit]
Description=quizdojang game server
After=network-online.target postgresql.service
Wants=network-online.target
Requires=postgresql.service

[Service]
User=quiz
Group=quiz
WorkingDirectory=/srv/quizdojang/current
Environment=NODE_OPTIONS=--max-old-space-size=2048
Environment=NODE_ENV=production
ExecStart=/usr/bin/node server/dist/index.js
Restart=always
RestartSec=3
NoNewPrivileges=yes
ProtectSystem=full
ProtectHome=yes
PrivateTmp=yes
MemoryMax=3G
SyslogIdentifier=quizdojang

[Install]
WantedBy=multi-user.target
C
cat > /etc/systemd/system/cloudflared.service <<'C'
[Unit]
Description=cloudflared tunnel (quizdojang.com)
After=network-online.target quizdojang.service
Wants=network-online.target

[Service]
ExecStart=/usr/bin/cloudflared --no-autoupdate --config /etc/cloudflared/config.yml tunnel run
Restart=always
RestartSec=5
SyslogIdentifier=cloudflared

[Install]
WantedBy=multi-user.target
C
# ── (12-01 더함) 게임 서버 권한 더 조이기 — systemd-analyze security 8.4 → 3.1
mkdir -p /etc/systemd/system/quizdojang.service.d
cat > /etc/systemd/system/quizdojang.service.d/10-harden.conf <<'C'
[Service]
PrivateDevices=yes
ProtectKernelTunables=yes
ProtectKernelModules=yes
ProtectKernelLogs=yes
ProtectControlGroups=yes
ProtectClock=yes
ProtectHostname=yes
RestrictSUIDSGID=yes
RestrictRealtime=yes
RestrictNamespaces=yes
LockPersonality=yes
RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX
CapabilityBoundingSet=
AmbientCapabilities=
SystemCallArchitectures=native
UMask=0077
C
systemctl daemon-reload
[ -L $BASE/current ] || ln -sfn "$(cat $BASE/.last-built)" $BASE/current
systemctl enable quizdojang >/dev/null 2>&1
systemctl restart quizdojang
for i in $(seq 1 30); do curl -fsS -m 2 http://127.0.0.1:3000/healthz >/dev/null 2>&1 && break; sleep 1; done
log "healthz: $(curl -s -m 3 http://127.0.0.1:3000/healthz | cut -c1-160)"
if [ "${START_TUNNEL:-0}" = 1 ] && [ -n "$TJSON" ]; then
  systemctl enable cloudflared >/dev/null 2>&1; systemctl restart cloudflared; sleep 8
  log "터널: $(systemctl is-active cloudflared) · $(journalctl -u cloudflared -n 30 --no-pager | grep -c 'Registered tunnel connection') 연결"
fi
log "끝"
