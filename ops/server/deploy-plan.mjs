#!/usr/bin/env node
// =============================================================================
// ★★★ R175 (찬종 12-23) — 새벽 자동 배포 예약: quizdojang-plan set <커밋> | show [--json] | cancel | tick
//   방이 없으면 바로 올리고(quizdojang-deploy) · 방이 있으면 여기 예약한다. 예약은 늘 하나.
//   시각 T(기본 05:00 · /etc/quizdojang/plan.env 의 DEPLOY_TIME 한 곳):
//     T−60 커밋 고정 + 공지 켬 → T−10 미리 조립(서버는 켠 채) → T 바꿔 끼우고 다시 켬(방이 있어도 · 한 번)
//   준비가 하나라도 안 됐으면 그날은 취소(서버 그대로 · 공지 내림 · "미뤄졌어요" 한 번) · 자동 재시도 없음 · 지난 시각의 예약은 실행하지 않는다.
//   tick = 예약이 있는 동안만 도는 1분 타이머(quizdojang-plan.timer). 틈을 찾는 고리가 아니다 — 올리는 때는 T 한 번뿐이고, 1분마다 하는 일은
//     공지를 다시 알려 주는 것(04~05시 사이 게임 서버가 다시 켜져도 공지가 남게)이다.
//   깔기 = 07-deploy-install.sh · 시험 = scripts/deploy-plan.test.mjs(가짜 시계 · 가짜 서버) · scripts/deploy-sh-check.sh(올리기 스크립트 · 가짜 systemctl)
// =============================================================================
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const MIN = 60_000;
const KST = 9 * 3600_000; // 서버 · 사용자 모두 한국 시각(서머타임 없음)
export const NOTICE_MIN = 60;
export const PREP_MIN = 10;
/** 타이머가 조금 늦게 깨도 되는 폭 — 이보다 늦으면 "지난 예약"(서버가 꺼져 있었다) */
export const LATE_MS = 90_000;
/** 공지가 이만큼은 떠 있었어야 사람이 있어도 끊는다 */
export const NOTICE_NEED_MIN = 30;

/** 이 시각 뒤로 공지 1시간을 지킬 수 있는 첫 T */
export function nextDue(now, hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  const day = Math.floor((now + KST) / 86400_000) * 86400_000;
  let due = day + (h * 60 + m) * MIN - KST;
  while (now > due - NOTICE_MIN * MIN) due += 86400_000;
  return due;
}
export const kst = (t) => new Date(t + KST).toISOString().slice(0, 16).replace('T', ' ');

export function makePlan(io) {
  const say = (s) => io.log(s);
  const close = (p, r) => {
    const last = { due: p.due, sha: p.sha, at: io.now(), result: r.result, reason: r.reason ?? null, cutSec: r.cutSec ?? null, rolledBack: !!r.rolledBack, mig: !!r.mig };
    io.saveLast(last);
    io.savePlan(null);
    io.timer(false);
    io.record(`예정 ${kst(p.due)} · ${p.sha} · 끊김 ${last.cutSec === null ? '-' : `${last.cutSec}초`} · ${{ done: '성공', cancelled: '취소', failed: '실패' }[last.result]} · 되돌림 ${last.rolledBack ? '예' : '아니요'}${last.reason ? ` · ${last.reason}` : ''}`);
    return last;
  };
  const drop = async (p, result, reason, extra = {}) => {
    const last = close(p, { result, reason, ...extra });
    // 공지를 켠 적이 있으면 내리고 "미뤄졌어요" 한 번(아직 안 켰으면 아무도 모르는 예약이다)
    if (p.pinnedAt) await io.notice(null, true);
    return last;
  };
  /** 조립하는 몇 분 사이 사람이 취소했을 수 있다 — 같은 예약인지 다시 본다 */
  const same = (p) => io.loadPlan()?.id === p.id;

  async function prepare(p) {
    p.state = 'preparing';
    io.savePlan(p);
    const moved = io.moveReboot(p.due);
    if (moved) io.record(`보안 업데이트 재부팅이 배포와 겹쳐 하루 미룸(${moved})`);
    if (!io.backupOk(p.due)) return drop(p, 'cancelled', '새벽 백업이 성공하지 않음');
    const r = io.deploy(['--prepare', p.sha], Math.max(MIN, p.due - io.now() - 20_000));
    if (!same(p)) return null;
    if (!r.ok || !r.dir) return drop(p, 'cancelled', `준비 실패: ${r.tail}`);
    p.state = 'ready';
    p.dir = r.dir;
    io.savePlan(p);
    return null;
  }

  async function run(p) {
    if (p.state !== 'ready') return drop(p, 'cancelled', '조립이 끝나지 않음');
    if (!io.backupOk(p.due)) return drop(p, 'cancelled', '새벽 백업이 성공하지 않음');
    if (!(p.noticeAt && p.noticeAt <= p.due - NOTICE_NEED_MIN * MIN) && (await io.busy())) return drop(p, 'cancelled', '공지를 제때 못 띄웠는데 하는 사람이 있음');
    p.state = 'running'; // 여기서 서버가 꺼지면 다음 tick 이 "도중에 꺼짐"으로 적는다 — 다시 올리지 않는다
    io.savePlan(p);
    const r = io.deploy(['--planned', p.sha, p.dir], 15 * MIN);
    if (r.state === 'ok') return close(p, { result: 'done', cutSec: r.cutSec, mig: r.mig });
    const why = { same: '올리기 전에 멈춤(서버 그대로)', rolled: '새 코드가 안 떠서 앞 코드로 되돌림', down: '★ 새 코드가 안 뜸 — 바로 봐야 한다' }[r.state] ?? '결과를 모름';
    return drop(p, 'failed', `${why}: ${r.tail}`, { cutSec: r.cutSec, rolledBack: r.state === 'rolled', mig: r.mig });
  }

  return {
    async set(ref) {
      const cur = io.loadPlan();
      if (cur && cur.state !== 'set') {
        say(`멈춤 — ${kst(cur.due)} 예약(${cur.sha})은 이미 커밋을 고정하고 공지했다. 그 배포가 끝난 뒤 다시 걸거나, 먼저 취소(quizdojang-plan cancel)한다`);
        return 2;
      }
      const sha = io.resolve(ref);
      if (!sha) {
        say(`멈춤 — 커밋을 못 찾음: ${ref}(push 했나?)`);
        return 1;
      }
      const now = io.now();
      const p = { id: `${now}`, sha, due: nextDue(now, io.time()), state: 'set', setAt: now, pinnedAt: null, noticeAt: null, dir: null };
      io.stopLegacy();
      io.savePlan(p);
      io.timer(true);
      say(`${cur ? `예약 바꿈 ${cur.sha} → ${sha}` : `예약 ${sha}`} · ${kst(p.due)} 배포 · ${kst(p.due - NOTICE_MIN * MIN)} 공지 시작`);
      return 0;
    },
    show(json) {
      const plan = io.loadPlan();
      const last = io.loadLast();
      if (json) say(JSON.stringify({ plan, last }));
      else {
        const st = { set: '예약됨', announced: '공지 중 · 커밋 고정', preparing: '조립하는 중', ready: '조립 끝 · 시각 기다림', running: '올리는 중' };
        say(plan ? `예약: ${kst(plan.due)} · ${plan.sha} · ${st[plan.state]}${plan.pinnedAt && !plan.noticeAt ? ' · ★ 공지가 안 떴다(옛 서버?)' : ''}` : '예약 없음');
        if (last) say(`지난 결과: ${kst(last.due)} · ${last.sha} · ${{ done: '성공', cancelled: '취소', failed: '실패' }[last.result]}${last.cutSec === null ? '' : ` · 끊김 ${last.cutSec}초`}${last.reason ? ` · ${last.reason}` : ''}`);
      }
      return 0;
    },
    async cancel() {
      const p = io.loadPlan();
      if (!p) {
        say('예약 없음');
        return 0;
      }
      if (p.state === 'running') {
        say('멈춤 — 지금 올리는 중이라 취소할 수 없다');
        return 2;
      }
      await drop(p, 'cancelled', '손으로 취소');
      say(`취소함: ${kst(p.due)} · ${p.sha}`);
      return 0;
    },
    async tick() {
      let p = io.loadPlan();
      if (!p) {
        io.timer(false);
        return 0;
      }
      const stop = async (result, reason) => ((await drop(p, result, reason)).result === 'failed' ? 1 : 0);
      if (p.state === 'running') return stop('failed', '올리는 도중에 꺼짐 — 바로 봐야 한다');
      if (io.now() > p.due + LATE_MS) return stop('cancelled', '예약 시각이 지남(서버가 꺼져 있었음)');
      if (p.state === 'preparing') return stop('cancelled', '조립하던 도중에 끊김');
      if (io.now() < p.due - NOTICE_MIN * MIN) return 0;
      if (!p.pinnedAt) {
        p.pinnedAt = io.now();
        p.state = 'announced';
        io.savePlan(p);
      }
      if (io.now() < p.due) {
        const ok = await io.notice(p.due, false);
        if (!same(p)) {
          await io.notice(null, true);
          return 0;
        }
        if (ok && !p.noticeAt) {
          p.noticeAt = io.now();
          io.savePlan(p);
        }
      }
      if (p.state === 'announced' && io.now() >= p.due - PREP_MIN * MIN && io.now() < p.due) {
        await prepare(p);
        p = io.loadPlan();
        if (!p) return 0;
        // 조립이 T 를 넘겨 끝났으면 다음 타이머를 놓쳤을 수 있다 → 늦지 않았을 때만 이어서
        if (io.now() < p.due) return 0;
        if (io.now() > p.due + LATE_MS) return stop('cancelled', '조립이 늦게 끝남');
      }
      if (io.now() >= p.due) return (await run(p))?.result === 'failed' ? 1 : 0;
      return 0;
    },
  };
}

// ── 진짜 서버
function realIo() {
  const BASE = '/srv/quizdojang';
  const DIR = '/var/lib/quizdojang-plan';
  const GAME = 'http://127.0.0.1:3000';
  const read = (f) => {
    try {
      return JSON.parse(readFileSync(path.join(DIR, f), 'utf8'));
    } catch {
      return null;
    }
  };
  const write = (f, v) => {
    mkdirSync(DIR, { recursive: true });
    const p = path.join(DIR, f);
    if (v === null) return rmSync(p, { force: true });
    writeFileSync(`${p}.tmp`, JSON.stringify(v), { mode: 0o644 });
    renameSync(`${p}.tmp`, p);
  };
  const sh = (cmd, args, opt = {}) => spawnSync(cmd, args, { encoding: 'utf8', ...opt });
  const git = (...a) => sh('sudo', ['-u', 'quiz', 'env', `HOME=${BASE}`, 'git', '-C', `${BASE}/repo.git`, ...a]);
  return {
    now: () => Date.now(),
    log: (s) => console.log(s),
    time: () => {
      const f = '/etc/quizdojang/plan.env';
      const v = existsSync(f) ? /^DEPLOY_TIME=(([01]\d|2[0-3]):[0-5]\d)\s*$/m.exec(readFileSync(f, 'utf8'))?.[1] : null;
      return v ?? '05:00';
    },
    loadPlan: () => read('plan.json'),
    savePlan: (p) => write('plan.json', p),
    loadLast: () => read('last.json'),
    saveLast: (l) => write('last.json', l),
    record: (s) => {
      console.log(s);
      appendFileSync(path.join(DIR, 'plan.log'), `${kst(Date.now())} ${s}\n`);
    },
    timer: (on) => void sh('systemctl', on ? ['enable', '--now', 'quizdojang-plan.timer'] : ['disable', '--now', 'quizdojang-plan.timer']),
    // 12-23 설계가 손으로 건 systemd-run 한 번짜리 — 예약은 늘 하나이므로 내린다
    stopLegacy: () => void sh('systemctl', ['stop', 'quizdojang-autodeploy.timer']),
    resolve: (ref) => {
      if (!/^[\w./-]+$/.test(ref) || ref.startsWith('-')) return null;
      if (git('fetch', '-q', 'origin', '+refs/heads/*:refs/heads/*', '--tags').status !== 0) return null;
      const r = git('rev-parse', '--short=8', `${ref}^{commit}`);
      return r.status === 0 ? r.stdout.trim() : null;
    },
    /** T 앞 60분 안에 뜬 매일 백업(꼬리표 없는 이름 · 성공해야 이 이름이 된다) */
    backupOk: (due) => {
      const d = '/var/backups/quizdojang';
      return readdirSync(d).some((f) => {
        if (!/^quizweb-\d{8}-\d{4}\.dump$/.test(f)) return false;
        const s = statSync(path.join(d, f));
        return s.size > 0 && s.mtimeMs >= due - 60 * MIN && s.mtimeMs <= due + LATE_MS;
      });
    },
    /** 보안 업데이트가 05:00 재부팅을 걸어 뒀으면(unattended-upgrades) 배포 도중에 꺼지지 않게 하루 미룬다 */
    moveReboot: (due) => {
      const f = '/run/systemd/shutdown/scheduled';
      if (!existsSync(f)) return null;
      const at = Number(/^USEC=(\d+)/m.exec(readFileSync(f, 'utf8'))?.[1] ?? 0) / 1000;
      if (at < due - 15 * MIN || at > due + 20 * MIN) return null;
      sh('shutdown', ['-c']);
      const r = sh('shutdown', ['-r', `+${Math.round((at + 24 * 60 * MIN - Date.now()) / MIN)}`]);
      return r.status === 0 ? kst(at + 24 * 60 * MIN) : '★ 다시 걸기 실패 — 손으로';
    },
    notice: async (due, postponed) => {
      try {
        const env = readFileSync(`${BASE}/shared/.env`, 'utf8');
        const secret = /^ADMIN_INTERNAL_SECRET=(.*)$/m.exec(env)?.[1]?.trim() ?? '';
        const r = await fetch(`${GAME}/internal/admin/update-plan`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-admin-internal': secret },
          body: JSON.stringify({ at: due, postponed }),
          signal: AbortSignal.timeout(5000),
        });
        return r.ok;
      } catch {
        return false;
      }
    },
    busy: async () => {
      try {
        const h = await (await fetch(`${GAME}/healthz`, { signal: AbortSignal.timeout(5000) })).json();
        return !(h.rooms === 0 && h.solo === 0);
      } catch {
        return false; // 서버가 안 떠 있으면 끊을 사람도 없다
      }
    },
    deploy: (args, timeout) => {
      const r = sh('/usr/local/bin/quizdojang-deploy', args, { timeout, killSignal: 'SIGTERM', maxBuffer: 32 << 20 });
      const out = `${r.stdout ?? ''}${r.stderr ?? ''}`;
      appendFileSync(path.join(DIR, 'deploy-out.log'), `== ${kst(Date.now())} ${args.join(' ')}\n${out}\n`);
      return parseDeploy(out, r.status);
    },
  };
}

/** quizdojang-deploy 의 마지막 줄(RESULT state=… cut=… mig=… dir=…)을 읽는다 */
export function parseDeploy(out, status) {
  const m = /^RESULT state=(\w+) cut=(\d*) mig=([01]) dir=(\S*)$/m.exec(out);
  const lines = out.split('\n').filter((l) => l.trim() && !l.startsWith('RESULT '));
  const tail = (lines.at(-1) ?? '출력 없음').slice(0, 200);
  return { ok: status === 0, state: m?.[1] ?? null, cutSec: m?.[2] ? Number(m[2]) : null, mig: m?.[3] === '1', dir: m?.[4] || null, tail };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [cmd, arg] = process.argv.slice(2);
  const plan = makePlan(realIo());
  const run = { set: () => (arg ? plan.set(arg) : null), show: () => plan.show(arg === '--json'), cancel: () => plan.cancel(), tick: () => plan.tick() }[cmd];
  const code = run ? await run() : null;
  if (code === null) console.log('쓰는 법: quizdojang-plan set <커밋> | show [--json] | cancel');
  process.exit(code ?? 64);
}
