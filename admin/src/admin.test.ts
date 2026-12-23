// ★★★ R147 2부 — 관리 프로그램 단위 시험(실 서버 · systemd 없이 — 명령은 가짜 층)
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { COMMANDS, fakeCalls, makeRunner, sudoersLines } from './commands.js';
import { redact } from './audit.js';
import { lockMs, passwordProblem } from './auth.js';
import { createDecipheriv, createECDH, createHmac, createPublicKey, randomBytes, verify as cryptoVerify } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { readBodies, receive } from './agentRecv.js';
import { END_RE, feedOf, gptRetry, watchText, windowView, windowsOf } from './work.js';
import { cleanSettings, DEFAULT_SETTINGS, detect, isQuiet } from './alerts.js';
import { b64u, encrypt, makeVapidKeys, subProblem, unb64u, vapidHeader } from './push.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
import { DESKTOP_JOBS, readDeployPlan, readJobs, writeJobs } from './routes/ops.js';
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
  it('6MB 넘음 · JSON 아님 · 배열 거절(R148 — 보고 본문이 같이 와서 한도를 넓힘)', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'qa-'));
    expect(receive(dir, 'x'.repeat(6 * 1024 * 1024 + 1)).problem).toBeTruthy();
    expect(receive(dir, '{nope').problem).toBeTruthy();
    expect(receive(dir, '[]').problem).toBeTruthy();
    writeFileSync(path.join(dir, 'x'), '');
  });
  it('맨 앞 BOM 한두 개를 떼고 읽는다(PowerShell 5 파이프 — R148 에서 잰 것)', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'qa-'));
    expect(receive(dir, '﻿{"status":{"a":1}}').problem).toBeNull();
    expect(receive(dir, '﻿﻿{"status":{"a":1}}').problem).toBeNull();
  });
  it('할 일 파일의 깨진 줄(null · 글자 · id 없음)은 버리고 나머지는 넘긴다(R148 — null 한 줄에 받는 쪽이 죽었음)', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'qa-'));
    writeFileSync(
      path.join(dir, 'desktop-jobs.json'),
      JSON.stringify([null, 'x', { name: 'open Main' }, { id: 'k', name: 'open Main', at: '', state: 'queued' }]),
    );
    const r = receive(dir, '{"status":{}}');
    expect(r.problem).toBeNull();
    expect(r.out).toEqual([{ id: 'k', name: 'open Main' }]);
  });
  it('할 일 이름은 열다섯뿐(R148 — 설계 창 · 이어 하기 · R151 D 영상 창 열기 · 닫기) · 일꾼(desktop-agent.ps1)과 같은 목록', () => {
    const want = ['close Design', 'close Gen', 'close Main', 'close Verify', 'close Video', 'open Design', 'open Gen', 'open Gen resume', 'open Main', 'open Main resume', 'open Verify', 'open Verify resume', 'open Video', 'restart', 'shutdown'];
    expect([...DESKTOP_JOBS].sort()).toEqual(want);
    // 일꾼 쪽 목록은 PowerShell 이 만든다 — 같은 규칙(네 창 open/close · 셋 resume · 전원 둘)인지 글자로 본다
    const ps = readFileSync(path.join(__dirname, '..', '..', 'scripts', 'desktop-agent.ps1'), 'utf8');
    expect(ps).toContain("$ALL = @('Main', 'Gen', 'Verify', 'Design', 'Video')");
    // R151 D — [작업] 창 줄에 영상 창이 다른 창과 같은 꼴로(이름 · 상태 낱말) · 떠 있으면 도는 중(훅 줄 없음) · 지킴이 한도 줄이면 사용량 한도
    const vw = windowsOf({ windows: [{ name: 'Video', alive: true, since: '2026-12-11T10:00:00Z' }], events: ['2026-12-11T19:00:00 [Video] 시작 · 띄우개 · --continue · 할 말: (--continue)'] }, null);
    expect(vw.map((w) => w.label)).toEqual(['설계', 'MAIN', 'GEN', 'VERIFY', '영상']);
    expect(vw[4]!.state).toBe('running');
    const vl = windowsOf({ windows: [{ name: 'Video', alive: true }], events: ['2026-12-11T19:30:00 [Video] limit-watch: usage limit - waiting - next check 20:02'] }, null);
    expect(vl[4]!.state).toBe('limit');
    expect(ps).toContain("$KNOWN = @('shutdown', 'restart') + ($ALL | ForEach-Object { \"open $_\" }) + ($ALL | ForEach-Object { \"close $_\" }) + (@('Main', 'Gen', 'Verify') | ForEach-Object { \"open $_ resume\" })");
  });
  it('작업 상태 · 본문(R148): status 와 work 를 한 파일에 · 본문은 따로 · 이름 거름', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'qa-'));
    const r = receive(dir, JSON.stringify({ status: { windows: [] }, work: { repo: { ahead: 1 } }, bodies: { hash: 'h', reports: { R148: '본문', '../etc/passwd': 'x', 'R1<script>': 'y' }, todo: '## 00.' } }));
    expect(r.problem).toBeNull();
    expect(JSON.parse(readFileSync(path.join(dir, 'desktop-status.json'), 'utf8')).work).toEqual({ repo: { ahead: 1 } });
    const b = readBodies(dir)!;
    expect(Object.keys(b.reports)).toEqual(['R148']);
    expect(b.todo).toBe('## 00.');
  });
});

describe('R148 작업 화면 — 창 상태 · 기록', () => {
  const ev = (w: string, t: string, at = '2026-12-10T10:00:00') => `${at} [${w}] ${t}`;
  it('도는 중 / 기다리는 중 / 사용량 한도 / 끝남 / 꺼짐 / 안 떠 있음', () => {
    const events = [
      ev('Main', '시작 · 세션 a · 커밋 abc R148'),
      ev('Main', '말 받음 · 진행'),
      ev('Gen', '멈춤 · 커밋 d1 G136 싣기 · 안 올린 커밋 0 · 커밋 안 한 파일 0 · 마지막 말: 질문이 있어요'),
      ev('Verify', "멈춤 · 커밋 d2 x · 안 올린 커밋 0 · 커밋 안 한 파일 0 · 마지막 말: You've hit your usage limit · resets 3pm"),
      ev('Design', '멈춤 · 커밋 d3 G136 새 카드 싣기 · 안 올린 커밋 0 · 커밋 안 한 파일 0 · 마지막 말: G136 끝 — 실 207장'),
    ];
    const v = (n: string, alive: boolean, since?: string) => windowView({ name: n, alive, since }, n, events, null, null);
    expect(v('Main', true).state).toBe('running');
    expect(v('Gen', true).state).toBe('waiting');
    expect(v('Verify', true).state).toBe('limit');
    expect(v('Design', false, '2026-12-10T09:00:00Z').state).toBe('ended');
    expect(v('Design', false, '2026-12-10T09:00:00Z').word).toBe('끝남 — G136 새 카드 싣기');
    expect(v('Gen', false, '2026-12-10T09:00:00Z').state).toBe('off');
    expect(v('Gen', false).state).toBe('never');
  });
  it('기록 → 사람 말: 기계 글 접음 · 커밋은 저장소 전체에서 바뀐 때 한 번 · 단계 · 끝 · gpt 끝', () => {
    const f = feedOf(
      [
        ev('Main', '멈춤 · 커밋 aaa1 첫 · 안 올린 커밋 0 · 커밋 안 한 파일 0 · 마지막 말: 하나', '2026-12-10T10:00:00'),
        ev('Gen', '멈춤 · 커밋 aaa1 첫 · 안 올린 커밋 0 · 커밋 안 한 파일 0 · 마지막 말: 둘', '2026-12-10T10:01:00'),
        ev('Main', '말 받음 · <task-notification> <task-id>x</task-id>', '2026-12-10T10:02:00'),
        ev('Main', '단계 3 / 8 작업 화면 보는 것 · R148', '2026-12-10T10:03:00'),
        ev('Main', '멈춤 · 커밋 bbb2 R148 1부 · 안 올린 커밋 0 · 커밋 안 한 파일 0 · 마지막 말: R148 1부 끝 — bbb2', '2026-12-10T10:04:00'),
      ],
      [{ id: 'j', label: '고침-19', state: 'done', startedAt: '2026-12-10 10:00:00', endedAt: '2026-12-10 10:05:00', min: '2.4', last: '42장' }],
    );
    expect(f[0]!.who).toBe('Gpt');
    expect(f.filter((x) => x.kind === 'commit').map((x) => x.text)).toEqual(['커밋 bbb2 R148 1부']);
    expect(f.find((x) => x.machine)?.text).toBe('배경 일 알림(접음)');
    expect(f.find((x) => x.kind === 'stage')?.text).toBe('단계 3 / 8 작업 화면 보는 것 · R148');
    expect(f.find((x) => x.kind === 'end')?.text.startsWith('R148 1부 끝')).toBe(true);
    expect(END_RE.test('R148 1부 끝 점검 시작')).toBe(false);
  });
});

describe('R148 알림 판단', () => {
  const now = new Date('2026-12-10T03:00:00Z'); // 서울 12:00
  const desk = (windows: { name: string; alive: boolean; since?: string }[], events: string[], at = now) => ({ at: at.toISOString(), data: { windows, events }, work: null });
  it('처음은 조용히 · 판 끝 한 번 · 창 꺼짐(끝남과 가름) · 한도 걸림/풀림 · 소식 없음 · 서버 두 번 잇따라', () => {
    const W = (alive: boolean) => [{ name: 'Main', alive, since: '2026-12-10T01:00:00Z' }];
    const a0 = detect(null, { now, desk: desk(W(true), []), healthy: true });
    expect(a0.alerts).toEqual([]);
    const t1 = new Date(now.getTime() + 30_000);
    const a1 = detect(a0.next, { now: t1, desk: desk(W(true), ['2026-12-10T12:00:20 [Main] 멈춤 · 커밋 c R148 · 안 올린 커밋 0 · 커밋 안 한 파일 0 · 마지막 말: R148 1부 끝 — c'], t1), healthy: true });
    expect(a1.alerts.map((a) => a.key)).toEqual(['end:R148 1부']);
    const t2 = new Date(t1.getTime() + 30_000);
    const a2 = detect(a1.next, { now: t2, desk: desk(W(false), ['2026-12-10T12:00:20 [Main] 멈춤 · 커밋 c R148 · 안 올린 커밋 0 · 커밋 안 한 파일 0 · 마지막 말: R148 1부 끝 — c'], t2), healthy: true });
    expect(a2.alerts.filter((a) => a.kind === 'gone')).toEqual([]); // 끝나서 닫힌 창은 "꺼짐" 이 아니다
    const b1 = detect(a0.next, { now: t1, desk: desk(W(false), [], t1), healthy: true });
    expect(b1.alerts.map((a) => a.kind)).toEqual(['gone']);
    // ★ R149 A-3 — 일꾼이 남긴 까닭이 알림 글 · 기록 줄에 같이(없으면 지금 그대로 — 위 b1)
    expect(b1.alerts[0]!.text).toBe('MAIN 창이 꺼졌어요 — 끝나지 않은 채로');
    const why = '2026-12-10T12:00:25 [Main] 창 꺼짐 · 까닭: 터미널 프로세스 끝남(pid 3368 · 같이 든 창 Gen·Design) · 끝난 때 11:59:30~12:00:25 · 그 사이 새로 뜬 것 없음 · 오류 기록 없음';
    const b2 = detect(a0.next, { now: t1, desk: desk(W(false), [why], t1), healthy: true });
    // 알림 글은 원래 120자 상한(푸시 본문) — 까닭의 앞(무엇이 끝났나 · 같이 든 창 · 끝난 때)이 그 안에 들어간다 · 전체는 [작업] 기록 줄
    expect(b2.alerts[0]!.text.startsWith('MAIN 창이 꺼졌어요 — 끝나지 않은 채로 · 터미널 프로세스 끝남(pid 3368 · 같이 든 창 Gen·Design) · 끝난 때 11:59:30~12:00:25')).toBe(true);
    expect(b2.alerts[0]!.text.length).toBeLessThanOrEqual(120);
    expect(feedOf([why], []).find((f) => f.kind === 'gone')!.text.startsWith('창 꺼짐 — 터미널 프로세스 끝남(pid 3368')).toBe(true);
    expect(feedOf(['2026-12-10T12:00:25 [Main] 창 꺼짐'], []).find((f) => f.kind === 'gone')!.text).toBe('창 꺼짐');
    const lim = ["2026-12-10T12:00:20 [Main] 멈춤 · 커밋 c x · 안 올린 커밋 0 · 커밋 안 한 파일 0 · 마지막 말: You've hit your usage limit"];
    const c1 = detect(a0.next, { now: t1, desk: desk(W(true), lim, t1), healthy: true });
    expect(c1.alerts.map((a) => a.kind)).toEqual(['limit']);
    const c2 = detect(c1.next, { now: t2, desk: desk(W(true), [...lim, '2026-12-10T12:00:50 [Main] 말 받음 · 계속'], t2), healthy: true });
    expect(c2.alerts.map((a) => a.kind)).toEqual(['unlimit']);
    const t5 = new Date(now.getTime() + 5 * 60_000);
    const d1 = detect(a0.next, { now: t5, desk: desk(W(true), [], now), healthy: true });
    expect(d1.alerts.map((a) => a.kind)).toEqual(['silent']);
    const s1 = detect(a0.next, { now: t1, desk: desk(W(true), [], t1), healthy: false });
    expect(s1.alerts).toEqual([]);
    const s2 = detect(s1.next, { now: t2, desk: desk(W(true), [], t2), healthy: false });
    expect(s2.alerts.map((a) => a.kind)).toEqual(['server']);
    const s3 = detect(s2.next, { now: t5, desk: desk(W(true), [], t5), healthy: true });
    expect(s3.alerts.map((a) => a.kind)).toEqual(['serverup']);
    for (const r of [a1, b1, c1, c2, d1, s2, s3]) for (const a of r.alerts) expect(a.url).toMatch(/^\/[A-Za-z0-9/_?=&#.-]*$/);
  });
  it('조용한 시간(서울 · 밤을 넘는 구간)', () => {
    const s = { ...DEFAULT_SETTINGS, quiet: { on: true, from: '23:00', to: '07:00' } };
    expect(isQuiet(s, new Date('2026-12-10T15:30:00Z'))).toBe(true); // 00:30
    expect(isQuiet(s, new Date('2026-12-10T03:00:00Z'))).toBe(false); // 12:00
    expect(cleanSettings({ kinds: {}, quiet: { on: true, from: '25:00', to: '07:00' } })).toBeNull();
  });
});

describe('R148 웹 푸시', () => {
  it('구독 주소: https + 알려진 푸시 서비스만', () => {
    const k = { p256dh: Buffer.concat([Buffer.from([4]), Buffer.alloc(64, 1)]).toString('base64url'), auth: Buffer.alloc(16, 2).toString('base64url') };
    expect(subProblem({ endpoint: 'https://fcm.googleapis.com/fcm/send/abc', ...k })).toBeNull();
    expect(subProblem({ endpoint: 'https://web.push.apple.com/QW', ...k })).toBeNull();
    expect(subProblem({ endpoint: 'http://fcm.googleapis.com/x', ...k })).toBeTruthy();
    expect(subProblem({ endpoint: 'https://evil.example/fcm.googleapis.com', ...k })).toBeTruthy();
    expect(subProblem({ endpoint: 'https://fcm.googleapis.com:8443/x', ...k })).toBeTruthy();
    expect(subProblem({ endpoint: 'https://127.0.0.1/x', ...k })).toBeTruthy();
    expect(subProblem({ endpoint: 'http://127.0.0.1:4199/x', ...k }, ['127.0.0.1:4199'])).toBeNull();
    expect(subProblem({ endpoint: 'https://fcm.googleapis.com/x', p256dh: 'AAAA', auth: k.auth })).toBeTruthy();
  });
  it('내용 암호(RFC 8291) — 받는 쪽 열쇠로 풀면 그대로 · VAPID 서명이 공개 열쇠로 맞음', () => {
    const ua = createECDH('prime256v1');
    ua.generateKeys();
    const auth = randomBytes(16);
    const sub = { endpoint: 'https://fcm.googleapis.com/x', p256dh: b64u(ua.getPublicKey()), auth: b64u(auth) };
    const msg = JSON.stringify({ title: '퀴즈도장 관리', body: 'MAIN — R148 1부 끝' });
    const enc = encrypt(Buffer.from(msg), sub);
    expect(decryptForTest(enc, ua, auth).toString()).toBe(msg);
    const v = makeVapidKeys();
    const h = vapidHeader(sub.endpoint, v.publicKey, v.privateKey, 'mailto:a@b.c');
    const t = /t=([^,]+), k=(.+)$/.exec(h)!;
    const [hd, bd, sg] = t[1]!.split('.');
    expect(JSON.parse(Buffer.from(bd!, 'base64url').toString()).aud).toBe('https://fcm.googleapis.com');
    const pub = unb64u(v.publicKey);
    const key = createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: b64u(pub.subarray(1, 33)), y: b64u(pub.subarray(33)) }, format: 'jwk' });
    expect(cryptoVerify('sha256', Buffer.from(`${hd}.${bd}`), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(sg!, 'base64url'))).toBe(true);
  });
});

/** 시험용 받는 쪽(브라우저가 하는 일) — RFC 8291 풀기 */
export function decryptForTest(body: Buffer, ua: ReturnType<typeof createECDH>, auth: Buffer): Buffer {
  const salt = body.subarray(0, 16);
  const idlen = body[20]!;
  const asPub = body.subarray(21, 21 + idlen);
  const ct = body.subarray(21 + idlen);
  const hm = (k: Buffer, d: Buffer) => createHmac('sha256', k).update(d).digest();
  const shared = ua.computeSecret(asPub);
  const ikm = hm(hm(auth, shared), Buffer.concat([Buffer.from('WebPush: info\0'), ua.getPublicKey(), asPub, Buffer.from([1])]));
  const prk = hm(salt, ikm);
  const cek = hm(prk, Buffer.from('Content-Encoding: aes128gcm\0\x01', 'binary')).subarray(0, 16);
  const nonce = hm(prk, Buffer.from('Content-Encoding: nonce\0\x01', 'binary')).subarray(0, 12);
  const d = createDecipheriv('aes-128-gcm', cek, nonce);
  d.setAuthTag(ct.subarray(ct.length - 16));
  const out = Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]);
  expect(out[out.length - 1]).toBe(2);
  return out.subarray(0, out.length - 1);
}

describe('R150 한도 지킴이 — 기록 줄 · 다음 재시도 · gpt 한도 · 다시 띄우는 틈', () => {
  const L = (t: string, w = 'Main') => `2026-12-11T01:10:00 [${w}] ${t}`;
  it('지킴이 줄(ASCII) → 사람 말', () => {
    expect(watchText('limit-watch: restarted after usage limit - next check 01:40')).toBe('한도 지킴이 — 다시 띄움 · 다음 확인 01:40');
    expect(watchText('limit-watch: restarting after usage limit - session aaaa0001')).toBe('한도 지킴이 — 닫고 다시 띄우는 중');
    expect(watchText('limit-watch: usage limit - waiting - auto-continue 00:50 - next check 01:10')).toBe('한도 지킴이 — 기다림 · 00:50 에 스스로 이어 감 · 다음 재시도 01:10');
    expect(watchText('limit-watch: restart did not come up - schtasks QuizMain failed - next try 01:40')).toBe('한도 지킴이 — 다시 띄우기 안 됨 · 다음 재시도 01:40');
    expect(watchText('limit-watch: going again after the limit reset - session aaaa0001')).toBe('한도 지킴이 — 한도가 풀려 다시 돎');
    expect(watchText('limit-watch: gpt worker started again after usage limit - 20261211-job1')).toBe('한도 지킴이 — gpt 다시 띄움 · 20261211-job1');
    expect(watchText('limit-watch: gpt usage limit - waiting - next try 10:30 - 20261211-job1')).toBe('한도 지킴이 — gpt 기다림 · 다음 재시도 10:30');
    const f = feedOf([L('limit-watch: restarted after usage limit - next check 01:40')], []);
    expect(f[0]).toMatchObject({ kind: 'limit', who: 'Main', text: '한도 지킴이 — 다시 띄움 · 다음 확인 01:40' });
  });
  it('한도인 창 줄에만 다음 재시도 · 한도가 풀리면 "다시 돎" 줄로 도는 중', () => {
    const ev = [L("멈춤 · 커밋 c x · 마지막 말: You've hit your 5-hour limit · resets 12:50am (Asia/Seoul)"), L('limit-watch: usage limit - waiting - auto-continue 00:50 - next check 01:10')];
    const watch = { status: 'waiting', retryAt: '2026-12-11T00:50:00', resetAt: '2026-12-11T00:50:00', lastRestart: null, armed: true, pending: false };
    const v = windowView({ name: 'Main', alive: true, since: '2026-12-10T20:00:00+09:00' }, 'Main', ev, null, null, watch);
    expect(v.state).toBe('limit');
    expect(v.retry).toBe('2026-12-11T00:50:00+09:00');
    const ok = windowView({ name: 'Main', alive: true }, 'Main', [...ev, L('limit-watch: going again after the limit reset - session a')], null, null, { ...watch, status: 'ok' });
    expect(ok.state).toBe('running');
    expect(ok.retry).toBeNull();
    // 일꾼이 보낸 work.watch 로 창 넷에 들어간다
    const wins = windowsOf({ windows: [{ name: 'Main', alive: true }], events: ev }, { watch: { at: '2026-12-11T01:10:00', Main: watch } });
    expect(wins.find((w) => w.name === 'Main')!.retry).toBe('2026-12-11T00:50:00+09:00');
    expect(wins.find((w) => w.name === 'Gen')!.retry).toBeNull();
  });
  it('gpt — state "limit"(gpt-run 이 적는 꼴)도 한도 줄 · 다음 재시도', () => {
    const f = feedOf([], [{ id: 'j', label: 'look', state: 'limit', startedAt: '2026-12-11 10:00:00', endedAt: '2026-12-11 10:05:00', min: '5.0', last: 'usage limit' }]);
    expect(f[0]).toMatchObject({ kind: 'limit', who: 'Gpt' });
    expect(f[0]!.text).toContain('한도로 멈춤');
    expect(gptRetry({ watch: { Gpt: { status: 'waiting', retryAt: '2026-12-11T10:35:00', resetAt: null, lastRestart: null, armed: false, pending: false } } })).toBe('2026-12-11T10:35:00+09:00');
    expect(gptRetry({ watch: { Gpt: { status: 'busy', retryAt: null, resetAt: null, lastRestart: null, armed: false, pending: false } } })).toBeNull();
  });
  it('지킴이가 닫고 다시 띄우는 틈은 "창 꺼짐" 알림이 아니다 · 그 줄 없이 꺼지면 그대로 알림', () => {
    const now = new Date('2026-12-10T16:10:30Z'); // 서울 01:10:30
    const desk = (alive: boolean, events: string[], at = now) => ({ at: at.toISOString(), data: { windows: [{ name: 'Main', alive, since: '2026-12-10T20:00:00+09:00' }], events }, work: null });
    const a0 = detect(null, { now, desk: desk(true, []), healthy: true });
    const t1 = new Date(now.getTime() + 30_000);
    const r = detect(a0.next, { now: t1, desk: desk(false, [L('limit-watch: restarting after usage limit - session aaaa0001')], t1), healthy: true });
    expect(r.alerts.filter((a) => a.kind === 'gone')).toEqual([]);
    const t9 = new Date(now.getTime() + 9 * 60_000);
    const old = detect(a0.next, { now: t9, desk: desk(false, [L('limit-watch: restarting after usage limit - session aaaa0001')], t9), healthy: true });
    expect(old.alerts.map((a) => a.kind)).toEqual(['gone']); // 5분이 지난 지킴이 줄은 덮지 않는다(다시 띄우기가 안 된 것)
  });
});

describe('R175 새벽 예약 배포 — 관리 화면이 읽는 것', () => {
  it('파일이 없거나 깨지면 null · 있으면 상태와 지난 결과(비밀 가림)', () => {
    const d = mkdtempSync(path.join(os.tmpdir(), 'qd-plan-'));
    expect(readDeployPlan(d)).toEqual({ plan: null, last: null });
    writeFileSync(path.join(d, 'plan.json'), '{깨짐');
    expect(readDeployPlan(d).plan).toBe(null);
    const due = Date.parse('2026-12-24T05:00:00+09:00');
    writeFileSync(path.join(d, 'plan.json'), JSON.stringify({ id: 'x', due, sha: 'aaaaaaa1', state: 'announced', pinnedAt: 1, noticeAt: null }));
    writeFileSync(path.join(d, 'last.json'), JSON.stringify({ due, sha: 'bbbbbbb2', result: 'failed', reason: '멈춤 password=hunter2', cutSec: 44, rolledBack: true }));
    const r = readDeployPlan(d);
    expect(r.plan).toEqual({ due: '2026-12-23T20:00:00.000Z', sha: 'aaaaaaa1', state: 'announced', noticeMissing: true });
    expect(r.last).toMatchObject({ result: 'failed', cutSec: 44, rolledBack: true });
    expect(r.last?.reason).not.toContain('hunter2');
  });
});
