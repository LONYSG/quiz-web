// =============================================================================
// ★★★ R147 2부 2-6 — 데스크탑 일꾼이 서버 PC 로 상태를 넣고 할 일을 받아 가는 받는 쪽(끌어가기)
//   서버 PC ~quizadmin/.ssh/authorized_keys 의 일꾼 열쇠 줄: command="node …/admin/dist/agentRecv.js",no-port-forwarding,no-pty,no-agent-forwarding,no-X11-forwarding
//   입력(stdin JSON · 64KB 까지): { status: {...}, results: [{ id, ok, text }] } → 상태 파일 · 할 일 결과를 적고
//   출력(stdout JSON): 아직 안 가져간 할 일 [{ id, name }] (가져감으로 표시) — 이름은 정해진 것만(그 밖은 버림)
// =============================================================================
import { readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs';
import path from 'node:path';
import { loadConfig } from './config.js';
import { DESKTOP_JOBS, readJobs, writeJobs, type DesktopJobName } from './routes/ops.js';

const MAX = 64 * 1024;
export function receive(dir: string, raw: string, now = new Date()): { out: { id: string; name: string }[]; problem: string | null } {
  if (raw.length > MAX) return { out: [], problem: '너무 큼' };
  let msg: { status?: unknown; results?: unknown };
  try {
    msg = JSON.parse(raw || '{}');
  } catch {
    return { out: [], problem: 'JSON 아님' };
  }
  if (typeof msg !== 'object' || msg === null || Array.isArray(msg)) return { out: [], problem: '꼴 틀림' };
  mkdirSync(dir, { recursive: true });
  if (msg.status && typeof msg.status === 'object' && !Array.isArray(msg.status)) {
    const f = path.join(dir, 'desktop-status.json');
    writeFileSync(`${f}.tmp`, JSON.stringify({ at: now.toISOString(), data: msg.status }).slice(0, MAX));
    renameSync(`${f}.tmp`, f);
  }
  const jobs = readJobs(dir);
  // PowerShell 은 한 개짜리 배열을 객체 하나로 내보낸다 → 배열로
  const results = Array.isArray(msg.results) ? msg.results : msg.results && typeof msg.results === 'object' ? [msg.results] : [];
  if (results.length) {
    for (const r of results.slice(0, 20) as { id?: unknown; ok?: unknown; text?: unknown }[]) {
      const j = jobs.find((x) => x.id === r?.id);
      if (!j) continue;
      j.state = r.ok === true ? 'done' : r.ok === 'dropped' ? 'dropped' : 'failed';
      j.doneAt = now.toISOString();
      j.result = String(r.text ?? '').slice(0, 300);
    }
  }
  const out: { id: string; name: string }[] = [];
  for (const j of jobs) {
    if (j.state !== 'queued') continue;
    if (!DESKTOP_JOBS.includes(j.name as DesktopJobName)) {
      j.state = 'dropped';
      j.result = '모르는 일 이름 — 버림';
      continue;
    }
    j.state = 'taken';
    j.takenAt = now.toISOString();
    out.push({ id: j.id, name: j.name });
  }
  writeJobs(dir, jobs);
  return { out, problem: null };
}

if (process.argv[1] && /agentRecv\.js$/.test(process.argv[1])) {
  const cfg = loadConfig();
  const raw = readFileSync(0, 'utf8');
  const r = receive(cfg.dataDir, raw);
  if (r.problem) {
    console.error(`[agent-recv] ✘ ${r.problem}`);
    process.exit(65);
  }
  process.stdout.write(JSON.stringify(r.out));
}
