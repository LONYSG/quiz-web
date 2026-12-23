// =============================================================================
// ★★★ R147 2부 — 관리 프로그램 설정(환경 값 · 실 서버는 /etc/quizdojang/admin.env — ops/server/11-admin.sh 가 만든다 · 저장소에 비밀값 없음)
// =============================================================================
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));

export interface AdminConfig {
  port: number;
  host: string;
  databaseUrl: string;
  /** 받는 Host 이름(밖 = admin.quizdojang.com · 시험 · 개발 = localhost) */
  hosts: string[];
  /** 게임 서버 안쪽 API(루프백) */
  gameUrl: string;
  /** 두 프로그램만 아는 비밀값(32바이트) — 안쪽 API 머리 */
  internalSecret: string;
  /** 세션 토큰 HMAC 열쇠 */
  sessionSecret: string;
  /** 실 서버 = true(__Host-qa · Secure) · 시험 http = false(qa · Secure 없음) */
  cookieSecure: boolean;
  /** 자료 폴더(데스크탑 상태 · 할 일) */
  dataDir: string;
  /** ★ R175 — 새벽 예약 배포의 상태 파일(읽기만 · ops/server/deploy-plan.mjs 가 쓴다) */
  planDir: string;
  /** 명령 층 — real(sudo 고정 명령) · fake(시험 — 부른 인자만 적어 둔다) */
  cmdMode: 'real' | 'fake';
  /** 데스크탑 깨우기 물리적 주소 */
  desktopMac: string;
  /** 화면 파일(vite 빌드) */
  webDir: string;
  /** 틀린 답 늦춤(ms) — 시험은 0 */
  failDelayMs: number;
  /** R148 웹 푸시 VAPID 열쇠(설치 스크립트가 서버에서 만든다 · 없으면 알림은 화면 안에만) */
  vapidPublic: string;
  vapidPrivate: string;
  vapidSubject: string;
  /** 시험만: 가짜 푸시 서비스 호스트(host:port) — 이 호스트는 http 도 받는다 */
  pushTestHosts: string[];
  /** 알림 판단 주기(ms · 0 = 돌리지 않음) */
  alertEveryMs: number;
}

const env = (k: string, d = ''): string => process.env[k] ?? d;

export function loadConfig(): AdminConfig {
  const cmd = env('ADMIN_CMD_MODE', 'real');
  return {
    port: Number(env('ADMIN_PORT', '4040')),
    host: env('ADMIN_HOST', '127.0.0.1'),
    databaseUrl: env('ADMIN_DATABASE_URL', env('DATABASE_URL', 'postgresql://quiz:quizlocal@localhost:5434/quizweb')),
    hosts: env('ADMIN_HOSTS', 'admin.quizdojang.com')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
    gameUrl: env('ADMIN_GAME_URL', 'http://127.0.0.1:3000'),
    internalSecret: env('ADMIN_INTERNAL_SECRET'),
    sessionSecret: env('ADMIN_SESSION_SECRET'),
    cookieSecure: env('ADMIN_COOKIE_SECURE', '1') !== '0',
    dataDir: env('ADMIN_DATA_DIR', '/var/lib/quizdojang-admin'),
    planDir: env('ADMIN_PLAN_DIR', '/var/lib/quizdojang-plan'),
    cmdMode: cmd === 'fake' ? 'fake' : 'real',
    desktopMac: env('ADMIN_DESKTOP_MAC'),
    webDir: env('ADMIN_WEB_DIR', path.join(HERE, 'web')),
    failDelayMs: Number(env('ADMIN_FAIL_DELAY_MS', '500')),
    vapidPublic: env('ADMIN_VAPID_PUBLIC'),
    vapidPrivate: env('ADMIN_VAPID_PRIVATE'),
    vapidSubject: env('ADMIN_VAPID_SUBJECT', 'mailto:quizdojang@gmail.com'),
    pushTestHosts: env('ADMIN_PUSH_TEST_HOSTS')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    alertEveryMs: Number(env('ADMIN_ALERT_EVERY_MS', '30000')),
  };
}

/** 시작할 때 빠진 비밀값을 막는다(빈 값으로 돌지 않게) */
export function configProblems(c: AdminConfig): string[] {
  const out: string[] = [];
  if (c.internalSecret.length < 32) out.push('ADMIN_INTERNAL_SECRET 이 없거나 짧다(32자 이상)');
  if (c.sessionSecret.length < 32) out.push('ADMIN_SESSION_SECRET 이 없거나 짧다(32자 이상)');
  if (!c.hosts.length) out.push('ADMIN_HOSTS 가 비었다');
  return out;
}
