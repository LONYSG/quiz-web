#!/usr/bin/env bash
# 서버 노트북 — 코드 한 판을 릴리스 폴더에 조립(서버는 건드리지 않는다). 쓰는 법: ssh quizdojang 'sudo REF=<커밋·태그> bash -s' < ops/server/04-release.sh
set -euo pipefail
log() { echo "[rel $(date +%H:%M:%S)] $*"; }
REF=${REF:?REF=<커밋> 필요}
BASE=/srv/quizdojang; REPO=$BASE/repo.git
mkdir -p $BASE/releases $BASE/shared /var/backups/quizdojang
chown quiz:quiz $BASE $BASE/releases $BASE/shared
Q="sudo -u quiz env HOME=$BASE npm_config_cache=$BASE/.npm"
[ -d $REPO ] || $Q git clone -q --bare https://github.com/LONYSG/quiz-web.git $REPO
$Q git -C $REPO fetch -q origin '+refs/heads/*:refs/heads/*' --tags
SHA=$($Q git -C $REPO rev-parse --short=8 "$REF^{commit}")
DIR=$BASE/releases/$(date +%Y%m%d-%H%M)-$SHA
log "커밋 $SHA → $DIR"
$Q mkdir -p $DIR
$Q git -C $REPO archive "$SHA" | $Q tar -x -C $DIR
echo "$SHA" | $Q tee $DIR/.release >/dev/null
ln -sfn $BASE/shared/.env $DIR/.env
log "npm ci"
( cd $DIR && $Q npm ci --no-audit --no-fund 2>&1 | tail -2 )
log "build"
( cd $DIR && $Q npm run build 2>&1 | grep -E "built in|error|Error" | tail -5 )
# ★★★ R147 2부 — 관리 프로그램(admin.quizdojang.com)은 따로 빌드 — 실패해도 게임 배포는 계속(경고만 · docs/32)
( cd $DIR && $Q npm run build:admin 2>&1 | grep -E "built in|error|Error" | tail -3 ) || log "★ 관리 프로그램 빌드 실패 — 게임은 그대로 올린다(관리 페이지는 앞 코드)"
[ -f $DIR/server/dist/index.js ] && [ -f $DIR/client/dist/index.html ] || { echo "빌드 결과 없음"; exit 1; }
# ★ R131 D-1 — 옛 play.mjs 의 막는 확인(R098 · D-355): 화면 묶음에 개발용 React 표시(jsxDEV)가 있으면 올리지 않는다
if grep -l jsxDEV $DIR/client/dist/assets/*.js >/dev/null 2>&1; then echo "★ 화면이 개발용으로 빌드됐다(jsxDEV) — NODE_ENV 를 확인하라 · 멈춤"; exit 1; fi
echo "$DIR" > $BASE/.last-built
log "끝 — $DIR ($(du -sh $DIR | cut -f1))"
