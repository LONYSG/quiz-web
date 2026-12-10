// =============================================================================
// ★★★ R147 2부 2-6 · ★ R148 1부 B — 데스크탑 일꾼이 서버 PC 로 상태를 넣고 할 일을 받아 가는 받는 쪽(끌어가기)
//   서버 PC ~quizadmin/.ssh/authorized_keys 의 일꾼 열쇠 줄: command="node …/admin/dist/agentRecv.js",no-port-forwarding,no-pty,no-agent-forwarding,no-X11-forwarding
//   입력(stdin JSON · 6MB 까지): { status: {...}, work: {...}|null, bodies: {hash, reports:{이름:글}, todo:글}|null, results: [{ id, ok, text }] }
//     → desktop-status.json(상태 + 작업 · 512KB 까지) · desktop-bodies.json(보고 본문 · 찬종-확인 — 바뀌었을 때만 옴) · 할 일 결과
//   출력(stdout JSON): 아직 안 가져간 할 일 [{ id, name }] (가져감으로 표시) — 이름은 정해진 것만(그 밖은 버림)
//   ★ 받은 글은 저장만 한다(화면은 글로만 보인다 — HTML 로 넣지 않는다 · docs/32 보안)
// =============================================================================
import { readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs';
import path from 'node:path';
import { loadConfig } from './config.js';
import { DESKTOP_JOBS, readJobs, writeJobs, type DesktopJobName } from './routes/ops.js';

export const RECV_MAX = 6 * 1024 * 1024;
export const STATUS_MAX = 512 * 1024;
export const BODIES_MAX = 5 * 1024 * 1024;
const REPORT_NAME = /^[RGV]\d{1,4}[A-Za-z0-9가-힣_.-]{0,40}$/;

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
function atomic(f: string, text: string): void {
  writeFileSync(`${f}.tmp`, text);
  renameSync(`${f}.tmp`, f);
}

/** 본문 묶음 — 이름 · 크기를 걸러서 저장 */
export function cleanBodies(b: unknown): { hash: string; reports: Record<string, string>; todo: string } | null {
  if (!isObj(b)) return null;
  const reports: Record<string, string> = {};
  if (isObj(b.reports)) {
    for (const [k, v] of Object.entries(b.reports).slice(0, 30)) {
      if (REPORT_NAME.test(k) && typeof v === 'string') reports[k] = v.slice(0, 220 * 1024);
    }
  }
  return {
    hash: String(b.hash ?? '').slice(0, 40),
    reports,
    todo: typeof b.todo === 'string' ? b.todo.slice(0, 130 * 1024) : '',
  };
}

export function receive(dir: string, raw: string, now = new Date()): { out: { id: string; name: string }[]; problem: string | null } {
  if (raw.length > RECV_MAX) return { out: [], problem: '너무 큼' };
  let msg: {
    status?: unknown;
    work?: unknown;
    bodies?: unknown;
    results?: unknown;
  };
  // PowerShell 5 는 파이프로 넘길 때 맨 앞에 BOM 을 붙인다($OutputEncoding 이 BOM 없는 UTF-8 이어도 — R148 에서 잰 것: EF BB BF 한 번 또는 두 번) → 떼고 읽는다
  raw = String(raw ?? '').replace(/^[﻿\s]+/, '');
  try {
    msg = JSON.parse(raw || '{}');
  } catch {
    return { out: [], problem: 'JSON 아님' };
  }
  if (typeof msg !== 'object' || msg === null || Array.isArray(msg)) return { out: [], problem: '꼴 틀림' };
  mkdirSync(dir, { recursive: true });
  if (isObj(msg.status)) {
    const text = JSON.stringify({
      at: now.toISOString(),
      data: msg.status,
      work: isObj(msg.work) ? msg.work : null,
    });
    // 너무 크면 작업(work)을 빼고 상태만(상태는 늘 들어가야 켜짐/꺼짐이 맞다)
    atomic(
      path.join(dir, 'desktop-status.json'),
      text.length <= STATUS_MAX
        ? text
        : JSON.stringify({
            at: now.toISOString(),
            data: msg.status,
            work: null,
            workDropped: text.length,
          }).slice(0, STATUS_MAX),
    );
  }
  const bodies = cleanBodies(msg.bodies);
  if (bodies) {
    const t = JSON.stringify({ at: now.toISOString(), ...bodies });
    if (t.length <= BODIES_MAX) atomic(path.join(dir, 'desktop-bodies.json'), t);
  }
  const jobs = readJobs(dir);
  // PowerShell 은 한 개짜리 배열을 객체 하나로 내보낸다 → 배열로
  const results = Array.isArray(msg.results) ? msg.results : msg.results && typeof msg.results === 'object' ? [msg.results] : [];
  if (results.length) {
    for (const r of results.slice(0, 20) as {
      id?: unknown;
      ok?: unknown;
      text?: unknown;
    }[]) {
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

/** 저장된 본문 */
export function readBodies(dir: string): {
  at: string;
  hash: string;
  reports: Record<string, string>;
  todo: string;
} | null {
  try {
    return JSON.parse(readFileSync(path.join(dir, 'desktop-bodies.json'), 'utf8'));
  } catch {
    return null;
  }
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
