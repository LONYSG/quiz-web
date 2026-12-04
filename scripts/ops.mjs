#!/usr/bin/env node
// =============================================================================
// 운영자 메뉴 — ops.bat 이 부른다 (찬종 2026-10-24: "선택 · 계정 이름 입력만 하면 명령어는 알아서")
//
//   번호를 고르고 묻는 것(아이디 · 포인트 · 메모)만 적으면 기존 스크립트를 올바른 인자로 대신 부른다.
//   ★ DB 를 바꾸는 항목(포인트 · 비밀번호 · 처리 표시 · 채택)은 반드시 ① 무엇을 할지 보여 주고 ② y 를 받고 ③ 먼저 백업한다.
//   ★★ R100 (A · 찬종 2026-11-13) — ③ 은 "같은 DB 의 덤프가 6시간 안이면 건너뜀"(BACKUP_FRESH_HOURS · 0 = 늘 뜸).
//     이 넷은 행 하나를 고치는 일이고 point_grants · app_reports.handled_at · question_feedback 에 남아
//     손으로 되돌릴 수 있다 — 매번 전체 덤프(≈190MB · 수십 초)는 과하다. 메뉴 12(DB 백업)는 늘 뜬다.
//   ★ 새 규칙을 만들지 않는다 — 거부(봇 계정 · 범위 밖 포인트 · 없는 번호)는 각 스크립트의 것을 그대로 쓴다.
//   ★★★ R137 (찬종 12-02) — 계정 · 제보 · 예외 메뉴(4~14 · 21 · 22)는 **실 서버(서버 노트북)** 에 한다: ssh quizdojang 으로 노트북의
//     스크립트를 부르고(remote-run.mjs) 백업도 노트북에서 뜬다. 개발 서버 · 이 PC 일(15~20)은 그대로 이 PC.
//
// 사용법:  ops.bat   (또는 node scripts/ops.mjs)
// =============================================================================

import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { fileURLToPath } from 'node:url';
import { DEFAULT_KEEP, freshHours } from './backup-prune.mjs';
import { encodeRemote } from './remote-run.mjs';
import { devOverrides } from './dev-env.mjs';
import { portPids, windowPids } from './ops-lib.mjs';
import { parseCodeChoice, playDir } from './play-tree.mjs';
import { liveStartRefusal, refusalText } from './live-guard.mjs';
import { dockerSpawnArgs } from './docker-bin.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
try { process.loadEnvFile?.(path.join(ROOT, '.env')); } catch { /* 없어도 됨 */ }
const PORT = process.env.PORT ?? '3000';
const DEV_PORT = devOverrides().PORT; // ★ R078 — 개발 서버(기본 3001)
const rl = createInterface({ input, output });
rl.on('close', () => { console.log('\n[ops] 끝'); process.exit(0); }); // Ctrl+C · 입력 끝

const q = (s) => `"${String(s).replace(/"/g, '""')}"`;
const line = (ch = '─', n = 60) => console.log(ch.repeat(n));
function run(cmd, { quiet = false } = {}) {
  console.log(`\n$ ${cmd}`);
  const r = spawnSync(cmd, { cwd: ROOT, shell: true, stdio: quiet ? 'pipe' : 'inherit', encoding: 'utf8' });
  return r.status === 0;
}
const out = (cmd) => spawnSync(cmd, { cwd: ROOT, shell: true, stdio: 'pipe', encoding: 'utf8' }).stdout ?? '';
async function ask(label, { required = true, def = null } = {}) {
  for (;;) {
    const v = (await rl.question(`${label}${def != null ? ` [${def}]` : ''}: `)).trim();
    if (v) return v;
    if (def != null) return String(def);
    if (!required) return '';
  }
}
async function yes(label = '진행할까요?') {
  const v = (await rl.question(`${label} (y/N): `)).trim().toLowerCase();
  return v === 'y' || v === 'yes';
}
// ★★★ R137 — 계정 · 제보 · 예외 = 실 서버(서버 노트북 · `ssh quizdojang`)
//   옛: 이 메뉴들이 작업 PC 의 DATABASE_URL(= 11-30 16:05 에 멈춘 옛 Docker 사본)을 보고 있었다 → 실 서버에 아무 일도 안 했다.
//   이제 노트북의 스크립트를 ssh 로 부른다(docs/25 12절과 같은 길): cd /srv/quizdojang/current && sudo -u quiz node --env-file=.env scripts/remote-run.mjs <base64>
//   인자(닉네임 · 메모의 한글 · 일본어)는 base64 로 넘긴다 — cmd · ssh · 원격 셸을 지나며 깨지지 않게(remote-run.mjs).
//   백업: 바꾸기 전 노트북에 BACKUP_FRESH_HOURS(기본 6시간) 안 덤프가 없으면 `sudo quizdojang-backup ops` 로 하나 뜬다(노트북 매일 04:30 백업과 별개).
const SSH_HOST = process.env.OPS_SSH_HOST || 'quizdojang';
const REMOTE_DIR = '/srv/quizdojang/current';
const UNREACHABLE = '서버에 닿지 않음 — 집 망 또는 Tailscale 확인 (ssh quizdojang)';
function sshRun(cmd, { timeoutMs = 120_000 } = {}) {
  const r = spawnSync('ssh', ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=8', SSH_HOST, cmd], { stdio: 'pipe', encoding: 'utf8', timeout: timeoutMs });
  if (r.error || r.status === 255) throw new Error(UNREACHABLE);
  return { code: r.status ?? 1, out: r.stdout ?? '', err: r.stderr ?? '' };
}
/** 노트북에서 scripts/<script> 를 부른다 — 찍힌 글을 그대로 보이고 { code, out, err } */
function remote(script, args = [], { quiet = false } = {}) {
  console.log(`\n$ [실 서버] node scripts/${script} ${args.map((a) => (/[\s"]/.test(a) ? q(a) : a)).join(' ')}`);
  const r = sshRun(`cd ${REMOTE_DIR} && sudo -u quiz node --env-file=.env scripts/remote-run.mjs ${encodeRemote(script, args)}`);
  if (/Cannot find module .*remote-run\.mjs/.test(r.err)) throw new Error('노트북에 아직 remote-run.mjs 가 없다 — R137 실 반영(quizdojang-deploy) 뒤에 된다');
  if (!quiet) {
    if (r.out.trim()) console.log(r.out.replace(/\s+$/, ''));
    if (r.err.trim()) console.log(r.err.replace(/\s+$/, ''));
  }
  return r;
}
/** 바꾸기 전 노트북 백업(덤프가 BACKUP_FRESH_HOURS 안이면 건너뜀 · 0 = 늘 뜸) */
function backupRemoteIfStale() {
  const hours = freshHours(process.env);
  if (hours > 0) {
    const r = sshRun(`find /var/backups/quizdojang -maxdepth 1 -name 'quizweb-*.dump' -mmin -${Math.round(hours * 60)} -printf '%f\\n' | sort | tail -1`);
    const fresh = r.out.trim();
    if (fresh) return console.log(`\n[ops] 실 서버 최근 백업 있음(${fresh} · ${hours}시간 안) — 건너뜀`);
  }
  console.log('\n[ops] 실 서버에서 먼저 백업합니다 (sudo quizdojang-backup ops)');
  const b = sshRun('sudo /usr/local/bin/quizdojang-backup ops', { timeoutMs: 600_000 });
  if (b.code !== 0) throw new Error(`백업이 실패해서 멈춥니다 — 아무것도 바꾸지 않았습니다. ${b.err.trim().split('\n').at(-1) ?? ''}`);
}
const splitLogins = (raw) => [...new Set(raw.split(/[\s,]+/).map((x) => x.trim().toLowerCase()).filter(Boolean))];
/** 아이디들을 실 서버에서 보여 주고 있는 것 · 없는 것으로 */
function showAccounts(logins) {
  const r = remote('accounts-list.mjs', ['--show', logins.join(',')]);
  const missing = [...r.out.matchAll(/✗ 없는 아이디: (\S+)/g)].map((m) => m[1]);
  return { found: logins.filter((l) => !missing.includes(l)), missing };
}

// ── 메뉴 항목
function listAccounts() {
  line();
  remote('accounts-list.mjs');
  line();
}

// ★★ R100 (C) — 아이디 여러 개(쉼표 · 공백) · 같은 포인트 · 같은 메모 · 확인 한 번 · 백업 한 번(A 규칙)
async function grantPoints() {
  console.log('\n■ 포인트 주기 [실 서버] (points-grant · reason=admin) — 아이디 여러 개는 쉼표나 띄어쓰기로');
  const logins = splitLogins(await ask('아이디(예: yuja0218, 123qwe)'));
  const { found, missing } = showAccounts(logins);
  if (!found.length) return console.log('  지급할 아이디가 없습니다');
  if (missing.length && !(await yes(`  없는 아이디 ${missing.length}개(${missing.join(', ')})는 빼고 나머지 ${found.length}명만 진행할까요?`))) return console.log('  취소');
  const points = await ask('포인트(1~1000)');
  const note = await ask('메모(받는 사람 토스트에 안 보임 · 기록용)', { required: false, def: '운영자 지급' });
  console.log(`\n  ${found.length}명(${found.join(', ')}) 에게 각각 ${points}P · 메모 "${note}"`);
  if (!(await yes())) return console.log('  취소');
  backupRemoteIfStale();
  const r = remote('points-grant.mjs', ['--login', found.join(','), '--points', points, '--reason', 'admin', '--note', note, '--yes'], { quiet: true });
  const lines = `${r.out}\n${r.err}`.split(/\r?\n/).filter((l) => /^\[(grant|points)\]/.test(l));
  for (const l of lines) console.log(`  ${l}`);
  const ok = lines.filter((l) => l.includes('✔')).length;
  console.log(`\n  → ${ok}명 지급 · 실패 ${found.length - ok}${missing.length ? ` (없는 아이디 ${missing.length}개는 뺌)` : ''}`);
}

// ★★★ R109 (D-369) — 베타(지인) 주소 표시 켜기/끄기(아이디 여러 개 · 보여 주기 → 확인 → 실행)
async function friendSet() {
  console.log('\n■ 지인 표시 켜기/끄기 [실 서버] — 켜진 계정만 베타 주소에 들어갈 수 있다 (아이디 여러 개는 쉼표나 띄어쓰기로)');
  remote('friend-set.mjs', ['--list']);
  const logins = splitLogins(await ask('아이디(예: yuja0218, 123qwe)'));
  if (!logins.length) return console.log('  아이디가 없습니다');
  const which = await ask('켜기 = 1 · 끄기 = 2', { def: '1' });
  const flag = which.trim() === '2' ? '--off' : '--on';
  remote('friend-set.mjs', ['--login', logins.join(','), flag]);
  if (!(await yes())) return console.log('  취소');
  backupRemoteIfStale();
  remote('friend-set.mjs', ['--login', logins.join(','), flag, '--yes']);
}

async function resetPassword() {
  console.log('\n■ 비밀번호 초기화 [실 서버] — 무작위 6자 임시 비밀번호로 바꾸고, 그 사람은 다음 로그인 때 새 비밀번호를 반드시 정하게 된다');
  const [login] = splitLogins(await ask('아이디'));
  if (!login || !showAccounts([login]).found.length) return;
  if (!(await yes(`${login} 의 비밀번호를 무작위 6자로 초기화할까요? (기존 로그인은 전부 풀립니다)`))) return console.log('  취소');
  backupRemoteIfStale();
  remote('reset-password.mjs', [login]);
  console.log('\n  → 위에 찍힌 6자를 본인에게: "이것으로 로그인하면 새 비밀번호 화면이 뜬다"');
}

function reports(all = false) {
  remote('reports-report.mjs', ['--no-bots', ...(all ? ['--all'] : [])]);
}

async function handleReports() {
  console.log('\n■ 제보 처리 표시 [실 서버] (reports-handle)');
  const ids = await ask('제보 번호(여러 개는 쉼표 · 예 32,33)');
  const note = await ask('메모(예 "R066 반영" · "답변함")');
  console.log(`\n  #${ids} → 처리됨 · 메모 "${note}"`);
  if (!(await yes())) return console.log('  취소');
  backupRemoteIfStale();
  remote('reports-handle.mjs', ['--id', ids, '--note', note, '--yes']);
}

async function adoptFeedback() {
  console.log('\n■ 문제 평가 채택 [실 서버] (+5P 기본) — 번호(f#)는 먼저 9번 메뉴로 본다');
  const id = await ask('평가 번호(f# 의 숫자)');
  const points = await ask('포인트', { def: 5 });
  const note = await ask('메모', { required: false, def: '제보 채택' });
  remote('feedback-adopt.mjs', ['--id', id, '--points', points, '--note', note]);
  if (!(await yes())) return console.log('  취소');
  backupRemoteIfStale();
  remote('feedback-adopt.mjs', ['--id', id, '--points', points, '--note', note, '--yes']);
}

// ★★★ R137 — 통계 제외 딱지(예외 · 봇): 아이디 또는 닉네임 → 계정 보여 주기 → 1 예외 · 2 봇 · 3 떼기 → 메모 → y → 실행
async function statExclude() {
  console.log('\n■ 예외 · 봇 딱지 [실 서버] — 딱지 붙은 사람의 기록은 통계(정답률 · 난이도 · 사람 수 …)에서 빠진다');
  console.log('   예외 = 통계에서만 뺌(포인트 · 띠 · 채택은 그대로) · 봇 = 검사 계정(포인트 주기 · 채택도 거절)');
  const what = await ask('1 = 붙이기/떼기 · 2 = 예외 목록 · 3 = 봇까지 목록', { def: '1' });
  if (what === '2' || what === '3') return void remote('stat-exclude.mjs', ['--list', ...(what === '3' ? ['--bots'] : [])]);
  const term = await ask('아이디 또는 닉네임(일부만 써도 됨)');
  const f = remote('stat-exclude.mjs', ['--find', term]);
  const ids = [...f.out.matchAll(/^ {2}(\S+) · /gm)].map((m) => m[1]);
  if (!ids.length) return console.log('  맞는 계정이 없습니다');
  let login = ids[0];
  if (ids.length > 1) {
    ids.forEach((id, i) => console.log(`   [${i + 1}] ${id}`));
    const n = Number(await ask('몇 번 계정?'));
    if (!(n >= 1 && n <= ids.length)) return console.log('  취소');
    login = ids[n - 1];
  }
  const act = await ask(`${login} — 예외로 붙이기 = 1 · 봇으로 붙이기 = 2 · 떼기 = 3`);
  if (!['1', '2', '3'].includes(act)) return console.log('  취소');
  const args = act === '3' ? ['--off', login] : ['--on', login, '--kind', act === '1' ? 'exception' : 'bot', '--note', await ask('메모 한 줄(예: OCR+AI 자동 입력 · 본인 확인 12-02)')];
  const pre = remote('stat-exclude.mjs', args);
  if (pre.code !== 2) return; // 이미 그 딱지 · 없음 · 오류 — 스크립트가 말한 그대로
  if (!(await yes())) return console.log('  취소');
  backupRemoteIfStale();
  remote('stat-exclude.mjs', [...args, '--yes']);
}

// ★★★ R137 — 상태 = 서버 노트북의 quizdojang-status(걸려 멈출 수 있어 timeout 40초) + 이 PC 의 개발 서버 한 줄
async function status() {
  line();
  console.log('  [실 서버 — 서버 노트북]');
  try {
    const r = sshRun('timeout 40 sudo /usr/local/bin/quizdojang-status', { timeoutMs: 60_000 });
    console.log((r.out + r.err).replace(/\s+$/, '') || '  (빈 답)');
    if (r.code === 124) console.log('  ★ 40초 안에 끝나지 않아 끊었다(위까지가 받은 것)');
  } catch (e) {
    console.log(`  ✗ ${e.message}`);
  }
  console.log('\n  [이 PC — 개발 · 검사]');
  // ★ R139 0부 — docker 는 docker-bin 으로(데스크탑 = WSL 안의 docker · 셸 없이 인자 배열)
  const dockerRun = (args) => { const [c, a] = dockerSpawnArgs(args); return spawnSync(c, a, { stdio: 'pipe', encoding: 'utf8', windowsHide: true, timeout: 30_000 }); };
  const docker = dockerRun(['info']).status === 0;
  const dbUp = docker && (dockerRun(['inspect', '-f', '{{.State.Health.Status}}', 'quiz-web-db']).stdout ?? '').trim() === 'healthy';
  const devH = await healthOf(DEV_PORT);
  console.log(`  Docker ${docker ? '켜짐' : '꺼짐'} · 개발 · 검사 DB ${dbUp ? '정상' : '꺼짐'} · 개발 서버(${DEV_PORT}) ${devH ? `켜짐 · 기동 ${new Date(devH.bootedAt).toLocaleString('ko-KR')}` : '꺼짐'} · 개발 트리 HEAD ${out('git rev-parse --short HEAD').trim()}`);
  line();
}

// ★★★ R137 — 로그 = 서버 노트북의 journalctl(게임 서버 · 터널 마지막 40줄씩)
function openLogs() {
  for (const unit of ['quizdojang', 'cloudflared']) {
    try {
      const r = sshRun(`sudo journalctl -u ${unit} -n 40 --no-pager -o short-iso`, { timeoutMs: 60_000 });
      console.log(`\n  ── [실 서버] journalctl -u ${unit} 마지막 40줄`);
      for (const l of (r.out + r.err).split('\n').filter(Boolean)) console.log(`  │ ${l}`);
    } catch (e) {
      return console.log(`  ✗ ${e.message}`);
    }
  }
}

// ★★★ R137 — 실 서버 백업을 하나 뜨고 작업 PC backups/server/ 로 가져온다(docs/25 12절 · scp)
function backupPull() {
  console.log('\n[ops] 실 서버에서 백업을 뜹니다 (sudo quizdojang-backup ops)');
  const b = sshRun('sudo /usr/local/bin/quizdojang-backup ops && ls -1t /var/backups/quizdojang/quizweb-*.dump | head -1', { timeoutMs: 600_000 });
  const file = b.out.trim().split('\n').at(-1);
  if (b.code !== 0 || !file) return console.log(`  ✗ 백업 실패: ${b.err.trim().split('\n').at(-1) ?? ''}`);
  const dir = path.join(ROOT, 'backups', 'server');
  mkdirSync(dir, { recursive: true });
  console.log(`  → ${file} 를 backups/server/ 로 가져옵니다`);
  const c = spawnSync('scp', ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=8', `${SSH_HOST}:${file}`, dir], { stdio: 'inherit', timeout: 1_800_000 });
  console.log(c.status === 0 ? `  ✓ backups/server/${path.posix.basename(file)}` : '  ✗ 가져오기 실패(노트북에는 백업이 남아 있다)');
}

/** /healthz 본문(응답 없으면 null) */
async function healthOf(port) {
  try {
    const res = await fetch(`http://localhost:${port}/healthz`, { signal: AbortSignal.timeout(1500) });
    return res.ok ? await res.json().catch(() => ({})) : null;
  } catch { return null; }
}

// ★ R078 (D-332) — 메뉴 1 은 먼저 "어느 코드로 켤까요?" · 서버가 이미 떠 있으면 묻지 않는다(play.mjs 가 건너뛴다고 알린다)
async function playOn() {
  // ★★ R131 D-2 — 실 서버는 서버 노트북 → 코드 고르기를 묻기 전에 막는다(play.mjs 도 다시 막는다)
  const refusal = liveStartRefusal({ port: PORT });
  if (refusal) return console.log(refusalText(refusal));
  if (await healthOf(PORT)) return run('node scripts/play.mjs');
  const tree = existsSync(path.join(playDir(), '.git'));
  console.log(`\n  어느 코드로 켤까요?${tree ? '' : '  (플레이 트리가 아직 없음 — 먼저 만듭니다 · 처음 한 번 몇 분)'}`);
  console.log('   [1] main 최신 (origin/main 을 받아서 · 기본)');
  console.log(`   [2] 지금 플레이 트리 그대로${tree ? ` (${out(`git -C "${playDir()}" log -1 --format="%h %cd" --date=format:%m-%d_%H:%M`).trim()})` : ''}`);
  console.log('   [3] 태그·커밋 직접 입력 (되돌리기)');
  let code;
  for (;;) {
    code = parseCodeChoice(await rl.question('  고르기 [1]: '));
    if (code) break;
    console.log('  1 · 2 · 3 중 하나');
  }
  if (code.kind === 'ref' && !code.ref) {
    const tags = out('git tag -l "play/*" --sort=-creatordate').split(/\r?\n/).filter(Boolean).slice(0, 5);
    if (tags.length) console.log(`  최근 태그: ${tags.join(' · ')}`);
    code.ref = await ask('  태그 또는 커밋');
  }
  const arg = code.kind === 'latest' ? 'latest' : code.kind === 'keep' ? 'keep' : code.ref;
  run(`node scripts/play.mjs --code=${q(arg)}`);
}

// ★ R078 (D-333) — 개발 서버(이 트리 · 3001 · quizweb_dev) — 새 창 quiz-web-dev · 로그 tmp/ops/dev.log
async function devOn() {
  if (await healthOf(DEV_PORT)) return console.log(`  개발 서버가 이미 켜져 있습니다 — http://localhost:${DEV_PORT}`);
  const runner = path.join(ROOT, 'scripts', 'ops-run.mjs');
  spawn(`start "quiz-web-dev" cmd /k "chcp 65001 >nul && title quiz-web-dev && node ${runner} dev npm run dev"`, { cwd: ROOT, shell: true, detached: true, stdio: 'ignore' }).unref();
  console.log('  새 창(quiz-web-dev)에서 개발 서버를 켭니다 — 첫 빌드 · 개발 DB migrate 뒤 응답을 기다립니다(최대 90초)');
  const until = Date.now() + 90_000;
  while (Date.now() < until) {
    await new Promise((r) => setTimeout(r, 2000));
    const h = await healthOf(DEV_PORT);
    if (h) return console.log(`  ✓ 개발 서버 켜짐 — http://localhost:${DEV_PORT} (DB quizweb_dev · 세션 쿠키 따로 · 화면은 이 트리의 마지막 npm run build)`);
  }
  console.log(`  ✗ 90초 안에 응답 없음 — 창(quiz-web-dev) · tmp/ops/dev.log 를 보세요(개발 DB 가 없으면 메뉴 17 먼저)`);
}

async function devOff() {
  const pids = portPids(DEV_PORT);
  const wins = windowPids('dev');
  for (const pid of [...pids, ...wins]) spawnSync(`taskkill /PID ${pid} /T /F`, { shell: true, stdio: 'pipe' });
  const until = Date.now() + 15_000;
  while (portPids(DEV_PORT).length && Date.now() < until) await new Promise((r) => setTimeout(r, 500));
  const left = portPids(DEV_PORT);
  console.log(left.length ? `  ✗ 포트 ${DEV_PORT} 아직 떠 있음(PID ${left.join(',')})` : `  ✓ 개발 서버 꺼짐(포트 ${DEV_PORT} 비어 있음 · 창 ${wins.length}개 닫음)`);
}

async function devDbRefresh() {
  console.log('\n■ 개발 DB 새로 복사 — 지금 quizweb 를 통째로 quizweb_dev 에(몇 분 · quizweb 는 읽기만)');
  if (await healthOf(DEV_PORT)) return console.log('  개발 서버가 켜져 있습니다 — 먼저 메뉴 16(끄기)');
  if (!(await yes('quizweb_dev 를 지우고 다시 복사할까요?'))) return console.log('  취소');
  run('npm run db:dev-init -- --refresh');
}

async function pruneBackups() {
  const { pickPrune } = await import('./backup-prune.mjs');
  const dir = path.join(ROOT, 'backups');
  const names = existsSync(dir) ? readdirSync(dir) : [];
  const gone = pickPrune(names, DEFAULT_KEEP);
  // ★ R095 (D-352) — backup.mjs 와 같은 규칙: DB 이름마다 최신 N(quizweb-… · quizweb_dev-… 따로) · ★ R100 (B) 5 → 3
  if (!gone.length) return console.log(`  지울 백업이 없습니다(DB 이름마다 덤프 ${DEFAULT_KEEP}개 이하)`);
  console.log(`  지울 것 ${gone.length}개: ${gone.join(' · ')}`);
  if (!(await yes('지울까요?'))) return console.log('  그만둠');
  run(`node scripts/backup.mjs --prune-only --keep ${DEFAULT_KEEP}`);
}

// ★★ R100 (D2) — 메모리 점검 · 정리: 보기 → y → "끝낼 것"(고아 · 6시간 넘은 검사용 chrome)만 · 실 서버 · dev 서버는 안 건드림
async function memCheck() {
  run('node scripts/mem-check.mjs');
  if (!(await yes('\n위 "끝낼 것"(✗ 표시)을 끝내고 남은 임시 폴더를 지울까요?'))) return console.log('  그만둠');
  run('node scripts/mem-check.mjs --kill');
}

const MENU = [
  ['1', '(옮김) 실 서버 켜기 — ★ 실 서버는 서버 노트북(R131) · 여기서는 안내만', playOn],
  ['2', '(옮김) 실 서버 켜기(빌드 건너뜀) — 안내만', () => run('node scripts/play.mjs --no-build --code=keep')],
  ['3', '(옮김) 실 서버 · 터널 끄기 — 안내만', () => run('node scripts/play.mjs --stop')],
  ['4', '[실 서버] 지금 상태 (노트북 quizdojang-status) + 이 PC 개발 서버 한 줄', status],
  ['5', '[실 서버] 계정 목록 (잔액 · 가입 · 마지막 판 · 딱지)', listAccounts],
  ['6', '[실 서버] 포인트 주기 (아이디 여러 개 — 쉼표 · 띄어쓰기)', grantPoints],
  ['7', '[실 서버] 비밀번호 초기화 (무작위 6자 + 다음 로그인 때 바꾸게)', resetPassword],
  ['8', '[실 서버] 제보 보기 — 처리 안 된 것', () => reports(false)],
  ['9', '[실 서버] 문제 평가(👍/👎) 보고', () => remote('feedback-report.mjs', ['--no-bots'])],
  ['10', '[실 서버] 제보 처리 표시', handleReports],
  ['11', '[실 서버] 문제 평가 채택 (+5P)', adoptFeedback],
  ['12', '[실 서버] DB 백업 뜨고 이 PC backups/server/ 로 가져오기', backupPull],
  ['13', '[실 서버] 제보 보기 — 전부(처리된 것 포함)', () => reports(true)],
  ['14', '[실 서버] 로그 보기 (게임 서버 · 터널 journalctl 마지막 40줄)', openLogs],
  // ★ R074 (§F ①) — 백업은 만들 때마다 최신 5개만 남긴다 · 이 줄은 덤프 없이 정리만(지울 목록을 보여 주고 y)
  // ★ R078 — 15~17 은 개발 서버 · 18 플레이 트리(브리핑 번호) → 백업 정리는 15 에서 19 로 옮겼다
  ['15', `개발 서버 켜기 (이 트리 · ${DEV_PORT} · quizweb_dev · 새 창)`, devOn],
  ['16', '개발 서버 끄기', devOff],
  ['17', '개발 DB 새로 복사 (지금 quizweb 통째 · 몇 분)', devDbRefresh],
  ['18', '플레이 트리 만들기 / 상태 (HEAD · 태그 · lock 해시 · 디스크)', () => run('node scripts/play.mjs --tree')],
  ['19', `이 PC 사본 DB 백업 정리 (backups/ · DB 이름마다 최신 ${DEFAULT_KEEP}개만 남김 · zip · backups/server 는 그대로)`, pruneBackups],
  ['20', '메모리 점검 · 정리 (남은 검사용 chrome · 고아 node · 임시 폴더)', memCheck],
  ['21', '[실 서버] 지인 표시 켜기/끄기 (베타 주소에 들어갈 계정 · 아이디 여러 개)', friendSet],
  ['22', '[실 서버] 예외 · 봇 딱지 붙이기/떼기/목록 (통계에서 빼는 사람 · 아이디 또는 닉네임)', statExclude],
  ['0', '끝'],
];

async function main() {
  console.log(`\n★ quiz-web 운영자 메뉴  — 계정 · 제보 · 예외 = 실 서버(노트북 · ssh quizdojang) · 개발 = 이 PC`);
  console.log(`  (DB 를 바꾸는 일은 확인 → 노트북 백업(${freshHours(process.env)}시간 안 백업이 있으면 건너뜀) → 실행 · 12 는 늘 새로 뜸)`);
  for (;;) {
    console.log('');
    for (const [k, label] of MENU) console.log(`  ${k.padStart(2)}  ${label}`);
    const pick = (await rl.question('\n번호: ')).trim();
    const item = MENU.find(([k]) => k === pick);
    if (!item) { console.log('  없는 번호'); continue; }
    if (item[0] === '0') break;
    try { await item[2](); } catch (e) { console.log(`\n  ✗ ${e.message}`); }
  }
}

main().finally(() => { rl.close(); });
