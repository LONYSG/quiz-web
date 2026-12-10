# =============================================================================
# limit-watch.ps1 - usage-limit watchdog for the work windows (owner rule 2026-12-11, docs/27 section 17)
#   Scheduled task QuizWatch runs this every 15 minutes in the logged-in session.
#   For each window (Main, Gen, Verify, Design): if the window is alive and its Claude session ended on a
#   usage-limit message, close it and start it again with a fixed "resume" prompt. While the limit is still on,
#   the new session stops at once (no cost) and is retried 30 minutes later - so work resumes by itself within
#   about half an hour after the 5-hour or weekly limit resets. Nothing is done for windows that are working,
#   finished, or closed.
#   ASCII only on purpose (Windows PowerShell 5 reads BOM-less scripts as ANSI). Korean prompt texts live in
#   scripts\limit-watch\resume-<Window>.txt (UTF-8, one line, no quotes).
#   Register:  powershell -File scripts\limit-watch.ps1 -Register      Dry run: -DryRun      Log: tmp\main-remote\limit-watch.log
# =============================================================================
param([switch]$Register, [switch]$DryRun)
$repo = Split-Path -Parent $PSScriptRoot
$dir = Join-Path $repo 'tmp\main-remote'
$ev = Join-Path $dir 'events.log'
$log = Join-Path $dir 'limit-watch.log'
$stFile = Join-Path $dir 'limit-watch-state.json'
$proj = Join-Path $env:USERPROFILE '.claude\projects\C--work-quiz-web'
$LIMIT = '(hit your [^"]{0,24}limit|usage limit|limit reached|limit exceeded|rate.limit|out of extra usage|quota exceeded)'
$RETRY_MIN = 30   # wait this long between retries of the same window
$QUIET_MIN = 8    # the session file must be untouched this long before we call it stopped

if ($Register) {
  $act = New-ScheduledTaskAction -Execute 'conhost.exe' -Argument "--headless powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$PSCommandPath`"" -WorkingDirectory $repo
  $who = New-ScheduledTaskPrincipal -UserId "$env:USERDOMAIN\$env:USERNAME" -LogonType Interactive -RunLevel Limited
  $trg = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(2) -RepetitionInterval (New-TimeSpan -Minutes 15)
  $logon = New-ScheduledTaskTrigger -AtLogOn -User "$env:USERDOMAIN\$env:USERNAME"
  $set = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 5) -MultipleInstances IgnoreNew
  Register-ScheduledTask -TaskName 'QuizWatch' -Action $act -Principal $who -Settings $set -Trigger @($trg, $logon) -Force | Out-Null
  'QuizWatch registered (every 15 minutes)'
  return
}

function Say([string]$m) { if ($DryRun) { $m } else { Add-Content -Encoding UTF8 $log "$(Get-Date -Format s) $m" } }
function Get-Alive([string]$w) {
  $f = Join-Path $dir "state-$w.json"
  if (-not (Test-Path $f)) { return $false }
  try { $s = Get-Content $f -Raw -Encoding UTF8 | ConvertFrom-Json } catch { return $false }
  $p = Get-Process -Id $s.pid -ErrorAction SilentlyContinue
  return [bool]($p -and $p.ProcessName -eq 'powershell')
}
# newest session id (8 hex) the window wrote to events.log, then its transcript file
function Get-SessionFile([string]$w) {
  if (-not (Test-Path $ev)) { return $null }
  $id = $null
  foreach ($l in (Get-Content $ev -Encoding UTF8 -Tail 4000)) { if ($l -match "^\S+ \[$w\] \S+ \S+ \S+ ([0-9a-f]{8}) ") { $id = $Matches[1] } }
  if (-not $id) { return $null }
  return Get-ChildItem (Join-Path $proj "$id*.jsonl") -ErrorAction SilentlyContinue | Sort-Object LastWriteTime | Select-Object -Last 1
}

$state = @{}
if (Test-Path $stFile) { try { (Get-Content $stFile -Raw -Encoding UTF8 | ConvertFrom-Json).PSObject.Properties | ForEach-Object { $state[$_.Name] = "$($_.Value)" } } catch { $state = @{} } }
$now = Get-Date
foreach ($w in @('Main', 'Gen', 'Verify', 'Design')) {
  if (-not (Get-Alive $w)) { continue }
  $f = Get-SessionFile $w
  if (-not $f) { continue }
  $quiet = ($now - $f.LastWriteTime).TotalMinutes
  if ($quiet -lt $QUIET_MIN) { continue }
  # the limit notice is one of the last entries of the transcript (an API error message, not the model's own words)
  $tail = (Get-Content $f.FullName -Encoding UTF8 -Tail 12) -join "`n"
  $hit = $false
  foreach ($line in ($tail -split "`n")) {
    # only the harness's own notice counts ("model":"<synthetic>" - e.g. "You've hit your 5-hour limit - resets 12:50am"),
    # never text that merely mentions a limit (tool output, the model's own words)
    if ($line -match '"model":\s*"<synthetic>"' -and $line -match $LIMIT) { $hit = $true }
    elseif ($line -match '"type":\s*"(user|assistant)"' -and $line -notmatch '"model":\s*"<synthetic>"' -and $line -match '"timestamp"') { $hit = $false }  # real activity after the notice
  }
  if (-not $hit) { continue }
  $last = $(if ($state.ContainsKey($w)) { [datetime]$state[$w] } else { [datetime]'2000-01-01' })
  if (($now - $last).TotalMinutes -lt $RETRY_MIN) { Say "$w limited (quiet $([int]$quiet)m) - retried $([int]($now - $last).TotalMinutes)m ago, waiting"; continue }
  $src = Join-Path $PSScriptRoot "limit-watch\resume-$w.txt"
  if (-not (Test-Path $src)) { Say "$w limited but no resume text ($src)"; continue }
  Say "$w limited (session $($f.BaseName.Substring(0,8)) quiet $([int]$quiet)m) - restarting with resume prompt"
  if ($DryRun) { continue }
  & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'main-remote.ps1') -Stop -Window $w | Out-Null
  Start-Sleep 3
  Copy-Item $src (Join-Path $dir "prompt-$w.txt") -Force
  & schtasks.exe /run /tn "Quiz$w" | Out-Null
  Add-Content -Encoding UTF8 $ev "$(Get-Date -Format s) [$w] limit-watch: restarted after usage limit"
  $state[$w] = $now.ToString('s')
  Start-Sleep 20
}
if (-not $DryRun) { $state | ConvertTo-Json -Compress | Set-Content -Encoding UTF8 $stFile }
