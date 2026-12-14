@echo off
rem Laptop: double-click before AND after web work.
rem  before = pulls the newest chunks (web-desk/newq/보낼것)
rem  after  = sends the pasted results (web-desk/newq/받은것) to the desktop
chcp 65001 >nul
cd /d "%~dp0.."
echo [1/2] 새 조각 받는 중...
git pull --rebase --autostash
if errorlevel 1 echo [X] 받기 실패 - VPN 이 켜져 있으면 끄고 다시 & pause & exit /b 1
git add web-desk/newq
git diff --cached --quiet
if not errorlevel 1 echo [끝] 보낼 새 결과 없음 - 조각은 최신입니다 & pause & exit /b 0
echo [2/2] 결과 보내는 중...
git commit -q -m "web results (laptop)"
git push
if errorlevel 1 echo [X] 보내기 실패 - VPN 이 켜져 있으면 끄고 다시 & pause & exit /b 1
echo [끝] 결과를 보냈습니다
pause
