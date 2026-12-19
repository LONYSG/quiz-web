// =============================================================================
// ★★ R131 C-1 — 로그인 기록(auth_events · 마이그레이션 0045)
//   · 쓰기는 곁가지: 실패해도 던지지 않는다(로그인 · 가입을 막지 않는다) — 실패는 서버 출력에 한 줄(같은 오류 1분 한 번)
//   · 180일 지난 줄은 서버가 하루 한 번 지운다(찬종 11-30 저녁 결정) — 켤 때 한 번 + 24시간마다
//   · 서버 출력에도 한 줄씩([auth] …) — journald 가 시각을 붙인다
// =============================================================================

import type { Request } from 'express';
import { clientIp } from '../security/http.js';
import { logError, logLine } from '../log.js';
import { query } from './pool.js';

export type AuthEventKind = 'signup' | 'login' | 'login_fail' | 'logout' | 'locked' | 'password_change' | 'guest' | 'guest_signup';

export const AUTH_EVENT_KEEP_DAYS = 180;
const PRUNE_EVERY_MS = 24 * 60 * 60_000;

export interface AuthEventInput {
  accountId?: string | null;
  loginId?: string | null;
  /** 서버 출력에 덧붙일 것(기록 표에는 들어가지 않는다) */
  note?: string;
}

/** 요청에서 IP · user_agent 를 읽어 한 줄 남긴다(기다리지 않아도 된다 — 던지지 않는다) */
export async function recordAuthEvent(req: Request, kind: AuthEventKind, input: AuthEventInput = {}): Promise<void> {
  const ip = clientIp(req).ip.slice(0, 64);
  const ua = req.headers['user-agent']?.slice(0, 300) ?? null;
  const loginId = kind === 'login_fail' || kind === 'locked' ? (input.loginId ?? '').slice(0, 40) || null : null;
  // ★★★ R162 — 손님 줄은 서버 출력에 IP 를 남기지 않는다(표에는 다른 줄처럼 180일 · 관리 페이지 숫자용)
  const guestKind = kind === 'guest' || kind === 'guest_signup';
  logLine('auth', KIND_TEXT[kind], { account: input.accountId ?? null, id: loginId, ...(guestKind ? {} : { ip }), ...(input.note ? { note: input.note } : {}) });
  try {
    await query(`INSERT INTO auth_events (kind, account_id, login_id, ip, user_agent) VALUES ($1, $2, $3, $4, $5)`, [
      kind,
      input.accountId ?? null,
      loginId,
      ip,
      ua,
    ]);
  } catch (err) {
    logError('auth', '로그인 기록 쓰기 실패(로그인은 그대로)', err, { kind });
  }
}

const KIND_TEXT: Record<AuthEventKind, string> = {
  signup: '가입',
  login: '로그인',
  login_fail: '로그인 실패',
  logout: '로그아웃',
  locked: '잠김',
  password_change: '비밀번호 바꿈',
  guest: '손님 시작',
  guest_signup: '손님 가입',
};

/** 180일 지난 줄 지우기 — 지운 수 */
export async function pruneAuthEvents(days = AUTH_EVENT_KEEP_DAYS): Promise<number> {
  const r = await query(`DELETE FROM auth_events WHERE at < now() - make_interval(days => $1)`, [days]);
  return r.rowCount ?? 0;
}

let pruneTimer: NodeJS.Timeout | null = null;

/** 켤 때 한 번 + 하루 한 번(타이머는 프로세스를 붙잡지 않는다) */
export function startAuthEventPrune(): void {
  if (pruneTimer) return;
  const run = () =>
    pruneAuthEvents()
      .then((n) => {
        if (n > 0) logLine('auth', '오래된 로그인 기록 지움', { rows: n, keepDays: AUTH_EVENT_KEEP_DAYS });
      })
      .catch((err) => logError('auth', '오래된 로그인 기록 지우기 실패', err));
  void run();
  pruneTimer = setInterval(run, PRUNE_EVERY_MS);
  pruneTimer.unref();
}
