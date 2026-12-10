// =============================================================================
// ★★★ R147 2부 2-5 — 관리 프로그램이 부르는 바깥 명령은 이 표 하나뿐(인자까지 고정 · 와일드카드 없음)
//   /etc/sudoers.d/quizdojang-admin 은 ops/server/11-admin.sh 가 SUDOERS_LINES() 로 같은 글자를 쓴다 → 단위 시험이 둘이 같은지 본다
//   시험(cmdMode=fake): 실제로 부르지 않고 부른 인자를 적어 둔다(이 PC 에는 systemd 가 없다)
// =============================================================================
import { execFile } from 'node:child_process';

export const HELPER = '/usr/local/bin/quizdojang-admin-helper';
export const SYSTEMCTL = '/usr/bin/systemctl';
export const JOURNALCTL = '/usr/bin/journalctl';

/** 이름 → [실행 파일, 인자…] — sudo 뒤에 붙는 그대로 */
export const COMMANDS = {
  status: [HELPER, 'status-json'],
  backups: [HELPER, 'backups-json'],
  backupNow: [SYSTEMCTL, 'start', '--no-block', 'quizdojang-backup-admin.service'],
  backupState: [SYSTEMCTL, 'is-active', 'quizdojang-backup-admin.service'],
  restartGame: [SYSTEMCTL, 'restart', 'quizdojang'],
  logGame: [JOURNALCTL, '-u', 'quizdojang', '-n', '200', '--no-pager', '-o', 'short-iso'],
  logTunnel: [JOURNALCTL, '-u', 'cloudflared', '-n', '200', '--no-pager', '-o', 'short-iso'],
  logAdmin: [JOURNALCTL, '-u', 'quizdojang-admin', '-n', '200', '--no-pager', '-o', 'short-iso'],
  wake: [HELPER, 'wake-desktop'],
} as const satisfies Record<string, readonly string[]>;
export type CommandName = keyof typeof COMMANDS;

/** sudoers 줄(설치 스크립트 · 시험이 같이 씀) */
export function sudoersLines(user = 'quizadmin'): string[] {
  return Object.values(COMMANDS).map((c) => `${user} ALL=(root) NOPASSWD: ${c.join(' ')}`);
}

export interface CmdResult {
  ok: boolean;
  code: number;
  out: string;
  err: string;
}

export type Runner = (name: CommandName) => Promise<CmdResult>;
/** 시험용 — 부른 것 기록 · 돌려줄 값 */
export const fakeCalls: { name: CommandName; argv: string[] }[] = [];
export const fakeOut: Partial<Record<CommandName, CmdResult>> = {};

export function makeRunner(mode: 'real' | 'fake'): Runner {
  return (name) => {
    const argv = COMMANDS[name];
    if (!argv) return Promise.resolve({ ok: false, code: 127, out: '', err: '모르는 명령' });
    if (mode === 'fake') {
      fakeCalls.push({ name, argv: ['sudo', '-n', ...argv] });
      return Promise.resolve(fakeOut[name] ?? { ok: true, code: 0, out: '', err: '' });
    }
    return new Promise((resolve) => {
      execFile('sudo', ['-n', ...argv], { timeout: 120_000, maxBuffer: 4 * 1024 * 1024 }, (e, out, err) => {
        const code = e && typeof (e as NodeJS.ErrnoException & { code?: unknown }).code === 'number' ? Number((e as unknown as { code: number }).code) : e ? 1 : 0;
        resolve({ ok: !e, code, out: String(out ?? ''), err: String(err ?? '') });
      });
    });
  };
}
