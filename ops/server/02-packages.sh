#!/usr/bin/env bash
# 서버 노트북 2단계 — Node 22 · PostgreSQL 18 · cloudflared (Docker 없음). 여러 번 돌려도 같은 결과.
# 쓰는 법: ssh quizdojang 'sudo bash -s' < ops/server/02-packages.sh
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive
log() { echo "[pkg $(date +%H:%M:%S)] $*"; }

if ! command -v node >/dev/null || ! node -v | grep -q '^v22\.'; then
  log "Node 22 (NodeSource)"
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash - >/dev/null
  apt-get install -y -qq nodejs >/dev/null
fi
log "node $(node -v) · npm $(npm -v)"

if ! command -v psql >/dev/null; then
  log "PostgreSQL (우분투 기본 저장소)"
  apt-get install -y -qq postgresql postgresql-contrib >/dev/null
fi
PGV=$(ls /etc/postgresql | sort -n | tail -1)
log "postgresql $PGV"
CONF=/etc/postgresql/$PGV/main/conf.d/quizdojang.conf
cat > "$CONF" <<'C'
# quizdojang — 8GB · 하드디스크 · 작은 DB (docs/25-SERVER-OPS.md 4절)
port = 5434
listen_addresses = 'localhost'
max_connections = 40
shared_buffers = 1GB
effective_cache_size = 4GB
work_mem = 16MB
maintenance_work_mem = 256MB
wal_compression = on
checkpoint_timeout = 15min
synchronous_commit = on
timezone = 'Asia/Seoul'
log_timezone = 'Asia/Seoul'
C
systemctl enable postgresql >/dev/null 2>&1
systemctl restart postgresql
sleep 3
sudo -u postgres psql -p 5434 -Atc "select 'pg ok ' || current_setting('server_version') || ' port ' || current_setting('port')"

if ! command -v cloudflared >/dev/null; then
  log "cloudflared (공식 .deb)"
  curl -fsSL -o /tmp/cloudflared.deb https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.deb
  dpkg -i /tmp/cloudflared.deb >/dev/null
fi
log "$(cloudflared --version | head -1)"
log "끝"

# ── (11-30 저녁 더함) DB 로그: 1초 넘는 질의 · 잠금 대기를 남긴다
cat > /etc/postgresql/$PGV/main/conf.d/20-logging.conf <<'C'
log_min_duration_statement = 1000
log_line_prefix = '%m [%p] %u@%d '
log_lock_waits = on
C
systemctl reload postgresql
