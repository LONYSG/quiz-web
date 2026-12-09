# =============================================================================
# main-remote.ps1 — 데스크탑에서 MAIN 창을 "화면에" 띄운다(2026-12-09 · 찬종 "노트북 세션에서 언제든 요청해서 실행").
#
#   설계 창(작업 노트북)이 ssh 로 예약 작업 QuizMain 을 건드리면, 그 작업이 이 스크립트를
#   **로그인된 찬종의 화면 세션**에서 돌린다 → 찬종이 데스크탑 앞에서 claude4.bat Main 을 누른 것과 같은 창이 뜬다
#   (크롬 · WSL Docker 가 평소와 똑같이 돈다 · 원격 화면으로 들어가면 그 창이 그대로 보인다).
#
#   등록(한 번 · 설계 창이 함):  powershell -File scripts\main-remote.ps1 -Register
#   시작:                        schtasks /run /tn QuizMain          (할 말은 tmp\main-remote\prompt.txt · 없으면 고정 명령)
#   상태:                        powershell -File scripts\main-remote.ps1 -Status
#   중지:                        powershell -File scripts\main-remote.ps1 -Stop
#
#   ★ 한 번에 하나만: 이미 떠 있으면 새로 띄우지 않는다(docs/16 — 라운드는 한 번에 한 세션).
#   ★ 이 스크립트는 git pull 만 하고 그 밖의 것은 건드리지 않는다. 모델 · 권한 값은 claude4.ps1 의 Main 과 같다.
# =============================================================================
param([switch]$Register, [switch]$Status, [switch]$Stop)

$repo = Split-Path -Parent $PSScriptRoot
$dir = Join-Path $repo 'tmp\main-remote'
$stateFile = Join-Path $dir 'state.json'
$promptFile = Join-Path $dir 'prompt.txt'
$taskName = 'QuizMain'
$model = 'claude-opus-5-5'
$defaultPrompt = 'ai-out/briefs/main.md 읽고 진행'
New-Item -ItemType Directory -Force $dir | Out-Null

function Get-State {
  if (-not (Test-Path $stateFile)) { return $null }
  try { $s = Get-Content $stateFile -Raw -Encoding UTF8 | ConvertFrom-Json } catch { return $null }
  $p = Get-Process -Id $s.pid -ErrorAction SilentlyContinue
  # 같은 번호를 다른 프로그램이 다시 쓴 경우를 가른다(시작 시각이 같아야 그 창이다)
  if ($p -and $p.ProcessName -eq 'powershell' -and [math]::Abs(($p.StartTime - [datetime]$s.started).TotalSeconds) -lt 5) { $s | Add-Member alive $true -Force } else { $s | Add-Member alive $false -Force }
  return $s
}

if ($Register) {
  $act = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$PSCommandPath`"" -WorkingDirectory $repo
  $who = New-ScheduledTaskPrincipal -UserId "$env:USERDOMAIN\$env:USERNAME" -LogonType Interactive -RunLevel Limited
  $set = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew
  Register-ScheduledTask -TaskName $taskName -Action $act -Principal $who -Settings $set -Force | Out-Null
  "등록됨: $taskName (로그인된 화면 세션에서 · 시간 제한 없음)"
  return
}

if ($Status) {
  $s = Get-State
  if (-not $s) { 'MAIN 창: 띄운 적 없음'; return }
  "MAIN 창: " + $(if ($s.alive) { "떠 있음(pid $($s.pid))" } else { '없음(닫혔거나 끝남)' }) + " · 시작 $($s.started) · 할 말: $($s.prompt)"
  return
}

if ($Stop) {
  $s = Get-State
  if ($s -and $s.alive) { & taskkill /PID $s.pid /T /F | Out-Null; "MAIN 창을 닫음(pid $($s.pid) 와 그 아래 프로그램)" } else { '닫을 MAIN 창이 없음' }
  return
}

# ── 여기부터가 예약 작업이 돌리는 길: 화면에 MAIN 창을 띄운다 ──
$s = Get-State
if ($s -and $s.alive) { Add-Content -Encoding UTF8 (Join-Path $dir 'launcher.log') "$(Get-Date -Format s) 이미 떠 있음(pid $($s.pid)) — 새로 띄우지 않음"; return }

$prompt = $defaultPrompt
if (Test-Path $promptFile) { $t = (Get-Content $promptFile -Raw -Encoding UTF8).Trim(); if ($t) { $prompt = $t }; Remove-Item $promptFile -Force }
if ($prompt -match "[`"'``\r\n]") { Add-Content -Encoding UTF8 (Join-Path $dir 'launcher.log') "$(Get-Date -Format s) 할 말에 따옴표 · 줄 바꿈이 있어 띄우지 않음"; return }

Set-Location $repo
# ★ DB(WSL 안 Docker)를 깨우고 붙잡아 둔다 — 원격 부팅 뒤에는 우분투 창이 없어 WSL 이 멈춰 있고(12-09 잰 것: 부팅 뒤 Stopped),
#   창 없이 두면 쉬는 동안 다시 멈춘다. 보이지 않는 `wsl -e sleep infinity` 하나가 우분투 창 노릇을 한다(이미 있으면 더 띄우지 않는다).
$keep = Get-CimInstance Win32_Process -Filter "Name='wsl.exe'" | Where-Object { $_.CommandLine -match 'sleep infinity' }
if (-not $keep) { Start-Process wsl.exe -ArgumentList @('-e', 'sleep', 'infinity') -WindowStyle Hidden }
$db = ''
for ($i = 0; $i -lt 30; $i++) {
  $db = (& wsl.exe -e sh -c "docker ps --format '{{.Names}} {{.Status}}' 2>&1 | head -3" | Out-String).Trim()
  if ($db -match 'quiz-web-db Up .*\(healthy\)') { break }
  Start-Sleep 3
}
$pull =(& git pull --rebase --autostash 2>&1 | Out-String).Trim()
$cmd = "`$host.UI.RawUI.WindowTitle = 'Main (remote)'; Set-Location '$repo'; claude --dangerously-skip-permissions --model $model --name Main '$prompt'"
$p = Start-Process powershell -ArgumentList @('-NoExit', '-ExecutionPolicy', 'Bypass', '-Command', $cmd) -WorkingDirectory $repo -PassThru
Start-Sleep -Milliseconds 800
$p.Refresh()
[pscustomobject]@{ pid = $p.Id; started = $p.StartTime.ToString('o'); prompt = $prompt } | ConvertTo-Json | Set-Content $stateFile -Encoding UTF8
Add-Content -Encoding UTF8 (Join-Path $dir 'launcher.log') "$(Get-Date -Format s) 띄움 pid $($p.Id) · 할 말: $prompt · git: $($pull -replace '\s+', ' ') · db: $($db -replace '\s+', ' ')"
