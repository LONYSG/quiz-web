# =============================================================================
# limit-watch.ps1 - usage-limit watchdog for the work windows (owner rule 2026-12-11, docs/27 section 17, docs/28)
#   Scheduled task QuizWatch runs this every 5 minutes (12-23: was 15) in the logged-in session.
#   For each window (Main, Gen, Verify, Design) that is alive and whose Claude session stopped on the harness's
#   usage-limit notice ("model":"<synthetic>" + "You've hit your 5-hour limit - resets 12:50am (Asia/Seoul)"):
#     * Claude Code itself arms "set to continue automatically at <reset>" after that notice and resumes the same
#       session when the limit resets (measured R150 on the 12-09 transcripts) - so we do NOT kill that session.
#       We wait until reset + 20 min; only if it still did not continue do we close it and start it again with the
#       fixed resume prompt (scripts\limit-watch\resume-<Window>.txt).
#     * Without the auto-continue line we wait until the reset time, then restart.
#     * If the reset time cannot be read, restart at once (the old rule) and retry every 30 min while it stays limited.
#     * A window we closed but that did not come back up is launched again at the next try (30 min gap).
#   gpt (R150 A-2): a gpt-run job that stopped on a usage limit stays first in its queue; when no worker runs and
#   the job ended >= 30 min ago, the worker is started again (node scripts\gpt-run.mjs --kick) - until it passes.
#   Nothing is done for windows that are working, finished, or closed by someone else.
#   ASCII only on purpose (Windows PowerShell 5 reads BOM-less scripts as ANSI).
#   Register:  powershell -File scripts\limit-watch.ps1 -Register      Dry run: -DryRun      Log: tmp\main-remote\limit-watch.log
#   Test (R150): -Windows ProbeA,ProbeB -StateDir <dir> -SessionDir <dir> -TaskPrefix QuizProbe -FakeNow <iso> -GptDir <dir>
#     (defaults = the real ones; the real QuizWatch task passes no arguments)
#   State for the admin page: <StateDir>\limit-watch-state.json  { "_at": iso, "<Window>": { status, retryAt, resetAt, ... }, "Gpt": {...} }
# =============================================================================
param(
  [switch]$Register, [switch]$DryRun,
  [string[]]$Windows = @('Main', 'Gen', 'Verify', 'Verify2', 'Verify3', 'Gen2', 'Design', 'Video'),   # R151 D: Video = the video window (quiz-video folder, video-wt.bat -> main-remote.ps1 -Window Video)
  [string]$StateDir = '',
  [string]$SessionDir = '',
  [string]$TaskPrefix = 'Quiz',
  [string]$FakeNow = '',   # test clock (R150: a [string] param named Now IS $now - PowerShell names ignore case)
  [string]$GptDir = '',
  [switch]$NoGpt,
  [string]$ResumeDir = '',
  [int]$SettleSec = 20,
  # R158 3: windows that may "stop by themselves" on the grace notice, and the prefix of their end commit ("R157 <end>")
  [string]$RoundPrefix = 'Main=R,Gen=G,Verify=V',
  [string]$GitDir = ''
)
$repo = Split-Path -Parent $PSScriptRoot
$dir = $(if ($StateDir) { $StateDir } else { Join-Path $repo 'tmp\main-remote' })
$ev = Join-Path $dir 'events.log'
$log = Join-Path $dir 'limit-watch.log'
$stFile = Join-Path $dir 'limit-watch-state.json'
$proj = $(if ($SessionDir) { $SessionDir } else { Join-Path $env:USERPROFILE '.claude\projects\C--work-quiz-web' })
# R151 D: a window that works in its own folder has its own transcript folder (Video = C:\work\quiz-video -> C--work-quiz-video)
$OWN = @{ Video = 'C--work-quiz-video' }
$projOf = { param($w) if ($SessionDir) { $SessionDir } elseif ($OWN.ContainsKey($w)) { Join-Path $env:USERPROFILE ('.claude\projects\' + $OWN[$w]) } else { $proj } }
$Windows = @($Windows | ForEach-Object { "$_" -split ',' } | Where-Object { $_ })   # -File passes "A,B" as one string
$LIMIT = '(hit your [^"]{0,24}limit|usage limit|limit reached|limit exceeded|rate.limit|out of extra usage|quota exceeded)'
$RETRY_MIN = 30   # gap between two restarts of the same window
$QUIET_MIN = 8    # the session file must be untouched this long before we call it stopped
$GRACE_MIN = 20   # after the reset time, how long Claude's own auto-continue gets before we restart
$TAIL_BYTES = 4MB # transcript bytes read from the end (R150: 1-4 lines, sometimes a 9-line metadata block, follow the notice)

if ($Register) {
  $act = New-ScheduledTaskAction -Execute 'conhost.exe' -Argument "--headless powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$PSCommandPath`"" -WorkingDirectory $repo
  $who = New-ScheduledTaskPrincipal -UserId "$env:USERDOMAIN\$env:USERNAME" -LogonType Interactive -RunLevel Limited
  $trg = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(2) -RepetitionInterval (New-TimeSpan -Minutes 5)
  $logon = New-ScheduledTaskTrigger -AtLogOn -User "$env:USERDOMAIN\$env:USERNAME"
  $set = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 5) -MultipleInstances IgnoreNew
  Register-ScheduledTask -TaskName 'QuizWatch' -Action $act -Principal $who -Settings $set -Trigger @($trg, $logon) -Force | Out-Null
  'QuizWatch registered (every 5 minutes)'
  return
}

$now = $(if ($FakeNow) { [datetime]$FakeNow } else { Get-Date })
$hm = { param($t) if ($t) { ([datetime]$t).ToString('HH:mm') } else { '' } }
function Say([string]$m) { if ($DryRun) { $m } else { Add-Content -Encoding UTF8 $log "$($now.ToString('s')) $m" } }
function Note([string]$m) { if ($DryRun) { "  ($m)" } }   # dry run explains every skip too
function Ev([string]$w, [string]$m) { if (-not $DryRun) { Add-Content -Encoding UTF8 $ev "$($now.ToString('s')) [$w] $m" } }

# the window's powershell, only if it is the same process that was started (pid reuse check, as main-remote.ps1)
function Get-Win([string]$w) {
  $f = Join-Path $dir "state-$w.json"
  if (-not (Test-Path $f)) { return $null }
  try { $s = Get-Content $f -Raw -Encoding UTF8 | ConvertFrom-Json } catch { return $null }
  $p = Get-Process -Id $s.pid -ErrorAction SilentlyContinue
  $alive = [bool]($p -and $p.ProcessName -eq 'powershell' -and [math]::Abs(($p.StartTime - [datetime]$s.started).TotalSeconds) -lt 5)
  return [pscustomobject]@{ pid = [int]$s.pid; started = [datetime]$s.started; alive = $alive }
}

# the transcript of the window's CURRENT session:
#   1) the newest "[W] ... session <8 hex>" line in events.log written after the window started (worker-log.mjs SessionStart hook)
#   2) else (hook line missing) the newest transcript written since the window started whose agent-name is the window (claude --name W)
#   3) R151 D: a window with its own folder (Video - no quiz-web hooks there, and `claude --continue` may keep the old session name):
#      the newest transcript of that folder written since the window started (only that window works there)
function Get-SessionFile([string]$w, [datetime]$since) {
  $from = $since.AddMinutes(-1)
  $proj = & $projOf $w
  if (Test-Path $ev) {
    $id = $null
    foreach ($l in (Get-Content $ev -Encoding UTF8 -Tail 4000)) {
      if ($l -match "^(\S+) \[$w\] \S+ \S+ \S+ ([0-9a-f]{8}) ") { try { if ([datetime]$Matches[1] -ge $from) { $id = $Matches[2] } } catch {} }
    }
    if ($id) {
      $f = Get-ChildItem (Join-Path $proj "$id*.jsonl") -ErrorAction SilentlyContinue | Sort-Object LastWriteTime | Select-Object -Last 1
      if ($f) { return $f }
    }
  }
  $cands = @(Get-ChildItem (Join-Path $proj '*.jsonl') -ErrorAction SilentlyContinue | Where-Object { $_.LastWriteTime -ge $from } | Sort-Object LastWriteTime -Descending)
  foreach ($c in $cands) {
    if (((Read-Tail $c.FullName 1MB) -join "`n").Contains("`"agentName`":`"$w`"")) { return $c }   # written again every turn - the end is enough
  }
  if ($OWN.ContainsKey($w) -and $cands.Count) { return $cands[0] }
  return $null
}

# reset time from the notice text ("resets 12:50am (Asia/Seoul)" / "resets Dec 15, 9am"), the first such moment after the notice
function Get-Reset([string]$text, [datetime]$at) {
  if ($text -match 'resets\s+(?:at\s+)?([A-Z][a-z]{2})[a-z]*\.?\s+(\d{1,2}),?\s+(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)') {
    $mon = [array]::IndexOf(@('Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'), $Matches[1]) + 1
    if ($mon -lt 1) { return $null }
    $h = [int]$Matches[3] % 12; if ($Matches[5] -eq 'pm') { $h += 12 }
    $m = $(if ($Matches[4]) { [int]$Matches[4] } else { 0 })
    try { $t = Get-Date -Year $at.Year -Month $mon -Day ([int]$Matches[2]) -Hour $h -Minute $m -Second 0 -Millisecond 0 } catch { return $null }
    if ($t -lt $at.AddDays(-1)) { $t = $t.AddYears(1) }
    return $t
  }
  if ($text -match 'resets\s+(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)') {
    $h = [int]$Matches[1] % 12; if ($Matches[3] -eq 'pm') { $h += 12 }
    $m = $(if ($Matches[2]) { [int]$Matches[2] } else { 0 })
    $t = $at.Date.AddHours($h).AddMinutes($m)
    if ($t -le $at) { $t = $t.AddDays(1) }
    return $t
  }
  return $null
}
$tsOf = { param($line) if ($line -match '"timestamp":\s*"([^"]+)"') { try { ([DateTimeOffset]::Parse($Matches[1])).LocalDateTime } catch { $null } } else { $null } }

# is the session stopped on a limit? -> @{ notice = time; text; armed = auto-continue line after it } or $null
# last $bytes of a file as lines (the first, cut line dropped) - PS5 Get-Content -Tail took minutes on transcripts whose lines are MBs long (R150)
function Read-Tail([string]$path, [int]$bytes = $TAIL_BYTES) {
  try {
    $fs = [IO.File]::Open($path, 'Open', 'Read', 'ReadWrite')
    try {
      $n = [int][math]::Min($fs.Length, $bytes)
      [void]$fs.Seek(-$n, 'End')
      $buf = New-Object byte[] $n
      $got = 0; while ($got -lt $n) { $r = $fs.Read($buf, $got, $n - $got); if ($r -le 0) { break }; $got += $r }
    } finally { $fs.Close() }
    $lines = [Text.Encoding]::UTF8.GetString($buf, 0, $got) -split "`n"
    if ($n -lt (Get-Item $path).Length) { $lines = @($lines | Select-Object -Skip 1) }
    return @($lines | Where-Object { $_.Trim() })
  } catch { return @() }
}
function Get-Limit($f) {
  $lines = @(Read-Tail $f.FullName)
  $notice = $null; $text = ''; $armed = $false
  foreach ($line in $lines) {
    if ($line -match '"model":\s*"<synthetic>"' -and $line -match $LIMIT) {
      $notice = & $tsOf $line; $armed = $false
      $text = $(if ($line -match '"text":\s*"([^"]{0,200})"') { $Matches[1] } else { '' })
    }
    elseif ($line -match '"type":\s*"assistant"' -and $line -match '"model":\s*"claude-') { $notice = $null }   # a real model reply after the notice = it went on
    elseif ($notice -and $line -match '"subtype":\s*"informational"' -and $line -match 'continue automatically') { $armed = $true }
  }
  if (-not $notice) { return $null }
  return @{ notice = $notice; text = $text; armed = $armed }
}

# ---- R158 3: the window stopped BY ITSELF on the harness grace notice (seen 12-16 22:28, Main + Gen) ----
#   The harness first sends a user line "[Usage limit reached; a short grace allowance remains ... end by telling the user ...]".
#   The window then wraps up and ends its turn itself. If the real limit notice ("model":"<synthetic>") never comes
#   and Claude did not arm "continue automatically", nothing resumes the session - Get-Limit above sees nothing.
#   Stopped by itself = ALL of (narrow on purpose - closing a working window is far worse than a late restart):
#     a) a grace notice line (the real user line, not a quote of it inside a tool result) in the tail
#     b) after it: no synthetic limit notice (old path), no "continue automatically" / "limit reset" line, no
#        "[Earlier usage-limit notes no longer apply" line (all mean Claude handles it or it already went on)
#     c) the last real line (user/assistant) is an assistant line with stop_reason end_turn = turn over, waiting
#        for input (a pending tool call / AskUserQuestion, a tool result or a new prompt = still working)
#     d) some assistant text after the notice says limit (Korean "han-do" or "usage limit") - the window's own words
#     e) quiet: the newest timestamped line is >= SELF_QUIET_MIN old (not the file time - metadata lines without a
#        timestamp are rewritten long after the turn, e.g. 1e428d84 file time 00:17, last line 22:29)
#     f) (checked by the caller) the round is not finished: no "<prefix><n> <end>" commit since the window started
$SELF_QUIET_MIN = 15
$GRACE_RE = '"type":"user".*"message":\{"role":"user","content":"\[Usage limit reached;'
$HANDLED_RE = '("subtype":"informational".*(continue automatically|limit reset))|("content":"\[Earlier usage-limit notes no longer apply)'
$SAYS_LIMIT = '(\uD55C\uB3C4|usage limit)'   # han-do (limit) - .NET regex escapes keep this file ASCII
function Get-SelfStop($f) {
  $lines = @(Read-Tail $f.FullName)
  $g = -1
  for ($i = $lines.Count - 1; $i -ge 0; $i--) { if ($lines[$i] -match $GRACE_RE) { $g = $i; break } }
  if ($g -lt 0) { return $null }
  $notice = & $tsOf $lines[$g]
  $lastTs = $notice; $lastReal = $null; $says = $false
  for ($i = $g + 1; $i -lt $lines.Count; $i++) {
    $l = $lines[$i]
    if ($l -match '"model":\s*"<synthetic>"') { return $null }   # the real notice came - the old path owns it
    if ($l -match $HANDLED_RE) { return $null }
    $t = & $tsOf $l; if ($t -and $t -gt $lastTs) { $lastTs = $t }
    # a real line: a user turn ("type":"user","message":{"role":"user" - prompt, notification, tool result) or a model reply
    #   ("message":{"model":"claude-..." - in replies the top-level "type" comes AFTER the message object)
    if ($l -match '^\{[^{]*"type":"user","message":\{"role":"user"' -or $l -match '^\{[^{]*"message":\{"model":"claude-') { $lastReal = $l }
    if (-not $says -and $l -match '"type":"assistant"' -and $l -match '"model":"claude-') {
      try { $j = $l | ConvertFrom-Json; foreach ($c in @($j.message.content)) { if ($c.type -eq 'text' -and $c.text -match $SAYS_LIMIT) { $says = $true } } } catch {}
    }
  }
  if (-not $lastReal) { return $null }
  if (-not ($lastReal -match '"type":"assistant"' -and $lastReal -match '"stop_reason":"end_turn"')) { return $null }
  if (-not $says) { return $null }
  return @{ notice = $notice; last = $lastTs }
}
$prefixOf = @{}
foreach ($kv in ($RoundPrefix -split ',')) { $p = $kv -split '='; if ($p.Count -eq 2 -and $p[0]) { $prefixOf[$p[0].Trim()] = $p[1].Trim() } }
function Get-RoundDone([string]$w, [datetime]$since) {
  if (-not $prefixOf.ContainsKey($w)) { return 'n/a' }
  $gd = $(if ($GitDir) { $GitDir } else { $repo })
  try { $r = (& node (Join-Path $PSScriptRoot 'limit-watch\round-done.mjs') $prefixOf[$w] $since.ToString('s') $gd 2>$null | Out-String).Trim() } catch { $r = '' }
  if ($r -like 'done*') { return 'done' }
  if ($r -eq 'open') { return 'open' }
  return 'unknown'   # cannot tell - treated as finished (left alone)
}

function Stop-Win([string]$w, $win) {
  # same as main-remote.ps1 -Stop: the window's powershell and everything under it (claude) - checked to be that very process just above
  & taskkill.exe /PID $win.pid /T /F | Out-Null
}
$rdir = $(if ($ResumeDir) { $ResumeDir } else { Join-Path $PSScriptRoot 'limit-watch' })
$resumeOf = { param($w) Join-Path $rdir "resume-$w.txt" }
function Start-Win([string]$w) {
  $src = & $resumeOf $w
  if (-not (Test-Path $src)) { return "no resume text ($src)" }
  Copy-Item $src (Join-Path $dir "prompt-$w.txt") -Force
  $r = (& schtasks.exe /run /tn "$TaskPrefix$w" 2>&1 | Out-String)
  if ($LASTEXITCODE -ne 0) { return "schtasks $TaskPrefix$w failed" }
  return ''
}

# ---- state (old format = { "<Window>": "<last restart iso>" } is read too; a broken file starts over) ----
$state = @{}
if (Test-Path $stFile) {
  try {
    $raw = Get-Content $stFile -Raw -Encoding UTF8 | ConvertFrom-Json
    foreach ($p in $raw.PSObject.Properties) {
      if ($p.Name -eq '_at') { continue }
      if ($p.Value -is [string]) { $state[$p.Name] = @{ lastRestart = $p.Value } }
      else { $h = @{}; foreach ($q in $p.Value.PSObject.Properties) { $h[$q.Name] = $q.Value }; $state[$p.Name] = $h }
    }
  } catch { $state = @{}; Say 'state file unreadable - starting over' }
}
$retryOf = { param($w) if ($state.ContainsKey($w) -and $state[$w].lastRestart) { ([datetime]$state[$w].lastRestart).AddMinutes($RETRY_MIN) } else { [datetime]'2000-01-01' } }

foreach ($w in $Windows) {
  $s = $(if ($state.ContainsKey($w)) { $state[$w] } else { @{} })
  $win = Get-Win $w
  if (-not $win -or -not $win.alive) {
    # we closed it for a restart but it never came up -> launch again (no close needed) once the retry gap passed
    if ($s.pending) {
      $due = & $retryOf $w
      if ($now -lt $due) { $s.status = 'relaunch-wait'; $s.retryAt = $due.ToString('s'); Say "$w restart did not come up - next try $(& $hm $due)" }
      else {
        Say "$w restart did not come up - launching again"
        if (-not $DryRun) {
          $err = Start-Win $w
          $s.lastRestart = $now.ToString('s'); $s.retryAt = $now.AddMinutes($RETRY_MIN).ToString('s')
          $s.status = 'relaunched'
          Ev $w "limit-watch: launched again after usage limit (last restart did not come up)$(if ($err) { ' - ' + $err })"
          if ($SettleSec) { Start-Sleep $SettleSec }
          $n2 = Get-Win $w
          $s.pending = -not ($n2 -and $n2.alive)
        }
      }
      $state[$w] = $s
    }
    else { Note "$w not alive" }
    continue
  }
  if ($s.pending) { $s.pending = $false }
  $f = Get-SessionFile $w $win.started
  if (-not $f) { Note "$w alive, no session file"; $s.status = 'no-session'; $state[$w] = $s; continue }
  $lim = Get-Limit $f
  $self = $null
  if (-not $lim -and $prefixOf.ContainsKey($w)) {
    $self = Get-SelfStop $f
    if ($self) {
      $sq = ($now - $self.last).TotalMinutes
      if ($sq -lt $SELF_QUIET_MIN) { Note "$w stopped itself on the grace notice but only $([int]$sq)m quiet"; $state[$w] = $s; continue }
      $rd = Get-RoundDone $w $win.started
      if ($rd -ne 'open') { Note "$w stopped itself on the grace notice but the round is $rd - left as it is"; $state[$w] = $s; continue }
      # same path as a limit without a readable reset time: restart now (the retry gap still applies); if the limit
      # is still on, the new session gets the real notice with a reset time and the old path waits for it
      $lim = @{ notice = $self.notice; text = ''; armed = $false; self = $true; quiet = $sq }
    }
  }
  if (-not $lim) {
    Note "$w session $($f.BaseName.Substring(0,8)) not limited"
    # it went on (Claude's own auto-continue at the reset, or our restart) - one line so the admin page stops showing the limit
    if ($s.status -in @('waiting', 'restarted', 'relaunched')) { Ev $w "limit-watch: going again after the limit reset - session $($f.BaseName.Substring(0,8))" }
    if ($s.status -and $s.status -ne 'ok') { $s.status = 'ok'; $s.retryAt = $null }
    $state[$w] = $s; continue
  }
  $quiet = $(if ($lim.self) { $lim.quiet } else { ($now - $f.LastWriteTime).TotalMinutes })
  if ($quiet -lt $QUIET_MIN) { Note "$w limited but still writing ($([int]$quiet)m)"; $state[$w] = $s; continue }   # still writing - not stopped yet
  $reset = Get-Reset $lim.text $lim.notice
  $due = $(if ($reset) { $reset.AddMinutes($(if ($lim.armed) { $GRACE_MIN } else { 2 })) } else { $lim.notice })
  $gap = & $retryOf $w
  if ($gap -gt $due) { $due = $gap }
  $nkey = $lim.notice.ToString('s')
  $s.session = $f.BaseName.Substring(0, 8); $s.resetAt = $(if ($reset) { $reset.ToString('s') } else { $null }); $s.armed = $lim.armed
  if ($now -lt $due) {
    # Claude resumes by itself at the reset when armed - the admin page shows that time; otherwise our restart time
    $retry = $(if ($lim.armed -and $reset -and $reset -gt $now) { $reset } else { $due })
    $s.status = 'waiting'; $s.retryAt = $retry.ToString('s')
    $msg = "usage limit - waiting - $(if ($lim.armed) { 'auto-continue ' + (& $hm $reset) + ' - ' })next check $(& $hm $due)"
    if ($s.notice -ne $nkey) { Ev $w "limit-watch: $msg" }   # one line per notice, not every 15 minutes
    $s.notice = $nkey
    Say "$w $msg (session $($s.session) quiet $([int]$quiet)m)"
    $state[$w] = $s
    continue
  }
  if (-not (Test-Path (& $resumeOf $w))) {
    # checked BEFORE closing - a window we cannot start again is left as it is
    if ($s.status -ne 'no-resume') { Ev $w "limit-watch: usage limit but no resume text - left as it is" }
    Say "$w limited but no resume text ($(& $resumeOf $w)) - left as it is"
    $s.status = 'no-resume'; $s.notice = $nkey; $state[$w] = $s
    continue
  }
  Say "$w limited (session $($s.session) quiet $([int]$quiet)m$(if ($reset) { ' reset ' + (& $hm $reset) })$(if ($lim.armed) { ' auto-continue did not happen' })$(if ($lim.self) { ' stopped itself on the grace notice' })) - restarting with resume prompt"
  if ($DryRun) { continue }
  # the events line goes first: the admin page then reads the short gap as a restart, not as "window closed"
  Ev $w "limit-watch: restarting after usage limit$(if ($lim.self) { ' (stopped itself on the grace notice)' }) - session $($s.session)"
  Stop-Win $w $win
  Start-Sleep 3
  $err = Start-Win $w
  $s.notice = $nkey; $s.lastRestart = $now.ToString('s'); $s.retryAt = $now.AddMinutes($RETRY_MIN).ToString('s'); $s.status = 'restarted'
  if ($SettleSec) { Start-Sleep $SettleSec }
  $n2 = Get-Win $w
  $s.pending = -not ($n2 -and $n2.alive)
  if ($err -or $s.pending) { Ev $w "limit-watch: restart did not come up$(if ($err) { ' - ' + $err }) - next try $(& $hm $s.retryAt)"; Say "$w restart did not come up $err" }
  else { Ev $w "limit-watch: restarted after usage limit - next check $(& $hm $s.retryAt)" }
  $state[$w] = $s
}

# ---- gpt: a job that stopped on a usage limit is run again (same queue, until it passes) ----
if (-not $NoGpt) {
  $gargs = @((Join-Path $PSScriptRoot 'gpt-run.mjs'), '--kick', '--min', "$RETRY_MIN", '--now', $now.ToString('s'))
  if ($DryRun) { $gargs += '--dry' }
  $old = $env:GPT_RUN_DIR
  if ($GptDir) { $env:GPT_RUN_DIR = $GptDir }
  $g = $null
  try { $g = (& node @gargs 2>$null | Out-String).Trim() | ConvertFrom-Json } catch { $g = $null }
  $env:GPT_RUN_DIR = $old
  if ($g) {
    $gs = $(if ($state.ContainsKey('Gpt')) { $state['Gpt'] } else { @{} })
    $gs.status = "$($g.state)"; $gs.job = "$($g.job)"; $gs.retryAt = $(if ($g.next) { "$($g.next)" } else { $null })
    if ($g.state -eq 'kicked') { Ev 'Gpt' "limit-watch: gpt worker started again after usage limit - $($g.job)"; Say "gpt kicked $($g.job)" }
    elseif ($g.state -eq 'waiting' -and $gs.notice -ne "$($g.ended)") { Ev 'Gpt' "limit-watch: gpt usage limit - waiting - next try $(& $hm $g.next) - $($g.job)"; Say "gpt waiting $($g.job)" }
    $gs.notice = "$($g.ended)"
    $state['Gpt'] = $gs
  }
}

if (-not $DryRun) {
  $out = [ordered]@{ _at = $now.ToString('s') }
  foreach ($k in ($state.Keys | Sort-Object)) { $out[$k] = $state[$k] }
  New-Item -ItemType Directory -Force $dir | Out-Null
  [IO.File]::WriteAllText($stFile, ($out | ConvertTo-Json -Depth 4 -Compress), (New-Object Text.UTF8Encoding $false))
}
