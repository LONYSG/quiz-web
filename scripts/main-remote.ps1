# =============================================================================
# main-remote.ps1 — 데스크탑에서 작업 창(Main · Gen · Verify)을 "화면에" 띄운다
#   (2026-12-09 · 찬종 "노트북 세션에서 언제든 요청해서 실행" · "설계는 노트북, 작업만 데스크탑").
#
#   설계 창(작업 노트북)이 ssh 로 예약 작업 QuizMain · QuizGen · QuizVerify 를 건드리면, 그 작업이 이 스크립트를
#   **로그인된 찬종의 화면 세션**에서 돌린다 → 찬종이 데스크탑 앞에서 claude4.bat 로 연 것과 같은 창이 뜬다
#   (크롬 · WSL Docker 가 평소와 똑같이 돈다 · 원격 화면으로 들어가면 그 창이 그대로 보인다).
#
#   등록(한 번 · 설계 창이 함):  powershell -File scripts\main-remote.ps1 -Register
#   시작:                        schtasks /run /tn QuizMain   (· QuizGen · QuizVerify)
#                                할 말은 tmp\main-remote\prompt-<창>.txt · 없으면 고정 명령 "ai-out/briefs/<창>.md 읽고 진행"
#   상태:                        powershell -File scripts\main-remote.ps1 -Status            (세 창 모두 + 작업 창이 적은 기록 끝 12줄 — scripts/worker-log.mjs)
#   중지:                        powershell -File scripts\main-remote.ps1 -Stop -Window Gen
#
#   gpt(큰 일):                  tmp\main-remote\gpt-queue.txt 에 한 줄에 일 하나(= `node scripts/gpt-run.mjs` 뒤에 올 인자 — `--brief … --out …`)를 적고
#                                schtasks /run /tn QuizGpt → 화면 세션에서 줄을 세운다(러너가 제 일꾼 창을 스스로 띄운다 · 창은 gpt-run.bat)
#                                진행 = -Status 맨 아래 gpt 줄 · 결과 파일은 데스크탑에 생기므로 설계 창이 ssh 로 커밋 · push 한다
#   올리기(gpt 결과 등):          tmp\main-remote\push.txt — 첫 줄 = 커밋 글 · 둘째 줄부터 = 올릴 경로(한 줄에 하나) → schtasks /run /tn QuizPush
#                                (ssh 세션에서는 git push 가 안 된다 — 윈도우 자격 증명 저장소는 화면 세션에서만 열린다 · 12-09 잰 것)
#   ★ 창마다 한 번에 하나: 그 창이 이미 떠 있으면 새로 띄우지 않는다.
#   ★ 이 스크립트는 git pull 과 WSL 깨우기만 하고 그 밖의 것은 건드리지 않는다. 모델 · 권한 값은 claude4.ps1 과 같다.
# =============================================================================
#   ★ R151 D — 영상 창(Video): 예약 작업 QuizVideo → C:\work\quiz-video\video-wt.bat → 이 스크립트 -Window Video
#     (제 터미널 사본 C:\Tools\WT-Video · state-Video.json · events.log "시작" 줄 · 할 말 = prompt-Video.txt 가 있으면 `--continue` + 그 말, 없으면 `--continue` 만 — video.bat 과 같은 모델 · 같은 갈래)
#     한도 지킴이(limit-watch.ps1)가 다른 창과 같은 길로 닫고 이어 하기 말로 다시 띄운다. QuizVideo 등록은 그대로(-Register 는 Video 를 건드리지 않는다).
#   시험(R151): -StateDir <폴더>(상태 · 할 말 · 기록을 그 폴더에) · -Fake(claude 대신 기다리기만 하는 시험 창 · 터미널 사본 WT-Probe<창>) · -VideoDir · -SessionDir
param([ValidateSet('Main', 'Gen', 'Verify', 'Verify2', 'Verify3', 'Gen2', 'Design', 'Video', 'Gpt', 'Push')][string]$Window = 'Main', [switch]$Register, [switch]$RegisterAgent, [switch]$Status, [switch]$Stop, [switch]$Probe,
  [string]$StateDir = '', [switch]$Fake, [string]$VideoDir = 'C:\work\quiz-video', [string]$SessionDir = '')

$repo = Split-Path -Parent $PSScriptRoot
$dir = $(if ($StateDir) { $StateDir } else { Join-Path $repo 'tmp\main-remote' })
$log = Join-Path $dir 'launcher.log'
$models = @{ Main = 'claude-opus-5-6'; Gen = 'claude-opus-5-6'; Verify = 'claude-sonnet-5-6'; Verify2 = 'claude-sonnet-5-6'; Verify3 = 'claude-sonnet-5-6'; Gen2 = 'claude-sonnet-5-6'; Design = 'claude-fable-5-2'; Video = 'claude-opus-5-6' }   # claude4.ps1 · video.bat 과 같게 — ★ Video 는 2026-12-18 찬종 말로 잠시 Opus(Fable 한도 · 긴 영상 본편은 틀이 굳어 자료만 끼우는 일) · 틀을 새로 잡는 일이면 claude-fable-5-2 로 되돌린다
# 12-23 — 창을 빌려 다른 일을 돌릴 때만: tmp\main-remote\model-<창>.txt 에 모델 이름이 있으면 그 모델로 띄운다(파일을 지우면 원래대로)
$mo = Join-Path $dir "model-$Window.txt"; if (Test-Path $mo) { $mv = (Get-Content $mo -Raw).Trim(); if ($mv -match '^claude-[a-z0-9-]+$') { $models[$Window] = $mv } }
$all = @('Main', 'Gen', 'Verify', 'Design')   # Design = 설계 창(12-10 · 찬종 '설계 이식') — QuizDesign · 고정 할 말은 아래 · -Register 는 이 넷만
$shown = $all + 'Video' + 'Verify2' + 'Verify3' + 'Gen2'   # 12-23 Verify2 = 재검수 둘째 줄(찬종: Main 창을 빌리지 말고 창을 하나 더) · 예약 작업 QuizVerify2 는 따로 등록 · 지시 ai-out/briefs/verify2.md
#                        # -Status 에 보이는 창(R151 D — 영상 창은 quiz-video 의 띄우개가 부른다)
New-Item -ItemType Directory -Force $dir | Out-Null

function Get-State([string]$w) {
  $f = Join-Path $dir "state-$w.json"
  if (-not (Test-Path $f)) { return $null }
  try { $s = Get-Content $f -Raw -Encoding UTF8 | ConvertFrom-Json } catch { return $null }
  $p = Get-Process -Id $s.pid -ErrorAction SilentlyContinue
  # 같은 번호를 다른 프로그램이 다시 쓴 경우를 가른다(시작 시각이 같아야 그 창이다)
  $alive = [bool]($p -and $p.ProcessName -eq 'powershell' -and [math]::Abs(($p.StartTime - [datetime]$s.started).TotalSeconds) -lt 5)
  $s | Add-Member alive $alive -Force
  return $s
}

# ★★★ R149 A-1 — 창마다 따로 된 터미널 프로세스(12-10 15:47 Main · Gen · Design 이 함께 꺼진 일 — 창 넷이 WindowsTerminal.exe 하나에 들어 있었다)
#   휴대용 Windows Terminal(1.25)은 같은 폴더의 exe 로 연 창을 모두 한 프로세스에 모은다(-w new 여도 · "창마다 따로" 설정 없음 — 잰 것).
#   다른 폴더의 exe 는 다른 프로세스가 된다(R149 시험 창 둘로 잼 — 한쪽 터미널을 죽여도 다른 쪽 · 진짜 창 그대로) →
#   창마다 C:\Tools\WT-<창> 사본(바탕 C:\Tools\WindowsTerminal 을 그대로 복사 · settings.json 은 띄울 때마다 바탕 것으로)에서 띄운다.
#   사본은 바탕 exe 판이 바뀌면 다시 복사한다(그 사본에서 도는 터미널이 없을 때만 — 쓰는 중인 파일은 덮지 않는다). 사본을 못 만들면 바탕 exe(예전처럼 한 프로세스).
$wtBase = 'C:\Tools\WindowsTerminal'
function Get-WtFor([string]$name) {
  $bexe = Join-Path $wtBase 'WindowsTerminal.exe'
  if (-not (Test-Path $bexe)) { return $null }
  $dst = "C:\Tools\WT-$name"
  $dexe = Join-Path $dst 'WindowsTerminal.exe'
  try {
    $busy = @(Get-CimInstance Win32_Process -Filter "Name='WindowsTerminal.exe'" | Where-Object { "$($_.ExecutablePath)" -like "$dst\*" }).Count
    if (-not $busy) {
      $bv = (Get-Item $bexe).VersionInfo.FileVersion
      $dv = $(if (Test-Path $dexe) { (Get-Item $dexe).VersionInfo.FileVersion } else { '' })
      if ($dv -ne $bv) { & robocopy.exe $wtBase $dst /MIR /XD settings /R:1 /W:1 /NFL /NDL /NJH /NJS /NP | Out-Null }
      New-Item -ItemType Directory -Force (Join-Path $dst 'settings') | Out-Null
      $bs = Join-Path $wtBase 'settings\settings.json'
      if (Test-Path $bs) { Copy-Item $bs (Join-Path $dst 'settings\settings.json') -Force }
    }
  } catch { Add-Content -Encoding UTF8 $log "$(Get-Date -Format s) [$name] 터미널 사본 실패 — 바탕 터미널로: $($_.Exception.Message)" }
  if (Test-Path $dexe) { return $dexe } else { return $bexe }
}
# 창의 powershell 이 든 터미널 프로세스(부모가 WindowsTerminal 이면 그 번호 · 시작 시각)
function Get-TermOf([int]$psPid) {
  $c = Get-CimInstance Win32_Process -Filter "ProcessId=$psPid" -ErrorAction SilentlyContinue
  if (-not $c) { return $null }
  $t = Get-Process -Id $c.ParentProcessId -ErrorAction SilentlyContinue
  if ($t -and $t.ProcessName -eq 'WindowsTerminal') { return [pscustomobject]@{ pid = $t.Id; started = $t.StartTime.ToString('o'); path = "$($t.Path)" } }
  return $null
}

# ★★★ R147 2부 2-6 — 데스크탑 일꾼 QuizAgent(1분마다 · 로그인된 화면 세션 · scripts/desktop-agent.ps1) — 따로 등록(-Register 와 같이 돌면 도는 Quiz 창을 건드리지 않게 이것만)
function Register-Agent {
  # ★ (설계 12-10 · 찬종 "파란 화면이 순간적으로") powershell 을 바로 부르면 -WindowStyle Hidden 이어도 창이 1분마다 번쩍인다 → 창 없는 콘솔(conhost --headless) 안에서 돌린다
  $act = New-ScheduledTaskAction -Execute 'conhost.exe' -Argument "--headless powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$(Join-Path $PSScriptRoot 'desktop-agent.ps1')`"" -WorkingDirectory $repo
  $who = New-ScheduledTaskPrincipal -UserId "$env:USERDOMAIN\$env:USERNAME" -LogonType Interactive -RunLevel Limited
  $set = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 5) -MultipleInstances IgnoreNew
  $trg = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 1)
  $logon = New-ScheduledTaskTrigger -AtLogOn -User "$env:USERDOMAIN\$env:USERNAME"
  Register-ScheduledTask -TaskName 'QuizAgent' -Action $act -Principal $who -Settings $set -Trigger @($trg, $logon) -Force | Out-Null
  '등록됨: QuizAgent(1분마다 · 로그온 때도)'
}
if ($RegisterAgent) { Register-Agent; return }

if ($Register) {
  foreach ($w in ($all + 'Gpt' + 'Push')) {
    $act = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$PSCommandPath`" -Window $w" -WorkingDirectory $repo
    $who = New-ScheduledTaskPrincipal -UserId "$env:USERDOMAIN\$env:USERNAME" -LogonType Interactive -RunLevel Limited
    $set = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew
    Register-ScheduledTask -TaskName "Quiz$w" -Action $act -Principal $who -Settings $set -Force | Out-Null
    "등록됨: Quiz$w"
  }
  Register-Agent
  return
}

if ($Status) {
  foreach ($w in $shown) {
    $s = Get-State $w
    if (-not $s) { "$w 창: 띄운 적 없음"; continue }
    $term = ''
    if ($s.alive) {
      $t = Get-TermOf ([int]$s.pid)
      if ($t) {
        $mates = @($shown | Where-Object { $_ -ne $w } | ForEach-Object { $o = Get-State $_; if ($o -and $o.alive) { $ot = Get-TermOf ([int]$o.pid); if ($ot -and $ot.pid -eq $t.pid) { $_ } } })
        $term = " · 터미널 pid $($t.pid)$(if ($mates.Count) { '(같은 터미널: ' + ($mates -join '·') + ' — 옛 방식)' } else { '(따로)' })"
      } else { $term = ' · 터미널 없음(옛 콘솔)' }
    }
    "$w 창: " + $(if ($s.alive) { "떠 있음(pid $($s.pid))" } else { '없음(닫혔거나 끝남)' }) + "$term · 시작 $($s.started) · 할 말: $($s.prompt)"
  }
  # 작업 창이 스스로 적는 기록(scripts/worker-log.mjs — 시작 · 말 받음 · 멈춤) 끝 12줄
  $ev = Join-Path $dir 'events.log'
  if (Test-Path $ev) { '── 기록(끝 12줄) ──'; Get-Content $ev -Encoding UTF8 -Tail 12 }
  if (Test-Path (Join-Path $repo 'tmp\gpt-run')) { '── gpt 러너 ──'; Push-Location $repo; (& node scripts\gpt-run.mjs --status 2>&1 | Select-Object -First 16); Pop-Location }
  return
}

if ($Stop) {
  # ★ R148(12-10 15:47 사고 뒤): -Probe 면 시험 창(state-Probe<창>.json)만 본다 — 진짜 창 파일을 읽지도 닫지도 않는다
  $sw = $(if ($Probe) { "Probe$Window" } else { $Window })
  $s = Get-State $sw
  if ($s -and $s.alive) { & taskkill /PID $s.pid /T /F | Out-Null; "$sw 창을 닫음(pid $($s.pid) 와 그 아래 프로그램)" } else { "닫을 $sw 창이 없음" }
  return
}

# ── 올리기: 적어 준 경로만 커밋하고 push 한다(화면 세션의 자격 증명으로) ──
if ($Window -eq 'Push') {
  $ev = Join-Path $dir 'events.log'
  $f = Join-Path $dir 'push.txt'
  if (-not (Test-Path $f)) { Add-Content -Encoding UTF8 $ev "$(Get-Date -Format s) [Push] 할 것 없음(push.txt 없음)"; return }
  $lines = @(Get-Content $f -Encoding UTF8 | ForEach-Object { $_.Trim() } | Where-Object { $_ })
  Remove-Item $f -Force
  Set-Location $repo
  $msg = $lines[0]; $paths = @($lines | Select-Object -Skip 1)
  $bad = @($paths | Where-Object { $_ -match '["''`;|&<>$*?]' -or $_ -match '^\s*[-/\\]' -or $_ -match '\.\.' -or $_ -match '^[A-Za-z]:' -or -not (Test-Path $_) })
  if (-not $msg -or $msg -match '["`$]' -or $paths.Count -eq 0 -or $bad.Count) { Add-Content -Encoding UTF8 $ev "$(Get-Date -Format s) [Push] 받지 않음 — 커밋 글이 없거나 경로가 없거나 틀림: $($bad -join ' | ')"; return }
  [Console]::OutputEncoding = [Text.Encoding]::UTF8   # git 이 내는 한글이 기록에서 깨지지 않게
  $ErrorActionPreference = 'SilentlyContinue'          # git 은 진행 글을 stderr 로 낸다 — 오류로 싸이지 않게(결과는 아래 "안 올린 커밋"으로 본다)
  & git add -- $paths 2>&1 | Out-Null
  $c = (& git commit -m $msg -m 'Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>' -- $paths 2>&1 | Out-String).Trim() -replace '\s+', ' '
  $r = (& git pull --rebase --autostash 2>&1 | Out-String).Trim() -replace '\s+', ' '
  $u = (& git push 2>&1 | Out-String).Trim() -replace '\s+', ' '
  $h = (& git log -1 --format='%h %s' 2>&1 | Out-String).Trim()
  $ahead = (& git rev-list --count '@{u}..HEAD' 2>&1 | Out-String).Trim()
  Add-Content -Encoding UTF8 $ev "$(Get-Date -Format s) [Push] 경로 $($paths.Count)개 · 커밋: $(if ($c.Length -gt 160) { $c.Substring(0,160) } else { $c }) · push: $(if ($u.Length -gt 160) { $u.Substring($u.Length-160) } else { $u }) · 지금 $h · 안 올린 커밋 $ahead"
  return
}

# ── gpt: 창을 띄우지 않고 러너에 줄만 세운다(러너가 화면 세션에서 제 일꾼 창을 띄운다) ──
if ($Window -eq 'Gpt') {
  $q = Join-Path $dir 'gpt-queue.txt'
  if (-not (Test-Path $q)) { Add-Content -Encoding UTF8 $log "$(Get-Date -Format s) [Gpt] 줄 세울 것이 없음(gpt-queue.txt 없음)"; return }
  $lines = @(Get-Content $q -Encoding UTF8 | ForEach-Object { $_.Trim() } | Where-Object { $_ })
  Remove-Item $q -Force
  Set-Location $repo
  # ★ 다른 작업 창(Main · Verify …)이 같은 폴더에서 고치는 중일 수 있다 → 여기서는 stash 를 쓰는 pull 을 하지 않는다
  #   (남의 고치던 파일이 잠깐 사라진다). 겹치지 않을 때만 되는 빨리 감기만 하고, 안 되면 그대로 둔다(지시 파일이 없으면 러너가 알린다).
  & git fetch 2>&1 | Out-Null
  $pull = (& git merge --ff-only 2>&1 | Out-String).Trim()
  $stamp = { (Get-Date).ToString('s') }
  foreach ($ln in $lines) {
    # 받는 꼴: --brief <파일> --out <경로들> [--옵션 [값]]… — 따옴표 · 셸 글자가 있으면 받지 않는다
    if ($ln -notmatch '^--brief \S+ --out \S+( --[a-z]+( [^\s-]\S*)?)*$' -or $ln -match '["''`;|&<>$]') { Add-Content -Encoding UTF8 (Join-Path $dir 'events.log') "$(& $stamp) [Gpt] 받지 않음(꼴이 다름): $ln"; continue }
    $out = (& node scripts\gpt-run.mjs ($ln -split ' ') 2>&1 | Out-String).Trim() -replace '\s+', ' '
    Add-Content -Encoding UTF8 (Join-Path $dir 'events.log') "$(& $stamp) [Gpt] 줄 세움 · $ln · $out"
  }
  Add-Content -Encoding UTF8 $log "$(Get-Date -Format s) [Gpt] $($lines.Count)줄 처리 · git: $($pull -replace '\s+', ' ')"
  return
}

# ── ★ R148 시험(-Probe): 진짜 작업 창 대신 이름만 다른 시험 창을 같은 길(Windows Terminal)로 띄운다 — claude · git · WSL 을 건드리지 않는다
#   예약 작업 QuizProbe<창>(시험이 등록 · 끝나면 지움)이 부른다 · 상태 파일은 state-Probe<창>.json · 닫기 = -Stop -Window <창> -Probe
if ($Probe) {
  $s = Get-State "Probe$Window"
  if ($s -and $s.alive) { Add-Content -Encoding UTF8 $log "$(Get-Date -Format s) [Probe$Window] 이미 떠 있음(pid $($s.pid)) — 새로 띄우지 않음"; return }
  $cmd = "`$host.UI.RawUI.WindowTitle = '$Window (probe)'; Write-Host 'R148 시험 창 — 진짜 작업 창이 아니다(관리 페이지 띄우기 시험)'; Start-Sleep 900"
  $p = $null
  $wt = Get-WtFor "Probe$Window"   # R149 A-1 — 시험 창도 제 사본(C:\Tools\WT-Probe<창>)에서 = 제 터미널 프로세스
  if ($wt) {
    $enc = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($cmd))
    Start-Process $wt -ArgumentList @('-w', 'new', '-d', $repo, 'powershell', '-NoExit', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', $enc) -WorkingDirectory $repo
    for ($i = 0; $i -lt 40 -and -not $p; $i++) {
      Start-Sleep -Milliseconds 500
      $c = Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object { $_.CommandLine -like "*$enc*" } | Sort-Object CreationDate -Descending | Select-Object -First 1
      if ($c) { $p = Get-Process -Id $c.ProcessId -ErrorAction SilentlyContinue }
    }
  }
  if (-not $p) { $p = Start-Process powershell -ArgumentList @('-NoExit', '-ExecutionPolicy', 'Bypass', '-Command', $cmd) -WorkingDirectory $repo -PassThru }
  Start-Sleep -Milliseconds 800
  $p.Refresh()
  $t = Get-TermOf $p.Id
  [pscustomobject]@{ pid = $p.Id; started = $p.StartTime.ToString('o'); prompt = '(시험 창)'; wt = [bool]$wt; wtPid = $(if ($t) { $t.pid } else { $null }); wtStarted = $(if ($t) { $t.started } else { $null }); wtPath = $(if ($t) { $t.path } else { $null }) } | ConvertTo-Json | Set-Content (Join-Path $dir "state-Probe$Window.json") -Encoding UTF8
  Add-Content -Encoding UTF8 $log "$(Get-Date -Format s) [Probe$Window] 시험 창 띄움 pid $($p.Id) · 터미널 $(if ($t) { "pid $($t.pid) $($t.path)" } else { '없음' })"
  return
}

# ── 여기부터가 예약 작업이 돌리는 길: 화면에 그 창을 띄운다 ──
$s = Get-State $Window
if ($s -and $s.alive) { Add-Content -Encoding UTF8 $log "$(Get-Date -Format s) [$Window] 이미 떠 있음(pid $($s.pid)) — 새로 띄우지 않음"; return }

# ── ★ R151 D — 영상 창: quiz-video 폴더에서 · git · WSL 은 건드리지 않는다(영상 창은 DB 를 안 쓴다 · 예전 video.bat 도 안 했다)
if ($Window -eq 'Video') {
  $prompt = ''
  $promptFile = Join-Path $dir 'prompt-Video.txt'
  if (Test-Path $promptFile) { $prompt = (Get-Content $promptFile -Raw -Encoding UTF8).Trim(); Remove-Item $promptFile -Force }
  if ($prompt -match "[`"'``\r\n]") { Add-Content -Encoding UTF8 $log "$(Get-Date -Format s) [Video] 할 말에 따옴표 · 줄 바꿈이 있어 띄우지 않음"; return }
  # video.bat 과 같은 갈래: 이 폴더의 세션 기록이 있으면 이어 하기(--continue) · 없으면 새 세션 이름 Video
  $sess = $(if ($SessionDir) { $SessionDir } else { Join-Path $env:USERPROFILE '.claude\projects\C--work-quiz-video' })
  $cont = [bool](Get-ChildItem (Join-Path $sess '*.jsonl') -ErrorAction SilentlyContinue | Select-Object -First 1)
  $how = $(if ($cont) { '--continue' } else { '--name Video' })
  $line = "claude --dangerously-skip-permissions --model $($models.Video) $how$(if ($prompt) { " '$prompt'" })"
  $cmd = "`$host.UI.RawUI.WindowTitle = 'Video (remote)'; `$env:QUIZ_WINDOW = 'Video'; Set-Location '$VideoDir'; $line"
  if ($Fake) { $cmd = "`$host.UI.RawUI.WindowTitle = 'Video (R151 probe)'; Write-Host 'R151 시험 창 — 진짜 영상 창이 아니다(claude 를 띄우지 않음)'; Start-Sleep 3600" }
  $p = $null
  $wt = Get-WtFor $(if ($Fake) { 'ProbeVideo' } else { 'Video' })
  if ($wt) {
    $enc = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($cmd + "; # $([guid]::NewGuid().ToString('N').Substring(0, 8))"))
    Start-Process $wt -ArgumentList @('-w', 'new', '-d', $VideoDir, 'powershell', '-NoExit', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', $enc) -WorkingDirectory $VideoDir
    for ($i = 0; $i -lt 40 -and -not $p; $i++) {
      Start-Sleep -Milliseconds 500
      $c = Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object { $_.CommandLine -like "*$enc*" } | Sort-Object CreationDate -Descending | Select-Object -First 1
      if ($c) { $p = Get-Process -Id $c.ProcessId -ErrorAction SilentlyContinue }
    }
  }
  if (-not $p) { $p = Start-Process powershell -ArgumentList @('-NoExit', '-ExecutionPolicy', 'Bypass', '-Command', $cmd) -WorkingDirectory $VideoDir -PassThru }
  Start-Sleep -Milliseconds 800
  $p.Refresh()
  $t = Get-TermOf $p.Id
  $said = $(if ($prompt) { $prompt } else { "($how)" })
  [pscustomobject]@{ pid = $p.Id; started = $p.StartTime.ToString('o'); prompt = $said; cmd = $line; fake = [bool]$Fake; wtPid = $(if ($t) { $t.pid } else { $null }); wtStarted = $(if ($t) { $t.started } else { $null }); wtPath = $(if ($t) { $t.path } else { $null }) } | ConvertTo-Json | Set-Content (Join-Path $dir 'state-Video.json') -Encoding UTF8
  # 영상 창은 quiz-web 의 훅(worker-log.mjs)이 없는 폴더라 "시작" 줄을 여기서 적는다(세션 번호는 모름 — 지킴이는 세션 기록 폴더의 새 기록으로 찾는다)
  Add-Content -Encoding UTF8 (Join-Path $dir 'events.log') "$(Get-Date -Format s) [Video] 시작 · 띄우개 · $how$(if ($Fake) { ' · 시험 창' }) · 할 말: $said"
  Add-Content -Encoding UTF8 $log "$(Get-Date -Format s) [Video] 띄움 pid $($p.Id) · 터미널 $(if ($t) { "pid $($t.pid) $($t.path)" } else { '없음(옛 콘솔)' }) · $line"
  return
}

$prompt = "ai-out/briefs/$($Window.ToLower()).md 읽고 진행"
if ($Window -eq 'Design') { $prompt = '설계 창이다. 기억 폴더의 현재 상태 메모를 읽고 지금 상황을 표 하나로 짧게 말한 뒤 찬종의 말을 기다린다.' }
$promptFile = Join-Path $dir "prompt-$Window.txt"
if (Test-Path $promptFile) { $t = (Get-Content $promptFile -Raw -Encoding UTF8).Trim(); if ($t) { $prompt = $t }; Remove-Item $promptFile -Force }
if ($prompt -match "[`"'``\r\n]") { Add-Content -Encoding UTF8 $log "$(Get-Date -Format s) [$Window] 할 말에 따옴표 · 줄 바꿈이 있어 띄우지 않음"; return }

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
# ★ (설계 12-10 · 찬종 "충돌 안나게") 다른 작업 창이 같은 폴더에서 고치는 중일 수 있다 → stash · rebase 를 쓰지 않는다
#   (남의 고치던 파일이 잠깐 사라지고, 안 올린 커밋의 번호가 바뀐다). 빨리 감기 → 안 되면 그냥 합치기 → 그것도 안 되면 그대로 둔다.
& git fetch 2>&1 | Out-Null
$pull = (& git merge --ff-only 2>&1 | Out-String).Trim()
if ($LASTEXITCODE -ne 0) { $pull = (& git merge --no-edit 2>&1 | Out-String).Trim(); if ($LASTEXITCODE -ne 0) { & git merge --abort 2>&1 | Out-Null; $pull = "합치기 실패 — 그대로 둠 · $pull" } }
$cmd = "`$host.UI.RawUI.WindowTitle = '$Window (remote)'; `$env:QUIZ_WINDOW = '$Window'; Set-Location '$repo'; claude --dangerously-skip-permissions --model $($models[$Window]) --name $Window '$prompt'"
# ★ (설계 12-10 · 찬종 "다음부턴 windows terminal로") 윈도우 10 의 옛 콘솔(conhost)이 창 크기가 바뀔 때 죽는다(12-07 · 12-08 · 12-10 원격 접속 순간 — MAIN 창이 꺼짐)
#   → Windows Terminal(휴대용 판 C:\Tools\WindowsTerminal · 제 안의 새 콘솔 OpenConsole 로 그린다)이 있으면 그 안에 띄운다. 없으면 예전처럼.
#   창은 터미널 프로그램 하나가 다 들고 있으므로, 상태 · 중지는 그 안의 powershell 을 번호로 잡는다(명령 글로 찾는다).
#   ★ R149 A-1: 창마다 제 사본(C:\Tools\WT-<창>)에서 띄운다 → 창마다 따로 된 터미널 프로세스(하나가 끝나도 다른 창은 그대로)
$p = $null
$wt = Get-WtFor $Window
if ($wt) {
  $enc = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($cmd))
  Start-Process $wt -ArgumentList @('-w', 'new', '-d', $repo, 'powershell', '-NoExit', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', $enc) -WorkingDirectory $repo
  for ($i = 0; $i -lt 40 -and -not $p; $i++) {
    Start-Sleep -Milliseconds 500
    $c = Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object { $_.CommandLine -like "*$enc*" } | Sort-Object CreationDate -Descending | Select-Object -First 1
    if ($c) { $p = Get-Process -Id $c.ProcessId -ErrorAction SilentlyContinue }
  }
}
if (-not $p) { $p = Start-Process powershell -ArgumentList @('-NoExit', '-ExecutionPolicy', 'Bypass', '-Command', $cmd) -WorkingDirectory $repo -PassThru }
Start-Sleep -Milliseconds 800
$p.Refresh()
$t = Get-TermOf $p.Id
[pscustomobject]@{ pid = $p.Id; started = $p.StartTime.ToString('o'); prompt = $prompt; wtPid = $(if ($t) { $t.pid } else { $null }); wtStarted = $(if ($t) { $t.started } else { $null }); wtPath = $(if ($t) { $t.path } else { $null }) } | ConvertTo-Json | Set-Content (Join-Path $dir "state-$Window.json") -Encoding UTF8
Add-Content -Encoding UTF8 $log "$(Get-Date -Format s) [$Window] 띄움 pid $($p.Id) · 터미널 $(if ($t) { "pid $($t.pid) $($t.path)" } else { '없음(옛 콘솔)' }) · 할 말: $prompt · git: $($pull -replace '\s+', ' ') · db: $($db -replace '\s+', ' ')"
