// ★★★ R147 2부 — 관리 프로그램 단위 시험(실 서버 · systemd 없이 — 명령은 가짜 층)
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { COMMANDS, fakeCalls, makeRunner, sudoersLines } from './commands.js';
import { redact } from './audit.js';
import { lockMs, passwordProblem } from './auth.js';
import { receive } from './agentRecv.js';
import { DESKTOP_JOBS, readJobs, writeJobs } from './routes/ops.js';
import { cookieHeader } from './app.js';
import { internalAllowed } from '../../server/src/security/internalGate.js';
import { grantProblem, isSuspended, makeTempPassword, parseLoginList, requiredNoteProblem, suspendedMessage, TEMP_PASSWORD_ALPHABET } from '../../shared/src/adminRules.js';

const SECRET = 'x'.repeat(48);

describe('명령 층 — sudoers 와 부르는 인자가 글자까지 같다', () => {
  it('sudoers 줄 = 명령 표 · 와일드카드 없음', () => {
    const lines = sudoersLines();
    expect(lines).toHaveLength(Object.keys(COMMANDS).length);
    for (const l of lines) {
      expect(l).toMatch(/^quizadmin ALL=\(root\) NOPASSWD: \/usr\//);
      expect(l).not.toMatch(/[*?]/);
    }
    // 설치 스크립트가 같은 글자를 쓴다(11-admin.sh 는 이 함수로 만든 파일을 깐다)
    const sh = readFileSync(path.join(__dirname, '..', '..', 'ops', 'server', '11-admin.sh'), 'utf8');
    for (const l of lines) expect(sh.includes(l), `11-admin.sh 에 없음: ${l}`).toBe(true);
  });
  it('가짜 층 — 표 밖 이름은 부르지 않는다 · 부른 인자는 sudo -n + 표 그대로', async () => {
    const run = makeRunner('fake');
    fakeCalls.length = 0;
    await run('restartGame');
    expect(fakeCalls[0]!.argv).toEqual(['sudo', '-n', '/usr/bin/systemctl', 'restart', 'quizdojang']);
    const bad = await run('rm -rf /' as never);
    expect(bad.ok).toBe(false);
    expect(fakeCalls).toHaveLength(1);
  });
});

describe('안쪽 API 문지기', () => {
  const ok = { 'x-admin-internal': SECRET };
  it('루프백 · 터널 머리 없음 · 비밀값 맞음 = 통과', () => expect(internalAllowed('127.0.0.1', ok, SECRET)).toBe(true));
  it('루프백 아님 404', () => expect(internalAllowed('192.168.0.7', ok, SECRET)).toBe(false));
  it('터널 머리 있음 404', () => {
    for (const h of ['cf-connecting-ip', 'x-forwarded-for', 'forwarded', 'cf-ray', 'x-real-ip']) expect(internalAllowed('127.0.0.1', { ...ok, [h]: '1.2.3.4' }, SECRET)).toBe(false);
  });
  it('비밀값 없음 · 틀림 · 서버 비밀값 비었음 404', () => {
    expect(internalAllowed('127.0.0.1', {}, SECRET)).toBe(false);
    expect(internalAllowed('127.0.0.1', { 'x-admin-internal': 'y'.repeat(48) }, SECRET)).toBe(false);
    expect(internalAllowed('127.0.0.1', { 'x-admin-internal': '' }, '')).toBe(false);
  });
});

describe('가림 · 잠금 · 암호', () => {
  it('토큰 · 암호 꼴을 가린다', () => {
    expect(redact('password=hunter2 ok')).not.toContain('hunter2');
    expect(redact('token: abcdefghijklmnopqrstuvwxyz0123456789ABCD')).not.toContain('abcdefghijklmnopqrstuvwxyz');
    expect(redact('Bearer abc.def.ghi')).not.toContain('abc.def');
    expect(redact('그냥 한글 줄 · 방 ABC123')).toBe('그냥 한글 줄 · 방 ABC123');
  });
  it('잠금 길이 5 → 10 → 20 → 40 → 60(최대)', () => {
    expect([1, 2, 3, 4, 5, 9].map((l) => lockMs(l) / 60000)).toEqual([5, 10, 20, 40, 60, 60]);
  });
  it('관리 암호 8자 이상', () => {
    expect(passwordProblem('1234567')).toBeTruthy();
    expect(passwordProblem('12345678')).toBeNull();
  });
  it('쿠키 속성(실 서버) = __Host-qa · Secure · HttpOnly · SameSite=Strict · Path=/', () => {
    const c = cookieHeader({ cookieSecure: true } as never, 'tok');
    expect(c).toMatch(/^__Host-qa=tok; Path=\/; HttpOnly; SameSite=Strict; Secure;/);
  });
});

describe('운영 규칙(옛 스크립트와 같은 거절)', () => {
  it('포인트 1~1000 · 까닭 둘 · 메모 200자', () => {
    expect(grantProblem(0, 'admin', null)).toBeTruthy();
    expect(grantProblem(1001, 'admin', null)).toBeTruthy();
    expect(grantProblem(10, 'feedback_adopted', null)).toBeTruthy();
    expect(grantProblem(10, 'admin', 'a'.repeat(201))).toBeTruthy();
    expect(grantProblem(1000, 'feedback_monthly_top', 'ok')).toBeNull();
  });
  it('메모 필수', () => {
    expect(requiredNoteProblem('  ')).toBeTruthy();
    expect(requiredNoteProblem('R148 반영')).toBeNull();
  });
  it('아이디 여럿 · 같은 것 한 번 · 소문자', () => expect(parseLoginList('A1, b2  a1,c3')).toEqual(['a1', 'b2', 'c3']));
  it('임시 비밀번호 6자 · 정한 글자판', () => {
    const t = makeTempPassword();
    expect(t).toHaveLength(6);
    for (const ch of t) expect(TEMP_PASSWORD_ALPHABET).toContain(ch);
  });
  it('정지 — 기간 · 끝없이 · 지나면 풀림 · 문구에 까닭 없음', () => {
    const now = Date.parse('2026-12-10T00:00:00Z');
    expect(isSuspended({ suspended_forever: true }, now)).toBe(true);
    expect(isSuspended({ suspended_until: '2026-12-11T00:00:00Z' }, now)).toBe(true);
    expect(isSuspended({ suspended_until: '2026-12-09T00:00:00Z' }, now)).toBe(false);
    expect(suspendedMessage({ suspended_until: '2026-12-11T00:00:00Z' })).toBe('이용이 정지된 계정이에요 (2026-12-11 09:00까지)');
  });
});

describe('데스크탑 끌어가기 — 받는 쪽', () => {
  it('상태를 적고 · 기다리는 일만 넘기고 · 모르는 이름은 버린다', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'qa-'));
    writeJobs(dir, [
      { id: 'a', name: 'open Verify', at: new Date().toISOString(), state: 'queued' },
      { id: 'b', name: 'rm -rf' as never, at: new Date().toISOString(), state: 'queued' },
    ]);
    const r = receive(dir, JSON.stringify({ status: { windows: [] } }));
    expect(r.problem).toBeNull();
    expect(r.out).toEqual([{ id: 'a', name: 'open Verify' }]);
    const jobs = readJobs(dir);
    expect(jobs.find((j) => j.id === 'a')!.state).toBe('taken');
    expect(jobs.find((j) => j.id === 'b')!.state).toBe('dropped');
    expect(JSON.parse(readFileSync(path.join(dir, 'desktop-status.json'), 'utf8')).data).toEqual({ windows: [] });
    const r2 = receive(dir, JSON.stringify({ results: [{ id: 'a', ok: true, text: '창 띄움' }] }));
    expect(r2.out).toEqual([]);
    expect(readJobs(dir).find((j) => j.id === 'a')!.state).toBe('done');
  });
  it('64KB 넘음 · JSON 아님 · 배열 거절', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'qa-'));
    expect(receive(dir, 'x'.repeat(70_000)).problem).toBeTruthy();
    expect(receive(dir, '{nope').problem).toBeTruthy();
    expect(receive(dir, '[]').problem).toBeTruthy();
    writeFileSync(path.join(dir, 'x'), '');
  });
  it('할 일 이름은 여덟 개뿐', () => expect([...DESKTOP_JOBS].sort()).toEqual(['close Gen', 'close Main', 'close Verify', 'open Gen', 'open Main', 'open Verify', 'restart', 'shutdown']));
});
