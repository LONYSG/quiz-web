// =============================================================================
// ★★★ R147 2부 2-4 · 2-5 · 2-6 — 공지 · 방 · 서버 다시 켜기 · 백업 · 로그 · 데스크탑(끌어가기 — 서버 PC 는 데스크탑 열쇠가 없다)
// =============================================================================
import type express from 'express';
import type { Request } from 'express';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { NOTICE_MAX } from '@quiz/shared';
import { type Act, type Deps, UserError } from '../app.js';
import { audit, redact } from '../audit.js';
import type { CommandName } from '../commands.js';

const BACKUP_FRESH_MS = 6 * 3600_000;

export interface BackupRow {
  file: string;
  at: string;
  bytes: number;
  kind: 'daily' | 'deploy' | 'admin' | 'other';
}
export interface StatusJson {
  uptimeSec?: number;
  release?: string;
  releaseAt?: string;
  memUsed?: number;
  memTotal?: number;
  diskUsed?: number;
  diskTotal?: number;
  rebootRequired?: boolean;
  autoRestarts?: number;
  services?: Record<string, string>;
  offsite?: { ok: boolean; at?: string; text?: string };
}

const parseJson = <T>(s: string): T | null => {
  try {
    return JSON.parse(s) as T;
  } catch {
    return null;
  }
};

/** 바꾸는 일 앞 — 같은 DB 의 백업이 6시간 안에 없으면 먼저 백업(끝날 때까지 최대 3분 기다림) */
export async function ensureRecentBackup(d: Deps, req: Request): Promise<void> {
  const r = await d.run('backups');
  const list = r.ok ? (parseJson<BackupRow[]>(r.out) ?? []) : [];
  const newest = list.map((b) => new Date(b.at).getTime()).sort((a, b) => b - a)[0] ?? 0;
  if (Date.now() - newest < BACKUP_FRESH_MS) return;
  const s = await d.run('backupNow');
  if (!s.ok) {
    await audit(d.db, req, '백업 뜨기(바꾸기 전)', null, `실패: ${s.err.slice(0, 200)}`, false);
    throw new UserError('먼저 뜨는 백업이 안 됐어요 — 바꾸지 않았어요(로그를 봐 주세요)', 503);
  }
  for (let i = 0; i < 90; i += 1) {
    const st = await d.run('backupState');
    if (!/activating|active/.test(st.out.trim()) || /inactive|failed/.test(st.out)) break;
    await new Promise((ok) => setTimeout(ok, 2000));
  }
  await audit(d.db, req, '백업 뜨기(바꾸기 전)', null, '6시간 안 백업 없음 → 먼저 뜸', true);
}

// ── 데스크탑 자료(서버 PC 자료 폴더 — 일꾼이 끌어감)
// R148: Design(설계 창 — 예약 작업 QuizDesign · 고정 할 말) · "이어 하기"(open <창> resume — 고정 할 말 하나 · scripts/desktop-agent.ps1 $RESUME) 를 더함
export const DESKTOP_JOBS = [
  'shutdown',
  'restart',
  'open Main',
  'open Gen',
  'open Verify',
  'open Design',
  'open Video', // R151 D — 영상 창(이어 하기 없음)
  'open Main resume',
  'open Gen resume',
  'open Verify resume',
  'close Main',
  'close Gen',
  'close Verify',
  'close Design',
  'close Video',
] as const;
export type DesktopJobName = (typeof DESKTOP_JOBS)[number];
export interface DesktopJob {
  id: string;
  name: DesktopJobName;
  at: string;
  state: 'queued' | 'taken' | 'done' | 'failed' | 'dropped';
  takenAt?: string;
  doneAt?: string;
  result?: string;
}
const jobsFile = (dir: string) => path.join(dir, 'desktop-jobs.json');
const statusFile = (dir: string) => path.join(dir, 'desktop-status.json');
export function readJobs(dir: string): DesktopJob[] {
  if (!existsSync(jobsFile(dir))) return [];
  const raw = parseJson<unknown>(readFileSync(jobsFile(dir), 'utf8'));
  // 깨진 줄(null · 글자 · id 없는 것)은 버린다 — 한 줄 때문에 일꾼 받기 전체가 멈추지 않게(R148 에서 잰 것: null 한 줄에 받는 쪽이 죽음)
  return Array.isArray(raw)
    ? (raw.filter((j) => j && typeof j === 'object' && typeof (j as DesktopJob).id === 'string') as DesktopJob[])
    : [];
}
export function writeJobs(dir: string, jobs: DesktopJob[]): void {
  mkdirSync(dir, { recursive: true });
  const f = jobsFile(dir);
  writeFileSync(`${f}.tmp`, JSON.stringify(jobs.slice(-50)));
  renameSync(`${f}.tmp`, f);
}
export function readDesktopStatus(dir: string): { at: string; data: Record<string, unknown> } | null {
  return existsSync(statusFile(dir)) ? parseJson(readFileSync(statusFile(dir), 'utf8')) : null;
}

/** ★★★ R175 — 새벽 예약 배포: 걸린 예약 · 지난 결과(파일이 없거나 깨졌으면 null) */
export interface DeployPlan {
  plan: { due: string; sha: string; state: string; noticeMissing: boolean } | null;
  last: { due: string; sha: string; result: string; reason: string | null; cutSec: number | null; rolledBack: boolean } | null;
}
export function readDeployPlan(dir: string): DeployPlan {
  const read = (f: string): Record<string, unknown> | null => {
    try {
      const v = parseJson<Record<string, unknown>>(readFileSync(path.join(dir, f), 'utf8'));
      return v && typeof v.due === 'number' ? v : null;
    } catch {
      return null;
    }
  };
  const p = read('plan.json');
  const l = read('last.json');
  return {
    plan: p && { due: new Date(Number(p.due)).toISOString(), sha: String(p.sha), state: String(p.state), noticeMissing: !!p.pinnedAt && !p.noticeAt },
    last: l && {
      due: new Date(Number(l.due)).toISOString(),
      sha: String(l.sha),
      result: String(l.result),
      reason: l.reason ? redact(String(l.reason)).slice(0, 200) : null,
      cutSec: typeof l.cutSec === 'number' ? l.cutSec : null,
      rolledBack: l.rolledBack === true,
    },
  };
}

/** 다시 켜기 예약(공지 후 N분 뒤) — 메모리 + 자료 폴더(관리 프로그램이 다시 켜져도 이어짐) */
let restartTimer: NodeJS.Timeout | null = null;
const planFile = (dir: string) => path.join(dir, 'restart-plan.json');

export function opsRoutes(app: express.Express, d: Deps, act: Act): void {
  const { db, game, run, cfg } = d;

  // ── 점검 공지
  app.get('/api/notice', async (_req, res) => {
    const rows = (await db.query(`SELECT id::text, text, starts_at, ends_at, active, created_at FROM site_notice ORDER BY created_at DESC LIMIT 20`)).rows;
    res.json({
      rows,
      current: rows.find((r) => (r as { active: boolean; ends_at: Date }).active && new Date((r as { ends_at: Date }).ends_at) > new Date()) ?? null,
    });
  });
  const setNotice = async (req: Request, text: string, minutes: number) => {
    await db.tx(async (c) => {
      await c.query(`UPDATE site_notice SET active = false WHERE active`);
      await c.query(`INSERT INTO site_notice (text, ends_at) VALUES ($1, now() + ($2 || ' minutes')::interval)`, [text, String(minutes)]);
    });
    await game.notice();
    void req;
  };
  app.post('/api/notice', async (req, res) => {
    const text = String(req.body?.text ?? '').trim();
    const minutes = Number(req.body?.minutes);
    if (!text) throw new UserError('공지 글을 넣어 주세요');
    if ([...text].length > NOTICE_MAX) throw new UserError(`공지는 ${NOTICE_MAX}자까지`);
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 24 * 60) throw new UserError('시간은 1분 ~ 24시간');
    const r = await act(req, '공지 켜기', '공지', async () => {
      await setNotice(req, text, minutes);
      return { summary: `"${text}" · ${minutes}분` };
    });
    res.json(r);
  });
  app.post('/api/notice/off', async (req, res) => {
    const r = await act(req, '공지 끄기', '공지', async () => {
      const x = await db.query(`UPDATE site_notice SET active = false WHERE active RETURNING text`);
      await game.notice();
      return {
        summary: x.rowCount ? `"${(x.rows[0] as { text: string }).text}" 끔` : '켜진 공지 없음',
      };
    });
    res.json(r);
  });

  // ── 방
  app.get('/api/rooms', async (_req, res) => {
    const live = await game.live();
    if (!live) throw new UserError('게임 서버가 답하지 않아요', 503);
    res.json({
      rooms: live.rooms,
      online: live.online,
      soloActive: live.soloActive,
    });
  });
  app.post('/api/rooms/:code/close', async (req, res) => {
    const code = String(req.params.code).slice(0, 20);
    const r = await act(req, '방 닫기', `방 ${code}`, async () => {
      const x = await game.closeRoom(code);
      if (!x.ok) throw new UserError('그 방이 없거나 닫지 못했어요');
      return { summary: `방 ${code} 닫음 · 안에 ${x.people}명 → 로비` };
    });
    res.json(r);
  });

  // ── 서버
  const status = async (): Promise<StatusJson | null> => {
    const r = await run('status');
    return r.ok ? parseJson<StatusJson>(r.out) : null;
  };
  const backups = async (): Promise<BackupRow[]> => {
    const r = await run('backups');
    return r.ok ? (parseJson<BackupRow[]>(r.out) ?? []) : [];
  };
  app.get('/api/server', async (_req, res) => {
    const [st, live, bk, healthy] = await Promise.all([status(), game.live(), backups(), game.health()]);
    const plan = existsSync(planFile(cfg.dataDir)) ? parseJson<{ at: string; minutes: number }>(readFileSync(planFile(cfg.dataDir), 'utf8')) : null;
    res.json({
      status: st,
      healthy,
      live: live
        ? {
            online: live.online,
            rooms: live.rooms.length,
            soloActive: live.soloActive,
          }
        : null,
      lastBackup: bk.sort((a, b) => b.at.localeCompare(a.at))[0] ?? null,
      restartPlan: plan,
      deployPlan: readDeployPlan(cfg.planDir),
    });
  });
  const doRestart = async (req: Request | null) => {
    const r = await run('restartGame');
    await audit(db, req, '게임 서버 다시 켜기', '서버', r.ok ? '명령 보냄' : `실패 ${redact(r.err).slice(0, 200)}`, r.ok);
    return r.ok;
  };
  app.post('/api/server/restart', async (req, res) => {
    const live = await game.live();
    const busy = live ? live.online + live.rooms.length + live.soloActive : 0;
    if (busy > 0 && req.body?.confirmText !== '다시 켜기') throw new UserError('접속자 · 방 · 혼자 하기가 있어요 — "다시 켜기"를 쳐야 눌러요');
    const after = Number(req.body?.afterMinutes ?? 0);
    if (after > 0) {
      if (![5, 10, 30].includes(after) && !(Number.isInteger(after) && after >= 1 && after <= 120)) throw new UserError('몇 분 뒤인지 다시 골라 주세요');
      const r = await act(req, '다시 켜기 예약', '서버', async () => {
        await setNotice(req, `서버 점검으로 ${after}분 뒤 잠깐 끊겨요`, after + 5);
        const at = new Date(Date.now() + after * 60_000).toISOString();
        mkdirSync(cfg.dataDir, { recursive: true });
        writeFileSync(planFile(cfg.dataDir), JSON.stringify({ at, minutes: after }));
        schedule(at);
        return {
          summary: `공지 켬 · ${after}분 뒤(${at}) 다시 켬 · 그때 접속 ${live?.online ?? '?'} · 방 ${live?.rooms.length ?? '?'}`,
        };
      });
      res.json(r);
      return;
    }
    const r = await act(req, '게임 서버 다시 켜기', '서버', async () => {
      const x = await run('restartGame');
      if (!x.ok) throw new UserError(`다시 켜기 실패: ${redact(x.err).slice(0, 120)}`, 500);
      return {
        summary: `다시 켬 · 그때 접속 ${live?.online ?? '?'} · 방 ${live?.rooms.length ?? '?'} · 혼자 ${live?.soloActive ?? '?'}`,
      };
    });
    res.json(r);
  });
  app.post('/api/server/restart/cancel', async (req, res) => {
    const r = await act(req, '다시 켜기 예약 취소', '서버', async () => {
      if (restartTimer) clearTimeout(restartTimer);
      restartTimer = null;
      const had = existsSync(planFile(cfg.dataDir));
      if (had) writeFileSync(planFile(cfg.dataDir), 'null');
      await db.query(`UPDATE site_notice SET active = false WHERE active AND text LIKE '서버 점검으로%'`);
      await game.notice();
      return { summary: had ? '예약 취소 · 점검 공지 끔' : '예약 없음' };
    });
    res.json(r);
  });
  app.get('/api/server/health', async (_req, res) => {
    res.json({ healthy: await game.health() });
  });
  const schedule = (at: string) => {
    if (restartTimer) clearTimeout(restartTimer);
    const ms = Math.max(0, new Date(at).getTime() - Date.now());
    restartTimer = setTimeout(() => {
      restartTimer = null;
      writeFileSync(planFile(cfg.dataDir), 'null');
      void doRestart(null);
    }, ms);
    restartTimer.unref?.();
  };
  try {
    const p = existsSync(planFile(cfg.dataDir)) ? parseJson<{ at: string } | null>(readFileSync(planFile(cfg.dataDir), 'utf8')) : null;
    if (p?.at) schedule(p.at);
  } catch {
    /* 자료 폴더 없음 */
  }

  // ── 백업(내려받기 단추는 없다 — DB 통째가 웹으로 나가지 않게)
  app.get('/api/backups', async (_req, res) => {
    const [bk, st, s] = await Promise.all([backups(), run('backupState'), status()]);
    res.json({
      rows: bk.sort((a, b) => b.at.localeCompare(a.at)),
      running: /^(activating|active)/.test(st.out.trim()),
      offsite: s?.offsite ?? null,
    });
  });
  app.post('/api/backups/now', async (req, res) => {
    const r = await act(req, '백업 뜨기', '백업', async () => {
      const x = await run('backupNow');
      if (!x.ok) throw new UserError(`백업 시작 실패: ${redact(x.err).slice(0, 120)}`, 500);
      return { summary: '손으로 백업 시작(quizdojang-backup-admin)' };
    });
    res.json(r);
  });

  // ── 로그(가림 · 끝 200줄)
  app.get('/api/logs/:which', async (req, res) => {
    const name: CommandName | null =
      req.params.which === 'game' ? 'logGame' : req.params.which === 'tunnel' ? 'logTunnel' : req.params.which === 'admin' ? 'logAdmin' : null;
    if (!name) throw new UserError('없는 로그예요', 404);
    const r = await run(name);
    let lines = redact(r.out)
      .split('\n')
      .filter(Boolean)
      .map((l) => l.slice(0, 300));
    if (req.query.errors === '1') lines = lines.filter((l) => /error|fail|오류|실패|✘|warn|exception|denied|refused/i.test(l));
    const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 100) : '';
    if (q) lines = lines.filter((l) => l.toLowerCase().includes(q.toLowerCase()));
    res.json({
      ok: r.ok,
      lines,
      err: r.ok ? null : redact(r.err).slice(0, 300),
    });
  });

  // ── 데스크탑(작업 현황 · 전원) — 할 일은 이름으로 고정 · 일꾼이 1분마다 끌어간다
  app.get('/api/desktop', async (_req, res) => {
    const st = readDesktopStatus(cfg.dataDir);
    const age = st ? Math.round((Date.now() - new Date(st.at).getTime()) / 1000) : null;
    const jobs = readJobs(cfg.dataDir).map((j) => (j.state === 'queued' && Date.now() - new Date(j.at).getTime() > 60_000 ? { ...j, stale: true } : j));
    res.json({
      status: st?.data ?? null,
      at: st?.at ?? null,
      ageSec: age,
      on: age !== null && age < 180,
      jobs: jobs.slice(-15).reverse(),
      canWake: !!cfg.desktopMac,
    });
  });
  app.post('/api/desktop/job', async (req, res) => {
    const name = String(req.body?.name ?? '') as DesktopJobName;
    if (!DESKTOP_JOBS.includes(name)) throw new UserError('모르는 일이에요');
    const st = readDesktopStatus(cfg.dataDir);
    const windows = ((st?.data?.windows as { name: string; alive: boolean }[] | undefined) ?? []).filter((w) => w.alive).map((w) => w.name);
    if ((name === 'shutdown' || name === 'restart') && windows.length && req.body?.confirmText !== (name === 'shutdown' ? '끄기' : '다시 시작')) {
      throw new UserError(`도는 창이 있어요(${windows.join(' · ')}) — "${name === 'shutdown' ? '끄기' : '다시 시작'}"를 쳐야 눌러요`);
    }
    // R148 C-3 — 창 닫기도 잃는 일: 그 창이 떠 있으면 "닫기"를 쳐야(화면 확인 창과 같은 글)
    if (name.startsWith('close ') && windows.includes(name.split(' ')[1]!) && req.body?.confirmText !== '닫기') throw new UserError('그 창이 떠 있어요 — "닫기"를 쳐야 눌러요');
    // "이미 떠 있어요"는 새 소식(3분 안)일 때만 — 데스크탑이 꺼졌다 켜지면 옛 상태의 창이 떠 있는 것으로 남아 띄우기가 막혔다(R148 끝 점검).
    //   일꾼도 띄우기 전에 창을 다시 세므로(desktop-agent.ps1 — 이미 떠 있으면 그대로) 두 번 뜨지 않는다.
    const fresh = !!st && Date.now() - new Date(st.at).getTime() < 180_000;
    if (name.startsWith('open ') && fresh && windows.includes(name.split(' ')[1]!)) throw new UserError('이미 떠 있어요 — 새로 띄우지 않아요');
    if (
      name.startsWith('open ') &&
      readJobs(cfg.dataDir).some((j) => j.name.split(' ')[1] === name.split(' ')[1] && j.name.startsWith('open ') && (j.state === 'queued' || j.state === 'taken'))
    )
      throw new UserError('띄우기를 이미 보냈어요 — 데스크탑이 가져가길 기다려요');
    const r = await act(req, '데스크탑 일', name, async () => {
      const jobs = readJobs(cfg.dataDir);
      const j: DesktopJob = {
        id: randomBytes(6).toString('hex'),
        name,
        at: new Date().toISOString(),
        state: 'queued',
      };
      writeJobs(cfg.dataDir, [...jobs, j]);
      return {
        summary: `${name} 넣음(#${j.id}) — 데스크탑이 1분 안에 가져감`,
        result: {
          ok: true,
          job: j,
          message: `${name} — 데스크탑이 가져가길 기다려요`,
        },
      };
    });
    res.json(r);
  });
  app.post('/api/desktop/wake', async (req, res) => {
    if (!cfg.desktopMac) throw new UserError('깨우기 주소가 설정되지 않았어요');
    const r = await act(req, '데스크탑 켜기', '데스크탑', async () => {
      const x = await run('wake');
      if (!x.ok) throw new UserError(`깨우기 신호 실패: ${redact(x.err).slice(0, 120)}`, 500);
      return { summary: '깨우기 신호 보냄' };
    });
    res.json(r);
  });
}
