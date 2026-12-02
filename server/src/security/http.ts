// =============================================================================
// ★★ R107 (D-365 · D-366) — HTTP 쪽 방어: 진짜 IP · 보안 헤더 · 로그인/가입 한도 · 비밀번호 계산 줄
//   값은 config.security(환경 변수) · 정본 문서 docs/21-SECURITY.md
// =============================================================================

import type { IncomingMessage } from 'node:http';
import type { NextFunction, Request, Response } from 'express';
import { config } from '../config.js';
import { logError } from '../log.js';
import { Gate, GateBusyError, Lockout, WindowCounter, clientIpFrom, type ClientIp } from './limits.js';

const S = config.security;

/** 요청 · 소켓 핸드셰이크 공통 */
export function clientIp(req: IncomingMessage): ClientIp {
  return clientIpFrom(req.socket?.remoteAddress, req.headers);
}

/** IP 기준 한도를 건너뛸까(이 PC 자신 · SEC_LOCAL_EXEMPT=0 이면 건너뛰지 않는다) */
export function exemptIp(c: ClientIp): boolean {
  return S.localExempt && c.local;
}

// -----------------------------------------------------------------------------
// 보안 헤더
// -----------------------------------------------------------------------------
/**
 * ★ CSP — 지금 화면이 쓰는 것만 연다:
 *   스크립트 = 자기 파일만(빌드에 인라인 스크립트 없음) · 스타일 = 인라인 style 속성이 많아 'unsafe-inline'
 *   그림 = 자기 · data:(소리 · 무음) · blob:(사진 올리기 미리보기) · 노래 표지(is1-ssl.mzstatic.com — R134) · 소리 = Apple 미리듣기(https) · data:(무음 한 토막)
 *   연결 = 자기(소켓 ws/wss 포함) · 끼워 넣기 금지(frame-ancestors 'none') · object 금지
 */
export const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  // ★★ R134 E — 노래 표지(iTunes 앨범 그림): 잰 값 = 곡 293 의 artworkUrl100 이 전부 is1-ssl.mzstatic.com(시험 · dev DB · data/minigame/song/items.json) → 그 출처 하나만(* 로 열지 않는다)
  "img-src 'self' data: blob: https://is1-ssl.mzstatic.com",
  "media-src 'self' https: data: blob:",
  "connect-src 'self' ws: wss:",
  "font-src 'self' data:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

function isHttpsReq(req: Request): boolean {
  const f = req.headers['x-forwarded-proto'];
  const p = (Array.isArray(f) ? f[0] : f)?.split(',')[0]?.trim();
  return p ? p === 'https' : req.protocol === 'https';
}

export function securityHeaders(req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('X-Frame-Options', 'DENY'); // 옛 브라우저용 — CSP frame-ancestors 와 같은 뜻
  res.setHeader('Content-Security-Policy', CSP);
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  // HSTS — https 로 들어왔을 때만(localhost http 개발을 막지 않는다). 하위 도메인 · preload 는 넣지 않는다(되돌리기 어렵다)
  if (isHttpsReq(req)) res.setHeader('Strict-Transport-Security', 'max-age=15552000');
  next();
}

/** ★ Express 가 오류를 그대로 내보내지 않게(스택 · 내부 경로) — 본문 크기 초과 · JSON 깨짐 등 */
export function errorHandler(err: unknown, req: Request, res: Response, next: NextFunction): void {
  if (res.headersSent) {
    next(err);
    return;
  }
  const e = err as { status?: number; statusCode?: number; type?: string; message?: string };
  const status = e.status ?? e.statusCode ?? 500;
  // ★★ R131 C-2 — 스택과 함께(같은 오류가 되풀이되면 1분에 한 번 + 횟수) · 응답에는 스택을 내지 않는다
  if (status >= 500) logError('http', '처리 중 오류', err, { method: req.method, path: req.path, status });
  const message =
    e.type === 'entity.too.large' ? '보낸 내용이 너무 큽니다.' : status >= 500 ? '서버에서 문제가 발생했습니다.' : '요청 형식이 올바르지 않습니다.';
  res.status(status >= 400 && status < 600 ? status : 500).json({ ok: false, message });
}

// -----------------------------------------------------------------------------
// 로그인 · 가입 한도 · 비밀번호 계산 줄
// -----------------------------------------------------------------------------
// ★★ R131 B-1 — 잠금 열쇠 = 아이디 + IP(같은 IP 가 그 아이디에 5번 틀리면 그 IP 만 잠김).
//   예전에는 아이디만 봐서, 아이디를 아는 사람이 틀린 비밀번호 5번으로 주인까지 15분씩 계속 잠글 수 있었다.
//   여러 IP 가 한 아이디에 몰려 틀리는 경우만 느슨한 전체 한도(아이디당 10분 50번 → 그 아이디 전체 15분 잠금).
export const loginByIdIp = new Lockout(S.loginFailWindowMs, S.loginFailPerId, S.loginLockMs);
export const loginByIdAll = new Lockout(S.loginFailWindowMs, S.loginFailPerIdAll, S.loginLockMs);
export const loginFailByIp = new WindowCounter(S.loginFailWindowMs, S.loginFailPerIp);
/** 아이디 + IP 잠금 열쇠 */
export const idIpKey = (idKey: string, ip: string): string => `${idKey}|${ip}`;
// ★★ R131 B-3 — PATCH /password 의 "지금 비밀번호" 틀림도 로그인과 같은 한도(계정 + IP 5번/10분 → 15분)
export const pwChangeFail = new Lockout(S.loginFailWindowMs, S.loginFailPerId, S.loginLockMs);
// ★★ R131 B-4 — 친구 신청(아이디로 있는지 묻는 길) 계정당 분당 · 시간당
export const friendReqMinute = new WindowCounter(60_000, S.friendReqPerMinute);
export const friendReqHour = new WindowCounter(60 * 60_000, S.friendReqPerHour);
// ★★ R131 B-6 — 사진 올리기 계정당 분당
export const avatarUploads = new WindowCounter(60_000, S.avatarPerMinute);
// ★★ R131 C-4 — 화면 오류 자동 보고: IP 당 분당(로그인 안 해도 받는다)
export const clientErrorsByIp = new WindowCounter(60_000, S.clientErrorPerIpMinute);
export const signupHour = new WindowCounter(60 * 60_000, S.signupPerIpHour);
export const signupDay = new WindowCounter(24 * 60 * 60_000, S.signupPerIpDay);
// ★★ R136 B-2 — 가입 **시도** IP 마다 시간당(형식이 맞으면 · 겹침으로 끝나도 센다) — 비밀번호 계산 전에 본다
export const signupTryHour = new WindowCounter(60 * 60_000, S.signupTryPerIpHour);
export const hashGate = new Gate(S.hashConcurrency, S.hashQueue);

export const BUSY_MESSAGE = '지금 사람이 많아요. 잠시 뒤 다시 해 주세요.';

/** 분 단위 안내 */
export function waitText(ms: number): string {
  const min = Math.max(1, Math.ceil(ms / 60_000));
  return `${min}분`;
}

/** argon2 를 줄 세워 돌린다. 줄이 차면 503 을 보내고 null */
export async function gated<T>(res: Response, fn: () => Promise<T>): Promise<T | null> {
  try {
    return await hashGate.run(fn);
  } catch (err) {
    if (err instanceof GateBusyError) {
      res.status(503).json({ ok: false, message: BUSY_MESSAGE });
      return null;
    }
    throw err;
  }
}
