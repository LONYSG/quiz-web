# =============================================================================
# ★★★ R147 2부 2-6 — 데스크탑 일꾼(QuizAgent · 로그인된 화면 세션 · 1분마다) — docs/32 · docs/28
#   원칙: 서버 PC 는 데스크탑으로 들어가는 열쇠를 갖지 않는다 → 데스크탑이 스스로 알리고 스스로 할 일을 가져간다(끌어가기)
#   ① 상태(켜진 지 · 메모리 · 디스크 · WSL DB · 세 창 · events.log 끝 30줄 · gpt 줄)를 서버 PC 로 보낸다
#   ② 서버 PC 에 쌓인 할 일을 받아 실행하고 결과는 다음 번에 돌려보낸다
#   할 수 있는 일(이름 고정): shutdown · restart · open Main|Gen|Verify · close Main|Gen|Verify — 그 밖은 버리고 그렇게 알린다
#   길(tmp\main-remote\agent.json):
#     {"mode":"ssh","host":"quizdojang-lan","user":"quizadmin","key":"C:\\Users\\pcj\\.ssh\\quiz_agent_ed25519"}  ← 이 일만 하는 열쇠(서버는 command= 로 묶음)
#     {"mode":"local","dataDir":"tmp\\r147\\agent-data","dry":true}                                                ← 시험(받는 쪽 = 이 PC 의 admin/dist/agentRecv.js · 끄기 · 다시 시작은 글자만)
#   등록: powershell -File scripts\main-remote.ps1 -RegisterAgent   (한 번 · 설계 창)
# =============================================================================
param([switch]$Once)
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$dir = Join-Path $repo 'tmp\main-remote'
New-Item -ItemType Directory -Force $dir | Out-Null
$cfgFile = Join-Path $dir 'agent.json'
$resFile = Join-Path $dir 'agent-results.json'
$alog = Join-Path $dir 'agent.log'
function Log([string]$m) { Add-Content -Encoding UTF8 $alog "$(Get-Date -Format s) $m" }
if (-not (Test-Path $cfgFile)) { Log '설정 없음(agent.json) — 쉰다'; return }
$cfg = Get-Content $cfgFile -Raw -Encoding UTF8 | ConvertFrom-Json
$KNOWN = @('shutdown', 'restart', 'open Main', 'open Gen', 'open Verify', 'close Main', 'close Gen', 'close Verify')

function Get-Win([string]$w) {
  $f = Join-Path $dir "state-$w.json"
  if (-not (Test-Path $f)) { return @{ name = $w; alive = $false } }
  try { $s = Get-Content $f -Raw -Encoding UTF8 | ConvertFrom-Json } catch { return @{ name = $w; alive = $false } }
  $p = Get-Process -Id $s.pid -ErrorAction SilentlyContinue
  $alive = [bool]($p -and $p.ProcessName -eq 'powershell' -and [math]::Abs(($p.StartTime - [datetime]$s.started).TotalSeconds) -lt 5)
  return @{ name = $w; alive = $alive; since = "$($s.started)" }
}

# ── ① 상태
$os = Get-CimInstance Win32_OperatingSystem
$disk = Get-CimInstance Win32_LogicalDisk -Filter "DeviceID='C:'"
$db = ''
try { $db = (& wsl.exe -e sh -c "docker ps --filter name=quiz-web-db --format '{{.Status}}' 2>/dev/null | head -1" | Out-String).Trim() } catch { $db = '?' }
$ev = Join-Path $dir 'events.log'
# 맨 글자로(Get-Content 의 줄은 PSPath 같은 덧붙은 속성을 달고 와 ConvertTo-Json 이 그것까지 펼친다 — 잰 값 137MB)
$events = @(); if (Test-Path $ev) { $events = @(Get-Content $ev -Encoding UTF8 -Tail 30 | ForEach-Object { $t = [string]$_; if ($t.Length -gt 300) { $t.Substring(0, 300) } else { $t } }) }
$gpt = ''
$gq = Join-Path $dir 'gpt-queue.txt'
if (Test-Path $gq) { $gpt = "대기 $(@(Get-Content $gq -Encoding UTF8 | Where-Object { $_.Trim() }).Count)줄" }
$status = [ordered]@{
  uptimeSec  = [int]((Get-Date) - $os.LastBootUpTime).TotalSeconds
  memUsedPct = [int](100 - 100 * $os.FreePhysicalMemory / $os.TotalVisibleMemorySize)
  diskFreeGb = [int]($disk.FreeSpace / 1GB)
  db         = $(if ($db -match 'healthy') { 'healthy' } elseif ($db) { $db.Substring(0, [Math]::Min(40, $db.Length)) } else { '꺼짐' })
  windows    = @((Get-Win 'Main'), (Get-Win 'Gen'), (Get-Win 'Verify'))
  events     = $events
  gpt        = $gpt
}
# 결과는 글 그대로 붙인다(PowerShell 5 의 ConvertFrom-Json → ConvertTo-Json 은 배열을 한 겹 더 싸서 받는 쪽이 못 읽었다 — 시험에서 "가져감"에 멈춤)
$resultsJson = '[]'
if (Test-Path $resFile) { $t = (Get-Content $resFile -Raw -Encoding UTF8).Trim(); if ($t.StartsWith('[')) { $resultsJson = $t } elseif ($t.StartsWith('{')) { $resultsJson = "[$t]" } }
$msg = '{"status":' + ($status | ConvertTo-Json -Depth 6 -Compress) + ',"results":' + $resultsJson + '}'

# ── 보내고 받기(한글이 ? 로 깨지지 않게 파이프 · 출력 모두 UTF-8)
$OutputEncoding = [Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
$out = ''
try {
  if ($cfg.mode -eq 'local') {
    $env:ADMIN_DATA_DIR = (Join-Path $repo $cfg.dataDir)
    $out = ($msg | & node (Join-Path $repo 'admin\dist\agentRecv.js') | Out-String).Trim()
  } else {
    $out = ($msg | & ssh.exe -i $cfg.key -o BatchMode=yes -o ConnectTimeout=10 "$($cfg.user)@$($cfg.host)" | Out-String).Trim()
  }
  if (Test-Path $resFile) { Remove-Item $resFile -Force }
} catch {
  Log "보내기 실패: $($_.Exception.Message)"
  return
}
$jobs = @(); if ($out -and $out -ne '[]') { try { $jobs = @(($out | ConvertFrom-Json) | Where-Object { $_ -and $_.id }) } catch { Log "받은 것이 JSON 아님: $($out.Substring(0, [Math]::Min(80, $out.Length)))"; $jobs = @() } }

# ── ② 할 일
$done = @()
foreach ($j in $jobs) {
  $name = "$($j.name)"
  if ($KNOWN -notcontains $name) { $done += @{ id = $j.id; ok = 'dropped'; text = '모르는 일 이름 — 버림' }; Log "버림: $name"; continue }
  try {
    switch -Regex ($name) {
      '^open (Main|Gen|Verify)$' {
        $w = $Matches[1]; $s = Get-Win $w
        if ($s.alive) { $done += @{ id = $j.id; ok = $true; text = '이미 떠 있음' } }
        else { & schtasks.exe /run /tn "Quiz$w" | Out-Null; $done += @{ id = $j.id; ok = $true; text = "Quiz$w 띄움" } }
      }
      '^close (Main|Gen|Verify)$' {
        $w = $Matches[1]
        $t = (& powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'main-remote.ps1') -Stop -Window $w | Out-String).Trim()
        $done += @{ id = $j.id; ok = $true; text = $t }
      }
      '^shutdown$' {
        if ($cfg.dry) { $done += @{ id = $j.id; ok = $true; text = '(시험) shutdown.exe /s /t 60 /c 관리 페이지에서 끔' } }
        else { & shutdown.exe /s /t 60 /c '관리 페이지에서 끔'; $done += @{ id = $j.id; ok = $true; text = '1분 뒤 꺼짐' } }
      }
      '^restart$' {
        if ($cfg.dry) { $done += @{ id = $j.id; ok = $true; text = '(시험) shutdown.exe /r /t 60 /c 관리 페이지에서 다시 시작' } }
        else { & shutdown.exe /r /t 60 /c '관리 페이지에서 다시 시작'; $done += @{ id = $j.id; ok = $true; text = '1분 뒤 다시 시작' } }
      }
    }
    Log "함: $name"
  } catch {
    $done += @{ id = $j.id; ok = $false; text = "$($_.Exception.Message)".Substring(0, [Math]::Min(200, "$($_.Exception.Message)".Length)) }
    Log "실패: $name — $($_.Exception.Message)"
  }
}
if ($done.Count) {
  ConvertTo-Json -InputObject @($done) -Depth 4 -Compress | Set-Content -Encoding UTF8 $resFile
  # 결과는 곧바로 한 번 더 보낸다(다음 1분을 기다리지 않게)
  if (-not $Once) { & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $PSCommandPath -Once | Out-Null }
}
