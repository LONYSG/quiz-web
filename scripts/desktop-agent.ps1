# =============================================================================
# ★★★ R147 2부 2-6 · ★ R148 1부 B · C — 데스크탑 일꾼(QuizAgent · 로그인된 화면 세션 · 1분마다) — docs/32 · docs/28
#   원칙: 서버 PC 는 데스크탑으로 들어가는 열쇠를 갖지 않는다 → 데스크탑이 스스로 알리고 스스로 할 일을 가져간다(끌어가기)
#   ① 상태(켜진 지 · 램 · 디스크 · WSL DB · 다섯 창(Main · Gen · Verify · Design · Video — R151 D) · events.log 끝 200줄)
#      + R148: scripts/agent-collect.mjs 가 모은 것(창별 단계 · 지시서 머리 · 저장소 · 보고 요약 20 · 문항 흐름 · 할 일 · gpt 줄)
#      + 바뀌었을 때만 본문(보고 20 · 찬종-확인.md)을 서버 PC 로 보낸다
#   ② 서버 PC 에 쌓인 할 일을 받아 실행하고 결과는 곧바로 한 번 더 보낸다
#   할 수 있는 일(이름 고정 — admin/src/routes/ops.ts DESKTOP_JOBS 와 같은 글자): 아래 $KNOWN — 그 밖은 버리고 그렇게 알린다
#   창이 뜨고 꺼진 것은 events.log 에 한 줄씩 적는다(관리 페이지 기록 · 알림의 근거)
#   길(tmp\main-remote\agent.json):
#     {"mode":"ssh","host":"quizdojang-lan","user":"quizadmin","key":"C:\\Users\\pcj\\.ssh\\quiz_agent_ed25519"}  ← 이 일만 하는 열쇠(서버는 command= 로 묶음)
#     {"mode":"local","dataDir":"tmp\\r147\\agent-data","dry":true}                                                ← 시험(받는 쪽 = 이 PC 의 admin/dist/agentRecv.js · 끄기 · 다시 시작은 글자만)
#     시험만: "taskPrefix":"QuizProbe" → 창 띄우기 · 닫기를 진짜 창 대신 이름만 다른 시험 창으로(예약 작업 QuizProbe<창> → main-remote.ps1 -Probe ·
#             상태 state-Probe<창>.json — R148: 이 판을 띄운 설계 창을 건드리지 않게)
#   등록: powershell -File scripts\main-remote.ps1 -RegisterAgent   (한 번 · 설계 창)
# =============================================================================
#   ★ 시험은 -Config <tmp\r148\…\agent.json> 으로만(R148 · 12-10 15:47 사고 뒤): 진짜 설정 tmp\main-remote\agent.json 을 덮어쓰지 않는다.
#     -Config 를 주면 이 일꾼이 쓰는 파일(agent-state · agent-results · agent.log · events.log · 보낸 표시 캐시)이 모두 그 설정 파일의 폴더에 생긴다
#     (창 상태 state-*.json · 진짜 events.log 는 읽기만). -Config 로는 시험 창(taskPrefix 가 Quiz 가 아님)만 다룬다 — 아니면 일을 하지 않는다.
param([switch]$Once, [string]$Config = '')
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$dir = Join-Path $repo 'tmp\main-remote'      # 창 상태(state-*.json) · 진짜 기록을 읽는 곳
New-Item -ItemType Directory -Force $dir | Out-Null
if ($Config) {
  $cfgFile = $(if ([IO.Path]::IsPathRooted($Config)) { $Config } else { Join-Path $repo $Config })
  $wdir = Split-Path -Parent $cfgFile           # 시험: 쓰는 파일은 모두 여기
} else {
  $cfgFile = Join-Path $dir 'agent.json'
  $wdir = $dir
}
$resFile = Join-Path $wdir 'agent-results.json'
$alog = Join-Path $wdir 'agent.log'
$ev = Join-Path $wdir 'events.log'
$evRead = Join-Path $dir 'events.log'
function Log([string]$m) { Add-Content -Encoding UTF8 $alog "$(Get-Date -Format s) $m" }
function Ev([string]$w, [string]$m) { Add-Content -Encoding UTF8 $ev "$(Get-Date -Format s) [$w] $m" }
if (-not (Test-Path $cfgFile)) { Log '설정 없음(agent.json) — 쉰다'; return }
$cfg = Get-Content $cfgFile -Raw -Encoding UTF8 | ConvertFrom-Json
$prefix = $(if ($cfg.taskPrefix) { "$($cfg.taskPrefix)" } else { 'Quiz' })
$probe = ($prefix -ne 'Quiz')
if ($Config -and -not $probe) { Log '-Config 시험 설정인데 taskPrefix 가 시험 이름이 아님 — 진짜 창을 건드릴 수 있어 쉰다'; return }
if ((-not $Config) -and $probe) { Log '진짜 설정(tmp\main-remote\agent.json)에 시험 taskPrefix 가 들어 있음 — 쉰다(시험은 -Config 로)'; return }
if ($Config) { $env:AGENT_COLLECT_CACHE = (Join-Path $wdir 'collect-cache.json') }
# ★ R149 E-2 (V132 0부 §5-4) — -Config(시험)로 불렸거나 시험 창이면 끄기 · 다시 시작은 설정의 dry 값과 상관없이 글자만(시험 설정에 dry 를 빠뜨려도 진짜 shutdown.exe 가 돌지 않게)
$dry = ([bool]$Config) -or $probe -or [bool]$cfg.dry
$dryWhy = $(if ($Config -and -not $cfg.dry) { ' · -Config 라 dry 강제' } else { '' })
$ALL = @('Main', 'Gen', 'Verify', 'Design', 'Video')   # R151 D — Video = 영상 창(QuizVideo → video-wt.bat → main-remote.ps1 -Window Video · 이어 하기 없음)
$KNOWN = @('shutdown', 'restart') + ($ALL | ForEach-Object { "open $_" }) + ($ALL | ForEach-Object { "close $_" }) + (@('Main', 'Gen', 'Verify') | ForEach-Object { "open $_ resume" })
# "이어 하기"(R148 C-4) — 고정 글(따옴표 · 줄 바꿈 없음 — main-remote.ps1 이 그런 글은 거절한다)
$RESUME = 'ai-out/briefs/{0}.md 읽고 이어서 진행 — 앞 창이 꺼졌다. 끝난 것은 두고 남은 것만 한다(git log · ai-out 보고 · tmp 기록 · events.log 로 어디까지 했는지 먼저 본다)'

# 같은 창 이름(--name <창>)으로 도는 claude 수 — 창이 둘 뜨지 않았는지(R148 C-2)
$script:claudeLines = $null
function Count-Claude([string]$w) {
  if ($null -eq $script:claudeLines) { $script:claudeLines = @(Get-CimInstance Win32_Process -Filter "Name='claude.exe'" | ForEach-Object { "$($_.CommandLine)" }) }
  return @($script:claudeLines | Where-Object { $_ -match "--name $w(\s|$)" }).Count
}
function Get-Win([string]$w) {
  $f = Join-Path $dir "state-$w.json"
  $procs = $(if ($w -like 'Probe*') { 0 } else { Count-Claude $w })
  if (-not (Test-Path $f)) { return @{ name = $w; alive = $false; procs = $procs } }
  try { $s = Get-Content $f -Raw -Encoding UTF8 | ConvertFrom-Json } catch { return @{ name = $w; alive = $false; procs = $procs } }
  $p = Get-Process -Id $s.pid -ErrorAction SilentlyContinue
  $alive = [bool]($p -and $p.ProcessName -eq 'powershell' -and [math]::Abs(($p.StartTime - [datetime]$s.started).TotalSeconds) -lt 5)
  return @{ name = $w; alive = $alive; since = "$($s.started)"; procs = $procs }
}

# ── ① 상태
$os = Get-CimInstance Win32_OperatingSystem
$disk = Get-CimInstance Win32_LogicalDisk -Filter "DeviceID='C:'"
$db = ''
try { $db = (& wsl.exe -e sh -c "docker ps --filter name=quiz-web-db --format '{{.Status}}' 2>/dev/null | head -1" | Out-String).Trim() } catch { $db = '?' }
# 시험(-Config · 시험 창)이면 시험 창(state-Probe<창>.json)을 본다 — 이름은 그대로(Main …) · 진짜 창 파일은 읽지 않는다(R149 A-2 시험)
$wins = @($ALL | ForEach-Object { if ($probe) { $x = Get-Win "Probe$_"; $x.name = $_; $x } else { Get-Win $_ } })
# ★★★ R149 A-2 — 창이 든 터미널 프로세스(WindowsTerminal) 번호 · 시작 시각을 매분 적어 두고, 창이 꺼지면 "무엇이 끝났나"를 events.log 같은 줄에 남긴다
#   (12-10 15:47 세 창이 함께 꺼졌을 때 무엇이 터미널을 끝냈는지 기록이 없었다 · 시스템 설정(감사 정책)은 바꾸지 않는다 — 가벼운 것만)
#   까닭 = 터미널 프로세스가 끝났나(같이 든 다른 창) / 그대로인데 창 안 프로그램만 끝났나 · 끝난 때 어림(지난 확인 ~ 지금) ·
#          그 사이 새로 뜬 프로세스 이름(아직 살아 있는 것 — 금방 끝난 것은 안 보인다) · 그 사이 응용 프로그램 오류 기록(Application 로그 오류 · 1000 이면 앱 이름)
function Get-TermOf([string]$w) {
  $f = Join-Path $dir "state-$(if ($probe) { "Probe$w" } else { $w }).json"
  try { $s = Get-Content $f -Raw -Encoding UTF8 | ConvertFrom-Json } catch { return $null }
  $c = Get-CimInstance Win32_Process -Filter "ProcessId=$([int]$s.pid)" -ErrorAction SilentlyContinue
  if (-not $c) { return $null }
  $t = Get-Process -Id $c.ParentProcessId -ErrorAction SilentlyContinue
  if ($t -and $t.ProcessName -eq 'WindowsTerminal') { return @{ wt = $t.Id; wtStart = $t.StartTime.ToString('o') } }
  return $null
}
function Get-GoneWhy([string]$w, $p, $prevAll, $prevAt, [datetime]$nowAt) {
  $parts = @()
  if ($p.wt) {
    $tp = Get-Process -Id ([int]$p.wt) -ErrorAction SilentlyContinue
    $same = [bool]($tp -and $tp.ProcessName -eq 'WindowsTerminal' -and $p.wtStart -and [math]::Abs(($tp.StartTime - [datetime]$p.wtStart).TotalSeconds) -lt 5)
    if ($same) { $parts += "터미널 그대로(pid $($p.wt)) — 창 안 프로그램만 끝남" }
    else {
      $with = @($prevAll.Keys | Where-Object { $_ -ne $w -and $prevAll[$_].alive -and "$($prevAll[$_].wt)" -eq "$($p.wt)" })
      $parts += "터미널 프로세스 끝남(pid $($p.wt)$(if ($with.Count) { ' · 같이 든 창 ' + ($with -join '·') }))"
    }
  } else { $parts += '터미널 번호 모름' }
  if ($prevAt) {
    $parts += "끝난 때 $($prevAt.ToString('HH:mm:ss'))~$($nowAt.ToString('HH:mm:ss'))"
    $new = @(Get-CimInstance Win32_Process | Where-Object { $_.CreationDate -gt $prevAt } | Group-Object Name | Sort-Object Count -Descending | Select-Object -First 6 | ForEach-Object { if ($_.Count -gt 1) { "$($_.Name)×$($_.Count)" } else { $_.Name } })
    $parts += "그 사이 새로 뜬 것 $(if ($new.Count) { $new -join ', ' } else { '없음' })"
    $errs = @()
    try { $errs = @(Get-WinEvent -FilterHashtable @{ LogName = 'Application'; Level = @(1, 2); StartTime = $prevAt; EndTime = $nowAt } -MaxEvents 4 -ErrorAction Stop | ForEach-Object { "$($_.ProviderName) $($_.Id)$(if ($_.Id -eq 1000 -and $_.Properties.Count) { '(' + $_.Properties[0].Value + ')' })" }) } catch { $errs = @() }
    $parts += "오류 기록 $(if ($errs.Count) { $errs -join ', ' } else { '없음' })"
  }
  return ' · 까닭: ' + ($parts -join ' · ')
}
# 창이 뜨고 꺼진 것 — 지난번(agent-state.json)과 견줘 events.log 에 한 줄
$stFile = Join-Path $wdir 'agent-state.json'
$prev = @{}; $prevAt = $null
if (Test-Path $stFile) {
  try {
    (Get-Content $stFile -Raw -Encoding UTF8 | ConvertFrom-Json).PSObject.Properties | ForEach-Object {
      if ($_.Name -eq '_at') { $prevAt = [datetime]$_.Value }
      elseif ($_.Value -is [bool]) { $prev[$_.Name] = @{ alive = $_.Value } }   # R148 까지의 꼴(창 = 참/거짓)
      else { $prev[$_.Name] = @{ alive = [bool]$_.Value.alive; wt = $_.Value.wt; wtStart = $_.Value.wtStart } }
    }
  } catch { $prev = @{} }
}
$nowAt = Get-Date
$now = [ordered]@{ _at = $nowAt.ToString('o') }
foreach ($w in $wins) {
  $t = $(if ($w.alive) { Get-TermOf $w.name } else { $null })
  $now[$w.name] = @{ alive = [bool]$w.alive; wt = $(if ($t) { $t.wt } else { $null }); wtStart = $(if ($t) { $t.wtStart } else { $null }) }
  if ($prev.ContainsKey($w.name) -and $prev[$w.name].alive -ne [bool]$w.alive) {
    if ($w.alive) { Ev $w.name "창 뜸 · claude $($w.procs)개$(if ($t) { " · 터미널 pid $($t.wt)" })" }
    else { $why = ''; try { $why = Get-GoneWhy $w.name $prev[$w.name] $prev $prevAt $nowAt } catch { $why = " · 까닭: 재기 실패 $($_.Exception.Message)" }; Ev $w.name "창 꺼짐$why" }
  }
}
$now | ConvertTo-Json -Compress -Depth 4 | Set-Content -Encoding UTF8 $stFile
# 맨 글자로(Get-Content 의 줄은 PSPath 같은 덧붙은 속성을 달고 와 ConvertTo-Json 이 그것까지 펼친다 — 잰 값 137MB)
$events = @(); if (Test-Path $evRead) { $events = @(Get-Content $evRead -Encoding UTF8 -Tail 200 | ForEach-Object { $t = [string]$_; if ($t.Length -gt 300) { $t.Substring(0, 300) } else { $t } }) }
$gpt = ''
$gq = Join-Path $dir 'gpt-queue.txt'
if (Test-Path $gq) { $gpt = "대기 $(@(Get-Content $gq -Encoding UTF8 | Where-Object { $_.Trim() }).Count)줄" }
$status = [ordered]@{
  uptimeSec  = [int]((Get-Date) - $os.LastBootUpTime).TotalSeconds
  memUsedPct = [int](100 - 100 * $os.FreePhysicalMemory / $os.TotalVisibleMemorySize)
  memUsedGb  = [math]::Round(($os.TotalVisibleMemorySize - $os.FreePhysicalMemory) / 1MB, 1)
  memTotalGb = [math]::Round($os.TotalVisibleMemorySize / 1MB)
  diskFreeGb = [int]($disk.FreeSpace / 1GB)
  db         = $(if ($db -match 'healthy') { 'healthy' } elseif ($db) { $db.Substring(0, [Math]::Min(40, $db.Length)) } else { '꺼짐' })
  windows    = $wins
  events     = $events
  gpt        = $gpt
}

# ── R148: 작업 화면에 보낼 것(node · 읽기만) — 실패해도 상태는 보낸다
$OutputEncoding = [Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
$workJson = 'null'; $bodiesJson = 'null'
try {
  $c = (& node (Join-Path $repo 'scripts\agent-collect.mjs') | Out-String).Trim()
  if ($c.StartsWith('{"extra":')) {
    # {"extra":X,"bodies":Y} 를 글 그대로 나눈다(PowerShell 5 의 JSON 다시 쓰기는 배열을 한 겹 더 싸고 느리다) — 글 안의 따옴표는 \" 라 이 표시가 글 안에 나오지 않는다
    $i = $c.LastIndexOf(',"bodies":')
    if ($i -gt 0) { $workJson = $c.Substring(9, $i - 9); $bodiesJson = $c.Substring($i + 10, $c.Length - $i - 11) }
  }
} catch { Log "모으기 실패: $($_.Exception.Message)" }

# 결과는 글 그대로 붙인다(PowerShell 5 의 ConvertFrom-Json → ConvertTo-Json 은 배열을 한 겹 더 싸서 받는 쪽이 못 읽었다 — 시험에서 "가져감"에 멈춤)
$resultsJson = '[]'
if (Test-Path $resFile) { $t = (Get-Content $resFile -Raw -Encoding UTF8).Trim(); if ($t.StartsWith('[')) { $resultsJson = $t } elseif ($t.StartsWith('{')) { $resultsJson = "[$t]" } }
$msg = '{"status":' + ($status | ConvertTo-Json -Depth 6 -Compress) + ',"work":' + $workJson + ',"bodies":' + $bodiesJson + ',"results":' + $resultsJson + '}'

# ── 보내고 받기
#   ★ R148 끝(12-10 23:06 잰 것): PowerShell 5 는 글을 바깥 프로그램으로 파이프할 때 맨 앞에 BOM(EF BB BF)을 붙인다($OutputEncoding 을 BOM 없는 UTF-8 로 둬도)
#     → 실 서버의 받는 쪽(287b2a45 — BOM 을 떼지 않음)이 "JSON 아님"(종료 코드 65)으로 거절했다. 예전 일꾼은 종료 코드를 보지 않아 조용히 지나갔다.
#     → 파이프를 쓰지 않는다: 보낼 글을 BOM 없는 UTF-8 파일로 쓰고 그 파일을 표준 입력으로(Start-Process -RedirectStandardInput) — 받는 글도 파일로.
$out = ''
$inF = Join-Path $wdir 'agent-send.tmp'; $outF = Join-Path $wdir 'agent-recv.tmp'; $errF = Join-Path $wdir 'agent-err.tmp'
try {
  [IO.File]::WriteAllText($inF, $msg, [Text.UTF8Encoding]::new($false))
  if ($cfg.mode -eq 'local') {
    $env:ADMIN_DATA_DIR = (Join-Path $repo $cfg.dataDir)
    $exe = (Get-Command node).Source
    $argv = @('"' + (Join-Path $repo 'admin\dist\agentRecv.js') + '"')
  } else {
    $exe = (Get-Command ssh.exe).Source
    $argv = @('-T', '-i', ('"' + $cfg.key + '"'), '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=10', "$($cfg.user)@$($cfg.host)")
  }
  $send = {
    $p = Start-Process -FilePath $exe -ArgumentList $argv -RedirectStandardInput $inF -RedirectStandardOutput $outF -RedirectStandardError $errF -NoNewWindow -Wait -PassThru
    $e = ''; if (Test-Path $errF) { $e = ([IO.File]::ReadAllText($errF)).Trim() -replace '\s+', ' ' }
    @{ code = $p.ExitCode; out = ([IO.File]::ReadAllText($outF, [Text.UTF8Encoding]::new($false))).Trim(); err = $e }
  }
  $r = & $send
  # 실 서버가 아직 R148 앞(받는 쪽 한도 64KB · work · bodies 모름)이면 "너무 큼" → 상태 · 결과만(옛 꼴) 다시 보낸다 — 실 반영 전에도 관리 페이지의 데스크탑 상태가 멈추지 않게
  if ($r.code -ne 0 -and $r.err -match '너무 큼') {
    $bodiesJson = 'null'
    $msg = '{"status":' + ($status | ConvertTo-Json -Depth 6 -Compress) + ',"results":' + $resultsJson + '}'
    [IO.File]::WriteAllText($inF, $msg, [Text.UTF8Encoding]::new($false))
    $r = & $send
  }
  $out = $r.out
  if ($r.code -ne 0) { throw "받는 쪽 종료 코드 $($r.code) $($r.err.Substring(0, [Math]::Min(120, $r.err.Length)))" }
  if (Test-Path $resFile) { Remove-Item $resFile -Force }
  # 본문을 보냈으면 그제야 "보냈다" 표시(보내다 실패하면 다음 번에 다시 보낸다)
  if ($bodiesJson -ne 'null' -and $workJson -match '"bodiesHash":"([0-9a-f]{1,16})"') { & node (Join-Path $repo 'scripts\agent-collect.mjs') --sent $Matches[1] | Out-Null }
} catch {
  Log "보내기 실패: $($_.Exception.Message)"
  return
} finally {
  foreach ($f in @($inF, $outF, $errF)) { if (Test-Path $f) { Remove-Item $f -Force -ErrorAction SilentlyContinue } }
}
$jobs = @(); if ($out -and $out -ne '[]') { try { $jobs = @(($out | ConvertFrom-Json) | Where-Object { $_ -and $_.id }) } catch { Log "받은 것이 JSON 아님: $($out.Substring(0, [Math]::Min(80, $out.Length)))"; $jobs = @() } }

# ── ② 할 일
$done = @()
foreach ($j in $jobs) {
  $name = "$($j.name)"
  if ($KNOWN -notcontains $name) { $done += @{ id = $j.id; ok = 'dropped'; text = '모르는 일 이름 — 버림' }; Log "버림: $name"; Ev 'Agent' "모르는 일 버림: $($name.Substring(0, [Math]::Min(40, $name.Length)))"; continue }
  try {
    if ($name -match '^open (Main|Gen|Verify|Design|Video)( resume)?$') {
      $w = $Matches[1]; $resume = [bool]$Matches[2]
      # 시험(taskPrefix 가 Quiz 가 아님) = 이름만 다른 시험 창(main-remote.ps1 -Probe · state-Probe<창>.json) — 진짜 창 · 할 말 파일을 건드리지 않는다
      $sw = $(if ($probe) { "Probe$w" } else { $w })
      $s = Get-Win $sw
      if ($s.alive -or ((-not $probe) -and $s.procs -gt 0)) {
        $done += @{ id = $j.id; ok = $true; text = '이미 떠 있음 — 새로 띄우지 않음' }; Ev $w '띄우기 요청 — 이미 떠 있어 그대로 둠'
      } else {
        if ($resume -and -not $probe) { ($RESUME -f $w.ToLower()) | Set-Content -Encoding UTF8 (Join-Path $dir "prompt-$w.txt") }
        & schtasks.exe /run /tn "$prefix$w" | Out-Null
        # 창이 둘 뜨지 않았는지 — 40초 안에 같은 창 이름의 claude 수(시험이면 시험 창 상태)를 센다
        $n = 0
        for ($i = 0; $i -lt 40; $i++) {
          Start-Sleep 1
          if ($probe) { $n = $(if ((Get-Win $sw).alive) { 1 } else { 0 }) } elseif ($w -eq 'Video') { $n = $(if ((Get-Win 'Video').alive) { 1 } else { 0 }) } else { $script:claudeLines = $null; $n = Count-Claude $w }   # 영상 창은 --continue 라 claude 줄에 --name 이 없다 → 상태 파일로
          if ($n -ge 1) { break }
        }
        $kind = $(if ($probe) { '시험 창' } else { 'claude' })
        $warn = $(if ($n -gt 1) { ' ★ 둘 이상' } elseif ($n -eq 0) { ' ★ 40초 안에 안 보임' } else { '' })
        $txt = "$prefix$w 띄움$(if ($resume) { '(이어 하기)' }) · 같은 창 $($kind) $($n)개$($warn)"
        $done += @{ id = $j.id; ok = ($n -eq 1); text = $txt }; Ev $w $txt
      }
    } elseif ($name -match '^close (Main|Gen|Verify|Design|Video)$') {
      $w = $Matches[1]
      $args2 = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $PSScriptRoot 'main-remote.ps1'), '-Stop', '-Window', $w)
      if ($probe) { $args2 += '-Probe' }
      $t = (& powershell.exe @args2 | Out-String).Trim()
      if ($probe) { $t = "$t (시험 창)" }
      $done += @{ id = $j.id; ok = $true; text = $t }; Ev $w "닫기 — $t"
    } elseif ($name -eq 'shutdown') {
      if ($dry) { $done += @{ id = $j.id; ok = $true; text = "(시험$($dryWhy)) shutdown.exe /s /t 60 /c 관리 페이지에서 끔" } }
      else { Ev 'Agent' '데스크탑 끄기(1분 뒤)'; & shutdown.exe /s /t 60 /c '관리 페이지에서 끔'; $done += @{ id = $j.id; ok = $true; text = '1분 뒤 꺼짐' } }
    } elseif ($name -eq 'restart') {
      if ($dry) { $done += @{ id = $j.id; ok = $true; text = "(시험$($dryWhy)) shutdown.exe /r /t 60 /c 관리 페이지에서 다시 시작" } }
      else { Ev 'Agent' '데스크탑 다시 시작(1분 뒤)'; & shutdown.exe /r /t 60 /c '관리 페이지에서 다시 시작'; $done += @{ id = $j.id; ok = $true; text = '1분 뒤 다시 시작' } }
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
  if (-not $Once) {
    $again = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $PSCommandPath, '-Once')
    if ($Config) { $again += @('-Config', $cfgFile) }
    & powershell.exe @again | Out-Null
  }
}
