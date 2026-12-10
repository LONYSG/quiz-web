#!/usr/bin/env node
// =============================================================================
// worker-log.mjs — 작업 창(Main · Gen · Verify)의 "시작 · 말 받음 · 멈춤"을 한 줄씩 적는다 (2026-12-09)
//   찬종: "데스크탑에서 관리가 되니까 이제 작업 시작할때, 끝날때 로그 잘 남겨서 너가 파악이 용이할 수 있도록 해"
//
//   Claude Code 의 훅(.claude/settings.local.json — 데스크탑에만 둔다)이 부른다:
//     SessionStart → node scripts/worker-log.mjs start
//     UserPromptSubmit → node scripts/worker-log.mjs prompt
//     Stop → node scripts/worker-log.mjs stop        (Claude 가 대답을 마치고 멈출 때마다 = 판이 끝났거나 물음에서 멈춘 때)
//   훅이 표준 입력으로 주는 JSON(session_id · transcript_path · prompt …)을 읽는다. 없어도 돈다.
//   창 이름은 환경 변수 QUIZ_WINDOW(main-remote.ps1 · claude4.ps1 이 넣는다) — 없으면 "?".
//
//   ★ R148 — 단계(작업 창이 스스로 부른다 · docs/16 "단계 표"):
//     node scripts/worker-log.mjs stage <n> <m> <단계 이름…> [--round R148]
//     → events.log 에 "단계 n / m 이름" 한 줄 + tmp/main-remote/stage-<창>.json(판 · n · m · 이름 · 시각 · 단계 표 · 지난 단계 시작 시각)
//     판 이름은 --round 가 없으면 ai-out/briefs/<창>.md 첫 줄의 "[MAIN R148 …" 에서 · 단계 표는 지시서의 "단계 표: 1 이름 · 2 이름 …" 줄에서
//     단계 표가 없는 지시서면 `stage 0 0 -` → 화면은 "단계 표 없음"(막대 대신 걸린 시간만)
//   적는 곳: tmp/main-remote/events.log (git 밖 · 설계 창이 `main-remote.ps1 -Status` 로 읽는다)
//   ★ 어떤 일이 있어도 조용히 0 으로 끝난다 — 기록이 작업을 막거나 늦추면 안 된다.
// =============================================================================
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'tmp', 'main-remote');
const one = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

function readStdin() {
  try {
    if (process.stdin.isTTY) return {};
    const raw = readFileSync(0, 'utf8');
    return raw.trim() ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function git(args) {
  try {
    return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', timeout: 8000, stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}

/** 대화 기록(jsonl)의 끝에서 Claude 의 마지막 말을 찾는다 */
function lastSay(file) {
  try {
    if (!file || !existsSync(file)) return '';
    const lines = readFileSync(file, 'utf8').trimEnd().split('\n').slice(-80).reverse();
    for (const ln of lines) {
      let j;
      try { j = JSON.parse(ln); } catch { continue; }
      if (j?.type !== 'assistant') continue;
      const parts = j.message?.content;
      const text = Array.isArray(parts) ? parts.filter((p) => p?.type === 'text').map((p) => p.text).join(' ') : typeof parts === 'string' ? parts : '';
      if (text.trim()) return text;
    }
  } catch { /* 못 읽으면 비운다 */ }
  return '';
}

/** 방금(20분 안) 바뀐 보고 파일 */
function freshReports() {
  try {
    const d = path.join(ROOT, 'ai-out');
    const now = Date.now();
    return readdirSync(d)
      .filter((f) => /^[RGV]\d+.*\.txt$/.test(f))
      .map((f) => ({ f, t: statSync(path.join(d, f)).mtimeMs }))
      .filter((x) => now - x.t < 20 * 60 * 1000)
      .sort((a, b) => b.t - a.t)
      .slice(0, 3)
      .map((x) => x.f);
  } catch {
    return [];
  }
}

/** 지시서 첫 줄에서 판 이름 · "단계 표:" 줄에서 단계 이름들 */
export function briefInfo(text) {
  const lines = String(text || '').split(/\r?\n/);
  const head = lines.find((l) => l.trim()) || '';
  const m = head.match(/^\[(?:MAIN|GEN|VERIFY|설계)\s+([RGV]\d+)/);
  let table = [];
  for (const l of lines.slice(0, 60)) {
    const t = l.match(/단계 표[:：]\s*(.+)$/);
    if (!t) continue;
    table = t[1].replace(/[.。]\s*$/, '').split(/\s+·\s+/).map((x) => x.trim().match(/^(\d+)\s+(.+)$/)).filter(Boolean)
      .map((x) => ({ n: Number(x[1]), name: x[2].trim().slice(0, 40) }));
    if (table.length) break;
  }
  return { round: m ? m[1] : '', table };
}

function stageEvent(win, ts, args) {
  const ri = args.indexOf('--round');
  let round = '';
  if (ri >= 0) { round = one(args[ri + 1], 30); args = args.slice(0, ri).concat(args.slice(ri + 2)); }
  const n = Math.max(0, Math.min(99, parseInt(args[0], 10) || 0));
  const m = Math.max(0, Math.min(99, parseInt(args[1], 10) || 0));
  const name = one(args.slice(2).join(' '), 40) || '-';
  let info = { round: '', table: [] };
  try { info = briefInfo(readFileSync(path.join(ROOT, 'ai-out', 'briefs', `${win.toLowerCase()}.md`), 'utf8')); } catch { /* 지시서 없음 */ }
  if (!round) round = info.round || '-';
  const f = path.join(DIR, `stage-${win}.json`);
  let prev = null;
  try { prev = JSON.parse(readFileSync(f, 'utf8')); } catch { /* 처음 */ }
  const hist = prev && prev.round === round && Array.isArray(prev.history) ? prev.history.filter((h) => h.n !== n).slice(-40) : [];
  if (n > 0) hist.push({ n, name, at: ts });
  hist.sort((a, b) => a.n - b.n);
  const st = { window: win, round, n, m, name, at: ts, table: n > 0 ? info.table : [], history: hist };
  mkdirSync(DIR, { recursive: true });
  writeFileSync(`${f}.tmp`, JSON.stringify(st), 'utf8');
  renameSync(`${f}.tmp`, f);
  return n > 0 ? `단계 ${n} / ${m} ${name} · ${round}` : `단계 표 없음 · ${round}`;
}

try {
  const ev = process.argv[2] || 'event';
  if (ev === 'stage') {
    const win = process.env.QUIZ_WINDOW || '?';
    const now = new Date();
    const ts = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
    const what = stageEvent(win, ts, process.argv.slice(3));
    mkdirSync(DIR, { recursive: true });
    appendFileSync(path.join(DIR, 'events.log'), `${ts} [${win}] ${what}\n`, 'utf8');
    process.exit(0);
  }
  const inp = ev === 'stage' ? {} : readStdin();
  const win = process.env.QUIZ_WINDOW || '?';
  const now = new Date();
  const ts = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
  const sid = one(inp.session_id, 8);
  let line = `${ts} [${win}] `;
  if (ev === 'start') {
    line += `시작 · 세션 ${sid || '-'} · 커밋 ${git(['log', '-1', '--format=%h %s']) || '-'}`;
  } else if (ev === 'prompt') {
    line += `말 받음 · ${one(inp.prompt, 120) || '(내용 모름)'}`;
  } else if (ev === 'stop') {
    const dirty = git(['status', '--porcelain']).split('\n').filter(Boolean).length;
    const ahead = git(['rev-list', '--count', '@{u}..HEAD']);
    const rep = freshReports();
    line += `멈춤 · 커밋 ${git(['log', '-1', '--format=%h %s']) || '-'}`;
    line += ` · 안 올린 커밋 ${ahead || '?'} · 커밋 안 한 파일 ${dirty}`;
    if (rep.length) line += ` · 방금 쓴 보고 ${rep.join(' ')}`;
    const say = one(lastSay(inp.transcript_path), 260);
    if (say) line += ` · 마지막 말: ${say}`;
  } else {
    line += ev;
  }
  mkdirSync(DIR, { recursive: true });
  appendFileSync(path.join(DIR, 'events.log'), line + '\n', 'utf8');
} catch { /* 조용히 */ }
process.exit(0);
