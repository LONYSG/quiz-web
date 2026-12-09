#!/bin/bash
# desktop-ps.sh <ps1 파일> — 작업 노트북에서 데스크탑(ssh desktop)으로 PowerShell 스크립트를 보내 돌린다.
#   따옴표 · 한글이 ssh → cmd → powershell 을 거치며 깨지지 않게 UTF-16 으로 인코딩해 보낸다(2026-12-09).
#   예) echo 'powershell -File C:\work\quiz-web\scripts\main-remote.ps1 -Status' > x.ps1 && scripts/desktop-ps.sh x.ps1
#   ~/.ssh/config 의 Host desktop 이 있어야 한다(docs/28 "원격").
enc=$( (printf '%s\n' '[Console]::OutputEncoding=[Text.Encoding]::UTF8; $ProgressPreference="SilentlyContinue"'; cat "$1") | iconv -f UTF-8 -t UTF-16LE | base64 -w0)
ssh -o ConnectTimeout=15 -o BatchMode=yes desktop "powershell -NoProfile -NonInteractive -ExecutionPolicy Bypass -EncodedCommand $enc" 2>&1 | grep -v "^#< CLIXML" | sed 's/<Objs.*$//'
