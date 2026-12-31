// gpt 러너(모든 창) — 아무 창에서나 gpt(Codex)에게 일 하나를 맡긴다. gpt 는 매번 새로 불린다(기억 없음 — 할 일은 전부 brief 파일에).
//   node scripts/gpt-run.mjs --brief <지시 md 파일> --out <경로>[,<경로>…] [--read] [--model astra] [--label 짧은이름] [--wait]
//     --brief  gpt 가 할 일 전체를 적은 md(부르는 창이 쓴다 · ai-talk 글이어도 된다)
//     --out    gpt 가 쓸 수 있는 파일 전부(이것 말고는 쓰지 않는다 — 프롬프트에 박는다)
//     --read   의견 묻기: 샌드박스 read-only · 답(마지막 메시지 전체)을 --out 첫 경로에 받는다
//     --image  붙일 사진(쉼표로 여럿 · codex exec -i · 독립 사진 검수 docs/30)
//     --effort low|medium|high(astra 는 주지 않으면 high · 12-06 찬종)
//     --model  없으면 Codex 기본(~/.codex/config.toml) · astra = 상위 모델(아래 MODELS 표) · 그 밖의 값은 그대로 -m 으로
//     --search 웹 검색 켜기(codex --search exec — --search 는 exec 앞 · 2026-11-27 재료 조사 시범)
//     --label  기록 · 상태에 보일 짧은 이름(없으면 brief 파일 이름)
//     --account 1|2  gpt 계정을 못박는다(없으면 자동 — 로그인된 계정 가운데 줄이 짧은 쪽 · 한도에 걸린 계정은 피한다). 못박은 일은 한도에 걸려도 다른 계정으로 안 옮긴다
//     --wait   상태 파일이 끝날 때까지 기다렸다가(5초마다 · 최대 60분) 결과 한 줄을 찍는다. 없으면 id 만 찍고 끝
//   node scripts/gpt-run.mjs --status   줄 · 도는 것 · 최근 10개
//   node scripts/gpt-run.mjs --worker   일꾼(gpt-run.bat 이 이 꼴로 돈다 — 직접 칠 일 없음 · 계정은 환경 변수 GPT_RUN_ACCOUNT 또는 --account)
//   node scripts/gpt-run.mjs --kick [--min 30] [--now <시각>] [--dry]   ★ R150 A-2 — 한도 지킴이(limit-watch.ps1)가 15분마다 부른다:
//     일꾼이 안 돌고 · 줄 맨 앞 일이 한도(limit)로 멈췄고 · 멈춘 지 --min 분이 지났으면 일꾼을 다시 띄운다(같은 일 · 풀릴 때까지 — 횟수 상한 없음).
//     한도가 아닌 실패(failed)는 줄에서 빠지므로 건드리지 않는다. 결과 한 줄 JSON {state: none|busy|not-limit|waiting|kicked, job, ended, next, accounts: [계정마다 같은 꼴]}
//     맨 위 state 는 두 계정 가운데 더 알릴 것(kicked > waiting > busy > not-limit > none). 다른 계정이 살아 있으면 기다리지 않고 그쪽 줄로 옮긴다(moved: 옮긴 계정)
//
// ★ 계정 둘(G193 · 2026-12-31): 계정 1 = ~/.codex · 계정 2 = ~/.codex2(codex 를 띄울 때 CODEX_HOME 으로 준다). 로그인 = 그 폴더에 auth.json 이 있는지만 본다(내용은 열지 않는다).
//   계정 2 로그인(찬종이 한 번): PowerShell 에서  $env:CODEX_HOME="$HOME\.codex2"; codex login
//   줄 · 잠금 · 일꾼이 계정마다 따로라 두 일이 동시에 돈다(같은 계정 안에서는 한 번에 하나). --out 이 겹치는 일은 앞 일과 같은 계정에 세운다(같은 파일을 동시에 쓰지 않게).
//   한도: 그 계정에 표시(limit-<계정>.json · 30분)를 남기고, 다른 계정이 살아 있으면 멈춘 일과 뒤에 선 일을 그쪽 줄로 옮긴다. 둘 다 한도면 줄에 남아 지킴이를 기다린다.
//   시험: 환경 변수 GPT_RUN_DIR 를 주면 줄 · 상태 · 잠금 · 기록을 모두 그 폴더에서 본다(진짜 tmp/gpt-run 을 건드리지 않게)
//     그때만 GPT_RUN_HOMES(두 계정의 집 · 쉼표) · GPT_RUN_CODEX(codex 대신 부를 명령)도 듣는다 — 시험 파일 scripts/gpt-run-check.mjs
//
// 흐름: 부르면 tmp/gpt-run/queue/<id>.json(계정 2 는 queue-2/)에 일을 적고, 그 계정의 일꾼이 안 돌고 있으면 떨어진 새 창(최소화)으로 gpt-run.bat 을 띄운다.
//   (Claude 창 안 배경 실행은 그 창이 한도로 끊기면 같이 죽었다 — gpt-cards 의 교훈) 일꾼은 줄을 한 번에 하나씩 차례로 돌고 줄이 비면 끝난다.
//   잠금 tmp/gpt-run.lock(계정 2 는 gpt-run-2.lock · 죽은 pid 의 잠금은 무시) · 일마다 상태 tmp/gpt-run/<id>.json(queued | running | done | failed | limit) · 기록 tmp/gpt-run.log
// 끝 판정: --out 마다 — JSON 이면 파일이 있고 "done": true · 아니면 비어 있지 않음 · 쓰기 모드는 이번 실행 중에 새로 쓴 파일이어야 함.
//   안 되면 한 번 더 · 또 안 되면 failed 로 두고 다음 일. 사용량 한도가 보이면 다른 계정으로 옮기거나, 못 옮기면 그 일을 limit 로 두고 그 계정의 줄을 멈춘다(남은 일 · 그 일은 줄에 남아 다시 부르면 이어서).
// AGENTS.md 3-3 이 gpt 쪽 규칙이다(이 러너가 부른 실행에서는 --out 경로만 쓴다).
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(ROOT);

// Codex 모델 이름(2026-11-27 ~/.codex/models_cache.json 에서 확인 · 짧은 시험 호출로 확인 — ai-out/R122.txt)
const MODELS = { astra: 'gpt-6.3-astra', sol: 'gpt-6.2-sol' };
const DIR = process.env.GPT_RUN_DIR || 'tmp/gpt-run';
const TEST = !!process.env.GPT_RUN_DIR;
const HOMES = (TEST && process.env.GPT_RUN_HOMES?.split(',')) || [path.join(os.homedir(), '.codex'), path.join(os.homedir(), '.codex2')];
const CODEX = (TEST && process.env.GPT_RUN_CODEX) || 'codex';
const ACCOUNTS = [1, 2];
const other = (n) => 3 - n;
const qdir = (n) => (n === 1 ? `${DIR}/queue` : `${DIR}/queue-${n}`);
const lockFile = (n) => `${TEST ? DIR : 'tmp'}/gpt-run${n === 1 ? '' : '-' + n}.lock`;
const markFile = (n) => `${DIR}/limit-${n}.json`;
const LOG = process.env.GPT_RUN_DIR ? `${DIR}/gpt-run.log` : 'tmp/gpt-run.log';
const LIMIT_MIN = 30; // 한도에 걸린 계정을 이만큼 피한다(지킴이의 재시도 간격과 같음)
const JOB_TIMEOUT_MS = 60 * 60 * 1000;
const LIMIT_RE = /hit your usage limit|usage limit|rate limit|try again at|quota|\b429\b/i;

for (const n of ACCOUNTS) fs.mkdirSync(qdir(n), { recursive: true });
const argv = process.argv.slice(2);
const flag = (k) => argv.includes(k);
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
const local = (t = new Date()) => new Date(t.getTime() - t.getTimezoneOffset() * 60000).toISOString(); // 이 PC 시각(KST)
const stamp = () => local().slice(0, 19).replace('T', ' ');
const rel = (p) => path.relative(ROOT, path.resolve(p)).split(path.sep).join('/');
const readJson = (p) => { try { return JSON.parse(fs.readFileSync(p, 'utf8').replace(/^﻿/, '')); } catch { return null; } };
const writeJson = (p, j) => { const t = `${p}.tmp${process.pid}`; fs.writeFileSync(t, JSON.stringify(j, null, 2)); fs.renameSync(t, p); };
const statusPath = (id) => `${DIR}/${id}.json`;
const setStatus = (id, patch) => { const s = { ...(readJson(statusPath(id)) || {}), ...patch }; writeJson(statusPath(id), s); return s; };
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const lockPid = (n) => { try { const pid = Number(fs.readFileSync(lockFile(n), 'utf8')); return pid && alive(pid) ? pid : 0; } catch { return 0; } };
const queue = (n) => fs.readdirSync(qdir(n)).filter((f) => f.endsWith('.json')).sort().map((f) => readJson(`${qdir(n)}/${f}`)).filter(Boolean);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── 계정 ──
const accountArg = (v) => { if (v === undefined) return 0; const n = Number(v); if (!ACCOUNTS.includes(n)) { console.error(`--account 는 1 또는 2: ${v}`); process.exit(64); } return n; };
const loggedIn = (n) => fs.existsSync(path.join(HOMES[n - 1], 'auth.json')); // 있는지만 — 내용은 열지 않는다
const parse = (t) => (t ? new Date(t.replace(' ', 'T')) : null);
// 한도에 걸린 지 LIMIT_MIN 분이 안 됐나 — 표시 파일 또는 줄 맨 앞 일의 limit
function limited(n, now = new Date()) {
  const head = queue(n)[0];
  const s = head && readJson(statusPath(head.id));
  return [readJson(markFile(n))?.at, s?.state === 'limit' ? s.endedAt : null].some((t) => { const d = parse(t); return d && now - d < LIMIT_MIN * 60000; });
}
const canTake = (n, now) => loggedIn(n) && !limited(n, now);
function pick(out) {
  const same = ACCOUNTS.find((n) => queue(n).some((j) => j.out.some((p) => out.includes(p))));
  if (same) return same;
  const inn = ACCOUNTS.filter(loggedIn);
  const free = inn.filter((n) => !limited(n));
  return (free.length ? free : inn).sort((a, b) => queue(a).length - queue(b).length || a - b)[0] || 1;
}
// 떨어진 새 창(최소화) — 이 창이 끊겨도 일꾼은 산다. Start-Process 가 끝날 때까지 기다린다
// (detached 로 띄우고 바로 끝내면 부른 쪽이 끝나며 아직 창을 못 연 powershell 도 같이 정리됐다 — 2026-11-27 시험)
// 계정은 환경 변수로 넘긴다(gpt-run.bat 은 그대로 — 도는 중인 bat 을 고치면 cmd 가 끝난 뒤 엉뚱한 자리부터 읽는다)
const startWorker = (n) => spawnSync('powershell', ['-NoProfile', '-Command', `Start-Process -FilePath '${path.join(ROOT, 'gpt-run.bat')}' -WindowStyle Minimized`], { stdio: 'ignore', windowsHide: true, env: { ...process.env, GPT_RUN_ACCOUNT: String(n) } });
// n 의 줄에서 옮길 수 있는 일(못박지 않은 것)을 전부 to 로. 상태를 먼저 고치고 줄 파일을 한 번에 옮긴다(rename) — 두 줄에 같이 있는 순간이 없다
function moveJobs(n, to) {
  const moved = [];
  for (const job of queue(n).filter((j) => !j.pin)) {
    const was = readJson(statusPath(job.id)) || {};
    setStatus(job.id, { state: 'queued', account: to, movedFrom: n });
    try { fs.renameSync(`${qdir(n)}/${job.id}.json`, `${qdir(to)}/${job.id}.json`); } catch { writeJson(statusPath(job.id), was); continue; }
    log(job, 'moved', { account: to, last: `계정 ${n} 한도 → 계정 ${to}` });
    moved.push(job.id);
  }
  if (moved.length && !lockPid(to)) startWorker(to);
  return moved;
}

// ── 부르기 ──
function enqueue() {
  const brief = opt('--brief');
  const outRaw = opt('--out');
  if (!brief || !outRaw) { console.error('쓰는 법: node scripts/gpt-run.mjs --brief <md> --out <경로>[,<경로>…] [--read] [--model astra] [--label 이름] [--account 1|2] [--wait]'); process.exit(64); }
  if (!fs.existsSync(brief)) { console.error(`brief 파일이 없음: ${brief}`); process.exit(66); }
  const out = outRaw.split(',').map((s) => s.trim()).filter(Boolean).map(rel);
  const read = flag('--read');
  const model = opt('--model') || '';
  // ★ 12-06 찬종 "gpt astra 한테 맡겨 normal 이상으로 · sol 쓰지 말고" — --effort low|medium|high · astra 는 주지 않으면 high
  const effort = opt('--effort') || (model === 'astra' ? 'high' : '');
  const search = flag('--search');
  // ★ 12-06 — 사진 붙이기(codex exec -i) · 독립 사진 검수(docs/30) — 쉼표로 여럿
  const images = (opt('--image') || '').split(',').map((s) => s.trim()).filter(Boolean).map(rel);
  const label = (opt('--label') || path.basename(brief, path.extname(brief))).replace(/[^\p{L}\p{N}_-]+/gu, '-').slice(0, 40);
  const pin = accountArg(opt('--account'));
  if (pin && !loggedIn(pin)) { console.error(`계정 ${pin} 이 로그인돼 있지 않음(${HOMES[pin - 1]})`); process.exit(69); }
  const account = pin || pick(out);
  const t = new Date();
  const id = `${local(t).replace(/[-:]/g, '').replace('T', '-').slice(0, 15)}${String(t.getMilliseconds()).padStart(3, '0')}-${label}`;
  const job = { id, label, brief: rel(brief), out, read, model, effort, search, images, ...(pin ? { pin } : {}), queuedAt: stamp() };
  writeJson(statusPath(id), { ...job, account, state: 'queued' });
  writeJson(`${qdir(account)}/${id}.json`, job);
  log(job, 'queued', { account });
  if (!lockPid(account)) startWorker(account);
  return id;
}

async function wait(id) {
  const t0 = Date.now();
  while (Date.now() - t0 < 60 * 60 * 1000) {
    const s = readJson(statusPath(id));
    if (s && ['done', 'failed', 'limit'].includes(s.state)) {
      console.log(`${id} ${s.state} — 계정 ${s.account ?? 1} · ${s.min ?? '?'}분 · tokens ${s.tokens ?? '?'} · ${s.last || ''}`);
      process.exit(s.state === 'done' ? 0 : s.state === 'limit' ? 2 : 1);
    }
    await sleep(5000);
  }
  console.log(`${id} 아직 안 끝남(60분) — node scripts/gpt-run.mjs --status`);
  process.exit(3);
}

// ── 일꾼 ──
const prompt = (job) => {
  const outs = job.out.join(' · ');
  const head = `AGENTS.md 를 따른다. 이번 실행은 러너(scripts/gpt-run.mjs)가 부른 것이다(AGENTS.md 3-3). ${job.brief} 를 읽고 그대로 한다.`;
  // ★★★ R146 D2 — 읽기 모드(사진 검수 등)에서 codex 가 지시 파일을 못 열었다(읽기 승인 · R143 · R145 · V127) → 지시 글을 프롬프트 본문에 그대로 붙인다(파일을 열 필요 없음)
  if (job.read) {
    let body = '';
    try { body = fs.readFileSync(job.brief, 'utf8'); } catch {}
    const inl = body && body.length <= 60000 ? `\n\n아래가 ${job.brief} 의 내용 전부다(파일을 열 필요 없다 — 이 글대로 한다):\n<<<지시\n${body.trim()}\n지시>>>` : '';
    return `${head}${inl}\n이번은 읽기 모드다 — 파일을 쓰지 않는다(어떤 파일도). ai-talk 글은 쓰지 않는다. 묻지 말고 끝까지. 답 전체를 마지막 메시지로.`;
  }
  return `${head}\n쓸 수 있는 파일 = ${outs} 뿐(그 밖의 파일은 쓰지 않는다). ai-talk 글은 쓰지 않는다. 묻지 말고 끝까지. JSON 결과는 다 쓴 뒤 한 번에 저장하고 맨 위에 "done": true. 마지막 메시지는 한 줄(무엇을 · 몇 장 · 걸린 것).`;
};

const mtime = (p) => { try { return fs.statSync(p).mtimeMs; } catch { return 0; } };
function check(job, before) {
  for (const p of job.out.slice(0, job.read ? 1 : undefined)) {
    let txt; try { txt = fs.readFileSync(p, 'utf8'); } catch { return `없음 ${p}`; }
    if (!txt.trim()) return `빈 파일 ${p}`;
    if (!job.read && mtime(p) <= (before[p] || 0)) return `이번에 안 씀 ${p}`;
    if (/\.json$/i.test(p)) { const j = readJson(p); if (!j || j.done !== true) return `done:true 없음 ${p}`; }
  }
  return '';
}

const runCodex = (job, n) => new Promise((resolve) => {
  const lastFile = job.read ? job.out[0] : `${DIR}/${job.id}.last.txt`;
  if (job.read) fs.mkdirSync(path.dirname(lastFile), { recursive: true });
  const a = [...(job.search ? ['--search'] : []), 'exec', '-s', job.read ? 'read-only' : 'workspace-write', '--skip-git-repo-check', '-o', lastFile];
  if (job.model) a.push('-m', MODELS[job.model] || job.model);
  if (job.effort) a.push('-c', `model_reasoning_effort=${job.effort}`);
  for (const f of job.images || []) a.push('-i', JSON.stringify(f));
  a.push('-');
  const env = { ...process.env, CODEX_HOME: HOMES[n - 1] }; delete env.GPT_RUN_ACCOUNT;
  const p = spawn(CODEX, a, { shell: true, stdio: ['pipe', 'ignore', 'pipe'], env });
  let err = '';
  p.stderr.on('data', (d) => { err = (err + d).slice(-4000); });
  p.stdin.end(prompt(job));
  const kill = setTimeout(() => { try { p.kill(); } catch {} }, JOB_TIMEOUT_MS);
  p.on('close', (code) => {
    clearTimeout(kill);
    let last = ''; try { last = fs.readFileSync(lastFile, 'utf8').trim().split('\n').pop().trim(); } catch {}
    const tk = [...err.matchAll(/tokens used\s*([\d,]+)/gi)].pop();
    resolve({ code, err, last, tokens: tk ? tk[1].replace(/,/g, '') : '' });
  });
});

function log(job, state, extra = {}) {
  const f = [stamp(), `계정${extra.account ?? 1}`, job.id, job.label, job.brief, job.out.join(','), job.model || '(기본)', state, extra.min ?? '', extra.tokens ?? '', (extra.last || '').replace(/\s+/g, ' ').slice(0, 200)];
  fs.appendFileSync(LOG, f.join(' | ') + '\n');
}

function lock(n) {
  // 잠금 — 계정마다 한 번에 일꾼 하나(죽은 pid 의 잠금은 지운다)
  for (;;) {
    try { fs.writeFileSync(lockFile(n), String(process.pid), { flag: 'wx' }); return true; } catch {
      const pid = lockPid(n);
      if (pid && pid !== process.pid) { console.log(`계정 ${n} 일꾼이 이미 도는 중(pid ${pid}) — 끝냄`); return false; }
      try { fs.unlinkSync(lockFile(n)); } catch {}
    }
  }
}

async function worker() {
  const n = accountArg(opt('--account') ?? process.env.GPT_RUN_ACCOUNT) || 1;
  const unlock = () => { try { if (Number(fs.readFileSync(lockFile(n), 'utf8')) === process.pid) fs.unlinkSync(lockFile(n)); } catch {} };
  process.on('exit', unlock); process.on('SIGINT', () => process.exit(130)); process.on('SIGTERM', () => process.exit(143));
  process.title = `gpt-run 계정 ${n}`;
  // 줄이 비어 잠금을 푼 바로 그때 들어온 일이 남지 않게, 푼 뒤 한 번 더 본다
  for (;;) {
    if (!lock(n)) return 0;
    console.log(`${stamp()} 계정 ${n} 일꾼 시작(pid ${process.pid})`);
    const code = await drain(n);
    unlock();
    if (code || !queue(n).length) return code;
  }
}

async function drain(n) {
  for (;;) {
    const job = queue(n)[0];
    if (!job) { console.log(`${stamp()} 줄이 비었음 — 끝`); return 0; }
    const t0 = Date.now();
    setStatus(job.id, { state: 'running', account: n, startedAt: stamp(), pid: process.pid });
    let r, bad = 'x', attempt = 0;
    while (bad && attempt < 2) {
      attempt++;
      console.log(`${stamp()} ${job.id} 시작(${attempt}차)`);
      const before = Object.fromEntries(job.out.map((p) => [p, mtime(p)]));
      r = await runCodex(job, n);
      bad = check(job, before);
      if (bad && LIMIT_RE.test(r.err + '\n' + r.last)) {
        const min = ((Date.now() - t0) / 60000).toFixed(1);
        setStatus(job.id, { state: 'limit', endedAt: stamp(), min, tokens: r.tokens, last: (r.last || r.err.trim().split('\n').pop() || '').slice(0, 300) });
        log(job, 'limit', { account: n, min, tokens: r.tokens, last: r.last || r.err.slice(-200) });
        writeJson(markFile(n), { at: stamp(), job: job.id });
        const moved = canTake(other(n)) ? moveJobs(n, other(n)) : [];
        if (moved.length) console.log(`${stamp()} 계정 ${n} 한도 — ${moved.length}개를 계정 ${other(n)} 줄로 옮김`);
        else console.log(`${stamp()} 계정 ${n} 한도 — 이 계정의 줄을 멈춤(남은 일은 줄에 그대로 · 다시 부르면 이어서)`);
        return 2;
      }
      if (bad) console.log(`${stamp()} ${job.id} 안 됨: ${bad}`);
    }
    const min = ((Date.now() - t0) / 60000).toFixed(1);
    const state = bad ? 'failed' : 'done';
    setStatus(job.id, { state, endedAt: stamp(), min, tokens: r.tokens, exit: r.code, last: (bad ? `${bad} · ${r.last}` : r.last).slice(0, 300) });
    if (!bad) { try { fs.unlinkSync(markFile(n)); } catch {} }
    log(job, state, { account: n, min, tokens: r.tokens, last: bad ? `${bad} · ${r.last}` : r.last });
    console.log(`${stamp()} ${job.id} ${state} — ${min}분 · ${r.last}`);
    try { fs.unlinkSync(`${qdir(n)}/${job.id}.json`); } catch {}
  }
}

// ── ★ R150 A-2 — 한도로 멈춘 일을 다시 세운다(한도 지킴이가 부른다) ──
function kickOne(n, min, now) {
  if (lockPid(n)) return { account: n, state: 'busy' };
  const head = queue(n)[0];
  if (!head) return { account: n, state: 'none' };
  const s = readJson(statusPath(head.id)) || {};
  if (s.state !== 'limit') return { account: n, state: 'not-limit', job: head.id, was: s.state || '' };
  const dry = flag('--dry') || undefined;
  const ended = parse(s.endedAt);
  const next = ended && !isNaN(ended) ? new Date(ended.getTime() + min * 60000) : now;
  const iso = (t) => local(t).slice(0, 19);
  const again = iso(new Date(now.getTime() + min * 60000));
  // 다른 계정이 살아 있으면 기다리지 않고 옮긴다(그쪽도 한도로 멈춘 줄이 있으면 둘이 각자 다시 돈다 — 한 줄로 몰리지 않게)
  const o = queue(other(n))[0];
  const stuck = o && readJson(statusPath(o.id))?.state === 'limit';
  if (!head.pin && !stuck && canTake(other(n), now) && (dry || moveJobs(n, other(n)).includes(head.id))) return { account: n, state: 'kicked', job: head.id, ended: s.endedAt, next: again, moved: other(n), dry };
  if (now < next) return { account: n, state: 'waiting', job: head.id, ended: s.endedAt, next: iso(next) };
  if (!dry) {
    setStatus(head.id, { kicks: (s.kicks || 0) + 1, kickedAt: stamp() });
    log(head, 'kick', { account: n, last: `한도 지킴이 — ${s.kicks ? s.kicks + 1 + '번째 ' : ''}다시 띄움` });
    startWorker(n);
  }
  return { account: n, state: 'kicked', job: head.id, ended: s.endedAt, next: again, dry };
}
function kick() {
  const min = Number(opt('--min') || LIMIT_MIN);
  const now = opt('--now') ? new Date(opt('--now')) : new Date();
  const accounts = ACCOUNTS.map((n) => kickOne(n, min, now));
  const rank = ['kicked', 'waiting', 'busy', 'not-limit', 'none'];
  const top = [...accounts].sort((a, b) => rank.indexOf(a.state) - rank.indexOf(b.state) || String(a.next ?? '').localeCompare(String(b.next ?? '')))[0];
  console.log(JSON.stringify({ ...top, accounts }));
}

// ── 상태 ──
function status() {
  for (const n of ACCOUNTS) {
    const pid = lockPid(n), q = queue(n);
    console.log(`계정 ${n}: ${loggedIn(n) ? '로그인됨' : '로그인 안 됨'}${limited(n) ? ' · 한도' : ''} · 일꾼 ${pid ? `도는 중(pid ${pid})` : '안 돎'} · 줄 ${q.length ? q.map((j) => j.id).join(' · ') : '비어 있음'}`);
  }
  const all = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => readJson(`${DIR}/${f}`)).filter((s) => s && s.id).sort((a, b) => (a.id < b.id ? 1 : -1)).slice(0, 10);
  console.log('\n| id | 계정 | 상태 | 모델 | 분 | tokens | 마지막 한 줄 |\n|---|---|---|---|---|---|---|');
  for (const s of all) console.log(`| ${s.id} | ${s.account ?? 1} | ${s.state} | ${s.model || '기본'} | ${s.min ?? ''} | ${s.tokens ?? ''} | ${(s.last || '').replace(/\|/g, '/').slice(0, 80)} |`);
}

if (flag('--kick')) kick();
else if (flag('--status')) status();
else if (flag('--worker')) process.exit(await worker());
else { const id = enqueue(); if (flag('--wait')) await wait(id); else console.log(id); }
